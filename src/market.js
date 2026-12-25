function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function code(v) {
  return String(v || '')
    .trim()
    .toUpperCase();
}

/**
 * 店匠店面 `window.C_SETTINGS.market`：
 * - 保障商品按 primary_market_currency 建档（OpenAPI variants.price）
 * - 购物车行金额按当前市场展示（通常等于 market_base_currency）
 */
export function marketFromCSettings(settings) {
  const m = settings?.market;
  if (!m || typeof m !== 'object') return null;
  const primary = code(m.primary_market_currency);
  const display = code(m.market_base_currency || m.market_currency);
  const setting = m.market_price_setting || {};
  const rate = money(setting.actual_rate ?? setting.rate);
  const backRate = money(setting.back_rate);
  const symbol = m.market_base_currency_symbol || m.market_currency_symbol || {};
  return {
    primaryCurrency: primary,
    displayCurrency: display,
    displaySymbol: String(symbol.left || symbol.val || ''),
    displaySymbolRight: String(symbol.right || ''),
    primaryToDisplay: rate > 0 ? rate : 0,
    displayToPrimary: backRate > 0 ? backRate : rate > 0 ? 1 / rate : 0,
  };
}

export function convertPrimaryToDisplay(amount, market) {
  const n = money(amount);
  if (!market) return n;
  if (!market.primaryCurrency || !market.displayCurrency) return n;
  if (market.primaryCurrency === market.displayCurrency) return n;
  const r = money(market.primaryToDisplay);
  if (!(r > 0)) return n;
  return Math.round(n * r * 100) / 100;
}

export function convertDisplayToPrimary(amount, market) {
  const n = money(amount);
  if (!market) return n;
  if (!market.primaryCurrency || !market.displayCurrency) return n;
  if (market.primaryCurrency === market.displayCurrency) return n;
  const r = money(market.displayToPrimary);
  if (!(r > 0)) return n;
  return Math.round(n * r * 100) / 100;
}

export function variantsInDisplayCurrency(variants, market) {
  return (variants || []).map((v) => ({
    ...v,
    pricePrimary: money(v.price),
    price: convertPrimaryToDisplay(v.price, market),
  }));
}
