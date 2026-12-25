# else. — DECISIONS.md

결정 로그. 각 항목은 증거 분류(OFFICIAL / SOURCE / MEASURED / OWNER-APPROVED / PROPOSED)를 명시한다.
핸드오프 문서는 `else-handoff-v03/`에 보존하며, 이 파일이 실제 결정의 단일 출처다.

---

## M0 — 환경 실사 (2026-11-28)

### 확인된 환경 (MEASURED)
| 항목 | 값 | 비고 |
|---|---|---|
| OS | Windows 11 Pro 10.0.26200 | |
| GPU / RAM | Intel Iris Xe (내장) / 16GB | 로컬 비디오 생성 모델은 현실적으로 불가. 외부 생성기 수동 handoff가 정상 경로 |
| Node / npm / pnpm | 24.8.0 / 11.6.0 / 10.17.0 | yarn, bun 없음 |
| Python | 3.12.10 | OpenMontage 요구 3.10+ 충족 |
| Git | 2.45.2 | 저장소 `D:\GitHub\else` main, 커밋 0개, 핸드오프 폴더만 untracked |
| Claude CLI | 2.1.332, `claude auth status` loggedIn=true, authMethod=claude.ai, plan=max_5x | 구독 인증 확인. API 키 환경변수 없음 (firstParty) |
| FFmpeg / ffprobe | **M0 시작 시 미설치** → 사용자 승인 후 `winget install Gyan.FFmpeg` 로 9.1-full 설치 완료 | 설치 경로 `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_...\ffmpeg-9.1-full_build\bin`. 새 셸에서 PATH 반영 |
| Playwright | 글로벌 미설치, 브라우저 캐시(chromium-1234/1243) 존재 | 측정용으로 scratch에 1.65.1 설치 |
| 로컬 폰트 | Noto Sans KR (Regular/Medium/Bold/VF), Segoe UI | Geist, Inter, Pretendard 없음 → npm 패키지로 자체 호스팅 |
| 상용 Circle Base UI Kit | **없음** (사용자 확인) | 공개 MIT Circle로 진행 |

### 참조 저장소 (SOURCE)
| 저장소 | SHA / 상태 | 라이선스 | 판단 |
|---|---|---|---|
| ln-dev7/circle | `b0ba7ddcc3d0f4c16092236ca6a01b56c0614810` (2026-09-04), `.reference/circle`에 shallow clone | MIT (lndev-ui) | 선별 재사용 (아래) |
| OpenMontageInc/OpenMontage | pushed 2026-11-16, 83.9k★, Python+Remotion | **AGPL-3.0** | 외부 CLI 어댑터 후보. 코드 vendoring 금지(AGPL). M3에서 샘플 테스트 |
| OpenCut-app/OpenCut | pushed 2026-09-24, 99.5k★, Rust core 재작성 중 | MIT | "Editor API / MCP / headless" 는 **예고만**, 현재 사용 불가 |
| OpenCut-app/opencut-classic | **archived** 2026-05, Next 16 + bun + Cloudflare + Postgres | MIT | 로컬 통합 비용 과다. 비채택 |
| MakeMyClip | GitHub 검색 결과 canonical repo 불명 (별 0~1개 소규모 저장소 2개, 라이선스 없음) | 불명 | **검증 불가 → 비채택** |
| zerostaticthemes/square-ui | 6.2k★ | NOASSERTION (LICENSE 파일 비표준) | 라이선스 불명확 → 코드 복사 금지, 패턴 참고만 |

### 폰트 라이선스 (SOURCE, npm registry 조회)
| 폰트 | npm | 라이선스 |
|---|---|---|
| Geist / Geist Mono | `geist@1.9.2` | OFL-1.1 |
| Inter | `@fontsource-variable/inter@5.3.0` | OFL-1.1 |
| Pretendard | `pretendard@1.3.9` | OFL-1.1 |
| Noto Sans KR | 로컬 설치됨 | OFL-1.1 |
→ 모두 자체 호스팅 가능. 최종 선택은 M1a 갤러리 렌더링 후 사용자 승인.

---

## M0.5 — 디자인 증거

### Linear (OFFICIAL — 공개 글만, 제품 UI 실측 불가)
Linear 앱은 로그인 필요. 사용자 계정으로 캡처하지 않았음. 아래는 공식 글에서 확인한 **원칙**이며 수치가 아니다.
- 2024-03 *How we redesigned the Linear UI (part II)*: 역 L자 chrome(사이드바+헤더), 사이드바/탭/헤더/패널의 시각 소음 감소, LCH 기반 테마 생성(base color, accent, contrast 3변수), 서피스 elevation을 LCH로 처리.
- 2026-03 *A calmer interface for a product in motion*: 사이드바를 "몇 단계 더 어둡게"하여 콘텐츠 영역이 우선, 탭 컴팩트화, 아이콘 수/크기 축소, 색 배경 제거, 보더/구분선 줄이고 대비 완화·모서리 둥글게, 쿨 블루 그레이 → **따뜻한 그레이**로 이동(과하면 탁해짐), 토큰을 JSON으로 Figma와 동기화.
- 2026-08 *Styling Linear for the future with StyleX*: 빌드 타임 스타일, "styling at a distance" 차단, 명시적 스타일 계약, 린트로 규약 강제, 토큰/변수 먼저 정의 후 leaf 컴포넌트부터 이관.
→ 적용 원칙: 사이드바는 캔버스보다 어둡거나 동일 톤, 보더 최소, 따뜻한 뉴트럴, 린트로 토큰 강제. **수치는 Linear 것이 아니라 우리 PROPOSED.**

### Circle 공개 데모 실측 (MEASURED)
`docs/audit/circle/circle-measurements.json`, 스크린샷 `docs/audit/circle/*.png` (1440×900, 1280×800, dark, Chromium 1.65 headless, DSF 1).
| 요소 | 1440×900 | 1280×800 |
|---|---|---|
| 사이드바 폭 | 244px | 244px |
| 콘텐츠 컨테이너 | x=252, 8px 패딩, radius 8px, border 1px, bg `#101011` | 동일 |
| 헤더 행 높이 | 40px (py-6px, px-24px) | 동일 |
| 사이드바 메뉴 버튼 | h 32px, 14px/20px, 패딩 8px, radius 8px, 아이콘 16px | 동일 |
| 사이드바 그룹 라벨 | 12px/16px, weight 500, fg 70% 불투명 | 동일 |
| 버튼 xs / sm | 28px / 32px, 14px weight 500 | 동일 |
| 배지 | 12px/16px, 패딩 4/12, full radius, border 1px | 동일 |
| hover bg | `oklch(0.274 0.006 286.033)` (= --accent) | |
| focus ring | box-shadow 0 0 0 3px ring/50 | |
| 폰트 | `--font-sans` 비어 있음 → 실제 렌더는 `ui-sans-serif, system-ui` (Windows: Segoe UI). **배포 데모는 Geist를 로드하지 않음** | |
| 1280 가로 오버플로 | 없음 | 없음 |
| 사이드바 접힘 (Ctrl+B) | offcanvas → 폭 0 | |
소스 상수(sidebar.tsx) 244px / 3rem / 260px 가 실측과 일치함.

---

## 스택 결정 (PROPOSED → 사용자 승인 대기)

### D-001 Vite + React 19 + TypeScript (Next.js 아님)
**근거 (SOURCE)**: Circle `components/ui/` 33파일 3,084 LOC 중 Next 의존은 `sonner.tsx`(next-themes) 1개뿐. 나머지는 `@/lib/utils`(cn)과 `hooks/use-mobile`만 참조. 즉 **primitives 추출 비용은 파일 복사 + 경로 치환 수준**. 반대로 Next 셸 유지 시 RSC, `next/font`, `nuqs`, 40여 라우트와 mock-data 제거 비용 발생, 단일 사용자 로컬 앱에 SSR 불필요(PRD §7).
**결정**: Vite 8 SPA, `react-router` 라이브러리 모드.

### D-002 Primitive family: Radix (shadcn new-york), Base UI 아님
**근거**: Circle이 Radix 기반이라 재사용 비용 0. `@base-ui-components/react`는 1.0.0-rc.0(RC) 단계. 혼용 금지 원칙에 따라 Radix 단일.

### D-003 Circle 재사용 범위
- **복사(vendored, MIT 고지 유지)**: `components/ui/` 중 button, badge, input, textarea, label, select, checkbox, switch, tabs, tooltip, dialog, alert-dialog, sheet, dropdown-menu, context-menu, popover, command, separator, skeleton, scroll 관련, resizable, sidebar, progress, toggle, table, avatar, breadcrumb, sonner(next-themes 제거 후). `hooks/use-mobile.ts`, `lib/utils.ts`의 `cn`.
- **패턴만 차용**: `main-layout.tsx`(사이드바 + 둥근 컨테이너 셸, 40px 헤더 행), 헤더 nav/options 2행 구조, 테마 적용 방식(data 속성).
- **비채택**: 모든 `components/common/*` 비즈니스 UI, mock-data, store, nuqs, LexoRank, react-dnd, recharts, motion, theme-applier의 런타임 테마 생성기, 외부 홍보 요소.
- Tailwind v4 CSS 변수 슬롯(`--background` 등)은 shadcn 호환을 위해 유지하되, 값은 else/ui 시맨틱 토큰에서 매핑.

### D-004 토큰 소스 / 폰트
- `src/design/tokens.css` 단일 소스. 브랜드 4색(OWNER-APPROVED)과 인터페이스 시맨틱 토큰(PROPOSED)을 분리 섹션으로 기록.
- 폰트: Geist(기본 후보) vs Inter, 한글 Pretendard vs Noto Sans KR → M1a 갤러리에서 실제 렌더 비교 후 결정.

### D-005 Component Gallery: 앱 내 `/gallery` 라우트 (Storybook 미도입)
**근거**: Storybook 10은 대규모 의존성 추가. 단일 사용자 로컬 앱에서 앱 내 라우트가 동일 토큰/빌드로 렌더되어 스크린샷 회귀 대상이 되고, 유지비가 낮다. Storybook 필요성이 생기면 이후 도입 가능.

### D-006 테스트 / 거버넌스
- Playwright: 1440×900, 1280×800 스크린샷 베이스라인, 키보드 포커스, 가로 오버플로, `@axe-core/playwright` 접근성.
- ESLint: `src/features/**` 와 `src/patterns/**` 에서 임의 hex/rgb/oklch, Tailwind arbitrary 시각값(`[#...]`, `text-[13px]`, `rounded-[..]`, `shadow-[..]`), inline style 색상 금지 규칙. `src/ui/**`, `src/design/**` 는 예외.
- Vitest: 토큰 대비 계산, 유틸.

### D-007 편집/제작 도구
- M1에서는 UI만. M3 후보: **FFmpeg 9.1 fallback이 1순위 정상 경로**. OpenMontage는 AGPL이므로 외부 프로세스/CLI 어댑터로만, 사용자 승인된 샘플 테스트 후 판단. OpenCut은 재작성 완료 전까지 비채택. MakeMyClip 비채택(출처 불명).

---

## 미해결 / 보류
- Linear 제품 UI 실측 없음. 필요 시 사용자가 직접 로그인한 브라우저에서 캡처해 제공해야 함(자동화로 로그인 우회하지 않음).
- 최종 워드마크 폰트/자간/마침표 크기: M1a 렌더 비교 후 승인.
- 라이트 테마 Periwinkle 매핑: 대비 테스트 후 결정.
- OpenMontage 실제 실행 테스트: M3.

---

## M1a — 디자인 기반 구축 결과 (2026-11-28, 승인 대기)

브랜치 `m1a-design-foundation`. 계획: `docs/superpowers/plans/2026-11-28-m1a-design-foundation.md`.
M0에서 제안한 스택(D-001~D-006)을 그대로 구현했다. 아래는 구현 중 확정·변경된 사항이다.

### 구조
| 경로 | 역할 |
|---|---|
| `src/design/tokens.ts` | 토큰 단일 소스 (값 + 증거 라벨). `pnpm tokens`로 `tokens.css` 생성 |
| `src/design/{typography,motion,fonts}.css` | 텍스트 역할 유틸리티, 모션, 자체 호스팅 폰트 |
| `src/ui/` | Circle(MIT, b0ba7dd) primitives vendoring. 수정 내역은 `src/ui/NOTICE.md` |
| `src/brand/BrandLogo.tsx` | `variant: primary \| signature`, `size: sm \| md \| lg \| xl`, `href` 시 링크 |
| `src/layouts/` | AppShell, AppSidebar, PageHeader, WorkspaceTabs(root/list/panel), Inspector, SplitPane |
| `src/patterns/` | DemoBadge, EmptyState, ErrorState, StatusChip(11상태), MediaFrame |
| `src/features/gallery/` | 앱 내 `/gallery` (브랜드, 폰트 비교, 컬러, 타이포, 프리미티브, 레이아웃, 패턴) |
| `eslint/else-ui-rules.js` | `else-ui/no-raw-visual-values` 규칙 |

### D-004 확정: 인터페이스 토큰 (PROPOSED, 승인 필요)
대비는 각 테마 `surface` 기준 WCAG 계산값이며 `tests/unit/contrast.test.ts`가 고정한다.

