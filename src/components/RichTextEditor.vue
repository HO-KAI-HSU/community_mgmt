<template>
  <div :class="['rich-text-editor', { 'is-disabled': disabled, 'is-invalid': invalid }]">
    <div v-if="editor && !disabled" class="rte-toolbar" role="toolbar" aria-label="文字格式">
      <button v-for="tool in tools" :key="tool.name" type="button"
        :class="['btn btn-sm', isActive(tool) ? 'btn-secondary' : 'btn-light']"
        :title="tool.label" :aria-label="tool.label" :aria-pressed="isActive(tool)"
        @click="tool.run()">
        <i :class="tool.icon"></i><span v-if="tool.text" class="rte-text">{{ tool.text }}</span>
      </button>
      <span class="rte-divider" aria-hidden="true"></span>
      <button type="button" :class="['btn btn-sm', editor.isActive('link') ? 'btn-secondary' : 'btn-light']" title="連結" aria-label="連結" @click="setLink">
        <i class="fas fa-link"></i>
      </button>
      <button type="button" class="btn btn-sm btn-light" title="插入圖片" aria-label="插入圖片" :disabled="uploading || !uploadImage" @click="$refs.imageInput.click()">
        <i :class="uploading ? 'fas fa-spinner fa-spin' : 'fas fa-image'"></i>
      </button>
      <input ref="imageInput" type="file" class="d-none" accept="image/jpeg,image/png,image/webp" @change="onImagePicked" />
    </div>
    <editor-content :editor="editor" class="rte-content" />
    <div class="rte-footer small text-muted d-flex justify-content-between">
      <span>{{ uploadError }}</span>
      <span>{{ characterCount.toLocaleString() }} / {{ maxLength.toLocaleString() }}</span>
    </div>
  </div>
</template>

<script>
// Rich text editor (TipTap) limited to what the backend keeps:
// p br strong em u s h2–h4 ul ol li blockquote a img.
// v-model is HTML. uploadImage(file) must resolve to the image URL to insert.
import { Editor, EditorContent } from "@tiptap/vue-3";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";

export default {
  name: "RichTextEditor",
  components: { EditorContent },
  props: {
    modelValue: { type: String, default: "" },
    disabled: { type: Boolean, default: false },
    invalid: { type: Boolean, default: false },
    maxLength: { type: Number, default: 50000 },
    uploadImage: { type: Function, default: null },
    ariaLabel: { type: String, default: "內文" },
  },
  emits: ["update:modelValue"],
  data() {
    return { editor: null, uploading: false, uploadError: "" };
  },
  computed: {
    characterCount() {
      return (this.modelValue || "").length;
    },
    tools() {
      const e = this.editor;
      const chain = () => e.chain().focus();
      return [
        { name: "bold", label: "粗體", icon: "fas fa-bold", run: () => chain().toggleBold().run() },
        { name: "italic", label: "斜體", icon: "fas fa-italic", run: () => chain().toggleItalic().run() },
        { name: "underline", label: "底線", icon: "fas fa-underline", run: () => chain().toggleUnderline().run() },
        { name: "strike", label: "刪除線", icon: "fas fa-strikethrough", run: () => chain().toggleStrike().run() },
        { name: "heading", attrs: { level: 2 }, label: "大標題", text: "H2", run: () => chain().toggleHeading({ level: 2 }).run() },
        { name: "heading", attrs: { level: 3 }, label: "小標題", text: "H3", run: () => chain().toggleHeading({ level: 3 }).run() },
        { name: "bulletList", label: "項目清單", icon: "fas fa-list-ul", run: () => chain().toggleBulletList().run() },
        { name: "orderedList", label: "編號清單", icon: "fas fa-list-ol", run: () => chain().toggleOrderedList().run() },
        { name: "blockquote", label: "引言", icon: "fas fa-quote-right", run: () => chain().toggleBlockquote().run() },
      ];
    },
  },
  watch: {
    modelValue(value) {
      if (this.editor && value !== this.editor.getHTML()) {
        this.editor.commands.setContent(value || "", false);
      }
    },
    disabled(value) {
      if (this.editor) {
        this.editor.setEditable(!value);
      }
    },
  },
  mounted() {
    this.editor = new Editor({
      content: this.modelValue || "",
      editable: !this.disabled,
      extensions: [
        StarterKit.configure({
          heading: { levels: [2, 3, 4] },
          code: false,
          codeBlock: false,
          horizontalRule: false,
        }),
        Underline,
        Link.configure({ openOnClick: false, protocols: ["mailto"], HTMLAttributes: { target: "_blank", rel: "noopener" } }),
        Image.configure({ inline: false, allowBase64: false }),
      ],
      editorProps: {
        attributes: { "aria-label": this.ariaLabel, "aria-multiline": "true", role: "textbox" },
      },
      onUpdate: ({ editor }) => {
        this.$emit("update:modelValue", editor.getHTML());
      },
    });
  },
  beforeUnmount() {
    if (this.editor) {
      this.editor.destroy();
    }
  },
  methods: {
    isActive(tool) {
      return this.editor ? this.editor.isActive(tool.name, tool.attrs) : false;
    },
    setLink() {
      const previous = this.editor.getAttributes("link").href || "";
      const url = window.prompt("連結網址（http://、https:// 或 mailto:；留空可移除連結）", previous);
      if (url === null) {
        return;
      }
      const chain = this.editor.chain().focus().extendMarkRange("link");
      if (!url.trim()) {
        chain.unsetLink().run();
        return;
      }
      if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) {
        this.uploadError = "連結需以 http://、https:// 或 mailto: 開頭";
        return;
      }
      this.uploadError = "";
      chain.setLink({ href: url.trim() }).run();
    },
    async onImagePicked(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file || !this.uploadImage) {
        return;
      }
      this.uploading = true;
      this.uploadError = "";
      try {
        const src = await this.uploadImage(file);
        if (src) {
          this.editor.chain().focus().setImage({ src, alt: file.name }).run();
        }
      } catch (error) {
        this.uploadError = (error && error.message) || "圖片上傳失敗";
      } finally {
        this.uploading = false;
      }
    },
  },
};
</script>

<style scoped>
.rich-text-editor {
  border: 1px solid #ced4da;
  border-radius: 0.25rem;
  background: #fff;
}
.rich-text-editor.is-invalid {
  border-color: #dc3545;
}
.rich-text-editor.is-disabled {
  background: #e9ecef;
}
.rte-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px;
  border-bottom: 1px solid #dee2e6;
  background: #f8f9fa;
}
.rte-text {
  font-weight: 600;
  font-size: 0.8rem;
}
.rte-divider {
  width: 1px;
  background: #dee2e6;
  margin: 0 4px;
}
.rte-content :deep(.ProseMirror) {
  min-height: 240px;
  padding: 10px 12px;
  outline: none;
}
.rte-content :deep(.ProseMirror img) {
  max-width: 100%;
  height: auto;
}
.rte-content :deep(.ProseMirror img.ProseMirror-selectednode) {
  outline: 2px solid #007bff;
}
.rte-content :deep(.ProseMirror blockquote) {
  border-left: 3px solid #ced4da;
  padding-left: 10px;
  color: #6c757d;
}
.rte-content :deep(.ProseMirror:focus-visible) {
  box-shadow: inset 0 0 0 2px rgba(0, 123, 255, 0.35);
}
.rte-footer {
  padding: 2px 8px;
  border-top: 1px solid #f1f1f1;
}
</style>
