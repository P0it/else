# else.

Personal Creative OS · Imagine otherwise.

개인용 로컬 창작·사업 운영 앱. 현재 단계는 **M3d** (M2 전체 + 편집 버전·FFmpeg 렌더·MP4, 리뷰·승인·내보내기, 자막·음량 정규화, 내레이션·AI 음성·배경음악). 다른 PC에서 이어갈 때는 `docs/HANDOFF.md`.

## 요구 사항
- Node 24+, pnpm 10+
- FFmpeg/ffprobe (가져오기·썸네일·렌더) — `winget install Gyan.FFmpeg`

## 실행
```bash
pnpm install
pnpm exec playwright install chromium
pnpm dev            # 웹 http://127.0.0.1:5173 + 로컬 API 127.0.0.1:5174 · 갤러리: /gallery
```

## 데이터 위치
- 작업 폴더: 프로젝트 안 `workspace/` (DB `else.db`, `cache/`, `renders/`, `exports/`, `backups/`, `logs/`, git 제외). `ELSE_WORKSPACE`로 변경.
- 원본 파일은 제자리 참조하며 복사·이동·삭제하지 않습니다.
- 허용 폴더는 설정 화면에서 관리합니다. 앱은 허용 폴더 밖의 파일을 읽지 않습니다.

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
