<template>
  <app-modal :show="show" title="代登保養紀錄" @close="$emit('close')">
    <form id="record-form" novalidate @submit.prevent="submit">
      <p v-if="item" class="mb-3"><strong>{{ item.title }}</strong><span v-if="dueDate" class="text-muted">・預定 {{ dueDate }}</span></p>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="rf-date">保養日期 <span class="text-danger">*</span></label>
          <input id="rf-date" v-model="form.performedOn" type="date" :max="today" class="form-control" :class="{ 'is-invalid': errors.performedOn }" />
          <div v-if="errors.performedOn" class="invalid-feedback">{{ errors.performedOn }}</div>
        </div>
        <fieldset class="form-group col-sm-6">
          <legend class="col-form-label pt-0">結果</legend>
          <div v-for="(label, value) in resultLabels" :key="value" class="custom-control custom-radio custom-control-inline">
            <input :id="`rf-r-${value}`" v-model="form.result" type="radio" :value="value" class="custom-control-input" />
            <label class="custom-control-label" :for="`rf-r-${value}`">{{ label }}</label>
          </div>
        </fieldset>
      </div>
      <div class="form-group">
        <label for="rf-note">說明<span v-if="form.result === 'abnormal'" class="text-danger"> *</span></label>
        <textarea id="rf-note" v-model.trim="form.note" rows="2" maxlength="500" class="form-control" :class="{ 'is-invalid': errors.note }"></textarea>
        <div v-if="errors.note" class="invalid-feedback">{{ errors.note }}</div>
        <small v-else-if="form.result === 'abnormal'" class="form-text text-muted">發現異常不會自動改資產狀態，請另外到資產明細登記故障或送修。</small>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="rf-next">下次維養日</label>
          <input id="rf-next" v-model="form.nextDueDate" type="date" class="form-control" />
        </div>
        <div class="form-group col-sm-6">
          <label for="rf-cost">費用（元）</label>
          <input id="rf-cost" v-model.number="form.cost" type="number" min="0" class="form-control" />
        </div>
      </div>
      <div class="form-group">
        <label for="rf-reporter">回報人</label>
        <input id="rf-reporter" v-model.trim="form.reporterName" type="text" maxlength="50" class="form-control" placeholder="不填為登入者" />
      </div>
      <div class="form-group mb-0">
        <span class="d-block mb-1">照片（最多 3 張）</span>
        <div class="d-flex flex-wrap align-items-center">
          <img v-for="(p, i) in photos" :key="p.fileKey" :src="resolve(p.url)" :alt="`照片 ${i + 1}`" class="record-photo mr-2 mb-2" />
          <button v-if="photos.length < 3" type="button" class="btn btn-sm btn-outline-primary mb-2" :disabled="uploading" @click="$refs.photos.click()">
            <i :class="uploading ? 'fas fa-spinner fa-spin' : 'fas fa-camera'"></i> 上傳
          </button>
          <input ref="photos" type="file" class="d-none" multiple accept="image/jpeg,image/png,image/webp" @change="onPhotos" />
        </div>
        <div v-if="errors.photoKeys" class="text-danger small">{{ errors.photoKeys }}</div>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="record-form" class="btn btn-primary" :disabled="saving">儲存紀錄</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { RESULT_LABELS } from "../../utils/maintenance";
import { todayTaipeiDate } from "../../utils/datetime";

export default {
  name: "RecordModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    item: { type: Object, default: null }, // { id, title }
    dueDate: { type: String, default: "" },
    planStartDate: { type: String, default: "" },
  },
  emits: ["close", "saved"],
  data() {
    return { resultLabels: RESULT_LABELS, today: todayTaipeiDate(), form: {}, photos: [], errors: {}, errorMessage: "", saving: false, uploading: false };
  },
  watch: {
    show(value) {
      if (!value) return;
      this.today = todayTaipeiDate();
      const performedOn = this.dueDate && this.dueDate <= this.today ? this.dueDate : this.today;
      this.form = { performedOn, result: "done", note: "", nextDueDate: "", cost: "", reporterName: "" };
      this.photos = [];
      this.errors = {};
      this.errorMessage = "";
    },
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    async onPhotos(event) {
      const files = Array.from(event.target.files || []).slice(0, 3 - this.photos.length);
      event.target.value = "";
      if (!files.length) return;
      this.uploading = true;
      try {
        const res = await api.uploadMaintenancePhotos(files);
        const list = Array.isArray(res.data) ? res.data : [res.data];
        this.photos = [...this.photos, ...list.filter(Boolean)].slice(0, 3);
      } catch (error) {
        this.errors = { ...this.errors, photoKeys: "照片上傳失敗：" + api.getErrorMessage(error) };
      } finally {
        this.uploading = false;
      }
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.performedOn) errors.performedOn = "請選擇保養日期";
      else if (f.performedOn > this.today) errors.performedOn = "不可晚於今天";
      else if (this.planStartDate && f.performedOn < this.planStartDate) errors.performedOn = "不可早於計畫開始日";
      if (f.result === "abnormal" && !f.note) errors.note = "發現異常時請填寫說明";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) return;
      const f = this.form;
      this.saving = true;
      try {
        const res = await api.createMaintenanceRecord({
          itemId: this.item.id,
          performedOn: f.performedOn,
          result: f.result,
          note: f.note || null,
          nextDueDate: f.nextDueDate || null,
          cost: f.cost === "" ? null : f.cost,
          reporterName: f.reporterName || null,
          photoKeys: this.photos.map((p) => p.fileKey),
        });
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

<style scoped>
.record-photo {
  width: 72px;
  height: 54px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid #dee2e6;
}
</style>
