<template>
  <div>
    <div class="d-flex align-items-center mb-2">
      <p class="small text-muted mb-0">外部系統（例如 BA 中央監控）用金鑰 ID 與密鑰簽章後寫入告警。密鑰只在新增或重新產生時顯示一次。</p>
      <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="edit(null)">+ 新增來源</button>
    </div>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">來源名稱</th>
            <th scope="col">金鑰 ID</th>
            <th scope="col">IP 白名單</th>
            <th scope="col" class="text-right">點位</th>
            <th scope="col">最後收到</th>
            <th scope="col">最近拒絕</th>
            <th scope="col">密鑰產生</th>
            <th v-if="canEdit" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td :colspan="canEdit ? 8 : 7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有來源' }}</td>
          </tr>
          <tr v-for="s in items" :key="s.id" :data-source-id="s.id">
            <td>
              {{ s.name }}
              <span v-if="!s.isActive" class="badge badge-secondary ml-1">停用</span>
            </td>
            <td class="text-nowrap"><code>{{ s.apiKeyId }}</code></td>
            <td class="small">{{ s.allowedIps && s.allowedIps.length ? s.allowedIps.join('、') : '不限制' }}</td>
            <td class="text-right">{{ s.pointCount }}</td>
            <td class="text-nowrap">{{ fmt(s.lastReceivedAt) || '—' }}</td>
            <td class="small">
              <template v-if="s.lastRejectedAt">
                <span class="text-nowrap">{{ fmt(s.lastRejectedAt) }}</span>
                <span class="d-block text-danger">{{ s.lastRejectedReason }}</span>
              </template>
              <span v-else class="text-muted">—</span>
            </td>
            <td class="text-nowrap">{{ fmt(s.secretRotatedAt) || '—' }}</td>
            <td v-if="canEdit" class="text-right text-nowrap">
              <button type="button" class="btn btn-xs btn-default mr-1" @click="edit(s)">編輯</button>
              <button type="button" class="btn btn-xs btn-outline-danger" @click="rotate(s)">重產金鑰</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <alarm-source-form-modal :show="formOpen" :source="editing" @close="formOpen = false" @saved="afterSave" />

    <app-modal :show="!!secret" title="請立即複製密鑰" @close="secret = null">
      <template v-if="secret">
        <div class="alert alert-warning py-2" role="alert">請立即複製並交給系統廠商，關閉後無法再查看。遺失只能重新產生。</div>
        <dl class="mb-2">
          <dt class="small text-muted">來源</dt>
          <dd>{{ secret.name }}</dd>
          <dt class="small text-muted">金鑰 ID（X-Api-Key-Id）</dt>
          <dd><code data-test="key-id">{{ secret.apiKeyId }}</code></dd>
          <dt class="small text-muted">密鑰</dt>
        </dl>
        <div class="input-group">
          <input id="as-secret" :value="secret.secret" type="text" readonly class="form-control text-monospace" aria-label="密鑰" @focus="$event.target.select()" />
          <div class="input-group-append">
            <button type="button" class="btn btn-primary" @click="copySecret">{{ copied ? '已複製' : '複製' }}</button>
          </div>
        </div>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="secret = null">我已複製，關閉</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import AlarmSourceFormModal from "./AlarmSourceFormModal.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime } from "../../utils/datetime";

export default {
  name: "AlarmSourcesTab",
  components: { AppModal, AlarmSourceFormModal },
  data() {
    return { items: [], loading: false, listError: "", formOpen: false, editing: null, secret: null, copied: false };
  },
  computed: {
    canEdit() {
      return this.$can("account:edit");
    },
  },
  created() {
    this.load();
  },
  methods: {
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getAlarmSources();
        this.items = Array.isArray(res.data) ? res.data : [];
        this.listError = "";
      } catch (error) {
        this.listError = "讀取來源失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    edit(source) {
      this.editing = source;
      this.formOpen = true;
    },
    showSecret(source) {
      this.copied = false;
      this.secret = source && source.secret ? source : null;
    },
    afterSave(source) {
      this.formOpen = false;
      // Only a new source comes back with its secret.
      if (!this.editing) this.showSecret(source);
      this.load();
    },
    async rotate(source) {
      if (!confirm(`重新產生「${source.name}」的密鑰？\n舊密鑰會立即失效，系統廠商要換上新密鑰後才能再送告警。`)) return;
      try {
        const res = await api.rotateAlarmSourceSecret(source.id);
        this.showSecret(res.data);
        this.load();
      } catch (error) {
        this.listError = "重新產生失敗：" + api.getErrorMessage(error);
      }
    },
    async copySecret() {
      try {
        await navigator.clipboard.writeText(this.secret.secret);
        this.copied = true;
      } catch (error) {
        // Clipboard needs HTTPS or localhost; fall back to selecting the text.
        const input = document.getElementById("as-secret");
        if (input) input.select();
      }
    },
  },
};
</script>
