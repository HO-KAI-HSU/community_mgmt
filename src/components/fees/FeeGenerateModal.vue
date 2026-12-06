<template>
  <app-modal :show="show" title="產生帳單" @close="$emit('close')">
    <form id="fee-generate-form" novalidate @submit.prevent="preview">
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="fg-month">帳單月份</label>
          <input id="fg-month" v-model="form.month" type="month" :max="maxMonth" class="form-control" @change="reset" />
        </div>
        <div class="form-group col-sm-6">
          <label for="fg-household">只產生一戶（選填）</label>
          <input id="fg-household" v-model.trim="form.householdUid" type="text" class="form-control" placeholder="例如 TEST-A-101" @change="reset" />
        </div>
      </div>
      <div class="custom-control custom-checkbox mb-1">
        <input id="fg-notify" v-model="form.notify" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="fg-notify">通知住戶（每戶一則帳單通知）</label>
      </div>
    </form>

    <div v-if="plan" class="alert alert-info py-2 mt-3 mb-0" role="status" data-test="generate-preview">
      將產生 <strong>{{ plan.created }}</strong> 戶，共 <strong>{{ money(plan.totalAmount) }}</strong> 元<span v-if="plan.skipped">；{{ plan.skipped }} 戶已有帳單會跳過</span>。
      <div v-if="missing.length" class="mt-1 text-danger">
        {{ missing.length }} 戶無法計費（沒有面積也沒有固定金額），會跳過：{{ missing.map((m) => m.label || m.householdUid).join('、') }}
      </div>
      <div v-if="form.notify && plan.created" class="mt-1 font-weight-bold">確認後會通知 {{ plan.created }} 戶住戶。</div>
    </div>
    <div v-if="done" class="alert alert-success py-2 mt-3 mb-0" role="status">已產生 {{ done.created }} 戶，共 {{ money(done.totalAmount) }} 元。</div>
    <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>

    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">{{ done ? '關閉' : '取消' }}</button>
      <template v-if="!done">
        <button v-if="!plan" type="submit" form="fee-generate-form" class="btn btn-primary" :disabled="saving">試算</button>
        <button v-else type="button" class="btn btn-primary" :disabled="saving || !plan.created" @click="generate">確認產生</button>
      </template>
    </template>
  </app-modal>
</template>

<script>
// Generate a month's bills: dry run first (spec 17 §3), then the real run with allowMissing when needed.
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { todayTaipeiDate } from "../../utils/datetime";
import { money, addMonths } from "../../utils/fees";

export default {
  name: "FeeGenerateModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    month: { type: String, default: "" },
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, plan: null, missing: [], done: null, errorMessage: "", saving: false };
  },
  computed: {
    maxMonth() {
      return addMonths(todayTaipeiDate().slice(0, 7), 1);
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.form = { month: this.month || todayTaipeiDate().slice(0, 7), householdUid: "", notify: true };
      this.done = null;
      this.reset();
    },
  },
  methods: {
    money,
    reset() {
      this.plan = null;
      this.missing = [];
      this.errorMessage = "";
    },
    body(dryRun) {
      const f = this.form;
      return { month: f.month, notify: !!f.notify, dryRun, allowMissing: this.missing.length > 0, householdUid: f.householdUid || null };
    },
    // 409 with details = households that can't be billed; preview again with allowMissing.
    async preview() {
      this.reset();
      if (!this.form.month) {
        this.errorMessage = "請選擇帳單月份";
        return;
      }
      this.saving = true;
      try {
        const res = await api.generateFeeBills(this.body(true));
        this.plan = res.data;
        this.missing = (res.data && res.data.missing) || [];
      } catch (error) {
        const details = api.getErrorDetails(error);
        if (error.response && error.response.status === 409 && details.length && !this.form.householdUid) {
          this.missing = details.map((d) => ({ label: d }));
          try {
            const res = await api.generateFeeBills(this.body(true));
            this.plan = res.data;
            if (res.data && res.data.missing && res.data.missing.length) this.missing = res.data.missing;
          } catch (retryError) {
            this.errorMessage = api.getErrorMessage(retryError);
          }
        } else {
          this.errorMessage = api.getErrorMessage(error);
        }
      } finally {
        this.saving = false;
      }
    },
    async generate() {
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = await api.generateFeeBills(this.body(false));
        this.done = res.data;
        this.plan = null;
        this.$emit("saved", this.form.month);
      } catch (error) {
        this.errorMessage = api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
