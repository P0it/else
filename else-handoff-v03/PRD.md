# else. — Product Requirements Document
Version 0.3 · 2026-11-28 · Brand & design handoff for Claude Code

## 1. Product vision
**Product name: `else.`** (lowercase, trailing period required); category: Personal Creative OS; tagline: Imagine otherwise. AI Profit Engine remains the internal business philosophy, not the visible app name. Precision Studio is the approved visual direction; `else/ui` is the internal design system. BRAND.md governs the brand; exact logo geometry and interface tokens remain subject to rendered review.

개인용 로컬 AI 창작 및 사업 운영 환경. 시장의 관심과 지불 수요를 이해하고 독창적 콘텐츠를 기획, 제작, 배포, 평가한다. 기술 리뷰 채널이나 개인화 배우 서비스에 국한하지 않는다. AI는 창작 수단이며 결과물의 재미와 품질이 목표다.

## 2. Principles / constraints
- Local-first, single user, desktop web, localhost only. 한국어 작업 UI와 영어권 콘텐츠 제작을 기본 가설로 삼되 언어 변경 가능.
- Reuse first: 기존 CLI, MCP, SDK, 오픈소스, 구독 서비스 사용. 자체 편집기/모델/에이전트 프레임워크를 만들지 않는다.
- Subscription-first: 개발용 Claude Code와 런타임 LLM을 구분. 공식 Claude CLI/Agent SDK에서 허용된 인증만 사용하고 구독 한도 소진 시 작업 중단. API 과금으로 자동 전환 금지. 외부 영상 구독에 API가 포함된다고 가정하지 않는다. 수동 import/export는 정상 경로다.
- Creative-first: 트렌드는 영감과 수요 증거이지 제작 지시가 아니다. 독창성·개인 취향·실험을 독립적으로 보존한다.
- Privacy: 원본과 얼굴/음성 자산 로컬 저장, 외부 전송 전 대상·파일·목적 확인. 얼굴 공개는 선택, 국내 노출 방지 보장 불가.
- No auth/billing/multi-tenancy/cloud SaaS in MVP. No automatic publication without approval.

## 3. User and success
Primary user: 본인, 영상 제작 초보~중급, 글로벌 콘텐츠 창작 및 직접 수익화 실험. Job: 무엇을 만들지 발견하고 실제 공개할 만한 콘텐츠를 적은 반복 작업으로 완성한다.
MVP success: 아이디어 10개 저장, 그 중 3개를 제작 계획으로 전환, 직접 촬영 기반 1편과 생성형 중심 1편을 완성/내보내기, 각 영상 시간/비용/수정 횟수 기록. 실제 발행 여부는 사용자 선택. 품질 기준은 본인 승인 및 재생 오류 없음. 목표는 검증 가설이지 보장 수치가 아니다.

## 4. Scope and priorities
P0: Creative Radar, Projects/Director, Raw footage import + rough cut, Generation handoff/import, Asset Library, Review/export, Jobs/settings, cost/time logging.
P1: Hook variants, richer editing adapter, URL-to-promo, scheduling/publishing, actual platform analytics, MoneyRadar payment evidence, multilingual localization.
P2: Digital Actor (optional reusable character), music video, documentary mode, advanced model routing, revenue intelligence, business validation. Long-term: product engine, simulation/game ventures. P0 must not include dead placeholder navigation for future modules.
Modes: Idea → film; Raw footage → edited video; URL → promotion; Music → music video; research → documentary; optional actor → any compatible project. P0 supports first two, remaining modes gated.

## 5. Information architecture
Sidebar: Today / Creative Radar / Projects / Library / Jobs / Settings. Project workspace tabs: Brief / Script / Storyboard / Production / Edit / Review. Later Publish / Analytics. Global search, command palette optional after core workflow. No mandatory wizard; user can enter via idea or raw upload.

