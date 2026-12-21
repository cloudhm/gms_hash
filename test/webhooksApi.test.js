import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultWebhookAddress,
  isStaleWebhook,
  webhooksUrl,
} from '../src/webhooksApi.js';

const config = {
  shopDomain: 'abc-666.myshoplaza.com',
  apiVersion: '2026-07',
  apiDomain: 'https://sp-prod.gooval.io',
};

test('webhooksUrl list vs id', () => {
  assert.equal(
    webhooksUrl(config),
    'https://abc-666.myshoplaza.com/openapi/2026-07/webhooks',
  );
  assert.equal(
    webhooksUrl(config, 'hook-1'),
    'https://abc-666.myshoplaza.com/openapi/2026-07/webhooks/hook-1',
  );
});

test('defaultWebhookAddress uses API_DOMAIN', () => {
  assert.equal(
    defaultWebhookAddress(config),
    'https://sp-prod.gooval.io/webhooks/shoplazza',
  );
});

test('isStaleWebhook flags test leftover after prod switch', () => {
  assert.equal(
    isStaleWebhook('https://sp-test.gooval.io/webhooks/shoplazza', config.apiDomain),
    true,
  );
  assert.equal(
    isStaleWebhook('https://sp-prod.gooval.io/webhooks/shoplazza', config.apiDomain),
    false,
  );
});
