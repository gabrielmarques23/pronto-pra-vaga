export type LinhaRepetidor = {
  cargo: string;
  empresa: string;
  nome: string;
  inicioMes: string;
  inicioAno: string;
  fimMes: string;
  fimAno: string;
  emAndamento: boolean;
  atividades: string;
};

export type Formulario = {
  version: number;
  nome: string;
  email: string;
  telefone: string;
  endereco: string;
  objetivo: string;
  habilidades: string;
  formacao: string;
  diferenciais: string;
  experiencias: LinhaRepetidor[];
  cursos: LinhaRepetidor[];
};

export type ExperienciaEnviada = {
  cargo: string;
  empresa: string;
  periodo: string;
  atividades: string[];
};

export type CursoEnviado = {
  nome: string;
  periodo: string;
};

export type DadosGeracao = {
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  objetivo: string;
  habilidades: string[];
  experiencias: ExperienciaEnviada[];
  formacao: string;
  cursos: CursoEnviado[];
  diferenciais: string[];
};

export type RespostaPergunta = {
  pergunta: string;
  resposta: string;
};

export type Curriculo = {
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  objetivo: string;
  resumo: string;
  experiencias: {
    empresa: string;
    cargo: string;
    periodo: string;
    atividades: string[];
  }[];
  habilidades: string[];
  formacao: string;
  cursos: { nome: string; periodo: string }[];
  diferenciais: string[];
  pontosDeAtencao: string[];
};

export type MetaGeracao = {
  model: string;
  label: string;
  elapsedMs: number;
  fallback: boolean;
  tentativas: number;
};

export type EventoGeracao =
  | { type: 'progresso'; model: string; label: string; attempt: number; total: number; elapsedMs: number }
  | { type: 'concluido'; curriculo: Curriculo; meta: MetaGeracao }
  | { type: 'erro'; message: string; retryable: boolean };
