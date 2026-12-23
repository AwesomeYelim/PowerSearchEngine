/**
 * 당근마켓에서 이어서 찾을 비슷한 검색어
 * 당근은 한 검색어에 약 56개만 주고 페이지 넘김이 없어서, 다음 페이지 대신 검색어를 조금 바꿔 더 찾는다
 */

const MAX = 4;

/** 띄어쓰기를 없앤 검색어와, 제목에서 검색어 바로 옆에 자주 붙는 단어를 더한 검색어 (아이패드 → 아이패드 에어, 아이패드 프로) */
export const similarKeywords = (value: string, titles: string[]): string[] => {
  // 첫 결과가 50개도 안 되면 당근에 더 없는 검색어라, 검색어를 바꿔도 다른 물건만 나온다
  if (titles.length < 50) return [];

  const words = value.toLowerCase().split(/\s+/);
  const isKeyword = (token?: string) => !!token && words.some((word) => token.includes(word) || word.includes(token));
  const list = titles.map((title): string[] => title.toLowerCase().match(/[0-9a-z가-힣]{2,}/g) ?? []);

  const count = new Map<string, number>();
  list.forEach((tokens) => {
    const near = tokens.filter((token, i) => !isKeyword(token) && (isKeyword(tokens[i - 1]) || isKeyword(tokens[i + 1])));
    new Set(near).forEach((token) => count.set(token, (count.get(token) ?? 0) + 1));
  });

  const near = Array.from(count.keys())
    // 숫자뿐인 말(신발 치수 등)과, 이미 여러 제목에 들어 있어 붙여도 새 매물이 거의 없는 말(아이패드의 "애플")은 뺀다
    .filter((token) => /\D/.test(token) && list.filter((tokens) => tokens.includes(token)).length <= titles.length * 0.3)
    .sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0));

  return [...(words.length > 1 ? [words.join("")] : []), ...near.map((token) => `${value} ${token}`)].slice(0, MAX);
};
