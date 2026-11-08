<template>
  <app-modal :show="show" :title="meeting ? '編輯會議' : '新增會議'" size="lg" @close="$emit('close')">
    <form id="meeting-form" novalidate @submit.prevent="submit">
      <div v-if="lockNote" class="alert alert-info py-2 small" role="note">{{ lockNote }}</div>
      <div class="form-group">
        <label for="mf-title">會議名稱 <span class="text-danger">*</span></label>
        <input id="mf-title" v-model.trim="form.title" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.title }" :disabled="!canBasic" />
        <div v-if="errors.title" class="invalid-feedback">{{ errors.title }}</div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-4">
          <label for="mf-type">類別 <span class="text-danger">*</span></label>
          <select id="mf-type" v-model="form.type" class="form-control" :disabled="!canBasic">
            <option v-for="(label, value) in typeLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group col-sm-4">
          <label for="mf-date">日期 <span class="text-danger">*</span></label>
          <input id="mf-date" v-model="form.meetingDate" type="date" class="form-control" :class="{ 'is-invalid': errors.meetingDate }" :disabled="!canBasic" />
          <div v-if="errors.meetingDate" class="invalid-feedback">{{ errors.meetingDate }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="mf-time">開始時間 <span class="text-danger">*</span></label>
          <input id="mf-time" v-model="form.startTime" type="time" class="form-control" :class="{ 'is-invalid': errors.startTime }" :disabled="!canBasic" />
          <div v-if="errors.startTime" class="invalid-feedback">{{ errors.startTime }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-sm-8">
          <label for="mf-location">地點</label>
          <input id="mf-location" v-model.trim="form.location" type="text" maxlength="100" class="form-control" :disabled="!canBasic" />
        </div>
        <div class="form-group col-sm-4">
          <label for="mf-limit">同一代理人上限（%）</label>
          <input id="mf-limit" v-model.number="form.proxyLimitPercent" type="number" min="5" max="100" step="1" class="form-control"
            :class="{ 'is-invalid': errors.proxyLimitRatio }" :disabled="!canBasic" />
          <div v-if="errors.proxyLimitRatio" class="invalid-feedback">{{ errors.proxyLimitRatio }}</div>
          <small v-else class="form-text text-muted">規約預設 20%（五分之一）</small>
        </div>
      </div>
      <div class="custom-control custom-checkbox mb-3">
        <input id="mf-reconvened" v-model="form.isReconvened" type="checkbox" class="custom-control-input" :disabled="!canBasic" />
        <label class="custom-control-label" for="mf-reconvened">重新召集的會議（出席門檻較低：3 戶以上，且人數與持分達 1/5）</label>
      </div>
      <div v-if="canFiles" class="form-row">
        <div class="col-sm-6">
          <file-field v-model="form.agendaFile" input-id="mf-agenda" label="議程" :upload="upload" />
        </div>
        <div class="col-sm-6">
          <file-field v-model="form.proxyForm" input-id="mf-proxy" label="委託書範本" :upload="upload" />
        </div>
      </div>
      <div class="form-group">
        <label for="mf-note">備註</label>
        <textarea id="mf-note" v-model="form.note" rows="2" maxlength="1000" class="form-control"></textarea>
      </div>
      <div v-if="showNotify" class="custom-control custom-checkbox">
        <input id="mf-notify" v-model="form.notify" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="mf-notify">日期、時間或地點已變更，重新通知區權人</label>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="meeting-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import FileField, { fileFields } from "../FileField.vue";
import api from "../../plugins/api";
import { TYPE_LABELS } from "../../utils/meetings";

const BASIC = ["title", "type", "meetingDate", "startTime", "location", "isReconvened", "proxyLimitRatio"];

function emptyForm() {
  return {
    title: "", type: "regular", meetingDate: "", startTime: "14:00", location: "", isReconvened: false, proxyLimitPercent: 20,
    agendaFile: null, proxyForm: null, note: "", notify: false,
  };
}

export default {
  name: "MeetingFormModal",
  components: { AppModal, FileField },
  props: {
    show: { type: Boolean, default: false },
    meeting: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { typeLabels: TYPE_LABELS, form: emptyForm(), errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    status() {
      return this.meeting ? this.meeting.status : "draft";
    },
    // Spec 12 §1: draft/published change everything; in progress only note and files; closed only note.
    canBasic() {
      return this.status === "draft" || this.status === "published";
    },
    canFiles() {
      return this.status !== "closed";
    },
    lockNote() {
      if (this.status === "in_progress") return "會議進行中，只能修改備註與附件。";
      if (this.status === "closed") return "會議已結束，只能修改備註。";
      return "";
    },
    whereChanged() {
      const m = this.meeting;
      if (!m) return false;
      return this.form.meetingDate !== m.meetingDate || this.form.startTime !== m.startTime || (this.form.location || "") !== (m.location || "");
    },
    showNotify() {
      return this.status === "published" && this.whereChanged;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.errors = {};
      this.errorMessage = "";
      const m = this.meeting;
      this.form = m
        ? {
            title: m.title || "", type: m.type || "regular", meetingDate: m.meetingDate || "", startTime: m.startTime || "", location: m.location || "",
            isReconvened: !!m.isReconvened, proxyLimitPercent: Math.round((Number(m.proxyLimitRatio) || 0.2) * 10000) / 100,
            agendaFile: m.agendaFile || null, proxyForm: m.proxyForm || null, note: m.note || "", notify: false,
          }
        : emptyForm();
    },
  },
  methods: {
    upload(file) {
      return api.uploadMeetingFile(file);
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.title) errors.title = "請輸入會議名稱";
      if (!f.meetingDate) errors.meetingDate = "請選擇日期";
      if (!/^\d{2}:\d{2}$/.test(f.startTime || "")) errors.startTime = "請輸入開始時間";
      if (typeof f.proxyLimitPercent !== "number" || f.proxyLimitPercent < 5 || f.proxyLimitPercent > 100) errors.proxyLimitRatio = "需為 5～100";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    payload() {
      const f = this.form;
      const m = this.meeting;
      const all = {
        title: f.title, type: f.type, meetingDate: f.meetingDate, startTime: f.startTime, location: f.location || null,
        isReconvened: f.isReconvened, proxyLimitRatio: Math.round(f.proxyLimitPercent * 100) / 10000, note: f.note || null,
      };
      const files = {};
      const agenda = fileFields(m && m.agendaFile, f.agendaFile);
      if ("fileKey" in agenda) files.agendaFileKey = agenda.fileKey;
      if (agenda.fileName) files.agendaFileName = agenda.fileName;
      const proxy = fileFields(m && m.proxyForm, f.proxyForm);
      if ("fileKey" in proxy) files.proxyFormFileKey = proxy.fileKey;
      if (proxy.fileName) files.proxyFormFileName = proxy.fileName;
      if (!m) return { ...all, ...files };

      // Editing: send only what changed, so a locked field is never sent.
      const data = {};
      if (this.canBasic) {
        BASIC.forEach((key) => {
          const before = key === "location" ? m.location || null : m[key];
          if (all[key] !== before) data[key] = all[key];
        });
        if (this.showNotify && f.notify) data.notify = true;
      }
      if ((m.note || null) !== all.note) data.note = all.note === null ? "" : all.note;
      if (this.canFiles) Object.assign(data, files);
      return data;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) return;
      const data = this.payload();
      if (this.meeting && !Object.keys(data).length) {
        this.$emit("close");
        return;
      }
      this.saving = true;
      try {
        const res = this.meeting ? await api.updateMeeting(this.meeting.meetingUid, data) : await api.createMeeting(data);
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
