import {
  endpointGeracao,
  maxOutputTokens,
  modelos,
  requestTimeoutMs,
  temperatura,
  totalDeadlineMs,
  limites,
  type OpcaoModelo
} from './config';
import { buildUserPrompt, responseSchema, systemInstruction } from './prompt';
import type { Curriculo, DadosGeracao, MetaGeracao, RespostaPergunta } from './types';

export type ErroGeracao = Error & {
  code?: 'TIMEOUT' | 'NETWORK' | 'EMPTY' | 'MAX_TOKENS' | 'API';
  retryable?: boolean;
  fatal?: boolean;
  detail?: string;
};

export class CanceladoError extends Error {
  name = 'AbortError';
  constructor() {
    super('A geração foi cancelada.');
  }
}

function remaining(deadline: number): number {
  return Math.max(0, deadline - Date.now());
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new CanceladoError());
      return;
    }
    const timer = setTimeout(resolve, ms);
    if (!signal) return;
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new CanceladoError());
    }, { once: true });
  });
}

// Mensagens exibidas ao cidadão. Detalhes técnicos ficam apenas em `detail`,
// porque a chave é da prefeitura e o usuário não tem o que corrigir nela.
function erroAmigavel(status: number, apiMessage: string): ErroGeracao {
  const detail = String(apiMessage || '');
  const mensagens: Record<number, string> = {
    400: 'A solicitação não foi aceita. Revise os dados informados e tente novamente.',
    401: 'O serviço de geração está indisponível no momento. Tente novamente mais tarde.',
    403: 'O serviço de geração recusou a solicitação. Tente novamente mais tarde.',
    404: 'O modelo não foi encontrado. O app vai tentar um modelo alternativo.',
    408: 'O Gemini demorou demais para responder. Tente novamente.',
    429: 'O limite de uso do serviço foi atingido. Aguarde alguns minutos e tente novamente.',
    500: 'O serviço do Gemini está instável. Tente novamente em instantes.',
    502: 'O serviço do Gemini está instável. Tente novamente em instantes.',
    503: 'O serviço do Gemini está temporariamente indisponível.',
    504: 'O Gemini demorou demais para responder. Tente novamente.'
  };

  // O Google responde 400 (não 401) quando a chave é rejeitada, então o texto
  // do erro também precisa ser olhado. Trocar de modelo não resolve problema de
  // chave: marcar como fatal evita as duas tentativas seguintes.
  const problemaDeChave =
    status === 401 || status === 403 || (status === 400 && /api[_ ]?key|rejected|referrer|referer/i.test(detail));

  const error: ErroGeracao = new Error(
    (problemaDeChave
      ? 'O serviço de geração está indisponível no momento. Tente novamente mais tarde ou avise a equipe responsável pelo site.'
      : mensagens[status]) || 'Não foi possível gerar o currículo. Tente novamente.'
  );
  error.code = 'API';
  error.detail = detail;
  error.retryable = status === 408 || status === 429 || status >= 500;
  error.fatal = problemaDeChave;
  return error;
}

function filaDeModelos(selecionado: string | undefined): OpcaoModelo[] {
  const lista = modelos.slice();
  if (!selecionado) return lista;
  const escolhido = lista.filter((modelo) => modelo.id === selecionado);
  const restantes = lista.filter((modelo) => modelo.id !== selecionado);
  return escolhido.concat(restantes);
}

function configGeracao(modelo: OpcaoModelo) {
  const config: Record<string, unknown> = {
    responseMimeType: 'application/json',
    responseSchema,
    maxOutputTokens,
    temperature: temperatura // nomes de campo definidos pela API do Google
  };
  if (modelo.thinkingLevel) {
    config.thinkingConfig = { thinkingLevel: modelo.thinkingLevel };
  }
  return config;
}

function coletarTexto(candidate: unknown): string {
  const parts =
    ((candidate as { content?: { parts?: unknown[] } } | undefined)?.content?.parts as
      | { thought?: boolean; text?: unknown }[]
      | undefined) || [];
  return parts
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => String(part.text))
    .join('')
    .trim();
}

