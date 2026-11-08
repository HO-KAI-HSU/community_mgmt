<template>
  <div class="community-admin">
    <admin-page-header title="維養計畫" description="與廠商約定的定期保養：自動排程、寫入行事曆，廠商可掃 QR Code 回報。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="search">
              <div class="col-md-2 mb-2">
                <label for="mp-status" class="small text-muted mb-1">狀態</label>
                <select id="mp-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option value="active">進行中</option>
                  <option value="ended">已結束</option>
                </select>
              </div>
              <div class="col-md-3 mb-2">
                <label for="mp-vendor" class="small text-muted mb-1">廠商</label>
                <select id="mp-vendor" v-model="filters.vendorUid" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option v-for="v in lookups.vendors" :key="v.vendorUid" :value="v.vendorUid">{{ v.name }}</option>
                </select>
              </div>
              <div class="col-md-3 mb-2">
                <label for="mp-keyword" class="small text-muted mb-1">計畫名稱</label>
                <input id="mp-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" />
              </div>
              <div class="col-md-4 mb-2 text-md-right">
                <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                <button v-if="$can('maintenance:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出 Excel</button>
                <button v-if="$can('maintenance:edit')" type="button" class="btn btn-sm btn-success" @click="formOpen = true">+ 新增計畫</button>
              </div>
            </form>

            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-2">
                <thead>
                  <tr>
                    <th scope="col">計畫名稱</th>
                    <th scope="col">廠商</th>
                    <th scope="col">期間</th>
                    <th scope="col" class="text-right">預算</th>
                    <th scope="col" class="text-right">應檢／已檢</th>
                    <th scope="col">下次預定</th>
                    <th scope="col">狀態</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有維養計畫' }}</td>
                  </tr>
                  <tr v-for="p in items" :key="p.planUid">
                    <td>
                      <router-link :to="`/maintenance-plans/${p.planUid}`">{{ p.name }}</router-link>
                      <i v-if="p.hasReportCode" class="fas fa-qrcode text-muted ml-1" title="已產生廠商回報 QR Code"></i>
                    </td>
                    <td>{{ p.vendor ? p.vendor.name : '—' }}</td>
                    <td class="text-nowrap">{{ p.startDate }} ~ {{ p.endDate }}</td>
                    <td class="text-right">{{ money(p.estimatedCost) }}</td>
                    <td class="text-right text-nowrap">
                      {{ p.expectedCount }} / {{ p.doneCount }}
                      <span v-if="p.overdueCount" class="text-danger small ml-1">逾期 {{ p.overdueCount }}</span>
                    </td>
                    <td :class="{ 'text-danger': p.overdueCount }">{{ p.nextDueDate || '—' }}</td>
                    <td><span :class="['badge', p.status === 'active' ? 'badge-success' : 'badge-secondary']">{{ p.statusName || p.status }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
          </div>
        </div>
      </div>
    </section>

    <plan-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import PlanFormModal from "../components/maintenance/PlanFormModal.vue";
import api from "../plugins/api";
import lookupStore from "../stores/assetLookups";
import { formatMoney } from "../utils/assets";

export default {
  name: "MaintenancePlans",
  components: { AdminPageHeader, AdminPagination, PlanFormModal },
  data() {
    return {
      lookups: lookupStore.state,
      filters: { status: "active", vendorUid: "", keyword: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      formOpen: false,
    };
  },
  created() {
    lookupStore.load();
    this.load();
  },
  methods: {
    money(value) {
      return formatMoney(value);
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
        const res = await api.getMaintenancePlans({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取維養計畫失敗：" + api.getErrorMessage(error);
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
        await api.exportMaintenancePlans(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    afterCreate(plan) {
      this.formOpen = false;
      this.$router.push(`/maintenance-plans/${plan.planUid}`);
    },
  },
};
</script>
