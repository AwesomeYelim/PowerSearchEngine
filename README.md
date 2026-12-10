# PowerSearch

A small web app that searches several Korean second-hand marketplaces at once.

- (내가 필요해서 만든,,, ) 중고장터 물건 검색 / 번장 + 중나를 한번에 💫💁‍♀️! (당근은 지금 빠져 있음)

- <a href="https://awesomeyelim.github.io/PowerSearchEngine" target="_blank"> https://awesomeyelim.github.io/PowerSearchEngine </a>

![검색어를 입력하고 검색하는 화면](docs/readme/search.gif)

검색어를 넣고 검색하면 로딩 화면(당근·번개·중고나라 아이콘 애니메이션)이 뜨고, 결과가 오면 아래에 카드 목록으로 붙는다.

## 주요 기능

- 검색어 하나로 번개장터와 중고나라 매물을 같이 가져온다 (`src/components/search/CtSearch.tsx`)
- 두 곳 결과를 하나로 합쳐 최근 시간순으로 정렬한다
- 카드마다 사진, 제목, 가격(천 단위 쉼표), 지역, "n분 전" 같은 경과 시간을 보여 주고, 누르면 원래 매물 페이지가 새 탭으로 열린다
- 아래로 스크롤하면 다음 페이지를 이어서 불러온다 (무한 스크롤)
- 당근마켓 검색 코드는 남아 있지만 주석 처리돼 있어 지금은 쓰지 않는다

## 기술 스택

- React 18 + TypeScript (Create React App, `react-scripts` 5)
- axios (마켓 API 호출), Sass, styled-components (로딩 화면), classnames
- gh-pages (GitHub Pages 배포)

## 시작하기

필요한 것: Node.js, yarn. 환경변수는 없다.

```bash
yarn install
yarn start        # 개발 서버, http://localhost:3000/PowerSearchEngine
yarn build        # build/ 에 정적 파일 생성
yarn deploy       # build/ 를 gh-pages 브랜치로 올림
```

`package.json` 의 `homepage` 가 `https://awesomeyelim.github.io/PowerSearchEngine` 라서 개발 서버도 `/PowerSearchEngine` 경로로 열린다.

### 참고: 지금 검색 결과가 안 나오는 이유 (2026-12-10 확인)

- 코드가 브라우저에서 바로 부르는 번개장터 주소(`api.bunjang.co.kr/api/1/find_v2.json`)가 지금 404 를 돌려준다. 이 응답에는 CORS 허용 헤더가 없어서 브라우저 콘솔에는 CORS 오류로 보인다. 로컬(`localhost`)과 배포 주소 모두 같다.
- `CtSearch.tsx` 는 번개장터 → 중고나라 순서로 기다리며 부르기 때문에, 번개장터 요청이 실패하면 중고나라는 부르지 않고 로딩 화면에서 멈춘다. 위 GIF 도 그 상태(로딩 화면까지)를 찍은 것이다.

## 폴더 구조

```
public/                      index.html, 파비콘
src/
  index.tsx, App.tsx         진입점
  components/search/
    CtSearch.tsx             검색 폼, API 호출, 결과 합치기·정렬, 무한 스크롤
    SearchItem.tsx           결과 카드 하나
    Loading.tsx              로딩 애니메이션
  common/
    timeCalc.ts              "n분 전" 경과 시간 계산
    ellipsis.ts              긴 제목·지역 말줄임, 잘린 글은 마우스를 올리면 전체 표시
  asset/image/               로고, 마켓 아이콘
docs/readme/                 README 용 GIF
```
