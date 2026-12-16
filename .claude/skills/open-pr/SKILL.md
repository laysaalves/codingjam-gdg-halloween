---
name: open-pr
description: Fluxo de branch, commit e pull request do Moqueca Quest. Use quando o dev pedir para commitar, subir, abrir PR ou preparar a entrega de uma mudança.
---

# Do código ao pull request

## Branch

- Base: `master` (branch principal; não faça commit direto nela).
- Nome: `feat/<assunto>`, `fix/<assunto>`, `docs/<assunto>`, `chore/<assunto>`, em kebab-case.
  ```bash
  git checkout master && git pull origin master
  git checkout -b feat/scanner-camera
  ```

## Antes de commitar

1. `pnpm build && pnpm lint` passando.
2. Mudança visual: screenshots via `verify-app`, mostradas ao dev **e aprovadas** antes do commit.
3. `git status`: adicione arquivos pelo nome. Nunca commite `dist/`, `.env*`, `node_modules/`, `package-lock.json`.
4. Se mudou station, badge ou fluxo, atualize o `README.md` e, se for o caso, o `CLAUDE.md` ou a skill correspondente.

## Commit

Conventional Commits, em pt-BR no corpo:

```
feat: adiciona scanner de QR pela câmera

Permite coletar sem sair do app. Usa html5-qrcode na rota /app/scan.
```

Tipos: `feat`, `fix`, `docs`, `chore`, `refactor`, `style`. Um assunto por commit.

## Pull request

- Só abra a PR quando o dev pedir.
- Siga `.github/pull_request_template.md`.
- Título curto (até ~70 caracteres), no mesmo estilo do commit.
- Inclua screenshots em mudanças visuais e o passo a passo de teste (rotas e tokens usados).
- Mencione impactos: tokens alterados (QR reimpressos?) e ids/keys alterados (progresso salvo).

## Depois

Responda aos comentários de review com commits novos (sem force-push em branch compartilhada). O merge é feito por quem revisa.
