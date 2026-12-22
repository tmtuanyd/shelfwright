const euros = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const wholeEuros = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const numbers = new Intl.NumberFormat("en-IE");

export function formatMoney(cents: number): string {
  return euros.format(cents / 100);
}

/** For places where cents are noise. Never for an amount to pay. */
export function formatWholeMoney(cents: number): string {
  return wholeEuros.format(cents / 100);
}

export function formatNumber(value: number): string {
  return numbers.format(value);
}
