// Match the API's ceiling to the tender currency's minimum unit.
export function requiredTender(amount: number, basis: string, tender: string, rate: number) {
  if (!Number.isFinite(amount) || amount < 0 || amount > 9_000_000_000_000 || !Number.isFinite(rate) || rate <= 0 || rate > 1_000_000) return 0;
  const numerator = BigInt(Math.round(amount * (basis === "KHR" ? 1 : 100)));
  const rateUnits = BigInt(Math.round(rate * 10_000));
  if (rateUnits <= BigInt(0)) return 0;
  let units = numerator;
  if (basis !== tender) {
    if (basis === "USD") {
      units = (numerator * rateUnits + BigInt(999_999)) / BigInt(1_000_000);
    } else {
      units = (numerator * BigInt(1_000_000) + rateUnits - BigInt(1)) / rateUnits;
    }
  }
  return Number(units) / (tender === "KHR" ? 1 : 100);
}
