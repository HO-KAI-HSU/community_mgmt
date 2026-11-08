<template>
  <app-modal :show="show" :title="household ? '編輯戶別' : '新增戶別'" @close="$emit('close')">
    <form id="household-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-sm-4">
          <label for="hf-building">棟別 <span class="text-danger">*</span></label>
          <input id="hf-building" v-model.trim="form.building" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.building }" />
          <div v-if="errors.building" class="invalid-feedback">{{ errors.building }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="hf-floor">樓層</label>
          <input id="hf-floor" v-model.trim="form.floor" type="text" maxlength="20" class="form-control" placeholder="例如 12、B1" />
        </div>
        <div class="form-group col-sm-4">
          <label for="hf-unit">戶號 <span class="text-danger">*</span></label>
          <input id="hf-unit" v-model.trim="form.unit" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.unit }" placeholder="例如 12F-1" />
          <div v-if="errors.unit" class="invalid-feedback">{{ errors.unit }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="hf-uid">戶別編號</label>
          <input id="hf-uid" v-model.trim="form.householdUid" type="text" maxlength="100" class="form-control" :disabled="!!household"
            :class="{ 'is-invalid': errors.householdUid }" :placeholder="household ? '' : `不填為 ${autoUid}`" />
          <div v-if="errors.householdUid" class="invalid-feedback">{{ errors.householdUid }}</div>
          <small v-else class="form-text text-muted">{{ household ? '建立後不能修改（包裹、預約、帳號都使用它）' : '英數字、- 與 _；建立後不能修改' }}</small>
        </div>
        <div class="form-group col-sm-6">
          <label for="hf-label">顯示名稱</label>
          <input id="hf-label" v-model.trim="form.displayLabel" type="text" maxlength="100" class="form-control" :placeholder="`不填為 ${autoLabel}`" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-4">
          <label for="hf-type">類型</label>
          <select id="hf-type" v-model="form.householdType" class="form-control">
            <option v-for="(label, value) in typeLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group col-sm-4">
          <label for="hf-area">專有面積（㎡）</label>
          <input id="hf-area" v-model.number="form.exclusiveArea" type="number" min="0" step="0.01" class="form-control" :class="{ 'is-invalid': errors.exclusiveArea }" />
          <div v-if="errors.exclusiveArea" class="invalid-feedback">{{ errors.exclusiveArea }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="hf-ratio">持分比例（%）</label>
          <input id="hf-ratio" v-model.number="form.ownershipRatio" type="number" min="0" max="100" step="0.0001" class="form-control"
            :class="{ 'is-invalid': errors.ownershipRatio }" placeholder="留空依面積自動計算" />
          <div v-if="errors.ownershipRatio" class="invalid-feedback">{{ errors.ownershipRatio }}</div>
        </div>
      </div>
      <div class="form-group">
        <label for="hf-note">備註</label>
        <textarea id="hf-note" v-model="form.note" rows="2" maxlength="500" class="form-control"></textarea>
      </div>
      <div v-if="household" class="custom-control custom-switch">
        <input id="hf-active" v-model="form.isActive" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="hf-active">啟用（停用的戶不出現在戶別選項，也不計入自動持分）</label>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="household-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { TYPE_LABELS } from "../../utils/households";

function emptyForm() {
  return { building: "", floor: "", unit: "", householdUid: "", displayLabel: "", householdType: "owner_occupied", exclusiveArea: "", ownershipRatio: "", note: "", isActive: true };
}

export default {
  name: "HouseholdFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    household: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { typeLabels: TYPE_LABELS, form: emptyForm(), errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    autoUid() {
      return this.form.building && this.form.unit ? `${this.form.building}-${this.form.unit}` : "{棟別}-{戶號}";
    },
    autoLabel() {
      return this.form.building && this.form.unit ? `${this.form.building} 棟 ${this.form.unit}` : "{棟別} 棟 {戶號}";
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.errors = {};
      this.errorMessage = "";
      const h = this.household;
      this.form = h
        ? {
            building: h.building || "", floor: h.floor || "", unit: h.unit || "", householdUid: h.householdUid, displayLabel: h.displayLabel || "",
            householdType: h.householdType || "owner_occupied", exclusiveArea: h.exclusiveArea ?? "",
            ownershipRatio: h.ratioIsManual ? h.ownershipRatio : "", note: h.note || "", isActive: h.isActive !== false,
          }
        : emptyForm();
    },
  },
  methods: {
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.building) errors.building = "請輸入棟別";
      if (!f.unit) errors.unit = "請輸入戶號";
      if (!this.household && f.householdUid && !/^[A-Za-z0-9_-]{1,100}$/.test(f.householdUid)) errors.householdUid = "只能用英數字、- 與 _";
      if (f.exclusiveArea !== "" && (typeof f.exclusiveArea !== "number" || f.exclusiveArea < 0 || f.exclusiveArea > 99999.99)) errors.exclusiveArea = "需為 0～99,999.99";
      if (f.ownershipRatio !== "" && (typeof f.ownershipRatio !== "number" || f.ownershipRatio < 0 || f.ownershipRatio > 100)) errors.ownershipRatio = "需為 0～100";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    payload() {
      const f = this.form;
      const h = this.household;
      const data = { building: f.building, floor: f.floor || null, unit: f.unit, householdType: f.householdType, note: f.note || null };
      if (!h) {
        if (f.householdUid) data.householdUid = f.householdUid;
        if (f.displayLabel) data.displayLabel = f.displayLabel;
        if (f.exclusiveArea !== "") data.exclusiveArea = f.exclusiveArea;
        if (f.ownershipRatio !== "") data.ownershipRatio = f.ownershipRatio;
        return data;
      }
      // Editing: send the label only when the user changed it, so the API can keep an
      // auto-generated label in step with building/unit. Blanks clear area / manual ratio.
      if (f.displayLabel && f.displayLabel !== h.displayLabel) data.displayLabel = f.displayLabel;
      if (f.exclusiveArea !== "") data.exclusiveArea = f.exclusiveArea;
      else if (h.exclusiveArea !== null && h.exclusiveArea !== undefined) data.clearExclusiveArea = true;
      if (f.ownershipRatio !== "") data.ownershipRatio = f.ownershipRatio;
      else if (h.ratioIsManual) data.clearOwnershipRatio = true;
      data.isActive = f.isActive;
      return data;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) return;
      this.saving = true;
      try {
        const res = this.household ? await api.updateHousehold(this.household.householdUid, this.payload()) : await api.createHousehold(this.payload());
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
