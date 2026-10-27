<template>
  <div class="login-screen">
  <div class="login-box">
    <div class="login-logo">
      <b>社區管理平台</b>
    </div>
    <div class="card">
      <div class="card-body login-card-body">
        <p class="login-box-msg">請輸入帳號密碼登入</p>

        <form @submit.prevent="submit" novalidate>
          <div class="input-group mb-3">
            <input
              ref="account"
              v-model.trim="account"
              type="text"
              class="form-control"
              placeholder="帳號"
              autocomplete="username"
              aria-label="帳號"
              :disabled="submitting"
            />
            <div class="input-group-append">
              <div class="input-group-text"><span class="fas fa-user"></span></div>
            </div>
          </div>
          <div class="input-group mb-3">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="form-control"
              placeholder="密碼"
              autocomplete="current-password"
              aria-label="密碼"
              :disabled="submitting"
            />
            <div class="input-group-append">
              <button
                type="button"
                class="btn btn-outline-secondary"
                :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
                @click="showPassword = !showPassword"
              >
                <span :class="showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'"></span>
              </button>
            </div>
          </div>

          <div v-if="infoMessage && !errorMessage" class="alert alert-info py-2" role="status">{{ infoMessage }}</div>
          <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>

          <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
            {{ submitting ? '登入中…' : '登入' }}
          </button>
        </form>
      </div>
    </div>
  </div>
  </div>
</template>

<script>
import auth from "../stores/auth";
import api from "../plugins/api";

const ADMIN_BODY_CLASSES = ["sidebar-mini", "layout-fixed"];

export default {
  name: "Login",
  data() {
    return {
      account: "",
      password: "",
      showPassword: false,
      submitting: false,
      errorMessage: this.$route.query.reason === "expired" ? "登入已逾時，請重新登入" : "",
      infoMessage: this.$route.query.reason === "password" ? "密碼已變更，請用新密碼重新登入" : "",
    };
  },
  mounted() {
    document.body.classList.remove(...ADMIN_BODY_CLASSES);
    document.body.classList.add("login-page");
    this.$refs.account.focus();
  },
  beforeUnmount() {
    document.body.classList.remove("login-page");
    document.body.classList.add(...ADMIN_BODY_CLASSES);
  },
  methods: {
    async submit() {
      if (!this.account || !this.password) {
        this.errorMessage = "請輸入帳號與密碼";
        return;
      }
      this.submitting = true;
      this.errorMessage = "";
      try {
        await auth.login(this.account, this.password);
        const redirect = typeof this.$route.query.redirect === "string" ? this.$route.query.redirect : "/";
        this.$router.replace(redirect);
      } catch (error) {
        this.password = "";
        this.errorMessage = this.describeError(error);
      } finally {
        this.submitting = false;
      }
    },
    describeError(error) {
      const status = error && error.response && error.response.status;
      if (status === 404) {
        return "後端尚未提供登入功能，請確認後端版本";
      }
      if (status === 429) {
        return api.getErrorMessage(error) || "嘗試太頻繁，請稍後再試";
      }
      return api.getErrorMessage(error);
    },
  },
};
</script>

<style scoped>
.login-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
</style>
