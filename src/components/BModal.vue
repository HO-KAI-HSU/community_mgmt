<template>
  <teleport to="body">
    <div v-if="visible">
      <div
        class="modal fade show"
        style="display: block"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        @click.self="handleCancel"
      >
        <div class="modal-dialog modal-dialog-scrollable" role="document">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ title }}</h5>
              <button type="button" class="close" aria-label="Close" @click="handleCancel">
                <span aria-hidden="true">&times;</span>
              </button>
            </div>
            <div class="modal-body">
              <slot />
            </div>
            <div class="modal-footer">
              <button
                v-if="!okOnly"
                type="button"
                class="btn btn-secondary"
                @click="handleCancel"
              >
                {{ cancelTitle }}
              </button>
              <button type="button" class="btn btn-primary" @click="handleOk">
                {{ okTitle }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </div>
  </teleport>
</template>

<script>
import modalService from "../plugins/modal-service";

export default {
  name: "BModal",
  props: {
    id: {
      type: String,
      default: "",
    },
    title: {
      type: String,
      default: "",
    },
    okTitle: {
      type: String,
      default: "確定",
    },
    cancelTitle: {
      type: String,
      default: "取消",
    },
    okOnly: {
      type: Boolean,
      default: false,
    },
  },
  emits: ["ok", "cancel", "shown", "hidden"],
  data() {
    return {
      visible: false,
    };
  },
  mounted() {
    if (this.id) {
      modalService.register(this.id, this);
    }
  },
  beforeUnmount() {
    if (this.id) {
      modalService.unregister(this.id, this);
    }
    this.cleanupBodyState();
  },
  methods: {
    show() {
      if (this.visible) {
        return;
      }
      this.visible = true;
      document.body.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      this.$emit("shown");
    },
    hide() {
      if (!this.visible) {
        return;
      }
      this.visible = false;
      this.cleanupBodyState();
      this.$emit("hidden");
    },
    cleanupBodyState() {
      if (!document.querySelector(".modal.show")) {
        document.body.classList.remove("modal-open");
        document.body.style.removeProperty("overflow");
        document.body.style.removeProperty("padding-right");
      }
    },
    handleCancel() {
      this.$emit("cancel");
      this.hide();
    },
    handleOk() {
      const event = {
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
      };

      this.$emit("ok", event);

      if (!event.defaultPrevented) {
        this.hide();
      }
    },
  },
};
</script>
