# Design brief — else. v0.3

## Brand and direction
Visible name: `else.`; tagline: Imagine otherwise.; internal system: `else/ui`. BRAND.md is normative for brand name and approved palette direction. The original monochrome and periwinkle-dot variants are both approved as concepts. Exact typography, optical spacing, paths and light-theme adaptation require rendered approval. See references/brand/ for draft visual references.

## Direction: A / Precision Studio
User prefers A. One coherent, calm, dense and media-first workspace. Linear is a reference, not a public component package or a pixel-perfect clone target. No separate editorial or cinema theme. Radar and production use different layouts with the same tokens. Exact values require approval after evidence-based review.

## Implementation baseline
- Adopt shadcn/ui primitives and selected MIT Circle components/layout patterns after local build/license audit. If owner supplies a legally acquired Circle Base UI commercial kit, compare it first with MIT Circle; choose one primary primitive stack, do not mix Base UI and Radix indiscriminately. Keep Vite provisionally; choose Next only if measured adaptation cost justifies it. Do not fork Circle indiscriminately or import its mock business data.
- See DESIGN-AUDIT.md for observed Circle values, official Linear design/engineering evidence, measurement instructions and acceptance gates. Previous v0.1 hex palette and dimensions are not official Linear values and are superseded as unapproved hypotheses.
- Separate `tokens.css` (semantic values), `ui/` (primitives/variants), `layouts/` (shells), `patterns/` (shared product-specific composites), `features/` (content and workflow). Feature code must consume semantic tokens and approved variants; no arbitrary hex, font sizing, radius, shadow or transition overrides. Document exceptions for genuine media/data geometry.
- First build a local component gallery or Storybook and screenshot baseline. Use shared typography roles, status semantics, focus, hover/press, disabled, loading, empty, error and overflow behavior. Require keyboard and contrast checks; Korean and English strings must be tested.

## System foundations
Use shadcn/ui + Tailwind CSS + one audited accessible primitive family (Base UI or Radix), Lucide icons. Customize visual tokens; do not ship default shadcn aesthetic. Semantic CSS variables for background/surface/raised/border/text/muted/accent/focus/success/warning/error. Light/dark support through token mapping; MVP design dark first. Inter or Geist Latin, Pretendard or Noto Sans KR Korean (verify license, use fallback). Provisional sizes for exploration only: 12 metadata, 13–14 body, 16 section, 22–26 page, 32 rare editorial heading; finalize after reference capture and rendering. Line height 1.45–1.6. 4px spacing scale, 6–8px control radius, 10–12px media cards. Borders subtle, no pervasive shadows/glow/glass/gradients. Semantic color plus text/icon; WCAG AA contrast target (test actual colors), visible focus, reduced motion, keyboard operation. Never use color alone to indicate status.

## Desktop layout
Provisional layout: start from Circle measured-in-source sidebar 244px / collapsed 48px; compare actual rendering with Linear reference. Header and inspector sizes are proposals, not measurements (56px and 300–340px respectively). At 1440, content flex, inspector only when needed. At 1280 collapse inspector into drawer; no horizontal page overflow. Editor preview maintains media aspect ratio; timeline can scroll independently. Resizable panels after basic layout. Korean UI labels by default; content language independent.

## Screen specifications
Today: single primary Create action, recent projects, resume last task, genuine jobs and cost summary. No fake KPI cards.
Radar: top search/filter; separate Inspiration and Evidence tabs; visual grid with source, date, format, why interesting, save. Detail panel shows trend evidence, creative alternatives and demand unknown state. Idea creation from blank always available. No infinite addictive feed requirement.
Project: title + status + export; stage tabs Brief / Script / Storyboard / Production / Edit / Review. Center artifact; right contextual assistant/actions, not chat-first. Script diff/version selector. Storyboard shot cards with duration, status, preview, drag/reorder and accessible buttons. Production candidates show provider, cost, prompt, select/approve. Manual handoff states explicit.
Edit: transcript and cut list beside player, timeline/EDL summary, before/after, undo via versions. Reuse external editor; no fake timeline control. Review: large media preview, A/B candidate switch, timecoded note, approval + export.
Library: grid/list, tags, search, filters, thumbnail, right metadata inspector, duplicate/relink/error states. Jobs: actual state/logs/retry/cancel. Settings: workspace path, provider auth status, integration health, privacy and spend policy.

## Components
BrandLogo, AppShell, SidebarItem, PageHeader, CommandSearch (later), MediaCard, SourceCard, EvidenceRow, IdeaCard, ProjectRow, ShotCard, CandidateStrip, MediaPlayer, TranscriptPanel, Inspector, VersionPicker, JobRow, ApprovalDialog, EmptyState, ErrorState, Skeleton. Use real semantic buttons and labels; tooltips on icon-only buttons. Avoid excessive badges, nested cards and large dashboard headings. All actions have loading, success/failure, disabled states. Destructive operations confirmation.

## Design acceptance
Screenshots at 1440×900 and 1280×800. Compare consistent spacing, typography, hierarchy, content density. At least one empty/loading/error state per main screen; fixture data clearly demo. User approves rendered token/component baseline before committing visual identity. Review media first, not charts. Reference links listed in PRD; no copying brand assets. No production claim from mockups.

## Brand integration acceptance
- Centralize brand primitives in tokens.css (or an imported brand.css); no duplicate hex literals in pages. Use BrandLogo variant="primary" / "signature" and size variants, not per-page text recreations.
- Use monochrome as default; signature variant for selected brand moments. Brand accent #A8B4FF is approved as a brand color, not automatically a light-theme text, focus or status color. Test all foreground/background pairs and derive semantic role mappings.
- Show both logo variants on dark and light surfaces, compact sidebar, collapsed navigation, title/header and app-start states in gallery; test actual font rendering at UI sizes. No final wordmark font or outlined artwork is claimed by the supplied drafts.
- Keep global templates and editor surfaces consistent; media imagery may be expressive, shell remains quiet. Preserve actual source evidence and user approval gates.
