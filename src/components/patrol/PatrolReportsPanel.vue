<template>
  <div class="card card-warning card-outline card-outline-tabs">
    <div class="card-header p-0 border-bottom-0 d-flex align-items-center">
      <ul class="nav nav-tabs" role="tablist">
        <li v-for="t in tabs" :key="t.key" class="nav-item">
          <a :class="['nav-link', { active: tab === t.key }]" href="#" role="tab" :aria-selected="tab === t.key" @click.prevent="switchTab(t.key)">{{ t.label }}</a>
        </li>
      </ul>
      <router-link to="/community/patrol/qr-sheet" class="btn btn-sm btn-default ml-auto mr-2">列印 QR 一覽表</router-link>
    </div>
    <div class="card-body">
      <form class="form-row align-items-end" @submit.prevent="search">
        <div class="col-md-3 mb-2">
          <label for="pr-from" class="small text-muted mb-1">巡邏日期</label>
          <div class="d-flex align-items-center">
            <input id="pr-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
            <span class="mx-1">~</span>
            <input id="pr-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
          </div>
        </div>
        <div class="col-md-2 mb-2">
          <label for="pr-line" class="small text-muted mb-1">路線</label>
          <select id="pr-line" v-model="filters.lineId" class="form-control form-control-sm" @change="search">
            <option value="">全部</option>
            <option v-for="l in lines" :key="l.id" :value="String(l.id)">{{ l.name }}</option>
          </select>
        </div>
        <div v-if="tab === 'tasks'" class="col-md-2 mb-2">
          <div class="custom-control custom-checkbox">
            <input id="pr-incomplete" v-model="filters.incompleteOnly" type="checkbox" class="custom-control-input" @change="search" />
            <label class="custom-control-label small" for="pr-incomplete">只看未完成</label>
          </div>
        </div>
        <div v-if="tab === 'records'" class="col-md-4 mb-2 small">
          <div class="custom-control custom-checkbox custom-control-inline">
            <input id="pr-comment" v-model="filters.hasComment" type="checkbox" class="custom-control-input" @change="search" />
            <label class="custom-control-label" for="pr-comment">有備註</label>
          </div>
          <div class="custom-control custom-checkbox custom-control-inline">
            <input id="pr-photo" v-model="filters.hasPhoto" type="checkbox" class="custom-control-input" @change="search" />
            <label class="custom-control-label" for="pr-photo">有照片</label>
          </div>
          <div class="custom-control custom-checkbox custom-control-inline">
            <input id="pr-late" v-model="filters.late" type="checkbox" class="custom-control-input" @change="search" />
            <label class="custom-control-label" for="pr-late">逾時</label>
          </div>
        </div>
        <div v-if="tab === 'issues'" class="col-md-2 mb-2">
          <label for="pr-status" class="small text-muted mb-1">狀態</label>
          <select id="pr-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
            <option value="">全部</option>
            <option v-for="(label, value) in issueLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="col mb-2 text-right">
          <button v-if="taskFilter" type="button" class="btn btn-sm btn-link" @click="clearTask">顯示全部打卡</button>
          <button v-if="$can('patrol:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
        </div>
      </form>
      <p v-if="taskFilter" class="small mb-2">只顯示任務：{{ taskFilter.label }}</p>

      <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
      <div v-if="message" :class="['alert', 'py-2', message.ok ? 'alert-success' : 'alert-warning']" role="status">{{ message.text }}</div>

      <div class="table-responsive">
        <table v-if="tab === 'tasks'" class="table table-hover table-sm mb-2">
          <thead><tr><th scope="col">日期</th><th scope="col">人員</th><th scope="col">班別</th><th scope="col">路線</th><th scope="col">完成度</th><th scope="col">狀態</th><th scope="col" class="text-right">逾時</th><th scope="col" class="text-right">回報</th><th scope="col"></th></tr></thead>
          <tbody>
            <tr v-if="!items.length"><td colspan="9" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有任務' }}</td></tr>
            <tr v-for="t in items" :key="t.taskId" :data-task="t.taskId">
              <td class="text-nowrap">{{ t.patrolDate }}</td>
              <td>{{ t.person ? t.person.name : '' }}</td>
              <td>{{ t.class ? t.class.name : '' }}</td>
              <td>{{ t.line ? t.line.name : '' }}<span v-if="t.taskSeq" class="text-muted">（第 {{ t.taskSeq }} 趟）</span></td>
              <td :class="{ 'text-danger font-weight-bold': t.doneCount < t.totalCount }">{{ completionText(t) }}<span v-if="t.doneCount < t.totalCount" class="sr-only">（未完成）</span></td>
              <td><span :class="['badge', taskBadges[t.status] || 'badge-light']">{{ t.statusName || t.status }}</span></td>
              <td class="text-right">{{ t.lateCount }}</td>
              <td class="text-right">{{ t.issueCount }}</td>
              <td class="text-right"><button type="button" class="btn btn-sm btn-default" @click="showTask(t)">打卡明細</button></td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="tab === 'records'" class="table table-hover table-sm mb-2">
          <thead><tr><th scope="col">打卡時間</th><th scope="col">人員</th><th scope="col">路線</th><th scope="col">點位</th><th scope="col">備註</th><th scope="col">照片</th></tr></thead>
          <tbody>
            <tr v-if="!items.length"><td colspan="6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有打卡紀錄' }}</td></tr>
            <tr v-for="r in items" :key="r.checkinId" :data-checkin="r.checkinId">
              <td class="text-nowrap">{{ fmt(r.checkinTime) }}<span v-if="r.late" class="badge badge-warning ml-1">逾時</span></td>
              <td>{{ r.person ? r.person.name : '' }}</td>
              <td>{{ r.line ? r.line.name : '' }}</td>
              <td>{{ r.point ? r.point.name : '—' }}</td>
              <td class="small">{{ r.comment || '' }}</td>
              <td>
                <a v-for="(p, i) in r.photos || []" :key="i" :href="resolve(p.url)" target="_blank" rel="noopener" class="mr-1">
                  <img :src="resolve(p.url)" :alt="p.fileName || '巡邏照片'" class="patrol-photo" />
                </a>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else class="table table-hover table-sm mb-2">
          <thead><tr><th scope="col">日期</th><th scope="col">人員</th><th scope="col">點位</th><th scope="col">內容</th><th scope="col">狀態</th><th scope="col">處理</th><th v-if="$can('patrol:edit')" scope="col"></th></tr></thead>
          <tbody>
            <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有問題回報' }}</td></tr>
            <tr v-for="r in items" :key="r.id" :data-issue="r.id">
              <td class="text-nowrap">{{ r.patrolDate || fmt(r.createdAt) }}</td>
              <td>{{ r.person ? r.person.name : '' }}<div v-if="r.line" class="small text-muted">{{ r.line.name }}</div></td>
              <td>{{ r.point ? r.point.name : '—' }}</td>
              <td class="small">
                {{ r.description }}
                <div v-if="(r.photos || []).length">
                  <a v-for="(p, i) in r.photos" :key="i" :href="resolve(p.url)" target="_blank" rel="noopener" class="mr-1">
                    <img :src="resolve(p.url)" :alt="p.fileName || '回報照片'" class="patrol-photo" />
                  </a>
                </div>
              </td>
              <td><span :class="['badge', issueBadges[r.status] || 'badge-light']">{{ r.statusName || issueLabels[r.status] || r.status }}</span></td>
              <td class="small">
                <template v-if="r.handledAt">{{ r.handledBy ? r.handledBy.displayName : '' }} {{ fmt(r.handledAt) }}</template>
                <div v-if="r.handlingNote" class="text-muted">{{ r.handlingNote }}</div>
              </td>
              <td v-if="$can('patrol:edit')" class="text-right"><button type="button" class="btn btn-sm btn-default" @click="openIssue(r)">處理</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
    </div>

    <app-modal :show="!!issue" title="處理問題回報" @close="issue = null">
      <form v-if="issue" id="issue-form" novalidate @submit.prevent="saveIssue">
        <p class="small mb-2"><template v-if="issue.point">{{ issue.point.name }}：</template>{{ issue.description }}</p>
        <div class="form-group">
          <label for="pi-status">狀態</label>
          <select id="pi-status" v-model="issueForm.status" class="form-control">
            <option v-for="(label, value) in issueLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group mb-0">
          <label for="pi-note">處理備註</label>
          <textarea id="pi-note" v-model.trim="issueForm.note" rows="3" maxlength="500" class="form-control" placeholder="例如 已請廠商維修"></textarea>
        </div>
        <div v-if="issueError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ issueError }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="issue = null">取消</button>
        <button type="submit" form="issue-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
