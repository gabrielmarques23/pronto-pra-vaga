import { chavesArmazenamento, limites, versaoFormulario } from './config';
import { linhaVazia } from './periodo';
import type { Formulario, LinhaRepetidor } from './types';

function ler(storage: Storage | null, chave: string): string | null {
  try {
    return storage ? storage.getItem(chave) : null;
  } catch {
    return null;
  }
}

function escrever(storage: Storage | null, chave: string, valor: string): boolean {
  try {
    storage?.setItem(chave, valor);
    return true;
  } catch {
    return false;
  }
}

function apagar(storage: Storage | null, chave: string): void {
  try {
    storage?.removeItem(chave);
  } catch {
    /* Storage pode estar bloqueado. */
  }
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

function dividirLista(valor: unknown): string[] {
  return String(valor || '')
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizarLinha(item: unknown): LinhaRepetidor {
  const bruto = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
  return linhaVazia({
    cargo: texto(bruto.cargo),
    empresa: texto(bruto.empresa),
    nome: texto(bruto.nome),
    inicioMes: texto(bruto.inicioMes),
    inicioAno: texto(bruto.inicioAno),
    fimMes: texto(bruto.fimMes),
    fimAno: texto(bruto.fimAno),
    emAndamento: Boolean(bruto.emAndamento),
    atividades: texto(bruto.atividades)
  });
}

function campoSimples(bruto: Record<string, unknown>) {
  return {
    nome: texto(bruto.nome),
    email: texto(bruto.email),
    telefone: texto(bruto.telefone),
    endereco: texto(bruto.endereco),
    objetivo: texto(bruto.objetivo),
    habilidades: texto(bruto.habilidades),
    formacao: texto(bruto.formacao),
    diferenciais: texto(bruto.diferenciais)
  };
}

// Rascunho salvo antes de experiências e cursos terem datas próprias.
function migrar(bruto: Record<string, unknown>): Formulario {
  const experienciasTexto = texto(bruto.experiencias).trim();
  return {
    version: versaoFormulario,
    ...campoSimples(bruto),
    experiencias: experienciasTexto ? [linhaVazia({ atividades: experienciasTexto })] : [],
    cursos: dividirLista(bruto.cursos)
      .slice(0, limites.cursos)
      .map((nome) => linhaVazia({ nome }))
  };
}

function normalizarFormulario(bruto: Record<string, unknown>): Formulario {
  return {
    version: versaoFormulario,
    ...campoSimples(bruto),
    experiencias: Array.isArray(bruto.experiencias) ? bruto.experiencias.map(normalizarLinha) : [],
    cursos: Array.isArray(bruto.cursos) ? bruto.cursos.map(normalizarLinha) : []
  };
}

export function carregarFormulario(): Formulario | null {
  if (typeof window === 'undefined') return null;
  const guardado = ler(window.localStorage, chavesArmazenamento.form);
  if (!guardado) return null;
  try {
    const bruto = JSON.parse(guardado) as Record<string, unknown>;
    if (!bruto || typeof bruto !== 'object') throw new Error('Formato inválido.');
    return bruto.version === versaoFormulario ? normalizarFormulario(bruto) : migrar(bruto);
  } catch {
    apagar(window.localStorage, chavesArmazenamento.form);
    return null;
  }
}

export function salvarFormulario(dados: Partial<Formulario>): void {
  if (typeof window === 'undefined') return;
  const bruto = dados && typeof dados === 'object' ? dados : {};
  escrever(window.localStorage, chavesArmazenamento.form, JSON.stringify(normalizarFormulario(bruto as Record<string, unknown>)));
}

export function carregarModelo(): string {
  if (typeof window === 'undefined') return '';
  return ler(window.localStorage, chavesArmazenamento.model) || '';
}

export function salvarModelo(valor: string): void {
  if (typeof window === 'undefined' || !valor) return;
  escrever(window.localStorage, chavesArmazenamento.model, valor);
}

export function limparFormulario(): void {
  if (typeof window === 'undefined') return;
  apagar(window.localStorage, chavesArmazenamento.form);
}

export function limparTudo(): void {
  if (typeof window === 'undefined') return;
  apagar(window.localStorage, chavesArmazenamento.form);
  apagar(window.localStorage, chavesArmazenamento.model);
}