| Token | Dark | Light | Evidence | Dark vs surface | Light vs surface |
|---|---|---|---|---|---|
| brand-obsidian | `#121214` | `#121214` | OWNER-APPROVED |  |  |
| brand-porcelain | `#F1F1EF` | `#F1F1EF` | OWNER-APPROVED |  |  |
| brand-periwinkle | `#A8B4FF` | `#A8B4FF` | OWNER-APPROVED |  |  |
| brand-graphite | `#292C33` | `#292C33` | OWNER-APPROVED |  |  |
| brand-signature | `#A8B4FF` | `#5B6BDD` | PROPOSED | 9.06:1 | 4.57:1 |
| canvas | `#0F0F11` | `#F1F1EF` | PROPOSED |  |  |
| surface-sidebar | `#121214` | `#E9E9E6` | PROPOSED |  |  |
| surface | `#17171A` | `#FFFFFF` | PROPOSED |  |  |
| surface-raised | `#1D1D21` | `#FFFFFF` | PROPOSED |  |  |
| surface-hover | `rgba(241,241,239,0.05)` | `rgba(18,18,20,0.04)` | PROPOSED |  |  |
| surface-selected | `rgba(241,241,239,0.09)` | `rgba(18,18,20,0.08)` | PROPOSED |  |  |
| border-subtle | `rgba(241,241,239,0.08)` | `rgba(18,18,20,0.10)` | PROPOSED |  |  |
| border-strong | `#3A3D45` | `#C9C9CE` | PROPOSED | 1.65:1 | 1.65:1 |
| text-primary | `#F1F1EF` | `#121214` | PROPOSED | 15.82:1 | 18.71:1 |
| text-secondary | `#A6A6AB` | `#55555B` | PROPOSED | 7.38:1 | 7.40:1 |
| text-muted | `#85858B` | `#66666C` | PROPOSED | 4.88:1 | 5.70:1 |
| accent-primary | `#A8B4FF` | `#3F4EC4` | PROPOSED | 9.06:1 | 6.78:1 |
| accent-primary-foreground | `#121214` | `#FFFFFF` | PROPOSED |  |  |
| focus | `#A8B4FF` | `#3F4EC4` | PROPOSED | 9.06:1 | 6.78:1 |
| success | `#63C28E` | `#1E8E55` | PROPOSED | 8.21:1 | 4.15:1 |
| warning | `#E2B45A` | `#9A6B00` | PROPOSED | 9.29:1 | 4.69:1 |
| danger | `#EC6B63` | `#C2362E` | PROPOSED | 5.84:1 | 5.44:1 |
| danger-solid | `#C2362E` | `#C2362E` | PROPOSED |  |  |
| overlay | `rgba(0,0,0,0.6)` | `rgba(18,18,20,0.32)` | PROPOSED |  |  |

스케일(PROPOSED 외 표기): radius control 6px / card 8px / media 10px, 사이드바 244px(MEASURED, Circle) / 접힘 48px(SOURCE), 헤더 행 40px(MEASURED), 인스펙터 320px, 인스펙터 드로어 전환 1360px.
텍스트 역할(PROPOSED): meta 12/16, body 13/20, body-lg 14/20, section 16/24·600, page 22/28·600, display 32/38·600, mono 12/16.

토큰 관련 판단:
- `border-strong` 다크는 graphite `#292C33`(surface 대비 1.28:1)가 입력 테두리로 너무 약해 `#3A3D45`(1.65:1)로 올렸다. graphite는 `--brand-graphite`로 그대로 유지.
- 라이트 `accent-primary`는 Periwinkle이 흰 표면에서 1.97:1이라 파생색을 쓴다. 활성 메뉴 텍스트(선택 배경 위)에서 AA를 맞추려고 `#4F5FD6`(3.73:1)을 `#3F4EC4`(활성 배경 4.75:1, 흰 표면 6.78:1)로 조정했다.
- 활성 사이드바 메뉴: 텍스트와 아이콘에 `accent-primary`, 굵기 500 (소유자 요청 2026-11-28). 배경은 `surface-selected` 유지.
- 라이트 `success`(4.15:1)는 아이콘·비텍스트(3:1) 용도로만 쓴다. StatusChip 라벨 텍스트는 `text-primary`.
- 시맨틱 이름 `sidebar`, `accent`, `accent-foreground`가 shadcn 슬롯과 충돌해 값이 덮어써졌다. `surface-sidebar`, `accent-primary`, `accent-primary-foreground`로 개명하고 충돌 금지 테스트를 추가했다.
- 테마 블록을 `[data-theme]` 속성 스코프로 생성해 중첩 테마 영역(갤러리의 다크/라이트 나란히 보기)이 동작한다.
- `danger-solid`(흰 글자 5.44:1)를 destructive 버튼 배경으로, `overlay`를 모달 스크림으로 추가했다.

### 브랜드 (승인 필요 항목)
- Primary/Signature 모두 live text 워드마크. 기하는 동일하고 마침표 색만 다르다(단위 테스트로 고정).
- 기본 제안: Geist Variable, weight 600, tracking -0.04em, 크기 sm 16 / md 22 / lg 40 / xl 72px.
- 라이트 시그니처 마침표 후보: A 원색 Periwinkle(흰 표면 1.97:1, 비권장) / B 파생 `#5B6BDD`(4.57:1, 제안).
- 갤러리 폰트 비교: Geist·Inter 각각 weight 500/600/700 × tracking -0.02/-0.04/-0.06em, 한글 Pretendard·Noto Sans KR 본문/제목/혼합 줄.
- 최종 아웃라인 SVG, 독립 아이콘, 파비콘은 만들지 않았다(BRAND.md: 승인 전 금지).

### 레이아웃 판단
- 사이드바와 셸 바깥 여백은 `surface-sidebar`, 콘텐츠 컨테이너는 `surface`. Circle 실측(사이드바 = 페이지 배경, 컨테이너만 다른 색)과 Linear 공식 글의 "사이드바는 물러난다" 원칙을 따른다.
- 사이드바 내비게이션은 NavLink 자체가 메뉴 버튼(포커스 링이 실제 포커스 요소에 있음).
- WorkspaceTabs는 root / list / panel로 분리. 탭마다 패널이 있어야 aria-controls가 유효하다.

### 구현 중 발견하고 고친 결함 (모두 테스트로 고정)
| 결함 | 증상 | 테스트 |
|---|---|---|
| Geist `@font-face` 경로 | CSS 상대경로로 해석되어 HTML 반환, 라틴 글자가 Pretendard로 렌더 | e2e `self-hosted fonts actually load` |
| `--sidebar-width` 자기참조 | 사이드바 168px로 축소 | 스크린샷 베이스라인 |
| 토큰-슬롯 이름 충돌 | Periwinkle 액센트가 회색으로 덮어써짐 | unit `no semantic token name collides` |
| destructive 대비 | 흰 글자/`#EC6B63` AA 미달 | unit `white label on danger-solid` |
| 내비 포커스 링 | 포커스 없는 내부 span에 링 스타일 | unit + e2e 탭 순서/포커스 링 |
| 감소된 모션 스니펫 | 모든 속성 전환이 켜져 테마 전환 시 텍스트 색이 이전 테마로 남음 | e2e `no stuck transitions` |
| vendored 원시 색 | checkbox violet, 스크림 black | unit `vendored primitives use tokens` |
| axe 위반 | 라벨-이름 불일치, 패널 없는 탭, dl 구조, 스크롤 영역 | e2e axe 4페이지 × 2뷰포트 |

### 테스트 결과 (2026-11-28, 로컬 Windows 11, Chromium 1.65)
| 명령 | 결과 |
|---|---|
| `pnpm test` (Vitest) | 71 passed |
| `pnpm lint` | 0 problems |
| `pnpm typecheck` | 0 errors |
| `pnpm build` | 성공 |
| `pnpm test:e2e` (Playwright, 1440×900 + 1280×800) | 66 passed (베이스라인 재생성 후 2회 연속 통과) |

e2e 구성: 갤러리 7섹션 × 2테마 스크린샷, 셸 today × 2테마, 사이드바 접힘, 폰트 로드, 가로 오버플로, 초기 스크롤, 인스펙터 패널/드로어 전환, 탭 순서 + 포커스 링, Ctrl+B, 감소된 모션 2종, 긴 한글 라벨 말줄임, 사이드바 토큰, axe(WCAG 2.1 AA serious/critical 0).
참고: 한 번의 전체 실행이 PC 절전(17:53~20:05, 시스템 이벤트 42/1)을 넘겨 2건 타임아웃이 났고, 깨어 있는 상태의 재실행은 모두 통과했다.

### 실행 방법
```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev                 # http://127.0.0.1:5173  (갤러리: /gallery)
pnpm check               # typecheck + lint + unit + e2e
pnpm tokens              # tokens.ts 수정 후 tokens.css 재생성
pnpm screenshots         # docs/screenshots/m1a 재생성 (dev 서버 필요)
pnpm test:e2e:update     # 승인된 디자인 변경 후에만 베이스라인 갱신
```

### 미해결 / 검증하지 못한 것
- Linear 제품 화면은 로그인이 필요해 실측하지 않았다. 모든 인터페이스 수치는 Linear 규격이 아니라 PROPOSED 또는 Circle 실측이다.
- 스크린샷 베이스라인은 이 PC(Windows, Chromium 1.65, DSF 1)에서만 유효하다. 다른 OS나 배율에서는 재생성이 필요하다.
- Noto Sans KR은 로컬 시스템 폰트에 의존한다. 다른 PC에서는 Pretendard 또는 시스템 폰트로 대체된다.
- 다크 테마 `border-subtle`(1.22:1)은 장식용 구분선이다. 의미 있는 컨트롤 경계는 `border-strong`을 쓴다.
- 1280×800 미만, 터치, 고배율(DSF 2) 렌더링은 검증하지 않았다.
- 갤러리의 폰트 비교 셀은 문서화된 예외로 inline `fontWeight`/`letterSpacing`/`fontFamily`를 쓴다(린트 규칙은 색·크기·라운드·그림자만 금지).

---

## 소유자 승인 (2026-11-28)
- **워드마크:** Geist Variable, weight 600, tracking -0.04em. Primary 모노크롬 / Signature 마침표 색만 변경. → OWNER-APPROVED
- **라이트 시그니처 마침표:** 후보 B `#5B6BDD` (흰 표면 4.57:1). → `brand-signature` OWNER-APPROVED
- **폰트:** UI 라틴 Geist, 한글 Pretendard (이의 없음, 기본 조합 유지).
- **활성 메뉴:** 액센트 텍스트 + 아이콘 (소유자 요청 반영 후 확인).
- **M1a 렌더 기반:** M1b 진행 승인. 개별 인터페이스 토큰은 PROPOSED 라벨을 유지하고 M1b 화면 검토에서 함께 최종 확인한다.
- 남은 브랜드 작업: 아웃라인 SVG 패스, 파비콘/아이콘은 별도 승인 후.

---

## M1b — 화면 프로토타입 결과 (2026-11-28, 승인 대기)

브랜치 `m1b-screens` (M1a 브랜치에서 분기). 계획: `docs/superpowers/plans/2026-11-28-m1b-screens.md`.
모든 화면은 else/ui 토큰·레이아웃·패턴만 사용하며 린트로 강제된다. 모든 고정 데이터는 `demo: true`이고 화면마다 Demo 표시가 있다.

### 구현 화면
| 경로 | 내용 | 실제로 동작하는 것 | 연결 예정(비활성 + 사유 표시) |
|---|---|---|---|
| `/today` | 만들기 시작, 이어서 하기, 최근 프로젝트, 작업·비용 | 레이더로 이동, 프로젝트 단계로 이동 | 촬영본에서 시작 (M2) |
| `/radar` | 영감 그리드 / 근거 표, 레인·검색·형식·상태 필터, 인스펙터 | 필터, 고정 우선 정렬, 저장/보류/고정, 빈 아이디어 추가(메모리) | 소스 추가, 프로젝트로 전환 (M2) |
| `/projects` | 프로젝트 목록, 단계·모드 필터 | 필터, 단계 화면으로 이동 | 새 프로젝트 (M2) |
| `/projects/:id/brief` | 브리프 7항목 | Markdown 복사(클립보드) | JSON 내보내기 (M2) |
| `/projects/:id/script` | 버전 선택(승인 버전 유지), 훅 A/B/C | 버전 전환, 복사 | 초안 요청 (M2), 훅 변형 (P1) |
| `/projects/:id/storyboard` | 샷 카드, 총 길이(샷 합계 계산), 샷 인스펙터 | 키보드 순서 변경, 프롬프트 복사 | 샷 추가 (M2) |
| `/projects/:id/production` | 수동 handoff 안내, 샷별 후보 | 후보 선택, 확인 후 승인(선택 ≠ 승인), 프롬프트 복사 | 결과 가져오기 (M2) |
| `/projects/:id/edit`, `/review` | 정직한 미연결 상태 | — | M3 (FFmpeg 대체 경로) |
| `/library` | 격자/목록, 검색·종류·상태 필터, 인스펙터 | 실제 로컬 영상 재생, 필터, 보기 전환 | 가져오기, 다시 연결, 프로젝트 연결, 링크 제거 (M2) |
| `/jobs`, `/settings` | M1a 스텁 유지 | — | M2 |

### 판단
- **데모 미디어:** 로컬 FFmpeg로 추상 그라디언트 이미지 12장과 4초 영상 2개를 생성(`scripts/gen-demo-media.mjs`, 총 약 210KB). 외부 이미지·저작권 자료 없음. 출처 표기 "직접 생성 (FFmpeg 데모 그라디언트)".
- **레이더 근거:** 신호, 시청자 욕구 가설, 수요·지불 증거, 오리지널리티를 별도 필드로 둔다. 값이 없으면 "알 수 없음"이다. 출처 URL은 모두 `example.com` 데모 자리표시자이며 실제 관측 데이터가 아니다. 인기도 순위 정렬은 없다.
- **미연결 버튼(PendingAction):** `aria-disabled`이지만 포커스 가능하다. 접근성 이름에 "M2에서 연결 예정" 같은 사유를 포함하고, 툴팁으로도 보여준다. 눌러도 아무 일도 일어나지 않는다.
- **실제 동작만 성공 메시지:** 클립보드 복사는 실제 결과에 따라 성공/실패 토스트를 띄운다.
- **도메인 타입:** `src/domain/types.ts` (PRD §7 모양). 패턴은 기능 폴더를 참조하지 않는다.
- **인스펙터:** 1360px 이상 패널, 미만은 드로어. 드로어를 닫으면 열기 직전 포커스 요소로 돌아간다.

