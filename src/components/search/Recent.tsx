import { Watch } from "../../common/watch";

type Props = {
  recent: string[];
  onPick: (value: string) => void;
  onRemove: (value: string) => void;
  onClear: () => void;
};

type HomeProps = Props & {
  watch: Watch[];
  /** 키워드마다 지난번 본 뒤로 올라온 매물 수 (아직 못 셌으면 없음) */
  newCount: { [q in string]: number };
  onRemoveWatch: (value: string) => void;
};

/** 처음 화면에 보여 줄 예시 검색어 */
const EXAMPLES = ["아이패드", "닌텐도 스위치", "에어팟 프로", "캠핑 의자"];

/** 검색창을 눌렀을 때 아래로 펼치는 최근 검색어 */
export const RecentDropdown = ({ recent, onPick, onRemove, onClear }: Props): JSX.Element => {
  return (
    // 누르는 순간 입력창 blur 로 목록이 닫히지 않게 mousedown 기본 동작을 막는다
    <div className="recent_dropdown" onMouseDown={(e) => e.preventDefault()}>
      <div className="recent_head">
        <span>최근 검색어</span>
        <button type="button" onClick={onClear}>
          전체 삭제
        </button>
      </div>
      <ul>
        {recent.map((value) => (
          <li key={value}>
            <button type="button" className="pick" onClick={() => onPick(value)}>
              {value}
            </button>
            <button type="button" className="remove" aria-label={`${value} 삭제`} onClick={() => onRemove(value)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** 검색 전 첫 화면: 무엇을 하는 곳인지 한 줄, 저장한 키워드, 최근 검색어, 예시 검색어 */
export const Home = ({ recent, onPick, onRemove, onClear, watch, newCount, onRemoveWatch }: HomeProps): JSX.Element => {
  return (
    <section className="home">
      <p className="lead">번개장터·중고나라·당근마켓·후루츠패밀리·구구스 매물을 한 번에 찾아 최신순으로 보여 줘요.</p>
      {!!watch.length && (
        <>
          <h2>저장한 키워드</h2>
          <div className="word_chips">
            {watch.map(({ q }) => (
              <span className="word" key={q}>
                <button type="button" onClick={() => onPick(q)}>
                  {q}
                  {!!newCount[q] && <em className="new_count">새 매물 {newCount[q]}</em>}
                </button>
                <button type="button" className="remove" aria-label={`${q} 저장 취소`} onClick={() => onRemoveWatch(q)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        </>
      )}
      {!!recent.length && (
        <>
          <div className="home_head">
            <h2>최근 검색어</h2>
            <button type="button" onClick={onClear}>
              전체 삭제
            </button>
          </div>
          <div className="word_chips">
            {recent.map((value) => (
              <span className="word" key={value}>
                <button type="button" onClick={() => onPick(value)}>
                  {value}
                </button>
                <button type="button" className="remove" aria-label={`${value} 삭제`} onClick={() => onRemove(value)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        </>
      )}
      <h2>이런 걸 찾아보세요</h2>
      <div className="word_chips">
        {EXAMPLES.map((value) => (
          <span className="word" key={value}>
            <button type="button" onClick={() => onPick(value)}>
              {value}
            </button>
          </span>
        ))}
      </div>
    </section>
  );
};
