<template>
  <pre v-if="text" class="json-block mb-0">{{ text }}</pre>
  <span v-else class="text-muted">{{ emptyText }}</span>
</template>

<script>
// Pretty-prints a JSON value; strings (e.g. truncated bodies) are shown as-is.
export default {
  name: "JsonBlock",
  props: {
    value: { type: [Object, Array, String, Number, Boolean], default: null },
    emptyText: { type: String, default: "—" },
  },
  computed: {
    text() {
      if (this.value === null || this.value === undefined || this.value === "") {
        return "";
      }
      if (typeof this.value === "string") {
        return this.value;
      }
      return JSON.stringify(this.value, null, 2);
    },
  },
};
</script>

<style scoped>
.json-block {
  background: #f4f6f9;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 0.8rem;
  max-height: 320px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
