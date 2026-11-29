# Design

Visual system for the Ad Dawah Ilallah public (brand) surface. Tokens live in `app/globals.css` (Tailwind v4 `@theme inline` + shadcn/ui variables).

## Theme

Light-first with a full dark mode (`next-themes`, class strategy). Light mode is the primary brand presentation: a quiet warm-neutral canvas with deep green as the committed identity color.

## Color

Strategy: **Committed** — one deep green carries the brand; neutrals stay quiet around it.

| Role | Token | Value (light) | Notes |
|---|---|---|---|
| Background | `--background` | near-white warm neutral | page canvas |
| Foreground | `--foreground` | deep slate | body text, ≥4.5:1 |
| Primary | `--primary` | vibrant natural green `hsl(100 45% 40%)` | actions, highlights |
| Tertiary | `--tertiary` | deep forest green `hsl(104 100% 19%)` | headings, footer, formal anchor |
| Muted | `--muted` / `--muted-foreground` | soft neutral | section alternation, secondary text |

Dark mode: near-black green canvas, same green primary. Rule: gray text never sits on green surfaces — use white at reduced opacity or a darker green shade instead.

## Typography

- **Display / headings:** Marcellus (inscriptional roman — calm, dignified, architectural). Single weight (400); hierarchy via size and color, not weight.
- **Body / UI:** Figtree (warm humanist-geometric sans), weights 400–700.
- **Bengali:** Noto Serif Bengali (headings) and Noto Sans Bengali (body) as script fallbacks in the same stacks; both scripts get equal typographic dignity.
- Fluid heading scale via `clamp()`; hero display caps ≈ 4.5rem. Body line-length ≤ 72ch. `text-wrap: balance` on h1–h3.

## Components

shadcn/ui (Radix) primitives: Button, Card, Carousel (embla), Accordion, Dialog, Tabs, Sonner toasts. Buttons: rounded-full on brand surfaces for warmth; subtle press scale (0.98) and 200ms ease-out transitions.

## Motion

Framer Motion (v12). Character: **courteous, not showy.**

- Scroll reveals: 12–20px rise + fade, 0.5–0.7s, ease-out-quint, `viewport={{ once: true }}`; content is visible by default when JS/motion is absent.
- Hovers: 150–250ms color/shadow/translate; image zooms ≤1.05 over 600ms+.
- Hero: slow crossfade carousel with restrained Ken Burns.
- Everything gated behind `useReducedMotion` / `prefers-reduced-motion: reduce` → instant or crossfade.

## Layout

- Content max-width `max-w-7xl`, gutters `px-4 md:px-6`.
- Section rhythm: `py-16 md:py-24` with deliberate variation; alternate `background` / `muted` / deep-green (drenched) bands for pacing.
- Cards only where they are the right affordance (course/news/program listings); editorial sections use open typographic layouts instead.
