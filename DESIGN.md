# SignToScale — Design System

## Creative Direction
**Editorial Growth Partner.** Confident, restrained, high-contrast, human-designed. Synthesizes the expressive typography, generous spacing, portfolio clarity, and deliberate scroll rhythm inspired by ViewConverts — informed by the direct coaching positioning of HighProfitCoaching and the calm single-decision funnel discipline of OneSense Media. Zero hype, zero generic AI agency clutter, zero copied assets or layouts.

## Color Tokens (`src/styles/tokens.css`)
| Role | Token | Value | Usage & Contrast |
| --- | --- | --- | --- |
| Primary background | `--bg` (`--canvas`) | `#080A09` | Main dark canvas |
| Secondary background | `--bg-secondary` (`--surface`) | `#111512` | Subtle surface contrast, inputs, alternating bands |
| Elevated surface | `--bg-elevated` (`--surface-2`) | `#171C18` | Rare interactive separation |
| Primary text | `--text` | `#F5F7F5` | ~18.6:1 on `#080A09` |
| Secondary text | `--text-secondary` | `#ADB5AF` | ~9.4:1 on `#080A09` |
| Tertiary text | `--text-tertiary` | `#7E8780` | ~5.3:1 on `#080A09` (WCAG AA) |
| Brand green | `--green` | `#96FF1A` | Meaningful emphasis & primary actions **only** |
| Green hover | `--green-hover` | `#A8FF42` | Primary action hover |
| Text on green | `--on-green` | `#081203` | ~14.7:1 on `#96FF1A` |
| Light background | `--bg-light` | `#F5F6F2` | Contrast editorial bands |
| Text on light | `--text-on-light` | `#101411` | ~16.8:1 on `#F5F6F2` |
| Secondary on light | `--text-on-light-secondary` | `#4B544D` | ~7.1:1 on `#F5F6F2` |
| Dark border / rule | `--rule` / `--rule-strong` | `#212823` / `#323C35` | 1px hairlines |
| Light border / rule | `--rule-light` | `#D9DDD3` | 1px hairlines on `#F5F6F2` |
| Error | `--error` | `#FFA597` | Errors only, paired with SVG icon + text |

## Typography (`src/styles/system.css`)
Self-hosted WOFF2 fonts in `public/fonts/` (zero external CDN requests, immutable cache headers, zero npm dependency bloat):
- **Primary font:** `Inter Variable` (serves weights `100–900`, tight display tracking `-0.038em` to `-0.02em`, crisp neutral authority).
- **Accent font:** `Instrument Serif Italic` (`400 italic`, applied via `.font-accent-italic` / `.editorial-italic` for selective expressive words inside bold Inter headings).
- **Responsive `clamp()` scale:**
  - `--text-display`: `clamp(2.5rem, 1.5rem + 4vw, 4.75rem)` (`leading 1.03`, `tracking -0.038em`)
  - `--text-h1`: `clamp(2.15rem, 1.4rem + 3vw, 3.75rem)` (`leading 1.1`, `tracking -0.038em`)
  - `--text-h2`: `clamp(1.65rem, 1.25rem + 1.7vw, 2.75rem)` (`leading 1.1`, `tracking -0.03em`)
  - `--text-h3`: `clamp(1.2rem, 1.05rem + 0.65vw, 1.625rem)` (`leading 1.28`, `tracking -0.02em`)
  - `--text-lead`: `clamp(1.05rem, 0.98rem + 0.35vw, 1.25rem)` (`measure 52ch`)
  - `--text-body`: `clamp(0.95rem, 0.92rem + 0.14vw, 1.0625rem)` (`leading 1.62`, `measure 66ch`)
  - `--text-small`: `clamp(0.84rem, 0.82rem + 0.08vw, 0.9rem)`
  - `--text-caption`: `0.75rem`

## Layout & Spacing
- Desktop max content width: **`1200px`** (`--container-max: 75rem`), wide `1024px` (`64rem`), reading `736px` (`46rem`).
- Gutters: `clamp(1.125rem, 4vw, 2.5rem)`.
- Section vertical rhythm: `--section-space-sm` (`2.5–4rem`), `--section-space` (`3.75–6.5rem`), `--section-space-lg` (`4.75–8.5rem`).
- Restrained radii: `6px` buttons/inputs, `10px` media/panels, `14px` major showcases.

## Shared Primitives
- Containers: `.sts-container`, `.sts-container--wide`, `.sts-container--reading`
- Vertical sections: `.sts-section`, `.sts-section--sm`, `.sts-section--lg`
- Surfaces: `.surface-dark`, `.surface-secondary`, `.surface-light`
- Dividers: `.sts-divider`
- Actions: `.sts-btn`, `.sts-btn--primary`, `.sts-btn--secondary`, `.sts-btn--ghost`, `.sts-link`
- Typography: `.type-display`, `.type-h1`, `.type-h2`, `.type-h3`, `.type-lead`, `.type-body`, `.type-small`, `.type-caption`, `.font-accent-italic`, `.text-accent`, `.tabular-nums`

## Strict Refusals
- No excessive gradients, glowing backgrounds, or colored neon halos.
- No glassmorphism as surface decoration.
- No generic bento grids, unnecessary cards, nested rounded containers, or floating decorations.
- No emojis as UI icons — consistent `1.5px`-stroke inline SVGs only.
- No gradient text, side-border card stripes, or fake metrics/testimonials.

## Motion
- Purposeful editorial curve: `cubic-bezier(0.16, 1, 0.3, 1)` (`140ms` feedback, `240ms` state, `420ms` layout, `640ms` focal).
- Content stays visible by default (never hidden at `opacity: 0` awaiting JS).
- Full `prefers-reduced-motion: reduce` support across all CSS & JS animations.