// Patrol reports (spec 18 §3): task completion, check-in records and issue reports.
import AppModal from "../AppModal.vue";
import AdminPagination from "../AdminPagination.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate, daysBetweenInclusive } from "../../utils/datetime";
import { ISSUE_STATUS_LABELS, ISSUE_STATUS_BADGES, completionText } from "../../utils/kpi";

const TABS = [
  { key: "tasks", label: "巡邏紀錄" },
  { key: "records", label: "打卡明細" },
  { key: "issues", label: "問題回報" },
];

export default {
  name: "PatrolReportsPanel",
  components: { AppModal, AdminPagination },
  props: {
    lines: { type: Array, default: () => [] },
  },
  data() {
    const today = todayTaipeiDate();
    return {
      tabs: TABS,
      tab: "tasks",
      issueLabels: ISSUE_STATUS_LABELS,
      issueBadges: ISSUE_STATUS_BADGES,
      // Same hyphenated statuses as the existing patrol tasks.
      taskBadges: { "not-started": "badge-light", "in-progress": "badge-info", completed: "badge-success", expired: "badge-danger" },
      filters: { from: shiftDate(today, -6), to: today, lineId: "", incompleteOnly: false, hasComment: false, hasPhoto: false, late: false, status: "" },
      taskFilter: null,
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      error: "",
      message: null,
      issue: null,
      issueForm: {},
      issueError: "",
    };
  },
  created() {
    this.load();
  },
  methods: {
    completionText,
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    resolve(url) {
      return api.resolveUrl(url);
    },
    switchTab(tab) {
      this.tab = tab;
      this.taskFilter = null;
      this.search();
    },
    showTask(t) {
      this.tab = "records";
      this.taskFilter = { taskId: t.taskId, label: `${t.patrolDate} ${t.person ? t.person.name : ''} ${t.line ? t.line.name : ''}` };
      this.search();
    },
    clearTask() {
      this.taskFilter = null;
      this.search();
    },
    params() {
      const f = this.filters;
      if (this.tab === "records" && this.taskFilter) return { taskId: this.taskFilter.taskId };
      const params = { from: f.from, to: f.to };
      if (f.lineId) params.lineId = f.lineId;
      if (this.tab === "tasks" && f.incompleteOnly) params.incompleteOnly = true;
      if (this.tab === "records") {
        if (f.hasComment) params.hasComment = true;
        if (f.hasPhoto) params.hasPhoto = true;
        if (f.late) params.late = true;
      }
      if (this.tab === "issues" && f.status) params.status = f.status;
      return params;
    },
    rangeError() {
      if (this.tab === "records" && this.taskFilter) return "";
      const f = this.filters;
      if (!f.from || !f.to) return "請選擇巡邏日期區間";
      if (f.from > f.to) return "起日不可晚於迄日";
      if (daysBetweenInclusive(f.from, f.to) > 93) return "查詢區間最多 93 天";
      return "";
    },
    fetcher() {
      return { tasks: api.getPatrolTaskSummary, records: api.getPatrolCheckinRecords, issues: api.getPatrolIssues }[this.tab].bind(api);
    },
    async load() {
      this.error = this.rangeError();
      if (this.error) return;
      this.loading = true;
      try {
        const res = await this.fetcher()({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
      } catch (error) {
        this.items = [];
        this.error = "讀取失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.message = null;
      this.load();
    },
    async exportList() {
      this.error = this.rangeError();
      if (this.error) return;
      const exporter = { tasks: api.exportPatrolTaskSummary, records: api.exportPatrolCheckinRecords, issues: api.exportPatrolIssues }[this.tab].bind(api);
      try {
        await exporter(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
    openIssue(r) {
      this.issue = r;
      this.issueForm = { status: r.status || "open", note: r.handlingNote || "" };
      this.issueError = "";
    },
    async saveIssue() {
      try {
        // Always send note: "" clears the old note (leaving it out would keep it).
        await api.updatePatrolIssue(this.issue.id, { status: this.issueForm.status, note: this.issueForm.note || "" });
        this.issue = null;
        this.message = { ok: true, text: "已更新問題回報" };
        this.load();
      } catch (error) {
        this.issueError = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>

<style scoped>
.patrol-photo { max-height: 48px; max-width: 72px; border-radius: 4px; }
</style>
