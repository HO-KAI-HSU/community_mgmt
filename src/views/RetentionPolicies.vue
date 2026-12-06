<template>
  <div class="community-admin">
    <admin-page-header title="資料保存" description="各類個資與紀錄的保存年限（規約附件 F）。系統每天 03:00 清理到期資料，每類每次最多 5,000 筆。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
            <div class="table-responsive">
              <table class="table table-sm mb-2" data-test="retention-table">
                <thead>
                  <tr>
                    <th scope="col">資料</th>
                    <th scope="col">到期處理</th>
                    <th scope="col" style="width: 130px">保存年限</th>
                    <th scope="col" class="text-right">下次清理</th>
                    <th scope="col">上次清理</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!rows.length"><td colspan="5" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有資料' }}</td></tr>
                  <tr v-for="r in rows" :key="r.key" :data-retention="r.key">
                    <td>{{ r.name }}</td>
                    <td class="small text-muted">{{ r.action }}</td>
                    <td>
                      <span v-if="r.fixed" class="text-muted">固定</span>
                      <div v-else class="input-group input-group-sm">
                        <input
                          v-model.number="form[r.key]"
                          type="number"
                          :min="r.minYears"
                          max="10"
                          class="form-control"
                          :aria-label="`${r.name}保存年限`"
                          :disabled="!canEdit"
                          :class="{ 'is-invalid': errors[r.key] }"
                          @change="previewRow(r)"
                        />
                        <div class="input-group-append"><span class="input-group-text">年</span></div>
                      </div>
                      <div v-if="errors[r.key]" class="invalid-feedback d-block">{{ errors[r.key] }}</div>
                    </td>
                    <td class="text-right">
                      {{ r.pendingCount }} 筆
                      <div v-if="previews[r.key] !== undefined && changed(r)" :class="['small', previews[r.key] > r.pendingCount ? 'text-danger font-weight-bold' : 'text-muted']" data-test="retention-preview">
                        改成 {{ form[r.key] }} 年：{{ previews[r.key] }} 筆
                      </div>
                    </td>
                    <td class="small text-nowrap">
                      <template v-if="r.lastRunAt">{{ fmt(r.lastRunAt) }}・{{ r.lastPurgedCount }} 筆</template>
                      <span v-else class="text-muted">尚未執行</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="small text-muted">縮短年限不會立即清理，等下一次排程；被清理的內容無法復原。年限調整會寫入稽核紀錄。</p>
            <div v-if="message" :class="['alert', 'py-2', message.ok ? 'alert-success' : 'alert-danger']" role="status">{{ message.text }}</div>
            <div v-if="canEdit" class="text-right">
              <button type="button" class="btn btn-default mr-2" :disabled="!dirty" @click="reset">還原</button>
              <button type="button" class="btn btn-primary" :disabled="!dirty || saving" @click="save">儲存</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime } from "../utils/datetime";

// expired_codes is fixed at 30 days and can't be edited.
const FIXED = ["expired_codes"];

export default {
  name: "RetentionPolicies",
  components: { AdminPageHeader },
  data() {
    return { rows: [], form: {}, previews: {}, errors: {}, loading: false, error: "", message: null, saving: false };
  },
  computed: {
    canEdit() {
      return this.$can("account:edit");
    },
    dirty() {
      return this.rows.some((r) => this.changed(r));
    },
  },
  created() {
    this.load();
  },
  methods: {
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    changed(r) {
      return !r.fixed && Number(this.form[r.key]) !== r.years;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getRetentionPolicies();
        this.rows = (Array.isArray(res.data) ? res.data : []).map((r) => ({ ...r, fixed: FIXED.includes(r.key) }));
        this.reset();
        this.error = "";
      } catch (error) {
        this.error = "讀取保存設定失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    reset() {
      const form = {};
      this.rows.forEach((r) => { form[r.key] = r.years; });
      this.form = form;
      this.previews = {};
      this.errors = {};
    },
    rowError(r) {
      const y = Number(this.form[r.key]);
      if (!Number.isInteger(y) || y < r.minYears || y > 10) return `請輸入 ${r.minYears}～10 年`;
      return "";
    },
    // Shows how many records the next run would clean with the new value.
    async previewRow(r) {
      const message = this.rowError(r);
      this.errors = { ...this.errors, [r.key]: message };
      if (message || !this.changed(r)) return;
      try {
        const res = await api.previewRetention(r.key, this.form[r.key]);
        this.previews = { ...this.previews, [r.key]: res.data.pendingCount };
      } catch (error) {
        this.errors = { ...this.errors, [r.key]: api.getErrorMessage(error) };
      }
    },
    async save() {
      const errors = {};
      this.rows.forEach((r) => {
        if (r.fixed) return;
        const e = this.rowError(r);
        if (e) errors[r.key] = e;
      });
      this.errors = errors;
      if (Object.keys(errors).length) return;
      const shorter = this.rows.filter((r) => this.changed(r) && Number(this.form[r.key]) < r.years);
      if (shorter.length && !confirm(`縮短 ${shorter.map((r) => r.name.split('（')[0]).join('、')} 的保存年限？下次清理（每天 03:00）後無法復原。`)) return;
      this.saving = true;
      this.message = null;
      try {
        const list = this.rows.filter((r) => !r.fixed).map((r) => ({ key: r.key, years: Number(this.form[r.key]) }));
        await api.saveRetentionPolicies(list);
        this.message = { ok: true, text: "已儲存" };
        await this.load();
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.message = { ok: false, text: "儲存失敗：" + api.getErrorMessage(error) };
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
