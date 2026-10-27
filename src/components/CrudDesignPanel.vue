<template>
  <div class="card card-dark card-outline crud-design-panel">
    <div class="card-header">
      <h3 class="card-title">{{ title }}</h3>
      <div class="card-tools">
        <button
          type="button"
          :class="['btn btn-sm', mode === 'view' ? 'btn-dark' : 'btn-default']"
          @click="switchMode('view')"
        >
          查看
        </button>
        <button
          v-if="canEdit"
          type="button"
          :class="['btn btn-sm', mode === 'create' ? 'btn-success' : 'btn-default']"
          @click="switchMode('create')"
        >
          新增
        </button>
        <button
          v-if="canEdit"
          type="button"
          :class="['btn btn-sm', mode === 'edit' ? 'btn-primary' : 'btn-default']"
          @click="switchMode('edit')"
        >
          編輯
        </button>
        <button
          v-if="canEdit"
          type="button"
          :class="['btn btn-sm', mode === 'delete' ? 'btn-danger' : 'btn-default']"
          @click="switchMode('delete')"
        >
          刪除
        </button>
      </div>
    </div>

    <div class="card-body">
      <div class="crud-mode-note">{{ modeDescription }}</div>

      <div class="row">
        <div class="col-md-8">
          <div class="form-group">
            <label>{{ entityLabel }}清單</label>
            <select v-model="selectedKey" class="form-control" :disabled="mode === 'create' || !items.length">
              <option value="">請選擇資料</option>
              <option
                v-for="item in items"
                :key="String(item[rowKey])"
                :value="String(item[rowKey])"
              >
                {{ resolveItemLabel(item) }}
              </option>
            </select>
          </div>
        </div>
        <div class="col-md-4 d-flex align-items-end">
          <button
            type="button"
            class="btn btn-outline-secondary btn-block"
            :disabled="mode === 'create' || !selectedItem"
            @click="syncDraftFromSelected"
          >
            重新載入
          </button>
        </div>
      </div>

      <div v-if="mode === 'view'" class="crud-view-block">
        <div v-if="selectedItem">
          <div class="row">
            <div v-for="field in fields" :key="field.key" class="col-md-6 mb-2">
              <div class="crud-view-item">
                <div class="crud-view-label">{{ field.label }}</div>
                <div class="crud-view-value">{{ formatViewValue(selectedItem[field.key], field) }}</div>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="text-muted">目前沒有可查看資料，請先新增或選擇一筆資料。</div>
      </div>

      <form v-if="mode === 'create' || mode === 'edit'" @submit.prevent="submitForm">
        <div class="row">
          <div
            v-for="field in fields"
            :key="field.key"
            :class="field.fullWidth ? 'col-md-12' : 'col-md-6'"
          >
            <div class="form-group">
              <label>
                {{ field.label }}
                <span v-if="field.required" class="text-danger">*</span>
              </label>

              <textarea
                v-if="field.type === 'textarea'"
                v-model="draft[field.key]"
                class="form-control"
                :rows="field.rows || 3"
                :placeholder="field.placeholder || ''"
                :disabled="isFieldReadonly(field)"
              />

              <div
                v-else-if="field.type === 'fileupload'"
                class="crud-fileupload-zone"
                :class="{ 'is-dragover': dragOverField === field.key }"
                @dragover.prevent="onFileDragOver(field.key)"
                @dragleave.prevent="onFileDragLeave(field.key)"
                @drop.prevent="onFileDrop(field.key, $event)"
              >
                <input
                  :ref="'fileInput_' + field.key"
                  class="d-none"
                  type="file"
                  :multiple="field.multiple !== false"
                  :accept="field.accept || ''"
                  @change="onFileInputChange(field, $event)"
                />
                <div class="text-center">
                  <div class="font-weight-bold mb-2">拖曳檔案到此處，或點選上傳</div>
                  <button type="button" class="btn btn-outline-primary btn-sm" @click.stop="triggerFileInput(field.key)">
                    選擇檔案
                  </button>
                  <div class="text-muted small mt-2">{{ field.placeholder || '可上傳多個檔案' }}</div>
                  <div v-if="field.maxFiles" class="text-muted small mt-1">最多 {{ field.maxFiles }} 份</div>
                </div>
                <div v-if="(draft[field.key] || []).length" class="crud-fileupload-files mt-3">
                  <div
                    v-for="(fileItem, index) in draft[field.key]"
                    :key="`${field.key}-${index}`"
                    class="d-flex justify-content-between align-items-start border rounded p-2 mb-2 bg-white"
                  >
                    <div class="d-flex align-items-start">
                      <span class="mr-2">{{ getFileUploadIcon(fileItem) }}</span>
                      <div>
                        <div class="text-sm font-weight-bold">{{ getFileUploadLabel(fileItem) }}</div>
                        <div v-if="fileItem.uploading" class="text-muted small">上傳中...</div>
                        <div v-else-if="fileItem.error" class="text-danger small">{{ fileItem.uploadError || '上傳失敗' }}</div>
                        <div v-else-if="fileItem.uploaded" class="text-success small">已上傳</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-link btn-sm p-0 text-danger" @click.stop="removeFileFromDraft(field.key, index)">
                      移除
                    </button>
                  </div>
                </div>
              </div>

              <select
                v-else-if="field.type === 'select'"
                v-model="draft[field.key]"
                class="form-control"
                :disabled="isFieldReadonly(field)"
              >
                <option value="">請選擇</option>
                <option
                  v-for="option in field.options || []"
                  :key="resolveOptionValue(option)"
                  :value="resolveOptionValue(option)"
                >
                  {{ resolveOptionLabel(option) }}
                </option>
              </select>

              <div v-else-if="field.type === 'multiselect'" class="crud-multiselect-group">
                <div v-if="!(field.options || []).length" class="text-muted">目前尚無可選資料。</div>
                <select
                  v-else
                  v-model="draft[field.key]"
                  multiple
                  class="form-control"
                  :size="Math.min(6, Math.max(3, (field.options || []).length))"
                  :disabled="isFieldReadonly(field)"
                >
                  <option
                    v-for="option in field.options || []"
                    :key="resolveOptionValue(option)"
                    :value="resolveOptionValue(option)"
                  >
                    {{ resolveOptionLabel(option) }}
                  </option>
                </select>
                <div class="text-muted small mt-1">按住 Ctrl（Mac 為 Cmd）可點選多筆。</div>
                <div v-if="(draft[field.key] || []).length" class="crud-multiselect-order text-muted">
                  已選順序：{{ multiselectOrderText(field) }}
                </div>
              </div>

              <input
                v-else-if="['date', 'time', 'datetime-local'].includes(field.type)"
                class="form-control"
                :type="field.type"
                :step="field.type === 'date' ? null : 1"
                :value="toDateInputValue(draft[field.key], field.type)"
                :disabled="isFieldReadonly(field)"
                @input="draft[field.key] = $event.target.value"
              />

              <input
                v-else
                v-model="draft[field.key]"
                class="form-control"
                :type="field.type || 'text'"
                :placeholder="field.placeholder || ''"
                :disabled="isFieldReadonly(field)"
              />
              <div v-if="fieldErrorFor(field)" class="invalid-feedback d-block">{{ fieldErrorFor(field) }}</div>
            </div>
          </div>
        </div>

        <div v-if="errorMessage" class="alert alert-danger py-2">{{ errorMessage }}</div>

        <div class="d-flex justify-content-end">
          <button type="button" class="btn btn-default mr-2" @click="syncDraftFromSelected">
            還原
          </button>
          <button type="submit" :class="['btn', mode === 'create' ? 'btn-success' : 'btn-primary']">
            {{ mode === 'create' ? `確認新增${entityLabel}` : `儲存${entityLabel}編輯` }}
          </button>
        </div>
      </form>

      <div v-if="mode === 'delete'" class="crud-delete-block">
        <div v-if="selectedItem">
          <p class="mb-2">確定要刪除這筆{{ entityLabel }}資料嗎？此操作僅為前端原型模擬。</p>
          <div class="crud-delete-preview mb-3">{{ resolveItemLabel(selectedItem) }}</div>
          <button type="button" class="btn btn-danger" @click="submitDelete">確認刪除</button>
        </div>
        <div v-else class="text-muted">請先選擇要刪除的資料。</div>
      </div>
    </div>
  </div>
