/**
 * 1. 컴포넌트 : powersearch\src\components\search\searchItem.tsx
 * 2. 작성일 : 2023.06.23 / 11시 09분 19초
 * 3. 작성자 : 홍예림
 * 4. 설명 : search list item
 */

import classNames from "classnames";
import { titleCondition } from "../../common/ellipsis";
import { elapsedTime } from "../../common/timeCalc";
import { List, MARKET_NAME, marketOf } from "./CtSearch";

/** 배지에 마우스를 올리면 보이는 설명 (각 마켓이 주는 값을 그대로 옮긴 것이고 이 사이트가 검증하지는 않는다) */
const BADGE_DESC: { [key in string]: string } = {
  번개케어: "번개장터 번개케어(정품·기능 검수) 대상 상품",
  "공식 판매자": "번개장터 공식 판매자",
  셀프검수: "판매자가 직접 상품 상태를 체크해 올린 중고나라 매물",
  인증셀러: "중고나라 인증셀러",
  바로구매: "당근마켓 바로구매(당근페이) 가능 매물, 검수 표시는 아님",
};

/** fresh: 저장한 키워드에서 지난번에 본 뒤로 올라온 매물 */
export const Item: React.FC<List & { fresh?: boolean }> = (props) => {
  const { img, link, price, rank, region, title, time, badges, fresh } = props;

  return (
    <a href={link} className={classNames([rank])} target="_blank" rel="noreferrer">
      <img src={img} alt={title} loading="lazy" />
      <div className="info">
        {/* 제목은 두 줄까지 보이고 잘리므로 전체 제목을 title 로 늘 붙인다 */}
        <h3 title={title}>{title}</h3>
        <strong className="price">{price}</strong>
        {(fresh || !!badges?.length) && (
          <div className="badges">
            {fresh && <span className="fresh">새 매물</span>}
            {badges?.map((badge) => (
              <span key={badge} title={BADGE_DESC[badge]}>
                {badge}
              </span>
            ))}
          </div>
        )}
        <span className="region" {...titleCondition}>
          {region ? region : "위치 정보 없음"}
        </span>
        <div className="item_footer">
          <i />
          <span className="market">{MARKET_NAME[marketOf(props)]}</span>
          <span className="before_time">{elapsedTime(time as number)}</span>
        </div>
      </div>
    </a>
  );
};
