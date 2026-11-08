<template>
  <app-modal :show="show" :title="staff ? '編輯工作人員' : '新增工作人員'" size="lg" @close="$emit('close')">
    <form id="staff-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="sf-name">姓名 <span class="text-danger">*</span></label>
          <input id="sf-name" v-model.trim="form.name" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.name }" />
          <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
        </div>
        <div class="form-group col-md-4">
          <label for="sf-job">職務 <span class="text-danger">*</span></label>
          <select id="sf-job" v-model="form.jobTitleId" class="form-control" :class="{ 'is-invalid': errors.jobTitleId }">
            <option value="">請選擇</option>
            <option v-for="j in jobTitleOptions" :key="j.id" :value="String(j.id)">{{ j.name }}</option>
          </select>
          <div v-if="errors.jobTitleId" class="invalid-feedback">{{ errors.jobTitleId }}</div>
        </div>
        <div class="form-group col-md-4">
          <label for="sf-shift">班別</label>
          <select id="sf-shift" v-model="form.shiftId" class="form-control">
            <option value="">未指定（無法打卡）</option>
            <option v-for="s in lookups.shifts" :key="s.id" :value="String(s.id)">{{ s.name }}（{{ s.startTime }}–{{ s.endTime }}）</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="sf-phone">電話</label>
          <input id="sf-phone" v-model.trim="form.phone" type="tel" maxlength="30" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="sf-hired">到職日</label>
          <input id="sf-hired" v-model="form.hiredOn" type="date" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="sf-vendor">外包廠商</label>
          <select id="sf-vendor" v-model="form.vendorUid" class="form-control">
            <option value="">自聘</option>
            <option v-for="v in vendorOptions" :key="v.vendorUid" :value="v.vendorUid">{{ v.name }}</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label for="sf-account">APP 帳號</label>
        <app-account-picker
          v-model="form.account"
          input-id="sf-account"
          :own-staff-uid="staff ? staff.staffUid : ''"
          check-staff-binding
        />
        <small v-if="!form.account" class="form-text text-muted">綁定後才能在 APP 打卡。</small>
      </div>
      <div v-if="!staff" class="custom-control custom-checkbox mb-2">
        <input id="sf-patrol" v-model="form.createPatrolPerson" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="sf-patrol">同時建立巡邏人員</label>
      </div>
      <div class="form-group mb-0">
        <label for="sf-note">備註</label>
        <textarea id="sf-note" v-model="form.note" rows="2" maxlength="500" class="form-control"></textarea>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="staff-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import AppAccountPicker from "./AppAccountPicker.vue";
import api from "../../plugins/api";
import orgLookups from "../../stores/orgLookups";
import assetLookups from "../../stores/assetLookups";

function emptyForm() {
  return { name: "", jobTitleId: "", shiftId: "", phone: "", hiredOn: "", vendorUid: "", account: null, note: "", createPatrolPerson: false };
}

export default {
  name: "StaffFormModal",
  components: { AppModal, AppAccountPicker },
  props: {
    show: { type: Boolean, default: false },
    staff: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { lookups: orgLookups.state, form: emptyForm(), errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    jobTitleOptions() {
      const current = this.staff && this.staff.jobTitle ? this.staff.jobTitle.id : null;
      return this.lookups.jobTitles.filter((j) => j.isActive || j.id === current);
    },
    vendorOptions() {
      const list = [...assetLookups.state.vendors];
      const current = this.staff && this.staff.vendor;
      if (current && !list.some((v) => v.vendorUid === current.vendorUid)) list.push(current);
      return list;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      orgLookups.load();
      assetLookups.load();
      this.errors = {};
      this.errorMessage = "";
      const s = this.staff;
      this.form = s
        ? {
            name: s.name,
            jobTitleId: s.jobTitle ? String(s.jobTitle.id) : "",
            shiftId: s.shift ? String(s.shift.id) : "",
            phone: s.phone || "",
            hiredOn: s.hiredOn || "",
            vendorUid: s.vendor ? s.vendor.vendorUid : "",
            account: s.account || null,
            note: s.note || "",
            createPatrolPerson: false,
          }
        : emptyForm();
    },
  },
  methods: {
    async submit() {
      this.errorMessage = "";
      const f = this.form;
      const errors = {};
      if (!f.name) errors.name = "請輸入姓名";
      if (!f.jobTitleId) errors.jobTitleId = "請選擇職務";
      this.errors = errors;
      if (Object.keys(errors).length) return;
      const data = {
        name: f.name,
        jobTitleId: Number(f.jobTitleId),
        shiftId: f.shiftId ? Number(f.shiftId) : null,
        phone: f.phone || null,
        hiredOn: f.hiredOn || null,
        vendorUid: f.vendorUid || null,
        note: f.note || null,
      };
      // Binding: a different account sends its userUid, unbinding sends "", unchanged is left out.
      const before = this.staff && this.staff.account ? this.staff.account.userUid : null;
      const after = f.account ? f.account.userUid : null;
      if (after !== before) data.userUid = after || "";
      if (!this.staff) {
        data.createPatrolPerson = f.createPatrolPerson;
      }
      this.saving = true;
      try {
        const res = this.staff ? await api.updateStaffMember(this.staff.staffUid, data) : await api.createStaffMember(data);
        orgLookups.reload();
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
