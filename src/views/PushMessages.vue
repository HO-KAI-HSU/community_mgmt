<template>
  <div class="community-admin">
    <admin-page-header title="推播通知" description="發送推播給住戶或特定角色，並查看發送紀錄。住戶的 APP 通知列表會同時收到。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="$can('announcement:edit')" class="card card-primary card-outline">
          <div class="card-header"><h3 class="card-title">發送推播</h3></div>
          <form class="card-body" novalidate @submit.prevent="confirmSend">
            <div class="form-group">
              <span class="d-block mb-2 font-weight-bold">對象</span>
              <div class="d-flex flex-wrap align-items-center">
                <div v-for="(label, value) in targetTypeLabels" :key="value" class="custom-control custom-radio custom-control-inline mb-1">
                  <input :id="`pm-t-${value}`" v-model="form.targetType" type="radio" :value="value" class="custom-control-input" @change="form.targetValue = ''" />
                  <label class="custom-control-label" :for="`pm-t-${value}`">{{ label }}</label>
                </div>
              </div>
              <div class="mt-2" style="max-width: 360px">
                <select v-if="form.targetType === 'building'" v-model="form.targetValue" class="form-control" aria-label="棟別" :class="{ 'is-invalid': errors.targetValue }">
                  <option value="">請選擇棟別</option>
                  <option v-for="b in buildings" :key="b.building" :value="b.building">{{ b.building }} 棟（{{ b.householdCount }} 戶）</option>
                </select>
                <template v-else-if="form.targetType === 'household'">
                  <div class="input-group">
                    <input v-model.trim="householdKeyword" type="search" class="form-control" placeholder="搜尋戶別，例如 A-12F" aria-label="搜尋戶別" @keydown.enter.prevent="searchHouseholds" />
                    <div class="input-group-append">
                      <button type="button" class="btn btn-outline-primary" @click="searchHouseholds">搜尋</button>
                    </div>
                  </div>
                  <select v-if="householdOptions.length" v-model="form.targetValue" class="form-control mt-2" aria-label="戶別" :class="{ 'is-invalid': errors.targetValue }">
                    <option value="">請選擇戶別</option>
                    <option v-for="h in householdOptions" :key="h.householdUid" :value="h.householdUid">{{ h.label }}</option>
                  </select>
                  <small v-else-if="householdSearched" class="form-text text-muted">找不到符合的戶別</small>
                </template>
                <select v-else-if="form.targetType === 'role'" v-model="form.targetValue" class="form-control" aria-label="APP 角色" :class="{ 'is-invalid': errors.targetValue }">
                  <option value="">請選擇角色</option>
                  <option v-for="(label, value) in roleLabels" :key="value" :value="value">{{ label }}</option>
                </select>
                <div v-if="errors.targetValue" class="invalid-feedback d-block">{{ errors.targetValue }}</div>
              </div>
            </div>
            <div class="form-group">
              <label for="pm-title">標題 <span class="text-danger">*</span></label>
              <div class="input-group" style="max-width: 600px">
                <input id="pm-title" v-model.trim="form.title" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.title }" />
                <div class="input-group-append"><span class="input-group-text small">{{ form.title.length }}/50</span></div>
              </div>
              <div v-if="errors.title" class="invalid-feedback d-block">{{ errors.title }}</div>
            </div>
            <div class="form-group">
              <label for="pm-body">內容 <span class="text-danger">*</span></label>
              <textarea id="pm-body" v-model.trim="form.body" rows="3" maxlength="500" class="form-control" style="max-width: 600px" :class="{ 'is-invalid': errors.body }"></textarea>
              <div v-if="errors.body" class="invalid-feedback">{{ errors.body }}</div>
              <small v-else class="form-text text-muted">{{ form.body.length }}/500</small>
            </div>
            <div v-if="sendError" class="alert alert-danger py-2" role="alert">{{ sendError }}</div>
            <div v-if="sendNotice" class="alert alert-success py-2" role="status">{{ sendNotice }}</div>
            <button type="submit" class="btn btn-primary" :disabled="sending">預覽並送出</button>
          </form>
        </div>

        <div class="card card-outline card-secondary">
          <div class="card-header d-flex flex-wrap align-items-center">
            <h3 class="card-title mr-3">發送紀錄</h3>
            <form class="d-flex align-items-center flex-wrap" @submit.prevent="search">
              <input v-model="filters.from" type="date" class="form-control form-control-sm w-auto" aria-label="開始日期" />
              <span class="mx-1">~</span>
              <input v-model="filters.to" type="date" class="form-control form-control-sm w-auto mr-2" aria-label="結束日期" />
              <button type="submit" class="btn btn-sm btn-default">查詢</button>
            </form>
          </div>
          <div class="card-body">
            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
            <div class="table-responsive">
              <table class="table table-sm table-hover mb-2">
                <thead>
                  <tr>
                    <th scope="col">時間</th>
                    <th scope="col">標題</th>
                    <th scope="col">對象</th>
                    <th scope="col">來源</th>
                    <th scope="col">狀態</th>
                    <th scope="col" class="text-right">成功／失敗</th>
                    <th scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有發送紀錄' }}</td>
                  </tr>
                  <tr v-for="item in items" :key="item.id">
                    <td class="text-nowrap">{{ formatDateTime(item.createdAt) }}</td>
                    <td>{{ item.title }}</td>
                    <td>{{ item.targetLabel }}</td>
                    <td>{{ sourceLabels[item.source] || item.source }}</td>
                    <td><span :class="['badge', statusBadges[item.status] || 'badge-light']">{{ statusLabels[item.status] || item.status }}</span></td>
                    <td class="text-right text-nowrap">
                      {{ item.status === 'pending' ? '—' : `${item.deliveredCount} / ${item.failedCount}` }}
                      <span class="text-muted small">（{{ item.recipientCount }} 人）</span>
                    </td>
                    <td class="text-right"><button type="button" class="btn btn-xs btn-default" @click="openDeliveries(item)">明細</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="preview.open" title="確認發送" @close="preview.open = false">
      <div class="push-preview mb-3">
        <div class="font-weight-bold">{{ form.title }}</div>
        <div class="text-pre-wrap">{{ form.body }}</div>
      </div>
      <p class="mb-0">對象：<strong>{{ targetDescription }}</strong></p>
      <p v-if="form.targetType === 'all'" class="text-danger small mb-0 mt-2">會通知全社區所有已開通的住戶，送出後無法收回。</p>
      <p v-else class="text-muted small mb-0 mt-2">送出後無法收回。</p>
      <template #footer>
        <button type="button" class="btn btn-default" @click="preview.open = false">取消</button>
        <button type="button" class="btn btn-primary" :disabled="sending" @click="send">送出</button>
      </template>
    </app-modal>

    <app-modal :show="deliveries.open" :title="`送出結果：${deliveries.message ? deliveries.message.title : ''}`" size="lg" @close="deliveries.open = false">
      <div v-if="deliveries.error" class="alert alert-danger py-2" role="alert">{{ deliveries.error }}</div>
      <div class="table-responsive">
        <table class="table table-sm mb-2">
          <thead>
            <tr><th scope="col">對象</th><th scope="col">戶別</th><th scope="col">結果</th><th scope="col">時間</th></tr>
          </thead>
          <tbody>
            <tr v-if="!deliveries.items.length"><td colspan="4" class="text-center text-muted">{{ deliveries.loading ? '讀取中…' : '沒有資料' }}</td></tr>
            <tr v-for="d in deliveries.items" :key="d.userUid">
              <td>{{ d.displayName }}</td>
              <td>{{ d.householdLabel || '—' }}</td>
              <td>
                <span :class="['badge', resultBadges[d.result] || 'badge-light']">{{ resultLabels[d.result] || d.result }}</span>
                <span v-if="d.error" class="small text-danger ml-1">{{ d.error }}</span>
              </td>
              <td class="text-nowrap">{{ formatDateTime(d.sentAt) || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <admin-pagination v-model:page="deliveries.page" v-model:page-size="deliveries.pageSize" :total="deliveries.total" @change="loadDeliveries" />
      <p class="small text-muted mb-0">推播服務尚未接上時，結果為「已寫入 APP 通知」或「無推播裝置」，住戶仍可在 APP 通知列表看到。</p>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import AppModal from "../components/AppModal.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate } from "../utils/datetime";

const TARGET_TYPE_LABELS = { all: "全社區住戶", building: "棟別住戶", household: "單一戶", role: "APP 角色" };
const ROLE_LABELS = { resident: "住戶", guard: "警衛", admin: "管理員" };
const SOURCE_LABELS = { manual: "手動", announcement: "公告上架", rule: "規約更新", system: "系統" };
const STATUS_LABELS = { pending: "排隊中", sending: "送出中", sent: "已送出", failed: "失敗" };
const STATUS_BADGES = { pending: "badge-secondary", sending: "badge-info", sent: "badge-success", failed: "badge-danger" };
// Since FCM (backend spec 20 §6): pending = queued; skipped = FCM not set up or the notice expired.
const RESULT_LABELS = { ok: "成功", pending: "排隊中", invalid_token: "裝置失效", error: "失敗", skipped: "未推播（未設定 FCM 或通知已過期）", no_device: "無推播裝置" };
const RESULT_BADGES = { ok: "badge-success", pending: "badge-secondary", invalid_token: "badge-warning", error: "badge-danger", skipped: "badge-light", no_device: "badge-light" };
// While any message is still pending/sending, refresh the list quietly.
const REFRESH_MS = 4000;
const MAX_REFRESHES = 15;

function emptyForm() {
  return { targetType: "building", targetValue: "", title: "", body: "" };
}

export default {
  name: "PushMessages",
  components: { AdminPageHeader, AdminPagination, AppModal },
  data() {
    const today = todayTaipeiDate();
    return {
      targetTypeLabels: TARGET_TYPE_LABELS,
      roleLabels: ROLE_LABELS,
      sourceLabels: SOURCE_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      resultLabels: RESULT_LABELS,
      resultBadges: RESULT_BADGES,
      form: emptyForm(),
      errors: {},
      sendError: "",
      sendNotice: "",
      sending: false,
      buildings: [],
      householdKeyword: "",
      householdOptions: [],
      householdSearched: false,
      preview: { open: false },
      filters: { from: shiftDate(today, -29), to: today },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      deliveries: { open: false, message: null, items: [], page: 1, pageSize: 20, total: 0, loading: false, error: "" },
    };
  },
  computed: {
    targetDescription() {
      const { targetType, targetValue } = this.form;
      if (targetType === "all") return "全社區住戶";
      if (targetType === "building") return `${targetValue} 棟住戶`;
      if (targetType === "role") return `APP 角色：${ROLE_LABELS[targetValue] || targetValue}`;
      const option = this.householdOptions.find((h) => h.householdUid === targetValue);
      return `單一戶：${option ? option.label : targetValue}`;
    },
  },
  beforeUnmount() {
    clearTimeout(this.refreshTimer);
  },
  created() {
    this.load();
    if (this.$can("announcement:edit")) {
      this.loadBuildings();
    }
  },
  methods: {
    formatDateTime(value) {
      return formatTaipeiDateTime(value, "");
    },
    async loadBuildings() {
      try {
        const res = await api.getBuildings();
        this.buildings = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        // The building list just stays empty.
      }
    },
    async searchHouseholds() {
      try {
        const res = await api.getHouseholdOptions({ keyword: this.householdKeyword });
        this.householdOptions = Array.isArray(res.data) ? res.data : [];
        this.householdSearched = true;
        if (!this.householdOptions.some((h) => h.householdUid === this.form.targetValue)) {
          this.form.targetValue = "";
        }
      } catch (error) {
        this.errors = { targetValue: "搜尋戶別失敗：" + api.getErrorMessage(error) };
      }
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (f.targetType !== "all" && !f.targetValue) {
        errors.targetValue = "請選擇對象";
      }
      if (!f.title) errors.title = "請輸入標題";
      if (!f.body) errors.body = "請輸入內容";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    confirmSend() {
      this.sendError = "";
      this.sendNotice = "";
      if (this.validate()) {
        this.preview.open = true;
      }
    },
    async send() {
      this.sending = true;
      try {
        const f = this.form;
        const res = await api.sendPushMessage({
          targetType: f.targetType,
          targetValue: f.targetType === "all" ? null : f.targetValue,
          title: f.title,
          body: f.body,
        });
        const sent = res.data || {};
        this.preview.open = false;
        this.sendNotice = `已送出給 ${sent.targetLabel || this.targetDescription}（${sent.recipientCount ?? 0} 人）`;
        this.form = { ...emptyForm(), targetType: f.targetType, targetValue: f.targetValue };
        this.page = 1;
        await this.load();
      } catch (error) {
        this.preview.open = false;
        this.errors = api.getFieldErrors(error);
        this.sendError = "送出失敗：" + api.getErrorMessage(error);
      } finally {
        this.sending = false;
      }
    },
    // quiet === true only for the auto refresh (pagination passes its own argument).
    async load(arg) {
      const quiet = arg === true;
      clearTimeout(this.refreshTimer);
      if (!quiet) this.refreshCount = 0;
      this.loading = !quiet;
      try {
        const params = { page: this.page, pageSize: this.pageSize };
        if (this.filters.from) params.from = this.filters.from;
        if (this.filters.to) params.to = this.filters.to;
        const res = await api.getPushMessages(params, quiet);
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取發送紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
      const busy = this.items.some((m) => m.status === "pending" || m.status === "sending");
      if (busy && this.refreshCount < MAX_REFRESHES) {
        this.refreshCount += 1;
        this.refreshTimer = setTimeout(() => this.load(true), REFRESH_MS);
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    openDeliveries(message) {
      this.deliveries = { open: true, message, items: [], page: 1, pageSize: 20, total: 0, loading: false, error: "" };
      this.loadDeliveries();
    },
    async loadDeliveries() {
      const d = this.deliveries;
      d.loading = true;
      try {
        const res = await api.getPushDeliveries(d.message.id, { page: d.page, pageSize: d.pageSize });
        d.items = Array.isArray(res.data) ? res.data : [];
        d.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : d.items.length;
        d.error = "";
      } catch (error) {
        d.error = "讀取明細失敗：" + api.getErrorMessage(error);
      } finally {
        d.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.push-preview {
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 10px 12px;
  background: #f8f9fa;
}
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
