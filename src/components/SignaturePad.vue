<template>
  <div class="signature-pad">
    <canvas
      ref="canvas"
      :width="width"
      :height="height"
      role="img"
      :aria-label="empty ? '簽名區（空白）' : '簽名區（已簽名）'"
      @pointerdown="start"
      @pointermove="draw"
      @pointerup="stop"
      @pointerleave="stop"
      @pointercancel="stop"
    ></canvas>
    <div class="d-flex justify-content-between align-items-center mt-1">
      <span class="small text-muted">{{ empty ? '請在框內簽名' : '已簽名' }}</span>
      <button type="button" class="btn btn-link btn-sm p-0" :disabled="empty" @click="clear">清除重簽</button>
    </div>
  </div>
</template>

<script>
// Mouse / pen / touch signature. Call toBlob() to get a PNG.
export default {
  name: "SignaturePad",
  props: {
    width: { type: Number, default: 460 },
    height: { type: Number, default: 180 },
  },
  emits: ["change"],
  data() {
    return { empty: true, drawing: false };
  },
  mounted() {
    this.clear();
  },
  methods: {
    context() {
      const ctx = this.$refs.canvas.getContext("2d");
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#111";
      return ctx;
    },
    point(event) {
      const rect = this.$refs.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) * this.width) / rect.width,
        y: ((event.clientY - rect.top) * this.height) / rect.height,
      };
    },
    start(event) {
      event.preventDefault();
      this.$refs.canvas.setPointerCapture && this.$refs.canvas.setPointerCapture(event.pointerId);
      this.drawing = true;
      const ctx = this.context();
      const p = this.point(event);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 0.1, p.y + 0.1);
      ctx.stroke();
      this.markDrawn();
    },
    draw(event) {
      if (!this.drawing) {
        return;
      }
      const ctx = this.context();
      const p = this.point(event);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    },
    stop() {
      this.drawing = false;
    },
    markDrawn() {
      if (this.empty) {
        this.empty = false;
        this.$emit("change", false);
      }
    },
    clear() {
      const ctx = this.$refs.canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, this.width, this.height);
      this.empty = true;
      this.$emit("change", true);
    },
    isEmpty() {
      return this.empty;
    },
    toBlob() {
      return new Promise((resolve, reject) => {
        this.$refs.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("無法產生簽名圖檔"))), "image/png");
      });
    },
  },
};
</script>

<style scoped>
.signature-pad canvas {
  width: 100%;
  max-width: 460px;
  aspect-ratio: 460 / 180;
  border: 1px dashed #adb5bd;
  border-radius: 4px;
  background: #fff;
  touch-action: none;
  cursor: crosshair;
}
</style>
