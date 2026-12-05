<template>
  <div class="logistics-report">
    <form class="form-row align-items-end d-print-none" @submit.prevent="load">
      <div class="col-md-2 mb-2">
        <label for="lr-mode" class="small text-muted mb-1">報表</label>
        <select id="lr-mode" v-model="mode" class="form-control form-control-sm" @change="changeMode">
          <option value="serial">依流水號</option>
          <option value="household">依戶別</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="lr-from" class="small text-muted mb-1">到件日期</label>
        <div class="d-flex align-items-center">
          <input id="lr-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" required />
          <span class="mx-1">~</span>
          <input id="lr-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" required />
        </div>
      </div>
      <div class="col-md-1 mb-2">
        <label for="lr-building" class="small text-muted mb-1">棟別</label>
        <input id="lr-building" v-model.trim="filters.building" type="text" class="form-control form-control-sm" placeholder="全部" />
      </div>
      <template v-if="mode === 'serial'">
        <div class="col-md-2 mb-2">
          <label for="lr-status" class="small text-muted mb-1">狀態</label>
          <select id="lr-status" v-model="filters.status" class="form-control form-control-sm">
            <option value="">全部</option>
            <option value="arrival,overdue">未領取</option>
            <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="col-md-2 mb-2">
          <label for="lr-keyword" class="small text-muted mb-1">關鍵字</label>
          <input id="lr-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="流水號、單號、收件人" />
        </div>
      </template>
      <div class="col mb-2 text-right text-nowrap">
        <button type="submit" class="btn btn-sm btn-info mr-1">查詢</button>
        <button type="button" class="btn btn-sm btn-default mr-1" :disabled="!loaded" @click="print">列印</button>
        <button v-if="$can('logistics:export')" type="button" class="btn btn-sm btn-default" @click="exportReport">匯出</button>
      </div>
    </form>

    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>

    <h5 class="d-none d-print-block">包裹報表（{{ mode === 'serial' ? '依流水號' : '依戶別' }}） {{ filters.from }} ～ {{ filters.to }}</h5>

    <div v-if="summary" class="d-flex flex-wrap mb-2 small" data-test="report-summary">
      <span class="mr-3">共 <strong>{{ summary.total }}</strong> 件</span>
      <span class="mr-3">已領取 {{ summary.pickedUp }}</span>
      <span class="mr-3">待領取 {{ summary.waiting }}</span>
      <span :class="['mr-3', { 'text-danger': summary.overdue }]">逾期 {{ summary.overdue }}</span>
      <span class="mr-3">已退回 {{ summary.returned }}</span>
      <span class="mr-3">平均領取 {{ daysText(summary.avgPickupDays) }}</span>
    </div>
    <p v-if="mode === 'serial' && total > rows.length" class="small text-warning d-print-none">
      共 {{ total }} 筆，畫面只列出前 {{ rows.length }} 筆；完整資料請用匯出。
    </p>

    <div class="table-responsive">
      <table v-if="mode === 'serial'" class="table table-sm table-bordered mb-0 report-table">
        <thead>
          <tr>
            <th scope="col">流水號</th>
            <th scope="col">到件</th>
            <th scope="col">戶別</th>
            <th scope="col">收件人</th>
            <th scope="col">類別</th>
            <th scope="col">物品</th>
            <th scope="col">寄件者／單號</th>
            <th scope="col">位置</th>
            <th scope="col">狀態</th>
            <th scope="col">領取</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length"><td colspan="10" class="text-center text-muted py-3">{{ loaded ? '沒有資料' : '請選擇到件日期後查詢' }}</td></tr>
          <tr v-for="r in rows" :key="r.uid">
            <td class="text-nowrap">{{ r.serialNo || '—' }}</td>
            <td class="text-nowrap">{{ fmt(r.arrivedAt) }}</td>
            <td>{{ r.householdLabel || (r.household && r.household.label) }}</td>
            <td>{{ r.recipientName || '' }}</td>
            <td>{{ r.logisticsType }}<span v-if="r.temperature && r.temperature !== 'normal'">・{{ r.temperatureName || temperatureLabels[r.temperature] }}</span></td>
            <td>{{ r.logisticsThingsName }}</td>
            <td>{{ r.logisticsSender }}<span v-if="r.trackingNumber"> / {{ r.trackingNumber }}</span></td>
            <td>{{ r.storageLocation || '' }}</td>
            <td class="text-nowrap">{{ r.statusName || statusLabels[r.status] }}<span v-if="r.waitingDays" class="text-muted">（{{ r.waitingDays }} 天）</span></td>
            <td class="text-nowrap">{{ r.pickedupBy || '' }} {{ fmt(r.pickedupAt) }}</td>
          </tr>
        </tbody>
      </table>

      <table v-else class="table table-sm table-bordered mb-0 report-table text-right">
        <thead>
          <tr>
            <th scope="col" class="text-left">戶別</th>
            <th scope="col">件數</th>
            <th scope="col">已領取</th>
            <th scope="col">待領取</th>
            <th scope="col">逾期</th>
            <th scope="col">已退回</th>
            <th scope="col">平均領取</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length"><td colspan="7" class="text-center text-muted py-3">{{ loaded ? '沒有資料' : '請選擇到件日期後查詢' }}</td></tr>
          <tr v-for="r in rows" :key="r.household.householdUid">
            <td class="text-left">{{ r.household.label }}</td>
            <td>{{ r.total }}</td>
            <td>{{ r.pickedUp }}</td>
            <td>{{ r.waiting }}</td>
            <td :class="{ 'text-danger': r.overdue }">{{ r.overdue }}</td>
            <td>{{ r.returned }}</td>
            <td>{{ daysText(r.avgPickupDays) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
// Package report (spec 15 §1): by serial number (up to 1000 rows on screen, all in the export) or by household.
import api from "../../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, daysBetweenInclusive } from "../../utils/datetime";
import { STATUS_LABELS, TEMPERATURE_LABELS, daysText } from "../../utils/logistics";

const MAX_ROWS = 1000;

export default {
  name: "LogisticsReportTab",
  data() {
    const today = todayTaipeiDate();
    return {
      statusLabels: STATUS_LABELS,
      temperatureLabels: TEMPERATURE_LABELS,
      mode: "serial",
      filters: { from: `${today.slice(0, 8)}01`, to: today, building: "", status: "", keyword: "" },
      rows: [],
      total: 0,
      summary: null,
      loaded: false,
      error: "",
    };
  },
  created() {
    this.load();
  },
  methods: {
    daysText,
    fmt(value) {
      return formatTaipeiDateTime(value).slice(5);
    },
    params() {
      const f = this.filters;
      const params = { from: f.from, to: f.to };
      if (f.building) params.building = f.building;
      if (this.mode === "serial") {
        if (f.status) params.status = f.status;
        if (f.keyword) params.keyword = f.keyword;
      }
      return params;
    },
    rangeError() {
      const f = this.filters;
      if (!f.from || !f.to) return "請選擇到件日期區間";
      if (f.from > f.to) return "起日不可晚於迄日";
      if (daysBetweenInclusive(f.from, f.to) > 366) return "查詢區間最多 366 天";
      return "";
    },
    // The two reports have different row shapes; drop the old rows before loading.
    changeMode() {
      this.rows = [];
      this.summary = null;
      this.loaded = false;
      this.load();
    },
    async load() {
      this.error = this.rangeError();
      if (this.error) return;
      try {
        if (this.mode === "serial") {
          const res = await api.getLogisticsReport({ ...this.params(), page: 1, pageSize: MAX_ROWS });
          this.rows = Array.isArray(res.data) ? res.data : [];
          this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.rows.length;
          this.summary = (res.meta && res.meta.summary) || null;
        } else {
          const res = await api.getLogisticsHouseholdReport(this.params());
          this.rows = Array.isArray(res.data) ? res.data : [];
          this.total = this.rows.length;
          this.summary = null;
        }
        this.loaded = true;
      } catch (error) {
        this.rows = [];
        this.summary = null;
        this.error = "讀取報表失敗：" + api.getErrorMessage(error);
      }
    },
    print() {
      window.print();
    },
    async exportReport() {
      this.error = this.rangeError();
      if (this.error) return;
      try {
        if (this.mode === "serial") await api.exportLogisticsReport(this.params());
        else await api.exportLogisticsHouseholdReport(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};

</script>

<style scoped>
.report-table { font-size: 0.875rem; }
@media print {
  .report-table { font-size: 11px; }
}
</style>