</template>

<script>
import api from '../plugins/api';

export default {
  name: "CrudDesignPanel",
  props: {
    title: {
      type: String,
      default: "CRUD 設計面板",
    },
    entityLabel: {
      type: String,
      required: true,
    },
    rowKey: {
      type: String,
      required: true,
    },
    labelKey: {
      type: String,
      required: true,
    },
    fields: {
      type: Array,
      required: true,
    },
    items: {
      type: Array,
      default: () => [],
    },
    uploadFiles: {
      type: Function,
      default: null,
    },
    // false hides create / edit / delete (no "module:edit" permission).
    canEdit: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return {
      mode: "view",
      selectedKey: "",
      draft: {},
      errorMessage: "",
      fieldErrors: {},
      dragOverField: "",
    };
  },
  computed: {
    selectedItem() {
      if (!this.selectedKey) {
        return null;
      }
      return (
        this.items.find((item) => String(item[this.rowKey]) === String(this.selectedKey)) || null
      );
    },
    modeDescription() {
      if (this.mode === "view") {
        return `查看：檢視 ${this.entityLabel} 詳細欄位內容，確認資料正確性。`;
      }
      if (this.mode === "create") {
        return `新增：填寫必要欄位建立新 ${this.entityLabel}，立即反映在列表。`;
      }
      if (this.mode === "edit") {
        return `編輯：修改既有 ${this.entityLabel} 欄位資料並保存異動。`;
      }
      return `刪除：刪除前先確認標的資料，避免誤操作。`;
    },
  },
  watch: {
    items: {
      immediate: true,
      handler(newItems) {
        if (!newItems.length) {
          this.selectedKey = "";
          this.draft = this.createEmptyDraft();
          return;
        }

        const exists = newItems.some(
          (item) => String(item[this.rowKey]) === String(this.selectedKey)
        );
        if (!exists) {
          this.selectedKey = String(newItems[0][this.rowKey]);
        }

        if (this.mode !== "create") {
          this.syncDraftFromSelected();
        }
      },
    },
    selectedKey() {
      if (this.mode !== "create") {
        this.syncDraftFromSelected();
      }
    },
  },
  methods: {
    switchMode(mode) {
      if (!this.canEdit && mode !== "view") {
        mode = "view";
      }
      this.mode = mode;
      this.errorMessage = "";
      this.fieldErrors = {};

      if (mode === "create") {
        this.draft = this.createEmptyDraft();
        return;
      }

      if (!this.selectedKey && this.items.length) {
        this.selectedKey = String(this.items[0][this.rowKey]);
      }
      this.syncDraftFromSelected();
    },
    openView(item) {
      this.selectItem(item);
      this.switchMode("view");
    },
    openCreate() {
      this.switchMode("create");
    },
    openEdit(item) {
      this.selectItem(item);
      this.switchMode("edit");
    },
    openDelete(item) {
      this.selectItem(item);
      this.switchMode("delete");
    },
    selectItem(item) {
      if (item && item[this.rowKey] !== undefined) {
        this.selectedKey = String(item[this.rowKey]);
      }
    },
    createEmptyDraft() {
      return this.fields.reduce((result, field) => {
        if (field.default !== undefined) {
          result[field.key] = typeof field.default === "function" ? field.default() : field.default;
          return result;
        }
        result[field.key] = field.type === "multiselect" || field.type === "fileupload" ? [] : "";
        return result;
      }, {});
    },
    syncDraftFromSelected() {
      if (!this.selectedItem) {
        this.draft = this.createEmptyDraft();
        return;
      }

      const nextDraft = this.createEmptyDraft();
      this.fields.forEach((field) => {
        const currentValue = this.selectedItem[field.key];
        if (field.type === "multiselect") {
          nextDraft[field.key] = Array.isArray(currentValue) ? [...currentValue] : [];
          return;
        }
        if (field.type === "fileupload") {
          nextDraft[field.key] = this.parseFileUploadValue(currentValue);
          return;
        }
        if (currentValue !== undefined && currentValue !== null) {
          nextDraft[field.key] = String(currentValue);
        }
      });
      this.draft = nextDraft;
    },
    multiselectOrderText(field) {
      const values = this.draft[field.key] || [];
      return values
        .map((value) => {
          const option = (field.options || []).find(
            (opt) => String(this.resolveOptionValue(opt)) === String(value)
          );
          return option ? this.resolveOptionLabel(option) : value;
        })
        .join(" -> ");
    },
    triggerFileInput(fieldKey) {
      const input = this.$refs[`fileInput_${fieldKey}`];
      if (input && input.length) {
        input[0].click();
        return;
      }
      if (input) {
        input.click();
      }
    },
    onFileDragOver(fieldKey) {
      this.dragOverField = fieldKey;
    },
    onFileDragLeave(fieldKey) {
      if (this.dragOverField === fieldKey) {
        this.dragOverField = "";
      }
    },
    onFileDrop(fieldKey, event) {
      this.dragOverField = "";
      const files = event.dataTransfer?.files;
      if (files && files.length) {
        this.appendFilesToDraft(fieldKey, files);
      }
    },
    onFileInputChange(field, event) {
      const files = event.target.files;
      if (files && files.length) {
        this.appendFilesToDraft(field.key, files);
      }
      event.target.value = "";
    },
    async appendFilesToDraft(fieldKey, files) {
      const existing = Array.isArray(this.draft[fieldKey]) ? this.draft[fieldKey] : [];
      const field = this.fields.find((item) => item.key === fieldKey) || {};
      const maxFiles = Number(field.maxFiles) > 0 ? Number(field.maxFiles) : Infinity;
      const remainingSlots = Math.max(0, maxFiles - existing.length);
      const selectedFiles = Array.from(files).slice(0, remainingSlots);
      const droppedCount = Array.from(files).length - selectedFiles.length;
      if (droppedCount > 0) {
        this.errorMessage = `最多只能上傳 ${maxFiles} 份，已略過 ${droppedCount} 份`;
      }
      if (!selectedFiles.length) {
        return;
      }
      const nextFiles = selectedFiles.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
        source: file,
      }));
      const draftFiles = [...existing, ...nextFiles];
      this.draft[fieldKey] = draftFiles;

      if (!this.uploadFiles) {
      }

      for (const fileItem of nextFiles) {
        try {
          await this.uploadDraftFile(fieldKey, fileItem);
        } catch (error) {
          this.errorMessage = error?.message || '檔案上傳失敗';
          console.error('[crud] upload failed', error);
        }
      }
    },
    async uploadDraftFile(fieldKey, fileItem) {
      console.log('[crud] uploadDraftFile', fieldKey, fileItem);
      if (!fileItem || !fileItem.source || fileItem.uploaded || fileItem.uploading) {
        return;
      }

      const currentDraft = Array.isArray(this.draft[fieldKey]) ? this.draft[fieldKey] : [];
      const targetIndex = currentDraft.findIndex(
        (item) => item === fileItem || (item && fileItem.source && item.source === fileItem.source)
      );

      console.log('[crud] uploadDraftFile targetIndex', targetIndex, currentDraft);
      if (targetIndex < 0) {
        return;
      }

      const pendingFiles = currentDraft.map((item) => {
        if (item !== fileItem && (!fileItem.source || !item || item.source !== fileItem.source)) {
          return item;
        }
        return {
          ...item,
          uploading: true,
          uploaded: false,
          error: false,
          uploadError: "",
        };
      });
      this.draft[fieldKey] = pendingFiles;

      try {
        let response;
        if (typeof this.uploadFiles === 'function') {
          response = await this.uploadFiles([fileItem.source]);
        } else {
          const formData = new FormData();
          formData.append('files', fileItem.source);
          response = await api.uploadFiles('/api/v1/admin/rules/files', formData);
        }
        const uploadedPayload = this.parseUploadedFileResponse(response, 1);
        const uploadedMeta = uploadedPayload[0] || {};
        const resolvedFileName = uploadedMeta.fileName || fileItem.fileName || fileItem.name || "";
        const resolvedFileUrl = uploadedMeta.fileUrl || uploadedMeta.picUrl || fileItem.fileUrl || fileItem.picUrl;
        const resolvedFilePath = uploadedMeta.filePath || uploadedMeta.picPath || fileItem.filePath || fileItem.picPath;
        const mergedMeta = {
          ...fileItem,
          ...uploadedMeta,
          name: resolvedFileName,
          fileName: resolvedFileName,
          fileUrl: resolvedFileUrl,
          filePath: resolvedFilePath,
          picUrl: uploadedMeta.picUrl || uploadedMeta.fileUrl || fileItem.picUrl || fileItem.fileUrl,
          picPath: uploadedMeta.picPath || uploadedMeta.filePath || fileItem.picPath || fileItem.filePath,
          type: uploadedMeta.type || fileItem.type || "file",
          id: uploadedMeta.id ?? fileItem.id,
        };
        if (!this.hasCompleteUploadedFileMeta(mergedMeta)) {
          throw new Error('檔案上傳成功，但伺服器未回傳可用的檔案網址與路徑');
        }
        const afterUploadFiles = pendingFiles.map((item, index) => {
          if (index !== targetIndex) {
            return item;
          }
          return {
            ...item,
            id: mergedMeta.id,
            uploading: false,
            uploaded: true,
            error: false,
            uploadError: "",
            name: mergedMeta.name,
            fileName: mergedMeta.fileName,
            fileUrl: mergedMeta.fileUrl,
            filePath: mergedMeta.filePath,
            picUrl: mergedMeta.picUrl,
            picPath: mergedMeta.picPath,
            type: mergedMeta.type,
            source: undefined,
          };
        });
        this.draft[fieldKey] = afterUploadFiles;
      } catch (error) {
        const errorMessage = api.getErrorMessage(error);
        const failedFiles = pendingFiles.map((item, index) => {
          if (index !== targetIndex) {
            return item;
          }
          return {
            ...item,
            uploading: false,
            uploaded: false,
            error: true,
            uploadError: errorMessage || "檔案上傳失敗",
          };
        });
        this.draft[fieldKey] = failedFiles;
        this.errorMessage = errorMessage || '檔案上傳失敗';
        throw error;
      }
    },
    removeFileFromDraft(fieldKey, index) {
      const nextFiles = [...(this.draft[fieldKey] || [])];
      nextFiles.splice(index, 1);
      this.draft[fieldKey] = nextFiles;
    },
    parseFileUploadValue(value) {
      if (Array.isArray(value)) {
        return value.map((item) => {
          if (typeof item === "string") {
            return { name: item };
          }
          if (item && typeof item === "object") {
            return {
              id: item.id,
              name: item.name || item.fileName || "",
              fileName: item.fileName || item.name || "",
              size: item.size,
              type: item.type,
              fileUrl: item.fileUrl,
              filePath: item.filePath,
              picUrl: item.picUrl,
              picPath: item.picPath,
              uploaded: !!item.uploaded,
              error: !!item.error,
              uploadError: item.uploadError || "",
              source: item.source,
            };
          }
          return item;
        }).filter((item) => item && (item.name || item.fileName));
      }
      if (typeof value === "string") {
        return value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
          .map((name) => ({ name }));
      }
      return [];
    },
    getFileUploadLabel(fileItem) {
      if (typeof fileItem === "string") {
        return fileItem;
      }
      return fileItem?.name || fileItem?.fileName || "未命名檔案";
    },
    getFileUploadIcon(fileItem) {
      const label = this.getFileUploadLabel(fileItem).toLowerCase();
      if (label.endsWith(".pdf")) {
        return "📄";
      }
      if (/\.(doc|docx)$/i.test(label)) {
        return "📝";
      }
      if (/\.(xls|xlsx|csv)$/i.test(label)) {
        return "📊";
      }
      if (/\.(ppt|pptx)$/i.test(label)) {
        return "📽️";
      }
      if (/\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(label)) {
        return "🖼️";
      }
      if (/\.(zip|rar|7z)$/i.test(label)) {
        return "🗜️";
      }
      return "📎";
    },
    isFieldReadonly(field) {
      if (field.readonly) {
        return true;
      }
      return this.mode === "edit" && field.readonlyOnEdit;
    },
    resolveOptionLabel(option) {
      if (typeof option === "object") {
        return option.label;
      }
      return option;
    },
    resolveOptionValue(option) {
      if (typeof option === "object") {
        return option.value;
      }
      return option;
    },
    resolveItemLabel(item) {
      if (!item) {
        return "";
      }
      return item[this.labelKey] || item[this.rowKey] || "未命名資料";
    },
    formatViewValue(value, field) {
      if (Array.isArray(value)) {
        if (!value.length) {
          return field.emptyText || "-";
        }
        if (field.type === "multiselect") {
          return value
            .map((item) => {
              const option = (field.options || []).find(
                (opt) => String(this.resolveOptionValue(opt)) === String(item)
              );
              return option ? this.resolveOptionLabel(option) : item;
            })
            .join(field.viewJoin || "、");
        }
        if (field.type === "fileupload") {
          return value.map((item) => this.getFileUploadLabel(item)).join("、");
        }
        return value.join("、");
      }
      if (value === null || value === undefined || value === "") {
        return field.emptyText || "-";
      }
      if (field.type === "select" && Array.isArray(field.options)) {
        const match = field.options.find(
          (option) => String(this.resolveOptionValue(option)) === String(value)
        );
        if (match) {
          return this.resolveOptionLabel(match);
        }
      }
      return value;
    },
    toDateInputValue(value, type) {
      if (!value || value === "-") {
        return "";
      }
      const isoLike = String(value).replace(" ", "T");
      if (type === "date") {
        return isoLike.slice(0, 10);
      }
      const hasDate = isoLike.includes("T");
      const timePart = hasDate ? isoLike.split("T")[1] : isoLike;
      const cleanTime = (timePart || "").replace("Z", "").split(".")[0].slice(0, 8);
      if (type === "time") {
        return cleanTime;
      }
      const datePart = hasDate ? isoLike.split("T")[0] : isoLike.slice(0, 10);
      return cleanTime ? `${datePart}T${cleanTime}` : "";
    },
    hasCompleteUploadedFileMeta(file) {
      return !!(
        file &&
        (file.fileUrl || file.picUrl) &&
        (file.filePath || file.picPath)
      );
    },
    normalizeDraft() {
      return this.fields.reduce((result, field) => {
        const rawValue = this.draft[field.key];
        if (field.type === "number") {
          const numberValue = Number(rawValue);
          result[field.key] = Number.isNaN(numberValue) ? 0 : numberValue;
          return result;
        }
        if (field.type === "multiselect") {
          result[field.key] = Array.isArray(rawValue) ? rawValue : [];
          return result;
        }
        if (field.type === "fileupload") {
          result[field.key] = Array.isArray(rawValue)
            ? rawValue
                .map((item) => {
                  if (typeof item === "string") {
                    return { name: item };
                  }
                  if (item && typeof item === "object") {
                    return {
                      id: item.id,
                      name: item.name || item.fileName || "",
                      fileName: item.fileName || item.name || "",
                      size: item.size,
                      type: item.type,
                      fileUrl: item.fileUrl,
                      filePath: item.filePath,
                      picUrl: item.picUrl,
                      picPath: item.picPath,
                      uploaded: !!item.uploaded,
                      error: !!item.error,
                    };
                  }
                  return item;
                })
                .filter((item) => item && (item.name || item.fileName))
            : [];
          return result;
        }
        result[field.key] = typeof rawValue === "string" ? rawValue.trim() : rawValue;
        return result;
      }, {});
    },
    async ensureFileUploadDraft() {
      const fileFields = this.fields.filter((field) => field.type === "fileupload");
      for (const field of fileFields) {
        const files = Array.isArray(this.draft[field.key]) ? this.draft[field.key] : [];
        const pendingFiles = files.filter((item) => item && item.source && !item.uploaded && !item.uploading);
        if (!pendingFiles.length || !this.uploadFiles) {
          continue;
        }

        for (const fileItem of pendingFiles) {
          await this.uploadDraftFile(field.key, fileItem);
        }
      }
    },
    parseUploadedFileResponse(response, expectedCount) {
      const payload = response && response.data !== undefined ? response.data : response;
      const normalizeUploadedFile = (file) => {
        if (!file || typeof file !== "object") {
          return file;
        }
        const normalizedKeyMap = Object.keys(file).reduce((result, key) => {
          result[key.toLowerCase()] = key;
          return result;
        }, {});
        const readValue = (keys) => {
          for (const key of keys) {
            const originalKey = normalizedKeyMap[key.toLowerCase()];
            if (!originalKey) {
              continue;
            }
            const value = file[originalKey];
            if (value !== undefined && value !== null && value !== "") {
              return value;
            }
          }
          return undefined;
        };
        return {
          ...file,
          fileName: readValue(['fileName', 'name']) || "",
          fileUrl: readValue(['fileUrl', 'picUrl', 'url']),
          filePath: readValue(['filePath', 'picPath', 'path']),
          picUrl: readValue(['picUrl', 'fileUrl', 'url']),
          picPath: readValue(['picPath', 'filePath', 'path']),
        };
      };
      if (Array.isArray(payload)) {
        return payload.map(normalizeUploadedFile);
      }
      if (payload && typeof payload === "object") {
        if (Array.isArray(payload.data)) {
          return payload.data.map(normalizeUploadedFile);
        }
        if (Array.isArray(payload.files)) {
          return payload.files.map(normalizeUploadedFile);
        }
        return [normalizeUploadedFile(payload)];
      }
      if (expectedCount > 1) {
        return Array.from({ length: expectedCount }, () => ({ fileName: "" }));
      }
      return [];
    },
    async submitForm() {
      try {
        await this.ensureFileUploadDraft();
      } catch (error) {
        this.errorMessage = error?.message || "檔案上傳失敗";
        return;
      }

      const payload = this.normalizeDraft();
      const invalidFileField = this.fields
        .filter((field) => field.type === "fileupload")
        .map((field) => {
          const files = Array.isArray(payload[field.key]) ? payload[field.key] : [];
          const invalidFiles = files.filter(
            (file) => file && !this.hasCompleteUploadedFileMeta(file)
          );
          return invalidFiles.length ? { field, invalidFiles } : null;
        })
        .filter(Boolean)[0];

      if (invalidFileField) {
        const invalidNames = invalidFileField.invalidFiles
          .map((file) => file.fileName || file.name)
          .filter(Boolean)
          .join("、");
        this.errorMessage = `${invalidFileField.field.label} 缺少可用的圖片網址與路徑：${invalidNames}`;
        return;
      }

      const missingFields = this.fields
        .filter((field) => field.required)
        .filter((field) => {
          const value = payload[field.key];
          if (Array.isArray(value)) {
            return value.length === 0;
          }
          return value === "" || value === null || value === undefined;
        });

      if (missingFields.length) {
        this.errorMessage = `請填寫：${missingFields.map((field) => field.label).join("、")}`;
        return;
      }

      this.errorMessage = "";
      this.fieldErrors = {};
      if (this.mode === "create") {
        this.$emit("create", payload);
        this.draft = this.createEmptyDraft();
        return;
      }

      this.$emit("update", {
        original: this.selectedItem,
        payload,
      });
    },
    // Shows an API error in the form: the message on top, field errors under each field.
    // A field matches by `field.apiField` (the API's camelCase name) or else `field.key`.
    showServerError(error) {
      this.errorMessage = api.getErrorMessage(error);
      this.fieldErrors = api.getFieldErrors(error);
    },
    fieldErrorFor(field) {
      return this.fieldErrors[field.apiField || field.key] || "";
    },
    submitDelete() {
      if (!this.selectedItem) {
        return;
      }
      this.$emit("remove", this.selectedItem);
      this.switchMode("view");
    },
  },
};
</script>

<style scoped>
.crud-fileupload-zone {
  border: 1px dashed #6c757d;
  border-radius: 6px;
  padding: 1rem;
  background: #f8f9fa;
  cursor: pointer;
}

.crud-fileupload-zone.is-dragover {
  border-color: #0d6efd;
  background: #eaf3ff;
}

.crud-fileupload-files .bg-white {
  background: #fff;
}
</style>
