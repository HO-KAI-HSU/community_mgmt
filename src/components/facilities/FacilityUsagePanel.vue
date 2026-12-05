<template>
  <div class="card card-success card-outline card-outline-tabs">
    <div class="card-header p-0 border-bottom-0">
      <ul class="nav nav-tabs" role="tablist">
        <li v-for="t in tabs" :key="t.key" class="nav-item">
          <a :class="['nav-link', { active: tab === t.key }]" href="#" role="tab" :aria-selected="tab === t.key" @click.prevent="switchTab(t.key)">
            {{ t.label }}<span v-if="t.count" :class="['badge', 'ml-1', t.key === 'in_use' ? 'badge-success' : 'badge-warning']">{{ t.count }}</span>
          </a>
        </li>
      </ul>
    </div>
    <div class="card-body">
      <form class="form-row align-items-end" @submit.prevent="search">
        <template v-if="tab === 'history'">
          <div class="col-md-3 mb-2">
            <label for="fu-from" class="small text-muted mb-1">預約日期</label>
            <div class="d-flex align-items-center">
              <input id="fu-from" v-model="range.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
              <span class="mx-1">~</span>
              <input id="fu-to" v-model="range.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
            </div>
          </div>
          <div class="col-md-2 mb-2">
            <label for="fu-status" class="small text-muted mb-1">狀態</label>
            <select id="fu-status" v-model="range.status" class="form-control form-control-sm" @change="search">
              <option value="">全部</option>
              <option value="in_use">使用中</option>
              <option value="completed">已結束</option>
              <option value="auto">未離場</option>
              <option value="no_show">未到</option>
            </select>
          </div>
        </template>
        <div class="col-md-2 mb-2">
          <label for="fu-facility" class="small text-muted mb-1">公設</label>
          <select id="fu-facility" v-model="facilityId" class="form-control form-control-sm" @change="search">
            <option value="">全部</option>
            <option v-for="f in facilities" :key="f.id" :value="String(f.id)">{{ f.name }}</option>
          </select>
        </div>
        <div class="col-md-3 mb-2">
          <label for="fu-keyword" class="small text-muted mb-1">戶別／聯絡人</label>
          <div class="input-group input-group-sm">
            <input id="fu-keyword" v-model.trim="keyword" type="search" class="form-control" />
            <div class="input-group-append"><button type="submit" class="btn btn-default">查詢</button></div>
          </div>
        </div>
        <div class="col mb-2 text-right">
          <button v-if="$can('facility:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
        </div>
      </form>

      <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
      <div v-if="actionMessage" :class="['alert', 'py-2', actionMessage.ok ? 'alert-success' : 'alert-warning']" role="status">{{ actionMessage.text }}</div>

      <div class="table-responsive">
        <table class="table table-hover table-sm mb-2">
          <thead>
            <tr>
              <th scope="col">公設</th>
              <th scope="col">戶別／聯絡人</th>
              <th scope="col" class="text-right">人數</th>
              <th scope="col">預約時段</th>
              <th scope="col">入場</th>
              <th scope="col">結束</th>
              <th scope="col">狀態</th>
              <th v-if="$can('facility:edit')" scope="col" class="text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!items.length"><td colspan="8" class="text-center text-muted py-4">{{ loading ? '讀取中…' : emptyText }}</td></tr>
            <tr v-for="r in items" :key="r.reservationUid" :data-usage="r.reservationUid">
              <td>{{ r.facility ? r.facility.name : '' }}</td>
              <td>{{ r.household ? r.household.label : '' }}<div class="small text-muted">{{ r.contactName }}</div></td>
              <td class="text-right">{{ r.peopleCount || 1 }}</td>
              <td class="text-nowrap">{{ timeRange(r) }}</td>
              <td class="text-nowrap small">
                <template v-if="r.checkedInAt">{{ hm(r.checkedInAt) }}<div class="text-muted">{{ checkinLabels[r.checkinType] || '' }}</div></template>
                <span v-else class="text-muted">—</span>
              </td>
              <td class="text-nowrap small">
                <template v-if="r.checkedOutAt">{{ hm(r.checkedOutAt) }}<div class="text-muted">{{ r.checkoutTypeName || checkoutLabels[r.checkoutType] || '' }}</div></template>
                <span v-else class="text-muted">—</span>
              </td>
              <td>
                <span :class="['badge', r.status === 'completed' && r.checkoutType === 'auto' ? 'badge-warning' : statusBadges[r.status]]">{{ usageStatusText(r) }}</span>
                <div v-if="overtimeText(r.overtimeMinutes)" class="small text-danger font-weight-bold">{{ overtimeText(r.overtimeMinutes) }}</div>
              </td>
              <td v-if="$can('facility:edit')" class="text-right text-nowrap">
                <button v-if="r.status === 'checked_in'" type="button" class="btn btn-xs btn-primary" @click="checkout(r)">代為結束</button>
                <button v-if="canUndoCheckout(r)" type="button" class="btn btn-xs btn-outline-secondary" @click="undoCheckout(r)">回到使用中</button>
                <button v-if="r.status === 'no_show'" type="button" class="btn btn-xs btn-outline-secondary" @click="revertNoShow(r)">更正為已使用</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
    </div>
  </div>
