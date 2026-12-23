# PowerSearch

A small web app that searches several Korean second-hand marketplaces at once.

- (내가 필요해서 만든,,, ) 중고장터 물건 검색 / 번장 + 당근 + 중나를 한번에 💫💁‍♀️!

- <a href="https://awesomeyelim.github.io/PowerSearchEngine" target="_blank"> https://awesomeyelim.github.io/PowerSearchEngine </a>

| 휴대폰 | 넓은 화면 |
| --- | --- |
| <img src="docs/readme/mobile.gif" alt="휴대폰에서 검색하고 스크롤한 뒤 번개장터 칩을 끄는 화면" width="280" /> | <img src="docs/readme/desktop.gif" alt="넓은 화면에서 검색하고 스크롤한 뒤 번개장터 칩을 끄는 화면" width="480" /> |

검색어를 넣고 검색하면 세 마켓 아이콘이 차례로 뛰면서 결과 카드 자리가 회색 틀(스켈레톤)로 먼저 보이고, 결과가 오면 그 자리에 목록이 채워진다. 휴대폰에서는 사진 왼쪽·정보 오른쪽 한 줄씩, 넓은 화면에서는 같은 카드가 여러 열로 놓인다. 결과를 못 가져온 마켓은 검색창 아래에 한 줄로 표시된다.

## 주요 기능

- 검색어 하나로 번개장터·중고나라·당근마켓 매물을 같이 가져온다 (`src/components/search/CtSearch.tsx`)
- 세 곳 결과를 하나로 합쳐 최근 시간순으로 정렬한다(한 번에 받은 페이지 안에서 정렬하고, 다음 페이지는 그 아래에 붙인다). 한 곳이 실패해도 다른 곳 결과는 보여 준다
- 당근마켓은 처음 찾는 검색어면 응답이 4~6초 걸려서, 번개장터·중고나라를 먼저 보여 주고 당근이 오면 시간순 자리에 끼운다. 이미 아래로 내려 보고 있으면 보이는 카드가 밀리지 않게 그 아래에만 끼운다. 기다리는 동안 당근 칩은 `…`, 시세 옆에는 "당근마켓 불러오는 중…" 으로 나온다
- 카드마다 사진, 제목, 가격(천 단위 쉼표), 지역, "n분 전" 같은 경과 시간을 보여 주고, 누르면 원래 매물 페이지가 새 탭으로 열린다 (번개장터 검색 응답에는 지역이 없어 "위치 정보 없음"으로 나온다)
- 마켓이 주는 검수·인증 표시를 배지로 붙인다: 번개장터 `번개케어`(정품·기능 검수 대상)·`공식 판매자`, 중고나라 `셀프검수`(판매자가 직접 상태를 체크)·`인증셀러`. 값을 그대로 옮길 뿐 이 사이트가 검증하지는 않는다. 당근마켓은 검수·인증 표시를 주지 않아 배지가 없다
- 목록 위에 시세 한 줄(가격이 있는 매물의 중간값, 최저~최고, 몇 개 기준인지)을 보여 준다. 마켓 칩으로 고르면 고른 마켓 기준으로 바뀐다
- 최신순·낮은 가격순·높은 가격순으로 정렬한다. 가격순은 불러온 매물 안에서만 정렬하고, 다음 페이지는 자동으로 부르지 않고 "더 불러오기" 버튼으로 부른다 (0원·가격 없음은 맨 뒤)
- 가격(만원 단위 최소~최대)과 제외어(쉼표·띄어쓰기로 여러 개)로 받은 목록을 거른다. 칩 개수와 시세 한 줄도 걸러진 목록 기준이고, 필터를 켜면 다음 페이지는 "더 불러오기" 버튼으로 부른다. 세 마켓 모두 판매중 매물만 주므로 판매 상태 필터는 따로 없다
- 검색어를 "키워드 저장"으로 저장하면(이 브라우저에만, 최대 10개) 첫 화면에 들어올 때마다 지난번 본 뒤로 올라온 매물 수를 세어 보여 주고, 그 키워드를 열면 새로 올라온 매물에 "새 매물" 표시가 붙는다. 마켓마다 첫 페이지 기준이고, 번개장터·중고나라는 끌어올린 매물도 새 매물로 센다 (`src/common/watch.ts`)
- 아래로 스크롤하면 다음 페이지를 이어서 불러온다 (무한 스크롤, 목록 아래에 "불러오는 중…" 표시)
- 검색창은 스크롤해도 위에 붙어 있다. 휴대폰 키보드에 "검색" 버튼이 나오고, 검색하면 키보드가 닫힌다
- 마켓 칩(전체·번개장터·중고나라·당근마켓, 개수 표시)을 누르면 고른 마켓만 보인다. 여러 개를 고를 수 있고 "전체"를 누르면 선택이 풀린다. 받은 목록에서 고를 뿐 다시 부르지 않는다
- 검색 전 첫 화면에 저장한 키워드, 최근 검색어(이 브라우저에만 저장, 최대 8개)와 예시 검색어를 보여 주고, 검색창을 누르면 최근 검색어가 펼쳐진다
- 검색어가 주소의 `?q=` 에 들어가서, 주소를 공유하면 같은 검색이 열리고 뒤로·앞으로 가기도 된다
- 휴대폰 홈 화면에 추가하면 앱처럼 열린다 (`public/manifest.json`)
- 기기를 다크 모드로 쓰면 어두운 화면으로 바뀐다. 색은 당근 디자인 시스템 SEED 의 밝은·어두운 팔레트 값을 옮겨 `src/App.scss` 의 CSS 변수로 둔다
- 당근마켓은 브라우저에서 직접 읽을 수 없어서 프록시(블로그 저장소 hongyelim 의 `/api/daangn`)를 거쳐 첫 페이지(약 56개)만 가져온다 (아래 참고)

