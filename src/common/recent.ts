/**
 * 최근 검색어: 이 브라우저의 localStorage 에만 저장한다 (서버로 보내지 않음)
 */

const KEY = "powersearch:recent";
const MAX = 8;

export const loadRecent = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
};

const save = (list: string[]) => {
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
};

/** 맨 앞에 넣고 같은 검색어는 하나만 남긴다 */
export const addRecent = (list: string[], value: string) => save([value, ...list.filter((v) => v !== value)].slice(0, MAX));

export const removeRecent = (list: string[], value: string) => save(list.filter((v) => v !== value));

export const clearRecent = () => save([]);
