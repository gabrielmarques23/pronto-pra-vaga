const ESCALA_MINIMA = 0.9;
const PASSO_ESCALA = 0.02;
const MAX_RESPIRO = 40;
const RESPIRO_SEGURANCA = 3;

export type AjusteA4 = { escala: number; respiro: number; coube: boolean };

/** Mede uma cópia nas dimensões de impressão, independente da largura da tela. */
export function calcularAjusteA4(folha: HTMLElement): AjusteA4 {
  const medicao = folha.cloneNode(true) as HTMLElement;
  medicao.removeAttribute('id');
  medicao.removeAttribute('tabindex');
  medicao.setAttribute('aria-hidden', 'true');
  medicao.inert = true;
  Object.assign(medicao.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    width: '210mm',
    minWidth: '0',
    maxWidth: 'none',
    height: '296.8mm',
    minHeight: '0',
    maxHeight: 'none',
    padding: '12mm',
    margin: '0',
    overflow: 'visible',
    transform: 'none'
  });
  medicao.style.setProperty('--escala', '1');
  medicao.style.setProperty('--respiro', '0px');
  folha.ownerDocument.body.appendChild(medicao);

  try {
    const disponivel = medicao.getBoundingClientRect().height;
    medicao.style.height = 'auto';
    const cabe = (folga = 0) => medicao.getBoundingClientRect().height <= disponivel - folga;
    let escala = 1;
    let respiro = 0;

    if (cabe(RESPIRO_SEGURANCA)) {
      let baixo = 0;
      let alto = MAX_RESPIRO;
      while (baixo <= alto) {
        const meio = Math.floor((baixo + alto) / 2);
        medicao.style.setProperty('--respiro', `${meio}px`);
        if (cabe(RESPIRO_SEGURANCA)) {
          respiro = meio;
          baixo = meio + 1;
        } else {
          alto = meio - 1;
        }
      }
      medicao.style.setProperty('--respiro', `${respiro}px`);
    } else {
      while (escala > ESCALA_MINIMA && !cabe(RESPIRO_SEGURANCA)) {
        escala = Math.max(ESCALA_MINIMA, Math.round((escala - PASSO_ESCALA) * 100) / 100);
        medicao.style.setProperty('--escala', String(escala));
      }
    }

    return { escala, respiro, coube: cabe(RESPIRO_SEGURANCA) };
  } finally {
    medicao.remove();
  }
}
