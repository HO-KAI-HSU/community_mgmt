<template>
  <div class="community-admin">
    <admin-page-header title="管理費" description="每月帳單、繳費登錄與沖銷、欠費提醒、各戶計費設定與費率。只做帳務，不串線上金流。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="noRate" class="alert alert-warning py-2" role="alert">
          尚未設定管理費費率，無法產生帳單。
          <a href="#" class="alert-link" @click.prevent="switchTab('settings')">前往設定</a>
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
            <fee-bills-tab v-if="tab === 'bills'" />
            <fee-arrears-tab v-else-if="tab === 'arrears'" />
            <fee-payments-tab v-else-if="tab === 'payments'" />
            <fee-households-tab v-else-if="tab === 'households'" ref="households" :items="items" :unit-price="unitPrice" />
            <fee-settings-tab
              v-else
              :settings="settings"
              :items="items"
              :settings-error="settingsError"
              :items-error="itemsError"
              @changed="loadLookups"
              @show-item="showItem"
            />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import FeeBillsTab from "../components/fees/FeeBillsTab.vue";
import FeeArrearsTab from "../components/fees/FeeArrearsTab.vue";
import FeePaymentsTab from "../components/fees/FeePaymentsTab.vue";
import FeeHouseholdsTab from "../components/fees/FeeHouseholdsTab.vue";
import FeeSettingsTab from "../components/fees/FeeSettingsTab.vue";
import api from "../plugins/api";

const TABS = [
  { key: "bills", label: "帳單" },
  { key: "arrears", label: "欠費" },
  { key: "payments", label: "收款紀錄" },
  { key: "households", label: "各戶設定" },
  { key: "settings", label: "費率與項目" },
];

export default {
  name: "Fees",
  components: { AdminPageHeader, FeeBillsTab, FeeArrearsTab, FeePaymentsTab, FeeHouseholdsTab, FeeSettingsTab },
  data() {
    return { tabs: TABS, tab: "bills", settings: null, items: [], settingsError: "", itemsError: "" };
  },
  computed: {
    noRate() {
      return !!this.settings && !this.settings.current && !this.settings.upcoming;
    },
    unitPrice() {
      return this.settings && this.settings.current ? Number(this.settings.current.unitPricePerPing) : null;
    },
  },
  watch: {
    "$route.query.tab": {
      immediate: true,
      handler(tab) {
        this.tab = TABS.some((t) => t.key === tab) ? tab : "bills";
      },
    },
  },
  created() {
    this.loadLookups();
  },
  methods: {
    switchTab(tab) {
      return this.$router.replace({ query: tab === "bills" ? {} : { tab } });
    },
    async loadLookups() {
      const [settings, items] = await Promise.allSettled([api.getFeeSettings(), api.getFeeItems()]);
      if (settings.status === "fulfilled") {
        this.settings = settings.value.data || null;
        this.settingsError = "";
      } else {
        this.settingsError = "讀取費率失敗：" + api.getErrorMessage(settings.reason);
      }
      if (items.status === "fulfilled") {
        this.items = Array.isArray(items.value.data) ? items.value.data : [];
        this.itemsError = "";
      } else {
        this.itemsError = "讀取附加項目失敗：" + api.getErrorMessage(items.reason);
      }
    },
    // The tab changes after the route does, so wait for both before filtering.
    async showItem(itemId) {
      await this.switchTab("households");
      await this.$nextTick();
      if (this.$refs.households) this.$refs.households.showItem(itemId);
    },
  },
};
</script>
