PRD.md, DESIGN.md, DESIGN-AUDIT.md, BRAND.md, CLAUDE.md를 모두 읽고 references/brand/의 로고 시안을 확인해라.

프로젝트명은 else.이다. 개인용 로컬 창작 및 사업 운영 서비스이며, 포트폴리오용 기술 구현이 목적이 아니다. Reuse First, Build Last 원칙을 적용한다. UI/UX 완성도와 디자인 시스템의 일관성은 최우선 요구사항이다.

디자인 방향은 A / Precision Studio로 이미 선택했다. 브랜드명은 소문자 else.로, 마침표를 반드시 유지한다. Primary는 모노크롬, Signature는 #A8B4FF Periwinkle 마침표를 사용한다. BRAND.md의 브랜드 컬러를 보존하고 실제 인터페이스의 토큰은 별도로 검증해라. 제공 SVG는 live-text 시안이며 최종 폰트 및 패스가 아니다. 로고를 페이지마다 재생성하지 말고 공통 BrandLogo 컴포넌트와 else/ui 디자인 시스템으로 관리해라.

1. 현재 저장소, OS, 런타임, 설치 도구, 공식 Claude CLI 인증, FFmpeg 환경을 확인해라. 기존 파일을 덮어쓰거나 삭제하지 마라.
2. Linear 공식 디자인/엔지니어링 자료와 Circle 실제 코드를 분석해라. 내가 구매한 상용 Circle Base UI Kit 소스가 로컬에 제공된 경우에만 분석하고, 없다면 공개 MIT Circle로 진행해라. 라이선스, 소스 버전, 의존성 및 유지보수 여부를 기록하고 Base UI/Radix와 Next/Vite 중 하나를 실제 재사용 비용에 따라 선택해라.
3. 정상 접근 가능한 제품/데모의 스크린샷, DOM geometry 및 computed styles를 수집해라. 공식 문서, 공개 소스, 실측, 사용자 승인, 자체 제안을 분리해 기록하고 비공개 코드나 미확인 규격을 추정해 사실처럼 사용하지 마라.
4. OpenMontage, MakeMyClip 등 제작/편집 후보는 공개 소스, 라이선스, 실행 방식, 로컬 연동 가능성을 검증해라. 최소 샘플 테스트를 우선하고 실패 시 수동 handoff 및 FFmpeg fallback을 유지해라.
5. 공통 semantic tokens, primitives, layout templates, product patterns, Component Gallery를 먼저 구축해라. 로고 양쪽 버전과 실제 폰트 비교를 포함해라. 기능 페이지에 임의의 hex, font-size, radius, shadow 등을 정의하지 않도록 검사 규칙을 추가해라.
6. Today, Creative Radar, Projects/Director, Library의 현실적인 UI 프로토타입을 구현해라. 실제 미연동 데이터는 demo로 표시하고 가짜 작업 성공/통계를 표시하지 마라. 1440×900 및 1280×800 화면 캡처, 키보드 접근성/대비/overflow 검증, Playwright Visual Regression Test를 제공해라.
7. 공식 구독 인증과 허용된 실행 방법만 사용하고, 유료 API로 자동 전환하지 마라. 비용 발생, 개인 자산 외부 업로드, SNS 발행, 삭제는 명시적 승인 없이는 실행하지 마라. 실제 외부 서비스 연동이 없으면 수동 import/export가 정상 경로다.

현재는 M0/M0.5(기술 및 디자인 실사)와 M1(디자인 기반/프로토타입)에만 집중한다. M1a의 렌더링된 디자인 기반을 먼저 제시하고 승인 후 M1b 화면을 완성한다. M2 이후의 전체 백엔드나 모든 기능을 한꺼번에 구현하지 마라.

DECISIONS.md에 분석 출처, 선택 이유, 재사용 범위, 미해결 문제, 실행 방법, 테스트 결과를 기록해라. 각 단계에서 실제 확인한 것과 미검증 사항을 구분하고, 사용자에게 스크린샷 및 근거를 보여준 뒤 다음 단계 승인을 받아라.