## 6. Functional requirements & acceptance
### FR-01 Creative Radar (P0)
Manual source URLs/notes and local reference import; optional permitted RSS/GitHub/HN/YouTube metadata adapters. Separate signal, audience desire hypothesis, creative reference, originality and commercial evidence. Each source includes URL, timestamp, metric units and provenance; unknown is unknown. No scraping bypass. User can save, reject, pin, tag, edit ideas; filters by topic, medium, saved status. Offer trend-inspired, original and experimental lanes. Never rank solely on popularity. Acceptance: save source and idea, persist on restart, promote into project retaining links; manual ideas work without network. AI structured outputs require review.
### FR-02 Director (P0)
Brief (audience, format, length, language, mood, budget, creative boundaries), script versions, A/B/C hook text candidates, shot list, shooting checklist. Each shot has purpose, duration, framing, motion, lighting, audio, source type, references, prompt, approval status. User can edit/reorder/regenerate selected shot without overwriting other shots. Acceptance: export editable Markdown/JSON brief + prompts; approved script retained after revision; missing source facts flagged.
### FR-03 Assets (P0)
Import local image/video/audio via picker/drop; hash dedupe, ffprobe metadata, thumbnail/proxy, tags, search, source/license note, parent/variant links. Original immutable; project links reference assets, not copy originals unnecessarily. Missing file state and relink. Acceptance: import duplicate, verify one stored asset; remove link without deleting source; restart and preview supported media.
### FR-04 Production (P0)
Manual handoff first: copy provider-specific prompt and reference manifest; user generates in existing provider and imports output into target shot. Optional official adapters only after access/cost checks. Status planned/ready/waiting/imported/approved/failed. Acceptance: attach multiple candidates, select one, retain prompt and cost; no paid operation without confirmation. Raw A-roll/B-roll/screen capture also supported.
### FR-05 Edit (P0)
Use existing editor/CLI where validated; fallback FFmpeg deterministic trim/concat, audio leveling, subtitles via local ASR if installed. Non-destructive edit decision list with source in/out, track and ordering. Transcript preview and proposed cut list; apply/revert. Export to MP4 and JSON/OTIO/FCPXML only if adapter verified. No full NLE clone. Acceptance: trim a local clip, render playable MP4, original checksum unchanged; failed render retries without overwriting approved output.
### FR-06 Review/export (P0)
Video playback, candidate comparison, notes, approval, export preset 16:9 or 9:16 with resolution and output folder; validate aspect, duration, audio and file existence. Human review for visual quality, face consistency, rights, factual meaning and disclosures. Acceptance: approved export links to source version; changes require reapproval; export manifest records cost, model, prompts and files.
### FR-07 Job center (P0)
Persistent job state queued/running/waiting_user/succeeded/failed/canceled/interrupted; logs, progress where measurable, cancel, retry; recover interrupted jobs after restart. No fake progress or successes. Acceptance: simulated failure visible, retry creates run, cancellation terminates own child process and preserves originals.
### FR-08 Growth (P1)
Variant lineage (same body/different hook vs distinct creative), export caption/title/hashtags, platform-specific safe area previews, manual publication URL + metrics import, optional Postiz adapter after approval and API access. Compare retention, views, click, conversion and costs, with timestamps/denominators. Organic posts are not randomized tests; label confounders. Acceptance: metrics linked to exact version and platform, no automatic publishing.
### FR-09 Digital Actor (P2)
Optional consented identity reference vault, manual reference-to-video first, LoRA/ComfyUI later. No default face requirement. Explicit cloud transfer approval and deletion. Human identity/continuity review; never claim guaranteed face consistency or anonymity.

## 7. Recommended technical architecture (provisional)
React + TypeScript + Vite local SPA (provisional; compare the cost of adapting Circle’s Next.js shell versus extracting its framework-independent components); Node/TypeScript local API (Fastify or equivalent), SQLite (migration-managed), local filesystem, FFmpeg/ffprobe child processes. Simpler than Next SSR for single-user; change if existing repo favors Next. One process launcher, bind 127.0.0.1, same-origin or strict allowlist, request origin validation, no arbitrary shell input. Use typed schemas (Zod), structured commands, bounded timeouts, concurrency 1 for heavy jobs initially. No Redis or vector DB initially. Store settings separately from secrets; OS keychain or env, redact logs. Restrict file access to approved roots, validate realpath/symlinks and media types; avoid SSRF in URL ingestion (block private addresses unless explicitly approved); treat web content as untrusted, not instructions. Require confirmation for external uploads, paid runs, deletion and posting. Use local disk quotas/backup manifest.

Data: Project(id,title,mode,stage,brief,createdAt); Source(id,url,observedAt,metrics,provenance); Idea(id,title,angle,sourceIds,status); ScriptVersion(id,projectId,parentId,text); Shot(id,projectId,order,spec,status); Asset(id,path,hash,mime,metadata,rights,parentId); ShotAsset(shotId,assetId,role); EditVersion(id,projectId,parentId,edl); Job(id,type,status,inputs,outputs,error,cost); Export(id,editVersionId,assetId,approval); MetricSnapshot (P1). Store timestamps and currency explicitly. Migration and backup test required.

