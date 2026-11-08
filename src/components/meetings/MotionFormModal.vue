<template>
  <app-modal :show="show" :title="motion ? '編輯議案' : '新增議案'" size="lg" @close="$emit('close')">
    <form id="motion-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-sm-2">
          <label for="mo-seq">序號</label>
          <input id="mo-seq" v-model.number="form.seq" type="number" min="1" step="1" class="form-control" placeholder="排最後" />
        </div>
        <div class="form-group col-sm-6">
          <label for="mo-title">議案名稱 <span class="text-danger">*</span></label>
          <input id="mo-title" v-model.trim="form.title" type="text" maxlength="200" class="form-control" :class="{ 'is-invalid': errors.title }" />
          <div v-if="errors.title" class="invalid-feedback">{{ errors.title }}</div>
        </div>
        <div class="form-group col-sm-4">
          <label for="mo-type">決議類型</label>
          <select id="mo-type" v-model="form.resolutionType" class="form-control">
            <option value="ordinary">一般決議（贊成超過出席 1/2）</option>
            <option value="special">特別決議（贊成達出席 3/4）</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label for="mo-content">內容</label>
        <textarea id="mo-content" v-model="form.content" rows="5" maxlength="2000" class="form-control"></textarea>
      </div>
      <div class="form-group mb-0">
        <label for="mo-note">備註</label>
        <input id="mo-note" v-model.trim="form.note" type="text" maxlength="500" class="form-control" />
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="motion-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";

export default {
  name: "MotionFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    meetingUid: { type: String, required: true },
    motion: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, errors: {}, errorMessage: "", saving: false };
  },
  watch: {
    show(value) {
      if (!value) return;
      const m = this.motion || {};
      this.form = { seq: m.seq ?? "", title: m.title || "", resolutionType: m.resolutionType || "ordinary", content: m.content || "", note: m.note || "" };
      this.errors = {};
      this.errorMessage = "";
    },
  },
  methods: {
    async submit() {
      const f = this.form;
      this.errors = f.title ? {} : { title: "請輸入議案名稱" };
      if (!f.title) return;
      const data = { title: f.title, resolutionType: f.resolutionType, content: f.content || null, note: f.note || null };
      if (f.seq !== "" && Number.isInteger(f.seq) && f.seq > 0) data.seq = f.seq;
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = this.motion ? await api.updateMeetingMotion(this.motion.id, data) : await api.createMeetingMotion(this.meetingUid, data);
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
