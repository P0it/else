# else. — Brand Guidelines v0.1
Handoff v0.3 · 2026-11-28

## 1. Brand identity
- Brand name: **else.** (always lowercase and trailing period in visible product branding; use `else` for filesystem/package identifiers).
- Pronunciation: 엘스 / Else.
- Tagline: Imagine otherwise.
- Category: Personal Creative OS.
- Personality: Minimal, Curious, Bold, Refined.
- Visual direction: A / Precision Studio. Internal design system: `else/ui`.
- AI Profit Engine is the internal business philosophy; not the visible app name.
- Philosophy: Reuse First. Build Last. Create Differently.

## 2. Logo direction (owner selected concepts 01 and 02)
Primary: monochrome `else.`; on Obsidian use Porcelain, on light surfaces use Obsidian or an approved dark foreground. Signature: same wordmark with the period in Periwinkle on dark surfaces. Both must use identical letter geometry and spacing; only color changes. Primary is the default; signature is the selective brand expression. The period is a signature brand element, not optional punctuation.

Do not capitalize, remove or separate the period, add gradients/glow/shadows, or invent extra brand symbols. Do not treat a generic icon as an approved logomark. A compact icon/fav icon may be proposed separately, with approval; do not assume a dot-only icon is approved. No claims of a cleared trademark/domain.

Draft reference SVGs in `references/brand/` use live text and a fallback font stack to communicate the concept only. They are NOT final outlined wordmarks. The earlier chat preview used approximate font weight 650 and tight tracking; not a verified font/geometry specification. Compare actual licensed Geist/Inter (or appropriate alternative), weight, kerning, period size/position, and small-size readability. Obtain rendered approval before shipping outlined SVGs. Maintain source SVG and generated assets; do not bundle font files in this handoff.

## 3. Brand colors (approved direction)
| Token | Hex | Role |
|---|---|---|
| brand-obsidian | #121214 | Dark brand canvas / dark wordmark |
| brand-porcelain | #F1F1EF | Light brand wordmark / light brand surface |
| brand-periwinkle | #A8B4FF | Signature period and selective accent |
| brand-graphite | #292C33 | Supporting neutral |

Brand values are owner-selected proposals accepted in conversation, not measurements from Linear or Circle. Full product background/surface/text/border/focus/status tokens require the audit described in DESIGN-AUDIT.md. Avoid using Periwinkle as ordinary text on light surfaces without verified contrast; use monochrome or an approved accessible semantic alternative. Keep brand accent distinct from success/warning/error colors. Do not use color alone to indicate state.

## 4. UI and implementation
- Use restrained color, no generic SaaS gradients; content first, interface second. One shared system across Radar, Projects, Director and Library.
- Centralize brand tokens and semantic mappings. One reusable BrandLogo component with `variant: primary | signature` and size variants (`sm`, `md`, `lg` proposed). Keep accessible name `else.`; decorative artwork hidden from AT where redundant. No raw per-page wordmark duplication.
- Keep typography modern sans-serif; compare Geist and Inter, with licensed Korean fallback such as Pretendard/Noto Sans KR. Validate local fonts and fallback in English/Korean. Font choice not final.
- Gallery must show primary/signature, dark/light, compact/sidebar/loading contexts, contrast and keyboard focus around linked logo. Only dark signature color is fixed direction; light signature mapping requires testing/approval.
- Store final approved wordmark as SVG; track source/approval and changes in DECISIONS.md. Make token and logo changes through the shared system only.
- Brand typography and spacing, SVG paths, standalone icon, favicon and light mapping are pending rendered review; do not claim complete final identity yet.