export function parseJson(raw: string): unknown {
  let text = String(raw || '').trim();
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1).trim();
  if (!text) throw new Error('O Gemini não retornou conteúdo de currículo. Tente novamente.');
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  try {
    return JSON.parse(text);
  } catch {
    /* tenta recortar abaixo */
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      /* formato inválido */
    }
  }
  throw new Error('A resposta do Gemini veio em formato inválido. Tente gerar novamente.');
}

function texto(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function lista(value: unknown): string[] {
  return Array.isArray(value) ? value.map(texto).filter(Boolean) : [];
}

function normalizarCurso(item: unknown): { nome: string; periodo: string } {
  if (typeof item === 'string') return { nome: item.trim(), periodo: '' };
  if (!item || typeof item !== 'object') return { nome: '', periodo: '' };
  const raw = item as Record<string, unknown>;
  return { nome: texto(raw.nome), periodo: texto(raw.periodo) };
}

export function normalizarCurriculo(bruto: unknown): Curriculo {
  const cv = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const experiencias = Array.isArray(cv.experiencias) ? cv.experiencias : [];
  return {
    nome: texto(cv.nome),
    email: texto(cv.email),
    telefone: texto(cv.telefone),
    cidade: texto(cv.cidade),
    objetivo: texto(cv.objetivo),
    resumo: texto(cv.resumo),
    experiencias: experiencias
      .map((item) => {
        const exp = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          empresa: texto(exp.empresa),
          cargo: texto(exp.cargo),
          periodo: texto(exp.periodo),
          atividades: lista(exp.atividades).slice(0, limites.atividades)
        };
      })
      .filter((exp) => exp.empresa || exp.cargo || exp.atividades.length)
      .slice(0, limites.experiencias),
    habilidades: lista(cv.habilidades).slice(0, limites.habilidades),
    formacao: texto(cv.formacao),
    cursos: (Array.isArray(cv.cursos) ? cv.cursos : [])
      .map(normalizarCurso)
      .filter((curso) => curso.nome)
      .slice(0, limites.cursos),
    diferenciais: lista(cv.diferenciais).slice(0, limites.diferenciais),
    pontosDeAtencao: lista(cv.pontosDeAtencao).slice(0, limites.pontosAtencao)
  };
}

function temConteudo(cv: Curriculo): boolean {
  return Boolean(cv.nome || cv.objetivo || cv.resumo || cv.experiencias.length || cv.habilidades.length);
}

async function chamarModelo(
  apiKey: string,
  dados: DadosGeracao,
  respostasAdicionais: RespostaPergunta[],
  modelo: OpcaoModelo,
  signal: AbortSignal | undefined,
  deadline: number
): Promise<Curriculo> {
  const controller = new AbortController();
  let estourouTempo = false;
  const allotment = Math.max(5000, Math.min(requestTimeoutMs, remaining(deadline)));
  const timeoutId = setTimeout(() => {
    estourouTempo = true;
    controller.abort();
  }, allotment);
  const aoCancelar = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new CanceladoError();
    }
    signal.addEventListener('abort', aoCancelar, { once: true });
  }

  try {
    const response = await fetch(endpointGeracao + modelo.id + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(dados, respostasAdicionais) }] }],
        generationConfig: configGeracao(modelo)
      })
    });
    const data = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: unknown[];
      promptFeedback?: { blockReason?: string };
    };
    if (!response.ok) throw erroAmigavel(response.status, data.error?.message || '');

    const candidate = data.candidates?.[0] as
      | { finishReason?: string; content?: { parts?: unknown[] } }
      | undefined;
    if (!candidate) {
      const motivo = data.promptFeedback?.blockReason;
      const error: ErroGeracao = new Error(
        motivo
          ? 'A solicitação foi bloqueada pelo filtro de segurança (' + motivo + '). Revise o texto enviado.'
          : 'O Gemini retornou uma resposta vazia. Tente novamente.'
      );
      error.code = 'EMPTY';
      throw error;
    }
    if (candidate.finishReason === 'MAX_TOKENS') {
      const error: ErroGeracao = new Error(
        'O Gemini não conseguiu concluir o currículo dentro do limite de tamanho. O app vai tentar um modelo alternativo.'
      );
      error.code = 'MAX_TOKENS';
      error.retryable = true;
      throw error;
    }

    const conteudo = coletarTexto(candidate);
    if (!conteudo) {
      const error: ErroGeracao = new Error('O Gemini não retornou conteúdo de currículo. Tente novamente.');
      error.code = 'EMPTY';
      throw error;
    }
    const cv = normalizarCurriculo(parseJson(conteudo));
    if (!temConteudo(cv)) {
      const error: ErroGeracao = new Error('O Gemini retornou um currículo vazio. Tente novamente.');
      error.code = 'EMPTY';
      throw error;
    }
    return cv;
  } catch (error) {
    if (signal?.aborted) throw new CanceladoError();
    if (estourouTempo) {
      const timeout: ErroGeracao = new Error(
        'A solicitação excedeu o limite de ' + Math.round(allotment / 1000) + ' segundos.'
      );
      timeout.code = 'TIMEOUT';
      timeout.retryable = true;
      throw timeout;
    }
    if (controller.signal.aborted) throw new CanceladoError();
    if (error instanceof TypeError) {
      const rede: ErroGeracao = new Error('Não foi possível conectar ao Gemini a partir do servidor. Tente novamente.');
      rede.code = 'NETWORK';
      rede.retryable = true;
      throw rede;
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', aoCancelar);
  }
}

