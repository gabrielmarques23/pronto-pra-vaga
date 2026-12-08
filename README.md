# Pronto pra Vaga (Next.js)

Gerador de currículo de uma página A4. A pessoa preenche os dados profissionais, a IA estrutura o texto e o resultado pode ser impresso, salvo em PDF ou copiado como texto.

Reescrita em Next.js do projeto [Prefeitura-de-Boituva/prontoPraVaga](https://github.com/Prefeitura-de-Boituva/prontoPraVaga), com a mesma finalidade e o mesmo conjunto de funções. A diferença central está em **quem fornece a chave do Gemini**.

## Como rodar

```bash
cp .env.example .env.local   # preencha GEMINI_API_KEY
npm install
npm run dev
```

Abra `http://localhost:3000`. Para produzir: `npm run build` e `npm start`.

A chave fica no servidor, em `GEMINI_API_KEY`. O navegador do cidadão nunca vê a chave nem fala com o Google: ele chama apenas `POST /api/generate`.

## O que o cidadão faz

1. Preenche nome, contato, objetivo, habilidades, escolaridade e diferenciais.
2. Usa **+ Adicionar experiência** e **+ Adicionar curso** para incluir quantos itens precisar (até 3 experiências e 4 cursos). As datas são opcionais e aceitam mês e ano ou somente o ano; **Em andamento** dispensa a data de fim.
3. Clica em **Gerar Currículo Perfeito**.
4. Se a IA apontar lacunas, um painel com perguntas aparece abaixo do formulário. Responda o que souber e use **Gerar novamente com as respostas**; **Manter currículo atual** apenas fecha o painel. As respostas ficam só na memória da página e não são salvas no navegador.
5. Confira o aviso de ajuste A4, que aparece ao lado do currículo.
6. Use **Imprimir / Salvar em PDF** ou **Copiar como texto**.

O rascunho do formulário é salvo no `localStorage` deste navegador e volta quando a página é recarregada. **Limpar dados salvos** remove o rascunho e a escolha de modelo.

## Estrutura

```
src/
  app/
    page.tsx                 renderiza o aplicativo
    layout.tsx               idioma pt-BR, metadados e as quatro folhas de estilo
    api/generate/route.ts    rota que guarda a chave e responde em NDJSON
  components/
    AppCurriculo.tsx         estado, validação, envio, ações de resultado
    Repetidor.tsx            linhas dinâmicas de experiências e cursos
    FolhaCurriculo.tsx       desenho do currículo e o ajuste em A4
    PainelPerguntas.tsx      perguntas de refinamento vindas da IA
  lib/
    config.ts                modelos, prazos, limites e chaves de armazenamento
    prompt.ts                schema de resposta e instruções do modelo (só no servidor)
    gemini.ts                chamada ao Gemini, alternativas de modelo e normalização
    dados.ts                 monta o payload e revalida o que chega do navegador
    periodo.ts               formatação e validação de meses e anos
    storage.ts               rascunho e modelo no navegador
    limite.ts                controle de uso em memória
    types.ts                 tipos compartilhados
  styles/
    base.css                 reset, layout, formulário e botões
    componentes.css          utilitários, notificação e indicador de espera
    curriculo.css            a folha A4
    impressao.css            regras de impressão
```

## Escolhas de projeto

**Progresso em NDJSON.** A rota responde linha por linha, em `application/x-ndjson`. Assim a interface continua mostrando qual modelo está sendo usado e em qual tentativa, como no projeto original, mesmo com a chamada acontecendo no servidor. Cada linha é um evento: `progresso`, `concluido` ou `erro`.

**Alternância de modelos.** A ordem de preferência está em `lib/config.ts`. Se um modelo falhar, o app tenta o seguinte dentro do prazo total de 60 segundos (30 por tentativa). Erros de chave são tratados como definitivos: tentar outro modelo não resolve, então a lista é interrompida na primeira falha desse tipo.

**Limites do prompt.** Os tetos de quantidade (3 experiências, 4 atividades, 8 habilidades, 4 cursos, 4 diferenciais, 6 pontos de atenção) aparecem no schema enviado ao Google e são reaplicados ao ler a resposta. O limite de saída é 4096 tokens.

**O que a IA recebe.** Além dos dados preenchidos, o prompt instrui o modelo a não inventar fatos, copiar os períodos exatamente como recebidos e transformar lacunas em perguntas. O currículo é desenhado a partir do JSON estruturado — nenhum HTML vindo do modelo é inserido na página.

## Limites conhecidos

- O controle de uso em `lib/limite.ts` é um contador **em memória por instância**: 10 gerações por IP a cada 5 minutos. Ele protege contra uso indiscriminado da chave enquanto a rota é pública, mas não é uma cota confiável se houver várias instâncias ou se o processo reiniciar. Cota por pessoa exigiria identificar o usuário, o que está fora do escopo desta primeira versão.
- Não há contas nem histórico: cada currículo existe apenas naquela aba do navegador.
- O aviso de A4 depende de medir a página no navegador; o resultado pode variar entre navegadores e configurações de impressão. Confira a prévia antes de salvar em PDF.
- Quando o conteúdo não cabe mesmo reduzindo a escala até 90%, a impressão passa a usar mais de uma página em vez de cortar o texto.

## Privacidade

Os dados profissionais são enviados do navegador para este servidor e daí para o serviço do Google. Consulte as políticas de privacidade e retenção do Google antes de orientar os usuários; não inclua informações que não devam ser compartilhadas com o provedor. A chave fica no ambiente do servidor e não aparece em logs da aplicação.
