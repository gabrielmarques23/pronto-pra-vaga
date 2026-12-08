import { limites } from './config';
import { formatarPeriodo, linhaEmBranco } from './periodo';
import type { DadosGeracao, Formulario, RespostaPergunta } from './types';

const cortes = {
  nome: 120,
  email: 160,
  telefone: 40,
  cidade: 120,
  objetivo: 160,
  formacao: 200,
  cargo: 120,
  empresa: 120,
  periodo: 60,
  curso: 160,
  item: 300,
  pergunta: 400,
  resposta: 600
};

export function dividirLinhas(valor: string): string[] {
  return String(valor || '')
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean);
}

export function dividirLista(valor: string): string[] {
  return String(valor || '')
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function montarDados(formulario: Formulario): DadosGeracao {
  const experiencias = (formulario.experiencias || [])
    .filter((linha) => !linhaEmBranco(linha))
    .filter((linha) => linha.cargo || linha.empresa || linha.atividades)
    .slice(0, limites.experiencias)
    .map((linha) => ({
      cargo: linha.cargo,
      empresa: linha.empresa,
      periodo: formatarPeriodo(linha, 'Atual'),
      atividades: dividirLinhas(linha.atividades).slice(0, limites.atividades)
    }));

  const cursos = (formulario.cursos || [])
    .filter((linha) => !linhaEmBranco(linha))
    .filter((linha) => linha.nome)
    .slice(0, limites.cursos)
    .map((linha) => ({
      nome: linha.nome,
      periodo: formatarPeriodo(linha, 'Em andamento')
    }));

  return {
    nome: formulario.nome.trim(),
    email: formulario.email.trim(),
    telefone: formulario.telefone.trim(),
    cidade: formulario.endereco.trim(),
    objetivo: formulario.objetivo.trim(),
    habilidades: dividirLista(formulario.habilidades).slice(0, limites.habilidades),
    experiencias,
    formacao: formulario.formacao.trim(),
    cursos,
    diferenciais: dividirLista(formulario.diferenciais).slice(0, limites.diferenciais)
  };
}

function texto(valor: unknown, limite: number): string {
  return (typeof valor === 'string' ? valor : '').trim().slice(0, limite);
}

function itens(valor: unknown, limite: number, maximo: number): string[] {
  return (Array.isArray(valor) ? valor : [])
    .map((item) => texto(item, limite))
    .filter(Boolean)
    .slice(0, maximo);
}

/**
 * Revalida o corpo recebido do navegador. Os limites do formulário são de
 * interface; aqui eles voltam a ser aplicados porque o conteúdo vai para o
 * prompt do modelo e para o log da requisição.
 */
export function sanitizarDados(bruto: unknown): DadosGeracao {
  const dados = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const experiencias = (Array.isArray(dados.experiencias) ? dados.experiencias : [])
    .slice(0, limites.experiencias)
    .map((item) => {
      const exp = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        cargo: texto(exp.cargo, cortes.cargo),
        empresa: texto(exp.empresa, cortes.empresa),
        periodo: texto(exp.periodo, cortes.periodo),
        atividades: itens(exp.atividades, cortes.item, limites.atividades)
      };
    })
    .filter((exp) => exp.cargo || exp.empresa || exp.atividades.length);

  const cursos = (Array.isArray(dados.cursos) ? dados.cursos : [])
    .slice(0, limites.cursos)
    .map((item) => {
      const curso = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return { nome: texto(curso.nome, cortes.curso), periodo: texto(curso.periodo, cortes.periodo) };
    })
    .filter((curso) => curso.nome);

  return {
    nome: texto(dados.nome, cortes.nome),
    email: texto(dados.email, cortes.email),
    telefone: texto(dados.telefone, cortes.telefone),
    cidade: texto(dados.cidade, cortes.cidade),
    objetivo: texto(dados.objetivo, cortes.objetivo),
    habilidades: itens(dados.habilidades, cortes.item, limites.habilidades),
    experiencias,
    formacao: texto(dados.formacao, cortes.formacao),
    cursos,
    diferenciais: itens(dados.diferenciais, cortes.item, limites.diferenciais)
  };
}

export function sanitizarRespostas(bruto: unknown): RespostaPergunta[] {
  return (Array.isArray(bruto) ? bruto : [])
    .slice(0, limites.perguntas)
    .map((item) => {
      const resposta = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return { pergunta: texto(resposta.pergunta, cortes.pergunta), resposta: texto(resposta.resposta, cortes.resposta) };
    })
    .filter((item) => item.pergunta && item.resposta);
}
