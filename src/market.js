function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function code(v) {
  return String(v || '')
    .trim()
    .toUpperCase();
}

function parseStoreCurrency(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function symbolFromMarket(obj) {
  if (!obj || typeof obj !== 'object') return { left: '', right: '' };
  return {
    left: String(obj.left || obj.val || ''),
    right: String(obj.right || ''),
  };
}

/**
 * 店面展示币种（前端切换器，页面不 reload）：
 * 1. localStorage.store_currency（店匠多币种 App，kioralia 实测）
 * 2. C_SETTINGS.currency_code / currency_symbol（部分主题会改）
 * 3. C_SETTINGS.market.market_currency（市场快照，切换器通常不改）
 *
 * store_currency.finance：主市场金额 → 展示金额的乘数
 * （kioralia：USD 12.34 → formatPrice → £9.63，finance ≈ 0.781）
 */
export function marketFromCSettings(settings, storeCurrencyRaw) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const m = s.market && typeof s.market === 'object' ? s.market : {};
  const stored = parseStoreCurrency(storeCurrencyRaw);
  const primary = code(m.primary_market_currency) || code(s.currency_code);
  const marketCurrency = code(m.market_currency || m.market_base_currency);
  const storedCode = code(stored?.code);
  const pageCode = code(s.currency_code);
  const display = storedCode || pageCode || marketCurrency || primary;

  const setting = m.market_price_setting || {};
  let primaryToDisplay = money(setting.actual_rate ?? setting.rate);
  let displayToPrimary = money(setting.back_rate);
  const storedFinance = money(stored?.finance);
  if (storedCode && storedFinance > 0 && storedCode !== primary) {
    primaryToDisplay = storedFinance;
    displayToPrimary = storedFinance > 0 ? 1 / storedFinance : 0;
  } else if (display === primary) {
    primaryToDisplay = 1;
    displayToPrimary = 1;
  } else if (!(primaryToDisplay > 0) && displayToPrimary > 0) {
    primaryToDisplay = 1 / displayToPrimary;
  } else if (!(displayToPrimary > 0) && primaryToDisplay > 0) {
    displayToPrimary = 1 / primaryToDisplay;
  }

  let displaySymbol = '';
  let displaySymbolRight = '';
  if (stored?.symbol) {
    const pos = String(stored.position || 'left').toLowerCase();
    if (pos === 'right') displaySymbolRight = String(stored.symbol);
    else displaySymbol = String(stored.symbol);
  } else if (s.currency_symbol) {
    const pos = String(s.currency_symbol_pos || 'left').toLowerCase();
    if (pos === 'right') displaySymbolRight = String(s.currency_symbol);
    else displaySymbol = String(s.currency_symbol);
  } else {
    const fb = symbolFromMarket(m.market_currency_symbol || m.market_base_currency_symbol);
    displaySymbol = fb.left;
    displaySymbolRight = fb.right;
  }

  const ratesApply = Boolean(primary && display && (display === primary || primaryToDisplay > 0));

  return {
    primaryCurrency: primary,
    displayCurrency: display,
    marketCurrency,
    displaySymbol,
    displaySymbolRight,
    primaryToDisplay: primaryToDisplay > 0 ? primaryToDisplay : 0,
    displayToPrimary: displayToPrimary > 0 ? displayToPrimary : 0,
    ratesApply,
    cartInPrimary: true,
  };
}

export function convertPrimaryToDisplay(amount, market) {
  const n = money(amount);
  if (!market) return n;
  if (!market.ratesApply || market.primaryCurrency === market.displayCurrency) return n;
  const r = money(market.primaryToDisplay);
  if (!(r > 0)) return n;
  return Math.round(n * r * 100) / 100;
}

export function convertDisplayToPrimary(amount, market) {
  const n = money(amount);
  if (!market) return n;
  if (!market.ratesApply || market.primaryCurrency === market.displayCurrency) return n;
  if (market.cartInPrimary) return n;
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
