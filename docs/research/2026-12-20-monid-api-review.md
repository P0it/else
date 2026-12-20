# Monid API 검토 — 레이더·스카우트용 (2026-12-20)

`monid discover` / `monid inspect`로 스키마와 가격만 확인했다(유료 호출 없음). 가격은 확인 시점 값이다. 실행 전에 `monid inspect`로 다시 본다.
결정 전 자료다. 소유자가 고른 뒤 `DECISIONS.md`에 옮긴다.

## 무료 (sft, 시간당 50회·하루 200회 공유)
| 용도 | 엔드포인트 | 메모 |
|---|---|---|
| 키워드 검색 | `/free/youtube/search`, `/free/tiktok/search` | YouTube는 기간 필터 없음(관련도순). TikTok은 기간·정렬 있음 |
| 영상 상세·대본 | `/free/{youtube,tiktok}/video`, `/free/{youtube,tiktok}/transcript` | 대본 없는 영상은 404 |
| 댓글 | `/free/youtube/comments`(20), `/free/tiktok/comments`(20), `/free/instagram/comments`(50) | 시청자 욕구 가설의 실제 근거 |
| 크리에이터 최근 영상 | `/free/youtube/channel-videos`(10), `/free/tiktok/videos`(10), `/free/instagram/reels`(12) | "이 크리에이터는 뭐가 잘 됐나" |
| 커뮤니티 | `/free/reddit/search`(25, 기간·정렬), `/free/x/search`(10, Google 경유라 불완전) | 영상 밖 관심사 신호 |

## 유료 후보
| 용도 | 엔드포인트 | 1회 | KR | 메모 |
|---|---|---|---|---|
| Google 지금 뜨는 검색어 | litescrape `/google/trends` | $0.00015 | geo 코드 | 관련 기사 포함 |
| X 트렌딩 토픽 | everyinfra `/twitter/trending` | $0.00056 | kr 지원 | |
| TikTok 트렌딩 해시태그 | anyapi `/tiktok.trending_hashtags` | $0.0012 | KR 지원 | 업종 15개, 7/30/90일. **tikhub 경로는 $0.025 → max_cost_usd 필수** |
| TikTok 국가별 추천 피드 | anyapi `/tiktok.trending_feed` | $0.0008 | region 코드 | 순위가 아니라 표본 |
| YouTube 트렌딩 쇼츠 | anyapi `/youtube.trending_shorts` | $0.0012 | 없음 | 약 48개, 지역 지정 불가 |
| Instagram 트렌딩 릴스 | anyapi `/instagram.trending_reels` | $0.0012 | 없음 | 조회수 없음 |
| YouTube 쇼츠 검색 | anyapi `/youtube.search_shorts` | $0.0011 | — | 인기순, 오늘·이번 주·이번 달 필터 |
| Instagram 릴스 키워드 검색 | anyapi `/instagram.reels_search` | $0.0019 | — | 조회수 포함(web_reels_search $0.0012는 조회수 없음) |
| Naver 웹·뉴스·영상 검색 | litescrape `/naver/search` | $0.00015 | 한국 | 국내 맥락 |
| Google 검색 관심도 추이 | everyinfra `/google_trends/interest_over_time` | $0.0088 | country | 키워드 1~5개, 수요 근거로는 가장 직접적 |

제외: litescrape `/tiktok/trending-feed`(지역 없음, 최대 3개월 전 글), everyinfra `/instagram/reels_search`(결과당 $0.0072), everyinfra `/tiktok/music_chart`(결과당 $0.0008 → 1회 약 $0.008), Threads 트렌딩(지역 지정 없음).

## 조사 1회 비용 추정
- **주제 스카우트**: 무료 15~25회 + 유료(Instagram 릴스 검색 1~2, YouTube 쇼츠 검색 1, Naver 1) ≈ **$0.005**. Google 관심도 추이를 더하면 ≈ **$0.014**.
- **트렌드 둘러보기(주제 없음, KR)**: Google 검색어 + X 트렌딩 + TikTok 해시태그 + TikTok 피드 + YouTube 쇼츠 + Instagram 릴스 ≈ **$0.005**. 이후 고른 영상의 대본·댓글은 무료.
- 하루 1번씩 둘 다 쓰면 한 달 약 $0.3~0.6. 지갑 $1로 2~3달.
- 실제 제약은 돈보다 무료 한도: 조사 1회에 무료 15~25회 → 하루 8~13회.

## 지켜야 할 것
- AnyAPI는 경로마다 가격이 달라 `max_cost_usd`를 항상 넣는다.
- 실행당 예산 상한(예: $0.02)과 실행 기록에 실제 비용 합계.
- 에이전트 반복 호출 방지는 기존 호출 상한을 유지.
