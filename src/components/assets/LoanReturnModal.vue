<template>
  <app-modal :show="show" title="歸還" @close="$emit('close')">
    <form id="loan-return-form" novalidate @submit.prevent="submit">
      <p v-if="loan" class="mb-3">
        <strong>{{ loan.asset.assetNo }} {{ loan.asset.name }}</strong> × {{ loan.quantity }}
        <span class="text-muted">・{{ loan.borrowerName }}<template v-if="loan.household">（{{ loan.household.label }}）</template></span>
      </p>
      <fieldset class="form-group">
        <legend class="col-form-label pt-0">歸還狀況 <span class="text-danger">*</span></legend>
        <div v-for="(label, value) in conditionLabels" :key="value" class="custom-control custom-radio custom-control-inline">
          <input :id="`lr-${value}`" v-model="form.returnCondition" type="radio" :value="value" class="custom-control-input" />
          <label class="custom-control-label" :for="`lr-${value}`">{{ label }}</label>
        </div>
      </fieldset>
      <div class="form-group mb-0">
        <label for="lr-note">說明<span v-if="form.returnCondition !== 'good'" class="text-danger"> *</span></label>
        <textarea id="lr-note" v-model.trim="form.returnNote" rows="2" maxlength="500" class="form-control" :class="{ 'is-invalid': errors.returnNote }"></textarea>
        <div v-if="errors.returnNote" class="invalid-feedback">{{ errors.returnNote }}</div>
        <small v-else-if="form.returnCondition !== 'good'" class="form-text text-muted">損壞或遺失時資產狀態不會自動變更，請再到資產明細登記故障或報廢申請。</small>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="loan-return-form" class="btn btn-primary" :disabled="saving">確認歸還</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { RETURN_CONDITION_LABELS } from "../../utils/assets";

export default {
  name: "LoanReturnModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    loan: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { conditionLabels: RETURN_CONDITION_LABELS, form: { returnCondition: "good", returnNote: "" }, errors: {}, errorMessage: "", saving: false };
  },
  watch: {
    show(value) {
      if (value) {
        this.form = { returnCondition: "good", returnNote: "" };
        this.errors = {};
        this.errorMessage = "";
      }
    },
  },
  methods: {
    async submit() {
      this.errorMessage = "";
      this.errors = {};
      if (this.form.returnCondition !== "good" && !this.form.returnNote) {
        this.errors = { returnNote: "損壞或遺失時請填寫說明" };
        return;
      }
      this.saving = true;
      try {
        const res = await api.returnAssetLoan(this.loan.id, {
          returnCondition: this.form.returnCondition,
          returnNote: this.form.returnNote || null,
        });
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "歸還失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
