import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import classNames from "classnames";
import Logo from "../../asset/image/logo.png";
import LogoMobile from "../../asset/image/logo_m.png";
import search from "../../asset/image/search.svg";
import { Item } from "./SearchItem";
import { Skeleton } from "./Skeleton";
import { Home, RecentDropdown } from "./Recent";
import { addRecent, clearRecent, loadRecent, removeRecent } from "../../common/recent";
import { addWatch, loadWatch, markSeen, removeWatch } from "../../common/watch";
import { similarKeywords } from "../../common/similar";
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
  /** 검수·인증·상태 배지 (번개케어, 공식 판매자, 셀프검수, 인증셀러, 구구스 등급, 후루츠패밀리 사이즈 등) */
  badges?: string[];
};

type Obj = List & { [key in string]: string | boolean | null | [] | number };

type Market = "bunjang" | "daangn" | "jungna" | "fruits" | "gugus";

type Data = { [key in Market]: List[] };

/** 필터 칩과 카드에 쓰는 마켓 이름 (칩 순서도 이 순서) */
export const MARKET_NAME: { [key in Market]: string } = {
  bunjang: "번개장터",
  jungna: "중고나라",
  daangn: "당근마켓",
  fruits: "후루츠패밀리",
  gugus: "구구스",
};

/** 번개장터·중고나라 말고는 브라우저에서 직접 읽을 수 없어서(CORS) 검색 결과만 돌려주는 프록시를 거친다 (이 저장소의 proxy/ 폴더, Vercel 에 따로 올린다) */
const PROXY = "https://power-search-proxy.vercel.app/api";

/** 옷·명품만 파는 마켓: 결과가 없는 검색어가 많아서 결과가 있을 때만 칩을 보인다 */
const FASHION: Market[] = ["fruits", "gugus"];

const priceComma = (price: number) => new Intl.NumberFormat("ko-KR").format(price);

export const marketOf = (item: List) => item.rank.split(" ")[0] as Market;

type Sort = "latest" | "low" | "high";

const SORT_NAME: { [key in Sort]: string } = {
  latest: "최신순",
  low: "낮은 가격순",
  high: "높은 가격순",
};

/** "200,000원" → 200000. 가격이 없거나 0원(나눔·가격 미정)이면 0 */
const priceOf = (item: List) => Number(item.price.replace(/[^0-9]/g, "")) || 0;

/** 350000 → "35만원", 만 원 아래는 8,500원 그대로 */
const wonShort = (price: number) =>
  price < 10000 ? `${priceComma(price)}원` : `${new Intl.NumberFormat("ko-KR", { notation: "compact" }).format(price)}원`;

/** 가격순 정렬: 가격이 0인 매물은 방향과 상관없이 맨 뒤로 */
const byPrice = (sort: Sort) => (a: List, b: List) => {
  const [pa, pb] = [priceOf(a), priceOf(b)];
  if (!pa || !pb) return pa ? -1 : pb ? 1 : 0;
  return sort === "low" ? pa - pb : pb - pa;
};

const byLatest = (a: List, b: List) => (b.time as number) - (a.time as number);

/** 시세 한 줄: 가격이 있는 매물의 중간값·최저·최고 */
const priceSummary = (list: List[]) => {
  const prices = list.map(priceOf).filter(Boolean).sort((a, b) => a - b);
  if (!prices.length) return null;
  const mid = prices.length >> 1;
  const median = prices.length % 2 ? prices[mid] : Math.round((prices[mid - 1] + prices[mid]) / 2);
  return { count: prices.length, median, min: prices[0], max: prices[prices.length - 1] };
};

/** 가격(만원 단위로 입력)·제외어 필터. 이미 받은 목록에서 골라 보여 줄 뿐 다시 부르지 않는다 */
type Filter = { min: string; max: string; exclude: string };

const NO_FILTER: Filter = { min: "", max: "", exclude: "" };

/** 쉼표나 띄어쓰기로 나눈 제외어 */
const wordsOf = (exclude: string) => exclude.toLowerCase().split(/[,\s]+/).filter(Boolean);

const matchFilter = (filter: Filter) => {
  const min = Number(filter.min) * 10000;
  const max = Number(filter.max) * 10000;
  const words = wordsOf(filter.exclude);
  return (item: List) => {
    const price = priceOf(item);
    const title = item.title.toLowerCase();
    return (!min || price >= min) && (!max || price <= max) && !words.some((word) => title.includes(word));
  };
};

