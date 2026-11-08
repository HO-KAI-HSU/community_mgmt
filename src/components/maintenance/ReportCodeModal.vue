<template>
  <app-modal :show="show" title="廠商回報 QR Code" @close="close">
    <div class="text-center">
      <template v-if="result">
        <div ref="printArea" class="print-area">
          <div class="font-weight-bold mb-1">{{ plan.name }}</div>
          <div v-if="plan.vendor" class="small text-muted mb-2">{{ plan.vendor.name }}</div>
          <img :src="qrDataUrl" alt="廠商回報 QR Code" class="qr-image" />
          <div class="small mt-2">有效至 {{ result.validUntil }}</div>
          <div class="small text-muted text-break">{{ result.reportUrl }}</div>
        </div>
        <div class="alert alert-warning py-2 mt-3 small text-left mb-0">
          這個 QR Code 只顯示這一次，關閉後無法再查看。請先列印或下載；之後要再產生，舊的會立即失效。
        </div>
      </template>
      <template v-else>
        <p v-if="plan && plan.hasReportCode" class="mb-2">這個計畫已有回報碼。重新產生後，<strong>舊的 QR Code 立即失效</strong>。</p>
        <p v-else class="mb-2">產生後，廠商用手機掃描即可回報保養結果，不需登入。</p>
        <p class="small text-muted mb-0">回報碼有效至計畫結束日。</p>
      </template>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </div>
    <template #footer>
      <button v-if="!result && plan && plan.hasReportCode" type="button" class="btn btn-outline-danger mr-auto" :disabled="busy" @click="disable">停用回報碼</button>
      <button type="button" class="btn btn-default" @click="close">關閉</button>
      <template v-if="result">
        <button type="button" class="btn btn-outline-primary" @click="download">下載 PNG</button>
        <button type="button" class="btn btn-primary" @click="print">列印</button>
      </template>
      <button v-else type="button" class="btn btn-primary" :disabled="busy" @click="generate">{{ plan && plan.hasReportCode ? '重新產生' : '產生 QR Code' }}</button>
    </template>
  </app-modal>
</template>

<script>
import QRCode from "qrcode";
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";

export default {
  name: "ReportCodeModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    plan: { type: Object, default: null },
  },
  emits: ["close", "changed"],
  data() {
    return { result: null, qrDataUrl: "", busy: false, errorMessage: "" };
  },
  watch: {
    show(value) {
      if (value) {
        this.result = null;
        this.qrDataUrl = "";
        this.errorMessage = "";
      }
    },
  },
  methods: {
    close() {
      if (this.result && !window.confirm("關閉後無法再查看這個 QR Code，確定已列印或下載了嗎？")) {
        return;
      }
      this.$emit("close");
    },
    async generate() {
      this.busy = true;
      this.errorMessage = "";
      try {
        const res = await api.createMaintenanceReportCode(this.plan.planUid);
        this.result = res.data;
        this.qrDataUrl = await QRCode.toDataURL(res.data.reportUrl, { width: 320, margin: 2, errorCorrectionLevel: "M" });
        this.$emit("changed");
      } catch (error) {
        this.errorMessage = "產生失敗：" + api.getErrorMessage(error);
      } finally {
        this.busy = false;
      }
    },
    disable() {
      confirm("確定要停用回報碼嗎？廠商將無法再掃碼回報。", async () => {
        this.busy = true;
        try {
          await api.disableMaintenanceReportCode(this.plan.planUid);
          this.$emit("changed");
          this.$emit("close");
        } catch (error) {
          this.errorMessage = "停用失敗：" + api.getErrorMessage(error);
        } finally {
          this.busy = false;
        }
      });
    },
    download() {
      const link = document.createElement("a");
      link.href = this.qrDataUrl;
      link.download = `${this.plan.name}-廠商回報QR.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    },
    print() {
      const win = window.open("", "_blank", "width=480,height=640");
      if (!win) {
        this.errorMessage = "瀏覽器擋下了列印視窗，請允許彈出視窗後再試，或改用下載 PNG。";
        return;
      }
      const title = String(this.plan.name).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title} 廠商回報 QR Code</title>
        <style>body{font-family:sans-serif;text-align:center;padding:24px}img{width:320px;height:320px}</style></head>
        <body>${this.$refs.printArea.innerHTML}<script>window.onload=function(){window.print();}<\/script></body></html>`);
      win.document.close();
    },
  },
};
</script>

<style scoped>
.qr-image {
  width: 240px;
  height: 240px;
}
</style>
