# 📄 Pronto pra Vaga

> O cidadão preenche os dados profissionais e recebe um currículo objetivo, pronto em uma página A4 para imprimir, salvar em PDF ou copiar como texto.

![Next JS](https://img.shields.io/badge/Next-%23000.svg?style=for-the-badge&logo=next.js&logoColor=white)
![React Native](https://img.shields.io/badge/react_native-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![Google Gemini](https://img.shields.io/badge/google%20gemini-%238E75B2.svg?style=for-the-badge&logo=google%20gemini&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-%234B3263.svg?style=for-the-badge&logo=eslint&logoColor=white)

**Versão:** 0.1.0 · **Status:** em desenvolvimento (código no GitHub, sem deploy publicado)

## 🧭 Sumário

[Visão rápida](#-visão-rápida) <br>
[Descrição](#-descrição) <br>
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
| Entender o que o app faz | [Descrição](#-descrição) |
| Rodar na minha máquina | [Instalação](#-instalação) |
| Saber onde a chave do Gemini fica | [Variáveis de ambiente](#-variáveis-de-ambiente) |
| Entender limites de campos e o encaixe em A4 | [Regras de negócio](#-regras-de-negócio) |
| Publicar o site | [Docker e publicação](#-docker-e-publicação) |
| Abrir meu primeiro PR | [Contribuição](#-contribuição) |

## 📋 Descrição

Quem está procurando emprego costuma ter a experiência na cabeça e não conseguir
colocá-la no papel em formato de currículo. O Pronto pra Vaga resolve isso: o
serviço de RH, o CRAS ou a própria pessoa preenchem um formulário curto — nome,
contato, objetivo, experiências, cursos, habilidades — e recebem um currículo
objetivo, diagramado em uma página A4, pronto para imprimir ou salvar em PDF.

O app não tem cadastro, não tem login e não guarda currículo em servidor. O que
existe é o formulário e, depois de gerado, o currículo na tela. O rascunho fica
no navegador da pessoa (`localStorage`) e volta se ela recarregar a página.

Este projeto é a reescrita em Next.js do
[prontoPraVaga](https://github.com/Prefeitura-de-Boituva/prontoPraVaga) original,
que era HTML, CSS e JavaScript puros. A finalidade e as telas são as mesmas; a
mudança de fundo é **quem fornece a chave do Gemini**. No app antigo, cada
cidadão precisava colar a própria chave no navegador. Agora a chave é da
Prefeitura, fica no servidor, e o navegador só conhece a rota
`POST /api/generate`.

> [!TIP]
> Não existe mais campo de chave, nem botão "Testar chave" ou "Lembrar chave".
> Se a geração falhar por falta de configuração, a mensagem na tela orienta
> avisar a equipe responsável pelo site — não é algo que o cidadão possa
> corrigir sozinho.

**Fluxo:** preencher o formulário → validar datas → `POST /api/generate` → acompanhar qual modelo está sendo tentado → rever o currículo em A4 → responder as perguntas de refinamento (opcional) → imprimir, salvar em PDF ou copiar.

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
│   │   └── api/generate/     # route.ts: chave no servidor, guards, stream NDJSON
│   ├── components/
│   │   ├── AppCurriculo.tsx  # estado, validação, envio, copiar, limpar, rascunho
│   │   ├── Repetidor.tsx     # linhas dinâmicas de experiências e cursos
│   │   ├── FolhaCurriculo.tsx# desenho da folha A4 e o ajuste automático
│   │   └── PainelPerguntas.tsx # perguntas vindas do modelo
│   ├── lib/
│   │   ├── config.ts         # modelos, prazos, limites, chaves de armazenamento
│   │   ├── types.ts          # tipos compartilhados entre front e back
│   │   ├── prompt.ts         # responseSchema + instruções (só no servidor)
│   │   ├── gemini.ts         # chamada ao Google, fila de modelos, normalização
│   │   ├── dados.ts          # montar payload (navegador) e sanitizar (servidor)
│   │   ├── periodo.ts        # meses, anos, "Em andamento", validação
│   │   ├── storage.ts        # rascunho e modelo no navegador
│   │   └── limite.ts         # janela deslizante de uso, em memória
│   └── styles/               # base · componentes · curriculo · impressao
├── public/                   # ícones SVG do scaffold
├── AGENTS.md                 # lembretes de versão do Next (regerado pelo next dev)
├── next.config.ts            # cacheComponents + partialPrefetching
└── package.json              # Next 16.5.1, React 19.3.1, TS 5, ESLint 10
```

### 📦 Onde os dados ficam

Não há banco de dados. Este é o mapa completo do que é persistido:

| Onde | O que guarda | Por quanto tempo |
|---|---|---|
| `localStorage` `ppv.form` | o rascunho do formulário, com `version: 2` | até a pessoa usar "Limpar dados salvos" ou limpar o navegador |
| `localStorage` `ppv.model` | o modelo escolhido no seletor | idem |
| Memória do processo | o mapa de uso por IP (`limite.ts`) | 5 minutos, por instância; zera ao reiniciar |
| Nada | o currículo gerado, as respostas das perguntas, a chave | o currículo vive só naquela aba; as respostas nem são salvas |

## 🔑 Governança

O app é público por decisão de produto: qualquer pessoa abre o site e gera um
currículo. Não há RBAC nem sessão. O controle existe em dois lugares — a chave
da API e o volume de uso.

Fonte da verdade: `src/app/api/generate/route.ts` (guards), `src/lib/gemini.ts`
(fila de modelos e erros) e `src/lib/limite.ts` (janela de uso).

| Ator | O que faz | Vê a chave? | Custo gerado |
|---|---|---|---|
| Cidadão | preenche, gera, imprime, refina | ✖ nunca | sim, mas limitado a 10 gerações/5 min por IP |
| Mantenedor (Prefeitura) | define `GEMINI_API_KEY` no ambiente e publica | ✔ no servidor | responde pela cota do Google |
| Google Gemini | recebe os dados e devolve o JSON | vê os dados, não a chave de volta | — |

**Quem define as credenciais?** O mantenedor, como variável de ambiente do
servidor. O cidadão não fornece nada.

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
- **A IA não inventa.** O texto de sistema proíbe acrescentar equipamentos,
  números, certificações ou resultados que a pessoa não informou. A lacuna vira
  pergunta em `pontosDeAtencao` — que é o que alimenta o painel de refinamento.
- **Refinamento:** responder as perguntas gera uma nova chamada com
  `respostasAdicionais`. "Manter currículo atual" fecha o painel sem gastar
  chamada nova. As respostas ficam só na memória da página.
- **Alternância de modelos:** fila em ordem de preferência, 30 s por tentativa e
  60 s de prazo total. Erro temporário (`408`, `429`, `5xx`, `MAX_TOKENS`)
  espera de 0,8 a 2 s entre tentativas; erro de configuração troca de modelo na
  hora.
- **Rascunho:** autosave com debounce de 500 ms, formato `version: 2`, com
  migração do formato legado do app antigo.
- **Sem HTML do modelo:** a folha é montada a partir do JSON normalizado. Nada
  que o Google devolve é injetado como HTML.

### 📐 O ponto mais delicado: o encaixe em uma página A4

A promessa do app é "uma página". Isso não é garantia de CSS — é medido no
navegador, depois que as fontes carregam, e ajustado em duas direções:

```ts
// src/components/FolhaCurriculo.tsx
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
    A["Cidadão clica em Gerar Currículo Perfeito"] --> B{"datas válidas no formulário?"}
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

Não há seed nem dados de exemplo: o app começa com o formulário em branco.

## 🛠️ Scripts

| Script | Comando | Descrição |
|---|---|---|
| `dev` | `next dev` | servidor de dev (Turbopack é o padrão no Next 16), porta 3000 |
| `build` | `next build` | build de produção; valida os tipos |
| `start` | `next start` | serve o build |
| `lint` | `eslint` | ESLint com `eslint-config-next` |

Não existem scripts de teste nem de `typecheck` dedicado. Para checar os tipos
isoladamente: `npx tsc --noEmit`.

## 🔐 Variáveis de ambiente

| Variável | Obrigatória | Descrição | Exemplo |
|---|---|---|---|
| `GEMINI_API_KEY` | Sim | chave do Google AI Studio usada pela rota de geração | chave `AIza...` |
| `GOOGLE_API_KEY` | Alternativa | lida se `GEMINI_API_KEY` não existir | idem |

Os dois nomes são aceitos porque o ecossistema do Google usa ambos; a chave
preferida é `GEMINI_API_KEY`. `.env*` está no `.gitignore` com exceção de
`.env.example`, então não há como commitar credencial por descuido.

## 🐳 Docker e publicação

**Ainda não há** `Dockerfile`, `docker-compose.yml` nem configuração de
plataforma neste repositório. O que a publicação exige hoje:

- Runtime **Node.js** — Cache Components não roda em edge nem em outros
  runtimes de servidor.
- A variável `GEMINI_API_KEY` no ambiente do processo.
- Atrás de proxy (nginx, balanceador), garantir que `x-forwarded-for` seja
  reescrito, senão o limite de uso conta todos os cidadãos como um só.
- O rate limit é por instância: se você escalar para várias, multiplique a cota
  real pelo número de processos.

## 🧪 Testes e CI

- **Não há suíte de testes nem workflow de CI** no repositório. O original
  também não tinha, e a paridade foi o escopo combinado. Antes de qualquer PR,
  rode:

```bash
npm run lint && npx tsc --noEmit && npm run build
```

- **O que foi verificado manualmente na entrega** (rotas e build):
  - `tsc --noEmit`, `eslint` e `next build` sem erro; `/` gera como estática e
    `/api/generate` como dinâmica.
  - `POST` com corpo `null` → `400`; com chave ausente → `503`; com chave
    inválida → 1 evento `progresso` e um `erro` fatal, sem gastar as outras duas
    tentativas.
  - 12 chamadas seguidas do mesmo IP → 6 `200` e 6 `429` (a janela já tinha 4
    usos do teste anterior).
  - Nenhum `GEMINI_API_KEY` nem `generativelanguage.googleapis.com` no bundle do
    navegador (`.next/static`), procurados depois do build.
- **O que não foi verificado:** a interface em navegador real. Clique do
  repetidor, mensagens de data na tela, rascunho após `F5` e prévia de impressão
  continuam sem conferência visual.

## 🔒 Segurança e privacidade

- A chave só é lida em `route.ts` via `process.env` e só existe no código do
  servidor. O navegador não conhece a URL do Google.
- Nenhum trecho da resposta do modelo vira HTML: a folha é montada por
  componentes React a partir de campos tipados, sem `dangerouslySetInnerHTML`.
- Toda entrada do navegador é revalidada no servidor com teto de caracteres por
  campo (`cortes` em `dados.ts`: nome 120, e-mail 160, objetivo 160, atividades
  300, resposta de pergunta 600) além do limite de 64 KB do corpo e da allowlist
  de modelos.
- O `AbortSignal` da requisição é encadeado no `fetch` do Google: fechar a aba
  cancela a chamada, em vez de continuar gastando cota.
- O log da aplicação registra a mensagem técnica do erro do Google em `detail`
  para o mantenedor, mas o que vai para o cidadão é uma frase de produto — a
  chave nunca aparece em log da aplicação.
- **Privacidade:** os dados profissionais saem do navegador para este servidor e
  daí para o Google. Consulte as políticas de privacidade e retenção do provedor
  antes de orientar os usuários, e não colete o que não será usado.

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
