<template>
  <app-modal :show="show" :title="plan ? '編輯維養計畫' : '新增維養計畫'" @close="$emit('close')">
    <form id="plan-form" novalidate @submit.prevent="submit">
      <div class="form-group">
        <label for="pf-name">計畫名稱 <span class="text-danger">*</span></label>
        <input id="pf-name" v-model.trim="form.name" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.name }" placeholder="例如 2026 電梯保養" />
        <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
      </div>
      <div class="form-group">
        <label for="pf-vendor">廠商</label>
        <select id="pf-vendor" v-model="form.vendorUid" class="form-control">
          <option value="">未指定</option>
          <option v-for="v in vendorOptions" :key="v.vendorUid" :value="v.vendorUid">{{ v.name }}</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="pf-start">開始日 <span class="text-danger">*</span></label>
          <input id="pf-start" v-model="form.startDate" type="date" class="form-control" :class="{ 'is-invalid': errors.startDate }" />
          <div v-if="errors.startDate" class="invalid-feedback">{{ errors.startDate }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="pf-end">結束日 <span class="text-danger">*</span></label>
          <input id="pf-end" v-model="form.endDate" type="date" :min="form.startDate" class="form-control" :class="{ 'is-invalid': errors.endDate }" />
          <div v-if="errors.endDate" class="invalid-feedback">{{ errors.endDate }}</div>
        </div>
      </div>
      <p v-if="plan && datesChanged" class="small text-warning">改期間會重新計算應檢次數並重新排程；已完成的排程保留。</p>
      <div class="form-group">
        <label for="pf-cost">預算（元）</label>
        <input id="pf-cost" v-model.number="form.estimatedCost" type="number" min="0" class="form-control" :class="{ 'is-invalid': errors.estimatedCost }" />
        <div v-if="errors.estimatedCost" class="invalid-feedback">{{ errors.estimatedCost }}</div>
      </div>
      <div class="form-group mb-0">
        <label for="pf-note">備註</label>
        <textarea id="pf-note" v-model="form.note" rows="2" maxlength="500" class="form-control"></textarea>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="plan-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import lookups from "../../stores/assetLookups";
import { daysBetweenInclusive } from "../../utils/datetime";

function emptyForm() {
  const year = new Date().getFullYear();
  return { name: "", vendorUid: "", startDate: `${year}-01-01`, endDate: `${year}-12-31`, estimatedCost: "", note: "" };
}

export default {
  name: "PlanFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    plan: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { form: emptyForm(), errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    vendorOptions() {
      const list = [...lookups.state.vendors];
      const current = this.plan && this.plan.vendor;
      if (current && !list.some((v) => v.vendorUid === current.vendorUid)) list.push(current);
      return list;
    },
    datesChanged() {
      return !!this.plan && (this.form.startDate !== this.plan.startDate || this.form.endDate !== this.plan.endDate);
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      lookups.reload(); // vendors may have been added elsewhere
      this.errors = {};
      this.errorMessage = "";
      const p = this.plan;
      this.form = p
        ? { name: p.name, vendorUid: p.vendor ? p.vendor.vendorUid : "", startDate: p.startDate, endDate: p.endDate, estimatedCost: p.estimatedCost ?? "", note: p.note || "" }
        : emptyForm();
    },
  },
  methods: {
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.name) errors.name = "請輸入計畫名稱";
      if (!f.startDate) errors.startDate = "請選擇開始日";
      if (!f.endDate) errors.endDate = "請選擇結束日";
      else if (f.startDate && f.endDate < f.startDate) errors.endDate = "結束日不可早於開始日";
      else if (f.startDate && daysBetweenInclusive(f.startDate, f.endDate) > 366 * 5) errors.endDate = "期間最多 5 年";
      if (f.estimatedCost !== "" && (!Number.isInteger(f.estimatedCost) || f.estimatedCost < 0)) errors.estimatedCost = "需為 0 以上的整數";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) return;
      const f = this.form;
      const data = {
        name: f.name,
        vendorUid: f.vendorUid || null,
        startDate: f.startDate,
        endDate: f.endDate,
        estimatedCost: f.estimatedCost === "" ? null : f.estimatedCost,
        note: f.note || null,
      };
      this.saving = true;
      try {
        const res = this.plan ? await api.updateMaintenancePlan(this.plan.planUid, data) : await api.createMaintenancePlan(data);
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
