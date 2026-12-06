<template>
  <div class="row">
    <div class="col-lg-6 mb-3">
      <h6>費率</h6>
      <div v-if="settingsError" class="alert alert-danger py-2" role="alert">{{ settingsError }}</div>
      <table class="table table-sm mb-2" data-test="fee-rates">
        <thead><tr><th scope="col">生效月份</th><th scope="col" class="text-right">每坪單價</th><th scope="col" class="text-right">繳費日</th><th scope="col">自動產生</th><th scope="col"></th></tr></thead>
        <tbody>
          <tr v-if="!settings || (!settings.current && !settings.upcoming)"><td colspan="5" class="text-danger">尚未設定費率，無法產生帳單。</td></tr>
          <tr v-if="settings && settings.upcoming" class="table-info">
            <td>{{ settings.upcoming.effectiveMonth }} <span class="badge badge-info">預定</span></td>
            <td class="text-right">{{ settings.upcoming.unitPricePerPing }} 元</td>
            <td class="text-right">每月 {{ settings.upcoming.dueDay }} 日</td>
            <td>{{ settings.upcoming.autoGenerate ? '是' : '否' }}</td>
            <td class="text-right"><button v-if="canEdit" type="button" class="btn btn-xs btn-outline-danger" @click="cancelUpcoming">取消</button></td>
          </tr>
          <tr v-if="settings && settings.current" class="font-weight-bold">
            <td>{{ settings.current.effectiveMonth }} <span class="badge badge-success">目前</span></td>
            <td class="text-right">{{ settings.current.unitPricePerPing }} 元</td>
            <td class="text-right">每月 {{ settings.current.dueDay }} 日</td>
            <td>{{ settings.current.autoGenerate ? '是' : '否' }}</td>
            <td></td>
          </tr>
          <tr v-for="h in history" :key="h.effectiveMonth" class="text-muted">
            <td>{{ h.effectiveMonth }}</td>
            <td class="text-right">{{ h.unitPricePerPing }} 元</td>
            <td class="text-right">每月 {{ h.dueDay }} 日</td>
            <td>{{ h.autoGenerate ? '是' : '否' }}</td>
            <td></td>
          </tr>
        </tbody>
      </table>

      <form v-if="canEdit" novalidate class="border rounded p-2" @submit.prevent="saveRate">
        <strong class="d-block mb-2">設定新費率</strong>
        <div class="form-row">
          <div class="form-group col-sm-4">
            <label for="fs-month" class="small">生效月份</label>
            <input id="fs-month" v-model="rate.effectiveMonth" type="month" :min="thisMonth" class="form-control form-control-sm" :class="{ 'is-invalid': rateErrors.effectiveMonth }" />
            <div v-if="rateErrors.effectiveMonth" class="invalid-feedback">{{ rateErrors.effectiveMonth }}</div>
          </div>
          <div class="form-group col-sm-4">
            <label for="fs-price" class="small">每坪單價（元）</label>
            <input id="fs-price" v-model.number="rate.unitPricePerPing" type="number" min="0" max="10000" step="0.01" class="form-control form-control-sm" :class="{ 'is-invalid': rateErrors.unitPricePerPing }" />
            <div v-if="rateErrors.unitPricePerPing" class="invalid-feedback">{{ rateErrors.unitPricePerPing }}</div>
          </div>
          <div class="form-group col-sm-4">
            <label for="fs-due" class="small">繳費日（每月）</label>
            <input id="fs-due" v-model.number="rate.dueDay" type="number" min="1" max="28" class="form-control form-control-sm" :class="{ 'is-invalid': rateErrors.dueDay }" />
            <div v-if="rateErrors.dueDay" class="invalid-feedback">{{ rateErrors.dueDay }}</div>
          </div>
        </div>
        <div class="custom-control custom-checkbox mb-2">
          <input id="fs-auto" v-model="rate.autoGenerate" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label small" for="fs-auto">每月 1 日自動產生帳單並通知住戶</label>
        </div>
        <p class="small text-muted mb-2">同一個月份再設定會覆蓋。已產生的帳單不受影響，要套用新費率請在帳單分頁「整月重算」。</p>
        <div v-if="rateMessage" :class="['alert', 'py-2', rateMessage.ok ? 'alert-success' : 'alert-danger']" role="status">{{ rateMessage.text }}</div>
        <button type="submit" class="btn btn-sm btn-primary">儲存費率</button>
      </form>
    </div>

    <div class="col-lg-6 mb-3">
      <div class="d-flex align-items-center mb-2">
        <h6 class="mb-0">附加收費項目</h6>
        <button v-if="canEdit" type="button" class="btn btn-xs btn-success ml-auto" @click="editItem(null)">+ 新增項目</button>
      </div>
      <div v-if="itemsError" class="alert alert-danger py-2" role="alert">{{ itemsError }}</div>
      <table class="table table-sm mb-0" data-test="fee-items">
        <thead><tr><th scope="col">名稱</th><th scope="col" class="text-right">月費</th><th scope="col" class="text-right">戶數</th><th scope="col">狀態</th><th v-if="canEdit" scope="col"></th></tr></thead>
        <tbody>
          <tr v-if="!items.length"><td :colspan="canEdit ? 5 : 4" class="text-muted text-center">尚無項目，例如車位清潔費</td></tr>
          <tr v-for="i in items" :key="i.id" :class="{ 'text-muted': !i.isActive }" :data-fee-item="i.id">
            <td>{{ i.name }}<div v-if="i.note" class="small text-muted">{{ i.note }}</div></td>
            <td class="text-right">{{ money(i.monthlyAmount) }}</td>
            <td class="text-right">
              <a v-if="i.householdCount" href="#" @click.prevent="$emit('show-item', i.id)">{{ i.householdCount }} 戶</a>
              <span v-else>0</span>
            </td>
            <td><span :class="['badge', i.isActive ? 'badge-success' : 'badge-secondary']">{{ i.isActive ? '使用中' : '停用' }}</span></td>
            <td v-if="canEdit" class="text-right"><button type="button" class="btn btn-xs btn-default" @click="editItem(i)">編輯</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <app-modal :show="itemOpen" :title="editingItem ? '編輯項目' : '新增項目'" @close="itemOpen = false">
      <form id="fee-item-form" novalidate @submit.prevent="saveItem">
        <div class="form-group">
          <label for="fi-name">名稱 <span class="text-danger">*</span></label>
          <input id="fi-name" v-model.trim="itemForm.name" type="text" maxlength="30" class="form-control" :class="{ 'is-invalid': itemErrors.name }" />
          <div v-if="itemErrors.name" class="invalid-feedback">{{ itemErrors.name }}</div>
        </div>
        <div class="form-group">
          <label for="fi-amount">月費（元） <span class="text-danger">*</span></label>
          <input id="fi-amount" v-model.number="itemForm.monthlyAmount" type="number" min="0" max="100000" step="1" class="form-control" :class="{ 'is-invalid': itemErrors.monthlyAmount }" />
          <div v-if="itemErrors.monthlyAmount" class="invalid-feedback">{{ itemErrors.monthlyAmount }}</div>
        </div>
        <div class="form-group">
          <label for="fi-note">備註</label>
          <input id="fi-note" v-model.trim="itemForm.note" type="text" maxlength="200" class="form-control" />
        </div>
        <div v-if="editingItem" class="custom-control custom-switch">
          <input id="fi-active" v-model="itemForm.isActive" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label" for="fi-active">使用中</label>
        </div>
        <small v-if="editingItem && !itemForm.isActive" class="form-text text-muted">停用後不再列入新帳單，已設定的戶保留設定。</small>
        <div v-if="itemSaveError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ itemSaveError }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="itemOpen = false">取消</button>
        <button type="submit" form="fee-item-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { money, addMonths, settingErrors } from "../../utils/fees";

