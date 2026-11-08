<template>
  <div class="community-admin">
    <admin-page-header :title="plan ? plan.name : '維養計畫'" active-label="維養計畫" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="plan">
          <div class="d-flex flex-wrap align-items-center mb-3">
            <router-link to="/maintenance-plans" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span :class="['badge mr-2 mb-1', active ? 'badge-success' : 'badge-secondary']">{{ plan.statusName || plan.status }}</span>
            <span class="text-muted small mr-3 mb-1">
              {{ plan.vendor ? plan.vendor.name : '未指定廠商' }}・{{ plan.startDate }} ~ {{ plan.endDate }}・預算 {{ money(plan.estimatedCost) }}
            </span>
            <div v-if="canEdit" class="ml-auto">
              <button type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="formOpen = true">編輯</button>
              <button type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="qrOpen = true"><i class="fas fa-qrcode"></i> 廠商回報 QR</button>
              <button type="button" class="btn btn-sm btn-outline-danger mb-1" @click="endPlan">提前結束</button>
            </div>
          </div>

          <div class="row">
            <div v-for="card in statCards" :key="card.label" class="col-md-3 col-6 mb-3">
              <div class="metric-card">
                <div class="metric-label">{{ card.label }}</div>
                <div :class="['metric-value', card.className]">{{ card.value }}</div>
              </div>
            </div>
          </div>

          <div class="card card-primary card-outline card-outline-tabs">
            <div class="card-header p-0 border-bottom-0">
              <ul class="nav nav-tabs" role="tablist">
                <li v-for="(label, key) in tabs" :key="key" class="nav-item">
                  <a :class="['nav-link', { active: tab === key }]" href="#" role="tab" :aria-selected="tab === key" @click.prevent="tab = key">{{ label }}</a>
                </li>
              </ul>
            </div>
            <div class="card-body">
              <!-- Items -->
              <div v-show="tab === 'items'">
                <div v-if="canEdit" class="text-right mb-2">
                  <button type="button" class="btn btn-sm btn-success" @click="addOpen = true">+ 加入項目</button>
                </div>
                <div class="table-responsive">
                  <table class="table table-sm table-hover mb-0">
                    <thead>
                      <tr>
                        <th scope="col">類別</th>
                        <th scope="col">項目</th>
                        <th scope="col">週期</th>
                        <th scope="col" class="text-right">應檢</th>
                        <th scope="col" class="text-right">已檢</th>
                        <th scope="col">下次預定</th>
                        <th scope="col">最後保養</th>
                        <th scope="col" class="text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-if="!(plan.items || []).length"><td colspan="8" class="text-center text-muted py-3">尚未加入項目</td></tr>
                      <tr v-for="item in plan.items" :key="item.id">
                        <td>{{ item.categoryName || '—' }}</td>
                        <td>
                          {{ item.title }}
                          <router-link v-if="item.asset" :to="`/community/assets/${item.asset.assetUid}`" class="small ml-1">{{ item.asset.assetNo }}</router-link>
                          <span v-else-if="item.assetCategory" class="badge badge-light ml-1">整個類別</span>
                        </td>
                        <td class="text-nowrap">{{ freq(item) }}</td>
                        <td class="text-right">{{ item.expectedCount }}</td>
                        <td class="text-right">{{ item.doneCount }}<span v-if="item.overdueCount" class="text-danger small ml-1">逾期 {{ item.overdueCount }}</span></td>
                        <td :class="{ 'text-danger': item.overdueCount }">{{ item.nextDueDate || '—' }}</td>
                        <td>{{ item.lastPerformedOn || '—' }}</td>
                        <td class="text-right text-nowrap">
                          <button v-if="canRecord" type="button" class="btn btn-xs btn-default mr-1" @click="openRecord(item)">代登</button>
                          <template v-if="canEdit">
                            <button type="button" class="btn btn-xs btn-default mr-1" @click="openItemEdit(item)">編輯</button>
                            <button type="button" class="btn btn-xs btn-outline-danger" @click="removeItem(item)">刪除</button>
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Schedule calendar -->
              <div v-if="opened.calendar" v-show="tab === 'calendar'">
                <div class="d-flex align-items-center mb-2">
                  <button type="button" class="btn btn-sm btn-default" aria-label="上個月" @click="shiftMonth(-1)">‹</button>
                  <span class="mx-3 font-weight-bold" aria-live="polite">{{ year }} 年 {{ month }} 月</span>
                  <button type="button" class="btn btn-sm btn-default" aria-label="下個月" @click="shiftMonth(1)">›</button>
                  <span class="ml-auto small">
                    <span v-for="(label, value) in scheduleLabels" :key="value" :class="['badge ml-1', scheduleBadges[value]]">{{ label }}</span>
                  </span>
                </div>
                <div v-if="scheduleError" class="alert alert-danger py-2" role="alert">{{ scheduleError }}</div>
                <div class="table-responsive">
                  <table class="table table-bordered schedule-table mb-0">
                    <thead><tr><th v-for="d in weekdayNames" :key="d" scope="col" class="text-center">{{ d }}</th></tr></thead>
                    <tbody>
                      <tr v-for="(week, w) in grid.weeks" :key="w">
                        <td v-for="day in week" :key="day" :class="['schedule-cell', { 'other-month': !day.startsWith(grid.monthPrefix), 'is-today': day === today }]">
                          <div class="day-number">{{ Number(day.slice(8)) }}</div>
                          <button
                            v-for="s in schedulesOn(day)"
                            :key="s.id"
                            type="button"
                            :class="['schedule-chip badge', scheduleBadges[s.status]]"
                            :title="`${s.title}・${s.statusName || scheduleLabels[s.status]}`"
                            @click="openSchedule(s)"
                          >{{ s.title }}</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Records -->
              <div v-if="opened.records" v-show="tab === 'records'">
                <div class="d-flex justify-content-end mb-2">
                  <button v-if="$can('maintenance:export')" type="button" class="btn btn-sm btn-default" @click="exportRecords">匯出 Excel</button>
                </div>
                <div class="table-responsive">
                  <table class="table table-sm mb-2">
                    <thead>
                      <tr><th scope="col">保養日</th><th scope="col">項目</th><th scope="col">結果</th><th scope="col">說明</th><th scope="col">回報人</th><th scope="col">照片</th></tr>
                    </thead>
                    <tbody>
                      <tr v-if="!records.length"><td colspan="6" class="text-center text-muted py-3">尚無紀錄</td></tr>
                      <tr v-for="r in records" :key="r.id">
                        <td class="text-nowrap">{{ r.performedOn }}<span v-if="r.dueDate && r.dueDate !== r.performedOn" class="small text-muted d-block">預定 {{ r.dueDate }}</span></td>
                        <td>{{ r.title }}</td>
                        <td><span :class="['badge', r.result === 'abnormal' ? 'badge-danger' : 'badge-success']">{{ r.resultName || resultLabels[r.result] }}</span></td>
                        <td class="text-pre-wrap">{{ r.note || '' }}</td>
                        <td class="small">{{ r.reporterName }}<span class="text-muted d-block">{{ r.reporterType === 'vendor' ? '廠商回報' : '物管代登' }}{{ r.reporterPhone ? '・' + r.reporterPhone : '' }}</span></td>
                        <td>
                          <a v-for="(photo, i) in r.photos" :key="i" :href="resolve(photo.url)" target="_blank" rel="noopener" class="mr-1">
                            <img :src="resolve(photo.url)" :alt="`照片 ${i + 1}`" class="record-thumb" />
                          </a>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <admin-pagination v-model:page="recordPage" v-model:page-size="recordPageSize" :total="recordTotal" @change="loadRecords" />
              </div>
            </div>
          </div>
        </template>
      </div>
    </section>

    <plan-form-modal :show="formOpen" :plan="plan" @close="formOpen = false" @saved="afterSave" />
    <item-add-modal :show="addOpen" :plan-uid="plan ? plan.planUid : ''" :existing-asset-uids="existingAssetUids" @close="addOpen = false" @saved="afterSave" />
    <record-modal :show="record.open" :item="record.item" :due-date="record.dueDate" :plan-start-date="plan ? plan.startDate : ''" @close="record.open = false" @saved="afterRecord" />
    <report-code-modal :show="qrOpen" :plan="plan" @close="qrOpen = false" @changed="load" />

    <app-modal :show="itemEdit.open" title="編輯項目" size="sm" @close="itemEdit.open = false">
      <form id="item-edit-form" novalidate @submit.prevent="saveItem">
        <div class="form-group">
          <label for="ie-title">項目名稱</label>
          <input id="ie-title" v-model.trim="itemEdit.title" type="text" maxlength="100" class="form-control" />
        </div>
        <div class="form-group">
          <label for="ie-period">週期</label>
          <select id="ie-period" v-model="itemEdit.period" class="form-control">
            <option v-for="(label, value) in periodLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group">
          <label for="ie-frequency">每個週期幾次</label>
          <input id="ie-frequency" v-model.number="itemEdit.frequency" type="number" min="1" max="31" class="form-control" />
        </div>
        <p class="small text-muted mb-0">改週期或次數會重新排程；已完成與已略過的保留。</p>
        <div v-if="itemEdit.error" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ itemEdit.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="itemEdit.open = false">取消</button>
        <button type="submit" form="item-edit-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>

    <app-modal :show="schedule.open" :title="schedule.item ? schedule.item.title : ''" @close="schedule.open = false">
      <template v-if="schedule.item">
        <p class="mb-1">預定日：{{ schedule.item.dueDate }}</p>
        <p class="mb-1">狀態：<span :class="['badge', scheduleBadges[schedule.item.status]]">{{ schedule.item.statusName || scheduleLabels[schedule.item.status] }}</span></p>
        <p v-if="schedule.item.record" class="mb-1">完成：{{ schedule.item.record.performedOn }}・{{ resultLabels[schedule.item.record.result] }}・{{ schedule.item.record.reporterName }}</p>
        <p v-if="schedule.item.skipReason" class="mb-1">略過原因：{{ schedule.item.skipReason }}</p>
        <div v-if="schedule.skipping" class="form-group mt-3 mb-0">
          <label for="sk-reason">略過原因 <span class="text-danger">*</span></label>
          <input id="sk-reason" v-model.trim="schedule.reason" type="text" maxlength="200" class="form-control" placeholder="例如 設備停用中" />
        </div>
        <div v-if="schedule.error" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ schedule.error }}</div>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="schedule.open = false">關閉</button>
        <template v-if="schedule.item && ['pending', 'overdue'].includes(schedule.item.status) && active">
          <button v-if="canEdit && !schedule.skipping" type="button" class="btn btn-outline-secondary" @click="schedule.skipping = true">略過</button>
          <button v-if="schedule.skipping" type="button" class="btn btn-secondary" @click="skip">確認略過</button>
          <button v-if="canRecord && !schedule.skipping" type="button" class="btn btn-primary" @click="recordFromSchedule">代登紀錄</button>
        </template>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import AppModal from "../components/AppModal.vue";
