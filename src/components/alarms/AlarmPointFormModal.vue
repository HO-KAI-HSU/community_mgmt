<template>
  <app-modal :show="show" :title="point ? `編輯點位 ${point.pointCode}` : '新增點位'" size="lg" @close="$emit('close')">
    <form id="alarm-point-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="ap-code">點位代碼 <span v-if="!point" class="text-danger">*</span></label>
          <input id="ap-code" v-model.trim="form.pointCode" type="text" maxlength="50" class="form-control" :disabled="!!point"
            :class="{ 'is-invalid': errors.pointCode }" placeholder="例如 WL-B2-01" />
          <div v-if="errors.pointCode" class="invalid-feedback">{{ errors.pointCode }}</div>
          <small v-else class="form-text text-muted">{{ point ? '代碼與來源不能修改。' : '英數字與 - _ . : /，人工建立的點位內不可重複。' }}</small>
        </div>
        <div class="form-group col-sm-6">
          <label for="ap-category">類別</label>
          <input id="ap-category" v-model.trim="form.category" type="text" maxlength="30" list="ap-category-list" class="form-control"
            :class="{ 'is-invalid': errors.category }" placeholder="例如 消防、給排水、電力" />
          <datalist id="ap-category-list">
            <option v-for="c in categories" :key="c" :value="c" />
          </datalist>
          <div v-if="errors.category" class="invalid-feedback">{{ errors.category }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="ap-name">點位名稱</label>
          <input id="ap-name" v-model.trim="form.pointName" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.pointName }" />
          <div v-if="errors.pointName" class="invalid-feedback">{{ errors.pointName }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="ap-device">設備</label>
          <input id="ap-device" v-model.trim="form.deviceName" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.deviceName }" />
          <div v-if="errors.deviceName" class="invalid-feedback">{{ errors.deviceName }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="ap-location">位置</label>
          <input id="ap-location" v-model.trim="form.location" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.location }" placeholder="例如 B1 機房" />
          <div v-if="errors.location" class="invalid-feedback">{{ errors.location }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="ap-area">區域</label>
          <input id="ap-area" v-model.trim="form.area" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.area }" placeholder="例如 B1" />
          <div v-if="errors.area" class="invalid-feedback">{{ errors.area }}</div>
        </div>
      </div>
      <div class="custom-control custom-switch">
        <input id="ap-enabled" v-model="form.alertsEnabled" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="ap-enabled">開啟告警</label>
      </div>
      <small class="form-text text-muted">關閉後，外部系統送來此點位的告警不建立事件、不通知；已存在的未結告警需人工結案。</small>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="alarm-point-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { isValidPointCode } from "../../utils/alarms";

const TEXT_FIELDS = ["pointName", "deviceName", "category", "location", "area"];

export default {
  name: "AlarmPointFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    point: { type: Object, default: null },
    categories: { type: Array, default: () => [] },
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, errors: {}, errorMessage: "", saving: false };
  },
  watch: {
    show(value) {
      if (!value) return;
      const p = this.point || {};
      this.form = { pointCode: p.pointCode || "", alertsEnabled: p.alertsEnabled !== false };
      TEXT_FIELDS.forEach((key) => { this.form[key] = p[key] || ""; });
      this.errors = {};
      this.errorMessage = "";
    },
  },
  methods: {
    payload() {
      const f = this.form;
      if (!this.point) {
        const data = { pointCode: f.pointCode, alertsEnabled: f.alertsEnabled };
        TEXT_FIELDS.forEach((key) => { if (f[key]) data[key] = f[key]; });
        return data;
      }
      // PATCH: only changed fields; "" clears a field.
      const data = {};
      TEXT_FIELDS.forEach((key) => { if (f[key] !== (this.point[key] || "")) data[key] = f[key]; });
      if (f.alertsEnabled !== this.point.alertsEnabled) data.alertsEnabled = f.alertsEnabled;
      return data;
    },
    async submit() {
      this.errors = {};
      if (!this.point && !isValidPointCode(this.form.pointCode)) {
        this.errors = { pointCode: "請輸入 1～50 字的代碼（英數字與 - _ . : /）" };
        return;
      }
      const data = this.payload();
      if (this.point && !Object.keys(data).length) {
        this.$emit("close");
        return;
      }
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = this.point ? await api.updateAlarmPoint(this.point.id, data) : await api.createAlarmPoint(data);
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
