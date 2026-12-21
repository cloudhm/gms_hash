<template>
  <el-space direction="vertical" fill style="width: 100%" :size="16">
    <el-page-header @back="$router.push('/')">
      <template #content>
        <span>店铺接入管理</span>
      </template>
    </el-page-header>

    <el-alert
      title="访问限制由 Cloudflare 控制。TOKEN 只在 Functions 里使用。测转产时请核对 Webhook 回调域名是否仍指向旧环境。"
      type="info"
      :closable="false"
    />

    <el-card>
      <el-button type="primary" :loading="loading" @click="refresh">刷新</el-button>
      <el-alert
        v-if="msg"
        class="gap"
        :title="msg"
        :type="ok ? 'success' : 'error'"
        show-icon
        :closable="false"
      />
    </el-card>

    <el-card>
      <template #header>Script Tag 注册</template>
      <el-form label-position="top">
        <el-form-item label="src">
          <el-input v-model="src" />
        </el-form-item>
        <el-form-item label="display_scope">
          <el-input v-model="scope" />
        </el-form-item>
        <el-button type="primary" @click="createTag">注册 Script Tag</el-button>
      </el-form>
    </el-card>

    <el-table :data="tags" border empty-text="暂无 Script Tag">
      <el-table-column prop="id" label="id" min-width="220">
        <template #default="{ row }">
          <code>{{ row.id }}</code>
        </template>
      </el-table-column>
      <el-table-column label="src / scope" min-width="280">
        <template #default="{ row }">
          <el-input v-model="row.src" class="mb" />
          <el-input v-model="row.display_scope" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180">
        <template #default="{ row }">
          <el-button type="primary" size="small" @click="saveTag(row)">更新</el-button>
          <el-button type="danger" size="small" @click="delTag(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-card>
      <template #header>
        <div class="hdr">
          <span>Webhook 订阅</span>
          <el-tag v-if="staleHooks.length" type="warning" size="small">
            {{ staleHooks.length }} 条非当前环境
          </el-tag>
        </div>
      </template>
      <p class="hint">
        当前 <code>API_DOMAIN</code>：{{ currentApiDomain || '（未配置）' }}。
        回调 host 与该域名不一致的行会标为「旧环境」，常见于先接测试再切生产。
      </p>
      <el-form label-position="top">
        <el-form-item label="topic">
          <el-select v-model="hookTopic" filterable allow-create default-first-option style="width: 100%">
            <el-option v-for="t in topicOptions" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="address">
          <el-input v-model="hookAddress" placeholder="https://…/webhooks/shoplazza" />
        </el-form-item>
        <el-button type="primary" @click="createHook">注册 Webhook</el-button>
        <el-button
          type="warning"
          :disabled="!staleHooks.length"
          @click="purgeStale"
        >
          注销旧环境订阅
        </el-button>
      </el-form>
    </el-card>

    <el-table :data="hooks" border empty-text="暂无 Webhook">
      <el-table-column prop="id" label="id" min-width="200">
        <template #default="{ row }">
          <code>{{ row.id }}</code>
        </template>
      </el-table-column>
      <el-table-column label="topic" min-width="140">
        <template #default="{ row }">
          <el-input v-model="row.topic" />
        </template>
      </el-table-column>
      <el-table-column label="address" min-width="280">
        <template #default="{ row }">
          <el-input v-model="row.address" />
          <el-tag v-if="row.stale" type="warning" size="small" class="gap">旧环境</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180">
        <template #default="{ row }">
          <el-button type="primary" size="small" @click="saveHook(row)">更新</el-button>
          <el-button type="danger" size="small" @click="delHook(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-space>
</template>

<script setup>
import { ElMessageBox } from 'element-plus';
import { computed, onMounted, ref } from 'vue';

const topicOptions = [
  'orders/paid',
  'orders/fulfilled',
  'orders/create',
  'orders/cancelled',
  'orders/updated',
];

const loading = ref(false);
const msg = ref('');
const ok = ref(true);
const src = ref('');
const scope = ref('index,collection,product,search,cart');
const tags = ref([]);
const hooks = ref([]);
const hookTopic = ref('orders/paid');
const hookAddress = ref('');
const currentApiDomain = ref('');

const staleHooks = computed(() => hooks.value.filter((h) => h.stale));