### 토큰 조정 (M1b 검증 중 발견, AA 위반 수정)
| 토큰 | 이전 | 이후 | 이유 |
|---|---|---|---|
| dark `text-muted` | `#85858B` | `#94949A` | 선택 배경 위 3.85:1 → 4.68:1 |
| light `text-muted` | `#66666C` | `#5A5A60` | 사이드바 선택 배경 위 3.99:1 → 4.80:1 |
| light `text-secondary` | `#55555B` | `#46464C` | muted와의 단계 차이 유지 |
선택 배경 위 대비는 단위 테스트로 고정했다.

### 테스트 결과 (2026-11-28)
| 명령 | 결과 |
|---|---|
| `pnpm test` (Vitest) | 101 passed |
| `pnpm lint` / `pnpm typecheck` | 0 / 0 |
| `pnpm test:e2e` (1440×900 + 1280×800) | 109 passed (재생성 후 2회 연속) |

M1b e2e: 화면 7종 스크린샷(다크, 오늘·스토리보드·라이브러리는 라이트 추가), 화면별 가로 오버플로, 화면별 axe AA serious/critical 0, Demo 표시 존재, 레이더 키보드 선택 + 드로어 포커스 복귀, 스토리보드 키보드 순서 변경, 미연결 버튼 동작 없음, 라이브러리 실제 영상 메타데이터(4초, 640px).

### 미해결
- 화면 데이터는 새로고침하면 초기화된다(M2에서 SQLite 저장).
- 드래그 정렬은 넣지 않았다. 키보드 버튼 정렬만 있다.
- Jobs, Settings 화면은 스텁이다.
- 라이트 테마 스크린샷 베이스라인은 오늘·스토리보드·라이브러리만 있다.

---

## 소유자 승인 (2026-11-28): M1b
- M1b 화면 프로토타입 승인. `m1a-design-foundation`, `m1b-screens`를 main에 병합.
- 현재 토큰 값(M1b 대비 조정 포함)을 디자인 기준선으로 확정한다. 이후 변경은 토큰 → 갤러리 → 베이스라인 순서로 승인 후 반영.
- 다음 단계: M2 (실제 데이터: SQLite 저장, 수동 가져오기·내보내기, 썸네일, 작업 로그, 브리프·스크립트·샷 CRUD).

---

## M2a — 로컬 서버 기반 (2026-11-28)

브랜치 `m2a-foundation`. 설계: `docs/superpowers/specs/2026-11-28-m2-design.md`.

### 소유자 결정
- 작업 폴더 `D:\else-workspace` (환경변수 `ELSE_WORKSPACE`로 변경 가능).
- 원본은 제자리 참조. 작업 폴더에는 썸네일·프록시·내보내기·백업 같은 파생 파일만 저장.
- 기본 허용 폴더 `C:\Users\fanni\Videos`, `C:\Users\fanni\OneDrive\사진` (첫 실행 시 한 번만 기록, 설정에서 변경).

### 구현
| 영역 | 내용 |
|---|---|
| 서버 | Fastify 5, `127.0.0.1:5174`. Vite가 `/api`를 같은 출처로 프록시. `pnpm dev`가 웹+API를 함께 실행 |
| 보안 | Host가 루프백이 아니면 403(DNS 리바인딩 차단). 상태 변경 요청은 허용 Origin만. CORS 헤더 없음. 본문 1MB 제한 |
| DB | better-sqlite3 13 (SQLite 3.54, WAL). SQL 마이그레이션은 파일별 트랜잭션, 실패 시 롤백. 대기 중인 마이그레이션이 있으면 적용 전에 DB를 `backups/`로 복사 |
| 경로 | `resolveInsideRoots`: realpath 후 허용 폴더 내부인지 검사. `..`, 이름이 비슷한 형제 폴더, 밖을 가리키는 정션 차단. 드라이브 문자 대소문자 정규화 |
| 설정 | 허용 폴더 추가(존재·폴더·중복 검사)/해제(파일 미변경). 손상된 설정은 기본값 + 경고로 부팅 |
| 도구 | FFmpeg/ffprobe: `FFMPEG_PATH` → PATH → winget 설치 폴더. Claude CLI: `claude auth status`로 로그인 여부와 플랜만 노출, 이메일은 저장·표시 안 함 |
| 작업 | 영속 큐(동시 1개). 실패 표시, 재시도는 새 실행(`parent_id`, 회차), 취소는 자기 자식 프로세스 종료, 재시작 시 실행 중이던 작업은 `interrupted`. 외부 명령은 `spawn(파일, 인자배열)`만 사용 |
| 화면 | 설정(작업 폴더, 허용 폴더, 도구 상태, 정책), 작업(목록, 상세 로그, 취소/재시도, 자가 진단), 오늘의 작업 패널이 실제 데이터 사용. 서버가 꺼져 있으면 실행 방법 안내 |

### 판단
- **better-sqlite3 선택:** Node 24 내장 `node:sqlite`는 아직 실험 기능 경고가 붙는다. better-sqlite3 13은 Windows용 바이너리를 패키지에 포함해 별도 빌드가 필요 없다.
- **Claude CLI 조회:** Windows에서 CLI는 `.cmd` 래퍼라 `cmd.exe /d /s /c "claude auth status"`로 실행한다. 명령 문자열은 상수이고 사용자 입력은 들어가지 않는다.
- **@tanstack/react-query:** 서버 상태 캐시·폴링을 직접 만들지 않고 재사용.
- **e2e 격리:** Playwright는 별도 포트(5183/5184)와 매번 새로 만드는 임시 작업 폴더(`test-results/e2e-env`)로 서버를 띄운다. 소유자의 실제 작업 폴더와 개발 서버를 재사용하지 않는다. 스크린샷 테스트는 `/api/jobs`, `/api/tools` 응답을 고정해 결정적으로 찍는다.

### 테스트
| 명령 | 결과 |
|---|---|
| 서버 테스트 (Vitest, node) | 31 passed — 보안 5, 경로 7, 마이그레이션 4, 설정·탐색·도구 8, 작업 큐·API 7 |
| 전체 단위 테스트 | 138 passed |
| e2e (1440×900 + 1280×800) | 125 passed (소유자 개발 서버를 켠 상태에서 실행) |

### 미해결
- 파일 가져오기, 썸네일, 라이브러리 실데이터는 M2b.
- 아이디어·프로젝트·브리프·스크립트·샷 저장은 M2c. 그 화면들은 아직 데모 데이터다.
- `pnpm start`(빌드된 웹을 서버가 직접 제공)는 아직 없다. 지금은 `pnpm dev`로 실행한다.

---

## M2b — 에셋 가져오기와 라이브러리 실데이터 (2026-11-28)

브랜치 `m2b-assets` (M2a 위에 쌓음).

### 동작
| 단계 | 내용 |
|---|---|
| 고르기 | 가져오기 창에서 허용 폴더 안을 탐색하고 파일을 고른다. 브라우저는 드래그한 파일의 실제 경로를 알려주지 않으므로, 제자리 참조를 하려면 서버가 볼 수 있는 경로에서 골라야 한다 |
| 검증 | 요청 시 모든 경로를 허용 폴더·미디어 확장자로 검사하고, 작업 안에서 읽기 직전에 다시 검사한다 |
| 처리 (`assets.import` 작업) | 파일별 SHA-256(스트리밍, 취소 가능) → 같은 해시가 있으면 위치만 `asset_aliases`에 기록 → ffprobe 메타데이터 → FFmpeg 썸네일(영상 프레임, 이미지 축소, 오디오 파형) |
| 저장 | `assets`(경로, 해시, 메타데이터), 썸네일은 `cache/thumbs/<id>.jpg`. 원본은 복사·이동·수정하지 않는다 |
| 파일 없음 | 목록 조회 때 파일 존재 여부로 계산. 원본을 옮기면 바로 "파일 없음"으로 표시 |
| 다시 연결 | 새 경로의 해시가 원래와 같을 때만 허용(다르면 409 `HASH_MISMATCH`) |
| 재생 | `/api/assets/:id/media`가 Range 요청을 지원하며 원본을 스트리밍. 매 요청마다 허용 폴더 안인지 다시 확인 |
| 제거 | "라이브러리에서 제거"는 DB 기록과 썸네일만 지운다. 원본은 체크섬까지 그대로임을 테스트로 확인 |

### 판단
- `@fastify/send`로 Range·ETag 처리를 재사용(직접 구현하지 않음).
- 썸네일은 가져오기 작업 안에서 바로 만든다. 별도 작업 유형으로 나누지 않아 상태 표시가 단순하다. 썸네일 실패는 경고로 남기고 에셋은 유지한다.
- 실제 소유자 폴더의 개인 파일은 자동으로 가져오지 않았다. 검증은 e2e 임시 폴더의 데모 미디어로 했다.
- 라이브러리는 실데이터라 Demo 표시를 뗐다. 오늘·레이더·프로젝트 화면은 아직 데모 데이터(M2c 대상)다.
- 셸 heredoc이 백슬래시를 먹는 문제가 여러 번 있었다(경로 문자열, 템플릿 리터럴). 백슬래시가 든 코드는 파일 편집 도구로만 작성한다.

### 테스트
- 서버: 가져오기·메타데이터·썸네일, 중복 1회 저장, 허용 폴더 밖/비미디어 거부, 파일 없음 + 해시 일치 다시 연결, 제거 후 원본 체크섬 유지, Range 206 + 폴더 허용 해제 시 403, 재시작 후 유지.
- e2e(실제 흐름, 1440): 가져오기 창 → 중복 집계 → 썸네일 디코딩 → 영상 메타데이터(4초, 640px) → 제거 후 원본 해시 유지 → 작업 요약 기록 → axe.
- 라이브러리 스크린샷은 `/api/assets`를 데모 고정 데이터로 가로채 두 뷰포트에서 결정적으로 비교.

---

## M2c — 아이디어·프로젝트·디렉터 실데이터 (2026-11-29)

브랜치 `m2c-creative` (M2b 위).

### 저장되는 것 (마이그레이션 `003_creative.sql`)
| 테이블 | 내용 |
|---|---|
| `ideas`, `sources` | 레이더 아이디어와 출처. 신호·수요 가설·지불 증거는 각각 별도 컬럼, 모르면 `null`. 출처는 http(s) URL, 관찰 시각, 출처 유형, 선택 지표(값 없으면 `null`) |
| `projects` | 제목, 모드, 진행 단계, 포맷, 다음 할 일, 브리프(JSON), 훅 A/B/C, 표지 에셋, 원본 아이디어 |
| `script_versions` | 버전 번호, 부모 버전, 본문, 메모, 승인 여부. 프로젝트당 승인 1개, 새 버전 저장은 승인을 바꾸지 않음 |
| `shots`, `candidates` | 샷 사양과 순서, 후보(라이브러리 에셋 연결, 실제 비용만), 승인 후보 |
| `project_assets` | 프로젝트 ↔ 에셋 연결. 해제해도 에셋·원본은 그대로 |

### 화면
- 레이더: 아이디어 생성·수정·고정·저장·보류·삭제, 출처 추가·삭제, 프로젝트로 전환(링크 유지).
- 프로젝트: 목록·새로 만들기. 오늘: 실제 최근 프로젝트로 이어서 하기, "촬영본에서 시작"이 실제로 동작.
- 작업 공간: 브리프 편집·저장, 스크립트 새 버전 저장·승인, 훅 저장, 샷 추가·편집·삭제·순서(즉시 저장, 실패 시 되돌림), 제작 단계에서 라이브러리 에셋을 후보로 연결 → 확인 후 승인. 진행 단계는 헤더의 "진행" 선택으로 바꾼다(탭 이동은 단계를 바꾸지 않음).
- 라이브러리: 에셋을 프로젝트에 연결.
- 편집·리뷰·내보내기는 여전히 M3로 표시.

### 판단
- 패턴 컴포넌트(ShotCard, CandidateStrip)는 그대로 두고 API 응답을 변환하는 매퍼(`src/features/project/mappers.ts`)를 추가했다.
- 라벨 상수를 고정 데이터에서 `src/features/labels.ts`로 옮겼다. 고정 데이터는 이제 스크린샷 테스트용으로만 쓴다.
- 삭제 확인은 브라우저 `confirm` 대신 디자인 시스템 AlertDialog로 통일했다.
- 스크린샷 테스트는 모든 API(아이디어·프로젝트·스크립트·샷·에셋·작업)를 M1b 데모 데이터로 고정한다. 실제 저장 흐름은 `m2b.spec`, `m2c.spec`이 격리 서버에서 검증한다.

### 이번에 찾아 고친 결함
| 결함 | 수정 |
|---|---|
| 인스펙터가 "열린 채로 처음 생성"되면 Esc 후 포커스가 원래 카드로 돌아가지 않음(1280 드로어) | 생성 시점도 열림 전환으로 취급 |
| 썸네일 로드 실패 시 깨진 이미지 아이콘 | "미리보기 없음"으로 대체 + 단위 테스트 |
| 정적 가짜 API가 순서 저장 후 원래 순서를 돌려줘 테스트가 실패 | 실제 서버처럼 상태를 기억하는 가짜로 변경 |

