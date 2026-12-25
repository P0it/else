# 다른 PC(Mac)에서 이어서 작업하기

마지막 작업: 2026-12-25. 상세 근거와 결정은 `DECISIONS.md`, 원래 요구사항은 `else-handoff-v03/`.

## 현재 상태
- M0 ~ M2d, M3a(편집 버전·FFmpeg 렌더), M3b(리뷰·승인·내보내기), M3c(자막·음량), M3d(내레이션·AI 음성·배경음악), M3e(편집 미리보기·컷 제안), M4a, M4b(스카우트·무료 근거 도구·데일리 레이더)까지 모두 `main`에 병합됨(2026-12-21). 병합된 브랜치는 로컬·원격 모두 지웠다. 단계별 근거와 결정은 `DECISIONS.md`.
- 지금 앱으로 할 수 있는 흐름: 아이디어 → 프로젝트(브리프·스크립트·샷) → 생성물 핸드오프·가져오기 → 편집(클립 자르기·순서, 자막, 내레이션·음악) → 렌더(16:9/9:16, 자막 입히기, -14 LUFS) → 리뷰(메모·A/B 비교·승인 체크리스트) → 내보내기(MP4 + SRT + manifest.json).
- git에 없는 것: `workspace/`(DB, 썸네일, 렌더, 내보내기, 합성 음성), 음성 인식 모델. 다른 PC에서는 아래대로 다시 준비한다.
- M4a(에이전트 디렉터 초안): Claude Agent SDK를 구독으로 실행하고, 제안→검토→반영 흐름이다. 실제 사용 전에 `claude auth login`이 필요하다. 상세는 `DECISIONS.md` M4a.
- M4b(레퍼런스 스카우트): 구현·병합됨(2026-12-20~21). 데일리 레이더(관심 키워드·Instagram 계정을 하루 한 번 무료로 가져오기)도 같은 Radar 화면에 있다. Radar ▸ 레퍼런스 탭에서 주제를 넣으면 에이전트가 Monid 무료 등급(YouTube·TikTok 검색·대본, Instagram 계정 릴스)으로 영상을 찾아 받은편지함에 쌓고, 소유자가 아이디어에 연결·새 아이디어로·버리기를 고른다. 상세는 `DECISIONS.md` M4b.
  - 2026-12-22 추가: 데일리를 피드 화면으로 바꿨다(썸네일은 가져올 때 `workspace/cache/thumbs/radar/`에 복사, TikTok·Instagram 9:16 / YouTube 16:9 카드, X는 타임라인 형태). Threads는 무료 엔드포인트가 없어 빠져 있다. 데일리에서 담은 영상은 레퍼런스 카드의 "분석하기"로 한 편씩 분석한다(실측 41초, 무료 호출 3회, 환산 $0.20).
  - 유료 Monid 엔드포인트(진짜 트렌딩 등)는 쓰지 않는다. 후보와 조사 1회당 비용은 `docs/research/2026-12-20-monid-api-review.md`. 소유자 결정 대기.
- 촬영본으로 바로 시작(2026-12-22): "촬영본 → 편집" 프로젝트는 편집 단계에서 열리고, 라이브러리와 "클립 추가" 창에서 파일을 올리거나 끌어다 놓을 수 있다(`workspace/uploads/`에 복사본). 상세는 `DECISIONS.md`.
- M4c(2026-12-25): 레이더 첫 화면이 **피드**다. 하루 한 번 Google 트렌드 RSS(무료, 키 없음)로 오늘의 주제 5개를 받아 Monid 무료 검색으로 영상을 채우고, 내 키워드·계정 결과도 섞는다. 탭은 피드·아이디어·담은 영상 셋. 영상마다 **"이걸로 만들기"** → 내가 찍은 영상으로 / 생성형으로 → 레퍼런스가 브리프에 들어간 프로젝트를 만들고 디렉터 초안(구독)을 바로 시작한다. 실제 이미지·영상 생성 API는 아직 없다(생성형은 샷별 프롬프트까지). 상세는 `DECISIONS.md` M4c.
  - 필요한 것: Monid CLI(`npm install -g @monid-ai/cli`)와 키 등록(`monid keys add -k '<키>' -l main`), `claude auth login`.
  - 남의 영상에 더빙을 입혀 재업로드하는 자동화는 하지 않기로 했다(저작권, YouTube 재사용 콘텐츠 수익화 제외, 채널 경고 위험). 대신 쓸 경로는 내 영상의 다국어 더빙(PRD P1), 허락됐거나 CC 라이선스인 원본, 레퍼런스를 내 버전으로 다시 만들기다.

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
- 한국어 음성 합성(이 PC 음성): macOS는 `say`를 쓴다. 시스템 설정 → 손쉬운 사용 → 읽기 및 말하기 → 시스템 음성에서 한국어 음성(Yuna 등)을 내려받아 둔다. `say -v '?' | grep ko_KR`로 확인. 앱은 서버 시작 뒤 처음 목록을 읽을 때 한 번만 읽으므로, 음성을 추가했으면 `pnpm dev`를 다시 시작한다.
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
- 실제 흐름 e2e(`m2b`~`m3d.spec`)는 1440 프로젝트에서만 돈다. 17개 skipped는 정상이다.
- 음성 인식 서버 테스트는 모델 파일이 있을 때만, 음성 합성 서버 테스트는 한국어 OS 음성이 있을 때만 돈다(없으면 건너뜀).
- Windows 전용 경로 테스트(드라이브 문자 등)는 Mac에서 자동으로 건너뛴다.

