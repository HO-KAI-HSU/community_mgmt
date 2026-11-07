<template>
  <div class="community-admin">
    <admin-page-header title="資產設備" description="登記與查詢社區資產、借出歸還，以及管理資產類別與區域。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="lookups.error" class="alert alert-warning py-2" role="alert">{{ lookups.error }}</div>
        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li v-for="(label, key) in tabs" :key="key" class="nav-item">
                <a :class="['nav-link', { active: tab === key }]" href="#" role="tab" :aria-selected="tab === key" @click.prevent="switchTab(key)">{{ label }}</a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <asset-list-tab v-if="opened.assets" v-show="tab === 'assets'" ref="assets" @changed="refreshLoans" />
            <asset-loans-tab v-if="opened.loans" v-show="tab === 'loans'" ref="loans" @changed="refreshAssets" />
            <div v-if="opened.lookups" v-show="tab === 'lookups'" class="row">
              <div class="col-lg-6 mb-4">
                <lookup-list-editor
                  title="類別"
                  :items="lookups.categories"
                  :can-edit="$can('asset:edit')"
                  :create="createCategory"
                  :update="updateCategory"
                  @changed="reloadLookups"
                />
              </div>
              <div class="col-lg-6 mb-4">
                <lookup-list-editor
                  title="區域"
                  :items="lookups.areas"
                  :can-edit="$can('asset:edit')"
                  :create="createArea"
                  :update="updateArea"
                  empty-text="尚未建立區域，例如 A 棟 B1、中庭、健身房"
                  @changed="reloadLookups"
                />
              </div>
              <p class="col-12 small text-muted mb-0">類別與區域不能刪除；不再使用的請停用，停用後不會出現在登記資產的選項，既有資產不受影響。</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AssetListTab from "../components/assets/AssetListTab.vue";
import AssetLoansTab from "../components/assets/AssetLoansTab.vue";
import LookupListEditor from "../components/assets/LookupListEditor.vue";
import api from "../plugins/api";
import lookupStore from "../stores/assetLookups";

const TABS = { assets: "資產設備", loans: "借出歸還", lookups: "類別與區域" };

export default {
  name: "CommunityAssetManagement",
  components: { AdminPageHeader, AssetListTab, AssetLoansTab, LookupListEditor },
  data() {
    const tab = TABS[this.$route.query.tab] ? this.$route.query.tab : "assets";
    return { tabs: TABS, tab, opened: { assets: tab === "assets", loans: tab === "loans", lookups: tab === "lookups" }, lookups: lookupStore.state };
  },
  watch: {
    // Back/forward or a link that only changes ?tab= reuses this page.
    "$route.query.tab"(value) {
      this.showTab(TABS[value] ? value : "assets");
    },
  },
  created() {
    lookupStore.load();
  },
  methods: {
    showTab(tab) {
      this.tab = tab;
      this.opened[tab] = true;
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "assets" ? {} : { tab } });
    },
    refreshLoans() {
      if (this.$refs.loans) this.$refs.loans.load();
    },
    refreshAssets() {
      if (this.$refs.assets) this.$refs.assets.load();
    },
    reloadLookups() {
      lookupStore.reload();
    },
    createCategory(data) {
      return api.createAssetCategory(data);
    },
    updateCategory(id, data) {
      return api.updateAssetCategory(id, data);
    },
    createArea(data) {
      return api.createAssetArea(data);
    },
    updateArea(id, data) {
      return api.updateAssetArea(id, data);
    },
  },
};
</script>
