# SignToScale — Design System

## Direction
**Minimal Dark Editorial.** Precision, generous negative space, crisp Geist Sans typography, open hairline-ruled sections, and a single restrained green signal (`#52DB91`) tracing the path from enquiry to client. Inspired by the calm reading rhythm of OneSense Media and early audience clarity of Goh Consulting — zero scarcity, zero hype, zero AI decorative habits.

## Color Tokens
| Role | Token | Hex | Contrast note |
| --- | --- | --- | --- |
| Primary background | `--canvas` | `#090C0B` | Base surface across the page |
| Secondary surface | `--surface` | `#111714` | Used sparingly (interactive example, inputs) |
| Primary text | `--text` | `#FAFCFA` | ~19.1:1 on `#090C0B` |
| Secondary text | `--text-secondary` | `#B9C5BE` | ~11.2:1 on `#090C0B` |
| Primary green | `--green` | `#52DB91` | ~11.5:1 on `#090C0B` |
| Green hover | `--green-hover` | `#6FE6A6` | Hover state for primary actions |
| Text on green | `--on-green` | `#07120C` | ~11.2:1 on `#52DB91` |
| Decorative rule | `--rule` | `#29362F` | 1px structural dividers |
| Input border | `--input-border` | `#677A70` | ≥3:1 non-text UI contrast on `#111714` |
| Error | `--error` | `#FFA597` | Errors only, always paired with SVG icon and text |

## Typography
- **Single family:** `Geist Variable` (self-hosted via `@fontsource-variable/geist`, `assetsInlineLimit: 0`), system sans fallback.
- **Display H1:** `clamp(2.25rem, 1.4rem + 3.5vw, 4.5rem)`, weight `700`, line-height `1.05`, letter-spacing `-0.035em`, `text-wrap: balance`.
- **H2:** `clamp(1.75rem, 1.35rem + 1.6vw, 2.625rem)`, weight `680`, line-height `1.12`, letter-spacing `-0.028em`.
- **Body:** `1.0625rem` (`17px`), weight `420–480`, line-height `1.62`, measure `52–65ch`.
- **Step numerals:** `tabular-nums`, Geist Sans `500–600`.

## Layout & Spacing
- Max content width: `67.5rem` (`1080px`). Hero text: `48rem`. Example: `55rem`. Form: `34rem`.
- Vertical rhythm: `clamp(3.25rem, 6vw, 6rem)` section gaps.
- Radii: `8px` buttons/inputs, `10px` single framed example panel. No pill inflation or nested rounded boxes.
- Single dominant filled green CTA per viewport; header link uses quiet outlined border.

## Strict Refusals
- No colored `box-shadow` or `text-shadow` glows.
- No decorative grid-line or radial-spotlight backgrounds.
- No glassmorphism (`backdrop-filter: blur`), gradient text, or floating blobs.
- No eyebrow chips or uppercase kickers stacked above headings.
- No nested cards or repetitive 3-column icon card grids.
- No side-border stripes on rounded boxes.
- All UI icons are crisp `1.5px`-stroke authored inline SVGs (`aria-hidden="true"`).

## Motion
- `150–200ms` exponential ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) for hover, focus and interactive path switching only. Honors `prefers-reduced-motion: reduce`.
