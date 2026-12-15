export type NivelPensamento = 'MINIMAL' | 'LOW';

export type OpcaoModelo = {
  id: string;
  label: string;
  thinkingLevel: NivelPensamento;
};

// Ordem de preferência. Modelos "lite" respondem muito mais rápido para uma
// tarefa de estruturar texto; o Flash fica como opção de qualidade.
export const modelos: OpcaoModelo[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (rápido)', thinkingLevel: 'MINIMAL' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (reserva)', thinkingLevel: 'LOW' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (qualidade máxima)', thinkingLevel: 'LOW' }
];

export const endpointGeracao = 'https://generativelanguage.googleapis.com/v1beta/models/';

// Limite por tentativa. O modelo rápido costuma responder em poucos segundos.
export const requestTimeoutMs = 30000;
// Prazo total, somando todas as tentativas de fallback.
export const totalDeadlineMs = 60000;
// Teto de saída: evita gerações longas que estouram o tempo de espera.
export const maxOutputTokens = 4096;
export const temperatura = 0.4;

export const limites = {
  experiencias: 3,
  atividades: 4,
  habilidades: 8,
  cursos: 4,
  diferenciais: 4,
  pontosAtencao: 6,
  perguntas: 6,
  respostasHistorico: 36,
  caracteresPergunta: 400,
  caracteresResposta: 600
};

export const chavesArmazenamento = {
  form: 'ppv.form',
  model: 'ppv.model'
};

export const versaoFormulario = 2;

export const limiteUso = {
  janelaMs: 5 * 60 * 1000,
  maximoPorJanela: 10
};

export const modelosPermitidos = new Set(modelos.map((modelo) => modelo.id));