## 마지막 확인된 결과 (Windows 11, 2026-12-18, Node 24.22.3, FFmpeg 8.1.1)
- 화면(unit) 140 passed, 서버 74 passed, lint 0, typecheck 0 (M3d 기준).
- 전체 e2e 139 passed / 17 skipped (M3d 기준).
- Mac에서는 아직 한 번도 실행하지 않았다. 첫 실행에서 플랫폼 차이로 실패하는 테스트가 있으면 그것부터 확인한다.

## Mac 확인 결과 (2026-12-19, FFmpeg 9.1 homebrew-ffmpeg 탭 + whisper.cpp)
- 화면(unit) 140 passed, 서버 73 passed / 1 skipped, lint 0, typecheck 0, e2e 139 passed / 17 skipped. darwin 스크린샷 세트(29장 × 2 해상도)가 win32와 같은 이름으로 모두 통과.
- Homebrew 기본 `ffmpeg`에는 libass·whisper가 없다. `brew tap homebrew-ffmpeg/ffmpeg && brew install homebrew-ffmpeg/ffmpeg/ffmpeg --with-whisper.cpp`(소스 빌드, 약 10분)로 `subtitles`·`whisper`·`loudnorm`·`sidechaincompress`가 모두 생긴다.
- 음성 인식 모델 `workspace/models/ggml-small.bin`(SHA-256 확인)과 `say` 한국어 음성(Yuna 등)이 있어 서버 테스트가 건너뛰는 것 없이 모두 돈다.
- 이 Mac의 `workspace/else.db`는 버린 옛 M3 브랜치가 11-29에 만든 것이라 마이그레이션 005에서 막혔다(시험 프로젝트 1개뿐). `workspace/backups/old-mac-m3-2026-11-29/`로 옮기고 새로 시작했다. 같은 일이 생기면 서버가 이제 이 방법을 안내한다.
- M3e(편집 미리보기, 대본 미리보기·컷 제안)는 Mac에서 만들었다. Windows에서는 아직 실행해 보지 않았다.

## 다음 할 일 (우선순위 순)
1. **M4 — 실제 영상 2편 만들기 (PRD 마일스톤)**: 소유자가 직접 앱으로 두 편을 만들며 품질·걸린 시간·비용을 기록하고, 불편한 점을 고친다. P1로 넘어가기 전 관문.
   - 실제 사람 목소리(한국어) 영상으로 음성 인식·컷 제안 품질 확인. 지금까지는 합성 음성과 시험 톤으로만 확인했다.
2. **M4b·M4c 실사용 확인**: 레이더 피드·"이걸로 만들기"·분석하기를 며칠 써 보고 불편한 점을 고친다. Google 트렌드 주제는 뉴스·연예가 많아 내 분야와 멀 수 있다(관심 키워드로 보완). YouTube는 무료 검색에 기간·정렬이 없어 비는 날이 많다. Windows에서는 `MONID_PATH` 확인 필요(`DECISIONS.md` M4b 열린 항목).
3. **선택**
   - 이미지·영상 생성 API 연결("이걸로 만들기 → 생성형"을 실제 생성까지): 서비스별 1회 비용을 비교해 소유자가 고른 뒤 어댑터로. 생성 전마다 예상 비용 확인.
   - 외부 AI 음성 API 직접 연결: 서비스(ElevenLabs, Typecast, 클로바더빙 등)를 고르고 키 보관·비용 확인 절차를 정한 뒤 어댑터로 추가. 지금은 수동 핸드오프로 쓴다.
   - 덕킹 강도 조절 UI(지금은 고정값).
   - 컷 제안에서 후보 구간만 들어 보기(지금은 미리보기로 전체를 확인).
   - OTIO/FCPXML 내보내기는 실제 편집기에서 검증될 때만(PRD).
4. 그 뒤 P1(FR-08 Growth: 변형 계보, 캡션·해시태그 내보내기, 플랫폼별 안전 영역, 게시 URL·지표 수동 기록).

## 작업 방식 메모 (소유자 선호)
- 스킬·플러그인 절차와 서브에이전트는 쓰지 않는다. 판단해서 바로 진행한다.
- 전체 e2e는 오래 걸리므로 단계 끝에 한 번만 돌리고, 중간에는 바뀐 부분만 테스트한다.
- 승인 없이 비용 발생·외부 업로드·발행·원본 삭제를 하지 않는다. 소유자의 실제 폴더를 임의로 가져오지 않는다.
- 셸 heredoc은 백슬래시와 따옴표를 깨뜨리는 일이 잦았다. 코드는 파일 편집 도구로 쓴다.
