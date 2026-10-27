<template>
  <app-modal :show="show" title="變更密碼" @close="close">
    <form id="change-password-form" novalidate @submit.prevent="submit">
      <div class="form-group">
        <label for="cp-current">目前密碼</label>
        <input id="cp-current" v-model="form.currentPassword" type="password" class="form-control"
          :class="{ 'is-invalid': errors.currentPassword }" autocomplete="current-password" :disabled="submitting" />
        <div v-if="errors.currentPassword" class="invalid-feedback">{{ errors.currentPassword }}</div>
      </div>
      <div class="form-group">
        <label for="cp-new">新密碼</label>
        <input id="cp-new" v-model="form.newPassword" type="password" class="form-control"
          :class="{ 'is-invalid': errors.newPassword }" autocomplete="new-password" :disabled="submitting" />
        <div v-if="errors.newPassword" class="invalid-feedback">{{ errors.newPassword }}</div>
        <small v-else class="form-text text-muted">8～100 個字元，不可與目前密碼相同。</small>
      </div>
      <div class="form-group">
        <label for="cp-confirm">確認新密碼</label>
        <input id="cp-confirm" v-model="form.confirmPassword" type="password" class="form-control"
          :class="{ 'is-invalid': errors.confirmPassword }" autocomplete="new-password" :disabled="submitting" />
        <div v-if="errors.confirmPassword" class="invalid-feedback">{{ errors.confirmPassword }}</div>
      </div>
      <p class="text-muted small mb-2">變更後，這個帳號在後台與 APP 的所有登入都會登出，需要用新密碼重新登入。</p>
      <div v-if="errorMessage" class="alert alert-danger py-2 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" :disabled="submitting" @click="close">取消</button>
      <button type="submit" form="change-password-form" class="btn btn-primary" :disabled="submitting">
        {{ submitting ? '處理中…' : '變更密碼' }}
      </button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "./AppModal.vue";
import auth from "../stores/auth";
import api from "../plugins/api";

function emptyForm() {
  return { currentPassword: "", newPassword: "", confirmPassword: "" };
}

export default {
  name: "ChangePasswordModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
  },
  emits: ["close", "changed"],
  data() {
    return { form: emptyForm(), errors: {}, errorMessage: "", submitting: false };
  },
  watch: {
    show(value) {
      if (value) {
        this.form = emptyForm();
        this.errors = {};
        this.errorMessage = "";
      }
    },
  },
  methods: {
    close() {
      if (!this.submitting) {
        this.$emit("close");
      }
    },
    validate() {
      const errors = {};
      const { currentPassword, newPassword, confirmPassword } = this.form;
      if (!currentPassword) {
        errors.currentPassword = "請輸入目前密碼";
      }
      if (newPassword.length < 8 || newPassword.length > 100) {
        errors.newPassword = "新密碼需為 8～100 個字元";
      } else if (newPassword === currentPassword) {
        errors.newPassword = "新密碼不可與目前密碼相同";
      }
      if (confirmPassword !== newPassword) {
        errors.confirmPassword = "兩次輸入的新密碼不一致";
      }
      this.errors = errors;
      return Object.keys(errors).length === 0;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      this.submitting = true;
      try {
        await auth.changePassword(this.form.currentPassword, this.form.newPassword);
        this.$emit("changed");
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = api.getErrorMessage(error);
      } finally {
        this.submitting = false;
      }
    },
  },
};
</script>
