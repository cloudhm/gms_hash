import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  convertDisplayToPrimary,
  convertPrimaryToDisplay,
  marketFromCSettings,
  variantsInDisplayCurrency,
} from '../src/market.js';
import { pickVariant } from '../src/pricing.js';

const cSettings = {
  currency_code: 'USD',
  currency_symbol: '$',
  currency_symbol_pos: 'left',
  market: {
    market_currency: 'USD',
    market_base_currency: 'USD',
    primary_market_currency: 'GBP',
    market_base_currency_symbol: { left: '$', right: '', val: '$' },
    market_price_setting: {
      rate: 1.280352,
      back_rate: 0.781035,
      actual_rate: 1.280352,
    },
  },
};

const tiers = [
  { id: 'v1', price: 0.98 },
  { id: 'v2', price: 1.15 },
  { id: 'v5', price: 2.05 },
  { id: 'v65', price: 49.48 },
  { id: 'v66', price: 55.03 },
];

test('marketFromCSettings reads primary vs display currencies', () => {
  const m = marketFromCSettings(cSettings);
  assert.equal(m.primaryCurrency, 'GBP');
  assert.equal(m.displayCurrency, 'USD');
  assert.equal(m.displaySymbol, '$');
  assert.equal(m.primaryToDisplay, 1.280352);
});

test('same currency is a no-op', () => {
  const m = marketFromCSettings({
    market: {
      primary_market_currency: 'USD',
      market_base_currency: 'USD',
      market_price_setting: { actual_rate: 1.2, back_rate: 0.8 },
    },
  });
  assert.equal(convertPrimaryToDisplay(10, m), 10);
  assert.equal(convertDisplayToPrimary(10, m), 10);
});

test('converts GBP SKU to USD display', () => {
  const m = marketFromCSettings(cSettings);
  assert.equal(convertPrimaryToDisplay(1.15, m), 1.47);
  const vs = variantsInDisplayCurrency([{ id: 'v2', price: 1.15 }], m);
  assert.equal(vs[0].pricePrimary, 1.15);
  assert.equal(vs[0].price, 1.47);
});

test('store_currency switcher wins over stale C_SETTINGS.market', () => {
  const settings = {
    currency_code: 'USD',
    currency_symbol: '$',
    market: {
      primary_market_currency: 'USD',
      market_currency: 'USD',
      market_base_currency: 'USD',
      market_price_setting: { actual_rate: 1, back_rate: 1 },
    },
  };
  const stored = { code: 'GBP', symbol: '£', position: 'left', finance: 0.781035, format: 'amount' };
  const m = marketFromCSettings(settings, stored);
  assert.equal(m.displayCurrency, 'GBP');
  assert.equal(m.displaySymbol, '£');
  assert.equal(m.primaryToDisplay, 0.781035);
  assert.equal(convertPrimaryToDisplay(12.34, m), 9.64);
  assert.equal(convertDisplayToPrimary(50, m), 50);
});

test('USD cart subtotal is converted before matching GBP maxCovered', () => {
  const m = marketFromCSettings(cSettings);
  const overUsd = 2505 / 0.781035 + 1;
  assert.equal(
    pickVariant({
      subtotal: overUsd,
      rate: 0.02,
      maxCovered: 2505,
      variants: tiers,
      market: m,
    }),
    null,
  );
  const r = pickVariant({
    subtotal: 50,
    rate: 0.02,
    maxCovered: 2505,
    variants: tiers,
    market: m,
  });
  assert.equal(r.coveredPrimary, 50);
  assert.equal(r.rawPrimary, 1);
  assert.equal(r.variant.id, 'v2');
  assert.equal(r.variant.pricePrimary, 1.15);
  assert.equal(r.variant.price, 1.47);
});
