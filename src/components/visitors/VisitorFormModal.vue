<template>
  <app-modal :show="show" :title="title" size="lg" @close="$emit('close')">
    <form id="visitor-form" novalidate @submit.prevent="submit">
      <!-- Desk check-in: pick the household first, then offer today's booking for it. -->
      <div v-if="mode !== 'arrive'" class="form-group">
        <label for="vf-household">拜訪對象</label>
        <div class="input-group">
          <input id="vf-household" v-model.trim="householdKeyword" type="search" class="form-control" placeholder="搜尋戶別，例如 A12F" @keydown.enter.prevent="searchHouseholds" />
          <div class="input-group-append"><button type="button" class="btn btn-default" @click="searchHouseholds">搜尋</button></div>
        </div>
        <select id="vf-household-select" v-model="form.householdUid" class="form-control mt-2" aria-label="選擇戶別" @change="householdChanged">
          <option value="">無特定對象（廠商、送貨等）</option>
          <option v-if="currentHousehold && !households.some((h) => h.householdUid === currentHousehold.householdUid)" :value="currentHousehold.householdUid">{{ currentHousehold.label }}</option>
          <option v-for="h in households" :key="h.householdUid" :value="h.householdUid">{{ h.label }}</option>
        </select>
        <div v-if="bookings.length" class="alert alert-info py-2 mt-2 mb-0" role="status" data-test="booking-hint">
          <div v-for="b in bookings" :key="b.visitorUid" class="d-flex align-items-center">
            <span>此戶今天有預約：{{ b.visitorName }} {{ b.peopleCount }} 人{{ b.expectedTime ? `，${b.expectedTime}` : '' }}</span>
            <button type="button" class="btn btn-xs btn-primary ml-auto" @click="useBooking(b)">帶入</button>
          </div>
        </div>
      </div>
      <div v-else class="alert alert-light border py-2" data-test="arrive-summary">
        <strong>{{ booking.visitorName }}</strong>
        <span class="ml-2">{{ householdText(booking) }}</span>
        <span class="ml-2 text-muted">{{ purposeLabels[booking.purposeType] }}{{ booking.reason ? `（${booking.reason}）` : '' }}</span>
        <span v-if="booking.phone" class="ml-2 text-muted">{{ booking.phone }}</span>
        <span class="ml-2 text-muted">預約 {{ booking.expectedDate }} {{ booking.expectedTime || '' }}</span>
        <button v-if="fromDesk" type="button" class="btn btn-link btn-sm p-0 ml-2" @click="backToDesk">改為新登記</button>
      </div>

      <div v-if="mode !== 'arrive'" class="form-row">
        <div class="form-group col-sm-5">
          <label for="vf-name">訪客姓名 <span class="text-danger">*</span></label>
          <input id="vf-name" v-model.trim="form.visitorName" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.visitorName }" />
          <div v-if="errors.visitorName" class="invalid-feedback">{{ errors.visitorName }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="vf-phone">電話</label>
          <input id="vf-phone" v-model.trim="form.phone" type="tel" maxlength="20" class="form-control" :class="{ 'is-invalid': errors.phone }" />
          <div v-if="errors.phone" class="invalid-feedback">{{ errors.phone }}</div>
        </div>
        <div class="form-group col-sm-3">
          <label for="vf-people">人數</label>
          <input id="vf-people" v-model.number="form.peopleCount" type="number" min="1" max="50" class="form-control" :class="{ 'is-invalid': errors.peopleCount }" />
          <div v-if="errors.peopleCount" class="invalid-feedback">{{ errors.peopleCount }}</div>
        </div>
      </div>
      <div v-if="mode !== 'arrive'" class="form-row">
        <div class="form-group col-sm-4">
          <label for="vf-purpose">事由 <span class="text-danger">*</span></label>
          <select id="vf-purpose" v-model="form.purposeType" class="form-control" :class="{ 'is-invalid': errors.purposeType }">
            <option v-for="(label, value) in purposeLabels" :key="value" :value="value">{{ label }}</option>
          </select>
          <div v-if="errors.purposeType" class="invalid-feedback">{{ errors.purposeType }}</div>
        </div>
        <div class="form-group col-sm-8">
          <label for="vf-reason">事由說明</label>
          <input id="vf-reason" v-model.trim="form.reason" type="text" maxlength="100" class="form-control" placeholder="例如 電梯保養" :class="{ 'is-invalid': errors.reason }" />
          <div v-if="errors.reason" class="invalid-feedback">{{ errors.reason }}</div>
        </div>
      </div>
      <div v-if="mode === 'edit' && visitor && visitor.status === 'booked'" class="form-row">
        <div class="form-group col-sm-4">
          <label for="vf-date">預約日期</label>
          <input id="vf-date" v-model="form.expectedDate" type="date" class="form-control" :class="{ 'is-invalid': errors.expectedDate }" />
          <div v-if="errors.expectedDate" class="invalid-feedback">{{ errors.expectedDate }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="vf-time">預約時間</label>
          <input id="vf-time" v-model="form.expectedTime" type="time" class="form-control" />
        </div>
      </div>

      <div class="form-row">
        <div v-if="mode === 'arrive'" class="form-group col-sm-2">
          <label for="vf-people">人數</label>
          <input id="vf-people" v-model.number="form.peopleCount" type="number" min="1" max="50" class="form-control" :class="{ 'is-invalid': errors.peopleCount }" />
          <div v-if="errors.peopleCount" class="invalid-feedback">{{ errors.peopleCount }}</div>
        </div>
        <div class="form-group col-sm-3">
          <label for="vf-idtype">證件類型</label>
          <select id="vf-idtype" v-model="form.idType" class="form-control" :class="{ 'is-invalid': errors.idType }">
            <option value="">未登記</option>
            <option v-for="(label, value) in idTypeLabels" :key="value" :value="value">{{ label }}</option>
          </select>
          <div v-if="errors.idType" class="invalid-feedback">{{ errors.idType }}</div>
        </div>
        <div class="form-group col-sm-3">
          <label for="vf-last4">證件後 4 碼</label>
          <input id="vf-last4" v-model.trim="form.idLast4" type="text" maxlength="4" class="form-control" autocomplete="off" :class="{ 'is-invalid': errors.idLast4 }" />
          <div v-if="errors.idLast4" class="invalid-feedback">{{ errors.idLast4 }}</div>
          <small v-else class="form-text text-muted">只記後 4 碼。</small>
        </div>
        <div class="form-group" :class="mode === 'arrive' ? 'col-sm-4' : 'col-sm-6'">
          <label for="vf-card">換證門禁卡號</label>
          <input id="vf-card" v-model.trim="form.accessCardNo" type="text" maxlength="20" class="form-control" placeholder="例如 V-08" :class="{ 'is-invalid': errors.accessCardNo }" />
          <div v-if="errors.accessCardNo" class="invalid-feedback">{{ errors.accessCardNo }}</div>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="vf-photo">照片</label>
          <div v-if="photo" class="d-flex align-items-center mb-1">
            <a :href="photoUrl" target="_blank" rel="noopener"><img :src="photoUrl" alt="訪客照片" class="visitor-photo mr-2" /></a>
            <button type="button" class="btn btn-xs btn-outline-danger" @click="removePhoto">移除</button>
          </div>
          <input v-else id="vf-photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" class="form-control-file" :disabled="uploading" @change="choosePhoto" />
          <small v-if="uploading" class="form-text text-muted">上傳中…</small>
        </div>
        <div class="form-group col-sm-6">
          <label for="vf-note">備註</label>
          <input id="vf-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" :class="{ 'is-invalid': errors.note }" />
          <div v-if="errors.note" class="invalid-feedback">{{ errors.note }}</div>
        </div>
      </div>

      <div v-if="mode !== 'edit'" class="custom-control custom-checkbox">
        <input id="vf-notify" v-model="form.notifyResident" type="checkbox" class="custom-control-input" :disabled="!hasHousehold" />
        <label class="custom-control-label" for="vf-notify">通知住戶{{ hasHousehold ? '' : '（無特定對象時不通知）' }}</label>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="visitor-form" class="btn btn-primary" :disabled="saving || uploading">{{ submitLabel }}</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { PURPOSE_LABELS, ID_TYPE_LABELS, householdText, visitorFormErrors } from "../../utils/visitors";

const EDIT_FIELDS = ["visitorName", "phone", "peopleCount", "purposeType", "reason", "expectedDate", "expectedTime", "idType", "idLast4", "accessCardNo", "note"];

function formFrom(v) {
  return {
    householdUid: (v.household && v.household.householdUid) || "",
    visitorName: v.visitorName || "",
    phone: v.phone || "",
    peopleCount: v.peopleCount || 1,
    purposeType: v.purposeType || "visit",
    reason: v.reason || "",
    expectedDate: v.expectedDate || "",
    expectedTime: v.expectedTime || "",
    idType: v.idType || "",
    idLast4: v.idLast4 || "",
    accessCardNo: v.accessCardNo || "",
    note: v.note || "",
    notifyResident: true,
  };
}

export default {
  name: "VisitorFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    // null: desk check-in; booked visitor + arrive: confirm arrival; otherwise edit.
    visitor: { type: Object, default: null },
    arrive: { type: Boolean, default: false },
  },
  emits: ["close", "saved"],
  data() {
    return {
      purposeLabels: PURPOSE_LABELS,
      idTypeLabels: ID_TYPE_LABELS,
      mode: "desk",
      booking: null,
      fromDesk: false,
      form: formFrom({}),
      householdKeyword: "",
      households: [],
      bookings: [],
      photo: null, // { fileKey?, url }
      photoKey: undefined, // undefined: unchanged; "": removed; key: new upload
      uploading: false,
      errors: {},
      errorMessage: "",
      saving: false,
    };
  },
  computed: {
    title() {
      if (this.mode === "arrive") return "確認抵達";
      return this.mode === "edit" ? "修改訪客" : "櫃台登記";
    },
    submitLabel() {
      if (this.mode === "arrive") return "確認抵達";
      return this.mode === "edit" ? "儲存" : "登記在場";
    },
    currentHousehold() {
      return this.visitor && this.visitor.household;
    },
    hasHousehold() {
      return this.mode === "arrive" ? !!(this.booking && this.booking.household) : !!this.form.householdUid;
    },
    photoUrl() {
      return this.photo ? api.resolveUrl(this.photo.url) : "";
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      const v = this.visitor;
      this.mode = !v ? "desk" : this.arrive ? "arrive" : "edit";
      this.booking = this.mode === "arrive" ? v : null;
      this.fromDesk = false;
      this.form = formFrom(v || {});
      this.householdKeyword = "";
      this.households = [];
      this.bookings = [];
      this.photo = v && v.photo ? v.photo : null;
      this.photoKey = undefined;
      this.errors = {};
      this.errorMessage = "";
    },
  },
  methods: {
    householdText,
    async searchHouseholds() {
      try {
        const res = await api.getHouseholdOptions({ keyword: this.householdKeyword });
        this.households = Array.isArray(res.data) ? res.data : [];
        if (this.households.length === 1 && this.mode === "desk") {
          this.form.householdUid = this.households[0].householdUid;
          this.householdChanged();
        }
      } catch (error) {
        this.errorMessage = "搜尋戶別失敗：" + api.getErrorMessage(error);
      }
    },
    // Desk check-in: a booking for this household today should be arrived, not duplicated.
    async householdChanged() {
      this.bookings = [];
      if (this.mode !== "desk" || !this.form.householdUid) return;
      try {
        const res = await api.getVisitors({ status: "booked", date: todayTaipeiDate(), householdUid: this.form.householdUid, page: 1, pageSize: 20 });
        this.bookings = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.bookings = [];
      }
    },
    useBooking(b) {
      this.mode = "arrive";
      this.booking = b;
      this.fromDesk = true;
      const typed = this.form;
      this.form = formFrom(b);
      // Keep what the desk already typed for the arrival fields.
      ["idType", "idLast4", "accessCardNo", "note"].forEach((key) => { if (typed[key]) this.form[key] = typed[key]; });
      this.errors = {};
    },
    backToDesk() {
      this.mode = "desk";
      this.booking = null;
      this.fromDesk = false;
    },
    async choosePhoto(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        this.errorMessage = "照片需在 10 MB 以內";
        event.target.value = "";
        return;
      }
      this.uploading = true;
      this.errorMessage = "";
      try {
        const res = await api.uploadVisitorPhoto(file);
        this.photo = res.data;
        this.photoKey = res.data.fileKey;
      } catch (error) {
        this.errorMessage = "照片上傳失敗：" + api.getErrorMessage(error);
        event.target.value = "";
      } finally {
        this.uploading = false;
      }
    },
    removePhoto() {
      this.photo = null;
      this.photoKey = "";
    },
    payload() {
      const f = this.form;
      if (this.mode === "arrive") {
        const data = { peopleCount: f.peopleCount, notifyResident: !!f.notifyResident && this.hasHousehold };
        ["idType", "idLast4", "accessCardNo", "note"].forEach((key) => { if (f[key]) data[key] = f[key]; });
        if (this.photoKey) data.photoKey = this.photoKey;
        return data;
      }
      if (this.mode === "desk") {
        return {
          householdUid: f.householdUid || null,
          visitorName: f.visitorName,
          phone: f.phone || null,
          peopleCount: f.peopleCount,
          purposeType: f.purposeType,
          reason: f.reason || null,
          idType: f.idType || null,
          idLast4: f.idLast4 || null,
          accessCardNo: f.accessCardNo || null,
          photoKey: this.photoKey || null,
          note: f.note || null,
          notifyResident: !!f.notifyResident && this.hasHousehold,
        };
      }
      // Edit: only changed fields; "" clears (householdUid "" = no specific household).
      const before = formFrom(this.visitor);
      const data = {};
      if (f.householdUid !== before.householdUid) data.householdUid = f.householdUid;
      EDIT_FIELDS.forEach((key) => { if (f[key] !== before[key]) data[key] = f[key]; });
      if (this.photoKey !== undefined) data.photoKey = this.photoKey;
      return data;
    },
    async submit() {
      this.errors = visitorFormErrors(this.form, this.mode === "arrive" ? "arrive" : "");
      if (Object.keys(this.errors).length) return;
      const data = this.payload();
      if (this.mode === "edit" && !Object.keys(data).length) {
        this.$emit("close");
        return;
      }
      this.saving = true;
      this.errorMessage = "";
      try {
        let res;
        if (this.mode === "arrive") res = await api.arriveVisitor(this.booking.visitorUid, data);
        else if (this.mode === "edit") res = await api.updateVisitor(this.visitor.visitorUid, data);
        else res = await api.createVisitor(data);
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.visitor-photo { max-height: 80px; max-width: 120px; border-radius: 4px; }
</style>
