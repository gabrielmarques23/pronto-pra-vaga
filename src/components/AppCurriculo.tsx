'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import FolhaCurriculo, { type EstadoAjuste } from './FolhaCurriculo';
import PainelPerguntas from './PainelPerguntas';
import Repetidor, { type CampoInvalido } from './Repetidor';
import { limites, modelos, versaoFormulario } from '@/lib/config';
import { montarDados } from '@/lib/dados';
import { linhaVazia, validarLinhas } from '@/lib/periodo';
import { carregarFormulario, carregarModelo, limparTudo, salvarFormulario, salvarModelo } from '@/lib/storage';
import type { Curriculo, DadosGeracao, Formulario, LinhaRepetidor, MetaGeracao, RespostaPergunta, EventoGeracao } from '@/lib/types';

const formularioInicial = (): Formulario => ({
  version: versaoFormulario,
  nome: '',
  email: '',
  telefone: '',
  endereco: '',
  objetivo: '',
  habilidades: '',
  formacao: '',
  diferenciais: '',
  experiencias: [linhaVazia()],
  cursos: [linhaVazia()]
});

type ErroVisivel = { titulo: string; mensagem: string; podeTentar: boolean };
type Invalido = { grupo: 'experiencias' | 'cursos'; indice: number; campo: keyof Formulario['experiencias'][number] } | null;

