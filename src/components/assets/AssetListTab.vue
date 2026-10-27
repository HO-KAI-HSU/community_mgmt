<template>
  <div>
    <div class="d-flex flex-wrap mb-2 status-cards">
      <button
        v-for="(label, value) in statusLabels"
        :key="value"
        type="button"
        :class="['btn btn-sm mr-2 mb-2', filters.status === value ? 'btn-primary' : 'btn-outline-secondary']"
        :aria-pressed="filters.status === value"
        @click="toggleStatus(value)"
      >
        {{ label }} <span class="badge badge-light ml-1">{{ counts[value] ?? 0 }}</span>
      </button>
    </div>

    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-2 mb-2">
        <label for="as-cat" class="small text-muted mb-1">類別</label>
        <select id="as-cat" v-model="filters.categoryId" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="c in lookups.categories" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="as-area" class="small text-muted mb-1">區域</label>
        <select id="as-area" v-model="filters.areaId" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="a in lookups.areas" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="as-vendor" class="small text-muted mb-1">廠商</label>
        <select id="as-vendor" v-model="filters.vendorUid" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="v in lookups.vendors" :key="v.vendorUid" :value="v.vendorUid">{{ v.name }}</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="as-keyword" class="small text-muted mb-1">關鍵字</label>
        <input id="as-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="財編／名稱／廠牌／型號" />
      </div>
      <div class="col-md-3 mb-2 text-md-right">
        <button type="submit" class="btn btn-sm btn-primary">查詢</button>
      </div>
    </form>
    <div class="d-flex flex-wrap justify-content-end mb-2">
      <button v-if="$can('asset:edit')" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="importOpen = true">Excel 匯入</button>
      <button v-if="$can('asset:export')" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="exportList">匯出 Excel</button>
      <button v-if="$can('asset:edit')" type="button" class="btn btn-sm btn-success mb-1" @click="formOpen = true">+ 登記資產</button>
    </div>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">財產編號</th>
            <th scope="col">名稱</th>
            <th scope="col">類別</th>
            <th scope="col">區域</th>
            <th scope="col">廠牌型號</th>
            <th scope="col">負責廠商</th>
            <th scope="col" class="text-right">數量</th>
            <th scope="col">狀態</th>
            <th scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td colspan="9" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有符合條件的資產' }}</td>
          </tr>
          <tr v-for="item in items" :key="item.assetUid">
            <td class="text-nowrap">{{ item.assetNo }}</td>
            <td>{{ item.name }}</td>
            <td>{{ item.category ? item.category.name : '—' }}</td>
            <td>{{ item.area ? item.area.name : '—' }}</td>
            <td>{{ [item.brand, item.model].filter(Boolean).join(' ') || '—' }}</td>
            <td>{{ item.vendor ? item.vendor.name : '—' }}</td>
            <td class="text-right text-nowrap">
              {{ item.quantity }}
              <span v-if="item.loanedQuantity" class="small text-muted">（借出 {{ item.loanedQuantity }}）</span>
            </td>
            <td><span :class="['badge', statusBadges[item.status] || 'badge-light']">{{ item.statusName || statusLabels[item.status] }}</span></td>
            <td class="text-right text-nowrap">
              <router-link :to="`/community/assets/${item.assetUid}`" class="btn btn-xs btn-default">查看</router-link>
              <button
                v-if="$can('asset:edit') && canLoan(item)"
                type="button"
                class="btn btn-xs btn-default ml-1"
                @click="openLoan(item)"
              >借出</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <asset-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
    <asset-loan-modal :show="loan.open" :asset="loan.asset" @close="loan.open = false" @saved="afterLoan" />
    <asset-import-modal :show="importOpen" @close="importOpen = false" @imported="afterImport" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import AssetFormModal from "./AssetFormModal.vue";
import AssetLoanModal from "./AssetLoanModal.vue";
import AssetImportModal from "./AssetImportModal.vue";
import api from "../../plugins/api";
import lookupStore from "../../stores/assetLookups";
import { STATUS_LABELS, STATUS_BADGES } from "../../utils/assets";

export default {
  name: "AssetListTab",
  components: { AdminPagination, AssetFormModal, AssetLoanModal, AssetImportModal },
  emits: ["changed"],
  data() {
    return {
      lookups: lookupStore.state,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      filters: { status: "", categoryId: "", areaId: "", vendorUid: "", keyword: "" },
      counts: {},
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      formOpen: false,
      importOpen: false,
      loan: { open: false, asset: null },
    };
  },
  created() {
    this.load();
  },
  methods: {
    canLoan(item) {
      return item.isLoanable && ["in_stock", "in_use", "loaned"].includes(item.status) && item.quantity - (item.loanedQuantity || 0) > 0;
    },
    // Filters shared by the list and the status counts (counts ignore status).
    baseParams() {
      const params = {};
      ["categoryId", "areaId", "vendorUid", "keyword"].forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      return params;
    },
    async load() {
      this.loading = true;
      const params = { ...this.baseParams(), page: this.page, pageSize: this.pageSize };
      if (this.filters.status) params.status = this.filters.status;
      try {
        const [list, counts] = await Promise.all([api.getAssets(params), api.getAssetStatusCounts(this.baseParams())]);
        this.items = Array.isArray(list.data) ? list.data : [];
        this.total = list.meta && Number.isFinite(list.meta.total) ? list.meta.total : this.items.length;
        this.counts = counts.data || {};
        this.listError = "";
      } catch (error) {
        this.listError = "讀取資產失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    toggleStatus(status) {
      this.filters.status = this.filters.status === status ? "" : status;
      this.search();
    },
    async exportList() {
      const params = this.baseParams();
      if (this.filters.status) params.status = this.filters.status;
      try {
        await api.exportAssets(params);
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    openLoan(asset) {
      this.loan = { open: true, asset };
    },
    afterCreate(asset) {
      this.formOpen = false;
      this.$router.push(`/community/assets/${asset.assetUid}`);
    },
    afterLoan() {
      this.loan.open = false;
      this.load();
      this.$emit("changed");
    },
    afterImport() {
      lookupStore.reload(); // the import may have created areas
      this.search();
    },
  },
};
</script>
