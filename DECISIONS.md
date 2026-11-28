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