</template>

<script>
// 使用中 / 未離場 / 未到 / 使用紀錄 (wireframe 6.6) from GET facilities/usage.
import AdminPagination from "../AdminPagination.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate } from "../../utils/datetime";
import {
  RESERVATION_STATUS_BADGES,
  CHECKIN_TYPE_LABELS,
  CHECKOUT_TYPE_LABELS,
  usageParams,
  overtimeText,
  usageStatusText,
  canUndoCheckout,
} from "../../utils/facilityUsage";

export default {
  name: "FacilityUsagePanel",
  components: { AdminPagination },
  props: {
    facilities: { type: Array, default: () => [] },
  },
  emits: ["changed"],
  data() {
    const today = todayTaipeiDate();
    return {
      statusBadges: RESERVATION_STATUS_BADGES,
      checkinLabels: CHECKIN_TYPE_LABELS,
      checkoutLabels: CHECKOUT_TYPE_LABELS,
      tab: "in_use",
      counts: null,
      range: { from: shiftDate(today, -6), to: today, status: "" },
      facilityId: "",
      keyword: "",
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      error: "",
      actionMessage: null,
    };
  },
  computed: {
    tabs() {
      const c = this.counts || {};
      return [
        { key: "in_use", label: "使用中", count: c.inUse },
        { key: "auto", label: "今日未離場", count: c.autoCheckedOutToday },
        { key: "no_show", label: "今日未到", count: c.noShowToday },
        { key: "history", label: "使用紀錄", count: 0 },
      ];
    },
    emptyText() {
      return { in_use: "目前沒有使用中的公設", auto: "今天沒有未離場的紀錄", no_show: "今天沒有未到的預約", history: "沒有紀錄" }[this.tab];
    },
  },
  created() {
    this.refresh();
  },
  methods: {
    overtimeText,
    usageStatusText,
    canUndoCheckout(r) {
      return canUndoCheckout(r);
    },
    hm(value) {
      return formatTaipeiDateTime(value).slice(11);
    },
    timeRange(r) {
      const start = formatTaipeiDateTime(r.startedAt);
      const end = formatTaipeiDateTime(r.endAt);
      return start ? `${start.slice(5)} ~ ${end.slice(11)}` : "—";
    },
    switchTab(tab) {
      this.tab = tab;
      this.search();
    },
    params() {
      const params = usageParams(this.tab, todayTaipeiDate(), this.range);
      if (this.facilityId) params.facilityId = this.facilityId;
      if (this.keyword) params.keyword = this.keyword;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getFacilityUsage({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.error = "";
      } catch (error) {
        this.items = [];
        this.error = "讀取使用紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async loadCounts() {
      try {
        const res = await api.getFacilityUsageCounts();
        this.counts = res.data;
      } catch (error) {
        this.counts = null;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    refresh() {
      this.load();
      this.loadCounts();
    },
    async exportList() {
      try {
        await api.exportFacilityUsage(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
    async run(action, okText) {
      this.actionMessage = null;
      try {
        await action();
        this.actionMessage = { ok: true, text: okText };
        this.$emit("changed");
      } catch (error) {
        this.actionMessage = { ok: false, text: api.getErrorMessage(error) };
      }
      this.refresh();
    },
    checkout(r) {
      if (!confirm(`代為結束 ${r.household ? r.household.label : ''} 的「${r.facility ? r.facility.name : ''}」使用？`)) return;
      this.run(() => api.checkoutFacilityReservation(r.reservationUid), "已結束使用");
    },
    undoCheckout(r) {
      if (!confirm("把這筆改回使用中？")) return;
      this.run(() => api.undoFacilityCheckout(r.reservationUid), "已回到使用中");
    },
    revertNoShow(r) {
      const reason = window.prompt("更正為已使用的原因（選填）", "");
      if (reason === null) return;
      this.run(() => api.revertFacilityNoShow(r.reservationUid, reason.trim()), "已更正為已使用");
    },
  },
};
</script>
