<template>
  <div class="community-admin">
    <admin-page-header
      title="帳號與權限"
      description="指派 APP 帳號為後台人員、設定角色，以及調整每個角色可使用的功能。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li class="nav-item">
                <a
                  :class="['nav-link', { active: tab === 'accounts' }]"
                  href="#"
                  role="tab"
                  :aria-selected="tab === 'accounts'"
                  @click.prevent="switchTab('accounts')"
                >後台帳號</a>
              </li>
              <li class="nav-item">
                <a
                  :class="['nav-link', { active: tab === 'roles' }]"
                  href="#"
                  role="tab"
                  :aria-selected="tab === 'roles'"
                  @click.prevent="switchTab('roles')"
                >角色與權限</a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <div v-if="loadError" class="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
              <span>{{ loadError }}</span>
              <button type="button" class="btn btn-sm btn-light" @click="loadRoles">重新載入</button>
            </div>
            <staff-accounts-tab v-show="tab === 'accounts'" ref="accounts" :roles="roles" @changed="loadRoles" />
            <staff-roles-tab
              v-if="tab === 'roles' || rolesTabOpened"
              v-show="tab === 'roles'"
              :roles="roles"
              :modules="modules"
              @changed="loadRoles"
            />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import StaffAccountsTab from "../components/account/StaffAccountsTab.vue";
import StaffRolesTab from "../components/account/StaffRolesTab.vue";
import api from "../plugins/api";

export default {
  name: "AccountManagement",
  components: { AdminPageHeader, StaffAccountsTab, StaffRolesTab },
  data() {
    const tab = this.$route.query.tab === "roles" ? "roles" : "accounts";
    return {
      tab,
      rolesTabOpened: tab === "roles",
      roles: [],
      modules: [],
      loadError: "",
    };
  },
  watch: {
    // Back/forward or a link that only changes ?tab= reuses this page.
    "$route.query.tab"(value) {
      this.showTab(value === "roles" ? "roles" : "accounts");
    },
  },
  created() {
    this.loadRoles();
    this.loadModules();
  },
  methods: {
    showTab(tab) {
      this.tab = tab;
      if (tab === "roles") {
        this.rolesTabOpened = true;
      }
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "roles" ? { tab } : {} });
    },
    async loadRoles() {
      try {
        const res = await api.getStaffRoles();
        this.roles = Array.isArray(res.data) ? res.data : [];
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取角色失敗：" + api.getErrorMessage(error);
      }
    },
    async loadModules() {
      try {
        const res = await api.getPermissionModules();
        this.modules = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.loadError = "讀取模組清單失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
