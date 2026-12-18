# 다른 PC(Mac)에서 이어서 작업하기

마지막 작업: 2026-12-18. 상세 근거와 결정은 `DECISIONS.md`, 원래 요구사항은 `else-handoff-v03/`.

## 현재 상태
- M0, M1a, M1b, M2a(로컬 서버), M2b(에셋 가져오기), M2c(아이디어·프로젝트·디렉터 실데이터), M2d(내보내기·백업)까지 모두 `main`에 병합됨.
- M3a(편집 버전, FFmpeg 렌더, MP4 16:9/9:16): 브랜치 `m3a-edit-render`. 상세는 `DECISIONS.md` M3a.
- M3b(리뷰·메모·승인 체크리스트·검증된 내보내기와 매니페스트): 브랜치 `m3b-review-export` (M3a 위). M3c 단계에서 전체 테스트로 함께 확인했다.
- M3c(자막: 직접 입력·SRT·로컬 음성 인식, 자막 입히기, 음량 -14 LUFS, 내보내기 SRT): 브랜치 `m3c-captions-audio` (M3b 위). 상세는 `DECISIONS.md` M3c.
- 음성 인식 모델은 git에 없다. Mac에서도 `workspace/models/ggml-small.bin`을 받아 둔다(아래).

## Mac 준비
```bash
brew install node pnpm ffmpeg      # Node 24 이상, pnpm 10 이상, FFmpeg/ffprobe
git clone https://github.com/P0it/else.git
cd else
pnpm install
pnpm exec playwright install chromium
claude                             # 공식 Claude CLI 로그인 확인 (/login)
```
- 작업 폴더(DB, 썸네일, 내보내기, 백업)는 프로젝트 안 `workspace/`에 자동 생성된다. git에는 올라가지 않는다. 다른 곳을 쓰려면 `ELSE_WORKSPACE`를 지정한다.
- 기본 허용 폴더는 Mac에서 `~/Movies`, `~/Pictures`로 첫 실행 때 기록된다. 설정 화면에서 바꾼다.
- 음성 인식 모델(선택, 약 466MB): `mkdir -p workspace/models && curl -fL -o workspace/models/ggml-small.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin` → SHA-256이 `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b`인지 확인. Homebrew FFmpeg에 `whisper` 필터가 있는지 `ffmpeg -filters | grep whisper`로 확인한다(없으면 음성 인식만 실패하고 나머지는 동작).
- FFmpeg는 PATH(`/opt/homebrew/bin`)에서 찾는다. 다른 위치면 `FFMPEG_PATH`, `FFPROBE_PATH`를 지정한다.
- 기존 데이터 옮기기(선택): Windows PC에서 설정 → "지금 백업" → 생성된 `workspace/backups/*.db`를 Mac으로 복사 → 앱을 끈 상태에서 `pnpm restore <파일>`. 에셋은 원본 경로를 참조하므로 Mac에서는 라이브러리의 "파일 없음 → 다시 연결"로 경로를 맞추거나 다시 가져온다.

## 실행과 검증
```bash
pnpm dev            # 웹 127.0.0.1:5173 + API 127.0.0.1:5174
pnpm test           # 단위·서버 테스트 (Vitest)
pnpm lint && pnpm typecheck
pnpm test:e2e       # Playwright, 격리 포트 5183/5184 + 임시 작업 폴더
```
- **스크린샷 베이스라인은 OS별로 따로 저장된다** (`tests/e2e/__screenshots__/<platform>/`). 저장소에는 Windows(`win32`) 세트만 있다. Mac 첫 실행에서는 `darwin` 세트가 없어 스크린샷 테스트가 실패한다. 화면을 눈으로 확인한 뒤 `pnpm test:e2e:update`로 Mac 세트를 만들고 커밋한다. Windows 세트는 그대로 남는다.
- 실제 흐름 e2e(`m2b.spec`, `m2c.spec`)는 1440 프로젝트에서만 돈다. 6개 skipped는 정상이다.
- Windows 전용 경로 테스트(드라이브 문자 등)는 Mac에서 자동으로 건너뛴다.

## 마지막 확인된 결과 (Windows 11, 2026-12-18, Node 24.22.3, FFmpeg 8.1.1)
- 화면(unit) 135 passed, 서버 70 passed, lint 0, typecheck 0 (M3c 기준).
- 전체 e2e 137 passed / 15 skipped (M3c 기준).
- Mac에서는 아직 한 번도 실행하지 않았다. 첫 실행에서 플랫폼 차이로 실패하는 테스트가 있으면 그것부터 확인한다.

## 다음 할 일
1. Mac에서 `pnpm test`, `pnpm test:e2e` 실행 → 플랫폼 차이 수정 → darwin 스크린샷 세트 생성.
2. 실제 사람 목소리(한국어) 영상으로 음성 인식 품질 확인.
3. 남은 M3: 배경음악 트랙(권리 확인 포함). 그 뒤 M3a~M3c 브랜치를 `main`에 병합(소유자 확인 후).

## 작업 방식 메모 (소유자 선호)
- 스킬·플러그인 절차와 서브에이전트는 쓰지 않는다. 판단해서 바로 진행한다.
- 전체 e2e는 오래 걸리므로 단계 끝에 한 번만 돌리고, 중간에는 바뀐 부분만 테스트한다.
- 승인 없이 비용 발생·외부 업로드·발행·원본 삭제를 하지 않는다. 소유자의 실제 폴더를 임의로 가져오지 않는다.
- 셸 heredoc은 백슬래시와 따옴표를 깨뜨리는 일이 잦았다. 코드는 파일 편집 도구로 쓴다.
