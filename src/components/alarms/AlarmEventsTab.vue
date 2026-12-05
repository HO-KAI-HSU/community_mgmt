<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-2 mb-2">
        <label for="al-status" class="small text-muted mb-1">狀態</label>
        <select id="al-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
          <option value="unresolved">未結</option>
          <option value="open">未處理</option>
          <option value="acknowledged">已確認</option>
          <option value="resolved">已結案</option>
          <option value="">全部</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="al-level" class="small text-muted mb-1">等級</label>
        <select id="al-level" v-model="filters.level" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option value="3,4">L3 以上</option>
          <option v-for="l in [4, 3, 2, 1]" :key="l" :value="String(l)">{{ levelText(l) }}</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="al-from" class="small text-muted mb-1">發生期間</label>
        <div class="d-flex align-items-center">
          <input id="al-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
          <span class="mx-1">~</span>
          <input id="al-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
        </div>
      </div>
      <div class="col-md-2 mb-2">
        <label for="al-category" class="small text-muted mb-1">類別</label>
        <select id="al-category" v-model="filters.category" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="al-keyword" class="small text-muted mb-1">關鍵字</label>
        <div class="input-group input-group-sm">
          <input id="al-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="訊息、點位、設備、位置" />
          <div class="input-group-append"><button type="submit" class="btn btn-default">搜尋</button></div>
        </div>
      </div>
      <div class="col-12 mb-2 text-right">
        <button v-if="$can('alarm:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出</button>
        <button v-if="$can('alarm:edit')" type="button" class="btn btn-sm btn-success" @click="formOpen = true">+ 人工登錄</button>
      </div>
    </form>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
    <div v-if="actionError" class="alert alert-warning py-2" role="alert">{{ actionError }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">等級</th>
            <th scope="col">發生時間</th>
            <th scope="col">點位</th>
            <th scope="col">訊息</th>
            <th scope="col" class="text-right">次數</th>
            <th scope="col">狀態</th>
            <th scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有告警' }}</td>
          </tr>
          <tr v-for="a in items" :key="a.id" :data-alarm-id="a.id">
            <td><span :class="['badge', levelBadges[a.level]]">L{{ a.level }}</span></td>
            <td class="text-nowrap">{{ fmt(a.occurredAt) }}</td>
            <td>
              {{ pointText(a) }}
              <span v-if="!a.source" class="badge badge-light ml-1">人工登錄</span>
            </td>
            <td>
              {{ a.message }}<span v-if="a.value" class="text-muted">（{{ a.value }}{{ a.unit ? ` ${a.unit}` : '' }}）</span>
              <div v-if="a.handlingNote" class="small text-muted text-truncate note-cell" :title="a.handlingNote">{{ a.handlingNote }}</div>
            </td>
            <td class="text-right">{{ a.occurrences }}</td>
            <td><span :class="['badge', statusBadge(a)]">{{ statusText(a) }}</span></td>
            <td class="text-right text-nowrap">
              <template v-if="$can('alarm:edit')">
                <button v-if="canAcknowledge(a)" type="button" class="btn btn-xs btn-warning mr-1" :disabled="busy" @click="acknowledge(a)">確認</button>
                <button v-if="canResolve(a)" type="button" class="btn btn-xs btn-success mr-1" @click="openDetail(a)">結案…</button>
              </template>
              <button type="button" class="btn btn-xs btn-default" @click="openDetail(a)">查看</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <alarm-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
    <alarm-detail-modal :show="detailId !== null" :alarm-id="detailId" @close="closeDetail" @changed="changed" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import AlarmFormModal from "./AlarmFormModal.vue";
import AlarmDetailModal from "./AlarmDetailModal.vue";
import api from "../../plugins/api";
import alarmSummary from "../../stores/alarmSummary";
import { formatTaipeiDateTime } from "../../utils/datetime";
import { LEVEL_BADGES, levelText, statusText, statusBadge, canAcknowledge, canResolve, pointText } from "../../utils/alarms";

export default {
  name: "AlarmEventsTab",
  components: { AdminPagination, AlarmFormModal, AlarmDetailModal },
  props: {
    // Alarm to open on load (from ?id=, e.g. the home banner).
    openId: { type: [Number, String], default: null },
  },
  emits: ["detail"],
  data() {
    return {
      levelBadges: LEVEL_BADGES,
      filters: { status: "unresolved", level: "", from: "", to: "", category: "", keyword: "" },
      categories: [],
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      actionError: "",
      busy: false,
      formOpen: false,
      detailId: null,
    };
  },
  watch: {
    openId: {
      immediate: true,
      handler(id) {
        this.detailId = id ? Number(id) : null;
      },
    },
  },
  created() {
    this.load();
    this.loadCategories();
  },
  methods: {
    levelText,
    statusText,
    statusBadge,
    canAcknowledge,
    canResolve,
    pointText,
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    params() {
      const params = { status: this.filters.status, page: this.page, pageSize: this.pageSize };
      ["level", "from", "to", "category", "keyword"].forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getAlarms(this.params());
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取告警失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async loadCategories() {
      try {
        const res = await api.getAlarmPointCategories();
        this.categories = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.categories = [];
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    // From the points tab: that point's unresolved alarms.
    showPoint(point) {
      this.filters = { status: "unresolved", level: "", from: "", to: "", category: "", keyword: point.pointCode };
      this.search();
    },
    async exportList() {
      const params = this.params();
      delete params.page;
      delete params.pageSize;
      try {
        await api.exportAlarms(params);
      } catch (error) {
        this.actionError = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
    async acknowledge(alarm) {
      this.busy = true;
      this.actionError = "";
      try {
        await api.acknowledgeAlarm(alarm.id);
      } catch (error) {
        this.actionError = api.getErrorMessage(error);
      } finally {
        this.busy = false;
        this.changed();
      }
    },
    openDetail(alarm) {
      this.detailId = alarm.id;
      this.$emit("detail", alarm.id);
    },
    closeDetail() {
      this.detailId = null;
      this.$emit("detail", null);
    },
    changed() {
      this.load();
      alarmSummary.refresh();
    },
    afterCreate(alarm) {
      this.formOpen = false;
      this.changed();
      if (alarm) this.openDetail(alarm);
    },
  },
};
</script>

<style scoped>
.note-cell { max-width: 280px; }
</style>
