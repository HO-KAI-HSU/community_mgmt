<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-2 mb-2">
        <label for="ln-status" class="small text-muted mb-1">狀態</label>
        <select id="ln-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option value="active">未歸還</option>
          <option value="overdue">逾期未歸還</option>
          <option value="returned">已歸還</option>
        </select>
      </div>
      <div class="col-md-4 mb-2">
        <span class="small text-muted d-block mb-1">借出日</span>
        <div class="d-flex align-items-center">
          <input v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="借出日起" />
          <span class="mx-1">~</span>
          <input v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="借出日迄" />
        </div>
      </div>
      <div class="col-md-3 mb-2">
        <label for="ln-keyword" class="small text-muted mb-1">關鍵字</label>
        <input id="ln-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="借用人／財編／名稱" />
      </div>
      <div class="col-md-3 mb-2 text-md-right">
        <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
        <button v-if="$can('asset:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出 Excel</button>
      </div>
    </form>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">資產</th>
            <th scope="col">借用人</th>
            <th scope="col" class="text-right">數量</th>
            <th scope="col">借出時間</th>
            <th scope="col">歸還期限</th>
            <th scope="col">歸還</th>
            <th v-if="$can('asset:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td :colspan="$can('asset:edit') ? 7 : 6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有借出紀錄' }}</td>
          </tr>
          <tr v-for="loan in items" :key="loan.id">
            <td>
              <router-link :to="`/community/assets/${loan.asset.assetUid}`">{{ loan.asset.assetNo }}</router-link>
              {{ loan.asset.name }}
            </td>
            <td>
              {{ loan.borrowerName }}
              <span v-if="loan.household" class="small text-muted d-block">{{ loan.household.label }}</span>
            </td>
            <td class="text-right">{{ loan.quantity }}</td>
            <td class="text-nowrap">{{ formatTime(loan.loanedAt) }}</td>
            <td :class="['text-nowrap', { 'text-danger font-weight-bold': loan.overdue }]">
              {{ formatTime(loan.dueAt) }}<span v-if="loan.overdue">（逾期）</span>
            </td>
            <td>
              <template v-if="loan.returnedAt">
                {{ formatTime(loan.returnedAt) }}
                <span :class="['badge ml-1', loan.returnCondition === 'good' ? 'badge-success' : 'badge-danger']">{{ conditionLabels[loan.returnCondition] || loan.returnCondition }}</span>
              </template>
              <span v-else class="badge badge-warning">未歸還</span>
            </td>
            <td v-if="$can('asset:edit')" class="text-right">
              <button v-if="!loan.returnedAt" type="button" class="btn btn-xs btn-default" @click="openReturn(loan)">歸還</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
    <loan-return-modal :show="returning.open" :loan="returning.loan" @close="returning.open = false" @saved="afterReturn" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import LoanReturnModal from "./LoanReturnModal.vue";
import api from "../../plugins/api";
import { RETURN_CONDITION_LABELS } from "../../utils/assets";
import { formatTaipeiDateTime } from "../../utils/datetime";

export default {
  name: "AssetLoansTab",
  components: { AdminPagination, LoanReturnModal },
  emits: ["changed"],
  data() {
    return {
      conditionLabels: RETURN_CONDITION_LABELS,
      filters: { status: "active", from: "", to: "", keyword: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      returning: { open: false, loan: null },
    };
  },
  created() {
    this.load();
  },
  methods: {
    formatTime(value) {
      return formatTaipeiDateTime(value, "—");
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
        const res = await api.getAssetLoans({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取借出紀錄失敗：" + api.getErrorMessage(error);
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
        await api.exportAssetLoans(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    openReturn(loan) {
      this.returning = { open: true, loan };
    },
    afterReturn() {
      this.returning.open = false;
      this.load();
      this.$emit("changed");
    },
  },
};
</script>
