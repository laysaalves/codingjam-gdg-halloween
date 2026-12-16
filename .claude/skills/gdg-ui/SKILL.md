---
name: gdg-ui
description: Guia visual do Moqueca Quest (identidade GDG Aracaju / Google). Use ao criar ou alterar qualquer página, componente, cor, layout ou animação.
---

# Design GDG Aracaju

## Paleta

| Uso | Hex |
|---|---|
| Google Blue (primária, links, ativo) | `#4285F4` |
| Google Red (erro, lendário) | `#EA4335` |
| Google Yellow (destaque, épico, badges) | `#FBBC04` |
| Google Green (sucesso, coletado) | `#34A853` |
| Fundo | `#0F1117` |
| Card | `#1E2230` |
| Card elevado / input | `#252A3A` |
| Texto secundário | `#9AA0B2` |

Os tokens estão em `@theme` no `src/index.css` (`--color-gdg-blue` etc.). O código atual usa hex inline (`text-[#9AA0B2]`, `style={{…}}`). Siga o padrão do arquivo que estiver editando e não crie novos arquivos CSS.

## Identidade

- As **4 cores Google** juntas são a assinatura: pontos, barras ou colunas na ordem azul, vermelho, amarelo, verde.
- A arte oficial do GDG Aracaju tem colunas coloridas na orla, coqueiros e o **caranguejo mascote** com celular. A Opção B de design (ver `README.md`) usa essa arte como hero e uma faixa de 4 colunas no topo das telas. Pergunte ao dev qual opção vale antes de mudar o visual global.
- O tema é DevFest + moqueca/Nordeste. Nada de Halloween, apesar do nome antigo do repositório.
- CTA principal: gradiente `linear-gradient(135deg, #4285F4, #34A853)`, `rounded-xl`, texto branco semibold.

## Layout

- Mobile-first, `max-w-md mx-auto px-4`. Valide em 390×844.
- Páginas logadas: header no topo, `pb-20` e `<NavBar />` fixa embaixo.
- Cards `rounded-2xl`, borda sutil `#ffffff10`–`#ffffff15`; borda colorida só para estado (coletado, raridade).
- Item bloqueado: `opacity: 0.5` + `grayscale(1)`.
- Emojis são os ícones dos ingredientes e badges; `lucide-react` para ícones de UI.

## Texto

pt-BR, tom informal e regional ("Tá quase uma moqueca", "Bora!"). Frases curtas.

## Entrega

Mudança visual sempre passa por `verify-app`: tire screenshots e mostre ao dev **antes** de commitar.
