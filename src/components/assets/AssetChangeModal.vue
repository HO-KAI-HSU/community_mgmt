<template>
  <app-modal :show="show" :title="`登記異動：${rule.label || ''}`" @close="$emit('close')">
    <form id="asset-change-form" novalidate @submit.prevent="submit">
      <p v-if="asset" class="mb-3">
        <strong>{{ asset.assetNo }} {{ asset.name }}</strong>
        <span class="text-muted">・目前{{ statusLabels[asset.status] || asset.status }}<template v-if="asset.area">・{{ asset.area.name }}</template></span>
      </p>
      <div v-if="rule.toArea" class="form-group">
        <label for="ac-area">調撥到 <span class="text-danger">*</span></label>
        <select id="ac-area" v-model="form.toAreaId" class="form-control" :class="{ 'is-invalid': errors.toAreaId }">
          <option value="">請選擇區域</option>
          <option v-for="a in areas" :key="a.id" :value="String(a.id)" :disabled="asset && asset.area && asset.area.id === a.id">{{ a.name }}</option>
        </select>
        <div v-if="errors.toAreaId" class="invalid-feedback">{{ errors.toAreaId }}</div>
      </div>
      <div v-if="rule.toStatus" class="form-group">
        <label for="ac-status">之後的狀態</label>
        <select id="ac-status" v-model="form.toStatus" class="form-control">
          <option v-for="option in toStatusOptions" :key="option" :value="option">{{ statusLabels[option] }}</option>
        </select>
      </div>
      <div v-if="rule.cost" class="form-group">
        <label for="ac-cost">費用（元）</label>
        <input id="ac-cost" v-model="form.cost" type="number" min="0" class="form-control" :class="{ 'is-invalid': errors.cost }" placeholder="選填，預估或實際費用" />
        <div v-if="errors.cost" class="invalid-feedback">{{ errors.cost }}</div>
      </div>
      <div class="form-group mb-0">
        <label for="ac-reason">原因<span v-if="rule.reason === 'required'" class="text-danger"> *</span></label>
        <textarea id="ac-reason" v-model.trim="form.reason" rows="3" maxlength="500" class="form-control" :class="{ 'is-invalid': errors.reason }"></textarea>
        <div v-if="errors.reason" class="invalid-feedback">{{ errors.reason }}</div>
      </div>
      <p v-if="type === 'dispose_approve'" class="text-danger small mt-2 mb-0">核准後資產變成「已報廢」，之後不能再修改或異動。</p>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="asset-change-form" :class="['btn', type === 'dispose_approve' ? 'btn-danger' : 'btn-primary']" :disabled="saving">確認{{ rule.label }}</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import lookups from "../../stores/assetLookups";
import { CHANGE_TYPES, STATUS_LABELS, buildChangePayload, validateChange } from "../../utils/assets";

export default {
  name: "AssetChangeModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    asset: { type: Object, default: null },
    type: { type: String, default: "" },
  },
  emits: ["close", "saved"],
  data() {
    return { statusLabels: STATUS_LABELS, form: { cost: "", reason: "", toStatus: "in_use", toAreaId: "" }, errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    rule() {
      return CHANGE_TYPES[this.type] || {};
    },
    areas() {
      return lookups.state.areas.filter((a) => a.isActive);
    },
    // The API rejects changing to the status the asset already has.
    toStatusOptions() {
      const current = this.asset ? this.asset.status : "";
      return ["in_use", "in_stock"].filter((status) => status !== current);
    },
  },
  watch: {
    show(value) {
      if (value) {
        this.form = { cost: "", reason: "", toStatus: this.toStatusOptions[0] || "in_use", toAreaId: "" };
        this.errors = {};
        this.errorMessage = "";
      }
    },
  },
  methods: {
    async submit() {
      this.errorMessage = "";
      this.errors = validateChange(this.type, this.form, this.asset && this.asset.area ? this.asset.area.id : null);
      if (Object.keys(this.errors).length) {
        return;
      }
      this.saving = true;
      try {
        const res = await api.addAssetChange(this.asset.assetUid, buildChangePayload(this.type, this.form));
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = `${this.rule.label}失敗：` + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
