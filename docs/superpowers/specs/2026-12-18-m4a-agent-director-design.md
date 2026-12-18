# M4a — 에이전트 기반 디렉터 초안 (설계)

작성: 2026-12-18 · 브랜치 `m4a-agent` (기준 `cbebca3`, M3a)

## 의도
else.의 목적은 자동화다. 분야별 전문 에이전트 + 워크플로 + 가드레일 + 사람 승인을 붙이되,
지금은 **소유자 1인이 로컬에서 실제로 쓰는 것**이 목표다. 나중에 클라우드·다중 사용자로 갈 때
바꿀 곳이 정해진 몇 군데에 모이도록 자리를 만들어 둔다.

첫 자동화는 **디렉터 초안**: 프로젝트 브리프를 읽고 대본 초안과 샷리스트를 *제안*한다.
대본·샷 CRUD와 승인 API가 이미 있어 에이전트가 쓸 재료가 갖춰져 있고, 편집 자동화는 M3c(ASR) 이후로 미룬다.

## 목표 / 비목표 / 반목표
- 목표: 디렉터 화면에서 "AI 초안" → 잡 실행 → 제안 검토 → 선택 반영. 재시작 후에도 제안이 남는다.
- 비목표: Radar·편집·발행 에이전트, A2A 노출, 다중 사용자, 외부 MCP 연결, 유료 생성.
- 반목표(동작해도 실패로 본다):
  - 에이전트가 승인 없이 프로젝트 데이터(대본·샷)를 바꾼다.
  - API 키 과금으로 자동 전환된다.
  - 에이전트가 파일·셸·웹에 접근한다.
  - 실패를 성공처럼 보이거나 가짜 진행률을 보인다.

## 제약 (PRD·CLAUDE.md)
- 자체 에이전트 프레임워크를 만들지 않는다 → 루프는 Claude Agent SDK에 맡긴다.
- 구독 인증만. `ANTHROPIC_API_KEY` 등 API 키 변수는 SDK 하위 프로세스 env에서 제거한다.
  구독 로그아웃·한도 소진이면 잡을 실패로 끝내고 원인을 그대로 보인다.
- 외부 콘텐츠는 데이터로만 다룬다. 이번 범위에는 웹 입력이 없다.

## 접근 방식 비교
1. **제안 후 적용 (선택)**: 에이전트는 읽기 도구와 `propose` 도구만 갖는다. 결과는 제안 레코드로 저장되고,
   잡은 `waiting_user`로 멈춘다. 사용자가 고른 항목만 서버가 결정적으로 반영한다.
   - 장점: 재시작에 강하다(에이전트 세션을 살려 둘 필요가 없다). 승인 대상이 명확하다. 테스트가 쉽다.
2. 실행 중 승인 (`canUseTool`이 Promise로 대기): 에이전트가 쓰기 도구를 직접 호출하고, 호출마다 UI 승인을 기다린다.
   - 단점: 승인 대기 중 앱을 재시작하면 세션이 사라진다. 이 방식은 유료 생성처럼 "실행 직전 확인"이 필요한 도구가 생길 때 도입한다.
3. LangGraph/Mastra 같은 워크플로 프레임워크 도입: 기존 SQLite 잡 큐와 기능이 겹친다.
   의존성과 학습 비용이 들고, "프레임워크를 만들지 않는다" 원칙의 취지와도 거리가 있다.

## 설계
### 흐름
```
디렉터 화면 [AI 초안] → POST /api/projects/:id/agent/director
  → job 'agent.director' (queued → running)
      Agent SDK query(): tools=[] (내장 도구 전부 제거), mcpServers={ else: in-process }
        읽기:  else.get_project, else.list_scripts, else.list_shots
        제안:  else.propose_director_draft({ script?, shots[], notes })  ← Zod 검증
      → agent_proposals 행 저장, job → waiting_user
  → UI: 제안 검토(대본 diff, 샷 목록 체크박스)
  → POST /api/agent/proposals/:id/apply { script: bool, shotIndexes: number[] }
      → 새 대본 버전 추가(승인된 버전은 건드리지 않음) + 선택 샷 추가(기존 샷 덮어쓰지 않음)
      → proposal applied, job → succeeded
    또는 reject → proposal rejected, job → succeeded(output: rejected)
```

