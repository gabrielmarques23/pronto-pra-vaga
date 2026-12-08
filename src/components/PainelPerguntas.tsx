'use client';

import type { RespostaPergunta } from '@/lib/types';

type Props = {
  perguntas: string[];
  respostas: RespostaPergunta[];
  bloqueado: boolean;
  onResposta: (pergunta: string, resposta: string) => void;
  onRefinar: () => void;
  onManter: () => void;
};

export default function PainelPerguntas({ perguntas, respostas, bloqueado, onResposta, onRefinar, onManter }: Props) {
  if (!perguntas.length) return null;

  return (
    <section id="pontosAtencaoArea" className="card no-print" aria-labelledby="pontosAtencaoTitulo">
      <h3 id="pontosAtencaoTitulo" className="card-title">
        Perguntas para melhorar seu currículo
      </h3>
      <p className="hint">
        A IA apontou informações que faltaram. Responda o que souber e gere novamente; as respostas são usadas apenas
        para completar esses pontos, sem inventar dados.
      </p>
      <div className="perguntas-lista">
        {perguntas.map((pergunta, indice) => {
          const previa = respostas.find((item) => item.pergunta === pergunta)?.resposta || '';
          return (
            <div className="pergunta-item" key={pergunta + indice}>
              <label className="field-label" htmlFor={'pergunta' + (indice + 1)}>
                {pergunta}
                <textarea
                  id={'pergunta' + (indice + 1)}
                  className="field-input"
                  rows={2}
                  placeholder="Escreva sua resposta (opcional)"
                  value={previa}
                  disabled={bloqueado}
                  onChange={(evento) => onResposta(pergunta, evento.target.value)}
                />
              </label>
            </div>
          );
        })}
      </div>
      <div className="field-actions">
        <button type="button" className="btn btn-primary" disabled={bloqueado} onClick={onRefinar}>
          Gerar novamente com as respostas
        </button>
        <button type="button" className="btn btn-outline" disabled={bloqueado} onClick={onManter}>
          Manter currículo atual
        </button>
      </div>
    </section>
  );
}
