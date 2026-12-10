import { modelosPermitidos } from '@/lib/config';
import { sanitizarDados, sanitizarRespostas } from '@/lib/dados';
import { CanceladoError, gerarCurriculo, type ErroGeracao } from '@/lib/gemini';
import { identificadorDaRequisicao, permitir } from '@/lib/limite';
import type { EventoGeracao } from '@/lib/types';

export const maxDuration = 60;

const MAXIMO_BYTES = 64 * 1024;
const codificador = new TextEncoder();

function falha(status: number, message: string): Response {
  const evento: EventoGeracao = { type: 'erro', message, retryable: status === 429 };
  return Response.json(evento, { status });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) {
    console.error('[ppv] GEMINI_API_KEY não configurada no servidor.');
    return falha(503, 'A geração de currículos está desativada neste momento. Avise a equipe responsável pelo site.');
  }

  if (!permitir(identificadorDaRequisicao(request))) {
    return falha(429, 'Você gerou muitos currículos em sequência. Aguarde alguns minutos e tente novamente.');
  }

  let entrada: Record<string, unknown>;
  try {
    const corpo = await request.text();
    if (corpo.length > MAXIMO_BYTES) {
      return falha(413, 'As informações enviadas são grandes demais. Reduza o texto e tente novamente.');
    }
    const bruto = JSON.parse(corpo) as unknown;
    entrada = bruto && typeof bruto === 'object' ? (bruto as Record<string, unknown>) : {};
  } catch {
    return falha(400, 'Não foi possível ler os dados enviados. Recarregue a página e tente novamente.');
  }

  const dados = sanitizarDados(entrada.dados);
  if (!dados.nome && !dados.objetivo) {
    return falha(400, 'Informe ao menos o nome e o objetivo para gerar o currículo.');
  }
  const respostasAdicionais = sanitizarRespostas(entrada.respostasAdicionais);
  const model = typeof entrada.model === 'string' && modelosPermitidos.has(entrada.model) ? entrada.model : undefined;

  // Resposta em NDJSON: o navegador vê cada tentativa de modelo enquanto ela
  // acontece, em vez de esperar a lista inteira de reservas terminar.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enviar = (evento: EventoGeracao) => {
        try {
          controller.enqueue(codificador.encode(JSON.stringify(evento) + '\n'));
        } catch {
          /* o navegador já fechou a conexão */
        }
      };

      try {
        const resultado = await gerarCurriculo({
          apiKey,
          dados,
          respostasAdicionais,
          model,
          signal: request.signal,
          onProgress: (info) => enviar({ type: 'progresso', ...info })
        });
        enviar({ type: 'concluido', curriculo: resultado.curriculo, meta: resultado.meta });
      } catch (error) {
        if (error instanceof CanceladoError || request.signal.aborted) return;
        const erro = error as ErroGeracao;
        console.error('[ppv] Falha na geração:', erro.message, erro.detail || '');
        enviar({
          type: 'erro',
          message: erro.message || 'Não foi possível gerar o currículo.',
          retryable: Boolean(erro.retryable)
        });
      }

      try {
        controller.close();
      } catch {
        /* já encerrado */
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform'
    }
  });
}