### 테스트 (2026-11-29)
| 명령 | 결과 |
|---|---|
| 서버 테스트 | 48 passed (M2c 10개 포함) |
| 전체 단위 | 157 passed |
| lint / typecheck | 0 / 0 |
| e2e (1440×900 + 1280×800) | 128 passed, 6 skipped (실제 흐름 테스트는 한 뷰포트에서만 실행) |

### 남은 M2 작업
- M2d: 브리프·프롬프트 Markdown/JSON 내보내기(작업 폴더 `exports/`), DB 백업·복원 명령.
- 프로젝트 삭제, 아이디어 표지 지정 UI는 아직 없다.

---

## M2d — 내보내기·백업, 이동성 (2026-11-29)

- **프로젝트 내보내기:** 브리프 화면 "내보내기" → 작업 폴더 `exports/<제목>-<시각>/`에 `brief.md`(브리프, 훅, 승인된 스크립트만), `prompts.md`(샷별 프롬프트), `project.json`(프로젝트·전체 스크립트·샷·연결 에셋 경로) 저장. 폴더명에서 Windows 금지 문자 제거.
- **백업:** 설정 → "지금 백업"은 SQLite 온라인 백업 API로 일관된 사본을 `backups/`에 만든다. 마이그레이션 전 자동 백업은 그대로.
- **복원:** 덮어쓰기라 화면에 넣지 않고 `pnpm restore <파일>`로만 제공. 앱이 실행 중이면 거부하고, 현재 DB를 먼저 `backups/`에 보관한다.
- **작업 폴더 위치 변경 (소유자 요청):** `D:\else-workspace` → 프로젝트 안 `workspace/` (git 제외). `ELSE_WORKSPACE`로 변경 가능. 이전 폴더 `D:\else-workspace`는 지우지 않았다(테스트 데이터만 있음, 소유자가 직접 삭제 가능).
- **Mac 대응:** 기본 허용 폴더를 OS별로 정한다(Windows: Videos·OneDrive\사진, macOS: Movies·Pictures). 스크린샷 베이스라인을 `__screenshots__/<platform>/`로 분리해 OS마다 따로 관리한다.
- 테스트: 서버 내보내기·백업 2개, 설정 기본값 4개 추가.

---

## M3a — 편집 버전과 FFmpeg 렌더 (2026-12-18)

브랜치 `m3a-edit-render`. 소유자 결정: M3를 M3a(편집·렌더) → M3b(리뷰·승인·내보내기) → M3c(자막·오디오 레벨) 순서로 나눈다.

### 저장되는 것 (마이그레이션 `004_edit.sql`)
| 테이블 | 내용 |
|---|---|
| `edit_versions` | 편집 결정 목록(EDL) 스냅샷. 저장할 때마다 v1, v2…로 쌓이고 이전 버전은 바뀌지 않는다. 부모 버전 기록 |
| `renders` | 검증을 통과한 렌더만 기록(편집 버전, 프리셋, 맞춤 방식, 해상도, 길이, 크기, 작업 id). 대기·실행·실패는 작업(`edit.render`)으로만 보인다 |

### EDL (`else.edl/v1`)
- 비디오 트랙 1개. 배열 순서가 재생 순서이고 클립마다 `assetId`, `inSec`, `outSec`.
- 영상과 이미지(정지 화면)만 넣을 수 있다. 오디오 전용 파일은 거부(배경음악은 M3c).
- 서버가 저장할 때와 렌더할 때 둘 다 검사한다: 라이브러리에 있는지, 원본 길이를 넘지 않는지(0.05초 여유), 0.1초 이상인지, 이미지는 시작 0인지.

### 렌더 (`edit.render` 작업)
- 클립마다 입력 단계에서 `-ss/-t`로 자르고, 프리셋 크기로 맞춘다(맞추기 = 여백, 채우기 = 가운데 자르기). 30fps, yuv420p, 48kHz 스테레오로 통일한 뒤 concat. 오디오 없는 클립은 무음을 채운다.
- 출력: H.264(CRF 20) + AAC 192k, `+faststart`. 프리셋 16:9/9:16 × 1080p/720p.
- 진행률은 FFmpeg `-progress`의 실제 출력 시간 ÷ EDL 길이. 추정 진행률은 없다.
- `renders/<id>.partial.mp4`에 쓰고 ffprobe로 해상도·오디오·길이(허용 오차 0.1초 + 클립 수/30초)를 검증한 뒤에만 `<id>.mp4`로 바꾸고 기록한다. 실패·취소 시 partial 파일은 지운다.
- 렌더마다 새 파일이라 이전 렌더를 덮어쓰지 않는다. 재시도는 새 작업(회차 +1)이고 새 렌더를 만든다.
- 원본은 허용 폴더 안인지 다시 확인한 뒤 읽기만 한다. 원본이 없으면 몇 번 클립인지 알려주고 실패한다.

### 화면 (편집 탭)
- 클립 추가(라이브러리의 영상·이미지, 프로젝트에 연결된 것 먼저), 시작·끝(초) 입력, 미리보기에서 "현재 위치를 시작점/끝점으로", 구간 재생, 위·아래 이동, 빼기.
- "샷 순서로 채우기": 제작 단계에서 승인한 샷 후보를 샷 순서대로, 계획한 샷 길이만큼(원본이 짧으면 원본 길이) 넣는다. 승인 후보가 없는 샷은 건너뛰고 이름을 알려준다.
- 버전 저장, 버전 전환(저장 안 한 변경이 있으면 확인), 프리셋·맞춤 선택 후 렌더(저장 안 한 변경이 있으면 저장하고 렌더). 진행 중·실패한 렌더 작업과 다시 시도, 렌더 결과 재생.
- 타임라인 NLE는 만들지 않는다(PRD "No full NLE clone").
- 리뷰 탭과 헤더 "내보내기"는 M3b로 표시.

### 판단
- 진행 중 렌더를 `renders`에 미리 넣지 않았다. 서버가 죽으면 "렌더 중" 행이 남기 때문이다. 작업 큐가 이미 interrupted 복구를 하므로 상태는 작업에서 읽는다.
- `JobContext`에 `jobId`를 추가했다(렌더 기록이 어느 실행에서 나왔는지 남기기 위해).
- 렌더 결과는 에셋 라이브러리에 넣지 않았다. 원본 참조형 라이브러리와 파생 출력을 섞지 않으려는 것이다. 승인·내보내기 폴더 복사는 M3b에서 한다.

### 이 PC(Windows 11, 2026-12-18)에서 바뀐 환경
- Node 22.14 → 24.22.3 (winget `OpenJS.NodeJS.24`). Node 22에서는 undici 8 때문에 테스트가 실패했다.
- 이 PC의 FFmpeg는 8.1.1이다. m2a e2e가 버전 9를 하드코딩하고 있어서, 버전 번호와 상관없이 "설치됨 · 버전"을 확인하도록 바꿨다.

### 테스트 (2026-12-18)
| 명령 | 결과 |
|---|---|
| 서버 `tests/server/edit.test.ts` | 6 passed: 버전 누적, 잘못된 클립 거부, 영상+이미지+영상 16:9 렌더 + 원본 체크섬 불변 + Range 206, 9:16 채우기, 원본 없음 실패 → partial 없음 + 이전 렌더 불변 → 재시도 시 새 렌더, 다른 프로젝트 버전·모르는 프리셋 거부 |
| 단위 `edl.test.ts`, `edit-model.test.ts` | 11 passed |
| 전체 단위 | 181 passed |
| lint / typecheck | 0 / 0 |
| e2e (1440×900 + 1280×800) | 132 passed, 10 skipped. `m3a.spec`: 트림·이미지 추가·순서 변경·잘못된 끝 지점 차단·v1 저장·9:16 렌더 후 브라우저에서 재생(720×1280, 3.5초)·원본 해시 불변·새로고침 후 유지·1280 가로 넘침 없음·axe |

- 전체 단위 테스트를 병렬로 돌리면 가끔 부하로 제한 시간을 넘기는 테스트가 있다(이 PC 5회 중 2회, 한 번은 M3a 변경 전). 렌더 테스트의 x264 인코딩이 CPU를 많이 쓴다. 따로 돌리면 통과한다.
- 접근성 수정: 클립 선택 버튼의 `aria-label`이 보이는 텍스트와 달라 axe `label-content-name-mismatch`가 났다. 보이는 텍스트를 이름으로 쓰도록 바꿨다.

### 남은 M3
- M3b: 리뷰(렌더 재생·비교·메모), 승인(편집 버전에 연결, 바뀌면 재승인), 출력 폴더로 내보내기 + 매니페스트(비용·모델·프롬프트·파일).
- M3c: 자막(로컬 ASR이 있을 때), 오디오 레벨 맞추기, 배경음악 트랙.
- 생성형 handoff/import는 M2c 제작 단계로 이미 동작한다. M3에서는 렌더까지 이어지는지(샷 순서로 채우기)만 연결했다.

---

## M3b — 리뷰·승인·내보내기 (2026-12-18)

브랜치 `m3b-review-export` (M3a 위).

### 저장되는 것 (마이그레이션 `005_review.sql`)
| 대상 | 내용 |
|---|---|
| `renders.approved_at`, `renders.approval` | 렌더 단위 승인. 체크리스트 5항목(화질·소리, 인물 일관성, 권리, 사실·의미, 고지)을 모두 확인해야 서버가 받는다. 승인 메모 선택 |
| `review_notes` | 렌더의 타임코드 메모. 렌더 길이를 넘는 위치는 거부 |
| `exports` | 검증을 통과한 내보내기만 기록(폴더, 파일, SHA-256, 크기, 렌더·편집 버전, 작업 id) |

### 동작
- 재승인: 승인은 렌더에 붙고 렌더는 편집 버전에 묶인다. 승인 뒤 더 새 편집 버전이 저장되면 `needsReapproval`로 "재승인 필요"를 표시한다. 승인 기록은 지우지 않는다.
- 내보내기(`review.export` 작업): 승인된 렌더만. 대상은 작업 폴더 `exports/` 또는 허용 폴더 안의 폴더(요청 때와 실행 때 두 번 검사). 매번 새 타임스탬프 하위 폴더를 만들고 `wx` 플래그로 써서 덮어쓰지 않는다. 복사본 SHA-256이 렌더와 같은지, ffprobe 해상도·길이·오디오를 확인한 뒤 `manifest.json`(else.export/v1)을 쓴다. 실패하면 이번 실행이 만든 폴더만 지운다.
- 매니페스트: 프로젝트·브리프, 승인(체크리스트, 메모, 최신 편집을 덮는지), 렌더 사양, 편집 버전 클립별 원본(경로, SHA-256, 권리 메모)과 그 원본을 승인 후보로 쓴 샷(프롬프트, 생성 도구, 기록된 비용), 기록된 비용 합계(통화별)와 미기록 후보 수, FFmpeg 버전, 파일 해시.
- 화면(리뷰 탭): 렌더 선택, B 렌더와 나란히 비교 + 처음부터 함께 재생, 현재 재생 위치에 메모·메모 클릭 시 이동, 승인 체크리스트·승인 취소(확인), 저장 위치 선택·내보내기·진행/실패 작업과 다시 시도·내보낸 파일 경로 복사. 헤더 "내보내기"는 리뷰 탭으로 가는 실제 링크가 됐다.

### 판단
- 승인을 프로젝트에 하나만 두지 않고 렌더마다 둔다. 같은 편집 버전의 16:9와 9:16을 각각 승인·내보내기할 수 있어야 하기 때문이다.
- `slug`, `stamp`를 `server/names.ts`로 옮겨 M2d 내보내기와 같이 쓴다.
- 접근성 수정: 메모 타임코드 버튼 이름 "00:01.00로 이동"이 axe `label-content-name-mismatch`에 걸려 "00:01.00 위치로 이동"으로 바꿨다.

### 테스트 정리
- Vitest를 `unit`(jsdom)과 `server`(node, 파일 순차) 두 프로젝트로 나누고 `pnpm test`가 차례로 실행한다. 서버 테스트의 FFmpeg 인코딩이 화면 테스트와 CPU를 다투지 않게 하려는 것이다.
- eslint 규칙 테스트는 `beforeAll`에서 ESLint를 한 번 미리 띄운다(첫 lint가 설정 전체를 읽어 15초를 넘기던 문제).
- Testing Library `asyncUtilTimeout` 1초 → 5초(파일의 첫 화면 렌더가 모듈 로딩으로 느릴 때 생기던 실패).
- 렌더·내보내기 테스트 묶음은 제한 시간 60초.

### 검증 상태 (2026-12-18, Windows)
| 명령 | 결과 |
|---|---|
| 서버 `review.test.ts` | 6 passed (메모, 체크리스트·재승인·취소, 미승인 거부, 검증된 복사 + 매니페스트 + 덮어쓰기 없음, 허용 폴더 안/밖·파일 대상, 실패 시 대상 폴더 그대로) |
| 단위 `review.test.tsx`, `storyboard.test.tsx` | 10 passed |
| e2e `m3b.spec` (1440) | 3 passed: 헤더 내보내기 → 리뷰, 재생 위치 메모, 체크리스트 승인, 내보내기 파일 해시 = 렌더, 매니페스트, 재승인 표시, 새로고침 후 메모 유지, axe, 1280 가로 넘침 없음 |
| lint / typecheck | 0 / 0 |
| 화면 테스트 전체(`--project unit`) | 124 passed (3회 연속) |

