import React, { useCallback, useEffect, useRef, useState } from "react";
import cheerio, { AnyNode, BasicAcceptedElems } from "cheerio";
import axios from "axios";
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

type Data = { [key in "bunjang" | "daangn" | "jungna"]: List[] };

const CtSearch = (): JSX.Element => {
  const [data, setData] = useState<List[]>();
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState<string[]>([]);
  const divRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  /** 번개장터 다음 페이지 cursor (page 번호를 받지 않음) */
  const bunjangCursor = useRef<string | null>(null);

  let pageCount = 1;

  const submitHandler = async (e: React.FormEvent<HTMLFormElement> | React.RefObject<HTMLFormElement>, pageNum = 1) => {
    setLoading(() => true);
    if (pageNum === 1) {
      setData([]);
      (e as React.FormEvent<HTMLFormElement>).preventDefault();
    }

    type Custom = HTMLFormElement & { name: { value: string } };

    const {
      name: { value },
    } =
      pageNum === 1
        ? ((e as React.FormEvent<HTMLFormElement>).target as Custom)
        : ((e as React.RefObject<HTMLFormElement>).current as Custom);

    // 응답 전에 스크롤로 다시 불려도 같은 cursor 를 두 번 쓰지 않게 꺼내 두고 비운다
    const cursor = bunjangCursor.current;
    bunjangCursor.current = null;

    const priceComma = (price: number) => new Intl.NumberFormat("ko-KR").format(price);

    try {
      // 마켓마다 따로 받아서 한 곳이 실패해도 나머지 결과는 보여 준다
      const bunjang: Promise<List[]> =
        pageNum > 1 && !cursor
          ? Promise.resolve([])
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
                bunjangCursor.current = next ?? null;

                return list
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
                  });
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

      // let num = 1 + (pageNum - 1) * 10;
      // let dangStr = "";
      // const daangn = await axios.get(`https://www.daangn.com/kr/buy-sell/?in=${value}&search=${value}`);

      // console.log(daangn);
      // const $ = cheerio.load(await daangn(num));

      // const lists = $("article.flat-card");

      let ulList: List[] = [];

      // // eslint-disable-next-line array-callback-return
      // lists.map((i: number, element: BasicAcceptedElems<AnyNode>) => {
      //   ulList[i] = {
      //     rank: `daangn ${pageNum} ${i + 1}`,
      //     title: $(element)
      //       .find("a.flea-market-article-link div.article-info div.article-title-content span.article-title")
      //       .text()
      //       .replace(/\s/g, ""),
      //     content: $(element)
      //       .find("a.flea-market-article-link div.article-info div.article-title-content span.article-content")
      //       .text()
      //       .replace(/\s/g, ""),
      //     link: $(element).find("a.flea-market-article-link").attr("href") as string,
      //     img: $(element).find("a.flea-market-article-link div.card-photo img").attr("src") as string,
      //     region: $(element).find("a.flea-market-article-link p.article-region-name").text(),
      //     price: $(element).find("a.flea-market-article-link p.article-price").text().replace(/\s/g, ""),
      //   };
      // });

      const [bunjangRes, jungnaRes] = await Promise.allSettled([bunjang, jungna]);
      const fulfilled = (res: PromiseSettledResult<List[]>) => (res.status === "fulfilled" ? res.value : []);

      const eachData = {
        bunjang: fulfilled(bunjangRes),
        // daangn: ulList.map((el) => {
        //   const time = el.img.match("/\\d{6}/");
        //   const calcT = time && (time as RegExpMatchArray)[0];
        //   const date = calcT && new Date(+calcT.slice(1, 5), +calcT.slice(5, 7) - 1, 1, 12, 0, 0, 0);

        //   return {
        //     ...el,
        //     link: `https://www.daangn.com${el.link}`,
        //     time: date ? date.getTime() / 1000 : 0,
        //   };
        // }),
        jungna: fulfilled(jungnaRes),
      };
      if (bunjangRes.status === "rejected") console.log(bunjangRes.reason);
      if (jungnaRes.status === "rejected") console.log(jungnaRes.reason);
      // 당근마켓은 응답에 CORS 허용 헤더가 없어 브라우저에서 읽을 수 없다
      setFailed([
        "당근마켓",
        ...(bunjangRes.status === "rejected" ? ["번개장터"] : []),
        ...(jungnaRes.status === "rejected" ? ["중고나라"] : []),
      ]);
      setData((prev) => {
        return prev
          ? [...(prev as List[]), ...eachData.bunjang, ...eachData.jungna].sort((a, b) => {
              return (b.time as number) - (a.time as number);
            })
          : [...eachData.bunjang, ...eachData.jungna].sort((a, b) => {
              return (b.time as number) - (a.time as number);
            });
      });
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const handScroll = useCallback(() => {
    const [scrollH, scrollY] = [(divRef.current as HTMLDivElement)?.scrollHeight, window.scrollY];

    if (scrollH - scrollY > 100 && scrollH - scrollY < 1000) {
      window.scrollTo(0, window.scrollY - 800);
      pageCount++;
      submitHandler(formRef, pageCount);
    }
  }, [pageCount]);

  /** 무한 스크롤  */
  useEffect(() => {
    window.addEventListener("scroll", handScroll);
    return () => window.removeEventListener("scroll", handScroll);
  }, [handScroll]);

  useEffect(() => {
    setLoading(false);
  }, [pageCount]);

  return (
    <div className="wrap">
      {loading && <Loading />}
      <form onSubmit={submitHandler} ref={formRef}>
        <label htmlFor="name">
          <img src={Logo} alt="logo" />
        </label>
        <div className="input_wrap">
          <input type="text" id="name" name="name" autoComplete="name" required placeholder="검색어를 입력하세요." />
          <button type="submit">
            <img className="search_i" src={search} alt="search" />
          </button>
        </div>
      </form>
      {!!failed.length && <p className="notice">{failed.join(", ")} 검색 결과는 가져오지 못했습니다.</p>}
      <div className="data_list" ref={divRef}>
        {!!data?.length &&
          data.map((item) => {
            return <Item key={item.rank} {...item} />;
          })}
      </div>
    </div>
  );
};

export default CtSearch;
