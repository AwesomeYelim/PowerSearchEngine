import bun from "../../asset/image/bun.svg";
import jung from "../../asset/image/jung.svg";
import carrot from "../../asset/image/carrot.svg";
import fruits from "../../asset/image/fruits.png";
import gugus from "../../asset/image/gugus.png";

/** 첫 페이지를 기다리는 동안: 마켓 아이콘이 차례로 뛰고, 아래에 결과 카드 자리를 회색 틀로 보여 준다 */
export const Skeleton = (): JSX.Element => {
  return (
    <div className="skeleton" aria-busy="true" aria-label="검색 결과를 불러오는 중">
      <p className="finding">
        <img src={bun} alt="" />
        <img src={jung} alt="" />
        <img src={carrot} alt="" />
        <img src={fruits} alt="" />
        <img src={gugus} alt="" />
        여러 마켓에서 찾는 중…
      </p>
      <div className="data_list">
        {Array.from({ length: 8 }, (_, i) => (
          <div className="skeleton_item" key={i}>
            <div className="box img" />
            <div className="info">
              <div className="box line" />
              <div className="box line short" />
              <div className="box line price" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
