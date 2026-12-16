---
name: player-storage
description: Alterar a persistência do jogador (formato do Player, chave do localStorage, reset) ou migrar o Moqueca Quest de localStorage para Supabase/backend com ranking global. Use ao mexer em src/lib/storage.ts ou nos tipos Player.
---

# Persistência do jogador

Estado atual (MVP): um único `Player` em `localStorage['gdg_player']`:

```ts
{ nickname: string, collections: string[], badges: string[], joinedAt: number }
```

`src/lib/storage.ts` é a **única** fronteira de I/O: `getPlayer`, `createPlayer`, `savePlayer`, `clearPlayer`, `collectStation`. Páginas chamam essas funções; nunca `localStorage` direto.

## Mudando o formato do Player

1. Altere `Player` em `src/types/index.ts`.
2. Jogadores já têm o formato antigo salvo. Em `getPlayer`, preencha campos novos com valor padrão em vez de assumir que existem. Não troque a chave `gdg_player` sem um plano de migração.
3. `pnpm build` aponta todos os pontos afetados.

## Migrando para Supabase (roadmap)

Objetivo: ranking global real e badges que dependem de outros jogadores.

- Mantenha as assinaturas de `storage.ts` e torne-as `async`. Depois ajuste as páginas (que hoje leem de forma síncrona durante o render) para carregar com estado de loading.
- Tabelas sugeridas: `players`, `collections (player_id, station_id, collected_at, unique(player_id, station_id))`, `player_badges`.
- A validação do token e a coleta devem ir para o servidor (RPC/Edge Function). Com tokens no bundle, qualquer um coleta tudo. Aceitável no MVP, não com prêmio em jogo.
- `game-logic.ts` continua puro e pode ser reaproveitado no servidor.
- Nickname-only não impede duplicidade; combine com o time se vai haver login (ex.: Google).
- Chaves e URL do Supabase vão em variáveis `VITE_*` num `.env` que não é commitado.

Antes de começar a migração, confirme o escopo com o dev: é uma mudança grande, em várias páginas.
