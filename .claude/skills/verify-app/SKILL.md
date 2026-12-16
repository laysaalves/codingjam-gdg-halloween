---
name: verify-app
description: Rodar o Moqueca Quest localmente, navegar pelas telas e tirar screenshots mobile com Playwright (incluindo um jogador semeado no localStorage). Use para validar qualquer mudança antes de commitar ou para atualizar screenshots do README.
---

# Rodar e verificar o app

```bash
pnpm install
pnpm build && pnpm lint
pnpm dev --port 5173      # em background
```

O estado vem do `localStorage`, então semeie um jogador para ver as telas logadas.

Script de screenshots (salve num diretório temporário, fora do repo):

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const base = 'http://localhost:5173';
  const out = process.argv[2] || '.';

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${out}/home.png` });

  await page.evaluate(() => localStorage.setItem('gdg_player', JSON.stringify({
    nickname: 'devzinho_se',
    collections: ['checkin', 'sponsor1', 'workshop', 'lightning'],
    badges: ['presenca', 'marisqueiro', 'curioso', 'mise-en-place', 'ouvinte'],
    joinedAt: Date.now(),
  })));

  for (const [route, name] of [['/app', 'app'], ['/app/badges', 'badges'], ['/app/ranking', 'ranking'], ['/app/profile', 'profile']]) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${out}/${name}.png` });
  }

  await page.goto(base + '/c/DEVFEST-DENDE-2024', { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${out}/redeem.png` });

  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/admin.png`, fullPage: true });

  await browser.close();
})();
```

Rode com `node script.js <pasta-de-saída>`. Se o `playwright` não estiver instalado, use `pnpm dlx playwright install chromium` ou abra as rotas manualmente no navegador do celular (DevTools → modo responsivo).

## O que checar

- Nenhum erro no console.
- `/c/<token>` coleta e mostra os badges novos; um segundo acesso mostra "Já coletado!"; um token inválido mostra "QR Code inválido".
- Sem rolagem horizontal em 390px.
- **Olhe** os screenshots: tela em branco é falha.

## Screenshots do README

Ficam em `.github/screenshots/`. Só substitua quando o dev aprovar o visual.
