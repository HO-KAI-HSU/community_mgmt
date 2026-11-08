<template>
  <div class="form-group">
    <label :for="inputId">{{ label }}</label>
    <div class="d-flex align-items-center flex-wrap">
      <a v-if="modelValue" :href="resolve(modelValue.url)" target="_blank" rel="noopener" class="mr-2">{{ modelValue.fileName }}</a>
      <span v-else class="text-muted mr-2">未上傳</span>
      <label class="btn btn-sm btn-outline-primary mb-0 mr-2" :for="inputId">{{ uploading ? '上傳中…' : modelValue ? '更換' : '上傳' }}</label>
      <button v-if="modelValue" type="button" class="btn btn-sm btn-link text-danger p-0" @click="$emit('update:modelValue', null)">移除</button>
      <input :id="inputId" type="file" class="d-none" :accept="accept" @change="onPick" />
    </div>
    <div v-if="error" class="text-danger small" role="alert">{{ error }}</div>
    <small v-else class="form-text text-muted">{{ hint }}</small>
  </div>
</template>

<script>
// One attachment. v-model: { fileKey?, fileName, url } | null.
// A new upload sets fileKey; removing sets null. upload(file) is the API call (one file -> one object).
import api from "../plugins/api";

export default {
  name: "FileField",
  props: {
    modelValue: { type: Object, default: null },
    inputId: { type: String, required: true },
    upload: { type: Function, required: true },
    label: { type: String, default: "檔案" },
    accept: { type: String, default: ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx" },
    hint: { type: String, default: "pdf、圖片或 Office 檔" },
  },
  emits: ["update:modelValue"],
  data() {
    return { uploading: false, error: "" };
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    async onPick(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      this.uploading = true;
      this.error = "";
      try {
        const res = await this.upload(file);
        const uploaded = Array.isArray(res.data) ? res.data[0] : res.data;
        this.$emit("update:modelValue", { fileKey: uploaded.fileKey, fileName: uploaded.fileName, url: uploaded.url });
      } catch (error) {
        this.error = "上傳失敗：" + api.getErrorMessage(error);
      } finally {
        this.uploading = false;
      }
    },
  },
};

// fileKey / fileName for a PATCH or POST body: a new upload sends both, a removed file sends "",
// and an unchanged file sends nothing (returns {}).
export function fileFields(original, current) {
  if (current && current.fileKey) return { fileKey: current.fileKey, fileName: current.fileName };
  if (!current && original) return { fileKey: "" };
  return {};
}
</script>
