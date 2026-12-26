import { marketProxy } from "./_marketProxy";

/**
 * 당근마켓 검색 프록시
 * 당근 검색 페이지는 다른 사이트의 브라우저 요청을 허용하지 않아서(CORS), 여기서 대신 받아 검색 결과만 돌려준다.
 * GET /api/daangn?q=<검색어> -> { items: [{ title, price, img, link, region, time }] }
 */
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

type Item = { title: string; price: string; img: string; link: string; region: string; time: number };
type Node = { [key: string]: unknown };

/** 페이지에 들어 있는 상태에서 매물처럼 생긴 객체(title + price + createdAt)를 모은다 */
const collect = (node: unknown, out: Node[]) => {
  if (Array.isArray(node)) {
    node.forEach((el) => collect(el, out));
  } else if (node && typeof node === "object") {
    const obj = node as Node;
    if ("title" in obj && "price" in obj && "createdAt" in obj) out.push(obj);
    else Object.values(obj).forEach((el) => collect(el, out));
  }
};

const search = async (q: string): Promise<Item[]> => {
  // only_on_sale: 판매중 매물만 달라는 조건
  const res = await fetch(`https://www.daangn.com/kr/search/buy-sell/?q=${encodeURIComponent(q)}&only_on_sale=true`, {
    headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" },
  });
  if (!res.ok) throw new Error(`daangn ${res.status}`);

  const html = await res.text();
  const state = html.match(/window\.__remixContext\s*=\s*(\{[\s\S]*?\});<\/script>/);
  // 0건인 검색에도 이 상태는 들어 있다. 없으면 검색 결과가 아닌 페이지(차단·안내)이므로 0건으로 넘기지 않고 실패로 알린다
  if (!state) throw new Error(`daangn ${res.status}: no search state (${html.length} chars)`);

  const found: Node[] = [];
  collect(JSON.parse(state[1]), found);

  return found.map((el) => {
    const link = String(el.href ?? "");
    const region = el.region as { name?: string } | null;
    return {
      title: String(el.title ?? ""),
      price: String(el.price ?? ""),
      img: String(el.thumbnail ?? ""),
      link: link.startsWith("http") ? link : `https://www.daangn.com${link}`,
      region: region?.name ?? "",
      time: Math.floor(new Date(String(el.createdAt)).getTime() / 1000) || 0,
    };
  });
};

export const GET = marketProxy("daangn", search);
