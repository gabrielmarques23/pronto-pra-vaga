'use client';

import { useEffect, type RefObject } from 'react';
import { limites } from '@/lib/config';
import { calcularAjusteA4 } from '@/lib/ajuste-a4';
import type { Curriculo } from '@/lib/types';

export type EstadoAjuste = { texto: string; clase: string };

type Props = {
  curriculo: Curriculo;
  folhaRef: RefObject<HTMLElement | null>;
  onAjuste: (estado: EstadoAjuste) => void;
};

function itensLista(valores: string[], limite: number): string[] {
  return valores.map((valor) => valor.trim()).filter(Boolean).slice(0, limite);
}

export default function FolhaCurriculo({ curriculo, folhaRef, onAjuste }: Props) {
  useEffect(() => {
    const folha = folhaRef.current;
    if (!folha) return;
    document.documentElement.classList.add('cv-ready');

    let ativo = true;

    function ajustar(): void {
      const el = folhaRef.current;
      if (!ativo || !el) return;

      const { escala, respiro, coube } = calcularAjusteA4(el);
      el.style.setProperty('--escala', String(escala));
      el.style.setProperty('--respiro', `${respiro}px`);
      el.classList.toggle('cv-overflow', !coube);
      document.documentElement.classList.toggle('cv-overflow', !coube);

      if (coube && escala < 1) {
        onAjuste({
          texto: '✓ O currículo cabe em uma página A4 (ajustado para ' + Math.round(escala * 100) + '%).',
          clase: 'status status-ok'
        });
      } else if (coube && respiro > 0) {
        onAjuste({
          texto: '✓ O currículo cabe em uma página A4, com o espaçamento ampliado para preencher melhor a folha.',
          clase: 'status status-ok'
        });
      } else if (coube) {
        onAjuste({ texto: '✓ O currículo cabe em uma página A4.', clase: 'status status-ok' });
      } else {
        onAjuste({
          texto:
            '⚠ O currículo ainda excede uma página. Ele será impresso em mais de uma página para não cortar o conteúdo — reduza o texto para caber em uma.',
          clase: 'status status-warn'
        });
      }
    }

    const quadro = requestAnimationFrame(ajustar);
    if (document.fonts?.ready) document.fonts.ready.then(ajustar).catch(() => {});

    let temporizador: ReturnType<typeof setTimeout> | null = null;
    const aoRedimensionar = () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = setTimeout(ajustar, 150);
    };
    window.addEventListener('resize', aoRedimensionar);

    return () => {
      ativo = false;
      cancelAnimationFrame(quadro);
      if (temporizador) clearTimeout(temporizador);
      window.removeEventListener('resize', aoRedimensionar);
      document.documentElement.classList.remove('cv-ready', 'cv-overflow');
    };
  }, [curriculo, folhaRef, onAjuste]);

  const contato = [curriculo.telefone, curriculo.email, curriculo.cidade].filter(Boolean).join(' • ');
  const habilidades = itensLista(curriculo.habilidades, limites.habilidades);
  const diferenciais = itensLista(curriculo.diferenciais, limites.diferenciais);

  return (
    <main className="cv-sheet" tabIndex={-1} aria-label="Currículo gerado" ref={folhaRef as React.Ref<HTMLElement>}>
      <header className="cv-header">
        <h1>{curriculo.nome || 'Currículo'}</h1>
        {contato ? <p className="cv-contact">{contato}</p> : null}
      </header>

      {curriculo.objetivo ? (
        <section className="cv-section">
          <h2>Objetivo profissional</h2>
          <p>{curriculo.objetivo}</p>
        </section>
      ) : null}

      {curriculo.resumo ? (
        <section className="cv-section">
          <h2>Perfil profissional</h2>
          <p>{curriculo.resumo}</p>
        </section>
      ) : null}

      {curriculo.experiencias.length ? (
        <section className="cv-section">
          <h2>Experiência profissional</h2>
          {curriculo.experiencias.slice(0, limites.experiencias).map((experiencia, indice) => {
            const titulo = [experiencia.cargo, experiencia.empresa].filter(Boolean).join(' — ');
            const atividades = itensLista(experiencia.atividades, limites.atividades);
            return (
              <article className="cv-experience" key={indice}>
                {titulo ? <h3>{titulo}</h3> : null}
                {experiencia.periodo ? <p className="cv-period">{experiencia.periodo}</p> : null}
                {atividades.length ? (
                  <ul>
                    {atividades.map((atividade, posicao) => (
                      <li key={posicao}>{atividade}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </section>
      ) : null}

      {habilidades.length ? (
        <section className="cv-section">
          <h2>Habilidades e competências</h2>
          <ul>
            {habilidades.map((habilidade, indice) => (
              <li key={indice}>{habilidade}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {curriculo.formacao ? (
        <section className="cv-section">
          <h2>Formação</h2>
          <p>{curriculo.formacao}</p>
        </section>
      ) : null}

      {curriculo.cursos.length ? (
        <section className="cv-section">
          <h2>Cursos e certificações</h2>
          <ul>
            {curriculo.cursos.slice(0, limites.cursos).map((curso, indice) => (
              <li className="cv-course" key={indice}>
                {curso.nome}
                {curso.periodo ? (
                  <>
                    {' — '}
                    <span className="cv-period">{curso.periodo}</span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {diferenciais.length ? (
        <section className="cv-section">
          <h2>Diferenciais</h2>
          <ul>
            {diferenciais.map((diferencial, indice) => (
              <li key={indice}>{diferencial}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
