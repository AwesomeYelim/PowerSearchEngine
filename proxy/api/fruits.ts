import { marketProxy } from "./_marketProxy";

/**
 * 후루츠패밀리(빈티지·브랜드 옷) 검색 프록시
 * GET /api/fruits?q=<검색어> -> { items: [{ title, price, img, link, size, condition, time }] }
 * 검색 페이지에 들어 있는 첫 40개(트렌드순)를 준다. 최신순이나 다음 쪽을 부르는 주소는 아직 모른다.
 */
type Product = {
  id: string;
  title: string;
  price: number;
  status: string; // 판매중이면 selling
  size: string;
  condition: string; // NEW, LIGHTLY_WORN, GOOD_CONDITION, WORN
  createdAt: string;
  resizedSmallImages: string[];
};

const search = async (q: string) => {
  const res = await fetch(`https://fruitsfamily.com/search/${encodeURIComponent(q)}`);
  const html = await res.text();
  const json = html.match(/<script id="__APOLLO_STATE__" type="application\/json">([\s\S]*?)<\/script>/);
  const state = JSON.parse(json?.[1] ?? "{}");
  const key = Object.keys(state.ROOT_QUERY ?? {}).find((el) => el.startsWith("searchProducts("));
  // 0건이면 404 로 답하지만 빈 검색 결과는 들어 있다. 그래서 상태 코드 대신 검색 결과가 있는지로 보고, 없으면(차단·안내) 실패로 알린다
  if (!key) throw new Error(`fruits ${res.status}: no search state (${html.length} chars)`);

  const products: Product[] = state.ROOT_QUERY[key].map(({ __ref }: { __ref: string }) => state[__ref]);
  // 매물마다 판매 상태가 있다. 판매중이 아닌 것은 넘기지 않는다
  return products.filter(({ status }) => status === "selling").map((el) => {
    const { id, title, price, size, condition, createdAt, resizedSmallImages } = el;
    // 상품 주소는 36진수 id 뒤에 제목이 붙는다. 제목 부분은 상태에 없어서 페이지의 링크에서 찾는다
    const path = `/product/${Number(id).toString(36)}`;
    return {
      title,
      price,
      img: resizedSmallImages[0],
      link: `https://fruitsfamily.com${html.match(new RegExp(`${path}/[^"]*`))?.[0] ?? path}`,
      size,
      condition,
      time: new Date(createdAt).getTime() / 1000,
    };
  });
};

export const GET = marketProxy("fruits", search);
