<template>
  <div>
    <div class="d-flex align-items-center mb-2">
      <button
        v-if="!disabled"
        type="button"
        class="btn btn-sm btn-outline-primary mr-2"
        :disabled="uploading || modelValue.length >= max"
        @click="$refs.input.click()"
      >
        <i :class="uploading ? 'fas fa-spinner fa-spin' : 'fas fa-upload'"></i> 上傳
      </button>
      <span class="small text-muted">{{ hint }}（{{ modelValue.length }}/{{ max }}）</span>
      <input ref="input" type="file" class="d-none" multiple :accept="accept" @change="onPicked" />
    </div>
    <div v-if="error" class="text-danger small mb-2" role="alert">{{ error }}</div>
    <ul v-if="modelValue.length" :class="['list-unstyled mb-0', kind === 'image' ? 'image-grid' : '']">
      <li v-for="(file, index) in modelValue" :key="file.fileKey" :class="kind === 'image' ? 'image-item' : 'file-item d-flex align-items-center'">
        <template v-if="kind === 'image'">
          <img :src="resolve(file.url)" :alt="file.fileName" />
          <span v-if="index === 0" class="badge badge-primary cover-badge">封面</span>
        </template>
        <a v-else :href="resolve(file.url)" target="_blank" rel="noopener" class="mr-auto text-truncate">
          <i class="fas fa-paperclip mr-1"></i>{{ file.fileName }}
        </a>
        <div v-if="!disabled" class="item-actions">
          <button type="button" class="btn btn-xs btn-light" :disabled="index === 0" :aria-label="`${file.fileName} 往前`" @click="move(index, -1)">‹</button>
          <button type="button" class="btn btn-xs btn-light" :disabled="index === modelValue.length - 1" :aria-label="`${file.fileName} 往後`" @click="move(index, 1)">›</button>
          <button type="button" class="btn btn-xs btn-light text-danger" :aria-label="`移除 ${file.fileName}`" @click="remove(index)">×</button>
        </div>
      </li>
    </ul>
  </div>
</template>

<script>
// Gallery images or attachments of an announcement. v-model: [{ fileKey, fileName, url }]
// Order matters (seq); the first image is the cover.
import api from "../plugins/api";

const MAX_BYTES = 10 * 1024 * 1024;

export default {
  name: "AnnouncementFileList",
  props: {
    modelValue: { type: Array, default: () => [] },
    kind: { type: String, default: "image" }, // "image" | "attachment"
    max: { type: Number, default: 5 },
    disabled: { type: Boolean, default: false },
  },
  emits: ["update:modelValue"],
  data() {
    return { uploading: false, error: "" };
  },
  computed: {
    accept() {
      return this.kind === "image"
        ? "image/jpeg,image/png,image/webp"
        : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png";
    },
    hint() {
      return this.kind === "image" ? "jpg、png、webp，每張 10 MB 內，第一張為封面" : "pdf、Office、jpg、png，每個 10 MB 內";
    },
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    async onPicked(event) {
      const files = Array.from(event.target.files || []);
      event.target.value = "";
      if (!files.length) {
        return;
      }
      this.error = "";
      const room = this.max - this.modelValue.length;
      if (files.length > room) {
        this.error = `最多 ${this.max} 個，還可以再加 ${room} 個`;
        return;
      }
      const tooBig = files.find((file) => file.size > MAX_BYTES);
      if (tooBig) {
        this.error = `「${tooBig.name}」超過 10 MB`;
        return;
      }
      this.uploading = true;
      try {
        const res = await api.uploadAnnouncementFiles(this.kind, files);
        const uploaded = (Array.isArray(res.data) ? res.data : []).map((f) => ({ fileKey: f.fileKey, fileName: f.fileName, url: f.url }));
        this.$emit("update:modelValue", [...this.modelValue, ...uploaded]);
      } catch (error) {
        this.error = "上傳失敗：" + api.getErrorMessage(error);
      } finally {
        this.uploading = false;
      }
    },
    move(index, offset) {
      const list = [...this.modelValue];
      const [item] = list.splice(index, 1);
      list.splice(index + offset, 0, item);
      this.$emit("update:modelValue", list);
    },
    remove(index) {
      const list = [...this.modelValue];
      list.splice(index, 1);
      this.$emit("update:modelValue", list);
    },
  },
};
</script>

<style scoped>
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.image-item {
  position: relative;
  width: 140px;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 4px;
  background: #fff;
}
.image-item img {
  width: 100%;
  height: 90px;
  object-fit: cover;
  border-radius: 2px;
}
.cover-badge {
  position: absolute;
  top: 6px;
  left: 6px;
}
.image-item .item-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
}
.file-item {
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 4px 8px;
  margin-bottom: 4px;
  background: #fff;
}
.file-item .item-actions {
  white-space: nowrap;
}
</style>
