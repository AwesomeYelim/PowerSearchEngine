import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import classNames from "classnames";
import Logo from "../../asset/image/logo.png";
import search from "../../asset/image/search.svg";
import { Item } from "./SearchItem";
import { Loading } from "./Loading";
import "./CtSearch.scss";

export type List<T extends keyof Data = keyof Data> = {
  rank: `${T} ${number} ${number}`;
  title: string;
  content: string;
  link: string;
  img: string;
  region: string;
  price: string;
  time?: number;
};

type Obj = List & { [key in string]: string | boolean | null | [] | number };

type Market = "bunjang" | "daangn" | "jungna";

type Data = { [key in Market]: List[] };

/** 필터 칩과 카드에 쓰는 마켓 이름 (칩 순서도 이 순서) */
export const MARKET_NAME: { [key in Market]: string } = {
  bunjang: "번개장터",
  jungna: "중고나라",
  daangn: "당근마켓",
};

/** 당근마켓은 브라우저에서 직접 읽을 수 없어서(CORS) 검색 결과만 돌려주는 프록시를 거친다 (hongyelim 블로그의 /api/daangn) */
const DAANGN_PROXY = "https://hongyelim.vercel.app/api/daangn";

const priceComma = (price: number) => new Intl.NumberFormat("ko-KR").format(price);

export const marketOf = (item: List) => item.rank.split(" ")[0] as Market;

/** 주소창의 ?q= 검색어 (공유한 주소로 들어오거나 뒤로가기 했을 때 같은 검색을 다시 보여 준다) */
const queryFromUrl = () => new URLSearchParams(window.location.search).get("q") ?? "";

/** 마켓 세 곳을 따로 불러서 한 곳이 실패해도 나머지 결과는 돌려준다 */
const fetchMarkets = async (value: string, pageNum: number, cursor: string | null) => {
  const bunjang: Promise<{ list: List[]; next: string | null }> =
    pageNum > 1 && !cursor
      ? Promise.resolve({ list: [], next: null })
      : axios
          .get("https://api.bunjang.co.kr/api/search/v8/web/search", {
            params: {
              q: value,
              policyKey: "pw.product.keyword",
              sort: "latest",
              ...(pageNum > 1 && { cursor }),
            },
          })
          .then(({ data }) => {
            const { data: list, cursor: next } = data.data.responses.mainGrid.searchResponse;

            return {
              next: next ?? null,
              list: list
                .filter((el: Obj) => el.type === "PRODUCT")
                .map((el: Obj, i: number) => {
                  const { name, updatedAt, price, productImage, pid } = el;

                  return {
                    rank: `bunjang ${pageNum} ${i + 1}`,
                    title: name,
                    content: name,
                    link: `https://m.bunjang.co.kr/products/${pid}`,
                    img: (productImage as string).replace("{res}", "360"),
                    region: "",
                    price: `${priceComma(+price)}원`,
                    time: new Date(updatedAt as string).getTime() / 1000,
                  };
                }),
            };
          });
  const jungna: Promise<List[]> = axios
    .post("https://search-api.joongna.com/v3/category/search", {
      categoryFilter: [{ categoryDepth: 0, categorySeq: 0 }],
      firstQuantity: 80,
      jnPayYn: "ALL",
      keywordSource: "INPUT_KEYWORD",
      osType: 2,
      page: pageNum,
      parcelFeeYn: "ALL",
      priceFilter: { maxPrice: 2000000000, minPrice: 0 },
      maxPrice: 2000000000,
      minPrice: 0,
      productFilterType: "ALL",
      quantity: 80,
      registPeriod: "ALL",
      saleYn: "SALE_N",
      searchWord: value as string,
      sort: "RECENT_SORT",
    })
    .then(({ data }) =>
      data.data.items.map((el: Obj, i: number) => {
        const { title, sortDate, price, locationNames, url, seq } = el;
        const [local] = locationNames as string[];
        return {
          rank: `jungna ${pageNum} ${i + 1}`,
          title,
          content: title,
          link: `https://web.joongna.com/product/${seq}`,
          img: url,
          region: local,
          price: `${priceComma(+price)}원`,
          time: new Date(sortDate as string).getTime() / 1000,
        };
      })
    );

  // 프록시는 한 번에 약 56개를 주고 페이지 넘김이 없다
  const daangn: Promise<List[]> =
    pageNum > 1
      ? Promise.resolve([])
      : axios.get(DAANGN_PROXY, { params: { q: value } }).then(({ data }) =>
          data.items.map((el: Obj, i: number) => {
            const { title, price, img, link, region, time } = el;
            return {
              rank: `daangn ${pageNum} ${i + 1}`,
              title,
              content: title,
              link,
              img,
              region,
              price: `${priceComma(+price)}원`,
              time,
            };
          })
        );

  const [bunjangRes, jungnaRes, daangnRes] = await Promise.allSettled([bunjang, jungna, daangn]);
  return { bunjangRes, jungnaRes, daangnRes };
};

