<template>
  <div class="community-admin">
    <admin-page-header title="系統設定" description="社區名稱、中央監控入口，以及包裹、帳號與告警的提醒規則。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline settings-card">
          <div class="card-body">
            <div v-if="loadError" class="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
              <span>{{ loadError }}</span>
              <button type="button" class="btn btn-sm btn-light" @click="load">重新載入</button>
            </div>

            <form v-if="loaded" novalidate @submit.prevent="save">
              <div class="form-group row">
                <label for="st-name" class="col-md-3 col-form-label">社區名稱</label>
                <div class="col-md-6">
                  <input id="st-name" v-model.trim="form.communityName" type="text" maxlength="50" class="form-control"
                    :class="{ 'is-invalid': errors.communityName }" :disabled="readonly" />
                  <div v-if="errors.communityName" class="invalid-feedback">{{ errors.communityName }}</div>
                  <small v-else class="form-text text-muted">顯示在後台左上角與 APP。</small>
                </div>
              </div>
              <div class="form-group row">
                <label for="st-ba" class="col-md-3 col-form-label">中央監控入口網址</label>
                <div class="col-md-6">
                  <input id="st-ba" v-model.trim="form.baPortalUrl" type="url" class="form-control" placeholder="https://"
                    :class="{ 'is-invalid': errors.baPortalUrl }" :disabled="readonly" />
                  <div v-if="errors.baPortalUrl" class="invalid-feedback">{{ errors.baPortalUrl }}</div>
                  <small v-else class="form-text text-muted">留空則不顯示「中央監控」選單。</small>
                </div>
              </div>
              <div class="form-group row">
                <label for="st-overdue" class="col-md-3 col-form-label">包裹逾期天數</label>
                <div class="col-md-6">
                  <div class="input-group" style="max-width: 200px">
                    <input id="st-overdue" v-model.number="form.logisticsOverdueDays" type="number" min="1" max="30" class="form-control"
                      :class="{ 'is-invalid': errors.logisticsOverdueDays }" :disabled="readonly" />
                    <div class="input-group-append"><span class="input-group-text">天</span></div>
                  </div>
                  <div v-if="errors.logisticsOverdueDays" class="invalid-feedback d-block">{{ errors.logisticsOverdueDays }}</div>
                  <small v-else class="form-text text-muted">1～30 天，超過即列為逾期未領。</small>
                </div>
              </div>
              <div class="form-group row">
                <label for="st-reminders" class="col-md-3 col-form-label">包裹最多提醒</label>
                <div class="col-md-6">
                  <div class="input-group" style="max-width: 200px">
                    <input id="st-reminders" v-model.number="form.logisticsMaxReminders" type="number" min="0" max="10" class="form-control"
                      :class="{ 'is-invalid': errors.logisticsMaxReminders }" :disabled="readonly" />
                    <div class="input-group-append"><span class="input-group-text">次</span></div>
                  </div>
                  <div v-if="errors.logisticsMaxReminders" class="invalid-feedback d-block">{{ errors.logisticsMaxReminders }}</div>
                  <small v-else class="form-text text-muted">0～10 次。</small>
                </div>
              </div>
              <div class="form-group row">
                <label for="st-inactive" class="col-md-3 col-form-label">多日未登入警示</label>
                <div class="col-md-6">
                  <div class="input-group" style="max-width: 200px">
                    <input id="st-inactive" v-model.number="form.staffInactiveDays" type="number" min="1" max="365" class="form-control"
                      :class="{ 'is-invalid': errors.staffInactiveDays }" :disabled="readonly" />
                    <div class="input-group-append"><span class="input-group-text">天</span></div>
                  </div>
                  <div v-if="errors.staffInactiveDays" class="invalid-feedback d-block">{{ errors.staffInactiveDays }}</div>
                  <small v-else class="form-text text-muted">1～365 天，後台帳號超過天數未登入會以紅字標示。</small>
                </div>
              </div>

              <div class="form-group row">
                <label for="st-escalate" class="col-md-3 col-form-label">告警未處理再提醒</label>
                <div class="col-md-6">
                  <div class="input-group" style="max-width: 200px">
                    <input id="st-escalate" v-model.number="form.alarmEscalateMinutes" type="number" min="5" max="120" class="form-control"
                      :class="{ 'is-invalid': errors.alarmEscalateMinutes }" :disabled="readonly" />
                    <div class="input-group-append"><span class="input-group-text">分鐘</span></div>
                  </div>
                  <div v-if="errors.alarmEscalateMinutes" class="invalid-feedback d-block">{{ errors.alarmEscalateMinutes }}</div>
                  <small v-else class="form-text text-muted">5～120 分鐘。等級 3 以上的告警超過這段時間仍未確認，會再通知管理者與值班保全一次。</small>
                </div>
              </div>

              <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
              <div v-if="savedMessage" class="alert alert-success py-2" role="status">{{ savedMessage }}</div>

              <div v-if="!readonly" class="text-right">
                <button type="button" class="btn btn-default mr-2" :disabled="!dirty || saving" @click="reset">還原</button>
                <button type="submit" class="btn btn-primary" :disabled="!dirty || saving">{{ saving ? '儲存中…' : '儲存' }}</button>
              </div>
              <p v-else class="text-muted small mb-0">您只有檢視權限。</p>
            </form>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import api from "../plugins/api";
