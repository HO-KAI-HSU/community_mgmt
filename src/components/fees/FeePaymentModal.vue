<template>
  <app-modal :show="show" :title="title" @close="$emit('close')">
    <template v-if="!result">
      <p v-if="bill" class="mb-2">{{ bill.household.label }}・{{ bill.billMonth }}・未繳 <strong>{{ money(bill.balance) }}</strong> 元</p>
      <p v-else-if="arrear" class="mb-2">
        {{ arrear.household.label }}・欠 {{ arrear.billCount }} 期（{{ arrear.months.join('、') }}）共 <strong>{{ money(arrear.balance) }}</strong> 元
        <small class="d-block text-muted">從最舊的帳單開始沖抵，同一張收據。</small>
      </p>
      <form id="fee-payment-form" novalidate @submit.prevent="submit">
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="fp-amount">金額 <span class="text-danger">*</span></label>
            <div class="input-group">
              <input id="fp-amount" v-model.number="form.amount" type="number" min="1" :max="balance" step="1" class="form-control" :class="{ 'is-invalid': errors.amount }" />
              <div class="input-group-append"><span class="input-group-text">元</span></div>
            </div>
            <div v-if="errors.amount" class="invalid-feedback d-block">{{ errors.amount }}</div>
          </div>
          <div class="form-group col-sm-6">
            <label for="fp-method">方式 <span class="text-danger">*</span></label>
            <select id="fp-method" v-model="form.method" class="form-control" :class="{ 'is-invalid': errors.method }">
              <option v-for="(label, value) in methodLabels" :key="value" :value="value">{{ label }}</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="fp-date">繳費日 <span class="text-danger">*</span></label>
            <input id="fp-date" v-model="form.paidOn" type="date" :max="today" class="form-control" :class="{ 'is-invalid': errors.paidOn }" />
            <div v-if="errors.paidOn" class="invalid-feedback">{{ errors.paidOn }}</div>
          </div>
          <div class="form-group col-sm-6">
            <label for="fp-receipt">收據號碼</label>
            <input id="fp-receipt" v-model.trim="form.receiptNo" type="text" maxlength="30" class="form-control" placeholder="空白自動編號" :class="{ 'is-invalid': errors.receiptNo }" />
            <div v-if="errors.receiptNo" class="invalid-feedback">{{ errors.receiptNo }}</div>
          </div>
        </div>
        <div class="form-group mb-0">
          <label for="fp-note">備註</label>
          <input id="fp-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" />
        </div>
        <small class="form-text text-muted">登錄後會通知該戶已收到款項。</small>
        <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
      </form>
    </template>
    <div v-else data-test="payment-result">
      <p class="mb-2">已登錄 <strong>{{ money(result.amount) }}</strong> 元，收據號碼 <strong>{{ result.receiptNo }}</strong>。</p>
      <table v-if="result.allocations" class="table table-sm mb-0">
        <thead><tr><th scope="col">帳單月份</th><th scope="col" class="text-right">沖抵</th><th scope="col">狀態</th></tr></thead>
        <tbody>
          <tr v-for="a in result.allocations" :key="a.billUid">
            <td>{{ a.billMonth }}</td>
            <td class="text-right">{{ money(a.amount) }}</td>
            <td>{{ statusLabels[a.status] || a.status }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">{{ result ? '關閉' : '取消' }}</button>
      <button v-if="!result" type="submit" form="fee-payment-form" class="btn btn-primary" :disabled="saving">登錄繳費</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { METHOD_LABELS, STATUS_LABELS, money, paymentErrors } from "../../utils/fees";

export default {
  name: "FeePaymentModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    // One bill, or an arrears row (pays the oldest bills first).
    bill: { type: Object, default: null },
    arrear: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { methodLabels: METHOD_LABELS, statusLabels: STATUS_LABELS, form: {}, errors: {}, errorMessage: "", saving: false, result: null, today: todayTaipeiDate() };
  },
  computed: {
    title() {
      return this.arrear ? "依戶收款" : "登錄繳費";
    },
    balance() {
      if (this.bill) return this.bill.balance;
      return this.arrear ? this.arrear.balance : null;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.today = todayTaipeiDate();
      this.form = { amount: this.balance || "", method: "cash", paidOn: this.today, receiptNo: "", note: "" };
      this.errors = {};
      this.errorMessage = "";
      this.result = null;
    },
  },
  methods: {
    money,
    async submit() {
      this.errors = paymentErrors(this.form, this.balance, this.today);
      if (Object.keys(this.errors).length) return;
      const f = this.form;
      const data = { amount: f.amount, method: f.method, paidOn: f.paidOn, receiptNo: f.receiptNo || null, note: f.note || null };
      this.saving = true;
      this.errorMessage = "";
      try {
        if (this.arrear) {
          const res = await api.payFeeHousehold(this.arrear.household.householdUid, data);
          this.result = res.data;
        } else {
          const res = await api.payFeeBill(this.bill.billUid, data);
          const payments = (res.data && res.data.payments) || [];
          const last = payments[payments.length - 1];
          this.result = { amount: f.amount, receiptNo: (last && last.receiptNo) || f.receiptNo || "" };
        }
        this.$emit("saved");
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
