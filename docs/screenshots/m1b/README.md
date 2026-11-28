# M1b 승인용 스크린샷

`pnpm screenshots`로 생성 (dev 서버 필요). 모든 데이터와 미디어는 데모다. 미디어는 로컬 FFmpeg로 생성한 추상 그라디언트다.

| 파일 | 화면 |
|---|---|
| `screen-today-*` | 오늘: 만들기 시작, 이어서 하기, 최근 프로젝트, 작업·비용(기록 없음) |
| `screen-radar-*` | 크리에이티브 레이더: 영감 그리드, 레인 필터, 인스펙터(1440) |
| `screen-projects-*` | 프로젝트 목록 |
| `screen-brief-*`, `screen-script-*` | 브리프, 스크립트 버전·훅 |
| `screen-storyboard-*` | 스토리보드 샷 카드 + 샷 인스펙터(1440) |
| `screen-production-*` | 제작: 수동 handoff, 세로 후보, 승인 |
| `screen-edit-deferred-*` | 편집 단계의 정직한 미연결 상태 |
| `screen-library-*` | 라이브러리: 중복·파일 없음·처리 대기, 영상 미리보기(1440) |
| `shell-*`, `gallery-*`, `section-*` | M1a 셸과 갤러리(현재 토큰 기준) |

파일명 형식: `screen-<화면>-<dark|light>-<1440x900|1280x800>.png`. 회귀 베이스라인 원본은 `tests/e2e/__screenshots__/`.
