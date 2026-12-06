<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-2 mb-2">
        <label for="fb-month" class="small text-muted mb-1">月份</label>
        <select id="fb-month" v-model="filters.month" class="form-control form-control-sm" @change="search">
          <option v-for="m in monthOptions" :key="m" :value="m">{{ m }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="fb-status" class="small text-muted mb-1">狀態</label>
        <select id="fb-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option value="unpaid,partial">未繳清</option>
          <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <div class="custom-control custom-checkbox">
          <input id="fb-overdue" v-model="filters.overdueOnly" type="checkbox" class="custom-control-input" @change="search" />
          <label class="custom-control-label small" for="fb-overdue">只看逾期</label>
        </div>
      </div>
      <div class="col-md-3 mb-2">
        <label for="fb-keyword" class="small text-muted mb-1">關鍵字</label>
        <div class="input-group input-group-sm">
          <input id="fb-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="戶別、收據號碼" />
          <div class="input-group-append"><button type="submit" class="btn btn-default">查詢</button></div>
        </div>
      </div>
      <div class="col mb-2 text-right text-nowrap">
        <template v-if="$can('fee:edit')">
          <button type="button" class="btn btn-sm btn-outline-secondary mr-1" @click="recalculateMonth">整月重算</button>
          <button type="button" class="btn btn-sm btn-success mr-1" @click="generateOpen = true">產生帳單</button>
        </template>
        <button v-if="$can('fee:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
      </div>
    </form>

    <div v-if="summary" class="d-flex flex-wrap mb-2 small" data-test="bill-summary">
      <span class="mr-3">{{ summary.billCount }} 戶</span>
      <span class="mr-3">應收 {{ money(summary.totalAmount) }}</span>
      <span class="mr-3">實收 {{ money(summary.paidAmount) }}</span>
      <span class="mr-3">收繳率 <strong>{{ percent(summary.collectionRate) }}</strong></span>
      <span class="mr-3">未繳清 {{ summary.unpaidCount }} 戶</span>
      <span :class="['mr-3', { 'text-danger': summary.overdueCount }]">逾期 {{ summary.overdueCount }} 戶</span>
    </div>
    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
    <div v-if="message" :class="['alert', 'py-2', message.ok ? 'alert-success' : 'alert-warning']" role="status">{{ message.text }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">戶別</th>
            <th scope="col" class="text-right">應繳</th>
            <th scope="col" class="text-right">已繳</th>
            <th scope="col" class="text-right">未繳</th>
            <th scope="col">狀態</th>
            <th scope="col">繳費日</th>
            <th scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : emptyText }}</td></tr>
          <tr v-for="b in items" :key="b.billUid" :data-bill="b.billUid">
            <td>{{ b.household.label }}</td>
            <td class="text-right">{{ money(b.amount) }}</td>
            <td class="text-right">{{ money(b.paidAmount) }}</td>
            <td class="text-right" :class="{ 'text-danger font-weight-bold': b.overdue }">{{ money(b.balance) }}</td>
            <td><span :class="['badge', statusBadge(b)]">{{ statusText(b) }}</span></td>
            <td class="text-nowrap">{{ b.lastPaidOn ? b.lastPaidOn.slice(5) : '—' }}</td>
            <td class="text-right text-nowrap">
              <button v-if="$can('fee:edit') && b.balance > 0 && b.status !== 'void'" type="button" class="btn btn-xs btn-primary mr-1" @click="pay(b)">登錄繳費</button>
              <button type="button" class="btn btn-xs btn-default" @click="detailUid = b.billUid">明細</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <fee-generate-modal :show="generateOpen" :month="filters.month" @close="generateOpen = false" @saved="afterGenerate" />
    <fee-bill-detail-modal :show="!!detailUid" :bill-uid="detailUid" @close="detailUid = ''" @changed="changed" @pay="pay" />
    <fee-payment-modal :show="!!paying" :bill="paying" @close="paying = null" @saved="changed" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import FeeGenerateModal from "./FeeGenerateModal.vue";
import FeeBillDetailModal from "./FeeBillDetailModal.vue";
import FeePaymentModal from "./FeePaymentModal.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { STATUS_LABELS, money, percent, statusText, statusBadge, addMonths } from "../../utils/fees";

export default {
  name: "FeeBillsTab",
  components: { AdminPagination, FeeGenerateModal, FeeBillDetailModal, FeePaymentModal },
  emits: ["changed"],
  data() {
    return {
      statusLabels: STATUS_LABELS,
      months: [],
      filters: { month: todayTaipeiDate().slice(0, 7), status: "", overdueOnly: false, keyword: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      summary: null,
      loading: false,
      listError: "",
      message: null,
      generateOpen: false,
      detailUid: "",
      paying: null,
    };
  },
  computed: {
    // Months with bills, plus this month and next month for generating.
    monthOptions() {
      const thisMonth = todayTaipeiDate().slice(0, 7);
      const set = new Set([addMonths(thisMonth, 1), thisMonth, ...this.months.map((m) => m.month), this.filters.month]);
      return Array.from(set).sort().reverse();
    },
    emptyText() {
      return this.months.some((m) => m.month === this.filters.month) ? "沒有符合的帳單" : `${this.filters.month} 還沒有產生帳單`;
    },
  },
  created() {
    this.loadMonths();
    this.load();
  },
  methods: {
    money,
    percent,
    statusText,
    statusBadge,
    params() {
      const f = this.filters;
      const params = { month: f.month };
      if (f.status) params.status = f.status;
      if (f.overdueOnly) params.overdueOnly = true;
      if (f.keyword) params.keyword = f.keyword;
      return params;
    },
    async loadMonths() {
      try {
        const res = await api.getFeeBillMonths();
        this.months = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.months = [];
      }
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getFeeBills({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.summary = (res.meta && res.meta.summary) || null;
        this.listError = "";
      } catch (error) {
        this.items = [];
        this.summary = null;
        this.listError = "讀取帳單失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    changed() {
      this.load();
      this.loadMonths();
      this.$emit("changed");
    },
    pay(bill) {
      this.paying = bill;
    },
    afterGenerate(month) {
      this.filters.month = month;
      this.changed();
    },
    async recalculateMonth() {
      if (!confirm(`依目前的費率、面積與項目，重算 ${this.filters.month} 所有未繳且沒有繳費紀錄的帳單？`)) return;
      this.message = null;
      try {
        const res = await api.recalculateFeeMonth(this.filters.month);
        const r = res.data || {};
        this.message = { ok: true, text: `已重算 ${r.recalculated} 張${r.skipped ? `，${r.skipped} 張有繳費紀錄或已作廢而略過` : ""}` };
        this.changed();
      } catch (error) {
        this.message = { ok: false, text: api.getErrorMessage(error) };
      }
    },
    async exportList() {
      try {
        await api.exportFeeBills(this.params());
      } catch (error) {
        this.listError = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
