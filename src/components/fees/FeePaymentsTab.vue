<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-3 mb-2">
        <label for="fpay-from" class="small text-muted mb-1">繳費日</label>
        <div class="d-flex align-items-center">
          <input id="fpay-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
          <span class="mx-1">~</span>
          <input id="fpay-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
        </div>
      </div>
      <div class="col-md-2 mb-2">
        <label for="fpay-method" class="small text-muted mb-1">方式</label>
        <select id="fpay-method" v-model="filters.method" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="(label, value) in methodLabels" :key="value" :value="value">{{ label }}</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="fpay-keyword" class="small text-muted mb-1">關鍵字</label>
        <div class="input-group input-group-sm">
          <input id="fpay-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="收據號碼、戶別" />
          <div class="input-group-append"><button type="submit" class="btn btn-default">查詢</button></div>
        </div>
      </div>
      <div class="col mb-2 text-right">
        <button type="button" class="btn btn-sm btn-default mr-1" @click="today">今天</button>
        <button v-if="$can('fee:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
      </div>
    </form>

    <div v-if="summary" class="d-flex flex-wrap mb-2 small" data-test="payments-summary">
      <span class="mr-3">{{ summary.count }} 筆</span>
      <span class="mr-3">現金 <strong>{{ money(summary.cash) }}</strong></span>
      <span class="mr-3">匯款 {{ money(summary.transfer) }}</span>
      <span class="mr-3">其他 {{ money(summary.other) }}</span>
      <span class="mr-3">合計 <strong>{{ money(summary.total) }}</strong> 元</span>
    </div>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <div v-if="message" :class="['alert', 'py-2', message.ok ? 'alert-success' : 'alert-warning']" role="status">{{ message.text }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">繳費日</th>
            <th scope="col">收據號碼</th>
            <th scope="col">戶別</th>
            <th scope="col">帳單月份</th>
            <th scope="col">方式</th>
            <th scope="col" class="text-right">金額</th>
            <th scope="col">經辦</th>
            <th v-if="$can('fee:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length"><td colspan="8" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '這段期間沒有收款' }}</td></tr>
          <tr v-for="p in items" :key="p.id" :class="{ 'text-muted': p.reversed || p.amount < 0 }" :data-payment="p.id">
            <td>{{ p.paidOn }}</td>
            <td>{{ p.receiptNo }}</td>
            <td>{{ p.household ? p.household.label : '' }}</td>
            <td>{{ p.billMonth }}</td>
            <td>{{ p.methodName || methodLabels[p.method] }}</td>
            <td class="text-right" :class="{ 'text-danger': p.amount < 0 }">{{ money(p.amount) }}</td>
            <td class="small">
              {{ p.handledBy ? p.handledBy.displayName : '' }}
              <div v-if="p.reversed" class="text-danger">已沖銷</div>
              <div v-if="p.reversalOf" class="text-danger">沖銷：{{ p.reversalReason }}</div>
            </td>
            <td v-if="$can('fee:edit')" class="text-right">
              <button v-if="!p.reversed && !p.reversalOf && p.amount > 0" type="button" class="btn btn-xs btn-outline-danger" @click="reverse(p)">沖銷…</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
  </div>
</template>

<script>
// 收款紀錄 for the desk's daily cash check (spec 17 §4).
import AdminPagination from "../AdminPagination.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { METHOD_LABELS, money } from "../../utils/fees";

export default {
  name: "FeePaymentsTab",
  components: { AdminPagination },
  emits: ["changed"],
  data() {
    const today = todayTaipeiDate();
    return {
      methodLabels: METHOD_LABELS,
      filters: { from: today, to: today, method: "", keyword: "" },
      page: 1,
      pageSize: 50,
      total: 0,
      items: [],
      summary: null,
      loading: false,
      error: "",
      message: null,
    };
  },
  created() {
    this.load();
  },
  methods: {
    money,
    params() {
      const f = this.filters;
      const params = { from: f.from, to: f.to };
      if (f.method) params.method = f.method;
      if (f.keyword) params.keyword = f.keyword;
      return params;
    },
    async load() {
      if (!this.filters.from || !this.filters.to) {
        this.error = "請選擇繳費日區間";
        return;
      }
      this.loading = true;
      try {
        const res = await api.getFeePayments({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.summary = (res.meta && res.meta.summary) || null;
        this.error = "";
      } catch (error) {
        this.items = [];
        this.summary = null;
        this.error = "讀取收款紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    today() {
      const today = todayTaipeiDate();
      this.filters.from = today;
      this.filters.to = today;
      this.search();
    },
    async reverse(p) {
      const reason = window.prompt(`沖銷 ${p.household ? p.household.label : ''} ${p.billMonth} ${money(p.amount)} 元（${p.receiptNo}）的原因（必填）`, "");
      if (reason === null) return;
      if (!reason.trim()) {
        this.message = { ok: false, text: "請填寫沖銷原因" };
        return;
      }
      this.message = null;
      try {
        await api.reverseFeePayment(p.id, reason.trim());
        this.message = { ok: true, text: "已沖銷，帳單狀態已重新計算" };
        this.$emit("changed");
      } catch (error) {
        this.message = { ok: false, text: api.getErrorMessage(error) };
      }
      this.load();
    },
    async exportList() {
      try {
        await api.exportFeePayments(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