const CtSearch = (): JSX.Element => {
  const [keyword, setKeyword] = useState<string>(queryFromUrl);
  const [data, setData] = useState<List[]>([]);
  /** 첫 페이지 로딩(화면 전체 로딩) */
  const [loading, setLoading] = useState<boolean>(false);
  /** 다음 페이지 로딩(목록 아래 작은 표시) */
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [searched, setSearched] = useState<string>("");
  const [failed, setFailed] = useState<string[]>([]);
  /** 필터 칩으로 끈 마켓: 이미 받은 목록에서 숨기기만 하고 다시 부르지 않는다 */
  const [hidden, setHidden] = useState<Market[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const page = useRef<number>(1);
  /** 번개장터 다음 페이지 cursor (page 번호를 받지 않음) */
  const bunjangCursor = useRef<string | null>(null);
  /** 당근마켓은 첫 페이지에서만 부른다: 그때 실패했는지를 다음 페이지에서도 알린다 */
  const daangnFailed = useRef<boolean>(false);
  /** 새 검색마다 1씩 올린다: 늦게 온 이전 검색어의 응답은 버린다 */
  const searchToken = useRef<number>(0);
  const inFlight = useRef<boolean>(false);
  const hasMore = useRef<boolean>(false);

  const runSearch = useCallback(async (value: string, pageNum: number) => {
    const token = pageNum === 1 ? ++searchToken.current : searchToken.current;
    if (pageNum === 1) {
      page.current = 1;
      bunjangCursor.current = null;
      setData([]);
      setSearched(value);
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    inFlight.current = true;

    // 응답 전에 다시 불려도 같은 cursor 를 두 번 쓰지 않게 꺼내 두고 비운다
    const cursor = bunjangCursor.current;
    bunjangCursor.current = null;

    try {
      const { bunjangRes, jungnaRes, daangnRes } = await fetchMarkets(value, pageNum, cursor);
      if (token !== searchToken.current) return;

      if (bunjangRes.status === "fulfilled") bunjangCursor.current = bunjangRes.value.next;
      const jungnaList = jungnaRes.status === "fulfilled" ? jungnaRes.value : [];
      const daangnList = daangnRes.status === "fulfilled" ? daangnRes.value : [];
      const bunjangList = bunjangRes.status === "fulfilled" ? bunjangRes.value.list : [];

      if (bunjangRes.status === "rejected") console.log(bunjangRes.reason);
      if (jungnaRes.status === "rejected") console.log(jungnaRes.reason);
      if (daangnRes.status === "rejected") console.log(daangnRes.reason);
      if (pageNum === 1) daangnFailed.current = daangnRes.status === "rejected";
      // 번개장터 cursor 도 없고 중고나라도 빈 페이지면 더 부를 것이 없다
      hasMore.current = !!bunjangCursor.current || jungnaList.length > 0;

      setFailed([
        ...(daangnFailed.current ? [MARKET_NAME.daangn] : []),
        ...(bunjangRes.status === "rejected" ? [MARKET_NAME.bunjang] : []),
        ...(jungnaRes.status === "rejected" ? [MARKET_NAME.jungna] : []),
      ]);
      // 받은 페이지 안에서만 최신순으로 정렬해 뒤에 붙인다: 전체를 다시 정렬하면 새 페이지가 화면 위쪽에 끼어들어
      // 목록 끝(오래된 당근 매물)이 계속 보이고 무한 스크롤이 멈추지 않는다
      const pageItems = [...bunjangList, ...jungnaList, ...daangnList].sort(
        (a, b) => (b.time as number) - (a.time as number)
      );
      setData((prev) => [...prev, ...pageItems]);
    } catch (error) {
      console.log(error);
    } finally {
      if (token === searchToken.current) {
        inFlight.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  const submitHandler = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = keyword.trim();
    if (!value) return;
    // 검색하면 휴대폰 키보드를 닫는다
    inputRef.current?.blur();
    if (value !== queryFromUrl()) {
      const url = new URL(window.location.href);
      url.searchParams.set("q", value);
      window.history.pushState(null, "", url);
    }
    window.scrollTo(0, 0);
    runSearch(value, 1);
  };

  const visible = data.filter((item) => !hidden.includes(marketOf(item)));

  /** 처음 열 때와 뒤로/앞으로 가기: 주소의 ?q= 로 검색한다 */
  useEffect(() => {
    const fromUrl = () => {
      const value = queryFromUrl();
      setKeyword(value);
      if (value) {
        runSearch(value, 1);
      } else {
        searchToken.current++;
        inFlight.current = false;
        hasMore.current = false;
        setData([]);
        setSearched("");
        setFailed([]);
        setLoading(false);
        setLoadingMore(false);
      }
    };
    fromUrl();
    window.addEventListener("popstate", fromUrl);
    return () => window.removeEventListener("popstate", fromUrl);
  }, [runSearch]);

  /** 무한 스크롤: 목록 끝 표시가 화면 가까이 오면 다음 페이지를 부른다 (보이는 개수가 늘 때마다 다시 붙여, 끝이 아직 보이면 이어서 부름) */
  useEffect(() => {
    const el = sentinelRef.current;
    // 칩으로 전부 끄면 보이는 것이 없어 끝 표시가 계속 보이므로 부르지 않는다
    if (!el || !visible.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || inFlight.current || !hasMore.current) return;
        page.current += 1;
        runSearch(searched, page.current);
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible.length, searched, runSearch]);

  const toggleMarket = (market: Market) =>
    setHidden((prev) => (prev.includes(market) ? prev.filter((m) => m !== market) : [...prev, market]));

  return (
    <div className="wrap">
      {loading && <Loading />}
      <header className="search_bar">
        <form onSubmit={submitHandler}>
          <label htmlFor="name">
            <img src={Logo} alt="PowerSearch" />
          </label>
          <div className="input_wrap">
            <input
              ref={inputRef}
              type="search"
              id="name"
              name="name"
              enterKeyHint="search"
              autoComplete="off"
              required
              placeholder="검색어를 입력하세요."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <button type="submit" aria-label="검색">
              <img className="search_i" src={search} alt="" />
            </button>
          </div>
        </form>
        {!!data.length && (
          <div className="chips">
            {(Object.keys(MARKET_NAME) as Market[]).map((market) => (
              <button
                type="button"
                key={market}
                className={classNames("chip", market, { off: hidden.includes(market) })}
                aria-pressed={!hidden.includes(market)}
                onClick={() => toggleMarket(market)}
              >
                <i />
                {MARKET_NAME[market]} {data.filter((item) => marketOf(item) === market).length}
              </button>
            ))}
          </div>
        )}
      </header>
      {!!failed.length && <p className="notice">{failed.join(", ")} 검색 결과는 가져오지 못했습니다.</p>}
      {!loading && searched && !visible.length && !loadingMore && <p className="empty">검색 결과가 없습니다.</p>}
      <div className="data_list">
        {visible.map((item) => (
          <Item key={item.rank} {...item} />
        ))}
      </div>
      <div ref={sentinelRef} className="sentinel">
        {loadingMore && "불러오는 중…"}
      </div>
    </div>
  );
};

export default CtSearch;
