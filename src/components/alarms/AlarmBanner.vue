<template>
  <div v-if="critical.length" class="alert alert-danger alarm-banner" role="alert" data-test="alarm-banner">
    <div class="d-flex align-items-center">
      <strong class="mr-2"><i class="fas fa-exclamation-triangle mr-1"></i>{{ summary.unresolved }} 筆未結告警</strong>
      <router-link to="/alarms" class="ml-auto btn btn-sm btn-light">告警管理</router-link>
    </div>
    <ul class="list-unstyled mb-0 mt-1">
      <li v-for="a in critical" :key="a.id">
        <router-link :to="{ path: '/alarms', query: { id: a.id } }" class="text-white">
          L{{ a.level }} {{ lineText(a) }}（{{ time(a.occurredAt) }}）
        </router-link>
        <span v-if="a.status === 'open'" class="badge badge-light ml-1">未處理</span>
      </li>
    </ul>
  </div>
</template>

<script>
// Home banner: unresolved alarms of level 3+ from alarms/summary (polled by AdminLayout).
import alarmSummary from "../../stores/alarmSummary";
import { formatTaipeiDateTime, todayTaipeiDate, formatTaipeiDate } from "../../utils/datetime";

export default {
  name: "AlarmBanner",
  computed: {
    summary() {
      return alarmSummary.state.summary || {};
    },
    critical() {
      return Array.isArray(this.summary.critical) ? this.summary.critical : [];
    },
  },
  methods: {
    // "B1 消防受信 消防受信總機 火警"
    lineText(a) {
      return [a.location, a.pointName || a.deviceName, a.message].filter(Boolean).join(" ");
    },
    // Today: "10:42"; other days: "10-26 22:01".
    time(value) {
      const text = formatTaipeiDateTime(value);
      return formatTaipeiDate(value) === todayTaipeiDate() ? text.slice(11) : text.slice(5);
    },
  },
};
</script>

<style scoped>
.alarm-banner a { text-decoration: underline; }
.alarm-banner .btn-light { text-decoration: none; }
</style>