export default {
  name: "FeeSettingsTab",
  components: { AppModal },
  props: {
    settings: { type: Object, default: null },
    items: { type: Array, default: () => [] },
    settingsError: { type: String, default: "" },
    itemsError: { type: String, default: "" },
  },
  emits: ["changed", "show-item"],
  data() {
    const thisMonth = todayTaipeiDate().slice(0, 7);
    return {
      thisMonth,
      rate: { effectiveMonth: addMonths(thisMonth, 1), unitPricePerPing: "", dueDay: 15, autoGenerate: false },
      rateErrors: {},
      rateMessage: null,
      itemOpen: false,
      editingItem: null,
      itemForm: {},
      itemErrors: {},
      itemSaveError: "",
    };
  },
  computed: {
    canEdit() {
      return this.$can("fee:edit");
    },
    history() {
      return (this.settings && this.settings.history) || [];
    },
  },
  watch: {
    // Start the form from the latest rate.
    settings: {
      immediate: true,
      handler(s) {
        const base = s && (s.upcoming || s.current);
        if (base && this.rate.unitPricePerPing === "") {
          this.rate = { ...this.rate, unitPricePerPing: base.unitPricePerPing, dueDay: base.dueDay, autoGenerate: base.autoGenerate };
        }
      },
    },
  },
  methods: {
    money,
    async saveRate() {
      this.rateErrors = settingErrors(this.rate, this.thisMonth);
      if (Object.keys(this.rateErrors).length) return;
      this.rateMessage = null;
      try {
        await api.saveFeeSettings({ ...this.rate });
        this.rateMessage = { ok: true, text: `已設定 ${this.rate.effectiveMonth} 起的費率` };
        this.$emit("changed");
      } catch (error) {
        this.rateErrors = api.getFieldErrors(error);
        this.rateMessage = { ok: false, text: api.getErrorMessage(error) };
      }
    },
    async cancelUpcoming() {
      const month = this.settings.upcoming.effectiveMonth;
      if (!confirm(`取消 ${month} 起的預定費率？`)) return;
      try {
        await api.deleteFeeSettings(month);
        this.$emit("changed");
      } catch (error) {
        this.rateMessage = { ok: false, text: api.getErrorMessage(error) };
      }
    },
    editItem(item) {
      this.editingItem = item;
      this.itemForm = item ? { name: item.name, monthlyAmount: item.monthlyAmount, note: item.note || "", isActive: item.isActive } : { name: "", monthlyAmount: "", note: "", isActive: true };
      this.itemErrors = {};
      this.itemSaveError = "";
      this.itemOpen = true;
    },
    async saveItem() {
      const f = this.itemForm;
      const errors = {};
      if (!f.name || f.name.length > 30) errors.name = "請輸入 1～30 字的名稱";
      const amount = Number(f.monthlyAmount);
      if (f.monthlyAmount === "" || !Number.isInteger(amount) || amount < 0 || amount > 100000) errors.monthlyAmount = "月費需為 0～100,000 的整數";
      this.itemErrors = errors;
      if (Object.keys(errors).length) return;
      this.itemSaveError = "";
      try {
        if (this.editingItem) {
          const data = {};
          if (f.name !== this.editingItem.name) data.name = f.name;
          if (amount !== this.editingItem.monthlyAmount) data.monthlyAmount = amount;
          if ((f.note || null) !== (this.editingItem.note || null)) data.note = f.note || null;
          if (f.isActive !== this.editingItem.isActive) data.isActive = f.isActive;
          if (Object.keys(data).length) await api.updateFeeItem(this.editingItem.id, data);
        } else {
          await api.createFeeItem({ name: f.name, monthlyAmount: amount, note: f.note || null });
        }
        this.itemOpen = false;
        this.$emit("changed");
      } catch (error) {
        this.itemErrors = api.getFieldErrors(error);
        this.itemSaveError = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
