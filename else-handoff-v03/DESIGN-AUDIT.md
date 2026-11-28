# else/ui — Precision Studio evidence-led design audit & implementation gate
2026-11-28 | v0.3 | A selected; brand direction approved, exact interface tokens not yet approved

## 1. Evidence categories
- OFFICIAL: Linear’s public design/engineering articles, not access to its private component source.
- SOURCE: code inspected in public Circle repository on master (not a locally checked-out immutable commit; pin SHA in M0).
- MEASURED: browser computed styles and geometry captured locally; none yet in this document.
- PROPOSED: our product adaptation, not a claim about Linear. Every token must record one of these categories and its source/decision.

## 2. Official Linear references
- 2024 https://linear.app/now/how-we-redesigned-the-linear-ui — hierarchy, sidebar/tab/header behavior, stress testing across views, LCH color generation.
- 2026-03 https://linear.app/now/behind-the-latest-design-refresh — quieter navigation, compact tabs, fewer icons and borders, warmer gray, design-token experimentation and export to Figma.
- 2026-08 https://linear.app/now/styling-linear-for-the-future-stylex — StyleX migration, shared variables, lint and repository-wide checks, nested theme providers, LCH-derived theme colors. Apply governance principles, not a mandate to adopt StyleX. No public installable official Linear component package confirmed.

## 3. Public source audit: Circle (third party, MIT)
Repository https://github.com/ln-dev7/circle ; demo https://circle.lndev.me/ . No local install/build or runtime inspection performed in this audit. Source values below must not be represented as Linear measurements. Validate upstream SHA and license including vendored assets/dependencies before copying; preserve notices.

| Source (master) | Observed | Adaptation / caution |
|---|---|---|
| app/globals.css | dark background oklch(0.141 0.005 285.823), foreground oklch(0.985 0 0), sidebar oklch(0.21 0.006 285.885), border oklch(0.274 0.006 286.033), muted foreground oklch(0.705 0.015 286.067), container #101011; @theme inline; named themes | starting point only; contrast and media viewing conditions need testing |
| components/ui/button.tsx | CVA variants; h-6/h-7/h-8/h-9/h-10, size-4 default icon (24/28/32/36/40px heights and 16px icon if default Tailwind spacing applies) | reuse component contract and keyboard states; verify rendered sizes |
| components/ui/sidebar.tsx | 244px expanded, 260px mobile, 3rem collapsed; Cmd/Ctrl+B; provider and variants | reuse collapse, state and keyboard interaction; check 1280/1440 layouts |
| components.json | new-york, zinc, CSS variables, lucide, RSC enabled | do not carry RSC into Vite |
| app/layout.tsx | Geist and Geist Mono Latin subsets; next-themes default dark; NuqsAdapter | Korean fallback and local font policy required; remove Next-only coupling if Vite |
| components/layout/theme-applier.tsx | named themes via data-app-theme, custom CSS vars, next-themes state | avoid unnecessary dynamic theme generator in v1 |
| AI_GUIDE.md | documented layout/header/feature separation; many pages read mock data | reuse patterns, not mock domain logic or all routes |

Source links: https://github.com/ln-dev7/circle/blob/master/app/globals.css ; https://github.com/ln-dev7/circle/blob/master/components/ui/button.tsx ; https://github.com/ln-dev7/circle/blob/master/components/ui/sidebar.tsx ; https://github.com/ln-dev7/circle/blob/master/components.json ; https://github.com/ln-dev7/circle/blob/master/app/layout.tsx ; https://github.com/ln-dev7/circle/blob/master/components/layout/theme-applier.tsx ; https://github.com/ln-dev7/circle/blob/master/AI_GUIDE.md

Other candidates: https://ui.shadcn.com/docs/theming ; https://github.com/zerostaticthemes/square-ui (asset manager layout candidate; not source audited yet); https://github.com/OpenCut-app/opencut-classic (editor UI candidate; not source audited yet). Main OpenCut https://github.com/OpenCut-app/OpenCut is in rewrite; do not assume future editor API/MCP/headless support is usable today. For proprietary Runway, Frame.io, LTX, use public docs and permitted live screens only, not invented or private source code.

## 4. M0.5: local reference capture (required before locking design)
Use normal browser access to public demos or owner-authorized logged-in app. Do not bypass authentication, extract private source bundles, copy brand marks or capture secrets. If inaccessible, mark unavailable and proceed using official screenshots + audited OSS; exact values stay unknown. Do not treat marketing pages as product UI measurements. Save sanitized screenshots locally; fixture references should not contain customer/private content.

Capture same viewport, zoom 100%, device scale, browser/OS, theme, fonts, time, URL and reference version where known. At 1440×900 and 1280×800 capture list, grid, detail, split pane, empty, selected, hover, menu, dialog and collapsed sidebar where available. Inspect actual accessible elements with Playwright/DevTools: getBoundingClientRect; computed background/color/font family/size/weight/line height/letter spacing/padding/gap/border/radius/shadow/transition/focus; distinguish screenshot estimates from computed values. Inspect responsive and keyboard behavior manually. Compare our artifact-centered layouts, not issue-specific business UI. Log source and method per component. For Circle, clone and pin SHA, install from lockfile, render and compare code to computed result. Do not claim tests passed if not run.