### 구성 요소 (확장 지점은 ★)
- `server/agent/runtime.ts`: SDK `query()` 래퍼.
  - 옵션: `tools: []`, `settingSources: []`, `maxTurns`, 정제된 `env`, abort 연결.
  - 결과 메시지에서 비용·사용량·오류를 잡 로그로 기록한다.
- `server/agent/tools/*.ts`: else MCP 도구. repo 함수를 호출하고 입력은 Zod로 검증한다.
  - ★ 모든 호출에 `actor`를 넘긴다. 지금은 `'owner'` 고정이다.
- `server/agent/policy.ts`: ★ 도구별 위험 등급(`read` | `propose` | `write` | `paid` | `external`)과 판정 함수.
  - `PreToolUse` 훅이 이 판정을 쓴다. 이번 범위에서는 `read`와 `propose`만 허용하고 나머지는 거부한다.
- `server/agent/agents/director.ts`: 디렉터 에이전트 정의(시스템 프롬프트, 허용 도구, 출력 스키마).
  - ★ 에이전트 정의는 데이터 형태로 둬서, Radar·Editor 에이전트를 같은 틀로 추가할 수 있게 한다.
- `server/db/migrations/00N_agent.sql`:
  - `agent_runs(id, job_id, agent, actor, model, cost_usd, usage, transcript_path, created_at)`
  - `agent_proposals(id, run_id, project_id, kind, payload, status, decided_by, decided_at, payload_hash)`
  - ★ 승인 기록은 `payload_hash`로 결정 시점의 제안 내용과 묶는다.
- ★ `server/secrets.ts` 인터페이스는 만들지 않는다. 이번 범위에는 저장할 외부 토큰이 없다(요청 범위만).
  클라우드 전환 시 들어갈 자리로 문서에만 적어 둔다.
- UI: 디렉터 스테이지에 "AI 초안" 버튼과 제안 검토 패널. Jobs에 `waiting_user`를 "검토 필요"로 표시.

### 잡 상태
- 큐에 `waiting_user` 전이를 추가한다. 핸들러가 `{ waitUser: true }`를 반환하면 `succeeded` 대신 `waiting_user`가 된다.
- 재시작 복구:
  - `waiting_user`는 그대로 유지한다.
  - `running` 중이던 에이전트 잡은 기존 규칙대로 `interrupted`가 되고, 재시도할 수 있다.

## 빌더 재량
- 프롬프트 문구, `maxTurns` 값(초기 제안 12), 모델 선택(기본값: CLI 기본).
- 제안 검토 패널의 세부 배치(기존 토큰·패턴 안에서).

## 열린 항목 (구현 중 확인)
- SDK가 로그인된 CLI의 구독 인증을 자동으로 쓰는지 실측한다. 문서에 명시가 없다.
- Windows에서 번들 `claude.exe`가 정상 실행되는지 확인한다.
- 인증 실패가 예외로 오는지, 결과 메시지로 오는지 확인한다.

## 검증
- 단위: policy 판정, 제안 Zod 스키마, apply가 승인된 대본·기존 샷을 덮어쓰지 않음, payload_hash 불일치 거부.
- 서버: SDK를 가짜 러너로 대체해 잡 전이 확인(queued→running→waiting_user→succeeded), 거부 경로, 재시작 후 waiting_user 유지.
- 실측 1회: 실제 구독으로 짧은 프로젝트 하나에 디렉터 초안을 실행하고, 결과와 비용·사용량 기록을 확인한다.
- e2e: 가짜 러너로 버튼 → 검토 → 반영 흐름.
