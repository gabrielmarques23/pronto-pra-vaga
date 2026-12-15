import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const carregarModulo = createRequire(import.meta.url);

// Executa os módulos TypeScript reais com as dependências de desenvolvimento já instaladas.
carregarModulo.extensions['.ts'] = (module, filename) => {
  const resultado = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
  });
  module._compile(resultado.outputText, filename);
};
carregarModulo.extensions['.tsx'] = carregarModulo.extensions['.ts'];
const { default: PainelPerguntas } = carregarModulo('../src/components/PainelPerguntas.tsx');
const { lerEventosGeracao } = carregarModulo('../src/lib/eventos-geracao.ts');
const { atualizarResposta, formularioTemDados, montarDados, normalizarPerguntas, sanitizarRespostas } = carregarModulo('../src/lib/dados.ts');
const { limites } = carregarModulo('../src/lib/config.ts');
const { linhaVazia } = carregarModulo('../src/lib/periodo.ts');

async function eventos(response) {
  const resultado = [];
  for await (const evento of lerEventosGeracao(response)) resultado.push(evento);
  return resultado;
}
function formulario() {
  return {
    version: 2, nome: '', email: '', telefone: '', endereco: '', objetivo: '', habilidades: '',
    formacao: '', diferenciais: '', experiencias: [linhaVazia()], cursos: [linhaVazia()]
  };
}

for (const [status, retryable] of [[429, true], [503, false], [400, false]]) {
  test(`preserva mensagem e retryable de HTTP ${status} JSON sem quebra de linha`, async () => {
    const erro = { type: 'erro', message: 'Mensagem específica do servidor: ' + status, retryable };
    assert.deepEqual(await eventos(Response.json(erro, { status })), [erro]);
  });
}
test('aceita o último evento NDJSON sem newline e caracteres UTF-8 divididos entre chunks', async () => {
  const progresso = { type: 'progresso', model: 'teste', label: 'Geração rápida', attempt: 1, total: 1, elapsedMs: 3 };
  const concluido = { type: 'concluido', curriculo: { nome: 'João da Conceição' }, meta: { model: 'teste' } };
  const bytes = new TextEncoder().encode(JSON.stringify(progresso) + '\r\n\n' + JSON.stringify(concluido));
  const stream = new ReadableStream({ start(controller) {
    for (let i = 0; i < bytes.length; i++) controller.enqueue(bytes.slice(i, i + 1));
    controller.close();
  } });
  assert.deepEqual(await eventos(new Response(stream, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })), [progresso, concluido]);
});
test('informa resposta inválida em vez de aceitar HTML de proxy como currículo', async () => {
  await assert.rejects(() => eventos(new Response('<html>Indisponível</html>')), /formato inesperado/);
});
test('preserva respostas de duas rodadas sem limitar histórico às seis perguntas da tela', () => {
  let historico = [];
  for (let i = 0; i < 12; i++) historico = atualizarResposta(historico, 'Pergunta ' + i, 'Resposta ' + i).respostas;
  assert.equal(sanitizarRespostas(historico).length, 12);
  assert.equal(sanitizarRespostas(historico)[11].resposta, 'Resposta 11');
  assert.equal(limites.perguntas, 6);
});
test('permite corrigir respostas no teto e avisa sem descartar nenhuma ao adicionar mais', () => {
  const historico = Array.from({ length: limites.respostasHistorico }, (_, i) => ({ pergunta: 'Pergunta ' + i, resposta: 'Resposta ' + i }));
  const recusada = atualizarResposta(historico, 'Nova pergunta', 'Nova resposta');
  assert.equal(recusada.limiteAtingido, true);
  assert.deepEqual(recusada.respostas, historico);
  const corrigida = atualizarResposta(historico, 'Pergunta 0', 'Resposta corrigida');
  assert.equal(corrigida.limiteAtingido, false);
  assert.equal(corrigida.respostas.length, limites.respostasHistorico);
  assert.equal(corrigida.respostas.at(-1).resposta, 'Resposta corrigida');
  assert.equal(atualizarResposta(historico, 'Pergunta 0', '').respostas.length, limites.respostasHistorico - 1);
});
test('sanitização protege tamanho e preserva respostas recentes em payload acima do teto', () => {
  const bruto = Array.from({ length: limites.respostasHistorico + 1 }, (_, i) => ({ pergunta: 'Pergunta ' + i, resposta: 'a'.repeat(900) }));
  const normalizadas = sanitizarRespostas(bruto);
  assert.equal(normalizadas.length, limites.respostasHistorico);
  assert.equal(normalizadas[0].pergunta, 'Pergunta 1');
  assert.equal(normalizadas.at(-1).pergunta, 'Pergunta ' + limites.respostasHistorico);
  assert.equal(normalizadas.at(-1).resposta.length, limites.caracteresResposta);
});
test('payload usa correções atuais do formulário sem depender dos dados da primeira geração', () => {
  const form = { ...formulario(), nome: 'Maria', telefone: '11999999999', endereco: 'Boituva/SP', objetivo: 'Produção' };
  const primeira = montarDados(form);
  const corrigido = { ...form, telefone: '15988888888', objetivo: 'Atendimento', experiencias: [linhaVazia({ cargo: 'Atendente', empresa: 'Empresa corrigida', atividades: 'Atendimento ao público' })] };
  const segunda = montarDados(corrigido);
  assert.equal(primeira.objetivo, 'Produção');
  assert.equal(segunda.telefone, '15988888888');
  assert.equal(segunda.objetivo, 'Atendimento');
  assert.equal(segunda.experiencias[0].empresa, 'Empresa corrigida');
});
test('novo formulário não contém dados do atendimento anterior, incluindo experiências e datas', () => {
  assert.equal(formularioTemDados(formulario()), false);
  assert.equal(formularioTemDados({ ...formulario(), nome: 'Maria' }), true);
  assert.equal(formularioTemDados({ ...formulario(), experiencias: [linhaVazia({ inicioAno: '2020' })] }), true);
  assert.equal(formularioTemDados({ ...formulario(), cursos: [linhaVazia({ nome: 'Curso' })] }), true);
});

test('pergunta acima de 400 caracteres mantém a resposta visível no painel após digitar', () => {
  const original = '  Qual atividade ' + 'detalhada '.repeat(60) + '?  ';
  const perguntas = normalizarPerguntas([original]);
  assert.equal(perguntas[0].length, limites.caracteresPergunta);
  const { respostas } = atualizarResposta([], perguntas[0], 'Resposta que deve continuar visível');
  assert.equal(respostas[0].pergunta, perguntas[0]);
  const html = renderToStaticMarkup(createElement(PainelPerguntas, {
    perguntas, respostas, bloqueado: false, onResposta() {}, onRefinar() {}, onManter() {}
  }));
  assert.match(html, /<textarea[^>]*>Resposta que deve continuar visível<\/textarea>/);
  assert.deepEqual(normalizarPerguntas([original, original, '  Outra pergunta  ']), [perguntas[0], 'Outra pergunta']);
});
