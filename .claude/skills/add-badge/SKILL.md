---
name: add-badge
description: Criar, alterar ou rebalancear badges e níveis de raridade (comum, incomum, raro, épico, lendário) do Moqueca Quest. Use para novas conquistas, mudanças de condição de desbloqueio ou de raridade.
---

# Adicionar / alterar um badge

Badges ficam em `BADGES` em `src/lib/game-logic.ts`. Arquivo puro: nada de React ou `localStorage` aqui.

```ts
{
  key: 'kebab-case-estavel',  // salvo em player.badges: não renomeie
  name: 'Nome em pt-BR',
  emoji: '🏅',
  description: 'O que a pessoa fez para ganhar.',
  rarity: 'raro',             // 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario'
  condition: (collections, badges) => boolean,
}
```

- `collections` são ids de station coletados; `badges` são as keys já desbloqueadas, incluindo as liberadas nesta mesma coleta.
- `computeNewBadges` percorre `BADGES` em ordem, uma vez. Um badge que depende de outro (meta-badge) precisa vir **depois** dele no array.
- Badges só são avaliados dentro de `collectStation` (`storage.ts`), ou seja, ao escanear um QR. Um badge que depende de outra coisa (tempo, compartilhar, ação do admin) precisa de um novo ponto de chamada em `storage.ts`.

## Guia de raridade

| Raridade | Cor | Quem consegue |
|---|---|---|
| comum | `#9AA0B2` | quase todo mundo, no início |
| incomum | `#34A853` | quem participa de verdade (3+ ações) |
| raro | `#4285F4` | quem completa uma categoria inteira |
| epico | `#FBBC04` | quem completa a moqueca ou combinações difíceis |
| lendario | `#EA4335` | quase ninguém; exige épicos ou concessão manual |

Cores e rótulos ficam em `RARITY_COLORS` / `RARITY_LABELS`. A página `Badges.tsx` agrupa por raridade sozinha.

## Cuidados

- Badges que dependem de dados de outros jogadores (ranking, "primeiros 10") não funcionam com `localStorage`. Marque como pendente de backend em vez de simular.
- Atualize a tabela de badges no `README.md`.
- `Ranking.tsx` tem o total de badges fixo em 12; se mexer nisso, use `BADGES.length`.

## Verificação

`pnpm build`, depois rode o app com um player semeado (skill `verify-app`) que satisfaça a condição e escaneie um token para disparar a avaliação.