Evidence record fields: reference, URL, commit/version, capture timestamp, viewport, deviceScale, theme, selector/role, state, property, value, method (OFFICIAL/SOURCE/MEASURED/PROPOSED), screenshot path, confidence/limitations, decision. Use JSON or CSV plus Markdown summary. No private credentials in reports.

## 5. Build reusable design foundation before features
Proposed structure under src (adjust to repo):
- design/tokens.css, typography.css, motion.css: central semantic roles and theme mappings; no duplicate palettes.
- components/ui/: shadcn and selected Circle primitives; one provider stack and icon family; explicit variants.
- components/layout/: AppShell, Sidebar, PageHeader, ViewToolbar, SplitPane, Inspector, WorkspaceTabs.
- components/patterns/: MediaCard, AssetGrid, FilterBar, ShotCard, CandidateStrip, JobRow, EmptyState, ErrorState, VersionPicker.
- features/: assemble components only; use approved variants and semantic classes. Third-party editor remains adapter/scoped surface; do not force it through our styles until feasible.
- design/gallery or Storybook: every adopted primitive/variant/state + layout fixture; no hosted dependency required.
- tests/visual/: screenshot regression, keyboard/axe checks, lint/token policy.

Token names (proposal, values pending): canvas, surface, surface-raised, surface-hover, surface-selected, sidebar, border-subtle, border-strong, text-primary, text-secondary, text-muted, accent, accent-foreground, focus, success, warning, danger. Define text roles (meta, body, section, page, mono/timecode), control-size variants, spacing/radii/motion in a single source. Ensure contrast per role pair; subtle visual separators cannot replace meaningful control/focus boundaries. Use CSS vars mapped to shadcn slots. Do not make a new UI framework.

## 6. Enforce in code
1. ESLint/Stylelint or targeted AST check: no ad hoc hex/rgb/oklch color, arbitrary Tailwind visual values or raw inline visual styling in feature code. Permit documented dynamic media geometry/data visualization and primitive internals. Check design token references exist. Do not ban ordinary layout utilities blindly.
2. No feature-specific reimplementation of button, dialog, input, toolbar, shell, status chip, panel. Use role/variant APIs; prefer updating primitive with reviewed variant.
3. Local gallery covers default, hover, active, focus-visible, disabled, loading, error, selected, long labels, Korean and English, keyboard and reduced motion. Check WCAG AA target (normal text 4.5:1, large text 3:1, meaningful non-text controls 3:1 where applicable).
4. Playwright screenshot baselines on approved actual screens at 1440×900 / 1280×800; deterministic fixtures, fonts loaded, same runtime/OS, animations disabled for snapshots, mask only genuinely volatile fields. Review diffs and do not auto-update baseline. Test sidebar collapse, dialogs, keyboard focus, no unintended overflow, media aspect ratio and text truncation.
5. Design changes: update token/variant first, inspect gallery/screens, test, review intentional diff, record decision. Keep third-party licensing and source provenance.

Docs: https://playwright.dev/docs/test-snapshots ; https://storybook.js.org/docs/writing-tests/ ; https://ui.shadcn.com/docs/components/radix/sidebar

## 7. Exit gates
M0/M0.5: source commit/license matrix + local build test + screenshot/computed-style audit with missing evidence clearly noted. Compare extraction of Circle primitives into Vite versus adapting Next shell; choose minimum-effort option after actual test, no backend or paid API work.
M1a: working tokens + gallery + core layouts, tested variants; owner approves rendered visual baseline. M1b: realistic fixture screens Today/Radar/Project/Library (same design system), responsive/keyboard/visual tests; owner approves. M2 only after approvals. No claim that app has been implemented by this planning doc.

## 8. v0.3 brand evidence and optional commercial kit
- Add evidence category OWNER-APPROVED: brand name, two wordmark concepts, and BRAND.md palette direction. These are user-selected design decisions, not Linear/Circle observations. Tagline and internal system name are handoff recommendations; editable by owner. Exact logo font and path remain PROPOSED.
- The public Circle audit above is retained from v0.2; no new browser measurements or source installation occurred for this packaging update.
- Optional paid template: https://shadcndashboard.com/templates/circle-baseui . Inspect supplied licensed code only if available, otherwise mark NOT AVAILABLE and continue with MIT Circle. Record license/version/commit or archive hash; compare CSS tokens, primitive family, layout components, gallery/file manager/AI panel patterns and actual rendered states. Do not infer code from sales descriptions or assume related templates share tokens.
- Add provenance columns for all copied files and local modifications; preserve legal notices. Verify commercial terms before reuse or publication.
- M1a includes both wordmark variants in the gallery, light/dark contrast, small-size optical check, and comparison of Geist/Inter or other licensed local candidates. The SVG references use live text; they are illustrative, not final path assets. Approve final wordmark before replacing reference drafts.
