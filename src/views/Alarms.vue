<template>
  <div class="community-admin">
    <admin-page-header title="告警管理" description="BA 中央監控與人工登錄的告警：確認、結案與處理歷程，點位開關與外部系統金鑰。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="summary" class="d-flex flex-wrap align-items-center mb-2 small" data-test="alarm-counts">
          <span class="mr-3">未結 <strong>{{ summary.unresolved }}</strong> 筆</span>
          <span :class="['mr-3', { 'text-danger font-weight-bold': summary.open }]">未處理 {{ summary.open }} 筆</span>
          <span v-for="l in [4, 3, 2, 1]" :key="l" class="mr-2">
            <span :class="['badge', levelBadges[l]]">L{{ l }}</span> {{ (summary.byLevel && summary.byLevel[l]) || 0 }}
          </span>
          <span class="ml-auto text-muted">每 60 秒更新</span>
        </div>

        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li v-for="t in tabs" :key="t.key" class="nav-item">
                <a :class="['nav-link', { active: tab === t.key }]" href="#" role="tab" :aria-selected="tab === t.key" @click.prevent="switchTab(t.key)">{{ t.label }}</a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <alarm-events-tab ref="events" v-show="tab === 'events'" :open-id="openId" @detail="setDetail" />
            <alarm-points-tab v-if="opened.points" v-show="tab === 'points'" @show-alarms="showPointAlarms" />
            <alarm-sources-tab v-if="opened.sources" v-show="tab === 'sources'" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AlarmEventsTab from "../components/alarms/AlarmEventsTab.vue";
import AlarmPointsTab from "../components/alarms/AlarmPointsTab.vue";
import AlarmSourcesTab from "../components/alarms/AlarmSourcesTab.vue";
import alarmSummary from "../stores/alarmSummary";
import { LEVEL_BADGES } from "../utils/alarms";

export default {
  name: "Alarms",
  components: { AdminPageHeader, AlarmEventsTab, AlarmPointsTab, AlarmSourcesTab },
  data() {
    return { levelBadges: LEVEL_BADGES, tab: "events", opened: { points: false, sources: false } };
  },
  computed: {
    // 來源與金鑰 follows the system settings permission (account:view), not alarm:view.
    tabs() {
      const tabs = [
        { key: "events", label: "告警事件" },
        { key: "points", label: "點位設定" },
      ];
      if (this.$can("account:view")) tabs.push({ key: "sources", label: "來源與金鑰" });
      return tabs;
    },
    summary() {
      return alarmSummary.state.summary;
    },
    openId() {
      const id = Number(this.$route.query.id);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
  },
  watch: {
    "$route.query.tab": {
      immediate: true,
      handler(tab) {
        this.showTab(this.tabs.some((t) => t.key === tab) ? tab : "events");
      },
    },
  },
  created() {
    alarmSummary.seen();
  },
  methods: {
    showTab(tab) {
      this.tab = tab;
      if (tab !== "events") this.opened[tab] = true;
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "events" ? {} : { tab } });
    },
    setDetail(id) {
      this.$router.replace({ query: id ? { id } : {} });
    },
    showPointAlarms(point) {
      this.switchTab("events");
      this.$refs.events.showPoint(point);
    },
  },
};
</script>
