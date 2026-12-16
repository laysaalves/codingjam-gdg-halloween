# 🦀 Moqueca Quest — DevFest GDG Aracaju

Plataforma de **gamificação de eventos** criada para o DevFest do GDG Aracaju. Durante o evento, cada participante coleta "ingredientes" visitando stands, assistindo palestras e participando de workshops. Juntando todos, ele "faz a moqueca", sobe no ranking e desbloqueia badges.

A moqueca é só o **primeiro tema**. O projeto está sendo construído como um **MVP robusto**: uma base pequena e sólida, pensada para trocar de tema, ligar e desligar features e ser reaproveitada em outros eventos.

> Inspirado no [Git City](https://www.thegitcity.com/). Identidade visual com as cores do Google Developer Groups.

---

## Sumário

1. [Em uma frase, para cada pessoa](#em-uma-frase-para-cada-pessoa)
2. [Como o jogo funciona](#como-o-jogo-funciona)
3. [Onde o projeto está hoje](#onde-o-projeto-está-hoje)
4. [Requisitos funcionais](#requisitos-funcionais)
5. [Requisitos não funcionais](#requisitos-não-funcionais)
6. [Arquitetura](#arquitetura)
7. [Glossário](#glossário)
8. [Rodando localmente](#rodando-localmente)
9. [Estrutura do código](#estrutura-do-código)
10. [Como contribuir](#como-contribuir)
11. [Telas](#telas)

---

## Em uma frase, para cada pessoa

| Quem | O que faz na plataforma |
|---|---|
| **Participante** | Entra com a conta Google usada na inscrição, escaneia QR codes nos stands e palestras, acompanha a panela, os badges e o ranking. |
| **Host** (responsável por um stand, palestra ou workshop) | Gera no celular o QR code de recompensa da sua atividade para quem cumpriu o requisito. |
| **Admin** (organização do GDG) | Cadastra atividades, define os hosts, importa a lista de inscritos, acompanha o evento ao vivo e encerra o jogo. |
| **Dev** | Evolui a plataforma a partir das [issues](../../issues), com ajuda do [`CLAUDE.md`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/CLAUDE.md) e das [skills](https://github.com/laysaalves/codingjam-gdg-halloween/tree/docs/claude-context/.claude/skills). |

---

## Como o jogo funciona

1. A pessoa se inscreve no DevFest pela plataforma do GDG.
2. No dia, abre o app (um **PWA**, que pode ser instalado no celular) e entra com o **mesmo e-mail Google da inscrição**. Quem não está inscrito não entra.
3. Em cada atividade, depois de cumprir o requisito (visitar o stand, assistir à palestra…), o **host gera um QR code** no app dele.
4. A pessoa escaneia o QR e ganha o ingrediente daquela atividade.
   - O QR aceita um **número limitado de resgates**: 1 num stand (atendimento um a um), a lotação da sala num workshop. Esgotou, o host gera outro.
   - Ninguém ganha o mesmo ingrediente duas vezes.
5. A cada ingrediente, o status da "moqueca" avança e badges podem ser desbloqueados.
6. O ranking é atualizado **em tempo real** durante o evento.
7. No encerramento, o ranking é congelado e os badges de destaque (top 3) são concedidos.

### Ingredientes (tema atual)

| Ingrediente | Exemplo de atividade |
|---|---|
| 🍋 Limão | Check-in |
| 🧅 Cebola | Stand de patrocinador |
| 🍅 Tomate | Stand de patrocinador |
| 🫑 Pimentão | Workshop |
| 🌿 Coentro | Lightning talk |
| 🫚 Azeite de Dendê | Palestra técnica |
| 🥥 Leite de Coco | Networking |
| 🦀 Caranguejo | Keynote |

### Progresso

| Ingredientes | Status |
|---|---|
| 1 | 🍋 Chegou com vontade |
| 2–3 | 🧅 Tá fazendo o mise en place |
| 4–5 | 🫑 Tá quase uma moqueca |
| 6–7 | 🦀 Só falta o caranguejo! |
| 7 (sem 🦀) | 🥥 Falta o principal! |
| 8 | 🍲 Pode fazer uma moqueca! |

### Badges e raridade

| Raridade | Cor | Para quem |
|---|---|---|
| Comum | Cinza `#9AA0B2` | Quase todo mundo, logo no começo |
| Incomum | Verde `#34A853` | Quem participa de verdade |
| Raro | Azul `#4285F4` | Quem completa uma categoria inteira |
| Épico | Amarelo `#FBBC04` | Quem completa a moqueca ou combinações difíceis |
| Lendário | Vermelho `#EA4335` | Pouquíssimas pessoas (top 3, concessão da organização) |

---

## Onde o projeto está hoje

| | Hoje (MVP local) | Para onde vamos (arquitetura alvo) |
|---|---|---|
| Login | Só um nickname | Google SSO, só para inscritos |
| Dados | `localStorage` do celular | Cloud Firestore |
| QR code | Fixo, impresso, token no código do app | Gerado pelo host, com limite de resgates, validado no servidor |
| Ranking | Só o próprio jogador | Global, em tempo real, com custo limitado |
| Hospedagem | Local | Firebase Hosting (Google Cloud) |
| App | Site | PWA instalável, funciona com internet instável |

A arquitetura alvo está detalhada em **[`docs/arquitetura-gcp.md`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/docs/arquitetura-gcp.md)**: decisões, modelo de dados, diagramas e plano de tarefas. Cada tarefa e cada decisão pendente tem uma [issue](../../issues).

---

## Requisitos funcionais

O que a plataforma precisa **fazer**.

| # | Requisito |
|---|---|
| RF1 | Participante entra com Google usando o e-mail da inscrição; e-mails não inscritos são recusados. |
| RF2 | Admin importa a lista de inscritos da plataforma do GDG. |
| RF3 | Admin cadastra atividades ("stations") com categoria (stand, palestra, workshop…), capacidade e ingrediente. |
| RF4 | Admin atribui um host para cada atividade. |
| RF5 | Host gera um QR de recompensa com número limitado de resgates, acompanha quem resgatou e pode encerrar o QR. |
| RF6 | Participante escaneia o QR e recebe o ingrediente uma única vez por atividade. |
| RF7 | O progresso e os badges são calculados automaticamente a cada resgate. |
| RF8 | Ranking global em tempo real e posição própria. |
| RF9 | Admin acompanha o evento ao vivo e encerra o jogo (ranking congelado, badges de top 3). |
| RF10 | Tema, atividades e badges configuráveis por evento, sem alterar código. |

## Requisitos não funcionais

**Como** a plataforma precisa se comportar.

| Área | Requisito |
|---|---|
| Segurança | Toda recompensa é validada no servidor; o cliente não consegue forjar coletas. Papéis (participante, host, admin) aplicados nas regras do banco e nas funções. |
| Desempenho | O app abre rápido no 4G e com o Wi-Fi do evento instável (PWA + cache). Resgate com resposta em menos de 1 s no p95. |
| Custo | Ranking em tempo real com custo de leitura com teto fixo. Custo perto de zero fora do evento. Orçamento com alertas. |
| Disponibilidade | Monitoramento, alertas e rollback em um clique durante o evento. |
| Rastreabilidade | Logs estruturados com a versão do app; trilha de auditoria de resgates e ações de staff. |
| Privacidade | LGPD: aviso de privacidade, prazo de retenção e anonimização automática; patrocinadores recebem só dados agregados. |
| Manutenibilidade | Regras de jogo puras e testadas; acesso a dados por interface; features atrás de flags; decisões registradas. |
| Reuso | Novo evento ou novo tema por configuração. |
| Acessibilidade e UX | Mobile-first (390×844), textos em pt-BR, contraste adequado. |

---

## Arquitetura

```mermaid
flowchart LR
    U["Celular<br/>(PWA React)"] --> H["Firebase Hosting<br/>(CDN)"]
    U --> A["Firebase Auth<br/>(Google SSO)"]
    U -->|resgatar / gerar QR| F["Cloud Functions"]
    U -->|ranking ao vivo| D[("Cloud Firestore")]
    F --> D
    F --> T["Cloud Tasks<br/>(atualiza o ranking)"]
    F --> L["Cloud Logging<br/>e Monitoring"]
    D --> B[("BigQuery<br/>pós-evento")]
```

Em linhas gerais:

- **O app (front)** é um site estático em React. Ele mostra as telas e lê dados, mas **nunca decide** se alguém ganhou um ingrediente.
- **Quem decide são as Cloud Functions** (código no servidor): validam o QR, aplicam as regras do jogo e gravam no banco.
- **O Firestore** é o banco. Os celulares "escutam" um único documento de ranking, que o servidor recalcula no máximo a cada poucos segundos. Assim o custo não explode com muita gente.
- **As regras do jogo** (progresso, badges, pontuação) ficam num pacote único (`packages/core`), usado pelo app e pelo servidor.

Detalhes, diagramas de sequência e justificativas: [`docs/arquitetura-gcp.md`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/docs/arquitetura-gcp.md).

### Tecnologias

| Camada | Hoje | Alvo |
|---|---|---|
| Front | React 19, Vite 8, TypeScript, Tailwind CSS v4, React Router v7 | Igual, + PWA (`vite-plugin-pwa`) |
| Pacotes | pnpm | pnpm workspaces (`apps/web`, `functions`, `packages/core`) |
| Backend | — | Firebase Auth, Cloud Firestore, Cloud Functions (2ª geração), Cloud Tasks, Remote Config |
| Operação | — | Cloud Logging, Monitoring, Error Reporting, Performance Monitoring, GA4, BigQuery, Looker Studio |
| CI/CD | — | GitHub Actions + Firebase Hosting (preview por PR) |

---

## Glossário

| Termo | Significado |
|---|---|
| **Station** | Qualquer atividade que dá recompensa: stand, palestra, workshop… |
| **Colecionável / ingrediente** | O item ganho em cada station. No tema atual, ingredientes da moqueca. |
| **Host** | Pessoa responsável por uma station; gera os QRs dela. |
| **Token / QR de recompensa** | Código aleatório dentro do QR. Vale um número limitado de resgates e depois expira. |
| **Capacidade** | Quantas pessoas podem resgatar o mesmo QR (1 num stand, a lotação num workshop). |
| **Resgate (redemption)** | O registro de que uma pessoa ganhou o item de uma station. |
| **Badge** | Conquista com raridade (comum → lendário), concedida por regras. |
| **PWA** | Site que pode ser instalado como app e funciona com internet ruim. |
| **SSO** | Login único, aqui com a conta Google. |
| **Custom claim** | "Etiqueta" no login que diz o papel da pessoa (host, admin). |
| **Cloud Function** | Código que roda no servidor do Google quando é chamado. |
| **Feature flag** | Chave para ligar ou desligar uma feature sem publicar código novo. |
| **Emulador** | Versão local do Firebase para desenvolver sem mexer no projeto real. |

---

## Rodando localmente

Pré-requisitos: Node.js 20+ e [pnpm](https://pnpm.io/installation).

```bash
git clone https://github.com/laysaalves/codingjam-gdg-halloween.git
cd codingjam-gdg-halloween
pnpm install
pnpm dev          # http://localhost:5173
```

Outros comandos:

```bash
pnpm build        # checagem de tipos + build de produção (precisa passar antes de qualquer PR)
pnpm lint         # oxlint
pnpm preview      # serve o build localmente
```

Para testar uma coleta na versão atual, abra `http://localhost:5173/c/DEVFEST-LIMAO-2024`. O painel `/admin` mostra os QR codes de todas as stations.

> Quando a migração para o Firebase começar, o projeto passa a ter `pnpm dev:full`, que sobe o **Firebase Emulator Suite** com um evento de demonstração. Nenhuma conta Google Cloud será necessária para desenvolver.

---

## Estrutura do código

Estrutura **atual**:

```
src/
├── lib/
│   ├── tokens.ts        # stations e tokens dos QR (sai do front na migração)
│   ├── game-logic.ts    # regras puras: progresso e badges (vira packages/core)
│   └── storage.ts       # único ponto que acessa o localStorage
├── pages/               # uma página por rota (/, /app, /app/badges, /app/ranking, /app/profile, /c/:token, /admin)
├── components/          # MoquecaPot (panela), NavBar
├── types/index.ts
└── router.tsx
```

Estrutura **alvo**, descrita em [`docs/arquitetura-gcp.md`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/docs/arquitetura-gcp.md):

```
apps/web/          PWA, organizada por feature (auth, collect, ranking, badges, host, admin)
functions/         Cloud Functions
packages/core/     regras do jogo + tipos, compartilhados entre app e funções
docs/              arquitetura e ADRs (registros de decisão)
.claude/           CLAUDE.md e skills para agentes de IA
```

Três regras que valem em qualquer fase:

1. **Regras do jogo são puras**: sem React, sem banco, sem rede. Assim são fáceis de testar e de reaproveitar.
2. **Acesso a dados só pela camada de dados**: telas nunca falam direto com `localStorage` ou Firestore.
3. **Stations e badges são dados**: adicionar um não exige mudar as telas.

---

## Como contribuir

> **Onde ficam os padrões:** toda a documentação de contexto (`CLAUDE.md`, skills, template de PR e `docs/`) fica na branch **[`docs/claude-context`](https://github.com/laysaalves/codingjam-gdg-halloween/tree/docs/claude-context)**. Ela é a referência para trabalhar em paralelo. Antes de começar uma tarefa, traga essa branch para a sua (`git merge origin/docs/claude-context`), para o Claude Code carregar os padrões.

1. **Escolha uma [issue](../../issues).** Cada uma traz objetivo, critérios de aceite (BDD), testes recomendados, skills recomendadas e dependências. Labels úteis:
   - `caminho-crítico`: precisa estar pronto para o evento.
   - `decisão`: precisa de uma definição do time antes de virar código.
   - `fase:A` … `fase:G`: blocos do plano de tarefas.
2. **Confira as dependências** listadas na issue. Comece pelas que não dependem de nada.
3. **Crie a branch** a partir da `master`: `feat/<id-da-tarefa>-<assunto>` (ex.: `feat/C2-redeem-reward`). Use `fix/`, `docs/` ou `chore/` quando fizer sentido.
4. **Use o agente a seu favor:** o Claude Code lê o [`CLAUDE.md`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/CLAUDE.md) e as [skills](https://github.com/laysaalves/codingjam-gdg-halloween/tree/docs/claude-context/.claude/skills) (por exemplo `add-station`, `add-badge`, `verify-app`, `open-pr`). Elas guardam os padrões do projeto.
5. **Antes do PR:**
   ```bash
   pnpm build && pnpm lint
   ```
   Mudanças visuais exigem screenshots em 390×844 (skill `verify-app`).
6. **Abra o PR** seguindo o [template](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/.github/pull_request_template.md). Escreva `Closes #<número da issue>` e marque os impactos no evento (QR, progresso salvo).
7. **Duas aprovações para o merge:**
   - **Automática — "Validação por documentação":** a action [`pr-validation.yml`](.github/workflows/pr-validation.yml) confere o PR contra as regras em [`.github/pr-rules.json`](https://github.com/laysaalves/codingjam-gdg-halloween/blob/docs/claude-context/.github/pr-rules.json) (branch de docs): nome da branch, título, issue vinculada, checklist do template, screenshot em mudança visual, arquivos proibidos, regras de código do `CLAUDE.md` e das skills, além de `pnpm build` e `pnpm lint`. O resultado aparece num comentário do PR, dizendo o que ajustar. Se tudo passar, o bot aprova o PR.
   - **Humana:** uma pessoa do time revisa e aprova.

   Opcionalmente, com o secret `ANTHROPIC_API_KEY` configurado, o Claude comenta desvios da arquitetura e das skills. Esse comentário é consultivo e não bloqueia o merge.

   Mudou um padrão na documentação? Atualize a regra correspondente em `pr-rules.json` no mesmo PR da branch de docs.

Commits seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat:`, `fix:`, `docs:`, `chore:`), com a descrição em pt-BR. Identificadores de código ficam em inglês.

---

## Telas

> A UI final ainda será definida (há uma issue de decisão para isso). Estas são as propostas atuais.

### Opção A — dark + paleta GDG (código atual)

| Entrada | Panela | Badges | Admin |
|---|---|---|---|
| ![Home](.github/screenshots/screenshot-home.png) | ![App](.github/screenshots/screenshot-app.png) | ![Badges](.github/screenshots/screenshot-badges.png) | ![Admin](.github/screenshots/screenshot-admin.png) |

### Opção B — com a arte do GDG Aracaju

| Entrada | Panela | Badges | Coleta | Admin |
|---|---|---|---|---|
| ![Home v2](.github/screenshots/v2-home.png) | ![App v2](.github/screenshots/v2-app.png) | ![Badges v2](.github/screenshots/v2-badges.png) | ![Redeem v2](.github/screenshots/v2-redeem.png) | ![Admin v2](.github/screenshots/v2-admin.png) |

---

## Licença

MIT. Use e adapte para outros eventos GDG.

Feito com 🦀 pela comunidade GDG Aracaju.
