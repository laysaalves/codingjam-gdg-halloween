# Moqueca Quest — contexto para agentes

Plataforma de gamificação do **DevFest GDG Aracaju**. Participantes escaneiam QR codes em stands e palestras e coletam os 8 ingredientes de uma moqueca de caranguejo. Com eles, sobem de status e desbloqueiam badges com raridade. Público: participantes no celular durante o evento e organizadores, que imprimem os QR codes.

Idioma: a interface, os textos, os commits e as PRs são em **português (pt-BR)**. Identificadores de código em inglês.

## Stack

- React 19 + Vite 8 + TypeScript (SPA, sem SSR)
- Tailwind CSS v4, configurado no CSS (`@theme` em `src/index.css`); não existe `tailwind.config.js`
- React Router v7 (`react-router-dom`), rotas em `src/router.tsx`
- Persistência **somente em `localStorage`** (MVP, sem backend nem autenticação real: o login é só o nickname)
- `qrcode` para gerar QR no admin; `lucide-react` para ícones
- Gerenciador de pacotes: **pnpm** (nunca npm/yarn; não commitar `package-lock.json`)

## Comandos

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # tsc -b && vite build — precisa passar antes de qualquer PR
pnpm lint       # oxlint
```

Não há suíte de testes ainda. A verificação é `pnpm build` + `pnpm lint` + rodar o app (skill `verify-app`).

## Arquitetura

```
src/lib/tokens.ts      STATIONS: stand/palestra → ingrediente + token do QR. Fonte única das stations.
src/lib/game-logic.ts  Lógica PURA: BADGES, computeNewBadges, getMoquecaStatus, labels e cores de raridade.
src/lib/storage.ts     Única camada que toca localStorage (chave `gdg_player`). collectStation() aplica a coleta e os badges.
src/types/index.ts     Player, Station, Badge, Rarity, MoquecaStatus.
src/pages/*            Uma página por rota. Leem o player via getPlayer().
src/components/*       MoquecaPot (panela SVG), NavBar (navegação inferior).
```

Fluxo central: QR → `/c/:token` (`Redeem.tsx`) → `TOKEN_MAP[token]` → `collectStation(id)` → novos badges → celebração → `/app`.

Rotas: `/` (nickname), `/app`, `/app/badges`, `/app/ranking`, `/app/profile` (protegidas por `RequirePlayer`), `/c/:token`, `/admin` (sem senha, URL "secreta").

## Regras do projeto

- `game-logic.ts` continua puro: sem React, sem `localStorage`, sem I/O. Toda regra de jogo nova entra aqui.
- Só `storage.ts` acessa `localStorage`. Páginas e componentes nunca chamam `localStorage` direto, para que a migração ao Supabase troque um arquivo só.
- Stations e badges são dados declarativos em arrays. Adicionar um item não deve exigir mudar páginas.
- Mudar o `token` de uma station invalida os QR codes já impressos. Só faça isso de propósito.
- Mudar `key` de badge ou `id` de station quebra o progresso salvo dos jogadores (é o que fica em `localStorage`).
- TypeScript estrito, sem `any`. Componentes funcionais.
- Mobile-first: valide em 390×844.
- Visual: paleta Google/GDG (skill `gdg-ui`). Não crie novos arquivos CSS.
- Sem comentários óbvios. Mensagens ao usuário em pt-BR.

## Skills disponíveis

| Skill | Quando usar |
|---|---|
| `add-station` | Novo stand, palestra ou ingrediente / QR code |
| `add-badge` | Novo badge ou mudança de raridade/condição |
| `player-storage` | Mudar o formato do `Player`, persistência ou migrar para Supabase |
| `gdg-ui` | Qualquer tela ou componente visual |
| `verify-app` | Rodar o app e tirar screenshots antes de entregar |
| `open-pr` | Branch, commits e abertura de pull request |

## Fluxo de desenvolvimento

1. Parta da `master` atualizada e crie uma branch `feat/…`, `fix/…` ou `docs/…`.
2. Use a skill da feature, implemente e rode `pnpm build && pnpm lint`.
3. Para mudanças visuais, rode `verify-app` e mostre screenshots ao dev antes de commitar.
4. Abra a PR seguindo `open-pr`.

## Pendências conhecidas

- Ranking é só local (mostra o próprio jogador); o ranking global depende do backend.
- `Ranking.tsx` usa `max={12}` fixo para badges; o certo é `BADGES.length`.
- Tokens dos QR ainda terminam em `-2024`.
- Scanner de câmera (`/app/scan`) ainda não existe; o QR é lido pela câmera nativa do celular, que abre a URL.
- Badges "Alma do DevFest" (top 3) e "Madrugou" (top 10) dependem de dados globais e não estão implementados.
- Design: há duas propostas no README (Opção A, atual no código, e Opção B com a arte do GDG Aracaju), aguardando decisão.
