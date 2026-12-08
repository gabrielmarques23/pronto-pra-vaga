import type { LinhaRepetidor } from './types';

export const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

export const ANO_MINIMO = 1950;
export const ANO_ATUAL = new Date().getFullYear();

export function linhaVazia(sobrescritos: Partial<LinhaRepetidor> = {}): LinhaRepetidor {
  return {
    cargo: '',
    empresa: '',
    nome: '',
    inicioMes: '',
    inicioAno: '',
    fimMes: '',
    fimAno: '',
    emAndamento: false,
    atividades: '',
    ...sobrescritos
  };
}

export function linhaEmBranco(linha: LinhaRepetidor): boolean {
  return (
    !linha.cargo &&
    !linha.empresa &&
    !linha.nome &&
    !linha.atividades &&
    !linha.inicioMes &&
    !linha.inicioAno &&
    !linha.fimMes &&
    !linha.fimAno &&
    !linha.emAndamento
  );
}

function formatarData(mes: string, ano: string): string {
  const anoSeguro = String(ano || '').trim();
  const mesSeguro = String(mes || '').trim();
  if (!anoSeguro) return '';
  return mesSeguro ? mesSeguro + '/' + anoSeguro : anoSeguro;
}

export function formatarPeriodo(linha: Partial<LinhaRepetidor>, rotuloAndamento: string): string {
  const inicio = formatarData(linha.inicioMes || '', linha.inicioAno || '');
  const fim = formatarData(linha.fimMes || '', linha.fimAno || '');
  if (linha.emAndamento) return inicio ? inicio + ' – ' + rotuloAndamento : rotuloAndamento;
  if (inicio && fim) return inicio + ' – ' + fim;
  return inicio || fim;
}

function erroDeAno(ano: string, campo: keyof LinhaRepetidor, quem: string): ErroLinha | null {
  if (!/^\d{4}$/.test(ano)) {
    return { campo, message: 'Informe o ano ' + quem + ' com 4 dígitos (ex.: 2020).' };
  }
  const numero = Number(ano);
  if (numero < ANO_MINIMO || numero > ANO_ATUAL) {
    return { campo, message: 'Informe um ano ' + quem + ' entre ' + ANO_MINIMO + ' e ' + ANO_ATUAL + '.' };
  }
  return null;
}

export type ErroLinha = {
  campo: keyof LinhaRepetidor;
  message: string;
};

export function validarLinha(linha: LinhaRepetidor, rotulo: string, posicao: number, artigo: string): ErroLinha | null {
  const quem = artigo + ' ' + rotulo + ' ' + posicao;

  if (linha.inicioMes && !linha.inicioAno) {
    return { campo: 'inicioAno', message: 'Informe o ano de início ' + quem + '.' };
  }
  if (linha.inicioAno) {
    const erro = erroDeAno(linha.inicioAno, 'inicioAno', 'de início ' + quem);
    if (erro) return erro;
  }

  const temInicio = Boolean(linha.inicioMes || linha.inicioAno);
  const temFim = Boolean(linha.fimMes || linha.fimAno);
  if (!linha.emAndamento) {
    if (linha.fimMes && !linha.fimAno) {
      return { campo: 'fimAno', message: 'Informe o ano de fim ' + quem + '.' };
    }
    if (linha.fimAno) {
      const erro = erroDeAno(linha.fimAno, 'fimAno', 'de fim ' + quem);
      if (erro) return erro;
    }
    if (temFim && !temInicio) {
      return { campo: 'inicioAno', message: 'Informe o início antes do fim ' + quem + '.' };
    }
    if (temInicio && temFim) {
      const inicio = Number(linha.inicioAno) * 100 + (linha.inicioMes ? Number(linha.inicioMes) : 0);
      const fim = Number(linha.fimAno) * 100 + (linha.fimMes ? Number(linha.fimMes) : 12);
      if (fim < inicio) {
        return { campo: 'fimAno', message: 'O fim ' + quem + ' não pode ser anterior ao início.' };
      }
    }
  }

  return null;
}

export type ResultadoValidacao = { ok: true } | { ok: false; message: string; indice: number; campo: keyof LinhaRepetidor };

export function validarLinhas(
  linhas: LinhaRepetidor[],
  rotulo: string,
  artigo: string
): ResultadoValidacao {
  for (let indice = 0; indice < linhas.length; indice += 1) {
    if (linhaEmBranco(linhas[indice])) continue;
    const erro = validarLinha(linhas[indice], rotulo, indice + 1, artigo);
    if (erro) return { ok: false, message: erro.message, indice, campo: erro.campo };
  }
  return { ok: true };
}
