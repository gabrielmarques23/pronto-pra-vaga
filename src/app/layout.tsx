import type { Metadata } from 'next';
import '@/styles/base.css';
import '@/styles/componentes.css';
import '@/styles/curriculo.css';
import '@/styles/impressao.css';

export const metadata: Metadata = {
  title: 'Pronto pra Vaga | Seu próximo passo',
  description:
    'Preencha seus dados profissionais e receba um currículo objetivo em uma página A4, pronto para imprimir ou salvar em PDF.'
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