import auth from "../stores/auth";

const FIELDS = ["communityName", "baPortalUrl", "logisticsOverdueDays", "logisticsMaxReminders", "staffInactiveDays", "alarmEscalateMinutes"];

function pick(source) {
  return FIELDS.reduce((result, key) => {
    result[key] = source[key] === undefined || source[key] === null ? "" : source[key];
    return result;
  }, {});
}

function inRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export default {
  name: "SystemSettings",
  components: { AdminPageHeader },
  data() {
    return { saved: null, form: pick({}), loaded: false, loadError: "", errors: {}, errorMessage: "", savedMessage: "", saving: false };
  },
  computed: {
    readonly() {
      return !this.$can("account:edit");
    },
    dirty() {
      return !!this.saved && JSON.stringify(this.form) !== JSON.stringify(this.saved);
    },
  },
  watch: {
    form: {
      deep: true,
      handler() {
        this.savedMessage = "";
      },
    },
  },
  created() {
    this.load();
  },
  methods: {
    async load() {
      try {
        const res = await api.getSettings();
        this.saved = pick(res.data || {});
        this.form = { ...this.saved };
        this.loaded = true;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取系統設定失敗：" + api.getErrorMessage(error);
      }
    },
    reset() {
      this.form = { ...this.saved };
      this.errors = {};
      this.errorMessage = "";
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.communityName || f.communityName.length > 50) {
        errors.communityName = "請輸入 1～50 字的社區名稱";
      }
      if (f.baPortalUrl && !/^https?:\/\/\S+$/i.test(f.baPortalUrl)) {
        errors.baPortalUrl = "請輸入 http:// 或 https:// 開頭的網址，或留空";
      }
      if (!inRange(f.logisticsOverdueDays, 1, 30)) {
        errors.logisticsOverdueDays = "請輸入 1～30 的整數";
      }
      if (!inRange(f.logisticsMaxReminders, 0, 10)) {
        errors.logisticsMaxReminders = "請輸入 0～10 的整數";
      }
      if (!inRange(f.staffInactiveDays, 1, 365)) {
        errors.staffInactiveDays = "請輸入 1～365 的整數";
      }
      if (!inRange(f.alarmEscalateMinutes, 5, 120)) {
        errors.alarmEscalateMinutes = "請輸入 5～120 的整數";
      }
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async save() {
      this.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      this.saving = true;
      try {
        const res = await api.updateSettings({ ...this.form });
        this.saved = pick(res.data && typeof res.data === "object" ? res.data : this.form);
        this.form = { ...this.saved };
        this.$nextTick(() => {
          this.savedMessage = "已儲存";
        });
        // Community name and portal URL also come from auth/me (header, menu).
        await auth.reloadMe();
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
.settings-card {
  max-width: 960px;
}
</style>
