<template>
  <app-modal :show="show" title="Excel 匯入戶別與區權人" size="lg" @close="close">
    <div class="d-flex flex-wrap align-items-center mb-2">
      <button type="button" class="btn btn-sm btn-default mr-2 mb-1" @click="downloadTemplate"><i class="fas fa-download"></i> 下載匯入範本</button>
      <button type="button" class="btn btn-sm btn-outline-primary mr-2 mb-1" :disabled="busy" @click="$refs.file.click()"><i class="fas fa-file-excel"></i> 選擇檔案</button>
      <span class="small text-muted mb-1">{{ file ? file.name : 'xlsx，最多 2,000 列、5 MB' }}</span>
      <input ref="file" type="file" class="d-none" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" @change="onFile" />
    </div>
    <p class="small text-muted">一列一位區分所有權人；同一戶多位就寫多列。以「棟別＋戶號」比對：已存在就更新，不存在就新增。檔案裡有區權人的戶，原有區權人會<strong>全部換成</strong>檔案內容。</p>

    <div v-if="busy" class="text-muted"><i class="fas fa-spinner fa-spin"></i> {{ busyText }}</div>
    <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
    <div v-if="done" class="alert alert-success py-2" role="status">已新增 {{ done.created }} 戶、更新 {{ done.updated }} 戶，區權人 {{ done.owners }} 位。</div>

    <template v-if="result && !done">
      <p class="mb-2">
        共 {{ result.total }} 列，<span class="text-success">正確 {{ result.valid }} 列</span>
        <template v-if="result.errors.length">，<span class="text-danger">錯誤 {{ result.total - result.valid }} 列</span></template>
        ・將新增 {{ result.newHouseholds || 0 }} 戶、更新 {{ result.updatedHouseholds || 0 }} 戶
      </p>
      <div v-if="result.errors.length" class="mb-3">
        <h6 class="text-danger">錯誤（請修正 Excel 後重新選擇檔案）</h6>
        <ul class="small text-danger mb-0 error-list">
          <li v-for="(e, i) in result.errors" :key="i">第 {{ e.row }} 列：{{ e.field }}：{{ e.message }}</li>
        </ul>
      </div>
      <h6>預覽（前 {{ result.preview.length }} 列）</h6>
      <div class="table-responsive">
        <table class="table table-sm table-bordered mb-0">
          <thead class="thead-light">
            <tr><th scope="col">列</th><th scope="col">棟別</th><th scope="col">戶號</th><th scope="col">戶別編號</th><th scope="col">類型</th><th scope="col">面積</th><th scope="col">區權人</th><th scope="col">持分</th><th scope="col">代表人</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in result.preview" :key="p.row">
              <td>{{ p.row }}</td><td>{{ p.building }}</td><td>{{ p.unit }}</td><td>{{ p.householdUid }}</td>
              <td>{{ typeLabels[p.householdType] || p.householdType }}</td><td>{{ p.exclusiveArea ?? '—' }}</td>
              <td>{{ p.ownerName || '—' }}</td><td>{{ p.share || '' }}</td><td>{{ p.isRepresentative ? '是' : '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #footer>
      <button type="button" class="btn btn-default" @click="close">{{ done ? '關閉' : '取消' }}</button>
      <button v-if="result && !done" type="button" class="btn btn-primary" :disabled="busy || result.errors.length > 0 || !result.valid" @click="commit">
        確認匯入 {{ result.valid }} 列
      </button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { TYPE_LABELS } from "../../utils/households";

export default {
  name: "HouseholdImportModal",
  components: { AppModal },
  props: { show: { type: Boolean, default: false } },
  emits: ["close", "imported"],
  data() {
    return { typeLabels: TYPE_LABELS, file: null, result: null, done: null, busy: false, busyText: "", errorMessage: "" };
  },
  watch: {
    show(value) {
      if (value) Object.assign(this, { file: null, result: null, done: null, busy: false, errorMessage: "" });
    },
  },
  methods: {
    close() {
      if (!this.busy) this.$emit("close");
    },
    async downloadTemplate() {
      try {
        await api.downloadHouseholdImportTemplate();
      } catch (error) {
        this.errorMessage = "下載範本失敗：" + api.getErrorMessage(error);
      }
    },
    async onFile(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      this.errorMessage = "";
      this.result = null;
      this.done = null;
      if (file.size > 5 * 1024 * 1024) {
        this.errorMessage = "檔案超過 5 MB";
        return;
      }
      this.file = file;
      this.busy = true;
      this.busyText = "檢查檔案中…";
      try {
        const res = await api.validateHouseholdImport(file);
        this.result = { total: 0, valid: 0, errors: [], preview: [], ...res.data };
      } catch (error) {
        this.errorMessage = "檢查失敗：" + api.getErrorMessage(error);
      } finally {
        this.busy = false;
      }
    },
    async commit() {
      this.busy = true;
      this.busyText = "匯入中…";
      this.errorMessage = "";
      try {
        const res = await api.commitHouseholdImport(this.file);
        this.done = res.data || {};
        this.$emit("imported", this.done);
      } catch (error) {
        const details = Object.values(api.getFieldErrors(error));
        this.errorMessage = "匯入失敗：" + api.getErrorMessage(error) + (details.length ? `（${details.slice(0, 5).join("；")}）` : "");
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>

<style scoped>
.error-list {
  max-height: 160px;
  overflow-y: auto;
}
</style>
