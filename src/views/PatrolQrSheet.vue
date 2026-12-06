<template>
  <div class="community-admin qr-sheet-page">
    <admin-page-header class="d-print-none" title="巡邏點 QR 一覽表" description="列印後貼在各巡邏點，警衛用 APP 掃描打卡。每張 A4 排 6 個。" />

    <section class="content">
      <div class="container-fluid">
        <form class="form-row align-items-end d-print-none mb-2" @submit.prevent="load">
          <div class="col-md-3 mb-2">
            <label for="qr-line" class="small text-muted mb-1">路線</label>
            <select id="qr-line" v-model="lineId" class="form-control form-control-sm" @change="load">
              <option value="">全部啟用中的點位</option>
              <option v-for="l in lines" :key="l.id" :value="String(l.id)">{{ l.name }}</option>
            </select>
          </div>
          <div class="col mb-2 text-right">
            <router-link to="/community/patrol" class="btn btn-sm btn-default mr-1">返回巡邏</router-link>
            <button type="button" class="btn btn-sm btn-primary" :disabled="!points.length" @click="print">列印</button>
          </div>
        </form>
        <div v-if="error" class="alert alert-danger py-2 d-print-none" role="alert">{{ error }}</div>
        <p v-if="!loading && !points.length && !error" class="text-muted">沒有巡邏點。</p>

        <div v-for="(page, p) in sheets" :key="p" class="qr-page">
          <div v-for="pt in page" :key="pt.pointId" class="qr-cell" :data-qr="pt.pointCode">
            <img v-if="images[pt.pointId]" :src="images[pt.pointId]" :alt="`${pt.name} QR Code`" class="qr-img" />
            <div class="qr-name">{{ pt.name }}</div>
            <div class="qr-code">{{ pt.pointCode }}</div>
            <div v-if="pt.lines && pt.lines.length" class="qr-lines">{{ pt.lines.join('、') }}</div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import QRCode from "qrcode";
import AdminPageHeader from "../components/AdminPageHeader.vue";
import api from "../plugins/api";
import { pages } from "../utils/kpi";

export default {
  name: "PatrolQrSheet",
  components: { AdminPageHeader },
  data() {
    return { lines: [], lineId: "", points: [], images: {}, loading: false, error: "" };
  },
  computed: {
    sheets() {
      return pages(this.points, 6);
    },
  },
  created() {
    this.loadLines();
    this.load();
  },
  methods: {
    async loadLines() {
      try {
        const res = await api.getPatrolLines({ page: 1, pageSize: 1000 });
        const list = Array.isArray(res.data) ? res.data : [];
        this.lines = list.map((l) => ({ id: l.id, name: l.patrolLineName || l.name }));
      } catch (error) {
        this.lines = [];
      }
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getPatrolQrSheet(this.lineId ? { lineId: this.lineId } : {});
        this.points = Array.isArray(res.data) ? res.data : [];
        const images = {};
        await Promise.all(this.points.map(async (pt) => {
          images[pt.pointId] = await QRCode.toDataURL(String(pt.qrContent), { margin: 1, width: 240 });
        }));
        this.images = images;
        this.error = "";
      } catch (error) {
        this.points = [];
        this.error = "讀取巡邏點失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    print() {
      window.print();
    },
  },
};
</script>

<style scoped>
.qr-page { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 24px; }
.qr-cell { border: 1px dashed #c3c2b7; border-radius: 6px; padding: 12px; text-align: center; background: #fff; }
.qr-img { width: 180px; height: 180px; }
.qr-name { font-size: 1.1rem; font-weight: 600; margin-top: 6px; }
.qr-code { font-family: monospace; color: #52514e; }
.qr-lines { font-size: 0.8rem; color: #898781; }
@media print {
  .qr-page { page-break-after: always; break-after: page; gap: 6mm; margin: 0; }
  .qr-cell { height: 86mm; }
  .qr-img { width: 55mm; height: 55mm; }
}
</style>
