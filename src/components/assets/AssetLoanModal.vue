<template>
  <app-modal :show="show" title="借出資產" @close="$emit('close')">
    <form id="asset-loan-form" novalidate @submit.prevent="submit">
      <p v-if="asset" class="mb-3">
        <strong>{{ asset.assetNo }} {{ asset.name }}</strong>
        <span class="text-muted">・可借 {{ available }} / {{ asset.quantity }}</span>
      </p>
      <div class="form-group">
        <label for="al-household">借用戶別</label>
        <div class="input-group">
          <input id="al-household" v-model.trim="householdKeyword" type="search" class="form-control" placeholder="搜尋戶別，非住戶可不填" @keydown.enter.prevent="searchHouseholds" />
          <div class="input-group-append">
            <button type="button" class="btn btn-outline-primary" @click="searchHouseholds">搜尋</button>
          </div>
        </div>
        <select v-if="households.length" v-model="form.householdUid" class="form-control mt-2" aria-label="戶別">
          <option value="">不指定戶別</option>
          <option v-for="h in households" :key="h.householdUid" :value="h.householdUid">{{ h.label }}</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="al-name">借用人 <span class="text-danger">*</span></label>
          <input id="al-name" v-model.trim="form.borrowerName" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.borrowerName }" />
          <div v-if="errors.borrowerName" class="invalid-feedback">{{ errors.borrowerName }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="al-phone">電話</label>
          <input id="al-phone" v-model.trim="form.borrowerPhone" type="tel" maxlength="20" class="form-control" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-4">
          <label for="al-qty">數量 <span class="text-danger">*</span></label>
          <input id="al-qty" v-model.number="form.quantity" type="number" min="1" :max="available" class="form-control" :class="{ 'is-invalid': errors.quantity }" />
          <div v-if="errors.quantity" class="invalid-feedback">{{ errors.quantity }}</div>
        </div>
        <div class="form-group col-sm-8">
          <label for="al-due">歸還期限 <span class="text-danger">*</span></label>
          <input id="al-due" v-model="form.dueAt" type="datetime-local" class="form-control" :class="{ 'is-invalid': errors.dueAt }" />
          <div v-if="errors.dueAt" class="invalid-feedback">{{ errors.dueAt }}</div>
        </div>
      </div>
      <div class="form-group mb-0">
        <label for="al-note">備註</label>
        <input id="al-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" placeholder="例如 中庭聚會" />
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="asset-loan-form" class="btn btn-primary" :disabled="saving">借出</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { taipeiInputToUtcIso, toTaipeiInputValue } from "../../utils/datetime";

export default {
  name: "AssetLoanModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    asset: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { form: this.emptyForm(), householdKeyword: "", households: [], errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    available() {
      return this.asset ? Math.max(0, (this.asset.quantity || 0) - (this.asset.loanedQuantity || 0)) : 0;
    },
  },
  watch: {
    show(value) {
      if (value) {
        this.form = this.emptyForm();
        this.householdKeyword = "";
        this.households = [];
        this.errors = {};
        this.errorMessage = "";
      }
    },
  },
  methods: {
    emptyForm() {
      // Default due time: tomorrow 18:00 Taiwan time.
      const tomorrow = toTaipeiInputValue(new Date(Date.now() + 24 * 3600 * 1000)).slice(0, 10);
      return { householdUid: "", borrowerName: "", borrowerPhone: "", quantity: 1, dueAt: `${tomorrow}T18:00`, note: "" };
    },
    async searchHouseholds() {
      try {
        const res = await api.getHouseholdOptions({ keyword: this.householdKeyword });
        this.households = Array.isArray(res.data) ? res.data : [];
        if (!this.households.some((h) => h.householdUid === this.form.householdUid)) {
          this.form.householdUid = "";
        }
      } catch (error) {
        this.errorMessage = "搜尋戶別失敗：" + api.getErrorMessage(error);
      }
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.borrowerName) errors.borrowerName = "請輸入借用人";
      if (!Number.isInteger(f.quantity) || f.quantity < 1) errors.quantity = "數量至少 1";
      else if (f.quantity > this.available) errors.quantity = `可借數量只剩 ${this.available}`;
      const due = taipeiInputToUtcIso(f.dueAt);
      if (!due) errors.dueAt = "請選擇歸還期限";
      else if (Date.parse(due) <= Date.now()) errors.dueAt = "歸還期限需晚於現在";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      this.saving = true;
      try {
        const f = this.form;
        const res = await api.createAssetLoan({
          assetUid: this.asset.assetUid,
          householdUid: f.householdUid || null,
          borrowerName: f.borrowerName,
          borrowerPhone: f.borrowerPhone || null,
          quantity: f.quantity,
          dueAt: taipeiInputToUtcIso(f.dueAt),
          note: f.note || null,
        });
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "借出失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
