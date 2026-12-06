<template>
  <div class="community-admin">
    <admin-page-header title="績效儀表" description="巡邏、維養、包裹、告警、意見、公設、管理費、出勤 8 項指標與近 12 個月趨勢。" />

    <section class="content">
      <div class="container-fluid">
        <form class="form-row align-items-end mb-2" @submit.prevent="load">
          <div class="col-auto mb-2">
            <span class="small text-muted d-block mb-1">期間</span>
            <div class="btn-group btn-group-sm" role="group" aria-label="期間">
              <button type="button" :class="['btn', period === 'month' ? 'btn-primary' : 'btn-default']" :aria-pressed="period === 'month'" @click="setPeriod('month')">月</button>
              <button type="button" :class="['btn', period === 'year' ? 'btn-primary' : 'btn-default']" :aria-pressed="period === 'year'" @click="setPeriod('year')">年</button>
            </div>
          </div>
          <div class="col-auto mb-2">
            <label v-if="period === 'month'" for="kpi-month" class="small text-muted mb-1 d-block">月份</label>
            <input v-if="period === 'month'" id="kpi-month" v-model="month" type="month" :max="thisMonth" class="form-control form-control-sm" @change="load" />
            <label v-if="period === 'year'" for="kpi-year" class="small text-muted mb-1 d-block">年度</label>
            <select v-if="period === 'year'" id="kpi-year" v-model.number="year" class="form-control form-control-sm" @change="load">
              <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
            </select>
          </div>
          <div class="col text-right mb-2">
            <button type="button" class="btn btn-sm btn-default mr-1" :aria-pressed="showTable" @click="showTable = !showTable">{{ showTable ? '隱藏趨勢表' : '以表格檢視趨勢' }}</button>
            <button v-if="$can('report:export')" type="button" class="btn btn-sm btn-default" @click="exportKpi">匯出</button>
          </div>
        </form>

        <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
        <p v-if="data" class="small text-muted mb-2">{{ data.from }} ～ {{ data.to }}</p>

        <div v-if="data" class="row">
          <div v-for="card in data.cards" :key="card.key" class="col-xl-3 col-md-6 mb-3">
            <router-link v-if="links[card.key]" :to="links[card.key]" class="text-reset text-decoration-none d-block h-100">
              <kpi-card :card="card" :period="period" />
            </router-link>
            <kpi-card v-else :card="card" :period="period" />
          </div>
        </div>

        <div v-if="data && showTable" class="card card-outline card-secondary">
          <div class="card-body p-0 table-responsive">
            <table class="table table-sm table-bordered mb-0 text-right" data-test="kpi-trend-table">
              <thead>
                <tr>
                  <th scope="col" class="text-left">月份</th>
                  <th v-for="card in data.cards" :key="card.key" scope="col">{{ card.name }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(label, i) in trendLabels" :key="label">
                  <th scope="row" class="text-left font-weight-normal">{{ label }}</th>
                  <td v-for="card in data.cards" :key="card.key">{{ valueText(card.trend[i] && card.trend[i].value, card.unit) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="data && data.others" class="card card-outline card-info">
          <div class="card-header"><h3 class="card-title">其他統計</h3></div>
          <div class="card-body">
            <dl class="row mb-0 small" data-test="kpi-others">
              <dt class="col-sm-3">住戶抱怨</dt><dd class="col-sm-3">{{ num(o.complaints) }} 件</dd>
              <dt class="col-sm-3">列入改進</dt><dd class="col-sm-3">{{ num(o.improvements) }} 件</dd>
              <template v-if="o.staffAnomalies">
                <dt class="col-sm-3">差勤異常</dt>
                <dd class="col-sm-3">未打上班 {{ o.staffAnomalies.missingIn }}・未打下班 {{ o.staffAnomalies.missingOut }}・遲到 {{ o.staffAnomalies.late }}</dd>
                <dt class="col-sm-3">逾期未完成巡邏任務</dt><dd class="col-sm-3">{{ o.staffAnomalies.expiredPatrolTasks }}</dd>
              </template>
              <dt class="col-sm-3">目前未結告警</dt>
              <dd class="col-sm-3">
                <template v-if="o.unresolvedAlarms">L4 {{ o.unresolvedAlarms['4'] }}・L3 {{ o.unresolvedAlarms['3'] }}・L2 {{ o.unresolvedAlarms['2'] }}・L1 {{ o.unresolvedAlarms['1'] }}</template>
                <template v-else>—</template>
              </dd>
              <dt class="col-sm-3">目前在場訪客</dt><dd class="col-sm-3">{{ num(o.visitorsOnSite) }}</dd>
              <dt class="col-sm-3">未領包裹</dt><dd class="col-sm-3">{{ num(o.logisticsUnclaimed) }}（逾期 {{ num(o.logisticsOverdue) }}）</dd>
              <dt class="col-sm-3">維修費用占管理費</dt><dd class="col-sm-3">{{ valueText(o.repairCostRate, '%') }}</dd>
            </dl>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import KpiCard from "../components/kpi/KpiCard.vue";
import api from "../plugins/api";
import { todayTaipeiDate } from "../utils/datetime";
import { valueText } from "../utils/kpi";

// Where each card leads.
const LINKS = {
  patrolCompletion: "/community/patrol",
  maintenanceOnTime: "/maintenance-plans",
  logisticsPickupDays: "/community/logistics",
  alarmResponseMinutes: "/alarms",
  feedbackReplyDays: "/feedback",
  facilityUsage: "/community/facilities",
  feeCollection: "/fees",
  attendanceNormal: "/attendance",
};

export default {
  name: "KpiDashboard",
  components: { AdminPageHeader, KpiCard },
  data() {
    const today = todayTaipeiDate();
    const year = Number(today.slice(0, 4));
    return {
      links: LINKS,
      period: "month",
      thisMonth: today.slice(0, 7),
      month: today.slice(0, 7),
      year,
      years: [year, year - 1, year - 2, year - 3],
      data: null,
      error: "",
      showTable: false,
    };
  },
  computed: {
    o() {
      return (this.data && this.data.others) || {};
    },
    trendLabels() {
      const first = this.data && this.data.cards && this.data.cards[0];
      return first ? first.trend.map((t) => t.label) : [];
    },
  },
  created() {
    this.load();
  },
  methods: {
    valueText,
    num(value) {
      return value === null || value === undefined ? "—" : value;
    },
    params() {
      return this.period === "month" ? { period: "month", month: this.month } : { period: "year", year: this.year };
    },
    setPeriod(period) {
      this.period = period;
      this.load();
    },
    async load() {
      try {
        const res = await api.getKpi(this.params());
        this.data = res.data;
        this.error = "";
      } catch (error) {
        this.data = null;
        this.error = "讀取績效失敗：" + api.getErrorMessage(error);
      }
    },
    async exportKpi() {
      try {
        await api.exportKpi(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
