# Arquitetura alvo — Moqueca Quest no Google Cloud

Status: **proposta em discussão**. O front continua o mesmo: React 19 + Vite 8 + TypeScript, Tailwind v4, React Router v7, pnpm. Mudam a identidade, a persistência, a validação das recompensas e o deploy. O app passa a ser um **PWA**.

O foco agora são as funcionalidades e os fluxos. A UI (design A ou B) será decidida depois e não bloqueia nada deste plano.

**MVP aqui quer dizer base sólida**, não protótipo descartável. O projeto precisa sobreviver a este DevFest: outros eventos, **outros temas** (a moqueca é só o primeiro), novos devs clonando e evoluindo com a ajuda do `CLAUDE.md` e das skills, e features que entram e saem sem reescrever o núcleo. Por isso o documento também cobre reuso ([Plataforma reutilizável](#plataforma-reutilizável)), custo do tempo real, cache, observabilidade, rastreabilidade e pós-evento.

## Decisões tomadas

| # | Decisão | Consequência |
|---|---|---|
| D1 | **Login com Google (SSO)** para participantes, com o mesmo e-mail da inscrição no evento | Fim do login só por nickname. O `uid` do Firebase fica ligado a um e-mail real, e dá para cruzar com a lista de inscritos. |
| D2 | **QR de recompensa gerado no app pelo host**, com **número limitado de resgates**; esgotou, expira e o host gera outro | Acaba com o QR fixo impresso. O QR não é ligado a um participante nem tem prazo; o que vale é o limite de resgates (D8). |
| D3 | **PWA** | Instalável no celular; usa `vite-plugin-pwa`. |
| D4 | UI depois | Telas novas usam os componentes atuais, sem polimento visual. |
| D5 | **Inscritos vêm da plataforma do GDG** (gdg.community.dev), onde a inscrição é feita e o e-mail é salvo | No MVP, importação manual (exportar CSV de lá e importar no admin). Integração automática só se a plataforma oferecer API ou webhook para o capítulo (a investigar, tarefa B3b). |
| D6 | **Um host = uma station** | A custom claim é `stationId` (singular). O painel do host não tem seletor de station. |
| D7 | **Só entra quem se inscreveu** (exclusividade do evento): login com e-mail fora da lista é **recusado** | Bloqueio no servidor, não só na tela: *blocking function* `beforeUserSignedIn` do Firebase Auth recusa e-mails fora de `registrations` e de `staff`. As regras do Firestore também exigem inscrição para criar `players/{uid}`. Blocking functions exigem o upgrade do Firebase Auth para **Identity Platform** (há cota gratuita; confirmar no projeto). |
| D8 | **Cada station tem uma categoria** (`stand`, `palestra`, `workshop`, `outro`… lista extensível) **e uma capacidade** | A capacidade é quantas pessoas podem resgatar o **mesmo** QR. Stand: 1 (um por um). Workshop/palestra: a lotação da sala. O admin define categoria e capacidade ao cadastrar a station. |

## Produtos

| Necessidade | Produto Google | Observação |
|---|---|---|
| Hospedar o PWA | **Firebase Hosting** | Estático + CDN + HTTPS, rewrite de SPA e preview por PR. |
| SSO | **Firebase Authentication — provedor Google** | Usar `signInWithRedirect` (o popup falha no PWA instalado no iOS) e servir o `authDomain` pelo próprio domínio do Hosting. |
| Papéis (admin, host) | **Custom claims** do Firebase Auth | Usados pelas regras de segurança e pelas funções. |
| Dados | **Cloud Firestore** | Fonte da verdade; regras declarativas; cache offline no cliente. |
| Ranking em tempo real com custo limitado | **Firestore** (documento agregado `leaderboard`) + **Cloud Tasks** (debounce) | Ver [Tempo real com custo limitado](#tempo-real-com-custo-limitado). |
| Emitir e resgatar recompensas | **Cloud Functions for Firebase (2ª geração)** | `issueReward`, `redeemReward`, `closeEvent`, `setStaffRole`. Reaproveitam o núcleo de regras (`packages/core`). |
| Ligar/desligar features sem deploy | **Firebase Remote Config** | Feature flags: ranking visível, badges secretos, telão, congelar ranking. |
| Imagens e arte do tema | **Cloud Storage for Firebase** | Assets por evento (hero, ícones dos colecionáveis), servidos com cache de CDN. |
| Antiabuso | **Firebase App Check** com reCAPTCHA Enterprise | Só o app chama as funções. |
| Desempenho real no celular | **Firebase Performance Monitoring** (web) | Web vitals e tempo das chamadas de resgate. |
| Logs, erros, latência, alertas | **Cloud Logging**, **Error Reporting**, **Cloud Trace**, **Cloud Monitoring** (dashboards, alertas, uptime check) | Ver [Observabilidade](#observabilidade-e-rastreabilidade). |
| Métricas de produto | **Google Analytics for Firebase (GA4)** | Funil, stands mais visitados, horários de pico. |
| Pós-evento | **BigQuery** (export do GA4 e do Firestore) + **Looker Studio** | Relatórios para organização e patrocinadores. |
| Tarefas agendadas | **Cloud Scheduler** | Limpeza e anonimização de dados (LGPD), ajuste de instâncias mínimas. |
| Desenvolvimento local | **Firebase Emulator Suite** | O dev novo roda tudo (Auth, Firestore, Functions) sem projeto real. |
| Custos | **Cloud Billing** — orçamentos e alertas | Protege os créditos. |
| CI/CD | **GitHub Actions** + Workload Identity Federation | Sem chave JSON no repositório. |

## Papéis

| Papel | Quem | Pode |
|---|---|---|
| `participant` | Pessoa inscrita no evento, logada com Google com o e-mail da inscrição | Ver a panela, os badges e o ranking; resgatar QRs |
| `host` | Responsável por **um** stand ou palestra | Abrir o painel do host e gerar QR de recompensa **só da sua station** |
| `admin` | Organização do GDG | Gerenciar stations e hosts, importar inscritos, encerrar o evento, conceder "GDG Legend" |

## Modelo de dados (Firestore)

```
events/{eventId}                         { name, status: 'rascunho' | 'aberto' | 'encerrado' | 'arquivado', startsAt, theme, retentionDays }
events/{eventId}/categories/{kind}       { label, defaultCapacity }                         ← stand=1, workshop, palestra, outro… (extensível pelo admin)
events/{eventId}/stations/{stationId}    { name, collectible: {key, name, icon}, kind, capacity, active, hostUid, activeTokenId? }
events/{eventId}/badges/{key}            { name, icon, description, rarity, rule }          ← regras declarativas (ver Plataforma reutilizável)
events/{eventId}/leaderboard/current     { top: [{uid, name, photoURL, score, tier}], updatedAt, version }   ← único doc que o ranking escuta
events/{eventId}/auditLog/{id}           { actor, action, target, before?, after?, at }     ← append-only, escrito só por funções
events/{eventId}/staff/{uid}             { email, role: 'host' | 'admin', stationId? }      ← espelho das custom claims, para listar
events/{eventId}/registrations/{email}   { name, importedAt, source: 'csv' }                ← importado da plataforma do GDG
events/{eventId}/players/{uid}           { name, email, photoURL, collections[], badges[], score, joinedAt, completedAt? }
events/{eventId}/rewardTokens/{tokenId}  { stationId, issuedBy, issuedAt, maxUses, uses, exhaustedAt?, revokedAt? }   ← nunca legível pelo cliente
events/{eventId}/redemptions/{uid_stationId}  { tokenId, at, issuedBy }                     ← id determinístico impede duplicar
events/{eventId}/counters/global         { players, completions }
```

- `tokenId`: aleatório (128 bits), vira a URL do QR `/c/{tokenId}`. Sem prazo de validade: vale até `uses == maxUses`.
- `maxUses` = `stations.capacity` no momento da emissão. Cada resgate incrementa `uses` na transação; ao chegar no limite, grava `exhaustedAt`.
- **Um QR ativo por station:** ao gerar um novo, a função revoga o anterior (`revokedAt`) e atualiza `stations.activeTokenId`. O host também pode **encerrar o QR** antes de esgotar (ex.: workshop acabou com sala pela metade).
- Se quem escaneia **já tem** aquele ingrediente, o resgate é recusado **sem** consumir uma vaga do QR.
- Quem resgatou cada QR fica em `redemptions` (com `tokenId`), o que permite listar no painel do host.
- O `token` fixo das stations e o array `STATIONS` com tokens no bundle deixam de existir.
- Regras: o participante lê `players` (ranking) e o próprio documento. `collections`, `badges`, `score`, `rewardTokens` e `redemptions` só são escritos pelas funções. O host lê o status do próprio token ativo (usado ou não, e por quem) para o painel em tempo real.

## Como o QR com capacidade resolve as fraudes

| Fraude | Bloqueio |
|---|---|
| Pessoa não inscrita jogando | Login recusado pela blocking function (D7); regras exigem inscrição |
| Escanear o mesmo QR duas vezes | `redemptions/{uid_stationId}` já existe → "Já coletado", sem gastar vaga |
| Ganhar o mesmo ingrediente com outro QR | Mesma checagem: a chave é pessoa + station, não o QR |
| QR esgotado ou revogado | `uses == maxUses` ou `revokedAt` → "QR esgotado, peça um novo ao host" |
| Fotografar o QR e repassar a quem não cumpriu o requisito | O estrago fica limitado à capacidade: num stand (1) quem estava presente fica sem e o host percebe; num workshop, o total nunca passa da lotação. O painel mostra em tempo real **quem** resgatou e quantas vagas restam, e o host pode encerrar o QR. |
| Admin define capacidade alta demais por engano | Capacidade é visível no painel do host; só o admin altera |
| Host emitir recompensa de outro stand | `issueReward` usa a `stationId` da claim do host; não recebe station como parâmetro |
| Coletar sem passar pelo stand | O QR só existe na tela do host, gerado depois de o requisito ser cumprido |
| Abuso depois do evento | `closeEvent` revoga todos os tokens ativos e bloqueia novas emissões |

## Diagrama de sequência — usuário + aplicação

```mermaid
sequenceDiagram
    autonumber
    actor Org as Admin (GDG)
    actor H as Host do stand/palestra
    actor P as Participante
    participant App as PWA React (Firebase Hosting)
    participant Auth as Firebase Auth (Google SSO)
    participant Fn as Cloud Functions
    participant DB as Firestore

    rect rgba(66,133,244,0.12)
    Note over Org,DB: Fase 0 - Preparação
    Org->>App: Login Google em /admin
    App->>Auth: signInWithRedirect(Google)
    Auth-->>App: uid + claim admin
    Org->>App: Cadastra stations (categoria + capacidade) e importa CSV de inscritos
    App->>DB: Grava stations e registrations
    Org->>App: Atribui um host a cada station (por e-mail)
    App->>Fn: setStaffRole(email, host, stationId)
    Fn->>Auth: Define custom claims
    Fn->>DB: Grava staff
    end

    rect rgba(52,168,83,0.12)
    Note over P,DB: Fase 1 - Onboarding
    P->>App: Abre o PWA (link do evento) e instala
    P->>App: Entrar com Google
    App->>Auth: signInWithRedirect(Google)
    Auth->>Fn: beforeUserSignedIn(email)
    Fn->>DB: Lê registrations/{email} e staff
    alt E-mail não inscrito
        Fn-->>Auth: Recusa o login
        Auth-->>App: erro permission-denied
        App-->>P: Use o e-mail da inscrição no DevFest
    else Inscrito
        Fn-->>Auth: Permite
        Auth-->>App: uid + e-mail
        App->>DB: Cria players/{uid} (regra confere inscrição)
        App-->>P: Panela vazia em /app
    end
    end

    rect rgba(251,188,4,0.15)
    Note over H,DB: Fase 2 - Recompensa no stand ou palestra
    P->>H: Cumpre o requisito (visita, desafio, palestra)
    H->>App: Abre /host (station vem da claim)
    H->>App: Gerar QR
    App->>Fn: issueReward(eventId)
    Fn->>Fn: Confere claim host e evento aberto
    Fn->>DB: Revoga o token ativo anterior e cria rewardTokens/{tokenId} com maxUses = capacidade
    Fn-->>App: tokenId
    App-->>H: Mostra QR /c/{tokenId} e vagas (0 de N)
    App->>DB: onSnapshot(token ativo e seus resgates)
    P->>App: Escaneia o QR na tela do host
    App->>Fn: redeemReward(tokenId) + ID token
    Fn->>DB: Transação: lê token, redemption e player
    alt Token esgotado ou revogado
        Fn-->>App: erro failed-precondition
        App-->>P: QR esgotado, peça um novo ao host
    else Participante já tem o ingrediente
        Fn-->>App: already-exists (vaga não consumida)
        App-->>P: Já coletado
    else Válido
        Fn->>Fn: computeNewBadges() e getMoquecaStatus()
        Fn->>DB: uses + 1 (exhaustedAt se chegou a N), cria redemption, atualiza player
        Fn-->>App: ingrediente, novos badges, status
        App-->>P: Celebração
        DB-->>App: Painel do host: lista de quem resgatou e vagas restantes
        opt Esgotou ou host encerra
            App-->>H: Botão "Gerar próximo QR"
        end
    end
    end

    rect rgba(234,67,53,0.10)
    Note over P,DB: Fase 3 - Ranking em tempo real
    Fn->>Fn: Após cada resgate, agenda rebuild (Cloud Tasks, no máx. 1 a cada 5 s)
    Fn->>DB: Reescreve leaderboard/current (top 50)
    P->>App: Abre /app/ranking
    App->>DB: onSnapshot(leaderboard/current)
    DB-->>App: Atualizações ao vivo (1 leitura por mudança)
    App->>DB: count() de players com score maior (posição própria, sob demanda)
    App-->>P: Ranking + posição própria
    end

    rect rgba(154,160,178,0.15)
    Note over Org,DB: Fase 4 - Encerramento
    Org->>App: Encerrar evento
    App->>Fn: closeEvent(eventId)
    Fn->>DB: status encerrado, recusa novos tokens, badges de top 3
    DB-->>App: Ranking final congelado
    App-->>P: Resultado e badges lendários
    end
```

## Mapa de componentes

```mermaid
flowchart LR
    subgraph Cliente["Celular do participante / host / admin"]
        PWA["PWA React<br/>service worker + cache offline do Firestore"]
    end

    subgraph Edge["Entrega"]
        HOST["Firebase Hosting<br/>CDN + cache imutável"]
        GCS["Cloud Storage<br/>arte do tema"]
        RC["Remote Config<br/>feature flags"]
    end

    subgraph Backend["Google Cloud — southamerica-east1"]
        AUTH["Firebase Auth + Identity Platform<br/>Google SSO + blocking function"]
        FN["Cloud Functions 2ª geração<br/>issue / redeem / close / roles"]
        TASKS["Cloud Tasks<br/>debounce do ranking"]
        FS[("Firestore<br/>fonte da verdade + leaderboard agregado")]
        SCHED["Cloud Scheduler<br/>LGPD, instâncias mínimas"]
    end

    subgraph Ops["Operação e pós-evento"]
        LOG["Cloud Logging / Error Reporting / Trace"]
        MON["Cloud Monitoring<br/>dashboards + alertas + uptime"]
        GA["GA4 + Performance Monitoring"]
        BQ[("BigQuery")]
        LS["Looker Studio"]
    end

    PWA --> HOST
    PWA --> GCS
    PWA --> RC
    PWA --> AUTH
    PWA -->|App Check| FN
    PWA -->|onSnapshot leaderboard| FS
    AUTH --> FN
    FN --> FS
    FN --> TASKS --> FN
    SCHED --> FN
    FN --> LOG --> MON
    PWA --> GA --> BQ
    FS -->|export| BQ --> LS
```

## Plataforma reutilizável

O objetivo é que o próximo evento (ou o mesmo evento com outro tema) seja **configuração, não código**.

- **Tema como dado.** `events/{id}.theme` guarda nome do jogo, vocabulário e assets: `{ title: 'Moqueca Quest', collectibleLabel: 'ingrediente', goalLabel: 'moqueca', tiers: [...], palette, heroUrl }`. Outro evento troca para "Missão Espacial / peças do foguete" sem mexer no código.
- **Nomes genéricos no código.** No código, `Ingredient` vira `Collectible` e `MoquecaStatus` vira `ProgressTier`; a palavra "moqueca" fica só nos dados do tema.
- **Badges com regras declarativas.** Hoje as condições são funções TypeScript. Passam a ser dados interpretados pelo núcleo, por exemplo: `{ type: 'count', min: 3 }`, `{ type: 'allOfKind', kind: 'workshop' }`, `{ type: 'all' }`, `{ type: 'hasBadges', keys: [...] }`, `{ type: 'rank', top: 3 }`, `{ type: 'firstN', n: 10 }`, `{ type: 'manual' }`. Um badge novo de um tipo que já existe não precisa de deploy; um tipo de regra novo é uma função pequena com teste.
- **Feature flags no Remote Config.** Exemplos: `ranking_enabled`, `ranking_frozen`, `secret_badges`, `telao_enabled`. Uma feature nova nasce desligada e é ligada sem novo deploy; para tirar uma feature, desliga primeiro e remove o código depois.
- **Script "novo evento".** `pnpm event:create` cria `events/{id}` a partir de um template (tema, categorias e badges padrão) no emulador ou no projeto.
- **Estrutura do repositório (pnpm workspaces), sem trocar de tecnologia:**
  ```
  apps/web            PWA React + Vite (código organizado por feature: src/features/{auth,collect,ranking,badges,host,admin})
  functions           Cloud Functions
  packages/core       regras puras: progresso, badges, score, motor de regras + tipos compartilhados
  ```
  `packages/core` substitui o `src/lib/game-logic.ts` e é a mesma lógica no app e nas funções.
- **Acesso a dados por interface.** Cada feature usa um repositório (`PlayerRepo`, `StationRepo`…) com implementação em Firestore e outra em memória. Isso facilita testes, refactors e uma eventual troca de banco.
- **Decisões registradas.** D1–D8 viram ADRs em `docs/adr/`. Quem chega entende o porquê de cada escolha, e as skills e o `CLAUDE.md` apontam para eles.

## Tempo real com custo limitado

Problema: se cada celular escutar a coleção `players` ordenada por score, cada resgate que mexe no top 50 gera uma leitura para **cada** celular conectado. O custo cresce com pessoas × resgates.

Solução:

1. `redeemReward` atualiza só o jogador e, em vez de reescrever o ranking, agenda uma tarefa no **Cloud Tasks** (nome determinístico por janela de 5 s, então várias chamadas na mesma janela geram uma única tarefa).
2. A tarefa recalcula o top 50 e grava **um** documento: `leaderboard/current`.
3. Os clientes escutam só esse documento: **1 leitura por atualização por celular**, com no máximo 1 atualização a cada 5 s, não importa quantos resgates aconteçam.
4. A posição própria vem de uma consulta `count()` (where score maior que o meu), só quando a pessoa abre a tela.

Ordem de grandeza (a confirmar na calculadora de preços): 500 celulares × 1 atualização a cada 5 s × 8 h = ~2,9 milhões de leituras no pior caso. Isso fica na casa de poucos dólares e tem **teto fixo**. Na prática é menos, porque não há resgate o tempo todo e a tela fica fechada boa parte do tempo. Um telão (`/telao`) é só mais um listener do mesmo documento.

## Desempenho e cache

| Camada | O que fazer |
|---|---|
| Hosting | Assets com hash do Vite: `Cache-Control: public, max-age=31536000, immutable`. `index.html` e `sw.js`: `no-cache`. |
| PWA | Service worker com o app shell em precache: o app abre mesmo com o Wi-Fi do evento instável. Chamadas às funções **nunca** vão para o cache. |
| Firestore no cliente | `persistentLocalCache`: panela, badges e stations aparecem offline. O resgate exige conexão (mostrar "sem conexão, tente de novo"). |
| Dados do evento | Tema, stations e badges mudam pouco: são lidos uma vez e ficam no cache local. O Remote Config tem cache próprio. |
| Imagens | WebP no Cloud Storage, com cache longo. |
| Funções | Região `southamerica-east1`. **Instância mínima = 1 durante o evento** (evita a demora de cold start no momento do QR) e 0 fora dele, ajustada por Cloud Scheduler ou no deploy. Instâncias máximas com limite, para proteger os créditos. |
| Medição | Performance Monitoring (web vitals reais) e Lighthouse no CI, com orçamento de performance. |

## Observabilidade e rastreabilidade

- **Logs estruturados** nas funções: `eventId`, `stationId`, `tokenId`, `uid` (nunca e-mail ou nome nos logs), `appVersion` e `requestId`. Erros caem no **Error Reporting** sozinhos.
- **Erros do front:** uma função `logClientError` (com limite de taxa) grava no Cloud Logging, e eles aparecem no mesmo Error Reporting.
- **Versão em tudo:** o deploy grava o SHA do git no app; toda chamada envia `appVersion`. Um erro aponta para o commit. O histórico de releases do Hosting permite **rollback** em um clique.
- **Dashboard no Cloud Monitoring:** resgates por minuto, taxa de erro e latência p95 de `redeemReward`, leituras do Firestore, instâncias ativas.
- **Alertas** (e-mail ou Google Chat): erro de resgate acima de X%, p95 acima de 1 s, uptime check do site falhando, orçamento em 50/80/100%.
- **Painel do admin no dia:** resgates por station em tempo real (contadores), para ver um stand parado ou um pico suspeito.
- **Trilha de auditoria:** `redemptions` registra quem resgatou, qual QR, emitido por quem e quando. `auditLog` registra as ações de staff (roles, stations, badge manual, encerramento). Os Cloud Audit Logs registram as mudanças de IAM e de configuração do projeto.

## Pós-evento e dados pessoais (LGPD)

- **Encerramento:** `closeEvent` congela o ranking e grava uma foto final em `leaderboard/final`. O evento passa a `encerrado` e depois a `arquivado` (somente leitura).
- **Relatórios:** GA4 com export para BigQuery (gratuito) e Firestore exportado para BigQuery. Um dashboard no **Looker Studio** mostra visitas por stand, funil de onboarding, horários de pico e conclusão. Patrocinadores recebem **só dados agregados**.
- **LGPD:**
  - Aviso de privacidade na tela de login: que dados são coletados, para quê e por quanto tempo.
  - `retentionDays` por evento: um job do **Cloud Scheduler** anonimiza nome, e-mail e foto em `players` e `registrations` depois do prazo; as estatísticas ficam.
  - Pedido de exclusão ou exportação de dados atendido por uma função de admin.
- **Custo zero fora do evento:** instâncias mínimas voltam a 0; o projeto fica parado praticamente sem custo até o próximo evento.

## Plano de tarefas

Cada tarefa vira uma branch/PR. A ordem respeita as dependências.

### A — Fundação

| # | Tarefa | Depende de |
|---|---|---|
| A1 | Projeto GCP/Firebase: Hosting, Auth com provedor Google, Firestore e Functions em `southamerica-east1`; `firebase.json` e `.firebaserc` | — |
| A2 | `src/lib/firebase.ts` + variáveis `VITE_FIREBASE_*` (`.env.example` commitado, `.env` não) | A1 |
| A3 | Deploy do app atual no Hosting (rewrite de SPA) | A1 |
| A4 | GitHub Actions: preview por PR e deploy na `master` | A3 |
| A5 | PWA com `vite-plugin-pwa`: manifest, ícones e service worker sem cachear chamadas de API | — |

### B — Identidade e dados

| # | Tarefa | Depende de |
|---|---|---|
| B1 | `storage.ts` vira camada de dados assíncrona + hook `usePlayer`; páginas com estado de loading | — |
| B2 | Login Google com `signInWithRedirect` e criação de `players/{uid}`; trocar a tela de nickname | A2, B1 |
| B3 | Importação manual de inscritos: CSV exportado da plataforma do GDG → `registrations` (e-mail normalizado em minúsculas) | B2 |
| B3a | Upgrade para Identity Platform + blocking function `beforeUserSignedIn` recusando e-mails fora de `registrations`/`staff`; mensagem clara na tela de login | B3, B4 |
| B3b | Investigar se a plataforma do GDG (gdg.community.dev) oferece API ou webhook de inscritos para o capítulo; se sim, sincronizar automaticamente | B3 |
| B4 | Pasta `functions/` em TypeScript usando `packages/core` | A1, F1 |
| B5 | Papéis: função `setStaffRole` (só admin) + script para criar o primeiro admin | B4 |
| B6 | Regras do Firestore + testes no Emulator Suite | B4 |

### C — Recompensas (núcleo)

| # | Tarefa | Depende de |
|---|---|---|
| C1 | Função `issueReward` (claim host, evento aberto, revoga o token anterior, `maxUses` = capacidade da station) + `closeReward` para o host encerrar o QR | B5 |
| C2 | Função `redeemReward` com transação (limite de usos, não consome vaga se o ingrediente já foi coletado) + badges | B4 |
| C3 | Painel do host `/host`: gerar QR, vagas usadas/total, lista de quem resgatou em tempo real, "Encerrar QR" e "Gerar próximo QR" | C1 |
| C4 | `Redeem.tsx` chama `redeemReward`; se não estiver logado, guarda o token, faz login e retoma | B2, C2 |
| C5 | Tirar tokens e `TOKEN_MAP` do front; stations lidas do Firestore | C4 |

### D — Ranking, badges globais e admin

| # | Tarefa | Depende de |
|---|---|---|
| D1 | `score` + `leaderboard/current` agregado com debounce no Cloud Tasks; ranking escuta só esse doc; posição própria com `count()` | C2 |
| D2 | `/admin`: CRUD de categorias e stations (categoria + capacidade), atribuição de hosts e importação de inscritos | B5, B3 |
| D3 | Badges globais: "Madrugou" (primeiros 10) com contador | C2 |
| D4 | `closeEvent` + badges de top 3 + painel de acompanhamento | D1 |
| D5 | Concessão manual do "GDG Legend" | D2 |

### E — Qualidade, operação e processo

| # | Tarefa | Depende de |
|---|---|---|
| E1 | App Check nas funções | C1, C2 |
| E2 | Vitest para `packages/core` + testes das funções e das regras no emulador | B4, F3 |
| E3 | Analytics: `login`, `reward_issued`, `reward_redeemed`, `badge_unlock` | A2 |
| E4 | Alerta de orçamento no Cloud Billing + limite de instâncias das funções | A1 |
| E5 | Atualizar `CLAUDE.md` e as skills com as decisões finais (time) | decisões fechadas |
| E6 | Validação automática de PR com base na documentação (ex.: Claude Code GitHub Action revisando a PR contra o `CLAUDE.md` e as skills) | E5 |

### F — Plataforma reutilizável (fazer cedo: muda a base)

| # | Tarefa | Depende de |
|---|---|---|
| F1 | pnpm workspaces: `apps/web`, `functions`, `packages/core`; mover `game-logic.ts` para `packages/core` | — |
| F2 | Renomear o domínio no código (`Collectible`, `ProgressTier`); textos da moqueca vão para o tema | F1 |
| F3 | Motor de regras declarativas de badges em `packages/core` + testes (Vitest) | F1 |
| F4 | Tema por evento (`events/{id}.theme` + assets no Cloud Storage) consumido pelo app | F2, A2 |
| F5 | Remote Config com as flags iniciais + hook `useFlag` | A2 |
| F6 | Emulator Suite + seed de evento de demonstração + `pnpm dev:full` + `pnpm event:create` | F1, A1 |
| F7 | Repositórios de dados por interface (Firestore e memória) organizados por feature | F1, B1 |
| F8 | ADRs em `docs/adr/` para D1–D8 | — |

### G — Operação, observabilidade e pós-evento

| # | Tarefa | Depende de |
|---|---|---|
| G1 | Cabeçalhos de cache no `firebase.json` + `persistentLocalCache` do Firestore | A3, B2 |
| G2 | Logs estruturados + `appVersion`/SHA em todas as chamadas + `logClientError` | B4 |
| G3 | Dashboard e alertas no Cloud Monitoring + uptime check + orçamentos | A1 |
| G4 | Performance Monitoring + Lighthouse CI com orçamento | A4 |
| G5 | Instâncias mínimas no evento / zero fora dele (Scheduler ou deploy) | B4 |
| G6 | `auditLog` nas funções de staff | B5 |
| G7 | Painel de operação no admin (resgates por station em tempo real) | D2 |
| G8 | Export para BigQuery (GA4 + Firestore) + dashboard Looker Studio | E3 |
| G9 | LGPD: aviso de privacidade, `retentionDays`, job de anonimização, exportação e exclusão a pedido | B2 |
| G10 | Rota `/telao` (ranking para projetor) atrás de flag | D1, F5 |

### Caminho mínimo para o evento

**F1 → A1 → A2 → F6 → A3 → A5 → B1 → B2 → B3 → B4 → B3a → B5 → B6 → C1 → C2 → C3 → C4 → C5 → D1 → D2 → G1 → G2 → G3 → G5 → G9 (aviso e retenção).**

F1 e F6 entram no começo porque mudam a estrutura do repositório e o fluxo de desenvolvimento. Fazer isso depois custaria um refactor grande com features já prontas. F2–F4 (tema e regras declarativas) podem vir logo após o evento, sem bloquear.

## Respostas registradas

- **Inscrição:** pela plataforma do GDG; importação manual no MVP, integração a investigar (D5, B3, B3b).
- **Identificar o participante:** não é necessário; o host gera o QR e ele expira ao atingir a capacidade (D2).
- **Validade do QR:** sem prazo; expira por esgotamento, revogação ou encerramento do evento (D2).
- **Hosts:** um host por station (D6).
- **E-mail fora da inscrição:** login recusado (D7).
- **Muita gente de uma vez:** capacidade por categoria da station (D8).

## Pontos para confirmar na implementação

- Custo/cota do Identity Platform no projeto (necessário para a blocking function de D7).
- Formato do CSV exportado pela plataforma do GDG (colunas de nome e e-mail).
- Lista inicial de categorias e capacidades padrão.
- Público esperado (inscritos e pico simultâneo) para dimensionar o ranking e os alertas.
- Prazo de retenção dos dados pessoais (`retentionDays`) e texto do aviso de privacidade.
- Canal dos alertas (e-mail ou espaço no Google Chat) e quem atende no dia do evento.
