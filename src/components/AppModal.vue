<template>
  <teleport to="body">
    <div v-if="show">
      <div
        class="modal fade show d-block"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @keydown.esc="close"
      >
        <!-- Scrollable: the body scrolls and the header and footer (save buttons) stay on screen.
             The page never gets body.modal-open, so the .modal itself can't scroll. -->
        <div :class="['modal-dialog', 'modal-dialog-centered', 'modal-dialog-scrollable', size ? `modal-${size}` : '']" role="document">
          <div class="modal-content">
            <div class="modal-header">
              <h5 :id="titleId" class="modal-title">{{ title }}</h5>
              <button type="button" class="close" aria-label="關閉" @click="close">
                <span aria-hidden="true">&times;</span>
              </button>
            </div>
            <div class="modal-body">
              <slot />
            </div>
            <div v-if="$slots.footer" class="modal-footer">
              <slot name="footer" />
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </div>
  </teleport>
</template>

<script>
// Simple Vue-controlled modal: <app-modal :show="open" title="..." @close="open = false">
let modalCount = 0;

export default {
  name: "AppModal",
  props: {
    show: { type: Boolean, default: false },
    title: { type: String, default: "" },
    size: { type: String, default: "" }, // "sm" | "lg" | "xl"
  },
  emits: ["close"],
  data() {
    modalCount += 1;
    return { titleId: `app-modal-title-${modalCount}` };
  },
  methods: {
    close() {
      this.$emit("close");
    },
  },
};
</script>
