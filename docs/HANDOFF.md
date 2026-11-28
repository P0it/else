# 다른 PC에서 이어서 작업하기

마지막 작업: 2026-11-29. 상세 근거와 결정은 `DECISIONS.md`, 원래 요구사항은 `else-handoff-v03/`.

## 현재 상태
| 단계 | 상태 | 브랜치 |
|---|---|---|
| M0 / M1a / M1b | 완료, 소유자 승인, main에 병합 | `main` |
| M2a 로컬 서버 기반 | 완료 | `m2a-foundation` |
| M2b 에셋 가져오기 | 완료 | `m2b-assets` |
| M2c 아이디어·프로젝트·디렉터 실데이터 | 완료 | `m2c-creative` |
| M2d 내보내기·백업 | 구현 완료, 문서 정리 중 | `m2d-export` (위 브랜치들을 모두 포함) |

M2 브랜치들은 아직 main에 병합하지 않았다(소유자 확인 후 병합). 이어서 작업하려면 `m2d-export`를 체크아웃한다.

## 새 PC 준비
```bash
git clone https://github.com/P0it/else.git
cd else
git checkout m2d-export
pnpm install
pnpm exec playwright install chromium
winget install Gyan.FFmpeg        # FFmpeg/ffprobe (가져오기·썸네일에 필요)
claude                            # 공식 Claude CLI 로그인 확인 (/login)
```
- Node 24 이상, pnpm 10 이상.
- 작업 폴더 기본값은 `D:\else-workspace`. 다른 경로를 쓰려면 `ELSE_WORKSPACE` 환경변수를 지정한다.
- 기본 허용 폴더는 첫 실행 때 `<홈>\Videos`, `<홈>\OneDrive\사진`으로 기록된다. 설정 화면에서 바꾼다.
- 데이터베이스(`else.db`)는 저장소에 없다. 기존 데이터를 옮기려면 원래 PC에서 설정 → "지금 백업"으로 만든 파일을 복사한 뒤 새 PC에서 `pnpm restore <파일>`을 실행한다(앱을 끈 상태). 에셋은 원본 경로를 참조하므로, 경로가 다르면 라이브러리에서 "파일 없음 → 다시 연결"로 맞춘다.

## 실행과 검증
```bash
pnpm dev            # 웹 127.0.0.1:5173 + API 127.0.0.1:5174
pnpm test           # 단위·서버 테스트 (Vitest)
pnpm lint && pnpm typecheck
pnpm test:e2e       # Playwright, 격리 포트 5183/5184 + 임시 작업 폴더
```
- **스크린샷 베이스라인은 OS·폰트 렌더링에 따라 다르다.** 새 PC에서 첫 e2e 실행 때 스크린샷 비교가 대량으로 실패할 수 있다. 화면을 눈으로 확인한 뒤 `pnpm test:e2e:update`로 그 PC 기준 베이스라인을 다시 만든다(디자인 회귀를 숨기는 용도로 쓰지 않는다).
- e2e 실제 흐름 테스트(`m2b.spec`, `m2c.spec`)는 1440 프로젝트에서만 돈다. 6개 skipped는 정상이다.

## 마지막 확인된 결과 (이 PC, Windows 11)
- 단위·서버 테스트 159 passed, lint 0, typecheck 0.
- 전체 e2e 128 passed / 6 skipped (M2c 기준). M2d 이후에는 영향 받는 테스트(설정·스크립트·스토리보드·저장 흐름·axe)만 다시 돌려 통과했다.

## 다음 할 일
1. M2d 마무리: DECISIONS.md에 M2d 섹션 추가, 전체 e2e 한 번 실행.
2. 소유자에게 M2 결과 보고 → 승인되면 `m2d-export`를 main에 병합.
3. M3: 실제 편집(트림·연결·자막, FFmpeg 대체 경로), 생성 결과 가져오기 흐름 다듬기, 리뷰·내보내기(MP4).

## 작업 방식 메모 (소유자 선호)
- 스킬·플러그인 절차와 서브에이전트는 쓰지 않는다. 판단해서 바로 진행한다.
- 전체 e2e는 오래 걸리므로(4~8분) 단계 끝에 한 번만 돌리고, 중간에는 바뀐 부분만 테스트한다.
- 백슬래시(Windows 경로)가 들어가는 코드는 셸 heredoc으로 쓰지 말고 파일 편집 도구로 쓴다(여러 번 깨졌음).
- 승인 없이 비용 발생·외부 업로드·발행·원본 삭제를 하지 않는다. 소유자의 실제 폴더를 임의로 가져오지 않는다.
