import type { Row } from "./types";

export function sevenDayCollections(day: string, rows: Row[], currency: string) {
  const end = new Date(`${day}T00:00:00Z`);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - 6 + index);
    const key = date.toISOString().slice(0, 10);
    return { date: key, amount: rows.filter(row => row[0] === key && row[1] === currency)
      .reduce((total, row) => total + Number(row[2]), 0) };
  });
}

export function collectionScale(amounts: number[]) {
  const lowest = Math.min(0, ...amounts);
  const highest = Math.max(0, ...amounts);
  const range = highest - lowest || 1;
  const magnitude = 10 ** Math.floor(Math.log10(range / 4));
  const step = [1, 2, 5, 10].map(value => value * magnitude).find(value => value >= range / 4) ?? magnitude * 10;
  const min = Math.floor(lowest / step) * step;
  const max = Math.max(step, Math.ceil(highest / step) * step);
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, index) => max - index * step);
  const position = (value: number) => (max - value) / (max - min) * 100;
  return { ticks, position };
}
