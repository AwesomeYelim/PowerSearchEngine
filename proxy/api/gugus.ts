import { marketProxy } from "./_marketProxy";

/**
 * 구구스(중고 명품) 검색 프록시
 * GET /api/gugus?q=<검색어> -> { items: [{ title, price, img, link, region, grade, time }] }
 * 최신 등록순으로 100개까지 준다. region 은 상품을 갖고 있는 매장, grade 는 구구스가 매긴 상태 등급(N·S·A·B, 없으면 빈 값)이다.
 */
type Goods = {
  gdsNo: number;
  gdsNm: string;
  gdsImgUrl: string;
  gdsGrdNm: string;
  oprtCtgrNm1: string;
  invtPssnShpNm: string | null;
  dcSalePrc: number;
  ltlyRegDtm: string;
};

const search = async (q: string) => {
  const res = await fetch("https://www.gugus.co.kr/search/selectOpenSearchGoods", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // excludeTradingYn: 이미 거래가 진행 중인 상품은 뺀다
    body: JSON.stringify({ searchTerm: q, sortOrder: "ltlyRegDtm", excludeTradingYn: "Y", perPage: 100, page: 1 }),
  });
  if (!res.ok) throw new Error(`gugus ${res.status}`);

  const html = await res.text();
  const goods = html.match(/var products\s*=\s*(\[.*\]);/);
  // 0건인 검색에도 빈 목록이 들어 있다. 없으면 검색 결과가 아닌 페이지이므로 0건으로 넘기지 않고 실패로 알린다
  if (!goods) throw new Error(`gugus ${res.status}: no products (${html.length} chars)`);

  return (JSON.parse(goods[1]) as Goods[]).map((el) => ({
    title: el.gdsNm,
    price: el.dcSalePrc,
    img: `https://image.gugus.co.kr${el.gdsImgUrl.replace(/\.\w+$/, "_240x240$&")}`, // 목록용 작은 사진
    link: `https://www.gugus.co.kr/goods/viewGoods?goodsNo=${el.gdsNo}`,
    region: el.invtPssnShpNm ?? "",
    // 시계·주얼리 중고는 데이터에 등급이 있어도 구구스 화면에는 USED(등급을 판단할 수 없음)로 나와서 넘기지 않는다
    grade: ["시계", "주얼리"].includes(el.oprtCtgrNm1) && el.gdsGrdNm !== "N" ? "" : el.gdsGrdNm,
    time: new Date(`${el.ltlyRegDtm}+09:00`).getTime() / 1000, // 한국 시간인데 시간대 표시가 없다
  }));
};

export const GET = marketProxy("gugus", search);
