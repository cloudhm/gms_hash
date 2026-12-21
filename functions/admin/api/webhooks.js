import {
  listWebhooks,
  createWebhook,
  defaultWebhookAddress,
  isStaleWebhook,
} from '../../../src/webhooksApi.js';
import { json, loadAppConfig, readJson } from '../../../src/cfHttp.js';

export async function onRequestGet(context) {
  const config = loadAppConfig(context);
  const webhooks = await listWebhooks(config);
  const defaultAddress = defaultWebhookAddress(config);
  return json({
    webhooks: webhooks.map((w) => ({
      ...w,
      stale: isStaleWebhook(w.address, config.apiDomain),
    })),
    defaultAddress,
    currentApiDomain: config.apiDomain || '',
  });
}

export async function onRequestPost(context) {
  const config = loadAppConfig(context);
  const body = await readJson(context.request);
  const webhook = await createWebhook(config, body);
  return json({ webhook });
}
