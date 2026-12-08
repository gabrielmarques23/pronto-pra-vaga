import { limiteUso } from './config';

// Contador em memória, válido dentro de uma única instância do servidor.
// Serve para o serviço não ser usado sem limite por quem conhece a URL; não é
// uma cota confiável quando há várias instâncias ou o processo reinicia.
const janelas = new Map<string, number[]>();

export function permitir(chave: string, agora = Date.now()): boolean {
  const anteriores = (janelas.get(chave) || []).filter((momento) => agora - momento < limiteUso.janelaMs);
  if (anteriores.length >= limiteUso.maximoPorJanela) {
    janelas.set(chave, anteriores);
    return false;
  }
  anteriores.push(agora);
  janelas.set(chave, anteriores);

  if (janelas.size > 5000) {
    for (const [entrada, momentos] of janelas) {
      if (!momentos.some((momento) => agora - momento < limiteUso.janelaMs)) janelas.delete(entrada);
    }
  }
  return true;
}

export function identificadorDaRequisicao(request: Request): string {
  const encaminhado = request.headers.get('x-forwarded-for');
  const origem = encaminhado ? encaminhado.split(',')[0].trim() : request.headers.get('x-real-ip') || '';
  return origem || 'sem-ip';
}
