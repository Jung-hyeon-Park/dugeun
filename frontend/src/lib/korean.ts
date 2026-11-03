/** 마지막 글자에 받침이 있는지 (한글이 아니면 false) */
export function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

/** "서연이" / "지우가" — 문장 주어로 쓸 때 */
export const subject = (name: string) => `${name}${hasBatchim(name) ? '이' : '가'}`;

/** "서연이에요" / "지우예요" */
export const withCopula = (name: string) => `${name}${hasBatchim(name) ? '이에요' : '예요'}`;

/** "서연을" / "지우를" */
export const object = (name: string) => `${name}${hasBatchim(name) ? '을' : '를'}`;
