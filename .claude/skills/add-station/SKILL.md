---
name: add-station
description: Adicionar ou alterar um stand, palestra, ativação ou ingrediente do Moqueca Quest, incluindo o token do QR code. Use quando o dev pedir novo stand, nova palestra, novo ingrediente, trocar nome de patrocinador ou gerar QR codes.
---

# Adicionar / alterar uma station

Toda station vive em `src/lib/tokens.ts`, no array `STATIONS`. `TOKEN_MAP` e `STATION_MAP` são derivados dele; o admin (`/admin`) e a grade de ingredientes leem o mesmo array, então não é preciso tocar em páginas.

## Passos

1. Adicione/edite a entrada em `STATIONS`:
   ```ts
   {
     id: 'kebab-case-estavel',          // salvo no localStorage dos jogadores: nunca renomeie depois do evento começar
     name: 'Nome exibido',
     description: 'Frase curta em pt-BR',
     ingredient: { key: 'chave', name: 'Nome', emoji: '🍤', stationName: 'Nome curto' },
     token: 'DEVFEST-<INGREDIENTE>-<ANO>', // MAIÚSCULAS; Redeem faz toUpperCase()
   }
   ```
2. Confira impactos na lógica em `src/lib/game-logic.ts`:
   - Badges que listam ids de station à mão (`curioso`, `ouvinte`, `networker`, `mergulhador`, `mapeou-tudo`). Inclua o novo id no grupo certo (stand vs. palestra).
   - `getMoquecaStatus` usa `'keynote'` como o caranguejo e limiares fixos (2, 4, 6, 7). Com mais ou menos de 8 stations, revise os limiares.
3. Se o total de ingredientes mudar, atualize textos com "8" fixo (`Home.tsx`, `Profile.tsx` no texto de compartilhar, `README.md`).
4. Atualize a tabela de ingredientes no `README.md`.

## Cuidados

- Mudar um `token` invalida QR codes já impressos. Avise o dev.
- Tokens são públicos (ficam no bundle). Não trate como segredo.
- Não use o mesmo `ingredient.key` ou `token` em duas stations.

## Verificação

- `pnpm build`
- Rode o app, abra `/admin` e confira se o QR novo aparece.
- Abra `/c/<TOKEN>` e confira a coleta. Abra de novo e confira "Já coletado!".