- **전체 서버 테스트와 전체 e2e는 이 단계에서 끝까지 확인하지 못했다.** 확인하던 동안 이 PC의 메모리가 1.4GB만 남고(다른 세션의 vitest, 크롤러, Claude 프로세스 36개) "Memory Compression"이 CPU를 차지해, `node -e 0` 실행에도 2~7초가 걸렸다. 그 상태의 실패·시간 초과는 코드 결함으로 판단할 수 없다.
- 헤더 "내보내기"가 미연결(흐림 60%)에서 실제 버튼으로 바뀌어 프로젝트 작업 공간 스크린샷 기준 이미지(스크립트·스토리보드·제작 화면)에 차이가 날 것으로 예상한다. 기준 이미지는 소유자 확인 후 `pnpm test:e2e:update`로 갱신한다(아직 갱신하지 않음).

## M3c — 자막·음량 정규화 (2026-12-18)

브랜치 `m3c-captions-audio` (M3b 위).

### 저장되는 것
| 대상 | 내용 |
|---|---|
| 편집 버전 EDL(`else.edl/v1`)의 `captions` | `{id, startSec, endSec, text}` 목록. 시간은 원본이 아니라 **편집 결과 타임라인** 기준. 예전 버전은 빈 목록으로 읽는다(필드 기본값) |
| `renders.captions_burned`, `renders.loudness` (마이그레이션 `006_captions.sql`) | 렌더할 때 자막을 화면에 입혔는지, 음량을 맞췄는지(`off`/`platform`) |

### 동작
- 자막 입력 세 가지: 직접 추가·수정, SRT 불러오기(편집 길이 밖은 자르거나 버림), 로컬 음성 인식.
- 음성 인식(`edit.transcribe` 작업): 저장된 편집 버전의 소리를 렌더와 같은 순서·구간으로 이어 붙이고(소리 없는 클립은 무음) FFmpeg `whisper` 필터(whisper.cpp)로 SRT를 만든다. 결과는 **제안**으로만 보여 주고 소유자가 "제안 적용"을 눌러야 목록이 바뀐다. 저장은 새 편집 버전을 저장할 때 된다.
   - 모델: `workspace/models/ggml-small.bin` (ggerganov/whisper.cpp 공식 Hugging Face 저장소, 약 466MB, SHA-256 `1be3a9b2…a987b`). 다른 위치는 `ELSE_WHISPER_MODEL`. **앱은 모델을 스스로 내려받지 않는다.** 없으면 화면에 넣을 위치를 보여 주고 버튼을 막는다(`GET /api/asr`, 요청은 409 `NO_MODEL`).
   - 소리는 이 PC 밖으로 나가지 않는다.
- 자막 입히기(렌더 옵션, 기본 켬): 자막을 ASS로 써서 FFmpeg `subtitles` 필터로 입힌다. 글꼴은 저장소에 이미 있는 Pretendard OTF(`node_modules/pretendard`). 흰 굵은 글씨 + 검은 외곽선, 가운데 아래. 9:16은 플랫폼 버튼에 가리지 않게 아래에서 20% 위에 둔다. 임시 ASS 파일은 렌더가 끝나면 지운다.
- 음량 맞추기(렌더 옵션, 기본 켬): 이어 붙인 소리에 `loudnorm=I=-14:TP=-1.5:LRA=11`(EBU R128, 한 번 통과)을 건다. -14 LUFS는 YouTube·Instagram·TikTok이 재생 때 맞추는 기준과 비슷한 값이다.
- 내보내기: 편집 버전에 자막이 있으면 MP4 옆에 같은 이름의 `.srt`를 함께 쓰고(`wx`, 덮어쓰지 않음) 매니페스트 `files`와 `render.captionsBurned`, `render.loudness`에 기록한다.