/** 번개장터·중고나라 결과를 한 목록으로 (실패한 마켓은 빈 목록) */
const flatten = ({ bunjangRes, jungnaRes }: Awaited<ReturnType<typeof fetchMarkets>>) => [
  ...(bunjangRes.status === "fulfilled" ? bunjangRes.value.list : []),
  ...(jungnaRes.status === "fulfilled" ? jungnaRes.value : []),
];

/** 주소창의 ?q= 검색어 (공유한 주소로 들어오거나 뒤로가기 했을 때 같은 검색을 다시 보여 준다) */
const queryFromUrl = () => new URLSearchParams(window.location.search).get("q") ?? "";

/** 번개장터·중고나라를 따로 불러서 한 곳이 실패해도 나머지 결과는 돌려준다 (나머지 마켓은 fetchProxy) */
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
                // 예약중·판매완료로 표시된 매물은 뺀다
                .filter((el: Obj) => el.type === "PRODUCT" && (el.status ?? "SELLING") === "SELLING")
                .map((el: Obj, i: number) => {
                  const { name, updatedAt, price, productImage, pid, care, shop } = el;

                  return {
                    rank: `bunjang ${pageNum} ${i + 1}`,
                    title: name,
                    content: name,
                    link: `https://m.bunjang.co.kr/products/${pid}`,
                    img: (productImage as string).replace("{res}", "360"),
                    region: "",
                    price: `${priceComma(+price)}원`,
                    time: new Date(updatedAt as string).getTime() / 1000,
                    badges: [
                      ...(care ? ["번개케어"] : []),
                      ...((shop as unknown as { isOfficialSeller?: boolean })?.isOfficialSeller ? ["공식 판매자"] : []),
                    ],
                  };
                }),
            };
          });
  const jungna: Promise<List[]> = axios
    .post("https://search-api.joongna.com/v3/category/search", {
      categoryFilter: [{ categoryDepth: 0, categorySeq: 0 }],
      firstQuantity: 100, // 한 번에 받을 수 있는 최대
      jnPayYn: "ALL",
      keywordSource: "INPUT_KEYWORD",
      osType: 2,
      page: pageNum - 1, // 중고나라는 0쪽이 첫 페이지
      parcelFeeYn: "ALL",
      priceFilter: { maxPrice: 2000000000, minPrice: 0 },
      maxPrice: 2000000000,
      minPrice: 0,
      productFilterType: "ALL",
      quantity: 100,
      registPeriod: "ALL",
      saleYn: "SALE_N",
      searchWord: value as string,
      sort: "RECENT_SORT",
    })
    .then(({ data }) =>
      data.data.items.map((el: Obj, i: number) => {
        const { title, sortDate, price, locationNames, url, seq, selfAuditFlag, certifySellerFlag } = el;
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
          badges: [...(selfAuditFlag ? ["셀프검수"] : []), ...(certifySellerFlag ? ["인증셀러"] : [])],
        };
      })
    );

  const [bunjangRes, jungnaRes] = await Promise.allSettled([bunjang, jungna]);
  return { bunjangRes, jungnaRes };
};

/** 프록시는 페이지 넘김이 없다. 당근마켓은 한 번에 약 56개라 다음 페이지에서는 비슷한 검색어로 부른다. 처음 찾는 검색어는 4~6초 걸린다 */
const fetchProxy = (market: Market, value: string, pageNum: number): Promise<List[]> =>
  axios.get(`${PROXY}/${market}`, { params: { q: value } }).then(({ data }) =>
    data.items.map((el: Obj, i: number) => {
      const { title, price, img, link, region, time, grade, condition, size } = el;
      return {
        rank: `${market} ${pageNum} ${i + 1}`,
        title,
        content: title,
        link,
        img,
        region,
        price: `${priceComma(+price)}원`,
        time,
        badges: [
          ...(market === "gugus" ? ["정품 감정"] : []),
          ...(grade ? [grade === "N" ? "미사용신품" : `${grade}등급`] : []),
          ...(condition === "NEW" ? ["새상품"] : []),
          ...(size ? [`사이즈 ${size}`] : []),
        ],
      };
    })
  );

