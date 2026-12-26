/**
 * 중고마켓 검색 프록시의 공통 부분 (이름이 _ 로 시작해서 Vercel 이 주소로 만들지 않는다)
 * 다른 사이트의 브라우저 요청을 허용하지 않는(CORS) 마켓을 여기서 대신 받아 검색 결과만 돌려준다.
 * GET /api/<마켓>?q=<검색어> -> { items: [...] }
 * 가는 곳은 마켓마다 검색 주소 하나로 고정이고, 부를 수 있는 곳은 ALLOW 의 Origin 뿐이다.
 */
const ALLOW = ["https://awesomeyelim.github.io", "http://localhost:3000", "http://localhost:3456"];

export const marketProxy = (market: string, search: (q: string) => Promise<object[]>) => async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !ALLOW.includes(origin)) {
    return Response.json({ error: "origin not allowed" }, { status: 403 });
  }
  // Vary 가 없으면 주소를 직접 연 사람(Origin 없음)의 저장된 응답이 사이트에 넘어가 브라우저가 막는다
  const headers: Record<string, string> = { Vary: "Origin" };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (!q || q.length > 60) {
    return Response.json({ error: "q is required (60 characters at most)" }, { status: 400, headers });
  }

  try {
    // 같은 검색어는 60초 동안 Vercel 이 저장한 응답을 준다
    return Response.json({ items: await search(q) }, { headers: { ...headers, "Cache-Control": "s-maxage=60" } });
  } catch (error) {
    console.log(error);
    return Response.json({ error: `${market} request failed` }, { status: 502, headers });
  }
};
