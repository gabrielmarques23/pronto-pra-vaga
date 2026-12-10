# 📄 Pronto pra Vaga

> O cidadão preenche os dados profissionais e recebe um currículo objetivo, pronto em uma página A4 para imprimir, salvar em PDF ou copiar como texto.

![Next JS](https://img.shields.io/badge/Next-%23000.svg?style=for-the-badge&logo=next.js&logoColor=white)
![React Native](https://img.shields.io/badge/react_native-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![Google Gemini](https://img.shields.io/badge/google%20gemini-%238E75B2.svg?style=for-the-badge&logo=google%20gemini&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-%234B3263.svg?style=for-the-badge&logo=eslint&logoColor=white)

**Versão:** 0.1.0 · **Status:** pronto para publicar (sem deploy configurado; interface ainda não validada em navegador)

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
[Publicação](#-publicação) <br>
[Verificação e testes](#-verificação-e-testes) <br>
[Contribuição](#-contribuição) <br>
[Segurança](#-segurança)

## ⚡ Visão rápida

| Quero... | Vá para |
|---|---|
| Entender o que o app faz | [Descrição](#-descrição) |
| Rodar na minha máquina | [Instalação](#-instalação) |
| Saber onde a chave do Gemini fica | [Variáveis de ambiente](#-variáveis-de-ambiente) |
| Entender o fallback de modelos e os prazos | [Regras de negócio](#-regras-de-negócio) |
| Colocar no ar | [Publicação](#-publicação) |
| Abrir meu primeiro PR | [Contribuição](#-contribuição) |

## 📋 Descrição

Escrever currículo é o passo em que muita gente desiste de uma vaga. Quem está
começando não sabe o que escrever, e quem tem anos de trabalho mistura tudo num
texto longo que o recrutador não lê. O Pronto pra Vaga resolve isso: a pessoa
informa os dados em um formulário simples e a IA transforma aquilo em um
currículo de uma página, com as seções certas e frases de trabalho no lugar de
vagos.

Este repositório é a reescrita em Next.js do app original
(`Prefeitura-de-Boituva/prontoPraVaga`), com as mesmas telas e as mesmas
regras. A mudança de fundo é **quem fornece a chave do Gemini**: no app antigo o
cidadão colava a própria chave na tela e o navegador falava direto com o Google;
agora a chave é da prefeitura, vive no servidor, e o navegador só conhece a rota
`/api/generate`.

> [!TIP]
> Como a chave não é do cidadão, nenhuma mensagem de erro pede que ele verifique
> chave ou credencial. Falha de configuração responde "serviço indisponível,
> avise a equipe responsável pelo site" — o que ele pode corrigir são os dados
> do formulário.

**Fluxo:** preencher os dados → adicionar experiências e cursos → gerar →
responder às perguntas de refinamento, se houver → conferir o aviso de A4 →
imprimir, salvar em PDF ou copiar como texto.

## 🏗️ Arquitetura

O Next.js 16 (App Router, `src/`) serve uma única página, que é um componente de
client (`'use client'`). O trabalho pesado fica em `src/lib/`, como funções
puras: montar o payload, validar datas, normalizar a resposta do modelo e medir
o uso. Assim dá para testar regra de negócio sem subir servidor.

A rota `POST /api/generate` roda no Node.js em tempo de requisição e **responde
em NDJSON**: cada tentativa de modelo é enviada ao navegador assim que acontece,
em vez de chegar só o resultado final. Isso existe para manter o indicador de
progresso que o app original tinha quando chamava o Google direto — com a chave
no servidor, ele se perderia.

`next.config.ts` vem do scaffold com `cacheComponents: true` e
`partialPrefetching: true`. Consequência prática: as páginas não podem exportar
`runtime`, `dynamic` nem `revalidate`, e a rota de geração é dinâmica porque lê
o corpo da requisição.

### 📁 Estrutura de pastas

```
pronto-pra-vaga/
├── src/
│   ├── app/
│   │   ├── api/generate/route.ts   # chave no servidor + stream NDJSON
│   │   ├── layout.tsx              # pt-BR, metadados, import dos 4 CSS
│   │   └── page.tsx                # renderiza <AppCurriculo />
│   ├── components/
│   │   ├── AppCurriculo.tsx        # estado, validação, envio, ações do resultado
│   │   ├── Repetidor.tsx           # linhas dinâmicas de experiências e cursos
│   │   ├── FolhaCurriculo.tsx      # desenho do currículo + ajuste em A4
│   │   └── PainelPerguntas.tsx     # perguntas de refinamento vindas da IA
│   ├── lib/
│   │   ├── config.ts               # modelos, prazos, limites, chaves de storage
│   │   ├── prompt.ts               # systemInstruction e responseSchema (só servidor)
│   │   ├── gemini.ts               # chamada, fila de alternativas, normalização
│   │   ├── dados.ts                # monta o payload e revalida o que chega do navegador
│   │   ├── periodo.ts              # meses, anos e validação de período
│   │   ├── storage.ts              # rascunho e modelo no navegador
│   │   ├── limite.ts               # contador de uso em memória
│   │   └── types.ts                # tipos compartilhados
│   └── styles/                     # base, componentes, curriculo, impressao (CSS puro)
├── public/                         # svg herdados do scaffold
├── .env.example · next.config.ts · eslint.config.mjs · tsconfig.json · AGENTS.md
└── package.json
```

### 🗄️ Onde cada dado mora

Não há banco de dados: o servidor não guarda currículo nenhum, e nada é
persistido entre requisições.

| Onde | O que guarda |
|---|---|
| `localStorage` `ppv.form` | rascunho do formulário, objeto com `version: 2` (formato antigo é migrado na leitura; ilegável, é apagado) |
| `localStorage` `ppv.model` | id do modelo escolhido, se diferente do padrão |
| Corpo do `POST /api/generate` | `{ dados, respostasAdicionais?, model? }`, com teto de 64 KB |
| JSON que o modelo devolve | `responseSchema` de `src/lib/prompt.ts`: `nome`, `email`, `telefone`, `cidade`, `objetivo`, `resumo`, `experiencias[]`, `habilidades[]`, `formacao`, `cursos[]`, `diferenciais[]`, `pontosDeAtencao[]` |
| Memória do processo | `Map` do rate limit (`IP → timestamps`), esvaziado quando passa de 5.000 entradas |

O botão **Limpar dados salvos** remove as duas chaves do navegador. As respostas
do painel de perguntas ficam só na memória da aba e nunca são gravadas.

## 🔑 Governança

O app é público e anônimo: não existe login, cadastro de usuário nem trilha de
auditoria, porque o serviço é oferecido a qualquer cidadão. O controle não é de
identidade, é de **uso da chave**.

| Ator | Escopo | Gerar currículo | Ver a chave | Rotas administrativas |
|---|---|---|---|---|
| Cidadão anônimo | Navegador dele | ✔ `POST /api/generate` | ✖ | ✖ |
| Mantenedor da prefeitura | Ambiente do servidor | ✔ | define `GEMINI_API_KEY` | ✖ |
| Script que conhece a URL | Por IP | ✔ até 10 vezes a cada 5 min | ✖ | ✖ |

**Quem fornece a credencial?** A prefeitura, como variável de ambiente do
processo Node. Trocar a chave é reiniciar o servidor — não é mais uma ação da
pessoa que usa o site.

### 🛡️ Guards e respostas de negação

| Guard | Onde | Negada com |
|---|---|---|
| Chave ausente | `src/app/api/generate/route.ts` | `503` · "A geração de currículos está desativada neste momento. Avise a equipe responsável pelo site." |
| `permitir()` | `src/lib/limite.ts` | `429` · "Você gerou muitos currículos em sequência." (`retryable: true`) |
| `MAXIMO_BYTES` (64 KB) | `route.ts` | `413` · corpo grande demais |
| JSON inválido | `route.ts` | `400` · "Não foi possível ler os dados enviados." |
| Nome e objetivo vazios | `route.ts` | `400` · "Informe ao menos o nome e o objetivo para gerar o currículo." |
| `model` fora da allowlist | `route.ts` | silencioso: cai no modelo padrão, sem erro |
| Datas inválidas | `validarDatas` no cliente | bloqueia antes do envio e move o foco para o campo |
| Problema de chave | `src/lib/gemini.ts` | erro marcado `fatal` → a fila de alternativas é interrompida |

As quatro primeiras negações devolvem JSON simples, antes do stream abrir. A
partir daqui a resposta já é `application/x-ndjson`, e o erro chega como evento
`{ "type": "erro" }`.

## 🌳 Regras de negócio

- **Fila de modelos** (`src/lib/config.ts`): `gemini-3.5-flash-lite` →
  `gemini-3.1-flash-lite` → `gemini-3.8-flash`. O escolhido no seletor vai para o
  primeiro lugar e os demais continuam como reserva.
- **Prazos**: 30 s por tentativa (`requestTimeoutMs`) dentro de um prazo total de
  60 s (`totalDeadlineMs`). Se restarem menos de 3 s, a próxima tentativa não
  começa. Espera só quando o erro é temporário (408/429/5xx): 800 ms, 1.600 ms,
  até 2 s.
- **Saída do modelo**: `maxOutputTokens = 4096`, `temperature = 0.4` e
  `thinkingLevel` por modelo (`MINIMAL` no mais rápido, `LOW` nos outros).
  `MAX_TOKENS` vem como erro reciclável, para tentar a alternativa.
- **Quantidades**, aplicadas duas vezes — no prompt e ao ler a resposta: 3
  experiências, 4 atividades por experiência, 8 habilidades, 4 cursos, 4
  diferenciais, 6 pontos de atenção e 6 perguntas de refinamento.
- **Datas**: mês opcional, ano entre 1950 e o ano corrente. "Em andamento" limpa
  e desabilita a data de fim. O período vira texto uma vez (`formatarPeriodo`) e
  o modelo é instruído a copiar o período exatamente como recebido.
- **Ajuste em A4** (`FolhaCurriculo.tsx`): se sobra folha, procura por busca
  binária o maior respiro entre a última seção e o fim da página (até 40 px, com
  margem de segurança de 3 px); se sobra conteúdo, reduz `--escala` de 2 em 2
  pontos até 90%. Abaixo disso, marca `cv-overflow` e a impressão passa a usar
  mais de uma página em vez de cortar texto. Roda de novo em `fonts.ready` e no
  resize, com debounce de 150 ms.
- **O que a IA não pode fazer**: o `systemInstruction` proíbe inventar dado,
  pede objetivos em vez de resumo genérico e manda transformar lacuna em
  pergunta. Nenhum HTML vindo do modelo é inserido na página — o desenho é feito
  a partir do JSON validado.
- **Revalidação no servidor**: cada campo volta cortado por um teto de
  caracteres (`cortes` em `src/lib/dados.ts`, de 40 a 600 conforme o campo),
  então uma URL chamando a rota direto não manda texto arbitrário de qualquer
  tamanho.

### 🧯 O ponto mais delicado: o 400 que é problema de chave

O Google responde **400**, e não 401, quando rejeita a chave. Sem cuidado, o app
gasta as três alternativas e a espera inteira para descobrir um erro de
configuração que troca de modelo nenhuma:

```ts
// src/lib/gemini.ts — o texto do erro também precisa ser olhado
const problemaDeChave =
  status === 401 || status === 403 ||
  (status === 400 && /api[_ ]?key|rejected|referrer|referer/i.test(detail));
error.fatal = problemaDeChave; // fatal interrompe a fila em gerarCurriculo()
```

**O que isso garante:** com chave errada o usuário vê a mensagem de serviço
indisponível em segundos, na primeira tentativa, e a cota da prefeitura não é
gasta em três chamadas condenadas.

## 📊 Diagramas

### Uma geração, do clique ao currículo

```mermaid
flowchart TD
    A["POST /api/generate"] --> K{"GEMINI_API_KEY existe?"}
    K -- não --> R503["503 · geração desativada"]
    K -- sim --> L{"IP dentro de 10/5min?"}
    L -- não --> R429["429 · aguarde alguns minutos"]
    L -- sim --> S{"corpo ≤ 64 KB e JSON válido?"}
    S -- não --> R400["400 / 413 · corpo rejeitado"]
    S -- sim --> V{"nome ou objetivo preenchido?"}
    V -- não --> R400
    V -- sim --> ST["abre stream NDJSON"]
    ST --> M{"tentativa na fila de modelos<br/>dentro do prazo de 60 s"}
    M -->|"cada tentativa"| P["evento progresso"]
    M -- sucesso --> C["evento concluido<br/>curriculo + meta"]
    M -- "401 / 403 / 400 de chave" --> F["evento erro fatal<br/>para na 1ª tentativa"]
    M -- "408 / 429 / 5xx" --> T["erro retryable<br/>tenta o próximo modelo"]
    P --> M
    T --> M
```

### Camadas

```mermaid
flowchart LR
    subgraph NAV["Navegador"]
        AC["AppCurriculo<br/>estado, validação de datas, rascunho"]
        RH["Repetidor · PainelPerguntas"]
        FC["FolhaCurriculo<br/>mede e ajusta A4"]
    end
    subgraph SRV["Servidor Node.js"]
        RT["POST /api/generate<br/>route.ts"]
        LM["limite.ts · dados.ts<br/>guards e sanitização"]
        GM["gemini.ts<br/>fila de modelos + prazos"]
        PR["prompt.ts<br/>systemInstruction + schema"]
    end
    GE[("Google Gemini API<br/>chave só aqui")]
    AC --> RT --> LM --> GM --> GE
    PR --> GM
    GM -->|NDJSON| AC --> FC
    AC --> RH
```

### Refinar com as respostas

```mermaid
sequenceDiagram
    actor C as Cidadão
    participant A as AppCurriculo
    participant R as /api/generate
    participant G as Gemini
    C->>A: clicar em Gerar Currículo Perfeito
    A->>R: POST { dados, model }
    R->>G: tentativa 1 (30 s)
    G-->>R: currículo com pontosDeAtencao
    R-->>A: progresso + concluido
    A->>C: mostra a folha + painel de perguntas
    C->>A: responder o que souber
    A->>R: POST { dados, respostasAdicionais }
    R->>G: nova geração
    G-->>R: currículo sem as lacunas
    R-->>A: meta.fallback = false, tentativas
    A->>C: prévia final para imprimir
```

## 🚀 Instalação

**Você vai precisar de:** Node.js 20.9 ou superior (o desenvolvimento usou o
24), npm, e uma chave do Google Gemini da prefeitura.

```bash
git clone https://github.com/gabrielmarques23/pronto-pra-vaga
cd pronto-pra-vaga
npm install
cp .env.example .env.local    # preencha GEMINI_API_KEY
npm run dev                   # http://localhost:3000
```

> [!TIP]
> Sem `GEMINI_API_KEY` o site abre e funciona normalmente até o clique em
> gerar, quando responde a mensagem de serviço desativado. Dá para testar o
> formulário inteiro sem chave. `next dev` só lê o `.env.local` ao subir: editou
> o arquivo depois? Reinicie o servidor.

Não há banco para migrar nem seed de demonstração: cada currículo existe só na
aba do navegador.

## 🛠️ Scripts

| Script | Comando | Descrição |
|---|---|---|
| `dev` | `next dev` | servidor de desenvolvimento (Turbopack) na 3000 |
| `build` | `next build` | build de produção; também valida os tipos |
| `start` | `next start` | serve o build |
| `lint` | `eslint` | ESLint 10 em flat config, com `eslint-config-next` |

Não existe script `test` nem `typecheck` dedicado: os tipos são conferidos com
`npx tsc --noEmit` (o `next build` também os valida). O `AGENTS.md` é recriado
automaticamente pelo `next dev` — faz parte do projeto, não é lixo de build.

## 🔐 Variáveis de ambiente

| Variável | Obrigatória | Descrição | Exemplo |
|---|---|---|---|
| `GEMINI_API_KEY` | Sim | chave do Google AI Studio, lida **só** em `route.ts` | chave `AIza...` |
| `GOOGLE_API_KEY` | Não | alternativa aceita quando a primeira não existe | mesma chave |

O `.gitignore` cobre `.env*` e libera `!.env.example`, então o template vai para
o repositório e a chave preenchida não. O nome da variável não aparece no bundle
do navegador — verificado no build ([Segurança](#-segurança)).

## 🚧 Publicação

Ainda não há `Dockerfile`, `docker-compose.yml` nem workflow de CI neste
repositório. Para publicar, o alvo precisa de:

- **runtime Node.js**: Cache Components não roda em edge, e a rota faz `fetch`
  ao Google com prazo de 30 s — plataforma com tempo de execução muito curto
  precisa de ajuste nos prazos de `src/lib/config.ts`.
- **resposta em stream**: se a plataforma ou um proxy no meio bufferizar a
  resposta, o NDJSON chega todo junto no fim e o indicador de progresso perde o
  sentido (a geração continua correta).
- `GEMINI_API_KEY` no cofre da plataforma, nunca no `.env` comitado.
- **IP real do cidadão** em `x-forwarded-for` ou `x-real-ip`; sem isso o rate
  limit agrupa todo mundo em `sem-ip` e vira limite global de 10 a cada 5 min.

## 🧪 Verificação e testes

**Não há testes automatizados nem CI** — este é o ponto mais fraco do projeto
hoje. O que foi conferido até aqui, e como:

| Portão | Como | Resultado |
|---|---|---|
| Tipos | `npx tsc --noEmit` | 0 erros |
| Lint | `npm run lint` | 0 erros |
| Build | `npm run build` | sucesso; `/` estática, `/api/generate` dinâmica |
| HTML inicial | `curl http://localhost:3000/` | 200, com as seções do formulário e sem "Chave de API" |
| API | `curl -X POST /api/generate` | stream NDJSON; 400 para corpo inválido, 503 sem chave, 429 na 11ª chamada em 5 min |
| Fallback | chave falsa no servidor | fila interrompida na 1ª tentativa (erro `fatal`) |
| Bundle do navegador | `grep` em `.next/static` | sem `GEMINI_API_KEY` e sem `generativelanguage` |

**Em aberto:** a validação visual do formulário, do repetidor, da validação de
datas em tela, do rascunho após recarregar e da prévia de impressão. Ela exige
navegador e, para a geração, uma chave real.

## 🤝 Contribuição

Vai ajudar? Seja bem-vindo! O combinado é simples:

- Uma branch por issue, nome descritivo em kebab-case (ex.:
  `exportar-curriculo-em-docx`). PR contra a `main`, com review e merge manuais
  do mantenedor.
- Commits Conventional em português (`feat:`, `fix:`, `docs:`, `chore:`), **um por
  preocupação**. Ajuste sem relação com o tema da branch entra em commit
  separado.
- Antes de abrir o PR:

```bash
npx tsc --noEmit && npm run lint && npm run build
# e percorrer o fluxo no navegador, com GEMINI_API_KEY real
```

## 🔒 Segurança

- A chave vive no ambiente do servidor e é lida em um único ponto
  (`src/app/api/generate/route.ts`). Verificado no build: os arquivos que o
  navegador baixa não contêm `GEMINI_API_KEY` nem a URL do Google, então o
  cidadão não tem como descobrir ou reusar a chave pelo DevTools.
- O payload é revalidado no servidor: teto de 64 KB, campos cortados por
  `cortes`, quantidades limitadas de novo e `model` aceito apenas se estiver na
  allowlist. O `responseSchema` restringe o formato da resposta do modelo.
- Nada de `dangerouslySetInnerHTML` nem `innerHTML` no projeto: o currículo é
  montado a partir do JSON normalizado, então o texto do modelo nunca vira
  marcação executável.
- Os logs registram apenas código, mensagem amigável e o texto de erro do
  Google (`[ppv] ...`) — a chave não é passada para nenhuma chamada de log.
- Rate limit em memória (10 por IP a cada 5 min) é freio de abuso, não cota por
  pessoa: não sobrevive a reinício nem a múltiplas instâncias.
- **LGPD**: os dados profissionais saem do navegador para este servidor e vão ao
  Google para a IA processar. Não há retenção do lado da prefeitura, mas a
  política de retenção do provedor deve ser consultada e informada ao usuário.

---

Feito com ☕ pelo Time de Tecnologia · Prefeitura de Boituva
