# PowerSearch

A small web app that searches several Korean second-hand marketplaces at once.

- (내가 필요해서 만든,,, ) 중고장터 물건 검색 / 번장 + 당근 + 중나를 한번에 💫💁‍♀️!

- <a href="https://awesomeyelim.github.io/PowerSearchEngine" target="_blank"> https://awesomeyelim.github.io/PowerSearchEngine </a>

| 휴대폰 | 넓은 화면 |
| --- | --- |
| <img src="docs/readme/mobile.gif" alt="휴대폰에서 검색하고 스크롤한 뒤 번개장터 칩을 끄는 화면" width="280" /> | <img src="docs/readme/desktop.gif" alt="넓은 화면에서 검색하고 스크롤한 뒤 번개장터 칩을 끄는 화면" width="480" /> |

검색어를 넣고 검색하면 로딩 화면(당근·번개·중고나라 아이콘 애니메이션)이 뜨고, 결과가 오면 아래에 목록으로 붙는다. 휴대폰에서는 사진 왼쪽·정보 오른쪽 한 줄씩, 넓은 화면에서는 같은 카드가 여러 열로 놓인다. 결과를 못 가져온 마켓은 검색창 아래에 한 줄로 표시된다.

## 주요 기능

- 검색어 하나로 번개장터·중고나라·당근마켓 매물을 같이 가져온다 (`src/components/search/CtSearch.tsx`)
- 세 곳 결과를 하나로 합쳐 최근 시간순으로 정렬한다(한 번에 받은 페이지 안에서 정렬하고, 다음 페이지는 그 아래에 붙인다). 한 곳이 실패해도 다른 곳 결과는 보여 준다
- 카드마다 사진, 제목, 가격(천 단위 쉼표), 지역, "n분 전" 같은 경과 시간을 보여 주고, 누르면 원래 매물 페이지가 새 탭으로 열린다 (번개장터 검색 응답에는 지역이 없어 "위치 정보 없음"으로 나온다)
- 아래로 스크롤하면 다음 페이지를 이어서 불러온다 (무한 스크롤, 목록 아래에 "불러오는 중…" 표시)
- 검색창은 스크롤해도 위에 붙어 있다. 휴대폰 키보드에 "검색" 버튼이 나오고, 검색하면 키보드가 닫힌다
- 마켓 칩(번개장터·중고나라·당근마켓, 개수 표시)을 눌러 받은 목록에서 마켓별로 숨기거나 다시 보인다
- 검색어가 주소의 `?q=` 에 들어가서, 주소를 공유하면 같은 검색이 열리고 뒤로·앞으로 가기도 된다
- 휴대폰 홈 화면에 추가하면 앱처럼 열린다 (`public/manifest.json`)
- 당근마켓은 브라우저에서 직접 읽을 수 없어서 프록시(블로그 저장소 hongyelim 의 `/api/daangn`)를 거쳐 첫 페이지(약 56개)만 가져온다 (아래 참고)

## 기술 스택

- React 18 + TypeScript, Vite
- axios (마켓 API 호출), Sass, styled-components (로딩 화면), classnames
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
- 중고나라: `search-api.joongna.com/v3/category/search` 가 그대로 동작한다(CORS 허용).
- 당근마켓: 검색 페이지(`www.daangn.com/kr/search/buy-sell/?q=`)는 응답하지만 CORS 허용 헤더가 없어 브라우저에서 읽을 수 없다. 그래서 Vercel 에서 도는 블로그(hongyelim 저장소 `src/app/api/daangn/route.ts`)의 `/api/daangn` 이 대신 페이지를 받아 그 안의 검색 결과(제목·가격·사진·링크·지역·등록 시각)만 JSON 으로 돌려준다. 이 사이트와 로컬 개발 주소에서만 부를 수 있고, 같은 검색어는 60초 동안 저장한 결과를 쓴다. 프록시가 꺼져 있으면 "당근마켓 … 가져오지 못했습니다" 로 표시된다. 프록시 주소는 `src/components/search/CtSearch.tsx` 의 `DAANGN_PROXY` 에 있다. 당근이 페이지 구조를 바꾸면 다시 깨질 수 있다.

## 폴더 구조

```
index.html, vite.config.ts   진입 HTML, Vite 설정
public/                      파비콘, 홈 화면 아이콘, manifest.json
src/
  index.tsx, App.tsx         진입점
  components/search/
    CtSearch.tsx             검색 폼, API 호출, 결과 합치기·정렬, 무한 스크롤, 마켓 칩, ?q= 주소
    SearchItem.tsx           결과 카드 하나
    Loading.tsx              로딩 애니메이션
  common/
    timeCalc.ts              "n분 전" 경과 시간 계산
    ellipsis.ts              긴 제목·지역 말줄임, 잘린 글은 마우스를 올리면 전체 표시
  asset/image/               로고, 마켓 아이콘
docs/readme/                 README 용 GIF
```