## 기술 스택

- React 18 + TypeScript, Vite
- axios (마켓 API 호출), Sass, classnames
- gh-pages (GitHub Pages 배포)

## 시작하기

필요한 것: Node.js 20.19 이상, yarn. 환경변수는 없다.

```bash
yarn install
yarn start        # 개발 서버, http://localhost:3000/PowerSearchEngine/
yarn build        # 타입 검사 후 build/ 에 정적 파일 생성
yarn preview      # build/ 결과를 로컬에서 열어 보기
yarn deploy       # build/ 를 gh-pages 브랜치로 올림
```

`vite.config.ts` 의 `base` 가 `/PowerSearchEngine/` 라서 개발 서버도 그 경로로 열린다. 당근 프록시가 `localhost:3000` 만 허용하므로 개발 서버 포트는 3000 이다.

### 참고: 마켓별 조회 방법 (2026-12-10 확인)

- 번개장터: 예전 주소(`api.bunjang.co.kr/api/1/find_v2.json`)는 404 라서, 번개장터 웹이 지금 쓰는 `api.bunjang.co.kr/api/search/v8/web/search`(`policyKey=pw.product.keyword`, `sort=latest`)로 바꿨다. 다음 페이지는 page 번호가 아니라 응답의 `cursor` 로 부른다. `policyKey` 값이 바뀌면 다시 깨질 수 있다.
- 중고나라: `search-api.joongna.com/v3/category/search` 가 그대로 동작한다(CORS 허용). `page` 는 0부터 시작하고 한 번에 100개까지 받을 수 있다(2026-12-23 확인).
- 당근마켓: 검색 페이지(`www.daangn.com/kr/search/buy-sell/?q=`)는 응답하지만 CORS 허용 헤더가 없어 브라우저에서 읽을 수 없다. 그래서 Vercel 에서 도는 블로그(hongyelim 저장소 `src/app/api/daangn/route.ts`)의 `/api/daangn` 이 대신 페이지를 받아 그 안의 검색 결과(제목·가격·사진·링크·지역·등록 시각)만 JSON 으로 돌려준다. 당근이 미국 서버에서 온 요청에는 검색 결과를 주지 않아서 이 함수는 서울(`icn1`)에서 돌린다(hongyelim 저장소 `vercel.json`, 2026-12-23). 이 사이트와 로컬 개발 주소에서만 부를 수 있고, 같은 검색어는 60초 동안 저장한 결과를 쓴다. 프록시가 꺼져 있으면 "당근마켓 … 가져오지 못했습니다" 로 표시된다. 프록시 주소는 `src/components/search/CtSearch.tsx` 의 `DAANGN_PROXY` 에 있다. 당근이 페이지 구조를 바꾸면 다시 깨질 수 있다.

## 폴더 구조

```
index.html, vite.config.ts   진입 HTML, Vite 설정
public/                      파비콘, 홈 화면 아이콘, manifest.json
src/
  index.tsx, App.tsx         진입점
  components/search/
    CtSearch.tsx             검색 폼, API 호출, 결과 합치기·정렬, 무한 스크롤, 마켓 칩, 시세 한 줄, 필터, ?q= 주소
    SearchItem.tsx           결과 카드 하나
    Skeleton.tsx             첫 페이지 기다리는 동안 마켓 아이콘과 회색 카드 틀
    Recent.tsx               첫 화면(저장한 키워드·최근 검색어), 최근 검색어 펼침 목록
  common/
    timeCalc.ts              "n분 전" 경과 시간 계산
    ellipsis.ts              긴 제목·지역 말줄임, 잘린 글은 마우스를 올리면 전체 표시
    recent.ts                최근 검색어 저장(localStorage)
    watch.ts                 저장한 키워드와 마지막으로 본 시각(localStorage)
  asset/image/               로고, 마켓 아이콘
docs/readme/                 README 용 GIF
```