export type OpcoesGeracao = {
  apiKey: string;
  dados: DadosGeracao;
  respostasAdicionais?: RespostaPergunta[];
  model?: string;
  signal?: AbortSignal;
  onProgress?: (info: { model: string; label: string; attempt: number; total: number; elapsedMs: number }) => void;
};

export async function gerarCurriculo(opts: OpcoesGeracao): Promise<{ curriculo: Curriculo; meta: MetaGeracao }> {
  const startedAt = Date.now();
  const deadline = startedAt + totalDeadlineMs;
  const fila = filaDeModelos(opts.model);
  const respostas = Array.isArray(opts.respostasAdicionais) ? opts.respostasAdicionais : [];
  let ultimoErro: ErroGeracao | null = null;
  let tentativas = 0;

  for (let index = 0; index < fila.length; index += 1) {
    if (opts.signal?.aborted) throw new CanceladoError();
    if (remaining(deadline) < 3000) break;
    const modelo = fila[index];
    tentativas += 1;
    opts.onProgress?.({
      model: modelo.id,
      label: modelo.label,
      attempt: tentativas,
      total: fila.length,
      elapsedMs: Date.now() - startedAt
    });
    try {
      const curriculo = await chamarModelo(opts.apiKey, opts.dados, respostas, modelo, opts.signal, deadline);
      return {
        curriculo,
        meta: {
          model: modelo.id,
          label: modelo.label,
          elapsedMs: Date.now() - startedAt,
          fallback: tentativas > 1,
          tentativas
        }
      };
    } catch (error) {
      const erro = error as ErroGeracao;
      if (erro.name === 'AbortError' || opts.signal?.aborted) throw new CanceladoError();
      ultimoErro = erro;
      console.warn('[ppv] Modelo ' + modelo.id + ' falhou: ' + erro.message, erro.detail || '');
      if (erro.fatal) break;
      if (!erro.retryable && tentativas >= fila.length) break;
      // Só espera quando a falha é temporária (cota/serviço); troca de modelo
      // imediatamente em erros de configuração.
      if (erro.retryable && remaining(deadline) > 5000) {
        await delay(Math.min(800 * tentativas, 2000), opts.signal);
      }
    }
  }

  if (!ultimoErro) {
    ultimoErro = new Error('Não foi possível gerar o currículo dentro do tempo limite. Tente novamente.') as ErroGeracao;
  }
  if (tentativas > 1 && ultimoErro.code !== 'NETWORK') {
    ultimoErro.message += ' O app tentou ' + tentativas + ' modelos.';
  }
  throw ultimoErro;
}