function setMsg(text, isOk) {
  msg.value = text || '';
  ok.value = !!isOk;
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'HTTP ' + res.status);
  return body;
}

async function refreshTags() {
  const data = await api('/admin/api/script-tags');
  if (!src.value) src.value = data.defaultSrc || '';
  tags.value = (data.tags || []).map((t) => ({ ...t }));
  return tags.value.length;
}

async function refreshHooks() {
  const data = await api('/admin/api/webhooks');
  currentApiDomain.value = data.currentApiDomain || '';
  if (!hookAddress.value) hookAddress.value = data.defaultAddress || '';
  hooks.value = (data.webhooks || []).map((h) => ({ ...h }));
  return hooks.value.length;
}

async function refresh() {
  loading.value = true;
  try {
    const nTags = await refreshTags();
    const nHooks = await refreshHooks();
    const stale = staleHooks.value.length;
    setMsg(
      '已加载 Script Tag ' + nTags + ' 条，Webhook ' + nHooks + ' 条' +
        (stale ? '（其中 ' + stale + ' 条非当前环境）' : ''),
      true,
    );
  } catch (e) {
    setMsg(e.message, false);
  } finally {
    loading.value = false;
  }
}

async function createTag() {
  try {
    await api('/admin/api/script-tags', {
      method: 'POST',
      body: JSON.stringify({ src: src.value, display_scope: scope.value }),
    });
    setMsg('Script Tag 已注册', true);
    await refreshTags();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function saveTag(t) {
  try {
    await api('/admin/api/script-tags/' + encodeURIComponent(t.id), {
      method: 'PUT',
      body: JSON.stringify({ src: t.src, display_scope: t.display_scope }),
    });
    setMsg('Script Tag 已更新', true);
    await refreshTags();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function delTag(t) {
  try {
    await ElMessageBox.confirm('删除这条 Script Tag？店铺将不再注入该脚本。', '确认删除', {
      type: 'warning',
    });
  } catch {
    return;
  }
  try {
    await api('/admin/api/script-tags/' + encodeURIComponent(t.id), { method: 'DELETE' });
    setMsg('Script Tag 已删除', true);
    await refreshTags();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function createHook() {
  try {
    await api('/admin/api/webhooks', {
      method: 'POST',
      body: JSON.stringify({ topic: hookTopic.value, address: hookAddress.value }),
    });
    setMsg('Webhook 已注册', true);
    await refreshHooks();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function saveHook(h) {
  try {
    await api('/admin/api/webhooks/' + encodeURIComponent(h.id), {
      method: 'PUT',
      body: JSON.stringify({ topic: h.topic, address: h.address }),
    });
    setMsg('Webhook 已更新', true);
    await refreshHooks();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function delHook(h) {
  try {
    await ElMessageBox.confirm(
      '删除这条 Webhook？\n' + (h.topic || '') + '\n' + (h.address || ''),
      '确认删除',
      { type: 'warning' },
    );
  } catch {
    return;
  }
  try {
    await api('/admin/api/webhooks/' + encodeURIComponent(h.id), { method: 'DELETE' });
    setMsg('Webhook 已删除', true);
    await refreshHooks();
  } catch (e) {
    setMsg(e.message, false);
  }
}

async function purgeStale() {
  const list = staleHooks.value;
  try {
    await ElMessageBox.confirm(
      '将注销 ' + list.length + ' 条回调 host 与当前 API_DOMAIN 不一致的订阅。事件将不再推送到旧环境。',
      '注销旧环境 Webhook',
      { type: 'warning' },
    );
  } catch {
    return;
  }
  const errors = [];
  for (const h of list) {
    try {
      await api('/admin/api/webhooks/' + encodeURIComponent(h.id), { method: 'DELETE' });
    } catch (e) {
      errors.push((h.topic || h.id) + ': ' + e.message);
    }
  }
  await refreshHooks();
  if (errors.length) {
    setMsg('部分注销失败：' + errors.join('；'), false);
  } else {
    setMsg('已注销 ' + list.length + ' 条旧环境 Webhook', true);
  }
}

onMounted(() => {
  refresh();
});
</script>

<style scoped>
.gap {
  margin-top: 12px;
}
.mb {
  margin-bottom: 8px;
}
.hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.hint {
  color: #606266;
  font-size: 13px;
  margin: 0 0 12px;
}
</style>
