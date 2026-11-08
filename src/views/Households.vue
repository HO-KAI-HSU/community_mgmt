<template>
  <div class="community-admin">
    <admin-page-header title="戶別與產權" description="棟別、戶別、專有面積與持分比例，區分所有權人，以及住戶帳號開通。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="summary" class="d-flex flex-wrap mb-2 small">
          <span class="mr-3">啟用中 {{ summary.activeHouseholdCount }} 戶</span>
          <span class="mr-3">面積合計 {{ summary.totalArea }} ㎡</span>
          <span :class="['mr-3', { 'text-danger': summary.missingAreaCount }]">缺面積 {{ summary.missingAreaCount }} 戶</span>
          <span :class="['mr-3', ratioOff ? 'text-danger font-weight-bold' : 'text-muted']">
            持分合計 {{ summary.ratioTotal }}%<template v-if="ratioOff">，請檢查（應為 100%）</template>
          </span>
        </div>

        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li class="nav-item"><a :class="['nav-link', { active: tab === 'households' }]" href="#" role="tab" :aria-selected="tab === 'households'" @click.prevent="switchTab('households')">戶別</a></li>
              <li class="nav-item">
                <a :class="['nav-link', { active: tab === 'activations' }]" href="#" role="tab" :aria-selected="tab === 'activations'" @click.prevent="switchTab('activations')">
                  待開通<span v-if="summary && summary.pendingActivations" class="badge badge-danger ml-1">{{ summary.pendingActivations }}</span>
                </a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <div v-show="tab === 'households'" class="row">
              <div class="col-lg-3 mb-3">
                <div class="d-flex align-items-center mb-2">
                  <strong>棟 / 樓 / 戶</strong>
                  <div class="custom-control custom-checkbox ml-auto">
                    <input id="hh-inactive" v-model="includeInactive" type="checkbox" class="custom-control-input" @change="loadTree" />
                    <label class="custom-control-label small" for="hh-inactive">含停用</label>
                  </div>
                </div>
                <div class="household-tree" role="tree" aria-label="戶別">
                  <div v-if="!tree.length" class="text-muted small">尚無戶別</div>
                  <div v-for="b in tree" :key="b.building" role="treeitem" :aria-expanded="!!open[b.building]">
                    <button type="button" class="btn btn-link btn-sm p-0 tree-node" @click="toggle(b.building)">
                      <i :class="open[b.building] ? 'fas fa-caret-down' : 'fas fa-caret-right'"></i> {{ b.building }} 棟（{{ b.householdCount }}）
                    </button>
                    <div v-if="open[b.building]" class="pl-3" role="group">
                      <div v-for="f in b.floors" :key="`${b.building}-${f.floor}`">
                        <div class="small text-muted">{{ f.floor === null ? '未分樓層' : `${f.floor}F` }}</div>
                        <button
                          v-for="u in f.units"
                          :key="u.householdUid"
                          type="button"
                          role="treeitem"
                          :class="['btn btn-sm btn-block text-left tree-unit', selectedUid === u.householdUid ? 'btn-primary' : 'btn-light', { 'text-muted': !u.isActive }]"
                          @click="select(u.householdUid)"
                        >
                          {{ u.unit }}<span v-if="u.activeAccounts" class="badge badge-light ml-1" title="已開通帳號">{{ u.activeAccounts }}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="col-lg-9">
                <household-detail-panel v-if="selectedUid" :uid="selectedUid" @back="select('')" @changed="refresh" />
                <template v-else>
                  <form class="form-row align-items-end" @submit.prevent="search">
                    <div class="col-md-2 mb-2">
                      <label for="hl-building" class="small text-muted mb-1">棟別</label>
                      <select id="hl-building" v-model="filters.building" class="form-control form-control-sm" @change="search">
                        <option value="">全部</option>
                        <option v-for="b in tree" :key="b.building" :value="b.building">{{ b.building }}</option>
                      </select>
                    </div>
                    <div class="col-md-2 mb-2">
                      <label for="hl-type" class="small text-muted mb-1">類型</label>
                      <select id="hl-type" v-model="filters.householdType" class="form-control form-control-sm" @change="search">
                        <option value="">全部</option>
                        <option v-for="(label, value) in typeLabels" :key="value" :value="value">{{ label }}</option>
                      </select>
                    </div>
                    <div class="col-md-2 mb-2">
                      <label for="hl-act" class="small text-muted mb-1">開通</label>
                      <select id="hl-act" v-model="filters.activation" class="form-control form-control-sm" @change="search">
                        <option value="">全部</option>
                        <option value="activated">已有開通帳號</option>
                        <option value="none">沒有開通帳號</option>
                      </select>
                    </div>
                    <div class="col-md-3 mb-2">
                      <label for="hl-keyword" class="small text-muted mb-1">關鍵字</label>
                      <input id="hl-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="戶別／區權人" />
                    </div>
                    <div class="col-md-3 mb-2 text-md-right">
                      <button type="submit" class="btn btn-sm btn-primary">查詢</button>
                    </div>
                  </form>
                  <div class="d-flex flex-wrap justify-content-end mb-2">
                    <button v-if="$can('household:edit')" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="importOpen = true">Excel 匯入</button>
                    <button v-if="$can('household:export')" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="exportList">匯出 Excel</button>
                    <button v-if="$can('household:edit')" type="button" class="btn btn-sm btn-success mb-1" @click="formOpen = true">+ 新增戶別</button>
                  </div>
                  <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
                  <div class="table-responsive">
                    <table class="table table-sm table-hover mb-2">
                      <thead><tr><th scope="col">戶別</th><th scope="col">類型</th><th scope="col" class="text-right">面積</th><th scope="col" class="text-right">持分比例</th><th scope="col">區分所有權人</th><th scope="col" class="text-right">開通帳號</th></tr></thead>
                      <tbody>
                        <tr v-if="!items.length"><td colspan="6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有符合條件的戶別' }}</td></tr>
                        <tr v-for="h in items" :key="h.householdUid" :class="{ 'text-muted': !h.isActive }">
                          <td><a href="#" @click.prevent="select(h.householdUid)">{{ h.displayLabel }}</a></td>
                          <td>{{ h.householdTypeName || typeLabels[h.householdType] }}</td>
                          <td class="text-right">{{ h.exclusiveArea != null ? h.exclusiveArea : '—' }}</td>
                          <td class="text-right">{{ ratio(h.ownershipRatio) }}<span v-if="h.ratioIsManual" class="small text-muted ml-1">手動</span></td>
                          <td>{{ h.ownerNames || '—' }}<span v-if="h.representative" class="small text-muted d-block">代表人 {{ h.representative }}</span></td>
                          <td class="text-right">{{ h.activeAccounts }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
                </template>
              </div>
            </div>

            <activations-tab v-if="opened.activations" v-show="tab === 'activations'" @changed="refresh" />
          </div>
        </div>
      </div>
    </section>

    <household-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
    <household-import-modal :show="importOpen" @close="importOpen = false" @imported="refresh" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import HouseholdDetailPanel from "../components/households/HouseholdDetailPanel.vue";
import HouseholdFormModal from "../components/households/HouseholdFormModal.vue";
import HouseholdImportModal from "../components/households/HouseholdImportModal.vue";
import ActivationsTab from "../components/households/ActivationsTab.vue";
import api from "../plugins/api";
import { TYPE_LABELS, ratioText } from "../utils/households";

export default {
  name: "Households",
  components: { AdminPageHeader, AdminPagination, HouseholdDetailPanel, HouseholdFormModal, HouseholdImportModal, ActivationsTab },
  data() {
    const tab = this.$route.query.tab === "activations" ? "activations" : "households";
    return {
      typeLabels: TYPE_LABELS,
      tab,
      opened: { activations: tab === "activations" },
      summary: null,
      tree: [],
      open: {},
      includeInactive: false,
      selectedUid: typeof this.$route.query.uid === "string" ? this.$route.query.uid : "",
      filters: { building: "", householdType: "", activation: "", keyword: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      formOpen: false,
      importOpen: false,
    };
  },
  computed: {
    ratioOff() {
      return !!this.summary && this.summary.ratioTotal !== null && Math.abs(this.summary.ratioTotal - 100) >= 0.01;
    },
  },
  watch: {
    "$route.query"(query) {
      this.showTab(query.tab === "activations" ? "activations" : "households");
      this.selectedUid = typeof query.uid === "string" ? query.uid : "";
    },
  },
  created() {
    this.refresh();
  },
  methods: {
    ratio(value) {
      return ratioText(value);
    },
    showTab(tab) {
      this.tab = tab;
      if (tab === "activations") this.opened.activations = true;
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "activations" ? { tab } : {} });
    },
    select(uid) {
      this.selectedUid = uid;
      this.$router.replace({ query: uid ? { uid } : {} });
    },
    toggle(building) {
      this.open = { ...this.open, [building]: !this.open[building] };
    },
    refresh() {
      this.loadSummary();
      this.loadTree();
      this.load();
    },
    async loadSummary() {
      try {
        const res = await api.getHouseholdSummary();
        this.summary = res.data;
      } catch (error) {
        this.summary = null;
      }
    },
    async loadTree() {
      try {
        const res = await api.getHouseholdTree(this.includeInactive);
        this.tree = Array.isArray(res.data) ? res.data : [];
        if (this.tree.length === 1 && !Object.keys(this.open).length) this.open = { [this.tree[0].building]: true };
      } catch (error) {
        this.tree = [];
      }
    },
    queryParams() {
      const params = {};
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      if (this.includeInactive) params.includeInactive = true;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getHouseholds({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取戶別失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    async exportList() {
      try {
        await api.exportHouseholds(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    afterCreate(detail) {
      this.formOpen = false;
      this.refresh();
      if (detail && detail.householdUid) this.select(detail.householdUid);
    },
  },
};
</script>

<style scoped>
.household-tree {
  max-height: 70vh;
  overflow-y: auto;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 8px;
}
.tree-node {
  font-weight: 600;
  color: #343a40;
}
.tree-unit {
  padding: 2px 8px;
  margin-bottom: 2px;
}
</style>
