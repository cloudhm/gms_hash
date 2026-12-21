export function shopHeaders(config) {
  return { 'Access-Token': config.token, 'Content-Type': 'application/json' };
}

export function webhooksUrl(config, id) {
  const base = `https://${config.shopDomain}/openapi/${config.apiVersion}/webhooks`;
  return id ? `${base}/${id}` : base;
}

export function webhookOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

export function isStaleWebhook(address, apiDomain) {
  const hookOrigin = webhookOrigin(address);
  const envOrigin = webhookOrigin(apiDomain);
  if (!hookOrigin || !envOrigin) return false;
  return hookOrigin !== envOrigin;
}

export function defaultWebhookAddress(config) {
  const root = String(config.apiDomain || '').replace(/\/$/, '');
  return root ? `${root}/webhooks/shoplazza` : '';
}

async function parseBody(res) {
  return res.json().catch(() => ({}));
}

export async function listWebhooks(config) {
  const res = await fetch(webhooksUrl(config), { headers: shopHeaders(config) });
  const body = await parseBody(res);
  if (!res.ok) throw new Error(body.message || `list HTTP ${res.status}`);
  const hooks = body.data?.webhooks || body.data || [];
  return Array.isArray(hooks) ? hooks : [];
}

export async function createWebhook(config, { topic, address, format }) {
  const res = await fetch(webhooksUrl(config), {
    method: 'POST',
    headers: shopHeaders(config),
    body: JSON.stringify({
      webhook: {
        topic,
        address,
        format: format || 'json',
      },
    }),
  });
  const body = await parseBody(res);
  if (!res.ok) throw new Error(body.message || `create HTTP ${res.status}`);
  return body.data?.webhook || body.data;
}

export async function updateWebhook(config, id, { topic, address, format }) {
  const payload = { webhook: {} };
  if (topic) payload.webhook.topic = topic;
  if (address) payload.webhook.address = address;
  if (format) payload.webhook.format = format;
  const res = await fetch(webhooksUrl(config, id), {
    method: 'PUT',
    headers: shopHeaders(config),
    body: JSON.stringify(payload),
  });
  const body = await parseBody(res);
  if (!res.ok) throw new Error(body.message || `update HTTP ${res.status}`);
  return body.data?.webhook || body.data;
}

export async function deleteWebhook(config, id) {
  const res = await fetch(webhooksUrl(config, id), {
    method: 'DELETE',
    headers: shopHeaders(config),
  });
  if (res.status === 204 || res.ok) return { ok: true };
  const body = await parseBody(res);
  throw new Error(body.message || `delete HTTP ${res.status}`);
}
