<template>
  <div>
    <div v-if="error" class="alert alert-warning py-2" role="alert">
      {{ error }}
      <button type="button" class="btn btn-link btn-sm p-0 ml-2" @click="load">重新整理</button>
    </div>
    <div class="row">
      <div v-for="card in cards" :key="card.key" class="col-xl-2 col-lg-3 col-md-4 col-sm-6 mb-3">
        <component :is="card.route ? 'router-link' : 'div'" :to="card.route" class="text-reset text-decoration-none d-block h-100">
          <div class="metric-card h-100">
            <div class="metric-label">{{ card.label }}</div>
            <div class="metric-value">
              {{ card.value }}
              <small v-if="card.extra" class="text-danger ml-1" :title="card.extraTitle">{{ card.extra }}</small>
            </div>
          </div>
        </component>
      </div>
    </div>
  </div>
</template>

<script>
// Home count cards from GET dashboard/summary. A null field means no permission
// or a module that isn't live yet, so its card is hidden.
import api from "../plugins/api";

const CARDS = [
  { key: "visitorsOnSite", label: "目前訪客", route: "/visitors" },
  { key: "logisticsUnclaimed", label: "未領取包裹", route: "/community/logistics" },
  { key: "logisticsReturnPending", label: "未退貨", route: "/community/logistics" },
  { key: "depositsUnclaimed", label: "寄放物品" },
  { key: "reservationsPending", label: "待審核預約", route: "/community/facilities" },
  { key: "activationsPending", label: "待開通住戶", route: "/households?tab=activations" },
  { key: "announcementsActive", label: "上架中公告" },
  { key: "alarmsOpen", label: "未結告警", route: "/alarms" },
  { key: "feeOverdueHouseholds", label: "管理費逾期戶", route: "/fees?tab=arrears" },
  { key: "feedbackAwaitingReply", label: "意見反映未回覆", route: "/feedback?awaitingReply=true" },
];

export default {
  name: "DashboardSummary",
  data() {
    return { summary: null, error: "" };
  },
  computed: {
    cards() {
      const summary = this.summary || {};
      return CARDS.filter((card) => summary[card.key] !== null && summary[card.key] !== undefined).map((card) => {
        const result = { ...card, value: summary[card.key] };
        if (card.key === "logisticsUnclaimed" && summary.logisticsOverdue) {
          result.extra = `逾期 ${summary.logisticsOverdue}`;
          result.extraTitle = "超過系統設定天數未領取";
        }
        return result;
      });
    },
  },
  created() {
    this.load();
  },
  methods: {
    async load() {
      try {
        const res = await api.getDashboardSummary();
        this.summary = res.data || {};
        this.error = "";
      } catch (error) {
        this.error = "讀取首頁計數失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
