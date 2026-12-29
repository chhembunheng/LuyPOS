export function recordNumber(index: number, page = 1, pageSize = 0): number {
  return (page - 1) * pageSize + index + 1;
}
