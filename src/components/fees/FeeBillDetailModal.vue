<template>
  <app-modal :show="show" :title="bill ? `${bill.billMonth} 管理費・${bill.household.label}` : '帳單'" size="lg" @close="$emit('close')">
    <div v-if="loadError" class="alert alert-danger py-2" role="alert">{{ loadError }}</div>
    <template v-if="bill">
      <div class="d-flex flex-wrap align-items-center mb-2">
        <span :class="['badge', 'mr-2', statusBadge(bill)]">{{ statusText(bill) }}</span>
        <span class="mr-3">應繳 <strong>{{ money(bill.amount) }}</strong></span>
        <span class="mr-3">已繳 {{ money(bill.paidAmount) }}</span>
        <span class="mr-3">未繳 <strong :class="{ 'text-danger': bill.balance }">{{ money(bill.balance) }}</strong></span>
        <span class="text-muted">繳費期限 {{ bill.dueDate }}</span>
      </div>
      <p v-if="bill.voidReason" class="small text-muted">作廢原因：{{ bill.voidReason }}</p>

      <h6>計費明細</h6>
      <table class="table table-sm mb-3" data-test="bill-lines">
        <thead><tr><th scope="col">項目</th><th scope="col">說明</th><th scope="col" class="text-right">數量</th><th scope="col" class="text-right">單價</th><th scope="col" class="text-right">金額</th></tr></thead>
        <tbody>
          <tr v-for="(l, i) in lines" :key="i">
            <td>{{ l.name }}</td>
            <td class="text-muted small">{{ l.detail || '' }}</td>
            <td class="text-right">{{ l.quantity }}</td>
            <td class="text-right">{{ money(l.unitAmount) }}</td>
            <td class="text-right">{{ money(l.amount) }}</td>
          </tr>
        </tbody>
      </table>

      <h6>繳費紀錄</h6>
      <table class="table table-sm mb-2" data-test="bill-payments">
        <thead><tr><th scope="col">繳費日</th><th scope="col">收據號碼</th><th scope="col">方式</th><th scope="col" class="text-right">金額</th><th scope="col">經辦</th><th v-if="canEdit" scope="col"></th></tr></thead>
        <tbody>
          <tr v-if="!payments.length"><td :colspan="canEdit ? 6 : 5" class="text-muted text-center">尚無繳費紀錄</td></tr>
          <tr v-for="p in payments" :key="p.id" :class="{ 'text-muted': p.reversed || p.amount < 0 }" :data-payment="p.id">
            <td>{{ p.paidOn }}</td>
            <td>{{ p.receiptNo }}</td>
            <td>{{ p.methodName || methodLabels[p.method] }}</td>
            <td class="text-right">{{ money(p.amount) }}</td>
            <td class="small">
              {{ p.handledBy ? p.handledBy.displayName : '' }}
              <div v-if="p.reversed" class="text-danger">已沖銷</div>
              <div v-if="p.reversalOf" class="text-danger">沖銷：{{ p.reversalReason }}</div>
            </td>
            <td v-if="canEdit" class="text-right">
              <button v-if="!p.reversed && !p.reversalOf && p.amount > 0" type="button" class="btn btn-xs btn-outline-danger" @click="reverse(p)">沖銷…</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="message" :class="['alert', 'py-2', 'mb-0', message.ok ? 'alert-success' : 'alert-warning']" role="status">{{ message.text }}</div>
    </template>
    <template #footer>
      <button type="button" class="btn btn-default mr-auto" @click="$emit('close')">關閉</button>
      <template v-if="bill && canEdit && bill.status !== 'void'">
        <button v-if="canRecalc" type="button" class="btn btn-outline-secondary" @click="recalculate">重算</button>
        <button v-if="!payments.length" type="button" class="btn btn-outline-danger" @click="voidBill">作廢…</button>
        <button v-if="bill.balance > 0" type="button" class="btn btn-outline-primary" @click="remind">提醒</button>
        <button v-if="bill.balance > 0" type="button" class="btn btn-primary" @click="$emit('pay', bill)">登錄繳費</button>
      </template>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { METHOD_LABELS, money, statusText, statusBadge } from "../../utils/fees";

export default {
  name: "FeeBillDetailModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    billUid: { type: String, default: "" },
  },
  emits: ["close", "changed", "pay"],
  data() {
    return { methodLabels: METHOD_LABELS, bill: null, loadError: "", message: null };
  },
  computed: {
    canEdit() {
      return this.$can("fee:edit");
    },
    lines() {
      return (this.bill && this.bill.lines) || [];
    },
    payments() {
      return (this.bill && this.bill.payments) || [];
    },
    // Recalculate: unpaid with no payment records.
    canRecalc() {
      return this.bill && this.bill.status === "unpaid" && !this.payments.length;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.bill = null;
      this.message = null;
      this.load();
    },
  },
  methods: {
    money,
    statusText,
    statusBadge,
    async load() {
      try {
        const res = await api.getFeeBill(this.billUid);
        this.bill = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取帳單失敗：" + api.getErrorMessage(error);
      }
    },
    async run(action, okText) {
      this.message = null;
      try {
        const res = await action();
        if (res && res.data && res.data.billUid) this.bill = res.data;
        else await this.load();
        this.message = { ok: true, text: okText };
        this.$emit("changed");
      } catch (error) {
        this.message = { ok: false, text: api.getErrorMessage(error) };
        await this.load();
      }
    },
    recalculate() {
      if (!confirm("依目前的費率、面積與項目重新計算這張帳單？")) return;
      this.run(() => api.recalculateFeeBill(this.bill.billUid), "已重算");
    },
    voidBill() {
      const reason = window.prompt("作廢原因（必填）", "");
      if (reason === null) return;
      if (!reason.trim()) {
        this.message = { ok: false, text: "請填寫作廢原因" };
        return;
      }
      this.run(() => api.voidFeeBill(this.bill.billUid, reason.trim()), "已作廢");
    },
    remind() {
      if (!confirm(`提醒 ${this.bill.household.label} 繳費？`)) return;
      this.run(() => api.remindFeeBill(this.bill.billUid), "已提醒");
    },
    reverse(p) {
      const reason = window.prompt(`沖銷 ${p.paidOn} ${money(p.amount)} 元（${p.receiptNo}）的原因（必填）`, "");
      if (reason === null) return;
      if (!reason.trim()) {
        this.message = { ok: false, text: "請填寫沖銷原因" };
        return;
      }
      this.run(() => api.reverseFeePayment(p.id, reason.trim()), "已沖銷");
    },
  },
};
</script>