Adapters: capability manifest, healthcheck, execute/cancel, typed result, cost estimate optional, manual mode. Never claim adapter implemented before end-to-end test. AI executor optional official Claude subscription CLI/SDK, check auth before run, no embedded tokens. Manual artifact import fallback. External generator handoff via files first. OpenMontage skills and workflows candidate; MakeMyClip/OpenCut candidates for editing, validate canonical upstream/license/installation/export independently before adopting. Postiz deferred. Prefer adapter to fork unless actual reuse benefit justifies fork.

## 8. Milestones (exit gates, no calendar promise)
M0: inspect repo, verify CLI auth and FFmpeg, spike one candidate editor with real sample, verify licenses and canonical repos. A / Precision Studio is the selected direction; exact visual baseline remains pending. Perform source-level and live-reference audit per DESIGN-AUDIT.md, pin source commits, deliver decision log and capability matrix.
M1: first implement the two brand wordmark variants and their gallery (see BRAND.md); then build shared tokens, primitives, layout templates and a local component gallery or Storybook, then realistic fixture UI for Today/Radar/Project/Library. Establish approved screenshot baselines at 1440×900 and 1280×800, test keyboard accessibility, lint token usage and verify visual regression. User approves actual rendered UI and token values before M2.
M2: persistent projects/ideas/assets, manual import/export, thumbnails, job log, brief/script/shot CRUD.
M3: end-to-end raw edit using existing tool or FFmpeg fallback; generation handoff/import; actual playable export and recovery tests.
M4: use personally for two real videos; measure quality, time, cost; fix friction before P1.

## 9. QA and definition of done
Typecheck, lint, unit tests for schemas/edit decisions/path safety, integration test for FFmpeg sample + SQLite, browser tests for project creation/import/approval/restart and error states. Use fixtures clearly marked demo; no pretend analytics, controls or integrations. Test keyboard navigation, focus, contrast, overflow, 1280/1440 widths, reduced motion. Document setup, supported codecs, limitations, manual workflows, data backup and deletion. User approves actual rendered design foundation before visual system locked. No raw visual values in feature code except documented media geometry / data-driven exceptions. See DESIGN-AUDIT.md for evidence and reference capture checklist. Actual quality, model costs, GPU/OS and subscriptions remain unverified.

## 10. References (verified public pages, 2026-11-28)
- https://linear.app/now/behind-the-latest-design-refresh
- https://ltx.io/studio ; https://ltx.io/blog/ltx-studio-tutorial
- https://runway.com/news/engineering/inside-building-runway-agent
- https://frame.io/v4 ; https://www.descript.com/features
- https://www.cosmos.so/blog/the-future-of-cosmos ; https://en.eagle.cool/ ; https://milanote.com/
- https://ui.shadcn.com/docs/theming
- https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
- https://support.claude.com/en/articles/12304248-manage-api-key-environment-variables-in-claude-code
- https://code.claude.com/docs/en/legal-and-compliance
- https://github.com/OpenMontageInc/OpenMontage ; https://github.com/OpenCut-app/OpenCut (candidate repos, not installation verified)

## 11. Design implementation sources (2026-11-28)
- See DESIGN.md (normative product direction) and DESIGN-AUDIT.md (evidence, unresolved measurements and validation gates).
- https://github.com/ln-dev7/circle — MIT UI reference; selected components only, pending local build.
- https://linear.app/now/styling-linear-for-the-future-stylex — official engineering account, not a released component package.
- https://github.com/OpenCut-app/opencut-classic — classic editor candidate; main OpenCut repository is being rewritten.

## 12. Brand and template handoff (v0.3)
- Read BRAND.md and DESIGN-AUDIT.md together: approved brand colors are not measured Linear interface colors. Do not substitute the brand palette for the full semantic system.
- The commercial Shadcn Dashboard Circle Base UI kit is an optional candidate, not a purchased or inspected asset. See https://shadcndashboard.com/templates/circle-baseui . If the owner supplies licensed source, audit the actual files, terms, dependency versions and adaptation cost before selecting it. Otherwise use the public MIT Circle baseline. Never buy or download restricted material on the owner’s behalf.
- Use a single primitive family (Base UI or Radix) after audit. Evaluate Next.js versus Vite on actual reuse cost; avoid a forced migration. No copying commercial template source into public repositories.
- All P0/P1/P2 priorities and success metrics from v0.2 are retained. No additional feature implementation scope is introduced by branding.
