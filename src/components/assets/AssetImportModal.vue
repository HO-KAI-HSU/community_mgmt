<template>
  <app-modal :show="show" title="Excel 匯入資產" size="lg" @close="close">
    <div class="d-flex flex-wrap align-items-center mb-3">
      <button type="button" class="btn btn-sm btn-default mr-2 mb-1" @click="downloadTemplate"><i class="fas fa-download"></i> 下載匯入範本</button>
      <button type="button" class="btn btn-sm btn-outline-primary mr-2 mb-1" :disabled="busy" @click="$refs.file.click()"><i class="fas fa-file-excel"></i> 選擇檔案</button>
      <span class="small text-muted mb-1">{{ file ? file.name : 'xlsx，最多 2,000 列、5 MB' }}</span>
      <input ref="file" type="file" class="d-none" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" @change="onFile" />
    </div>

    <div v-if="busy" class="text-muted"><i class="fas fa-spinner fa-spin"></i> {{ busyText }}</div>
    <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
    <div v-if="done" class="alert alert-success py-2" role="status">
      已匯入 {{ done.imported }} 筆<template v-if="done.newAreas && done.newAreas.length">，並新增區域：{{ done.newAreas.join('、') }}</template>。
    </div>

    <template v-if="result && !done">
      <p class="mb-2">
        共 {{ result.total }} 列，<span class="text-success">正確 {{ result.valid }} 列</span>
        <template v-if="result.errors.length">，<span class="text-danger">錯誤 {{ result.total - result.valid }} 列</span></template>
      </p>
      <p v-if="result.newAreas && result.newAreas.length" class="small mb-2">匯入時會自動新增區域：{{ result.newAreas.join('、') }}</p>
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
            <tr><th scope="col">列</th><th scope="col">財產編號</th><th scope="col">名稱</th><th scope="col">類別</th><th scope="col">區域</th><th scope="col">數量</th><th scope="col">狀態</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in result.preview" :key="p.row">
              <td>{{ p.row }}</td><td>{{ p.assetNo }}</td><td>{{ p.name }}</td><td>{{ p.category }}</td>
              <td>{{ p.area || '—' }}</td><td>{{ p.quantity }}</td><td>{{ statusLabels[p.status] || p.status }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #footer>
      <button type="button" class="btn btn-default" @click="close">{{ done ? '關閉' : '取消' }}</button>
      <button
        v-if="result && !done"
        type="button"
        class="btn btn-primary"
        :disabled="busy || result.errors.length > 0 || !result.valid"
        @click="commit"
      >確認匯入 {{ result.valid }} 筆</button>
    </template>
  </app-modal>
</template>

<script>
// Two steps: validate the file (nothing written) -> commit the same file (written only when every row is valid).
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { STATUS_LABELS } from "../../utils/assets";

const MAX_BYTES = 5 * 1024 * 1024;

export default {
  name: "AssetImportModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
  },
  emits: ["close", "imported"],
  data() {
    return { statusLabels: STATUS_LABELS, file: null, result: null, done: null, busy: false, busyText: "", errorMessage: "" };
  },
  watch: {
    show(value) {
      if (value) {
        Object.assign(this, { file: null, result: null, done: null, busy: false, errorMessage: "" });
      }
    },
  },
  methods: {
    close() {
      if (!this.busy) {
        this.$emit("close");
      }
    },
    async downloadTemplate() {
      try {
        await api.downloadAssetImportTemplate();
      } catch (error) {
        this.errorMessage = "下載範本失敗：" + api.getErrorMessage(error);
      }
    },
    async onFile(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      this.errorMessage = "";
      this.result = null;
      this.done = null;
      if (file.size > MAX_BYTES) {
        this.file = null;
        this.errorMessage = "檔案超過 5 MB";
        return;
      }
      this.file = file;
      this.busy = true;
      this.busyText = "檢查檔案中…";
      try {
        const res = await api.validateAssetImport(file);
        this.result = { total: 0, valid: 0, errors: [], newAreas: [], preview: [], ...res.data };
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
        const res = await api.commitAssetImport(this.file);
        this.done = res.data || { imported: this.result.valid };
        this.$emit("imported", this.done);
      } catch (error) {
        const details = api.getFieldErrors(error);
        const lines = Object.keys(details).map((key) => details[key]);
        this.errorMessage = "匯入失敗：" + api.getErrorMessage(error) + (lines.length ? `（${lines.slice(0, 5).join("；")}）` : "");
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
