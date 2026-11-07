<template>
  <div class="community-admin">
    <admin-page-header
      title="稽核紀錄"
      description="查詢重要操作紀錄，以及後台每一次 API 呼叫。時間皆為台灣時間。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li class="nav-item">
                <a :class="['nav-link', { active: tab === 'audit' }]" href="#" role="tab" :aria-selected="tab === 'audit'" @click.prevent="switchTab('audit')">稽核紀錄</a>
              </li>
              <li class="nav-item">
                <a :class="['nav-link', { active: tab === 'access' }]" href="#" role="tab" :aria-selected="tab === 'access'" @click.prevent="switchTab('access')">API 存取紀錄</a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <audit-log-tab v-if="opened.audit" v-show="tab === 'audit'" :modules="modules" />
            <api-access-log-tab v-if="opened.access" v-show="tab === 'access'" :modules="modules" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AuditLogTab from "../components/audit/AuditLogTab.vue";
import ApiAccessLogTab from "../components/audit/ApiAccessLogTab.vue";
import api from "../plugins/api";

export default {
  name: "AuditLogs",
  components: { AdminPageHeader, AuditLogTab, ApiAccessLogTab },
  data() {
    const tab = this.$route.query.tab === "access" ? "access" : "audit";
    return { tab, opened: { audit: tab === "audit", access: tab === "access" }, modules: [] };
  },
  watch: {
    // Back/forward or a link that only changes ?tab= reuses this page.
    "$route.query.tab"(value) {
      this.showTab(value === "access" ? "access" : "audit");
    },
  },
  async created() {
    try {
      const res = await api.getPermissionModules();
      this.modules = Array.isArray(res.data) ? res.data : [];
    } catch (error) {
      // The module filter just stays empty.
    }
  },
  methods: {
    showTab(tab) {
      this.tab = tab;
      this.opened[tab] = true;
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "access" ? { tab } : {} });
    },
  },
};
</script>
