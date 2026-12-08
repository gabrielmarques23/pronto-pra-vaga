'use client';

import { useRef } from 'react';
import { ANO_ATUAL, ANO_MINIMO, MESES, linhaVazia } from '@/lib/periodo';
import type { LinhaRepetidor } from '@/lib/types';

export type CampoInvalido = { indice: number; campo: keyof LinhaRepetidor } | null;

type Props = {
  id: string;
  rotulo: string;
  tipo: 'experiencia' | 'curso';
  max: number;
  linhas: LinhaRepetidor[];
  invalido: CampoInvalido;
  bloqueado: boolean;
  onChange: (linhas: LinhaRepetidor[]) => void;
};

function opcoesMes() {
  return MESES.map((nome, indice) => (
    <option key={nome} value={String(indice + 1).padStart(2, '0')}>
      {nome}
    </option>
  ));
}

export default function Repetidor({ id, rotulo, tipo, max, linhas, invalido, bloqueado, onChange }: Props) {
  const raizRef = useRef<HTMLDivElement | null>(null);

  function alterar(indice: number, campo: keyof LinhaRepetidor, valor: string | boolean) {
    onChange(
      linhas.map((linha, posicao) =>
        posicao === indice
          ? {
              ...linha,
              [campo]: valor,
              ...(campo === 'emAndamento' && valor ? { fimMes: '', fimAno: '' } : {})
            }
          : linha
      )
    );
  }

  function adicionar() {
    if (linhas.length >= max) return;
    const indice = linhas.length;
    onChange([...linhas, linhaVazia()]);
    requestAnimationFrame(() => {
      const novo = raizRef.current?.querySelectorAll('fieldset')[indice];
      novo?.querySelector<HTMLElement>('input, select, textarea')?.focus();
    });
  }

  function remover(indice: number) {
    if (linhas.length <= 1) return;
    onChange(linhas.filter((_, posicao) => posicao !== indice));
  }

  function invalida(indice: number, campo: keyof LinhaRepetidor): boolean {
    return Boolean(invalido && invalido.indice === indice && invalido.campo === campo);
  }

  const fimDesabilitado = (linha: LinhaRepetidor) => linha.emAndamento || bloqueado;
  const nomeCampo = tipo === 'experiencia' ? 'experiência' : 'curso';

  return (
    <div className="repeater" id={id} ref={raizRef}>
      <div className="repeater-items">
        {linhas.map((linha, indice) => (
          <fieldset key={indice} className="repeater-item" data-row={indice}>
            <legend className="repeater-legend">
              {rotulo} {indice + 1}
            </legend>
            <button
              type="button"
              className="btn-link btn-remove"
              hidden={linhas.length <= 1}
              disabled={bloqueado}
              aria-label={'Remover ' + rotulo.toLowerCase() + ' ' + (indice + 1)}
              onClick={() => remover(indice)}
            >
              Remover
            </button>

            {tipo === 'experiencia' ? (
              <>
                <label className="field-label">
                  Cargo
                  <input
                    type="text"
                    className="field-input"
                    data-field="cargo"
                    placeholder="Ex: Auxiliar de Produção"
                    autoComplete="organization-title"
                    value={linha.cargo}
                    disabled={bloqueado}
                    aria-invalid={invalida(indice, 'cargo') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'cargo', evento.target.value)}
                  />
                </label>
                <label className="field-label">
                  Empresa
                  <input
                    type="text"
                    className="field-input"
                    data-field="empresa"
                    placeholder="Ex: Indústria ABC"
                    autoComplete="organization"
                    value={linha.empresa}
                    disabled={bloqueado}
                    aria-invalid={invalida(indice, 'empresa') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'empresa', evento.target.value)}
                  />
                </label>
              </>
            ) : (
              <label className="field-label">
                Curso ou certificação
                <input
                  type="text"
                  className="field-input"
                  data-field="nome"
                  placeholder="Ex: NR-35 - Trabalho em Altura"
                  value={linha.nome}
                  disabled={bloqueado}
                  aria-invalid={invalida(indice, 'nome') ? 'true' : undefined}
                  onChange={(evento) => alterar(indice, 'nome', evento.target.value)}
                />
              </label>
            )}

            <div className="date-fields">
              <div className="date-group">
                <span className="field-label">Início</span>
                <div className="date-inputs">
                  <select
                    className="field-input date-month"
                    data-field="inicioMes"
                    aria-label="Mês de início"
                    value={linha.inicioMes}
                    disabled={bloqueado}
                    aria-invalid={invalida(indice, 'inicioMes') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'inicioMes', evento.target.value)}
                  >
                    <option value="">Mês</option>
                    {opcoesMes()}
                  </select>
                  <input
                    type="text"
                    className="field-input date-year"
                    data-field="inicioAno"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Ano"
                    aria-label="Ano de início"
                    value={linha.inicioAno}
                    disabled={bloqueado}
                    aria-invalid={invalida(indice, 'inicioAno') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'inicioAno', evento.target.value.replace(/\D/g, ''))}
                  />
                </div>
              </div>
              <div className="date-group">
                <span className="field-label">Fim</span>
                <div className="date-inputs">
                  <select
                    className="field-input date-month"
                    data-field="fimMes"
                    aria-label="Mês de fim"
                    value={linha.fimMes}
                    disabled={fimDesabilitado(linha)}
                    aria-invalid={invalida(indice, 'fimMes') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'fimMes', evento.target.value)}
                  >
                    <option value="">Mês</option>
                    {opcoesMes()}
                  </select>
                  <input
                    type="text"
                    className="field-input date-year"
                    data-field="fimAno"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Ano"
                    aria-label="Ano de fim"
                    value={linha.fimAno}
                    disabled={fimDesabilitado(linha)}
                    aria-invalid={invalida(indice, 'fimAno') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'fimAno', evento.target.value.replace(/\D/g, ''))}
                  />
                </div>
              </div>
            </div>

            <label className="check">
              <input
                type="checkbox"
                data-field="emAndamento"
                checked={linha.emAndamento}
                disabled={bloqueado}
                onChange={(evento) => alterar(indice, 'emAndamento', evento.target.checked)}
              />
              Em andamento
            </label>

            {tipo === 'experiencia' ? (
              <>
                <label className="field-label">
                  Atividades
                  <textarea
                    className="field-input"
                    rows={3}
                    data-field="atividades"
                    placeholder="Uma atividade por linha. Ex: Montagem de peças na linha de produção."
                    value={linha.atividades}
                    disabled={bloqueado}
                    aria-invalid={invalida(indice, 'atividades') ? 'true' : undefined}
                    onChange={(evento) => alterar(indice, 'atividades', evento.target.value)}
                  />
                </label>
                <small className="hint">
                  Uma atividade por linha, até 4. Se o fim ficar vazio, marque “Em andamento”.
                </small>
              </>
            ) : (
              <small className="hint">
                Datas opcionais. Informe meses e anos entre {ANO_MINIMO} e {ANO_ATUAL}.
              </small>
            )}
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-outline btn-add"
        disabled={linhas.length >= max || bloqueado}
        onClick={adicionar}
      >
        + Adicionar {nomeCampo}
      </button>
    </div>
  );
}
