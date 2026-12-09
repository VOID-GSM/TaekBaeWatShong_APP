/** 'YYYY-MM-DD' 를 'YYYY년 M월 D일' 로 바꾼다. 형식이 다르면 잘못된 날짜가 그대로 공개되지 않게 throw 한다. */
export function formatKoreanDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`날짜 형식이 YYYY-MM-DD 가 아닙니다: ${isoDate}`);
  }
  const [, year, month, day] = match;
  return `${year}년 ${Number(month)}월 ${Number(day)}일`;
}
