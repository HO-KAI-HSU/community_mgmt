<template>
  <app-modal :show="show" title="人工登錄告警" size="lg" @close="$emit('close')">
    <form id="alarm-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-sm-3">
          <label for="af-level">等級 <span class="text-danger">*</span></label>
          <select id="af-level" v-model.number="form.level" class="form-control" :class="{ 'is-invalid': errors.level }">
            <option v-for="l in [4, 3, 2, 1]" :key="l" :value="l">{{ levelText(l) }}</option>
          </select>
          <div v-if="errors.level" class="invalid-feedback">{{ errors.level }}</div>
        </div>
        <div class="form-group col-sm-9">
          <label for="af-message">訊息 <span class="text-danger">*</span></label>
          <input id="af-message" v-model.trim="form.message" type="text" maxlength="200" class="form-control" placeholder="例如 地下室積水"
            :class="{ 'is-invalid': errors.message }" />
          <div v-if="errors.message" class="invalid-feedback">{{ errors.message }}</div>
        </div>
      </div>

      <div class="form-group">
        <label for="af-point-keyword">點位</label>
        <div class="input-group">
          <input id="af-point-keyword" v-model.trim="pointKeyword" type="text" class="form-control" placeholder="代碼、名稱、設備或位置" @keydown.enter.prevent="searchPoints" />
          <div class="input-group-append">
            <button type="button" class="btn btn-default" @click="searchPoints">搜尋</button>
          </div>
        </div>
        <select id="af-point" v-model="form.pointId" class="form-control mt-2" aria-label="選擇點位">
          <option value="">（不選點位，只填位置）</option>
          <option v-for="p in points" :key="p.id" :value="p.id">{{ p.pointCode }} {{ p.pointName || p.deviceName || '' }}{{ p.location ? `（${p.location}）` : '' }}</option>
        </select>
        <small v-if="pointMessage" class="form-text text-muted">{{ pointMessage }}</small>
      </div>

      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="af-location">位置<span v-if="!form.pointId" class="text-danger"> *</span></label>
          <input id="af-location" v-model.trim="form.location" type="text" maxlength="100" class="form-control" placeholder="沒有點位時必填，例如 B2 車道"
            :class="{ 'is-invalid': errors.location }" />
          <div v-if="errors.location" class="invalid-feedback">{{ errors.location }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="af-occurred">發生時間</label>
          <input id="af-occurred" v-model="form.occurredAt" type="datetime-local" class="form-control" :max="nowInput"
            :class="{ 'is-invalid': errors.occurredAt }" />
          <div v-if="errors.occurredAt" class="invalid-feedback">{{ errors.occurredAt }}</div>
          <small v-else class="form-text text-muted">不可晚於現在。</small>
        </div>
      </div>

      <div class="form-group mb-0">
        <label for="af-note">備註</label>
        <input id="af-note" v-model.trim="form.note" type="text" maxlength="500" class="form-control" placeholder="例如 巡邏發現" />
      </div>
      <p class="small text-muted mt-2 mb-0">等級 3 以上會通知值班保全與管理者。</p>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="alarm-form" class="btn btn-primary" :disabled="saving">登錄</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { taipeiInputToUtcIso, toTaipeiInputValue } from "../../utils/datetime";
import { levelText, manualAlarmErrors } from "../../utils/alarms";

export default {
  name: "AlarmFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, errors: {}, errorMessage: "", saving: false, pointKeyword: "", points: [], pointMessage: "", nowInput: "" };
  },
  watch: {
    show(value) {
      if (!value) return;
      this.nowInput = toTaipeiInputValue(new Date().toISOString());
      this.form = { level: 3, message: "", pointId: "", location: "", occurredAt: this.nowInput, note: "" };
      this.errors = {};
      this.errorMessage = "";
      this.pointKeyword = "";
      this.points = [];
      this.pointMessage = "";
      this.searchPoints();
    },
  },
  methods: {
    levelText,
    async searchPoints() {
      try {
        const res = await api.getAlarmPoints({ keyword: this.pointKeyword || undefined, page: 1, pageSize: 50 });
        this.points = Array.isArray(res.data) ? res.data : [];
        const total = res.meta && res.meta.total;
        this.pointMessage = !this.points.length ? "找不到點位" : total > this.points.length ? `只列出前 ${this.points.length} 筆，請輸入關鍵字縮小範圍` : "";
        if (this.form.pointId && !this.points.some((p) => p.id === this.form.pointId)) this.form.pointId = "";
      } catch (error) {
        this.pointMessage = "讀取點位失敗：" + api.getErrorMessage(error);
      }
    },
    async submit() {
      const f = this.form;
      const occurredAt = f.occurredAt ? taipeiInputToUtcIso(f.occurredAt) : null;
      this.errors = manualAlarmErrors({ ...f, occurredAt });
      if (Object.keys(this.errors).length) return;
      const data = {
        level: f.level,
        message: f.message,
        pointId: f.pointId || null,
        location: f.location || null,
        note: f.note || null,
      };
      if (occurredAt) data.occurredAt = occurredAt;
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = await api.createAlarm(data);
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "登錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
