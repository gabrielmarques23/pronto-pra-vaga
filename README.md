<p align="center">
  <img src="public/logos/logo-pv-noBg.png" alt="Logo do Pronto pra Vaga" width="200">
  <img src="public/logos/logo-prefeitura-boituva.png" alt="Brasão da Prefeitura de Boituva" width="200">
</p>


![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white)

**Versão:** 0.1.0 · **Status:** em desenvolvimento (código no GitHub, sem deploy publicado)


# 📄 Pronto pra Vaga

> Ferramenta de apoio ao atendimento municipal para elaborar currículos junto aos munícipes. O atendente registra as informações, revisa o conteúdo com a pessoa atendida e entrega o currículo para impressão, salvamento em PDF ou cópia como texto.

## 🧭 Sumário

[Visão rápida](#-visão-rápida) <br>
[Descrição](#-descrição) <br>
[Uso no atendimento](#uso-no-atendimento) <br>
[Arquitetura](#-arquitetura) <br>
[Governança](#-governança) <br>
[Regras de negócio](#-regras-de-negócio) <br>
[Diagramas](#-diagramas) <br>
[Instalação](#-instalação) <br>
[Scripts](#-scripts) <br>
[Variáveis de ambiente](#-variáveis-de-ambiente) <br>
[Docker e publicação](#-docker-e-publicação) <br>
[Testes e CI](#-testes-e-ci) <br>
[Segurança e privacidade](#-segurança-e-privacidade) <br>
[Contribuição](#-contribuição) <br>
[Diferenças em relação ao app original](#-diferenças-em-relação-ao-app-original)

## ⚡ Visão rápida

| Quero... | Vá para |
|---|---|
| Realizar um atendimento | [Uso no atendimento](#uso-no-atendimento) |
| Entender o que o app faz | [Descrição](#-descrição) |
| Rodar na minha máquina | [Instalação](#-instalação) |
| Saber onde a chave do Gemini fica | [Variáveis de ambiente](#-variáveis-de-ambiente) |
| Entender limites de campos e o encaixe em A4 | [Regras de negócio](#-regras-de-negócio) |
| Publicar o site | [Docker e publicação](#-docker-e-publicação) |
| Abrir meu primeiro PR | [Contribuição](#-contribuição) |

## 📋 Descrição

O Pronto pra Vaga apoia os atendentes municipais na elaboração de currículos
para munícipes que procuram emprego e precisam de ajuda para organizar suas
informações profissionais.

Durante o atendimento, o profissional conversa com o munícipe e preenche nome,
contato, vaga pretendida, experiências, habilidades, escolaridade e cursos.
A inteligência artificial organiza essas informações em um currículo objetivo,
que deve ser revisado pelo atendente junto à pessoa atendida antes da entrega.

O uso principal é assistido: o atendente opera a ferramenta e o munícipe fornece
e confirma as informações. O aplicativo não foi concebido prioritariamente
para autosserviço ou geração pública em grande volume.

O app não possui cadastro, login ou banco de dados. O rascunho fica salvo no
navegador do posto de atendimento (`localStorage`) e pode ser recuperado ao
recarregar a página. O currículo gerado e as respostas de refinamento ficam
apenas na memória da página.

Este projeto é uma reescrita em Next.js do
[prontoPraVaga](https://github.com/Prefeitura-de-Boituva/prontoPraVaga) original,
feito em HTML, CSS e JavaScript. A versão atual centraliza a chave do Gemini no
servidor e apresenta uma interface reorganizada para preenchimento, revisão e
entrega do currículo.

A chave é configurada pela equipe responsável pela aplicação. Nem o atendente
nem o munícipe precisam informar uma chave no formulário. O navegador envia
as solicitações para `POST /api/generate`.

> [!NOTE]
> O uso pretendido no atendimento não constitui uma restrição técnica de acesso.
> Atualmente, o aplicativo não possui autenticação nem controle por atendente.

### Uso no atendimento

1. Converse com o munícipe e registre as informações profissionais fornecidas.
2. Confira os dados de contato, a vaga pretendida e as datas.
3. Clique em **Criar meu currículo** e aguarde a geração.
4. Revise o conteúdo junto ao munícipe, corrigindo informações antes da entrega.
5. Se necessário, responda às perguntas de refinamento e gere uma nova versão.
6. Use **Imprimir / Salvar em PDF** ou **Copiar como texto** para entregar o currículo.
7. Após concluir a entrega, use **Novo atendimento** e confirme a limpeza. O formulário volta vazio, com foco no campo Nome para receber a próxima pessoa.

O app tenta ajustar o conteúdo a uma página A4. Quando isso não é possível,
permite a impressão em mais páginas para evitar cortes.

> [!IMPORTANT]
> Em computadores compartilhados, confirme que os dados do atendimento anterior
> foram removidos antes de atender outra pessoa. A limpeza do aplicativo não
> apaga PDFs baixados, textos copiados ou arquivos salvos fora dele.

## 🏗️ Arquitetura

O Next.js (App Router) serve a página única em `src/app/page.tsx` e a rota
`src/app/api/generate/route.ts`. As regras que não dependem de tela —
formatação de período, contagem de linhas, corte de campos, normalização da
resposta do modelo — são funções puras em `src/lib/`, o que as deixa fáceis de
testar sem subir servidor.

A rota de geração **responde em NDJSON** (uma linha JSON por evento,
`application/x-ndjson`) em vez de esperar tudo terminar. Assim a interface
continua mostrando "tentando o modelo 2 de 3" enquanto o servidor trabalha,
como acontecia no app vanilla. Cada linha é um de três eventos: `progresso`,
`concluido` ou `erro`.

O `next.config.ts` liga `cacheComponents` e `partialPrefetching`. Consequência
prática para quem for mexer: **não** use `export const runtime`,
`export const dynamic` nem `export const revalidate` em route handlers — nesse
modo a rota já roda por requisição e `POST` nunca é cacheado.

### 📁 Estrutura de pastas

```
pronto-pra-vaga/
├── src/
│   ├── app/
│   │   ├── page.tsx          # monta o aplicativo
│   │   ├── layout.tsx        # lang pt-BR, metadados, importação dos 4 CSS
│   │   ├── favicon.ico       # ícone da guia do navegador
│   │   └── api/generate/     # route.ts: chave no servidor, guards, stream NDJSON
│   ├── components/
│   │   ├── AppCurriculo.tsx  # estado, validação, envio, copiar, limpar, rascunho
│   │   ├── Icone.tsx         # ícones SVG usados na interface
│   │   ├── Repetidor.tsx     # linhas dinâmicas de experiências e cursos
│   │   ├── FolhaCurriculo.tsx# desenho da folha A4 e o ajuste automático
│   │   └── PainelPerguntas.tsx # perguntas vindas do modelo
│   ├── lib/
│   │   ├── config.ts         # modelos, prazos, limites, chaves de armazenamento
│   │   ├── types.ts          # tipos compartilhados entre front e back
│   │   ├── prompt.ts         # responseSchema + instruções (só no servidor)
│   │   ├── gemini.ts         # chamada ao Google, fila de modelos, normalização
│   │   ├── ajuste-a4.ts      # medição nas dimensões de impressão
│   │   ├── eventos-geracao.ts # leitura JSON e NDJSON
│   │   ├── dados.ts          # montar payload (navegador) e sanitizar (servidor)
│   │   ├── periodo.ts        # meses, anos, "Em andamento", validação
│   │   ├── storage.ts        # rascunho e modelo no navegador
│   │   └── limite.ts         # janela deslizante de uso, em memória
│   └── styles/               # base · componentes · curriculo · impressao
├── public/                   # logo do aplicativo e arquivos estáticos
├── AGENTS.md                 # lembretes de versão do Next (regerado pelo next dev)
├── next.config.ts            # cacheComponents + partialPrefetching
└── package.json              # Next 16.5.1, React 19.3.1, TS 5, ESLint 10
```

### 📦 Onde os dados ficam

Não há banco de dados de currículos na aplicação.

| Onde | O que guarda | Por quanto tempo |
|---|---|---|
| `localStorage` `ppv.form` | rascunho do formulário, com `version: 2` | até usar “Novo atendimento” ou remover os dados do navegador |
| `localStorage` `ppv.model` | modelo escolhido no seletor | até usar “Novo atendimento” ou remover os dados do navegador |
| Memória do processo do servidor | registros usados no limite por IP | considera solicitações dos últimos 5 minutos; reiniciar o processo zera o controle |
| Memória da página | currículo gerado e respostas de refinamento | não são persistidos; deixam de estar disponíveis ao recarregar ou encerrar a página |

Os dados preenchidos são enviados ao servidor da aplicação e à API do Google
Gemini para gerar o currículo. A ausência de banco de dados no app não significa
que as informações permaneçam exclusivamente no computador do atendimento.

O rascunho pertence ao navegador do posto de atendimento, não a uma conta
individual. Por isso, deve ser limpo entre atendimentos.

A chave da API é configurada no ambiente do servidor e não é salva no navegador.
PDFs e outros arquivos exportados ficam sob responsabilidade de quem os salva.

## 🔑 Governança

O uso pretendido é o atendimento assistido: um atendente municipal opera a
ferramenta para elaborar o currículo junto ao munícipe.

Atualmente, o código não possui login, sessão ou autorização por atendente.
Assim, disponibilizar o site em uma URL acessível não restringe seu uso à equipe
de atendimento. O limite por IP controla o volume de solicitações, mas não
identifica nem autoriza usuários.

Fonte da verdade: `src/app/api/generate/route.ts`, `src/lib/gemini.ts`
e `src/lib/limite.ts`.

| Ator | Responsabilidade |
|---|---|
| Munícipe | fornece e confirma suas informações profissionais |
| Atendente | preenche os dados, solicita a geração, revisa com o munícipe, entrega o currículo e limpa os dados ao encerrar |
| Equipe mantenedora | configura a chave, mantém a aplicação e acompanha a disponibilidade e o consumo do serviço |
| Google Gemini | processa os dados enviados para produzir a resposta usada na montagem do currículo |

**Credenciais:** a equipe mantenedora configura `GEMINI_API_KEY` no servidor.
O atendente e o munícipe não precisam fornecer uma chave.

### Consumo e limites da IA

Cada geração ou refinamento solicita processamento ao Gemini e pode consumir
a cota disponível. Em caso de falha, o aplicativo pode tentar modelos
alternativos. Não há uma correspondência garantida entre um currículo e uma
única chamada ao provedor.

O limite atual é de **10 solicitações em 5 minutos por IP, por instância do
servidor**. Ele não representa uma cota individual por atendente ou munícipe.

Computadores que compartilham o mesmo IP de saída podem compartilhar esse
limite. O controle fica em memória, é reiniciado com o processo e não é
compartilhado entre diferentes instâncias.

Esse mecanismo não estabelece um orçamento global de tokens nem garante
capacidade para determinado número de atendimentos simultâneos.

### 🛡️ Guards e respostas de negação

| Guard | Onde | Negada com |
|---|---|---|
| `apiKey` ausente | `route.ts` | `503` · "A geração de currículos está desativada neste momento. Avise a equipe responsável pelo site." |
| `permitir(ip)` | `route.ts` + `limite.ts` | `429` · "Você gerou muitos currículos em sequência. Aguarde alguns minutos." (`retryable: true`) |
| corpo acima de 64 KB | `route.ts` | `413` · "As informações enviadas são grandes demais." |
| JSON inválido | `route.ts` | `400` · "Não foi possível ler os dados enviados." |
| sem nome nem objetivo | `route.ts` | `400` · "Informe ao menos o nome e o objetivo para gerar o currículo." |
| `model` fora da allowlist | `route.ts` | silencioso: cai no primeiro modelo da fila, sem erro |
| chave rejeitada pelo Google | `gemini.ts` · `erroAmigavel` | `fatal: true` **interrompe a fila** na 1ª tentativa |

A ordem importa: a checagem de chave e o limite vêm antes de ler e interpretar o
corpo, para não gastar CPU parseando requisição de quem já está bloqueado. O
`x-forwarded-for` é a origem do identificador de IP, com `x-real-ip` como
alternativa — atrás de um proxy que não reescreva esses cabeçalhos, todos caem
no mesmo balde `'sem-ip'`.

## 🌳 Regras de negócio

- **Quantidades** (`limites` em `config.ts`): 3 experiências, 4 atividades por
  experiência, 8 habilidades, 4 cursos, 4 diferenciais, 6 pontos de atenção e no
  máximo 6 perguntas no painel de refinamento. Os tetos aparecem no
  `responseSchema` enviado ao Google **e** são reaplicados ao ler a resposta.
- **Datas** (`periodo.ts`): mês e ano ou só o ano, de `1950` até o ano corrente.
  Fora disso: "Informe um ano entre 1950 e 2026." e o foco vai para o campo que
  errou. **Em andamento** limpa e desabilita a data de fim, que é impressa como
  "Atual"; incompleta vira "Em andamento".
- **Período vai pronto para o modelo.** O texto formatado (`mar/2022 – atual`) é
  calculado no navegador e o prompt proíbe o modelo de reordenar, recalcular ou
  mudar a quantidade de experiências.
- **Revisão humana:** o prompt orienta a IA a não inventar fatos e a transformar
  lacunas em perguntas. Isso não garante ausência de erros. O atendente deve
  conferir nomes, contatos, datas, experiências e qualificações junto ao
  munícipe antes da entrega.
- **Refinamento:** responder as perguntas gera uma nova chamada com
  `respostasAdicionais`. "Manter currículo atual" fecha o painel sem gastar
  chamada nova. As respostas ficam só na memória da página. O histórico aceita até
  36 respostas, independentemente das seis perguntas de cada rodada. Ao atingir
  esse limite, a interface avisa o atendente. O refinamento usa os dados atuais
  do formulário, após validar os campos obrigatórios e as datas.
- **Alternância de modelos:** fila em ordem de preferência, 30 s por tentativa e
  60 s de prazo total. Erro temporário (`408`, `429`, `5xx`, `MAX_TOKENS`)
  espera de 0,8 a 2 s entre tentativas; erro de configuração troca de modelo na
  hora.
- **Rascunho:** autosave com debounce de 500 ms, formato `version: 2`, com
  migração do formato legado do app antigo.
- **Sem HTML do modelo:** a folha é montada a partir do JSON normalizado. Nada
  que o Google devolve é injetado como HTML.

### 📐 O ponto mais delicado: o encaixe em uma página A4

O app busca entregar um currículo em uma página A4. Depois do carregamento das
fontes, uma cópia oculta é medida com largura de 210 mm, altura de 296,8 mm e
margens internas de 12 mm. A medição usa as dimensões de impressão mesmo no
celular, com ajuste de espaçamento e escala.
Quando ainda excede a página, a impressão pode usar mais páginas para preservar o conteúdo.

```ts
// src/lib/ajuste-a4.ts
const ESCALA_MINIMA = 0.9;   // nunca reduzir além de 90%: fica ilegível na impressão
const PASSO_ESCALA = 0.02;   // redução em passos de 2%
const MAX_RESPIRO = 40;      // se sobrar folha, espalha as seções em até 40 px
const RESPIRO_SEGURANCA = 3; // folga para não estourar os 296,8 mm ao imprimir
```

Primeiro, se sobrou espaço, uma busca binária procura o maior `--respiro` que
ainda cabe. Se transbordou, o `--escala` cai em passos de 2% até 90%. O resultado
vira o aviso ao lado do currículo: "✓ O currículo cabe em uma página A4 (ajustado
para 96%)." Acima da classe `cv-overflow` no `<html>`, a impressão passa a usar
mais de uma página em vez de cortar texto — escolha deliberada: currículo
truncado é pior que currículo em duas páginas.

## 📊 Diagramas

### Do clique ao currículo

```mermaid
flowchart TD
    A["Atendente clica em Criar meu currículo"] --> B{"datas válidas no formulário?"}
    B -- não --> F1["mensagem no campo + foco automática"]
    B -- sim --> C["POST /api/generate"]
    C --> D{"chave configurada?"}
    D -- não --> R503["503 · geração desativada"]
    D -- sim --> L{"10 gerações por IP em 5 min?"}
    L -- excedeu --> R429["429 · aguarde alguns minutos"]
    L -- ok --> P{"corpo até 64 KB, JSON válido, nome ou objetivo?"}
    P -- não --> R4xx["413 ou 400 · mensagem do erro"]
    P -- sim --> S["resposta em stream NDJSON"]
    S --> T{"modelo devolveu JSON válido com conteúdo?"}
    T -- "erro temporário" --> U["próximo modelo, dentro do prazo de 60 s"]
    U --> T
    T -- sim --> V["evento concluido · folha A4 é montada e ajustada"]
```

### Camadas

```mermaid
flowchart LR
    subgraph NAV["Navegador"]
        AC["AppCurriculo · Repetidor · PainelPerguntas"]
        FC["FolhaCurriculo · ajuste A4"]
        LS["localStorage · ppv.form, ppv.model"]
    end
    subgraph SRV["Servidor Next.js"]
        RT["POST /api/generate"]
        LM["limite.ts · contador em memória"]
        GM["gemini.ts · fila, prazos, normalizarCurriculo"]
        PM["prompt.ts · responseSchema e instruções"]
    end
    GE[("API do Google Gemini<br/>chave em GEMINI_API_KEY")]
    AC -->|"fetch, lê o stream"| RT
    RT --> LM
    RT --> GM
    GM --> PM
    GM -->|"fetch com AbortSignal"| GE
    GM -->|"curriculo + meta"| AC
    AC --> FC
    LS --> AC
```

### Fila de modelos e abort

```mermaid
sequenceDiagram
    actor N as Navegador
    participant R as /api/generate
    participant G as gemini.ts
    participant X as Google Gemini
    N->>R: POST { dados, model }
    R-->>N: progresso (modelo 1, tentativa 1)
    R->>G: chamarModelo(gemini-3.5-flash-lite)
    G->>X: generateContent (teto de 30 s)
    alt 429 ou 5xx
        X-->>G: erro temporário retryable
        R-->>N: progresso (modelo 2, tentativa 2)
        G->>X: generateContent no próximo modelo
    else chave rejeitada pelo Google
        X-->>G: erro fatal
        G-->>R: interrompe a fila, sem gastar as 2 tentativas
        R-->>N: erro "serviço indisponível, avise a equipe"
    else sucesso
        X-->>G: JSON
        G->>G: parseJson + normalizarCurriculo + temConteudo
        R-->>N: concluido { curriculo, meta }
    end
    N-->>R: fechar a aba aborta a requisição
    R-->>G: signal encerra o fetch em andamento, sem evento final
```

## 🚀 Instalação

**Você vai precisar de:** Node.js 20.9 ou superior (testado em 24), npm, e uma
chave do Google AI Studio.

```bash
git clone https://github.com/gabrielmarques23/pronto-pra-vaga && cd pronto-pra-vaga
npm install
cp .env.example .env.local     # preencha GEMINI_API_KEY
npm run dev                    # http://localhost:3000
```

> [!TIP]
> O `next dev` só lê o `.env.local` ao subir. Criou ou editou o arquivo depois
> de o servidor estar rodando? Reinicie. Sem chave, a página abre normalmente e
> a geração responde 503 — serve para testar o formulário.

Não há seed nem dados de exemplo. Sem rascunho salvo, o formulário começa em branco; se houver dados no navegador, eles são recuperados.

## 🛠️ Scripts

| Script | Comando | Descrição |
|---|---|---|
| `dev` | `next dev` | servidor de dev (Turbopack é o padrão no Next 16), porta 3000 |
| `build` | `next build` | build de produção; valida os tipos |
| `start` | `next start` | serve o build |
| `lint` | `eslint` | ESLint com `eslint-config-next` |

Os testes de regressão usam o executor nativo do Node.js:

```bash
node --test tests/geracao-atendimento.test.mjs
```

Não há script dedicado de `typecheck`. Para checar os tipos isoladamente:
`npx tsc --noEmit`.

## 🔐 Variáveis de ambiente

| Variável | Obrigatória | Descrição | Exemplo |
|---|---|---|---|
| `GEMINI_API_KEY` | Sim | chave do Google AI Studio usada pela rota de geração | chave `AIza...` |
| `GOOGLE_API_KEY` | Alternativa | lida se `GEMINI_API_KEY` não existir | idem |

Os dois nomes são aceitos porque o ecossistema do Google usa ambos; a chave
preferida é `GEMINI_API_KEY`. `.env*` está no `.gitignore` com exceção de `.env.example`, reduzindo o risco de versionar credenciais. Arquivos ignorados ainda podem ser adicionados ao Git à força, por isso a revisão antes do commit continua necessária.

## 🐳 Docker e publicação

**Ainda não há** `Dockerfile`, `docker-compose.yml` nem configuração de
plataforma neste repositório. O que a publicação exige hoje:

- Runtime **Node.js** — Cache Components não roda em edge nem em outros
  runtimes de servidor.
- A variável `GEMINI_API_KEY` no ambiente do processo.
- Atrás de proxy (nginx, balanceador), garantir que `x-forwarded-for` seja
  reescrito, pois o limite de uso depende do IP identificado na requisição.
Postos que compartilham o mesmo IP de saída podem compartilhar o limite.
- O rate limit é por instância: se você escalar para várias, multiplique a cota
  real pelo número de processos.

## 🧪 Testes e CI

- Os testes de regressão cobrem leitura JSON/NDJSON, histórico de respostas,
  dados corrigidos e perguntas longas. Ainda não há workflow de CI. Antes de
  qualquer PR, rode:

```bash
node --test tests/geracao-atendimento.test.mjs
npm run lint && npx tsc --noEmit && npm run build
```

- **Verificações registradas na entrega inicial** (rotas e build):
  - `tsc --noEmit`, `eslint` e `next build` sem erro; `/` gera como estática e
    `/api/generate` como dinâmica.
  - `POST` com corpo `null` → `400`; com chave ausente → `503`; com chave
    inválida → 1 evento `progresso` e um `erro` fatal, sem gastar as outras duas
    tentativas.
  - 12 chamadas seguidas do mesmo IP → 6 `200` e 6 `429` (a janela já tinha 4
    usos do teste anterior).
  - Nenhum `GEMINI_API_KEY` nem `generativelanguage.googleapis.com` no bundle do
    navegador (`.next/static`), procurados depois do build.
- **Conferências recentes da interface:** layout em desktop e celular,
  alinhamentos, recuperação do rascunho após recarregar e adição de experiências
  foram conferidos no navegador.
- **Verificações técnicas recentes:** lint, TypeScript e build passaram durante os ajustes da interface.
- **Conferência do fluxo corrigido:** o build local foi exercitado no navegador
  com uma API fictícia, sem consumir Gemini: mensagens HTTP 429/503, telefone
  corrigido no refinamento, duas rodadas com 12 respostas e confirmação de
  novo atendimento. A medição A4 de currículos fictícios deu o mesmo resultado
  em desktop e celular, com liberação de conteúdo excedente.
- **Limitações desta rodada:** a geração real com Gemini e o diálogo de
  impressão não foram revalidados. O isolamento de impressão foi revisado
  pela estrutura dos componentes e pelo CSS.

## 🔒 Segurança e privacidade

- O atendente deve revisar o currículo com o munícipe antes de imprimir,
  salvar ou compartilhar.
- Em postos compartilhados, use “Novo atendimento” ao encerrar o atendimento e confirme que o formulário está vazio antes de iniciar o próximo.
- A limpeza do aplicativo não remove PDFs, arquivos exportados nem conteúdo copiado para outros programas.
- O uso assistido é a finalidade operacional do projeto. Restrição de acesso por atendente não está implementada.
- A chave só é lida em `route.ts` via `process.env` e só existe no código do servidor. O navegador não conhece a URL do Google.
- Nenhum trecho da resposta do modelo vira HTML: a folha é montada por
  componentes React a partir de campos tipados, sem `dangerouslySetInnerHTML`.
- Toda entrada do navegador é revalidada no servidor com teto de caracteres por campo (`cortes` em `dados.ts`: nome 120, e-mail 160, objetivo 160, atividades 300, resposta de pergunta 600) além do limite de 64 KB do corpo e da allowlist de modelos.
- O `AbortSignal` da requisição é encadeado no `fetch` do Google: fechar a aba cancela a chamada, em vez de continuar gastando cota.
- O log da aplicação registra a mensagem técnica do erro do Google em `detail` para o mantenedor, mas o que vai para o cidadão é uma frase de produto — a chave nunca aparece em log da aplicação.
- **Privacidade:** os dados profissionais saem do navegador para este servidor e daí para o Google. Consulte as políticas de privacidade e retenção do provedor antes de orientar os usuários, e não colete o que não será usado.

## 🤝 Contribuição

1. Abra uma `issue` descrevendo o problema ou a melhoria antes de codar.
2. Crie um branch a partir da `main` e mantenha um commit por assunto.
3. Rode `npm run lint && npx tsc --noEmit && npm run build` e teste a tela
   afetada no navegador.
4. Abra o PR apontando para a `main`; revisão e merge são do mantenedor.

## 📌 Diferenças em relação ao app original

| Assunto | Original (vanilla) | Aqui (Next.js) |
|---|---|---|
| Chave do Gemini | colada pelo cidadão no navegador, guardada em `localStorage` | variável de ambiente do servidor |
| Chamada ao Google | direta do navegador | pela rota `/api/generate` |
| Progresso das tentativas | callbacks no mesmo processo | stream NDJSON |
| Configuração no navegador | `ppv.apiKey.session`, `ppv.apiKey.remember` | não existem; a nova versão nunca lê essas chaves |
| Dependências | nenhuma | Next 16, React 19, TypeScript |
| Marcadores das listas do currículo | sem bolinha (o reset `ul { list-style: none }` do CSS global) | idêntico: sem bolinha |

---

#### Prefeitura Municipal de Boituva/SP
Desenvolvido pelo Time de Tecnologia - Departamento de Governo e Planejamento