const CtSearch = (): JSX.Element => {
  const [keyword, setKeyword] = useState<string>(queryFromUrl);
  const [data, setData] = useState<List[]>([]);
  /** 첫 페이지 로딩(카드 자리 스켈레톤) */
  const [loading, setLoading] = useState<boolean>(false);
  /** 다음 페이지 로딩(목록 아래 작은 표시) */
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  /** 아직 기다리는 프록시 마켓: 번개장터·중고나라를 먼저 보여 주고 오는 대로 목록에 끼운다 */
  const [pending, setPending] = useState<Market[]>([]);
  const [searched, setSearched] = useState<string>("");
  const [failed, setFailed] = useState<string[]>([]);
  /** 필터 칩으로 고른 마켓(비면 전체): 이미 받은 목록에서 골라 보여 줄 뿐 다시 부르지 않는다 */
  const [selected, setSelected] = useState<Market[]>([]);
  const [sort, setSort] = useState<Sort>("latest");
  const [recent, setRecent] = useState<string[]>(loadRecent);
  /** 검색창을 누르고 있는 동안 최근 검색어 목록을 펼친다 */
  const [focused, setFocused] = useState<boolean>(false);
  /** 가격순일 때 "더 불러오기" 버튼을 보일지 (hasMore 는 ref 라 화면 갱신용으로 따로 둔다) */
  const [canLoadMore, setCanLoadMore] = useState<boolean>(false);
  const [watch, setWatch] = useState(loadWatch);
  /** 지금 검색어를 저장해 둔 키워드로 지난번에 본 시각(초). 저장하지 않은 검색어면 null */
  const [newSince, setNewSince] = useState<number | null>(null);
  /** 홈 화면: 저장한 키워드마다 새 매물 수 (첫 페이지 기준) */
  const [newCount, setNewCount] = useState<{ [q in string]: number }>({});
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [filterOpen, setFilterOpen] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const page = useRef<number>(1);
  /** 번개장터 다음 페이지 cursor (page 번호를 받지 않음) */
  const bunjangCursor = useRef<string | null>(null);
  /** 당근마켓에서 이어서 찾을 비슷한 검색어: 다음 페이지를 부를 때마다 하나씩 쓴다 */
  const similar = useRef<string[]>([]);
  /** 첫 페이지에서 실패한 프록시 마켓: 다음 페이지에서도 알린다 */
  const proxyFailed = useRef<Market[]>([]);
  /** 새 검색마다 1씩 올린다: 늦게 온 이전 검색어의 응답은 버린다 */
  const searchToken = useRef<number>(0);
  const inFlight = useRef<boolean>(false);
  const hasMore = useRef<boolean>(false);

  const runSearch = useCallback(async (value: string, pageNum: number) => {
    const token = pageNum === 1 ? ++searchToken.current : searchToken.current;
    if (pageNum === 1) {
      page.current = 1;
      bunjangCursor.current = null;
      proxyFailed.current = [];
      setData([]);
      setSearched(value);
      setLoading(true);
      setRecent((prev) => addRecent(prev, value));
    } else {
      setLoadingMore(true);
    }
    inFlight.current = true;

    // 응답 전에 다시 불려도 같은 cursor 를 두 번 쓰지 않게 꺼내 두고 비운다
    const cursor = bunjangCursor.current;
    bunjangCursor.current = null;

    // 저장한 키워드면 지난번에 본 시각 뒤에 올라온 매물에 "새 매물"을 붙인다
    const since = pageNum === 1 ? loadWatch().find((w) => w.q === value)?.seen ?? null : null;
    if (pageNum === 1) setNewSince(since);

    // 프록시 마켓은 같이 부르기만 하고, 번개장터·중고나라를 먼저 보여 준 뒤에 끼운다. 다음 페이지부터는 당근마켓에서 비슷한 검색어만 하나씩 찾는다
    // (cursor 처럼 꺼내 두고 비워서 한 번에 하나만 부른다. 실패하면 빈 채로 남아 더 부르지 않는다)
    const words = pageNum === 1 ? [value] : similar.current;
    similar.current = [];
    const markets: Market[] = pageNum === 1 ? ["daangn", ...FASHION] : words.length ? ["daangn"] : [];
    const proxied = markets.map((market) => Promise.allSettled([fetchProxy(market, words[0], pageNum)]));
    setPending((prev) => (pageNum === 1 ? markets : [...prev, ...markets]));

    try {
      const res = await fetchMarkets(value, pageNum, cursor);
      const { bunjangRes, jungnaRes } = res;
      if (token !== searchToken.current) return;

      if (bunjangRes.status === "fulfilled") bunjangCursor.current = bunjangRes.value.next;
      const jungnaList = jungnaRes.status === "fulfilled" ? jungnaRes.value : [];

      if (bunjangRes.status === "rejected") console.log(bunjangRes.reason);
      if (jungnaRes.status === "rejected") console.log(jungnaRes.reason);
      // 번개장터 cursor 도 없고 중고나라도 빈 페이지고 당근마켓에서 찾을 비슷한 검색어도 없으면 더 부를 것이 없다
      hasMore.current = !!bunjangCursor.current || jungnaList.length > 0 || similar.current.length > 0;
      setCanLoadMore(hasMore.current);

      setFailed([
        ...proxyFailed.current.map((market) => MARKET_NAME[market]),
        ...(bunjangRes.status === "rejected" ? [MARKET_NAME.bunjang] : []),
        ...(jungnaRes.status === "rejected" ? [MARKET_NAME.jungna] : []),
      ]);
      // 받은 페이지 안에서만 최신순으로 정렬해 뒤에 붙인다: 전체를 다시 정렬하면 새 페이지가 화면 위쪽에 끼어들어
      // 목록 끝(오래된 당근 매물)이 계속 보이고 무한 스크롤이 멈추지 않는다
      const pageItems = flatten(res).sort(byLatest);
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

    await Promise.all(
      markets.map(async (market, i) => {
        const [res] = await proxied[i];
        if (token !== searchToken.current) return;
        if (res.status === "fulfilled") {
          if (market === "daangn") {
            similar.current = pageNum === 1 ? similarKeywords(value, res.value.map(({ title }) => title)) : words.slice(1);
            if (similar.current.length) {
              hasMore.current = true;
              setCanLoadMore(true);
            }
          }
          // 맨 위에 있으면 전체를 최신순으로 다시 놓고, 이미 내려 보고 있으면 보이는 카드가 밀리지 않게 그 아래에만 끼운다
          const passed =
            window.scrollY > 0
              ? Array.from(listRef.current?.children ?? []).filter((el) => el.getBoundingClientRect().top < window.innerHeight)
              : [];
          const last = passed[passed.length - 1]?.className; // 카드의 className 이 rank 다
          setData((prev) => {
            const keep = prev.findIndex((item) => item.rank === last) + 1;
            const links = new Set(prev.map((item) => item.link));
            const added = res.value.filter((item) => !links.has(item.link)); // 비슷한 검색어끼리는 같은 매물이 겹친다
            return [...prev.slice(0, keep), ...[...prev.slice(keep), ...added].sort(byLatest)];
          });
        } else {
          console.log(res.reason);
          // 비슷한 검색어는 덤으로 찾는 것이라 실패해도 알리지 않는다
          if (pageNum === 1) {
            proxyFailed.current.unshift(market);
            setFailed((prev) => [MARKET_NAME[market], ...prev]);
          }
        }
        setPending((prev) => prev.filter((el) => el !== market));
      })
    );
    // 마켓을 다 받은 뒤에 본 시각을 옮긴다 (먼저 옮기면 개발 모드에서 두 번 부를 때 새 매물 표시가 사라짐)
    if (since !== null && token === searchToken.current) setWatch((prev) => markSeen(prev, value));
  }, []);

  /** 검색창 제출, 최근·예시 검색어 누름 */
  const searchFor = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    setKeyword(value);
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

  const submitHandler = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    searchFor(keyword);
  };

  const loadMore = useCallback(() => {
    if (inFlight.current || !hasMore.current) return;
    page.current += 1;
    runSearch(searched, page.current);
  }, [searched, runSearch]);

  /** 켠 필터 조건 수 (가격 최소·최대, 제외어) */
  const filterCount = [filter.min, filter.max, filter.exclude.trim()].filter(Boolean).length;
  const filtered = filterCount ? data.filter(matchFilter(filter)) : data;
  const visible = selected.length ? filtered.filter((item) => selected.includes(marketOf(item))) : filtered;
  /** 최신순이고 필터가 없을 때만 스크롤로 이어 부른다. 아니면 새 페이지가 목록 중간에 끼거나 하나도 안 보일 수 있어 버튼으로 부른다 */
  const autoLoad = sort === "latest" && !filterCount;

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
        setPending([]);
        setCanLoadMore(false);
      }
    };
    fromUrl();
    window.addEventListener("popstate", fromUrl);
    return () => window.removeEventListener("popstate", fromUrl);
  }, [runSearch]);

  /** 무한 스크롤: 목록 끝 표시가 화면 가까이 오면 다음 페이지를 부른다 (보이는 개수가 늘거나 프록시 마켓이 올 때마다 다시 붙여, 끝이 아직 보이면 이어서 부름) */
  useEffect(() => {
    const el = sentinelRef.current;
    // 칩으로 전부 끄면 보이는 것이 없어 끝 표시가 계속 보이므로 부르지 않는다.
    // 가격순·필터는 버튼으로 부른다 (autoLoad 설명)
    if (!el || !visible.length || !autoLoad) return;
    const observer = new IntersectionObserver(
      (entries) => {
        // 변화가 여러 개 한꺼번에 오기도 한다: 첫 번째만 보면 끝이 보이는데도 멈출 수 있어 마지막 것으로 판단한다
        if (entries[entries.length - 1].isIntersecting) loadMore();
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible.length, autoLoad, loadMore, pending.length]);

  /**
   * 홈 화면에 올 때마다 저장한 키워드의 첫 페이지를 불러 지난번 본 뒤로 올라온 매물 수를 센다
   * (후루츠패밀리·구구스는 키워드마다 요청이 두 개씩 늘어 세지 않는다)
   */
  useEffect(() => {
    if (searched) return;
    let alive = true;
    loadWatch().forEach(async ({ q, seen }) => {
      const [res, daangn] = await Promise.all([fetchMarkets(q, 1, null), fetchProxy("daangn", q, 1).catch(() => [])]);
      const count = [...flatten(res), ...daangn].filter((item) => (item.time as number) > seen).length;
      if (alive) setNewCount((prev) => ({ ...prev, [q]: count }));
    });
    return () => {
      alive = false;
    };
  }, [searched]);

  const savedNow = watch.some((w) => w.q === searched);
  const toggleWatch = () => setWatch((prev) => (savedNow ? removeWatch(prev, searched) : addWatch(prev, searched)));

  const toggleMarket = (market: Market) =>
    setSelected((prev) => (prev.includes(market) ? prev.filter((m) => m !== market) : [...prev, market]));

  /** 아직 보여 줄 것이 없는 동안 (번개장터·중고나라가 0건이면 나머지 마켓까지 기다린다) */
  const waiting = loading || (!!pending.length && !data.length);
  /** 칩을 골랐으면 고른 마켓 가운데 아직 안 온 곳만 알린다 */
  const awaited = pending.find((market) => !selected.length || selected.includes(market));
  const pendingText = awaited && `${MARKET_NAME[awaited]} 불러오는 중…`;
  const shown = sort === "latest" ? visible : [...visible].sort(byPrice(sort));
  /** 칩으로 보일 마켓: 옷·명품 마켓은 결과가 있을 때만 (앞 검색에서 골라 둔 칩은 풀 수 있게 남긴다) */
  const chips = (Object.keys(MARKET_NAME) as Market[]).filter(
    (market) => !FASHION.includes(market) || selected.includes(market) || data.some((item) => marketOf(item) === market)
  );
  const summary = priceSummary(visible);
  const recentProps = {
    recent,
    onPick: searchFor,
    onRemove: (value: string) => setRecent((prev) => removeRecent(prev, value)),
    onClear: () => setRecent(clearRecent()),
  };

  return (
    <div className="wrap">
      <header className="search_bar">
        <form onSubmit={submitHandler}>
          <label htmlFor="name">
            {/* 휴대폰은 검색창 폭을 지키려고 "+" 를 뺀 로고를 쓴다 */}
            <picture>
              <source media="(max-width: 480px)" srcSet={LogoMobile} />
              <img src={Logo} alt="PowerSearch" />
            </picture>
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
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
            <button type="submit" aria-label="검색">
              <img className="search_i" src={search} alt="" />
            </button>
          </div>
          {focused && !!recent.length && <RecentDropdown {...recentProps} />}
        </form>
        {!!data.length && (
          <div className="chips">
            <button
              type="button"
              className={classNames("chip", "all", { on: !selected.length })}
              aria-pressed={!selected.length}
              onClick={() => setSelected([])}
            >
              전체 {filtered.length}
            </button>
            {chips.map((market) => (
              <button
                type="button"
                key={market}
                className={classNames("chip", market, { on: selected.includes(market) })}
                aria-pressed={selected.includes(market)}
                onClick={() => toggleMarket(market)}
              >
                <i />
                {MARKET_NAME[market]}{" "}
                {filtered.filter((item) => marketOf(item) === market).length || (pending.includes(market) ? "…" : 0)}
              </button>
            ))}
          </div>
        )}
      </header>
      {!!failed.length && <p className="notice">{failed.join(", ")} 검색 결과는 가져오지 못했습니다.</p>}
      {!searched && !loading && (
        <Home
          {...recentProps}
          watch={watch}
          newCount={newCount}
          onRemoveWatch={(value: string) => setWatch((prev) => removeWatch(prev, value))}
        />
      )}
      {waiting && <Skeleton />}
      {!!data.length && (
        <div className="list_head">
          {summary && (
            <p className="summary">
              <span>
                시세 <strong>{wonShort(summary.median)}</strong>
              </span>
              <span>
                {wonShort(summary.min)} ~ {wonShort(summary.max)}
              </span>
              <span className="count">{pendingText || `불러온 ${summary.count}개 기준`}</span>
            </p>
          )}
          <div className="tools">
            <button type="button" className={classNames("tool", { on: savedNow })} aria-pressed={savedNow} onClick={toggleWatch}>
              {savedNow ? "★ 저장됨" : "☆ 키워드 저장"}
            </button>
            <button
              type="button"
              className={classNames("tool", { on: !!filterCount })}
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((open) => !open)}
            >
              필터{filterCount ? ` ${filterCount}` : ""}
            </button>
            <select value={sort} aria-label="정렬" onChange={(e) => setSort(e.target.value as Sort)}>
              {(Object.keys(SORT_NAME) as Sort[]).map((key) => (
                <option key={key} value={key}>
                  {SORT_NAME[key]}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {!!data.length && filterOpen && (
        <div className="filter_panel">
          <label>
            가격
            <input
              inputMode="numeric"
              placeholder="최소"
              aria-label="최소 가격(만원)"
              value={filter.min}
              onChange={(e) => setFilter({ ...filter, min: e.target.value.replace(/[^0-9]/g, "") })}
            />
            ~
            <input
              inputMode="numeric"
              placeholder="최대"
              aria-label="최대 가격(만원)"
              value={filter.max}
              onChange={(e) => setFilter({ ...filter, max: e.target.value.replace(/[^0-9]/g, "") })}
            />
            만원
          </label>
          <label>
            제외어
            <input
              className="exclude"
              placeholder="예: 케이스, 삽니다"
              value={filter.exclude}
              onChange={(e) => setFilter({ ...filter, exclude: e.target.value })}
            />
          </label>
          {!!filterCount && (
            <button type="button" className="reset" onClick={() => setFilter(NO_FILTER)}>
              초기화
            </button>
          )}
        </div>
      )}
      {!waiting && searched && !visible.length && !loadingMore && (
        <p className="empty">
          {pendingText || (data.length ? "조건에 맞는 매물이 없습니다." : "검색 결과가 없습니다.")}
        </p>
      )}
      <div ref={listRef} className="data_list">
        {shown.map((item) => (
          <Item key={item.rank} {...item} fresh={newSince !== null && (item.time as number) > newSince} />
        ))}
      </div>
      <div ref={sentinelRef} className="sentinel">
        {loadingMore || (!!pending.length && !waiting && (autoLoad || !canLoadMore))
          ? "불러오는 중…"
          : !autoLoad &&
            canLoadMore &&
            !!data.length && (
              <button type="button" className="more" onClick={loadMore}>
                더 불러오기
              </button>
            )}
      </div>
    </div>
  );
};

export default CtSearch;
