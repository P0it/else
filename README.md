# else.

Personal Creative OS · Imagine otherwise.

개인용 로컬 창작·사업 운영 앱. 현재 단계는 **M1b: 고정 데이터 화면 프로토타입** (승인 대기). M1a 디자인 기반은 승인됨. 백엔드는 M2부터.

## 요구 사항
- Node 24+, pnpm 10+
- (M3부터) FFmpeg/ffprobe — `winget install Gyan.FFmpeg`

## 실행
```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev            # http://127.0.0.1:5173  · 컴포넌트 갤러리: /gallery
```

## 검증
```bash
pnpm check          # typecheck + lint + unit(Vitest) + e2e(Playwright 1440×900, 1280×800)
pnpm screenshots    # docs/screenshots/m1a 재생성 (dev 서버 필요)
```
스크린샷 베이스라인(`tests/e2e/__screenshots__`)은 승인된 디자인 변경 후에만 `pnpm test:e2e:update`로 갱신한다.

## 디자인 시스템 규칙
- 토큰 단일 소스: `src/design/tokens.ts` → `pnpm tokens` → `src/design/tokens.css`
- 기능 코드(`src/features`, `src/patterns`, `src/layouts`, `src/brand`, `src/app`)는 원시 색, 임의 시각값(`text-[13px]`, `bg-[#…]`, `rounded-[…]`, `shadow-[…]`), 원시 팔레트(`bg-violet-500`), inline 색 스타일을 쓸 수 없다. `pnpm lint`가 막는다.
- `src/ui`는 Circle(MIT) vendoring. 수정은 `src/ui/NOTICE.md`에 기록한다.
- 로고는 `BrandLogo` 컴포넌트만 사용한다.

## 문서
- `DECISIONS.md` — 분석 출처, 결정, 재사용 범위, 테스트 결과, 미해결 문제
- `docs/audit/circle/` — Circle 데모 실측(JSON + 스크린샷)
- `docs/screenshots/m1a/`, `docs/screenshots/m1b/` — 승인용 스크린샷
- `scripts/gen-demo-media.mjs` — FFmpeg로 데모 미디어 재생성
- `else-handoff-v03/` — 원본 핸드오프(PRD, DESIGN, BRAND 등)
