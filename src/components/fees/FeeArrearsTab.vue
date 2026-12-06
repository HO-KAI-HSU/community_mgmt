<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="load">
      <div class="col-md-2 mb-2">
        <label for="fa-building" class="small text-muted mb-1">棟別</label>
        <input id="fa-building" v-model.trim="filters.building" type="text" class="form-control form-control-sm" placeholder="全部" />
      </div>
      <div class="col-md-2 mb-2">
        <label for="fa-min" class="small text-muted mb-1">至少欠</label>
        <select id="fa-min" v-model="filters.minMonths" class="form-control form-control-sm" @change="load">
          <option value="">1 期以上</option>
          <option v-for="n in [2, 3, 6]" :key="n" :value="n">{{ n }} 期以上</option>
        </select>
      </div>
      <div class="col-md-2 mb-2"><button type="submit" class="btn btn-sm btn-info">查詢</button></div>
      <div class="col mb-2 text-right">
        <button v-if="$can('fee:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
      </div>
    </form>

    <div v-if="summary" class="d-flex flex-wrap mb-2 small" data-test="arrears-summary">
      <span class="mr-3">逾期 <strong>{{ summary.householdCount }}</strong> 戶</span>
      <span class="mr-3">欠費合計 <strong class="text-danger">{{ money(summary.balance) }}</strong> 元</span>
    </div>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <div v-if="message" :class="['alert', 'py-2', message.ok ? 'alert-success' : 'alert-warning']" role="status">{{ message.text }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-0">
        <thead>
          <tr>
            <th scope="col">戶別</th>
            <th scope="col">欠繳月份</th>
            <th scope="col" class="text-right">欠費</th>
            <th scope="col">最早期限</th>
            <th scope="col" class="text-right">逾期天數</th>
            <th scope="col">最後提醒</th>
            <th v-if="$can('fee:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有逾期未繳的戶' }}</td></tr>
          <tr v-for="a in items" :key="a.household.householdUid" :data-arrear="a.household.householdUid">
            <td>{{ a.household.label }}</td>
            <td>{{ a.months.join('、') }}<span class="text-muted">（{{ a.billCount }} 期）</span></td>
            <td class="text-right text-danger font-weight-bold">{{ money(a.balance) }}</td>
            <td>{{ a.oldestDueDate }}</td>
            <td class="text-right">{{ a.maxOverdueDays }}</td>
            <td class="text-nowrap small">{{ fmt(a.lastRemindedAt) || '—' }}</td>
            <td v-if="$can('fee:edit')" class="text-right text-nowrap">
              <button type="button" class="btn btn-xs btn-outline-primary mr-1" @click="remind(a)">提醒</button>
              <button type="button" class="btn btn-xs btn-primary" @click="paying = a">收款</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <fee-payment-modal :show="!!paying" :arrear="paying" @close="paying = null" @saved="changed" />
  </div>
</template>

<script>
import FeePaymentModal from "./FeePaymentModal.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime } from "../../utils/datetime";
import { money } from "../../utils/fees";

export default {
  name: "FeeArrearsTab",
  components: { FeePaymentModal },
  emits: ["changed"],
  data() {
    return { filters: { building: "", minMonths: "" }, items: [], summary: null, loading: false, error: "", message: null, paying: null };
  },
  created() {
    this.load();
  },
  methods: {
    money,
    fmt(value) {
      return formatTaipeiDateTime(value).slice(5);
    },
    params() {
      const params = {};
      if (this.filters.building) params.building = this.filters.building;
      if (this.filters.minMonths) params.minMonths = this.filters.minMonths;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getFeeArrears(this.params());
        this.items = Array.isArray(res.data) ? res.data : [];
        this.summary = (res.meta && res.meta.summary) || null;
        this.error = "";
      } catch (error) {
        this.items = [];
        this.error = "讀取欠費失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    changed() {
      this.load();
      this.$emit("changed");
    },
    async remind(a) {
      if (!confirm(`提醒 ${a.household.label} 繳清 ${a.billCount} 期共 ${money(a.balance)} 元？`)) return;
      this.message = null;
      try {
        await api.remindFeeHousehold(a.household.householdUid);
        this.message = { ok: true, text: `已提醒 ${a.household.label}` };
      } catch (error) {
        this.message = { ok: false, text: api.getErrorMessage(error) };
      }
      this.load();
    },
    async exportList() {
      try {
        await api.exportFeeArrears(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
