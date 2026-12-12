import type { EventoGeracao } from './types';

function interpretarEvento(texto: string): EventoGeracao {
  let evento: unknown;
  try {
    evento = JSON.parse(texto);
  } catch {
    throw new Error('A resposta do servidor veio em formato inesperado. Tente novamente.');
  }
  if (!evento || typeof evento !== 'object') {
    throw new Error('A resposta do servidor veio em formato inesperado. Tente novamente.');
  }
  const valor = evento as Record<string, unknown>;
  if (valor.type === 'erro' && typeof valor.message === 'string') {
    return { type: 'erro', message: valor.message, retryable: valor.retryable === true };
  }
  if (valor.type === 'progresso' || valor.type === 'concluido') return evento as EventoGeracao;
  throw new Error('A resposta do servidor veio em formato inesperado. Tente novamente.');
}

/** Aceita tanto os erros HTTP em JSON quanto os eventos de geração em NDJSON. */
export async function* lerEventosGeracao(resposta: Response): AsyncGenerator<EventoGeracao> {
  const tipo = resposta.headers.get('content-type')?.split(';')[0].trim();
  if (tipo === 'application/json' || tipo?.endsWith('+json')) {
    yield interpretarEvento(await resposta.text());
    return;
  }
  if (!resposta.body) {
    yield { type: 'erro', message: 'O servidor respondeu sem conteúdo. Tente novamente.', retryable: true };
    return;
  }
  const leitor = resposta.body.getReader();
  const decodificador = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await leitor.read();
      buffer += done ? decodificador.decode() : decodificador.decode(value, { stream: true });
      let corte = buffer.indexOf('\n');
      while (corte >= 0) {
        const linha = buffer.slice(0, corte).trim();
        buffer = buffer.slice(corte + 1);
        if (linha) yield interpretarEvento(linha);
        corte = buffer.indexOf('\n');
      }
      if (done) break;
    }
    // O último evento continua válido quando o servidor encerra sem uma quebra de linha.
    if (buffer.trim()) yield interpretarEvento(buffer.trim());
  } finally {
    leitor.releaseLock();
  }
}
