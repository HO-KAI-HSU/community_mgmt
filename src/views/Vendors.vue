<template>
  <div class="community-admin">
    <admin-page-header title="廠商" description="社區合作廠商的基本資料。合約、證照與到期提醒在下一階段提供。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="expiring.length" class="card card-warning card-outline">
          <div class="card-header"><h3 class="card-title">60 天內到期的合約與證照</h3></div>
          <div class="card-body p-0">
            <table class="table table-sm mb-0">
              <tbody>
                <tr v-for="e in expiring" :key="`${e.kind}-${e.id}`">
                  <td><span class="badge badge-light">{{ e.kind === 'contract' ? '合約' : '證照' }}</span></td>
                  <td><router-link :to="`/vendors/${e.vendor.vendorUid}`">{{ e.vendor.name }}</router-link></td>
                  <td>{{ e.title }}</td>
                  <td class="text-nowrap">{{ e.expiresOn }}</td>
                  <td :class="expiry(e.daysToExpire).className">{{ expiry(e.daysToExpire).text }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="card card-primary card-outline">
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="search">
              <div class="col-md-3 mb-2">
                <label for="vd-keyword" class="small text-muted mb-1">關鍵字</label>
                <input id="vd-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="名稱／統編／聯絡人／電話" />
              </div>
              <div class="col-md-2 mb-2">
                <label for="vd-category" class="small text-muted mb-1">服務類別</label>
                <select id="vd-category" v-model="filters.serviceCategory" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option v-for="c in categorySuggestions" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="col-md-2 mb-2">
                <label for="vd-status" class="small text-muted mb-1">狀態</label>
                <select id="vd-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option value="active">啟用</option>
                  <option value="inactive">停用</option>
                </select>
              </div>
              <div class="col-md-5 mb-2 text-md-right">
                <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                <button v-if="$can('vendor:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出 Excel</button>
                <button v-if="$can('vendor:edit')" type="button" class="btn btn-sm btn-success" @click="openForm(null)">+ 新增廠商</button>
              </div>
            </form>

            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-2">
                <thead>
                  <tr>
                    <th scope="col">廠商名稱</th>
                    <th scope="col">服務類別</th>
                    <th scope="col">聯絡人</th>
                    <th scope="col">電話</th>
                    <th scope="col" class="text-right">負責資產</th>
                    <th scope="col">狀態</th>
                    <th v-if="$can('vendor:edit')" scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td :colspan="$can('vendor:edit') ? 7 : 6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有符合條件的廠商' }}</td>
                  </tr>
                  <tr v-for="v in items" :key="v.vendorUid" :class="{ 'text-muted': v.status === 'inactive' }">
                    <td>
                      <router-link :to="`/vendors/${v.vendorUid}`">{{ v.name }}</router-link>
                      <span v-if="v.taxId" class="small text-muted d-block">統編 {{ v.taxId }}</span>
                    </td>
                    <td>
                      <span v-for="c in v.serviceCategories" :key="c" class="badge badge-light mr-1">{{ c }}</span>
                    </td>
                    <td>{{ v.contactName || '—' }}</td>
                    <td class="text-nowrap">{{ v.phone || '—' }}</td>
                    <td class="text-right">{{ v.assetCount ?? 0 }}</td>
                    <td><span :class="['badge', v.status === 'inactive' ? 'badge-secondary' : 'badge-success']">{{ v.status === 'inactive' ? '停用' : '啟用' }}</span></td>
                    <td v-if="$can('vendor:edit')" class="text-right"><button type="button" class="btn btn-xs btn-default" @click="openForm(v)">編輯</button></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
          </div>
        </div>
      </div>
    </section>

    <vendor-form-modal :show="form.open" :vendor="form.vendor" @close="form.open = false" @saved="afterSave" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import VendorFormModal from "../components/assets/VendorFormModal.vue";
import api from "../plugins/api";
import lookupStore from "../stores/assetLookups";
import { SERVICE_CATEGORY_SUGGESTIONS } from "../utils/assets";
import { expiryLabel } from "../utils/maintenance";

export default {
  name: "Vendors",
  components: { AdminPageHeader, AdminPagination, VendorFormModal },
  data() {
    return {
      categorySuggestions: SERVICE_CATEGORY_SUGGESTIONS,
      filters: { keyword: "", serviceCategory: "", status: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      form: { open: false, vendor: null },
      expiring: [],
    };
  },
  created() {
    this.load();
    this.loadExpiring();
  },
  methods: {
    expiry(days) {
      return expiryLabel(days);
    },
    async loadExpiring() {
      try {
        const res = await api.getExpiringVendorItems(60);
        this.expiring = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.expiring = [];
      }
    },
    queryParams() {
      const params = {};
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getVendors({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取廠商失敗：" + api.getErrorMessage(error);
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
        await api.exportVendors(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    openForm(vendor) {
      this.form = { open: true, vendor };
    },
    afterSave() {
      this.form.open = false;
      lookupStore.reload(); // vendor options used by the asset pages
      this.load();
    },
  },
};
</script>
