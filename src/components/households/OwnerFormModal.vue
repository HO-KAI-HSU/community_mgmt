<template>
  <app-modal :show="show" :title="owner ? '編輯區分所有權人' : '新增區分所有權人'" @close="$emit('close')">
    <form id="owner-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="of-name">姓名 <span class="text-danger">*</span></label>
          <input id="of-name" v-model.trim="form.name" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': errors.name }" />
          <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
        </div>
        <div class="form-group col-sm-6">
          <label for="of-phone">電話</label>
          <input id="of-phone" v-model.trim="form.phone" type="tel" maxlength="30" class="form-control" />
        </div>
      </div>
      <div class="form-group">
        <label for="of-email">Email</label>
        <input id="of-email" v-model.trim="form.email" type="email" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.email }" />
        <div v-if="errors.email" class="invalid-feedback">{{ errors.email }}</div>
      </div>
      <div class="form-group">
        <span class="d-block mb-1">持分 <span class="text-danger">*</span></span>
        <div class="d-flex align-items-center">
          <input v-model.number="form.shareNumerator" type="number" min="1" class="form-control share-input" aria-label="持分分子" />
          <span class="mx-2">/</span>
          <input v-model.number="form.shareDenominator" type="number" min="1" class="form-control share-input" aria-label="持分分母" />
          <span class="ml-3 small text-muted">此戶尚可分配 {{ remainingText }}</span>
        </div>
        <div v-if="errors.share" class="text-danger small mt-1">{{ errors.share }}</div>
      </div>
      <div class="custom-control custom-checkbox mb-3">
        <input id="of-rep" v-model="form.isRepresentative" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="of-rep">代表人（區權會行使表決權；設定後其他人自動取消）</label>
      </div>
      <div class="form-group">
        <label for="of-account">綁定住戶帳號</label>
        <app-account-picker v-model="form.account" input-id="of-account" role="resident" :household-uid="householdUid" />
        <small class="form-text text-muted">只能綁定這一戶已開通的住戶帳號。</small>
      </div>
      <div class="form-group mb-0">
        <label for="of-note">備註</label>
        <input id="of-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" />
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="owner-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import AppAccountPicker from "../org/AppAccountPicker.vue";
import api from "../../plugins/api";
import { remainingShare, fractionText, exceedsOne } from "../../utils/households";

export default {
  name: "OwnerFormModal",
  components: { AppModal, AppAccountPicker },
  props: {
    show: { type: Boolean, default: false },
    householdUid: { type: String, default: "" },
    owner: { type: Object, default: null },
    owners: { type: Array, default: () => [] }, // everyone in the household, to check the total share
  },
  emits: ["close", "saved"],
  data() {
    return { form: {}, errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    others() {
      return this.owners.filter((o) => !this.owner || o.id !== this.owner.id);
    },
    remainingText() {
      return fractionText(remainingShare(this.others));
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.errors = {};
      this.errorMessage = "";
      const o = this.owner;
      const left = remainingShare(this.others);
      this.form = o
        ? { name: o.name, phone: o.phone || "", email: o.email || "", shareNumerator: o.shareNumerator, shareDenominator: o.shareDenominator, isRepresentative: !!o.isRepresentative, account: o.account || null, note: o.note || "" }
        : { name: "", phone: "", email: "", shareNumerator: left.n || 1, shareDenominator: left.n ? left.d : 1, isRepresentative: !this.owners.length, account: null, note: "" };
    },
  },
  methods: {
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.name) errors.name = "請輸入姓名";
      if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) errors.email = "Email 格式不正確";
      const n = f.shareNumerator;
      const d = f.shareDenominator;
      if (!Number.isInteger(n) || !Number.isInteger(d) || n < 1 || d < 1 || n > d) errors.share = "持分需為正整數且分子不大於分母";
      else if (exceedsOne(this.others, n, d)) errors.share = `持分合計會超過 1（此戶尚可分配 ${this.remainingText}）`;
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) return;
      const f = this.form;
      const data = {
        name: f.name, phone: f.phone || null, email: f.email || null, shareNumerator: f.shareNumerator, shareDenominator: f.shareDenominator,
        isRepresentative: f.isRepresentative, note: f.note || null,
      };
      const before = this.owner && this.owner.account ? this.owner.account.userUid : null;
      const after = f.account ? f.account.userUid : null;
      if (after !== before) data.userUid = after || "";
      this.saving = true;
      try {
        const res = this.owner ? await api.updateHouseholdOwner(this.owner.id, data) : await api.addHouseholdOwner(this.householdUid, data);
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
.share-input {
  width: 90px;
}
</style>