export default function AppCurriculo() {
  const [form, setForm] = useState<Formulario>(formularioInicial);
  const [modelo, setModelo] = useState(modelos[0].id);
  const [carregando, setCarregando] = useState(false);
  const [progresso, setProgresso] = useState<{ texto: string; detalhe: string } | null>(null);
  const [erro, setErro] = useState<ErroVisivel | null>(null);
  const [curriculo, setCurriculo] = useState<Curriculo | null>(null);
  const [meta, setMeta] = useState<MetaGeracao | null>(null);
  const [perguntas, setPerguntas] = useState<string[]>([]);
  const [respostas, setRespostas] = useState<RespostaPergunta[]>([]);
  const [ajuste, setAjuste] = useState<EstadoAjuste | null>(null);
  const [notificacao, setNotificacao] = useState('');
  const [invalido, setInvalido] = useState<Invalido>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const cronometroRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const avisoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rotuloRef = useRef('');
  const inicioRef = useRef(0);
  const ultimosDadosRef = useRef<DadosGeracao | null>(null);
  const ultimaAcaoRef = useRef('');
  const folhaRef = useRef<HTMLElement | null>(null);
  const erroRef = useRef<HTMLDivElement | null>(null);
  const perguntasRef = useRef<HTMLDivElement | null>(null);
  const carregadoRef = useRef(false);

  useEffect(() => {
    // O rascunho mora no localStorage, invisível para o HTML renderizado no
    // servidor: só aqui sabemos quais foram as últimas respostas do usuário.
    const salvo = carregarFormulario();
    const modeloSalvo = carregarModelo();
    carregadoRef.current = true;
    if (!salvo && !modeloSalvo) return;
    if (salvo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura inicial do rascunho salvo
      setForm({
        ...salvo,
        experiencias: salvo.experiencias.length ? salvo.experiencias : [linhaVazia()],
        cursos: salvo.cursos.length ? salvo.cursos : [linhaVazia()]
      });
    }
    if (modeloSalvo && modelos.some((opcao) => opcao.id === modeloSalvo)) setModelo(modeloSalvo);
  }, []);

  useEffect(() => {
    if (!carregadoRef.current) return;
    const temporizador = setTimeout(() => salvarFormulario(form), 500);
    return () => clearTimeout(temporizador);
  }, [form]);

  useEffect(() => {
    return () => {
      if (cronometroRef.current) clearInterval(cronometroRef.current);
      if (avisoRef.current) clearTimeout(avisoRef.current);
      controllerRef.current?.abort();
    };
  }, []);

  function notificar(mensagem: string, duracaoMs = 4500) {
    setNotificacao(mensagem);
    if (avisoRef.current) clearTimeout(avisoRef.current);
    avisoRef.current = setTimeout(() => setNotificacao(''), duracaoMs);
  }

  function mostrarErro(titulo: string, mensagem: string, podeTentar = true) {
    setErro({ titulo, mensagem, podeTentar });
    requestAnimationFrame(() => erroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  const registrarAjuste = useCallback((estado: EstadoAjuste) => setAjuste(estado), []);

  function focoInvalido(destino: Invalido) {
    setInvalido(destino);
    if (!destino) return;
    requestAnimationFrame(() => {
      const campo = document
        .getElementById(destino.grupo)
        ?.querySelector<HTMLElement>('[data-row="' + destino.indice + '"] [data-field="' + destino.campo + '"]');
      campo?.focus();
    });
  }

  function validarDatas(): boolean {
    const experiencias = validarLinhas(form.experiencias, 'Experiência', 'da');
    if (!experiencias.ok) {
      focoInvalido({ grupo: 'experiencias', indice: experiencias.indice, campo: experiencias.campo });
      notificar(experiencias.message, 7000);
      return false;
    }
    const cursos = validarLinhas(form.cursos, 'Curso', 'do');
    if (!cursos.ok) {
      focoInvalido({ grupo: 'cursos', indice: cursos.indice, campo: cursos.campo });
      notificar(cursos.message, 7000);
      return false;
    }
    setInvalido(null);
    return true;
  }

  async function executarGeracao(dados: DadosGeracao, respostasAdicionais: RespostaPergunta[], acao: string) {
    const controller = new AbortController();
    controllerRef.current = controller;
    ultimaAcaoRef.current = acao;
    inicioRef.current = Date.now();
    rotuloRef.current = '';
    setCarregando(true);
    setErro(null);
    setProgresso({ texto: 'Gerando currículo…', detalhe: 'Preparando a solicitação…' });
    if (acao === 'gerar') {
      setCurriculo(null);
      setMeta(null);
      setAjuste(null);
      setPerguntas([]);
    }

    cronometroRef.current = setInterval(() => {
      const segundos = Math.round((Date.now() - inicioRef.current) / 1000);
      setProgresso((atual) => (atual ? { ...atual, detalhe: (rotuloRef.current ? rotuloRef.current + ' • ' : '') + segundos + 's' } : atual));
    }, 1000);

    let concluida: { curriculo: Curriculo; meta: MetaGeracao } | null = null;
    let falha: { message: string; retryable: boolean } | null = null;

    try {
      const resposta = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dados, respostasAdicionais, model: modelo }),
        signal: controller.signal
      });

      if (!resposta.body) {
        falha = { message: 'O servidor respondeu sem conteúdo. Tente novamente.', retryable: true };
      } else {
        const leitor = resposta.body.getReader();
        const decodificador = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { done, value } = await leitor.read();
          if (done) break;
          buffer += decodificador.decode(value, { stream: true });
          let corte = buffer.indexOf('\n');
          while (corte >= 0) {
            const linha = buffer.slice(0, corte).trim();
            buffer = buffer.slice(corte + 1);
            corte = buffer.indexOf('\n');
            if (!linha) continue;
            const evento = JSON.parse(linha) as EventoGeracao;
            if (evento.type === 'progresso') {
              rotuloRef.current = evento.label + ' • tentativa ' + evento.attempt + ' de ' + evento.total;
              setProgresso({
                texto: 'Gerando com ' + evento.label + '…',
                detalhe: rotuloRef.current + ' • ' + Math.round(evento.elapsedMs / 1000) + 's'
              });
            } else if (evento.type === 'concluido') {
              concluida = { curriculo: evento.curriculo, meta: evento.meta };
            } else {
              falha = { message: evento.message, retryable: evento.retryable };
            }
          }
        }
      }

      if (!resposta.ok && !concluida) {
        falha = falha || { message: 'O servidor recusou a solicitação (' + resposta.status + '). Tente novamente.', retryable: resposta.status >= 500 };
      }

      if (concluida) {
        ultimosDadosRef.current = dados;
        setRespostas(respostasAdicionais.slice());
        setCurriculo(concluida.curriculo);
        setMeta(concluida.meta);
        setPerguntas(concluida.curriculo.pontosDeAtencao.slice(0, limites.perguntas));
      } else if (falha) {
        mostrarErro('Não foi possível gerar o currículo', falha.message, falha.retryable);
        notificar(falha.message, 9000);
      } else {
        mostrarErro('Não foi possível gerar o currículo', 'A conexão com o servidor foi interrompida. Tente novamente.');
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        notificar('Geração cancelada.');
      } else {
        console.error('Falha ao gerar o currículo:', error);
        const mensagem = (error as Error).message || 'Não foi possível gerar o currículo.';
        mostrarErro('Não foi possível gerar o currículo', mensagem);
        notificar(mensagem, 9000);
      }
    } finally {
      if (cronometroRef.current) clearInterval(cronometroRef.current);
      cronometroRef.current = null;
      controllerRef.current = null;
      setCarregando(false);
      setProgresso(null);
    }
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (carregando) return;
    if (!validarDatas()) return;
    salvarFormulario(form);
    salvarModelo(modelo);
    setRespostas([]);
    void executarGeracao(montarDados(form), [], 'gerar');
  }

  function refinar() {
    if (carregando) return;
    if (!ultimosDadosRef.current) {
      notificar('Gere um currículo antes de responder às perguntas.');
      return;
    }
    const preenchidas = respostas.filter((item) => item.resposta.trim());
    if (!preenchidas.length) {
      notificar('Responda pelo menos uma pergunta para gerar novamente.');
      return;
    }
    void executarGeracao(ultimosDadosRef.current, preenchidas, 'refinar');
  }

  function tentarNovamente() {
    setErro(null);
    if (ultimaAcaoRef.current === 'refinar' && ultimosDadosRef.current) {
      refinar();
    } else {
      const alvo = document.getElementById('formCurriculo');
      if (alvo instanceof HTMLFormElement) alvo.requestSubmit();
    }
  }

  async function copiar() {
    const conteudo = (folhaRef.current?.innerText || folhaRef.current?.textContent || '').trim();
    if (!conteudo) {
      notificar('Gere um currículo antes de copiar.');
      return;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(conteudo);
      } else {
        const auxiliar = document.createElement('textarea');
        auxiliar.value = conteudo;
        auxiliar.setAttribute('readonly', '');
        auxiliar.style.position = 'fixed';
        auxiliar.style.opacity = '0';
        document.body.appendChild(auxiliar);
        auxiliar.select();
        const copiado = document.execCommand('copy');
        document.body.removeChild(auxiliar);
        if (!copiado) throw new Error('copy failed');
      }
      notificar('Currículo copiado.');
    } catch {
      notificar('Não foi possível copiar. Selecione o texto do currículo manualmente.');
    }
  }

  function limparDados() {
    controllerRef.current?.abort();
    limparTudo();
    setForm(formularioInicial());
    setModelo(modelos[0].id);
    setErro(null);
    setCurriculo(null);
    setMeta(null);
    setAjuste(null);
    setPerguntas([]);
    setRespostas([]);
    ultimosDadosRef.current = null;
    ultimaAcaoRef.current = '';
    notificar('Dados salvos removidos deste navegador.');
  }

  useEffect(() => {
    if (!curriculo) return;
    if (perguntas.length) {
      requestAnimationFrame(() => {
        perguntasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        perguntasRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
      });
      return;
    }
    requestAnimationFrame(() => {
      folhaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      folhaRef.current?.focus({ preventScroll: true });
    });
  }, [curriculo, perguntas.length]);

  const invalidoExperiencias: CampoInvalido =
    invalido && invalido.grupo === 'experiencias' ? { indice: invalido.indice, campo: invalido.campo } : null;
  const invalidoCursos: CampoInvalido =
    invalido && invalido.grupo === 'cursos' ? { indice: invalido.indice, campo: invalido.campo } : null;

  type CamposTexto = 'nome' | 'email' | 'telefone' | 'endereco' | 'objetivo' | 'habilidades' | 'formacao' | 'diferenciais';

  function campo(chave: CamposTexto, valor: string) {
    setForm((atual) => ({ ...atual, [chave]: valor }));
  }

  function mudarLinhas(chave: 'experiencias' | 'cursos', linhas: LinhaRepetidor[]) {
    setForm((atual) => ({ ...atual, [chave]: linhas }));
    setInvalido(null);
  }

  return (
    <>
      <div className="layout no-print">
        <div className="card">
          <h2 className="card-title">Seus Dados Profissionais</h2>

          <form id="formCurriculo" className="form" onSubmit={enviar}>
            <div>
              <label className="field-label" htmlFor="nome">
                Nome Completo
              </label>
              <input id="nome" className="field-input" type="text" required value={form.nome} onChange={(e) => campo('nome', e.target.value)} />
            </div>

            <div>
              <label className="field-label" htmlFor="email">
                E-mail
              </label>
              <input
                id="email"
                className="field-input"
                type="email"
                placeholder="seu.email@exemplo.com"
                value={form.email}
                onChange={(e) => campo('email', e.target.value)}
              />
            </div>

            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="telefone">
                  Telefone (com DDD)
                </label>
                <input id="telefone" className="field-input" type="text" required value={form.telefone} onChange={(e) => campo('telefone', e.target.value)} />
              </div>
              <div>
                <label className="field-label" htmlFor="endereco">
                  Cidade/Estado
                </label>
                <input id="endereco" className="field-input" type="text" required value={form.endereco} onChange={(e) => campo('endereco', e.target.value)} />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="objetivo">
                Objetivo Pretendido
              </label>
              <input
                id="objetivo"
                className="field-input"
                type="text"
                placeholder="Ex: Auxiliar de Produção, Ajudante Geral..."
                required
                value={form.objetivo}
                onChange={(e) => campo('objetivo', e.target.value)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="habilidades">
                Habilidades Práticas e Competências
              </label>
              <textarea
                id="habilidades"
                className="field-input"
                rows={3}
                placeholder="Ex: Solda básica, uso de ferramentas, eletricidade, organização..."
                value={form.habilidades}
                onChange={(e) => campo('habilidades', e.target.value)}
              />
              <small className="hint">Separe os itens por linha ou por vírgula.</small>
            </div>

            <div>
              <span className="field-label" id="experienciasLabel">
                Experiências Anteriores
              </span>
              <p className="hint">Adicione cada experiência. As datas são opcionais: informe mês e ano ou somente o ano.</p>
              <Repetidor
                id="experiencias"
                rotulo="Experiência"
                tipo="experiencia"
                max={limites.experiencias}
                linhas={form.experiencias}
                invalido={invalidoExperiencias}
                bloqueado={carregando}
                onChange={(linhas) => mudarLinhas('experiencias', linhas)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="formacao">
                Escolaridade
              </label>
              <input
                id="formacao"
                className="field-input"
                type="text"
                placeholder="Ex: Ensino Médio Completo"
                value={form.formacao}
                onChange={(e) => campo('formacao', e.target.value)}
              />
            </div>

            <div>
              <span className="field-label" id="cursosLabel">
                Cursos e Certificações
              </span>
              <p className="hint">Adicione cada curso ou certificação. As datas são opcionais: informe mês e ano ou somente o ano.</p>
              <Repetidor
                id="cursos"
                rotulo="Curso"
                tipo="curso"
                max={limites.cursos}
                linhas={form.cursos}
                invalido={invalidoCursos}
                bloqueado={carregando}
                onChange={(linhas) => mudarLinhas('cursos', linhas)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="diferenciais">
                Diferenciais e Pontos Fortes
              </label>
              <input
                id="diferenciais"
                className="field-input"
                type="text"
                placeholder="Ex: Pontual, disciplina rígida, facilidade com EPIs e normas de segurança"
                value={form.diferenciais}
                onChange={(e) => campo('diferenciais', e.target.value)}
              />
              <small className="hint">
                Destaque pontos como pontualidade, disciplina ou facilidade com normas. Separe os itens por vírgula.
              </small>
            </div>

            <div>
              <label className="field-label" htmlFor="modelo">
                Modelo de IA
              </label>
              <select id="modelo" className="field-input" value={modelo} onChange={(e) => setModelo(e.target.value)}>
                {modelos.map((opcao) => (
                  <option key={opcao.id} value={opcao.id}>
                    {opcao.label}
                  </option>
                ))}
              </select>
              <small className="hint">
                O modelo rápido responde em poucos segundos. Se ele falhar ou demorar, o app tenta outro automaticamente.
              </small>
            </div>

            <button type="submit" className="btn btn-primary" disabled={carregando}>
              {carregando ? 'Gerando currículo...' : 'Gerar Currículo Perfeito'}
            </button>
            <button type="button" className="btn btn-outline" onClick={limparDados}>
              Limpar dados salvos
            </button>
          </form>
        </div>

        <div className="sidebar">
          <div className="panel-help">
            <h3>Foco no Diferencial Prático</h3>
            <p>
              O agente de IA vai estruturar as informações para valorizar sua versatilidade, disposição e conhecimentos
              práticos, com um currículo direto ao ponto. O app verifica se cabe em uma página A4.
            </p>
          </div>

          {erro ? (
            <div ref={erroRef} className="alert alert-error" role="alert">
              <p className="alert-title">{erro.titulo}</p>
              <p className="alert-message">{erro.mensagem}</p>
              <div className="alert-actions">
                {erro.podeTentar ? (
                  <button type="button" className="btn btn-danger btn-sm" onClick={tentarNovamente}>
                    Tentar novamente
                  </button>
                ) : null}
                <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setErro(null)}>
                  Fechar
                </button>
              </div>
            </div>
          ) : null}

          {carregando && progresso ? (
            <div className="panel-progress">
              <div className="progress-row">
                <span className="spinner" aria-hidden="true" />
                <div>
                  <p className="progress-title" role="status" aria-live="polite">
                    {progresso.texto}
                  </p>
                  <p className="progress-detail">{progresso.detalhe}</p>
                </div>
              </div>
            </div>
          ) : null}

          {carregando ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setProgresso((atual) => (atual ? { ...atual, texto: 'Cancelando…' } : atual));
                controllerRef.current?.abort();
              }}
            >
              Cancelar geração
            </button>
          ) : null}

          {curriculo ? (
            <div className="actions">
              <button type="button" className="btn btn-success" onClick={() => window.print()}>
                Imprimir / Salvar em PDF
              </button>
              <button type="button" className="btn btn-neutral" onClick={() => void copiar()}>
                Copiar como texto
              </button>
              <p className={ajuste?.clase || 'status'} aria-live="polite">
                {ajuste?.texto || ''}
              </p>
              {meta ? (
                <p className="info">
                  Gerado com {meta.label}
                  {meta.fallback ? ' (modelo reserva)' : ''} em {(meta.elapsedMs / 1000).toFixed(1)}s.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div ref={perguntasRef}>
        <PainelPerguntas
          perguntas={perguntas}
          respostas={respostas}
          bloqueado={carregando}
          onResposta={(pergunta, resposta) =>
            setRespostas((atual) => {
              const outras = atual.filter((item) => item.pergunta !== pergunta);
              return resposta.trim() ? [...outras, { pergunta, resposta }] : outras;
            })
          }
          onRefinar={refinar}
          onManter={() => {
            setPerguntas([]);
            notificar('Currículo mantido como estava.');
          }}
        />
      </div>

      {curriculo ? <FolhaCurriculo curriculo={curriculo} folhaRef={folhaRef} onAjuste={registrarAjuste} /> : null}

      <div className={'notificacao' + (notificacao ? ' visivel' : '')} role="status" aria-live="polite" aria-atomic="true">
        {notificacao}
      </div>
    </>
  );
}
