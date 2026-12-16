/**
 * 저장한 키워드: 이 브라우저의 localStorage 에만 저장한다 (서버로 보내지 않음)
 * seen 은 그 키워드 결과를 마지막으로 본 시각(초)이고, 그 뒤에 올라온 매물을 새 매물로 센다
 */

const KEY = "powersearch:watch";
const MAX = 10;

export type Watch = { q: string; seen: number };

export const loadWatch = (): Watch[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((v) => typeof v?.q === "string" && typeof v?.seen === "number") : [];
  } catch {
    return [];
  }
};

const save = (list: Watch[]) => {
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
};

const now = () => Math.floor(Date.now() / 1000);

/** 맨 앞에 넣는다. 저장하는 순간까지 본 매물은 새 매물로 세지 않는다 */
export const addWatch = (list: Watch[], q: string) => save([{ q, seen: now() }, ...list.filter((w) => w.q !== q)].slice(0, MAX));

export const removeWatch = (list: Watch[], q: string) => save(list.filter((w) => w.q !== q));

/** 저장한 키워드를 검색해 결과를 봤으면 본 시각을 지금으로 옮긴다 */
export const markSeen = (list: Watch[], q: string) =>
  list.some((w) => w.q === q) ? save(list.map((w) => (w.q === q ? { ...w, seen: now() } : w))) : list;
