import { convertDisplayToPrimary, convertPrimaryToDisplay } from './market.js';

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function eligibleSubtotal(lineItems, productId) {
  let sum = 0;
  for (const line of lineItems || []) {
    if (line.product_id === productId) continue;
    const amt = line.final_line_price ?? line.line_price ?? 0;
    sum += money(amt);
  }
  return Math.round(sum * 100) / 100;
}

export function pickVariant({ subtotal, rate, maxCovered, variants, market }) {
  if (!(subtotal > 0) || !variants?.length) return null;
  const subtotalPrimary = convertDisplayToPrimary(subtotal, market);
  if (!(maxCovered > 0) || subtotalPrimary > maxCovered) return null;
  const coveredPrimary = subtotalPrimary;
  const rawPrimary = Math.round(coveredPrimary * rate * 100) / 100;
  const capPrimary = Math.round(maxCovered * rate * 100) / 100;
  const eligible = variants
    .map((v) => ({ ...v, price: money(v.pricePrimary ?? v.price) }))
    .filter((v) => v.price <= capPrimary)
    .sort((a, b) => a.price - b.price);
  if (!eligible.length) return null;
  const chosen = eligible.find((v) => v.price >= rawPrimary) || eligible[eligible.length - 1];
  const variant = {
    ...chosen,
    pricePrimary: chosen.price,
    price: convertPrimaryToDisplay(chosen.price, market),
  };
  return {
    variant,
    raw: convertPrimaryToDisplay(rawPrimary, market),
    cap: convertPrimaryToDisplay(capPrimary, market),
    covered: subtotal,
    rawPrimary,
    capPrimary,
    coveredPrimary,
  };
}
