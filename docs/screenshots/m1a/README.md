# M1a 승인용 스크린샷

`pnpm screenshots`로 생성 (dev 서버 실행 중, Chromium, DSF 1, reduced motion). 모든 데이터는 데모다.

| 파일 | 확인할 것 |
|---|---|
| `shell-today-{dark,light}-{1440x900,1280x800}.png` | 앱 셸: 사이드바 244px, 콘텐츠 컨테이너 8px 여백/라운드, 헤더 40px, 시그니처 로고 |
| `shell-collapsed-*.png` | Ctrl+B 접힘(48px), sm 로고 |
| `gallery-{dark,light}-*.png` | 갤러리 첫 화면(브랜드 섹션) |
| `section-brand-*.png` | Primary/Signature × 다크/라이트 × 크기, 라이트 마침표 후보 A/B, 사이드바·앱 시작 컨텍스트, 핸드오프 시안 |
| `section-font-*.png` | Geist·Inter 워드마크 매트릭스(굵기 × 자간), Pretendard·Noto Sans KR 본문 |
| `section-color-*.png` | 전체 토큰, 증거 라벨, surface 대비값 |
| `section-type-*.png` | 텍스트 역할 7종, 한/영 샘플 |
| `section-primitives-*.png` | 버튼 변형×크기, 입력, 셀렉트, 체크박스, 스위치, 배지, 다이얼로그, 메뉴, 스켈레톤, 표 |
| `section-layout-*.png` | PageHeader 1/2행, 작업 단계 탭, 인스펙터 패널/드로어, SplitPane, Empty/Error, StatusChip 11종 |
| `section-patterns-*.png` | MediaFrame 비율, 긴 한/영 라벨 말줄임 |

회귀 베이스라인 원본은 `tests/e2e/__screenshots__/desktop-{1440,1280}/`에 있다.