import PlanFormModal from "../components/maintenance/PlanFormModal.vue";
import ItemAddModal from "../components/maintenance/ItemAddModal.vue";
import RecordModal from "../components/maintenance/RecordModal.vue";
import ReportCodeModal from "../components/maintenance/ReportCodeModal.vue";
import api from "../plugins/api";
import { formatMoney } from "../utils/assets";
import { buildMonthGrid } from "../utils/calendar";
import { todayTaipeiDate } from "../utils/datetime";
import { PERIOD_LABELS, SCHEDULE_STATUS_LABELS, SCHEDULE_STATUS_BADGES, RESULT_LABELS, frequencyLabel } from "../utils/maintenance";

const TABS = { items: "項目", calendar: "排程月曆", records: "回報紀錄" };

export default {
  name: "MaintenancePlanDetail",
  components: { AdminPageHeader, AdminPagination, AppModal, PlanFormModal, ItemAddModal, RecordModal, ReportCodeModal },
  data() {
    const today = todayTaipeiDate();
    return {
      tabs: TABS,
      tab: "items",
      opened: { calendar: false, records: false },
      periodLabels: PERIOD_LABELS,
      scheduleLabels: SCHEDULE_STATUS_LABELS,
      scheduleBadges: SCHEDULE_STATUS_BADGES,
      resultLabels: RESULT_LABELS,
      weekdayNames: ["一", "二", "三", "四", "五", "六", "日"],
      today,
      year: Number(today.slice(0, 4)),
      month: Number(today.slice(5, 7)),
      plan: null,
      loadError: "",
      schedules: [],
      scheduleError: "",
      records: [],
      recordPage: 1,
      recordPageSize: 20,
      recordTotal: 0,
      formOpen: false,
      addOpen: false,
      qrOpen: false,
      record: { open: false, item: null, dueDate: "" },
      itemEdit: { open: false, id: null, title: "", period: "month", frequency: 1, error: "" },
      schedule: { open: false, item: null, skipping: false, reason: "", error: "" },
    };
  },
  computed: {
    active() {
      return !!this.plan && this.plan.status === "active";
    },
    canEdit() {
      return this.active && this.$can("maintenance:edit");
    },
    canRecord() {
      return this.$can("maintenance:edit");
    },
    existingAssetUids() {
      return ((this.plan && this.plan.items) || []).filter((i) => i.asset).map((i) => i.asset.assetUid);
    },
    statCards() {
      const p = this.plan || {};
      return [
        { label: "應檢次數", value: p.expectedCount ?? 0 },
        { label: "已檢次數", value: p.doneCount ?? 0 },
        { label: "逾期", value: p.overdueCount ?? 0, className: p.overdueCount ? "text-danger" : "" },
        { label: "下次預定", value: p.nextDueDate || "—" },
      ];
    },
    grid() {
      return buildMonthGrid(this.year, this.month);
    },
  },
  watch: {
    tab(value) {
      if (value === "calendar" && !this.opened.calendar) {
        this.opened.calendar = true;
        this.loadSchedules();
      }
      if (value === "records" && !this.opened.records) {
        this.opened.records = true;
        this.loadRecords();
      }
    },
  },
  created() {
    this.load();
  },
  methods: {
    money(value) {
      return formatMoney(value);
    },
    freq(item) {
      return item.periodName ? `${item.periodName} ${item.frequency} 次` : frequencyLabel(item.period, item.frequency);
    },
    resolve(url) {
      return api.resolveUrl(url);
    },
    async load() {
      try {
        const res = await api.getMaintenancePlan(this.$route.params.uid);
        this.plan = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取維養計畫失敗：" + api.getErrorMessage(error);
      }
    },
    refreshAll() {
      this.load();
      if (this.opened.calendar) this.loadSchedules();
      if (this.opened.records) this.loadRecords();
    },
    afterSave(detail) {
      this.formOpen = false;
      this.addOpen = false;
      if (detail && detail.planUid) this.plan = detail;
      this.refreshAll();
    },
    endPlan() {
      confirm("確定要提前結束這個計畫嗎？回報 QR Code 會失效，未完成的排程會刪除。", async () => {
        try {
          await api.endMaintenancePlan(this.plan.planUid);
          this.refreshAll();
        } catch (error) {
          alert("結束失敗：" + api.getErrorMessage(error));
        }
      });
    },
    openRecord(item, dueDate = "") {
      this.record = { open: true, item: { id: item.id, title: item.title }, dueDate };
    },
    afterRecord() {
      this.record.open = false;
      this.refreshAll();
    },
    openItemEdit(item) {
      this.itemEdit = { open: true, id: item.id, title: item.title, period: item.period, frequency: item.frequency, error: "" };
    },
    async saveItem() {
      const e = this.itemEdit;
      if (!Number.isInteger(e.frequency) || e.frequency < 1 || e.frequency > 31) {
        e.error = "次數需為 1～31";
        return;
      }
      try {
        await api.updateMaintenanceItem(e.id, { title: e.title || undefined, period: e.period, frequency: e.frequency });
        e.open = false;
        this.refreshAll();
      } catch (error) {
        e.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    removeItem(item) {
      confirm(`確定要刪除項目「${item.title}」嗎？它的排程與行事曆事件會一起刪除。`, async () => {
        try {
          await api.deleteMaintenanceItem(item.id);
          this.refreshAll();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
    shiftMonth(offset) {
      const index = this.year * 12 + (this.month - 1) + offset;
      this.year = Math.floor(index / 12);
      this.month = (index % 12) + 1;
      this.loadSchedules();
    },
    schedulesOn(day) {
      return this.schedules.filter((s) => s.dueDate === day);
    },
    async loadSchedules() {
      try {
        const res = await api.getMaintenanceSchedules({ from: this.grid.from, to: this.grid.to, planUid: this.plan ? this.plan.planUid : this.$route.params.uid });
        this.schedules = Array.isArray(res.data) ? res.data : [];
        this.scheduleError = "";
      } catch (error) {
        this.scheduleError = "讀取排程失敗：" + api.getErrorMessage(error);
      }
    },
    openSchedule(item) {
      this.schedule = { open: true, item, skipping: false, reason: "", error: "" };
    },
    recordFromSchedule() {
      const s = this.schedule.item;
      this.schedule.open = false;
      this.openRecord({ id: s.itemId, title: s.title }, s.dueDate);
    },
    async skip() {
      if (!this.schedule.reason) {
        this.schedule.error = "請填寫略過原因";
        return;
      }
      try {
        await api.skipMaintenanceSchedule(this.schedule.item.id, this.schedule.reason);
        this.schedule.open = false;
        this.refreshAll();
      } catch (error) {
        this.schedule.error = "略過失敗：" + api.getErrorMessage(error);
      }
    },
    async loadRecords() {
      try {
        const res = await api.getMaintenanceRecords({ planUid: this.$route.params.uid, page: this.recordPage, pageSize: this.recordPageSize });
        this.records = Array.isArray(res.data) ? res.data : [];
        this.recordTotal = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.records.length;
      } catch (error) {
        this.records = [];
      }
    },
    async exportRecords() {
      try {
        await api.exportMaintenanceRecords({ planUid: this.$route.params.uid });
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
  },
};
</script>

<style scoped>
.schedule-table {
  table-layout: fixed;
  min-width: 700px;
}
.schedule-table td.schedule-cell {
  height: 84px;
  vertical-align: top;
  padding: 4px;
}
.schedule-cell.other-month {
  background: #f8f9fa;
  color: #adb5bd;
}
.schedule-cell.is-today .day-number {
  color: #007bff;
  font-weight: 700;
}
.day-number {
  font-size: 0.8rem;
}
.schedule-chip {
  display: block;
  width: 100%;
  border: 0;
  margin-top: 2px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.record-thumb {
  width: 48px;
  height: 36px;
  object-fit: cover;
  border-radius: 3px;
}
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