### 판단
- 자막을 별도 테이블이 아니라 EDL에 넣었다. 자막은 클립 순서·길이에 따라 의미가 바뀌므로 편집 버전과 같이 버전이 매겨져야 하고, 승인·재승인 규칙(M3b)도 그대로 적용된다.
- FFmpeg 필터 옵션 안의 Windows 경로(`C:\…`)는 `ffFilterPath`로 슬래시로 바꾸고 `:`·`'`·`\`를 두 단계(옵션, 필터 그래프)로 이스케이프한다. 셸을 거치지 않는 `spawn` 인자 기준이다. 이름에 공백·한글·작은따옴표가 있는 경로로 확인했다.
- 음량은 두 번 통과(측정 후 보정) 대신 한 번 통과를 골랐다. 짧은 숏폼에서 차이가 작고 렌더 시간이 두 배가 되지 않는다. 결과는 목표에 가까워질 뿐 정확히 -14가 아닐 수 있다(테스트도 "가까워진다"만 확인).
- 배경음악 트랙은 이번 단계에서 하지 않았다(권리 확인 흐름이 따로 필요). 남은 일로 둔다.
- 편집 화면 미리보기에는 자막을 겹쳐 보여 주지 않는다. 자막이 입혀진 모습은 렌더 결과에서 확인한다.

### 검증 상태 (2026-12-18, Windows)
| 명령 | 결과 |
|---|---|
| 서버 `captions.test.ts` | 4 passed: 자막 저장·편집 길이 초과 거부·자막 없는 버전의 입히기 거부 / 자막 입힌 렌더의 1.5초 프레임이 다르고 6초(자막 없음)는 같음, 음량이 -14 LUFS에 더 가까워짐, 임시 파일 없음, 내보내기 SRT·매니페스트, 원본 해시 그대로 / **실제 whisper small 모델로 영어 합성 음성 인식("last bus" 포함, 제안만 하고 저장 안 함)** / 모델 없음 처리 |
| 단위 `captions.test.ts`, `edit-model.test.ts` 등 | SRT 쓰기·읽기(CRLF·BOM), ASS 크기·9:16 여백·중괄호 제거, 경로 이스케이프, 필터 그래프, 자막 편집 규칙 |
| e2e `m3c.spec` (1440) | 2 passed: 모델 없음 안내·버튼 막힘, 빈 자막 저장 막힘, SRT 불러오기(편집 길이로 자름), v2 저장, axe, 자막 입힘 + 음량 렌더 |
| 서버 테스트 전체 | 70 passed (12 files) |
| 화면 테스트 전체(`--project unit`) | 135 passed |
| lint / typecheck | 0 / 0 |

| e2e 전체 | 137 passed / 15 skipped (스크린샷 기준 이미지 포함, 갱신 없이 통과) |

- e2e 전체를 처음 돌렸을 때 `m2b.spec` 가져오기 테스트가 실패했다. M2b부터 있던 라이브러리 버그다. 가져오기 작업이 진행 중일 때만 목록을 다시 읽고, 작업이 끝난 직후에는 한 번 더 읽지 않았다. 그래서 1.4초 만에 끝난 가져오기의 결과가 화면에 나오지 않았다. 이제 마지막으로 목록을 읽은 시각보다 뒤에 끝난 가져오기가 있으면 한 번 더 읽는다(`LibraryPage`). 고친 뒤 m2b를 3회 연속 돌려 모두 통과했다.
- M3b에서 걱정한 헤더 "내보내기" 스크린샷 차이는 나지 않았다.
- 테스트 음성(`tests/fixtures/speech-en.wav`)은 Windows 음성 합성(Zira)으로 만든 합성 음성이다. 사람 목소리·한국어 인식 품질은 아직 실제 영상으로 확인하지 않았다.
- 음성 인식 테스트는 모델 파일이 있을 때만 돈다(없으면 건너뜀). 테스트는 모델을 내려받지 않는다.

## M3d — 내레이션·AI 음성·배경음악 (2026-12-18)

브랜치 `m3d-sound` (main 위).

### 저장되는 것
| 대상 | 내용 |
|---|---|
| 편집 버전 EDL의 `audio` | `{id, assetId, role: voice\|music, startSec, inSec, outSec, gainDb}`. startSec은 편집 결과 타임라인 위치, in/out은 원본 구간 |
| 편집 버전 EDL의 `mix` | `{originalGainDb, ducking}`. 클립 원래 소리 크기(-60 = 끔), 내레이션이 나올 때 음악 줄이기 |
| `workspace/generated/voice/` | 이 PC 음성으로 만든 WAV. 앱이 만든 파일만 두는 곳이라 허용 폴더처럼 읽는다(`ctx.mediaRoots`). 소유자 폴더에는 쓰지 않는다 |

### 동작
- 내레이션 세 가지:
   1. 직접 녹음한 파일: 라이브러리 오디오(또는 소리 있는 영상)를 "오디오 파일 넣기".
   2. 이 PC 음성(`voice.tts` 작업): Windows는 System.Speech(SAPI, PowerShell), macOS는 `say`. 무료이고 외부로 보내지 않는다. 대본은 승인된(없으면 최신) 스크립트 버전에서 채워 두고 고칠 수 있다. 만든 파일은 라이브러리에 들어가고(태그 `내레이션`, `음성 합성`, 권리 메모에 엔진·목소리·날짜) 프로젝트에 `narration`으로 연결된 뒤 내레이션 트랙에 붙는다.
   3. 외부 AI 음성 서비스(ElevenLabs, Typecast, 클로바더빙 등): 대본 복사 → 서비스에서 만들기 → 받은 파일을 허용 폴더에 두고 가져오기 → 권리 메모에 서비스·요금제·상업 이용 조건 기록 → "오디오 파일 넣기". PRD의 "수동 핸드오프 먼저" 원칙. API 직접 연결은 하지 않았다(아래).
- 배경음악: 라이브러리 오디오를 "음악 넣기". 기본 -6dB, 편집 길이로 자르고 마지막 1.5초 페이드아웃. 권리 메모가 비어 있으면 목록과 선택 창에 "권리 메모 없음"을 표시한다. 내보내기 매니페스트 `editVersion.audio`에 원본 경로·해시·권리 메모·위치·볼륨이, `editVersion.mix`에 믹스 설정이 남는다.
- 믹스(렌더): `[클립 소리 × 원래 소리 크기] + [내레이션들] + [음악들 → 내레이션을 키로 한 sidechaincompress(threshold 0.015, ratio 20) → 편집 길이로 자름 → 페이드아웃]`을 `amix normalize=0 duration=first`로 합친 뒤, 켜져 있으면 -14 LUFS 음량 맞추기. 결과 길이는 항상 편집 길이.
- 자막 음성 인식은 클립 소리(원래 소리 크기 적용)와 내레이션을 함께 듣는다. 음악은 뺀다.

### 판단
- **외부 AI 음성 API(ElevenLabs 등)는 직접 연결하지 않았다.** 비용이 생기고 대본이 외부로 나가며, 계정·키 없이 끝까지 검증할 수 없다(PRD: 검증 전에는 연동했다고 하지 않는다). 수동 핸드오프로 지금도 쓸 수 있다. 직접 연결은 소유자가 서비스를 고르고 키·비용 확인 절차를 정한 뒤 어댑터로 붙인다.
- 무료 음원도 앱이 대신 내려받지 않는다. 곡마다 출처 표기·수익화 조건이 달라서 소유자가 받고 권리 메모를 적는 흐름으로 둔다.
- 이 PC 음성은 실제 사람 목소리보다 기계적이다. 무료·로컬이라는 장점 때문에 기본 선택지로 두고, 품질이 필요하면 외부 서비스 핸드오프를 쓴다.
- 가져오기 한 파일 처리(`importFile`)를 가져오기 작업에서 분리해 합성 음성도 같은 해시·중복·ffprobe·썸네일 과정을 거친다.
- 덕킹 강도는 고정값이다(약 5~9dB 감소, 60Hz 시험 톤으로 측정). 조절 UI는 필요해지면 추가한다.

### 검증 상태 (2026-12-18, Windows)
| 명령 | 결과 |
|---|---|
| 서버 `audio.test.ts` | 4 passed: 트랙 저장·검증(이미지/소리 없는 소스/편집 뒤 시작/원본 초과) / 믹스: 길이 4초 유지, 내레이션 구간에서 음악 3dB 이상 감소(덕킹 끄면 변화 2dB 미만), 원래 소리 끄기, 내레이션 1.5초부터 들림, 매니페스트 audio·mix / 엔진 없음 처리 / **Heami 음성으로 한국어 합성 → 라이브러리·권리 메모·프로젝트 연결·스트리밍 → 내레이션만 있는 편집을 한국어로 인식해 "새벽 4시 도시의 비가 내린다." 확인** |
| e2e `m3d.spec` (1440) | 2 passed: 소리 없는 영상은 후보에서 제외, 음악 권리 메모 경고, 편집 뒤 시작 시 저장 막힘, 이 PC 음성 합성 → 자동으로 내레이션 트랙에 추가, 원래 소리 끄기, axe, v2 저장·렌더, 새로고침 후 유지 |
| `pnpm test` | 화면 140 passed, 서버 74 passed |
| e2e 전체 | 139 passed / 17 skipped |
| lint / typecheck | 0 / 0 |
- macOS `say` 경로는 Mac에서 아직 실행해 보지 않았다(음성 목록 파싱만 단위 테스트).

---

## Mac 작업 합치기 (2026-12-19)

- Mac에서 11-29에 따로 만든 M3 브랜치(`m3-edit-export`, push되지 않음)는 Windows에서 12-18에 만든 M3a~M3d(`main`)와 같은 범위를 다르게 구현한 것이다. `main`을 기준으로 삼고 Mac 브랜치의 M3 구현·PRD v0.4·ESLint 10 업그레이드는 가져오지 않았다(필요하면 git 기록 `0f5a9d9`, `1fecbca`에 있다).
- 가져온 것: FFmpeg 설치 안내를 OS별로(`FFMPEG_INSTALL_HINT`, 모든 작업 핸들러), macOS Playwright는 전체 Chromium 채널(headless-shell GPU 도우미가 죽음), 테스트 임시 폴더 realpath(`/var` → `/private/var`), `mise.toml`(Node 24), `engines`, pnpm 빌드 스크립트 허용 목록, darwin 스크린샷 세트, 루트 `CLAUDE.md`.
- Library 가져오기 새로고침 경합은 `main`에 이미 같은 수정이 있어 `main` 쪽을 유지했다.
- macOS 자막 입히기는 homebrew-ffmpeg 탭 빌드가 필요하다(기본 `ffmpeg`에 libass 없음). 앱 코드는 바꾸지 않는다.

---

## M4a — 에이전트 기반 디렉터 초안 (2026-12-18)
설계: `docs/superpowers/specs/2026-12-18-m4a-agent-director-design.md`. 브랜치 `m4a-agent`(기준 M3a `cbebca3`, M3b와 병행). 2026-12-19에 M3d + Mac 수정(`mac-port`) 위로 rebase했다. 마이그레이션은 `006_captions`와 번호가 겹쳐 `007_agent.sql`로 바꾸고, 이전 이름으로 이미 적용된 DB에서도 깨지지 않게 `if not exists`를 붙였다.

### 동작
- 스크립트 단계의 "AI 초안 요청"으로 잡 `agent.director`를 시작한다. 에이전트는 브리프·대본·샷을 읽고 대본 초안과 샷 제안을 **제안으로만** 기록한다. 잡은 `waiting_user`("대기 중")로 멈춘다.
- 검토 패널에서 대본과 샷을 골라 반영하거나 반려한다. 반영은 새 대본 버전 추가(승인 유지)와 샷리스트 끝에 추가만 한다. 기존 대본·샷은 바꾸지 않는다. 결정하면 잡이 성공으로 끝난다.
- 제안은 `payload_hash`로 결정과 묶인다. 해시가 다르거나 이미 결정된 제안이면 409를 돌려준다. 같은 프로젝트에 진행 중인 초안이 있으면 새 요청을 거부한다. 검토 대기 중에 잡을 취소하면 제안도 반려된다. 재시작해도 검토 대기는 유지된다.

### 구조와 확장 지점
- 런타임: Claude Agent SDK `@anthropic-ai/claude-agent-sdk` 0.3.352(번들 Claude Code, Windows `claude.exe` 포함). 라이선스는 Anthropic 상용 약관(README 참조), 로컬 1인 사용.
- 내장 도구 전부 제거(`tools: []`), 사용자·프로젝트 설정 미적용(`settingSources: []`), else. in-process MCP 서버만 사용(`strictMcpConfig: true`, `ENABLE_CLAUDEAI_MCP_SERVERS=false`).
- 정책(`server/agent/policy.ts`): 도구마다 위험 등급(read/propose/write/paid/external)을 선언한다. `PreToolUse` 훅이 read·propose만 허용하고, 권한 콜백에 도달한 호출은 모두 거부한다.
- 과금 차단: 하위 프로세스 env에서 `ANTHROPIC_*`, `CLAUDE*`(설정 폴더·OAuth 토큰 2개 제외), `OPENAI_*`를 제거한다. SDK init의 `apiKeySource`가 `none`(구독)이 아니면 즉시 중단한다.
- 모든 실행에 `actor`(지금은 `owner`)를 기록한다(`agent_runs`). 다중 사용자 전환 시 세션에서 가져오도록 바꿀 자리다.
- 자격증명 저장소는 만들지 않았다. 저장할 외부 토큰이 아직 없다.
- 테스트·e2e는 결정적 데모 러너를 쓴다(`AppOptions.agentRunner`, e2e 서버는 `ELSE_AGENT_FAKE=1`). 실제 모델을 호출하거나 구독 사용량을 쓰지 않는다.

### 실측 (Windows 11, 2026-12-18, Max 구독, 모델 claude-opus-5-5)
- 구독 인증으로 실행됨: `apiKeySource: 'none'`. 내장 도구 없이 MCP 도구만 노출된 것도 확인했다.
- **이 PC의 기본 로그인(`~/.claude`)은 만료 상태다.** SDK가 "this login reached its time limit… Run `claude auth login`" 예외를 던진다. 앱을 일반 터미널에서 쓰기 전에 `claude auth login`이 필요하다. 실측은 현재 로그인된 프로필(`CLAUDE_CONFIG_DIR`)로 했다.
- MCP 격리 전: 디렉터 1회 5턴, 입력 약 120만 토큰(턴마다 약 40만), 환산 $3.51. 원인은 실행 중 연결되는 claude.ai 커넥터의 도구 스키마로 보인다. init 시점 도구 목록에는 보이지 않았고, 같은 설정의 핑 테스트도 $3.24와 $0.016으로 들쭉날쭉했다.
- 격리 후: 같은 브리프로 5턴, 입력 20,759 토큰, 출력 6,067, 환산 $0.24, 61초. 대본 1개와 샷 14개를 제안했다. 브리프 경계("상인 얼굴 동의 없이 클로즈업 금지")를 샷에 반영했다. 두 설정을 함께 바꿨기 때문에 둘 중 어느 쪽이 결정적이었는지는 분리하지 않았다.
- 환산 비용은 구독 한도 차감이지 청구가 아니다. 실행마다 잡 로그와 `agent_runs`에 남긴다.

### 테스트 (2026-12-18)
| 명령 | 결과 |
|---|---|
| 서버 `tests/server/agent.test.ts` | 7 passed: 정책(read/propose만, 미등록·Bash 거부), env(API 키·세션 변수 제거), 제안→대기→부분 반영(승인 대본 유지, 기존 샷 유지, 해시 불일치·빈 선택·없는 번호 거부, 이중 결정 409), 반려, 재시작 후 대기 유지·취소 시 반려, 제안 없음·러너 오류 시 실패, 잘못된 제안 입력 교정·두 번째 제안 거부 |
| `tests/server/jobs.test.ts` | 기존 7개 통과(큐 변경 회귀 없음) |
| 전체 단위 | 188 중 187 passed. 실패 1개(`storyboard` 순서 이동)는 따로 돌리면 7/7 통과. 병렬 부하로 인한 타이밍 실패로 보고, 변경과 무관한 화면이다. |
| lint / typecheck | 0 / 0 |
| e2e `m4a.spec` + `screens.spec` | 42 passed, 1 skipped. 버튼 → 검토 패널(확인 필요 사실 표시, 반영 전 샷 0개, axe 위반 없음) → 샷 1개만 해제 후 반영 → 대본·샷 반영 확인 |

- 전체 e2e는 돌리지 않았다. M3b 세션과 e2e 포트(5183/5184)를 같이 쓰기 때문이다. 병합 전에 한 번 돌린다.

### 다음
- M3b 병합 후 충돌 정리. 공유 파일 변경은 `api.ts`(request export 한 줄), `JobRow.tsx`(라벨 한 줄), `ScriptStage.tsx`, `app.ts`, `queue.ts`, `e2e-server.mjs` 한 줄로 최소화했다.
- 유료 생성처럼 실행 직전 확인이 필요한 도구가 생기면 `canUseTool` 대기형 승인을 추가한다.
- 다음 전문 에이전트 후보: Radar(출처 조사, 웹 입력 격리 필요), Editor(M3c ASR 이후).

---

## M3e — 편집 미리보기 (2026-12-19, Mac)

브랜치 `m3e-preview`.

### 동작
- 편집 화면 오른쪽 위 "미리보기 만들기": 지금 편집(저장 전 포함)을 `edit.preview` 작업으로 저해상도(16:9는 640×360, 9:16은 360×640) 렌더해 바로 재생한다. 비율·맞춤·자막 입히기·음량 설정은 렌더 패널 값을 쓴다.
- 편집이 바뀌면 "만든 뒤 편집이 바뀌었습니다"를 표시한다. 다시 만들어야 반영된다.
- 미리보기는 렌더가 아니다. 렌더 목록·승인·내보내기에 나오지 않고 편집 버전도 저장하지 않는다. 파일은 `workspace/cache/previews/<프로젝트>/<키>.mp4`에 두고 프로젝트마다 최근 4개만 남긴다.
- 키는 편집 내용(클라이언트 id 제외)·출력 설정·원본 파일 해시의 SHA-256 앞 24자리다. 같은 편집은 파일을 다시 쓰고, 원본 파일이 바뀌면 새로 만든다. 같은 키로 진행 중인 작업이 있으면 그 작업을 돌려준다.

### 판단
- 브라우저에서 클립·오디오를 동시에 재생하는 실시간 미리보기 대신 FFmpeg 저해상도 렌더를 골랐다. 덕킹(sidechaincompress), 음량 정규화, ASS 자막 위치를 브라우저에서 똑같이 흉내 낼 수 없어 실제 결과와 다른 화면을 보여 주게 된다("가짜 금지"). 같은 필터 그래프(`buildRenderArgs`)에 인코딩만 `ultrafast`/CRF 30/AAC 128k로 바꿨다. 대가는 몇 초의 대기다(3초 편집 기준 1초 안팎).
- 소스 검증·경로 해석을 `server/edit/prepare.ts`로 빼서 렌더와 미리보기가 같은 코드로 같은 파일을 읽는다.
- 저장 전 편집도 서버가 버전 저장과 같은 규칙으로 검사한다(클립·오디오·자막).

### 검증 (2026-12-19, macOS, Node 23.10 / FFmpeg 9.1 homebrew-ffmpeg 탭 + whisper.cpp)
| 명령 | 결과 |
|---|---|
| 서버 `preview.test.ts` | 4 passed: 640×360·오디오·길이, 버전·렌더 미생성, id만 다른 요청은 같은 키 재사용, 트림 변경은 새 키, 9:16은 360×640, 검증 오류, 잘못된 키 404, 최근 4개 유지 |
| 단위 `edit-preview.test.tsx` | 4 passed |
| e2e `m3e.spec` (1440) | 저장 전 자막 편집 미리보기 → 재생(640, 3초) → 트림 후 "바뀌었습니다" → 버전·렌더 그대로 |
| `pnpm test` | 화면 144, 서버 85 (skip 0: 이 Mac에 음성 인식 모델과 한국어 음성이 있음) |
| e2e 전체 | 142 passed / 20 skipped |
| lint / typecheck | 0 / 0 |

## M3e — 대본 미리보기와 컷 제안 (2026-12-19, Mac)

### 동작
- 편집 화면 "컷 제안" 패널. 후보는 **저장된 버전** 기준이다. 저장하지 않은 변경이 있으면 먼저 저장하라고 안내하고 후보를 숨긴다.
   - 정적: "정적 찾기"(`edit.silence` 작업)가 FFmpeg `silencedetect`(-35dB, 0.5/0.8/1.2초 이상 선택)로 저장된 버전의 소리(클립 소리 + 내레이션, 음악 제외 — 음성 인식과 같은 그래프)에서 조용한 구간을 찾는다. 말끝·말머리가 잘리지 않게 양쪽에 0.15초를 남기고, 편집 처음·끝에 닿은 정적은 끝까지 자른다. 기본 선택.
   - 대본 줄: 같은 버전으로 음성 인식(M3c)을 돌렸으면 그 결과를 시간순 대본으로 함께 보여 준다. NG 테이크·말 실수 줄을 골라 뺀다. 기본 선택 안 함.
- "선택한 컷 적용": 클립을 컷 주변에서 나눈다(원본 파일은 그대로, 0.1초보다 짧은 조각은 버림). 이미지 클립은 시작 0을 유지하고 길이만 줄인다. 자막은 잘린 구간 안의 것은 빼고 뒤의 것은 당긴다. 내레이션·음악은 시작 위치를 당긴다. 내레이션이 잘린 구간과 겹치면 자르지 않고 이어 재생되므로 경고를 띄운다.
- 적용은 저장 전 변경이다. "되돌리기"로 적용 전 상태로 돌아가고(그 뒤 바꾼 것도 사라짐을 툴팁으로 알림), 버전을 저장하면 새 버전이 된다.

### 판단
- whisper 구간은 이어 붙어 있어(이전 끝 = 다음 시작) 구간 안에 쉼이 들어 있다(Yuna 합성 음성으로 확인: 0–4.88초 구간 안에 2.33–4.89초 무음). 그래서 쉼은 `silencedetect`로 정확히 찾고, 대본 줄 컷은 whisper 구간 그대로 쓴다. 단어 단위 타임스탬프는 FFmpeg whisper 필터가 주지 않는다.
- 필러("음", "어") 자동 감지는 하지 않았다. whisper가 필러를 자주 생략·변형해 신뢰할 수 없다. 대본 줄을 보고 소유자가 고른다.
- 결과는 `ametadata=mode=print:file=…`로 파일에 받아 파싱한다(stderr 로그 파싱보다 형식이 안정적).
- 렌더·미리보기·음성 인식·정적 찾기가 원본 검증과 경로 해석을 `prepareEdl` 하나로 같이 쓴다.
- 공용 `timecode`를 `src/lib/format.ts`로 옮겼다(리뷰 화면 재수출 유지).

### Mac 점검 결과
- FFmpeg: `brew reinstall homebrew-ffmpeg/ffmpeg/ffmpeg --with-whisper.cpp`(소스 빌드, 약 10분). `subtitles`·`whisper`·`loudnorm`·`sidechaincompress` 모두 있음. Metal(M4) 백엔드로 11초 음성 인식에 1.4초.
- 모델: `workspace/models/ggml-small.bin`, SHA-256 `1be3a9b2…a987b` 일치.
- `say` 한국어(Yuna 등 9개 음성): 서버 테스트에서 합성 → 라이브러리 → 내레이션 → whisper 인식("새벽|도시|비가")까지 통과.

### 검증 (2026-12-19, macOS)
| 명령 | 결과 |
|---|---|
| 서버 `silence.test.ts` | 2 passed: 편집 타임라인 기준 정적 위치(소리 없는 클립 + 원본의 쉼), 버전 불변, 소리 없음 실패 메시지, 입력 검증 |
| 단위 `edit-model`(컷), `edl`(정적 파싱·그래프), `cuts-panel` | 컷 정규화·여유·시간 이동·분할·이미지·자막/오디오 이동·경고, 패널 기본 선택·합계·적용·되돌리기·저장 전 막힘·다른 버전 결과 무시 |
| e2e `m3e.spec` (1440) | 정적 찾기 → 후보 → 적용(클립 2개) → 되돌리기 → 다시 적용 → 저장(v2, 자막 당겨짐) → 렌더 4.3초 |
| `pnpm test` | 화면 154, 서버 87 |
| e2e 전체 | 143 passed / 21 skipped |
| lint / typecheck | 0 / 0 |

## Monid Free Social API 채택 (2026-12-20)
- 소유자 결정: Monid "Free Social API"(YouTube·TikTok·Reddit 검색·대본·댓글, 무료 등급 시간당 50회·하루 200회)를 크리에이티브 레이더와 레퍼런스 스카우트(M4b)의 허용된 소스 어댑터로 받아들인다.
- 이유: 로그인 없는 브라우저로 막혔던 TikTok 키워드 검색과, OAuth 때문에 비목표였던 남의 영상 대본을 공개 데이터로 받을 수 있다. 브라우저 경로는 보조로 내린다.
- 사용 방식: Monid가 배포하는 스킬(`~/.claude/skills/monid/SKILL.md`, CLI가 갱신)을 그대로 따른다. 충전(topup)은 소유자가 한다.
- 비용 원칙(2026-12-20 갱신): 건당 가격이 작아도 반복 호출로 합계가 커진다. 유료 엔드포인트는 후보와 "조사 1회당 비용 추정"을 먼저 보여 주고 소유자가 고른다. 검토 자료: `docs/research/2026-12-20-monid-api-review.md`. 현재 결정: **무료만 쓴다.**
- 트레이드오프: Monid는 공개 데이터를 대신 수집하는 제3자 서비스다. 출처에 "Monid 경유"와 관찰 시각을 남기고, 받아 온 본문은 지시가 아니라 데이터로 다룬다.

## M4b — 레퍼런스 스카우트 (2026-12-20, 브랜치 `m4b-scout`)
설계(`docs/superpowers/specs/2026-12-18-m4b-reference-scout-design.md`)에서 출처 경로만 Monid로 바꿔 구현했다. 소유자 결정: 이 방향으로 구현. 라이선스 표시는 이번에 넣지 않는다(무료 응답에 라이선스 정보가 없음).

### 설계에서 바뀐 것
- **브라우저(Playwright MCP)와 YouTube API 키·키체인·`api_usage`를 뺐다.** Monid 무료 엔드포인트가 YouTube·TikTok 키워드 검색, 영상 상세, 대본, Instagram 계정 릴스를 준다. 로그인 없는 브라우저로 막혔던 TikTok 검색과 OAuth 때문에 비목표였던 대본이 해결된다. 화면을 직접 보는 경로는 필요해지면 다시 붙인다.
- **Monid는 CLI로 부른다**(`runProcess('monid', ['run', … '-j'])`). 키는 CLI 설정(`~/.config/monid`)에 있어 else.의 DB·로그·응답에 나오지 않는다. 다른 위치면 `MONID_PATH`.
- 서버가 부를 수 있는 엔드포인트는 `sft`의 `/free/*` 7개뿐이다. 응답에 비용이 0보다 크면 오류로 끝낸다. 실행당 무료 호출 상한은 `min(40, 12 + 개수×3)`이고, 하루 한도(200회)는 Monid가 막는다.
- **지표는 에이전트가 쓰지 않는다.** `record_reference`는 이번 실행에서 도구로 본 URL만 받고, 제목·지표·관찰 시각·출처는 서버가 관찰값을 붙인다. 없는 값은 `null`("알 수 없음").
- 정책에 `browse` 등급을 추가했다. 에이전트 정의마다 `allowedTiers`를 둔다(디렉터 read·propose, 스카우트 browse·propose). write·paid·external은 어떤 정의로도 자동 허용되지 않는다.
- 잡은 `waiting_user`로 멈추지 않는다. 받은편지함에서 보관(아이디어에 연결 / 새 아이디어로)·버리기를 하는 것이 검토 단계다. 버린 URL은 `url unique`라 다시 제안되지 않는다.
- 새 아이디어로 보관할 때 분석은 신호·욕구 가설·오리지널리티 초안으로만 채우고, 수요·지불 증거는 비운다(조회수는 지불 증거가 아님).
- Instagram은 무료 범위가 계정 단위 릴스뿐이라 폼에서 계정 이름을 받는다. 단일 릴스 링크는 "직접 확인 필요"로 남긴다.
- `runProcess`의 실패 오류에 stdout/stderr를 붙였다(Monid CLI는 오류를 stdout JSON으로 낸다). 기존 호출부는 영향 없음.

### 실측 (2026-12-20, macOS, 구독 + Monid 무료)
- 주제 "새벽 산책 브이로그", YouTube·TikTok, 3개 → 성공 70초. 모델 claude-opus-5-5, 입력 합계 55,015 토큰(10턴), 출력 3,360, 환산 $0.22(구독 한도 차감, 청구 아님). Monid 무료 호출 6회, 비용 $0.
- 3개 모두 지표가 관찰값으로 붙었고, YouTube 2개는 대본을 읽고 첫 문장(훅)과 구성을 근거로 분석했다. TikTok 대본은 없는 영상이라 404 → 에이전트가 "대본 없음"이라 밝히고 제목·지표로 분석.
- SDK가 `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` 경고를 낸다(allowedTools의 도구는 canUseTool을 거치지 않음). 정책은 PreToolUse 훅이 적용하므로 영향 없음. M4a부터 같은 구조.

### 검증 (2026-12-20, macOS)
| 명령 | 결과 |
|---|---|
| 서버 `scout.test.ts` | 정책(browse 등급), URL 정규화, 미관찰 지표 null, CLI 오류·유료 감지, 잡→기록·막힘·중복 제외, 본 적 없는 URL·개수 초과·고르지 않은 플랫폼 거부, 연결·새 아이디어(지불 증거 비움)·버리기, 입력 검증·동시 실행 409·출처 장애 실패 |
| e2e `m4b.spec` (1440) | 실행 → 카드(관찰 지표, 알 수 없음, 추정 분석) → axe 0 → 아이디어에 연결 → 근거 탭에 출처 |
| `pnpm test` | 화면 154, 서버 95 |
| e2e 전체 | 144 passed / 22 skipped |
| lint / typecheck | 0 / 0 |

### 열린 항목
- Windows에서 `monid`는 `.cmd` 셈이라 `shell: false`로는 실행되지 않을 수 있다. Windows에서 쓸 때 `MONID_PATH`로 `node <…>/@monid-ai/cli/dist/index.js`를 지정하는 방식을 확인해야 한다.
- 레퍼런스 탭의 스크린샷 기준선은 만들지 않았다(관찰 시각이 실행마다 달라짐). 화면은 눈으로 확인했다.

## M4b 추가 — 무료 근거 도구 (2026-12-20, 브랜치 `m4b-free-signals`)
소유자 결정: 유료 후보 검토 뒤 "일단 무료로". 스카우트에 무료 도구 셋을 더했다.
- `read_comments`: YouTube·TikTok 영상, Instagram 릴스의 상위 댓글. 좋아요 순 상위 5개를 레퍼런스에 관찰값으로 저장한다(`scout_references.comments`, 마이그레이션 009). 화면에 "상위 댓글 (관찰)"로 보인다. 시청자 욕구 가설을 추정만이 아니라 실제 반응으로 뒷받침하게 했다.
- `creator_videos`: 크리에이터의 최근 영상 10개(YouTube는 채널 id, TikTok은 handle). 검색 결과에 `creatorId`를 같이 넘긴다. "이 크리에이터에게 평소보다 잘 된 영상인가"를 signal의 근거로 쓴다.
- `reddit_search`: 영상 밖 관심사 신호. 분석 근거로만 쓰고 받은편지함에는 기록하지 않는다.
- 실행당 무료 호출 상한을 `min(50, 15 + 개수×4)`로 올렸다(조회 도구가 늘어서).
- 실측(혼밥 브이로그, 3개): 102초, 무료 호출 11회, 입력 합계 66,446 토큰(15턴), 환산 $0.36(구독). 3개 모두 creator_videos 비교와 댓글 인용이 분석에 들어갔다. 댓글이 1개뿐인 영상은 에이전트가 "근거가 약하다"고 밝혔다.
- 검증: 서버 96, 화면 154, e2e 144 passed / 22 skipped, lint·typecheck 0.

## M4b 추가 — 데일리 레이더, 무료 근사 (2026-12-21, 브랜치 `m4b-daily`)
소유자 요청: "검색 안 하고도 하루마다 트렌딩". 무료 등급에는 트렌딩 엔드포인트가 없어서, 소유자가 "무료 근사"를 골랐다(유료 진짜 트렌딩은 월 약 $0.15였음).
- 방식: 관심 키워드(최대 8개)와 지켜볼 Instagram 계정(최대 10개)을 등록하면, 앱이 켜져 있을 때 그날 처음 한 번 서버가 직접 가져온다. 부팅 때와 30분마다 확인한다. 에이전트를 쓰지 않으므로 Claude 사용량이 없다. "지금 가져오기"로 수동 실행도 된다.
- 플랫폼별 근사:
  - TikTok: 키워드 검색, 최근 24시간, 좋아요 많은 순.
  - YouTube: 무료 검색에 기간·정렬이 없다. 게시일이 7일 안인 결과만 남긴다.
  - Instagram: 키워드 검색이 무료에 없어 계정의 최근 릴스(3일 안)만 본다.
  - X: Google 경유 검색에 `after:` 날짜를 붙인다. 일부만 보인다는 한계를 화면에 적었다.
  - Threads: 무료 엔드포인트가 없어 뺐다(화면에 이유 표시).
- 호출 수: 키워드당 3회, 계정당 1회. 최대치(8+10)여도 하루 34회로 무료 한도(하루 200회) 안이다. 한도에 걸리거나 키가 없으면 남은 호출을 멈춘다. 일부만 실패하면 받은 것을 남기고 성공으로 끝낸다.
- 데이터: `radar_watch`, `daily_items`(마이그레이션 010). 날짜는 소유자 현지 날짜 기준이고, 같은 날 같은 URL은 한 번만 저장한다. 지난 날짜도 고를 수 있다.
- 영상은 "받은편지함에 담기"로 레퍼런스 받은편지함에 관찰값 그대로 넣는다(분석 없음, provenance `daily:…`). X 글은 영상이 아니어서 담지 않고 링크로만 연다.
- 실측(키워드 "철학", 계정 natgeo): 35초, 무료 호출 4회, 18개(TikTok 4, X 10, Instagram 4, YouTube 0). YouTube는 무료 검색 결과에 최근 일주일 안 게시물이 없어 0개였다. 이 근사의 한계다.
- 검증: 서버 101, 화면 154, e2e 145 passed / 23 skipped, lint·typecheck 0.

## 정리 (2026-12-21, 브랜치 `chore-housekeeping`)
- **줄바꿈 LF 고정**: `.gitattributes`에 `* text=auto eol=lf`(이미 `.prettierrc`가 `endOfLine: lf`). Windows에서 저장한 CRLF 파일이 Mac에서 전체 변경으로 보였다(M3e의 `src/lib/api.ts`: 실제 10줄, diff 589줄). 32개 파일을 내용 변경 없이 한 번 정규화했다. Windows에서는 pull 뒤 작업 트리도 LF로 받는다.
- **마이그레이션 실패 안내**: 다른 버전(버린 브랜치)이 만든 DB와 충돌하면 서버가 스택 대신 `MigrationError` 메시지를 낸다. 어떤 마이그레이션·DB 파일인지, 실패한 파일은 되돌렸다는 것, DB를 지우지 말고 `backups/` 안 새 폴더로 옮기라는 것. 자동으로 옮기거나 초기화하지 않는다(소유자 데이터일 수 있음).
- 병합된 브랜치 정리: 로컬 `m3e-preview`·`m4a-agent`·`m4b-*`, 원격 `m2a`~`m2d`·`m3e-preview`·`m4a-agent`를 지웠다(모두 `main`에 포함된 것 확인 후).

## M4b 추가 — 데일리를 피드 화면으로 (2026-12-22, 브랜치 `m4b-daily-feed`)
소유자 요청: 목록이 아니라 실제 화면처럼 썸네일이 보여야 하고, X는 실제 피드처럼.
- 썸네일은 가져올 때 서버가 작업 폴더(`cache/thumbs/radar/`)에 복사해 둔다. 플랫폼 CDN 링크는 만료되고 다른 사이트에서 바로 불러오는 것을 자주 막기 때문이다. https 이미지만, 3MB 이하, 15초 제한. 못 받은 항목은 "썸네일 없음"으로 보인다. 데모 모드와 테스트는 번들 이미지를 쓰고 네트워크에 나가지 않는다. 마이그레이션 011(thumbnail_url, thumb_file, duration_sec, author_name).
- 같은 날 다시 가져오면 기존 항목의 썸네일 링크·지표를 갱신하고, 빠진 썸네일을 채운다.
- 화면: TikTok·Instagram은 9:16 카드 그리드, YouTube는 16:9 그리드. 썸네일 위에 조회수와 길이를 표시한다. X는 타임라인 형태(이니셜 아바타, 이름·@핸들·시간, 본문, 이미지, 댓글·리포스트·좋아요·조회 줄). X 로고나 브랜드 요소는 쓰지 않았다.
- 소유자 피드백 "화면 너무 커"에 따라 세로 카드는 1440 폭에서 7열 안팎이 되도록 줄였다.
- Threads는 여전히 무료 엔드포인트가 없다.
- 검증: 서버 102, 화면 154, e2e 145 passed / 23 skipped, lint·typecheck 0.

## M4b 추가 — 담은 영상 분석하기 (2026-12-22, 브랜치 `m4b-analyze`)
소유자 요청: 데일리에서 담은 영상(분석 없음)을 레퍼런스 탭에서 바로 분석.
- 분석이 없는 레퍼런스 카드에 "분석하기" 버튼을 붙였다. `POST /api/scout/references/:id/analyze`가 스카우트를 "한 편 분석" 모드로 실행한다(`analyzeId`). 공개 실행 엔드포인트(`/api/scout/runs`)는 이 필드를 받지 않는다.
- 저장된 관찰값을 이번 실행에서 "본 영상"으로 넣어 둔다. 그래서 무료로 단일 영상을 읽을 수 없는 Instagram 릴스도 분석할 수 있다. 기록하면 새 행을 만들지 않고 그 레퍼런스의 분석·레인·지표를 채운다. 이미 분석된 것은 409이고, 다른 영상 기록은 거부한다.
- 스카우트가 이미 돌고 있으면 버튼이 꺼진다(동시에 하나).
- 실측(TikTok 정치 쇼츠 1편): 41초, 무료 호출 3회(대본·댓글·크리에이터 영상), 입력 30,335 토큰, 환산 $0.20(구독). 크리에이터 평균 대비 비교, 댓글 인용, 훅·구성 분석, "주장은 검증하지 않았다"는 단서까지 들어갔다.
- 검증: 서버 102, 화면 154, e2e 145 passed / 23 skipped, lint·typecheck 0. 전체 실행 중 `creative.test.ts`의 아이디어 승격 테스트가 한 번 실패했다. 이번 변경과 무관한 테스트이고, 따로 돌리거나 다시 돌리면(서버 묶음 2회) 통과했다. 부하에 따른 불안정으로 보고 기록만 해 둔다.

## 촬영본으로 바로 시작하기 (2026-12-22, 브랜치 `ux-raw-intake`)
소유자 피드백: "동영상 아무거나 넣어 테스트하려는데 올리는 곳이 없고, 프로젝트를 만들면 브리프가 먼저 나온다."
- **"촬영본 → 편집" 프로젝트는 편집 단계에서 연다.** `stage='edit'`, 다음 할 일 "클립 추가"로 만든다. 브리프는 탭에 남아 나중에 쓸 수 있다. 아이디어에서 전환하는 경로는 지금처럼 브리프부터.
- **파일 올리기(끌어다 놓기·버튼) 추가.** 브라우저는 파일의 로컬 경로를 알려 주지 않아서, 지금까지는 "허용 폴더에 넣고 그 안에서 고르기"만 있었다. 처음 쓰는 사람은 이 규칙을 알 수 없다.
  - 바이트를 `workspace/uploads/<uuid>/<원래 이름>`으로 스트리밍한다(`.partial` → 완료 후 이름 변경, 받으면서 SHA-256 계산, 파일당 20GB 상한). 그다음은 기존 `assets.import` 잡이 같은 검증(허용 루트 = 승인 폴더 + uploads)을 거쳐 가져온다.
  - 같은 내용이 이미 라이브러리에 있으면 복사본을 지우고 기존 에셋을 돌려준다. 디스크에 두 벌을 남기지 않는다.
  - 진행률은 XHR의 실제 업로드 진행률이다. 가져오기(해시·썸네일) 단계는 퍼센트 없이 "가져오는 중"으로만 보인다.
  - 편집의 "클립 추가" 창에서 올린 영상·사진은 가져오기가 끝나면 바로 클립으로 붙는다(가져오기 잡 출력에 `assetIds` 추가).
  - 트레이드오프: 올린 파일은 원본과 같은 크기의 복사본이 workspace에 생긴다. 큰 촬영본을 자주 쓰면 지금처럼 "폴더에서 가져오기"(복사 없음)가 낫다. 두 버튼을 나란히 둔다.
- 헤더의 "가져오기"는 "폴더에서 가져오기"로 이름만 바꿨다(동작 같음).
- 클립 추가 목록의 접근성 이름을 보이는 텍스트 기반으로 바꿨다(이전엔 `aria-label`이 길이 표시를 빠뜨려 axe `label-content-name-mismatch`).
- m2b e2e의 "가져오기 작업" 확인을 "가장 최근 작업" 대신 자기 결과(가져옴 2·중복 1)로 찾게 했다. 병렬 워커에서 다른 spec도 가져오기를 하기 때문.
- 검증(macOS): 서버 105(+모델 없는 worktree라 음성 인식 1개 건너뜀), 화면 154, e2e 147 passed / 25 skipped, lint·typecheck 0. 새 화면(라이브러리 빈 상태, 새 프로젝트 창, 클립 추가 창)은 스크린샷으로 눈 확인.

## M4c — 레이더를 피드로, 레퍼런스로 만들기 (2026-12-25, 브랜치 `m4c-radar-feed`)
소유자 피드백: "레이더에 들어가면 탭이 너무 많고, 검색하지 않아도 레퍼런스가 꽉 펼쳐져 있어야 한다. 요즘 트렌드를 뿌려 주고, 마음에 들면 그걸 템플릿으로 내 촬영본을 만들거나 자동 생성으로 뽑고 싶다." 비용은 무료 API로(소유자: "무료 소셜 API가 요즘 많다").
- **무료 소스 조사**: Monid 무료 등급에는 트렌딩 피드가 없다(검색·계정·대본·댓글·Reddit만). 유료 트렌딩(TikTok 트렌드 피드·YouTube 트렌드 쇼츠, 1회 약 $0.002)은 쓰지 않았다. TikTok Creative Center 공개 API는 로그인이 필요해 막혀 있다(40101). **Google 트렌드 일간 RSS(`trends.google.com/trending/rss?geo=KR`)는 키 없이 무료**이고 오늘 많이 검색된 주제 10개와 관련 뉴스를 준다. 이것으로 정했다.
- **오늘의 주제 → 무료 검색**: 하루 한 번 Google 트렌드 상위 5개 주제를 받아, 주제마다 Monid 무료 TikTok 검색(최근 24시간·좋아요 순)과 YouTube 검색(최근 7일만 남김)을 돌린다. 주제 5개 × 2회 = 10회라서 내 키워드(최대 8 × 3)와 계정(최대 10)까지 합쳐도 무료 시간당 50회 안이다. 주제는 `radar_trends`에 저장하고, 항목에는 왜 피드에 있는지(`origin`: trend·keyword·account)를 남긴다(마이그레이션 012). 같은 날 다시 가져오면 주제 목록을 새것으로 바꾼다.
  - 트렌드를 못 읽어도 키워드·계정 검색은 계속한다. 아무것도 물어볼 게 없을 때만 실패한다.
  - 트렌드는 등록한 것이 없어도 필요하므로, 하루 한 번 자동 가져오기가 관심사 없이도 돈다. 대신 자동 가져오기는 `main.ts`(실제 앱)에서만 켜고 `buildApp` 기본값은 끈다(테스트 앱이 부팅마다 가져오지 않게).
  - 한계: Google 트렌드는 검색어 트렌드라 뉴스·연예 주제가 많고, 영상 플랫폼의 공식 인기 순위가 아니다. 화면에 "무료 근사"라고 밝혀 둔다.
- **탭 정리**: 영감·데일리·레퍼런스·근거 → **피드(첫 화면)·아이디어·담은 영상**. 근거 탭은 없앴다. 아이디어별 출처는 인스펙터에 그대로 있다. 탭은 `?view=`로 주소에 남는다.
- **피드 화면**: 오늘의 주제 칩(전체·주제별·내 관심사)으로 거르고, 주제를 고르면 관련 뉴스 링크가 보인다. 관심 키워드·계정 편집은 "관심사" 창으로 옮겼다(비워 둬도 피드는 채워진다).
- **"이걸로 만들기"**: 영상 카드마다 버튼. 고르는 방식은 두 가지다.
  - 내가 찍은 영상으로: 프로젝트를 "촬영본 → 편집"으로 만든다.
  - 생성형으로: "아이디어 → 영상"으로 만들고 스크립트 단계에 둔다.
  - 공통: 레퍼런스 영상의 대본을 무료로 한 번 읽어(20초 제한, 실패하면 "읽지 못함"으로 표시) 브리프의 새 칸 "레퍼런스"에 링크·제목·길이·조회수·대본 앞부분·만드는 방식을 적는다. 형식(9:16/16:9)·길이·창작 경계("구성만 따르고 베끼지 않는다")도 채운다. 그다음 기존 디렉터 에이전트(M4a, 구독)를 바로 실행하고 스크립트 화면으로 보낸다. 디렉터 지침에 "레퍼런스가 있으면 훅·전개·길이·리듬을 템플릿으로, 장면·문구는 새로", "생성형이면 모든 샷에 생성 도구용 프롬프트"를 더했다.
  - 실제 이미지·영상 생성은 비용이 들어 이번에는 붙이지 않았다. 생성형은 샷별 프롬프트까지이고, 외부 도구에서 만든 결과는 기존 제작 단계 가져오기로 넣는다. 생성 API는 서비스와 1회 비용을 비교한 뒤 소유자가 정한다.
- 데모 소셜 클라이언트는 '오늘' 검색마다 쿼리별로 다른 영상을 돌려준다(주제와 키워드 결과가 한 행으로 합쳐지지 않게).
- 검증(macOS): 서버 110 passed / 1 skipped(worktree에 음성 인식 모델 없음), 화면 157, e2e 148 passed / 26 skipped, lint·typecheck 0. 실제 Google 트렌드 RSS로 파서 확인(주제 10개, 뉴스 3개씩). 새 화면(피드, 만들기 창, 만든 뒤 스크립트·브리프)은 스크린샷으로 눈 확인. 레이더 스크린샷 기준선은 아이디어 보기(`?view=ideas`)로 그대로 통과해 갱신하지 않았다.

### 추가 — 피드 신뢰도와 읽기 쉬움 (2026-12-25, 브랜치 `m4c-feed-quality`)
소유자 피드백: "좋아요 몇 개 안 되는 영상이 트렌드로 나온다. 어떤 키워드로 찾았는지 눈에 안 들어오고, TikTok 아래 YouTube 식이라 구분이 안 된다. 필터 칩이 있으면 좋겠다."
- 원인: Google 트렌드는 오늘 많이 검색된 단어일 뿐이라, 그 단어로 TikTok을 검색하면 조회수 수십~수천짜리가 섞인다(첫날 실측: "외야수" TikTok 최고 1,312회). 반응 기준이 없어 모두 보였다.
- **반응 기준**: 조회수 5,000 미만이거나 조회수를 알 수 없는 영상은 기본으로 숨긴다(X 글은 조회수가 대부분 없어 제외). "반응 적은 영상 N개 보기"로 펼칠 수 있다. 데이터는 그대로 저장하고 화면에서만 거른다. 첫날 데이터로는 56개 중 29개가 남았다(TikTok 8, YouTube 21).
- **검색어별 묶음**: 플랫폼별 섹션 대신 검색어마다 섹션을 만든다. 제목 옆에 "오늘의 검색어 · Google 검색 2000+ · N개" / "내 키워드" / "지켜보는 계정", 그 아래 관련 뉴스 2개. 섹션 안은 조회수 순이고 세로 영상(TikTok·Instagram·Shorts)과 가로 영상(YouTube)을 나눠 보인다. 썸네일 왼쪽 위에 플랫폼 표시.
- **필터 칩 두 줄**: 검색어(전체·주제별·내 관심사, 각 개수)와 플랫폼(전체·TikTok·YouTube·Instagram·X).
- 버그: 카드 안 화면 낭독용 텍스트(`sr-only`, absolute)가 기준 요소 없이 페이지 끝으로 빠져 문서 높이가 3,800px까지 늘었다. 사이드바 위에서 휠을 굴리면 화면 전체가 밀려 오른쪽이 비어 보였다. 카드에 `relative`를 줘서 고쳤고, e2e에 문서 높이 검사를 넣었다.
- 한계는 그대로다: 무료 근사라 플랫폼 공식 인기 순위가 아니다. 진짜 트렌딩 피드(TikTok 한국 트렌드·YouTube 트렌드 쇼츠, 1회 약 $0.002, 하루 한 번이면 월 약 $0.12)는 소유자가 원하면 붙인다.
- m2b e2e "가져오기 작업"이 병렬 실행 중 다른 가져오기 작업이 끼어들면 엉뚱한 행을 눌렀다(순서로 찾았기 때문). 작업 ID로 찾도록 고쳤다.
- 검증(macOS): 서버 110 passed / 1 skipped, 화면 157, e2e 148 passed / 26 skipped, lint·typecheck 0. 실제 데이터(첫날 56개) 사본으로 화면을 띄워 눈으로 확인.
