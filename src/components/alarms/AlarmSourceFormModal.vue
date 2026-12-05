<template>
  <app-modal :show="show" :title="source ? `編輯來源 ${source.name}` : '新增來源'" @close="$emit('close')">
    <form id="alarm-source-form" novalidate @submit.prevent="submit">
      <div class="form-group">
        <label for="as-name">來源名稱 <span class="text-danger">*</span></label>
        <input id="as-name" v-model.trim="form.name" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.name }" placeholder="例如 BA 系統" />
        <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
      </div>
      <div class="form-group">
        <label for="as-ips">IP 白名單</label>
        <textarea id="as-ips" v-model="form.ips" rows="3" class="form-control" :class="{ 'is-invalid': errors.allowedIps }" placeholder="每行一個，例如 192.168.10.20 或 10.0.0.0/24"></textarea>
        <div v-if="errors.allowedIps" class="invalid-feedback">{{ errors.allowedIps }}</div>
        <small v-else class="form-text text-muted">IPv4、IPv6 或 CIDR，最多 20 筆；留空代表不限制來源 IP。</small>
      </div>
      <div v-if="source" class="custom-control custom-switch">
        <input id="as-active" v-model="form.isActive" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="as-active">啟用</label>
      </div>
      <small v-if="source && !form.isActive" class="form-text text-danger">停用後此來源送來的請求一律拒絕；已建立的告警與點位保留。</small>
      <p v-if="!source" class="small text-muted mb-0">儲存後會產生金鑰，只顯示這一次。</p>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="alarm-source-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { parseIpList, ipListError } from "../../utils/alarms";

export default {
  name: "AlarmSourceFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    source: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, errors: {}, errorMessage: "", saving: false };
  },
  watch: {
    show(value) {
      if (!value) return;
      const s = this.source || {};
      this.form = { name: s.name || "", ips: (s.allowedIps || []).join("\n"), isActive: s.isActive !== false };
      this.errors = {};
      this.errorMessage = "";
    },
  },
  methods: {
    async submit() {
      const f = this.form;
      const allowedIps = parseIpList(f.ips);
      const errors = {};
      if (!f.name || f.name.length > 50) errors.name = "請輸入 1～50 字的來源名稱";
      const ipError = ipListError(allowedIps);
      if (ipError) errors.allowedIps = ipError;
      this.errors = errors;
      if (Object.keys(errors).length) return;

      let data = { name: f.name, allowedIps };
      if (this.source) {
        data = {};
        if (f.name !== this.source.name) data.name = f.name;
        if (allowedIps.join(",") !== (this.source.allowedIps || []).join(",")) data.allowedIps = allowedIps;
        if (f.isActive !== this.source.isActive) data.isActive = f.isActive;
        if (!Object.keys(data).length) {
          this.$emit("close");
          return;
        }
      }
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = this.source ? await api.updateAlarmSource(this.source.id, data) : await api.createAlarmSource(data);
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
