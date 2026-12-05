<template>
  <div class="community-admin">
    <admin-page-header title="訪客" description="在場訪客、今日預約與歷史紀錄；櫃台登記、確認抵達與離開。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="counts" class="d-flex flex-wrap mb-2 small" data-test="visitor-counts">
          <span class="mr-3">在場 <strong>{{ counts.onSite }}</strong> 組、<strong>{{ counts.onSitePeople }}</strong> 人</span>
          <span class="mr-3">今日已抵達 {{ counts.todayArrived }} 組</span>
          <span class="mr-3">今日預約未到 {{ counts.todayBooked }} 組</span>
        </div>

        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0 d-flex align-items-center">
            <ul class="nav nav-tabs" role="tablist">
              <li v-for="t in tabs" :key="t.key" class="nav-item">
                <a :class="['nav-link', { active: tab === t.key }]" href="#" role="tab" :aria-selected="tab === t.key" @click.prevent="switchTab(t.key)">
                  {{ t.label }}<span v-if="t.count !== null" class="badge badge-light ml-1">{{ t.count }}</span>
                </a>
              </li>
            </ul>
            <button v-if="$can('visitor:edit')" type="button" class="btn btn-sm btn-success ml-auto mr-2" @click="openForm(null)">+ 櫃台登記</button>
          </div>
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="search">
              <template v-if="tab === 'history'">
                <div class="col-md-3 mb-2">
                  <label for="vs-from" class="small text-muted mb-1">日期</label>
                  <div class="d-flex align-items-center">
                    <input id="vs-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
                    <span class="mx-1">~</span>
                    <input id="vs-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
                  </div>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="vs-status" class="small text-muted mb-1">狀態</label>
                  <select id="vs-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
                    <option value="">全部</option>
                    <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                  </select>
                </div>
              </template>
              <div class="col-md-2 mb-2">
                <label for="vs-purpose" class="small text-muted mb-1">事由</label>
                <select id="vs-purpose" v-model="filters.purposeType" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option v-for="(label, value) in purposeLabels" :key="value" :value="value">{{ label }}</option>
                </select>
              </div>
              <div class="col-md-3 mb-2">
                <label for="vs-keyword" class="small text-muted mb-1">關鍵字</label>
                <div class="input-group input-group-sm">
                  <input id="vs-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="姓名、電話、事由、門禁卡號" />
                  <div class="input-group-append"><button type="submit" class="btn btn-default">搜尋</button></div>
                </div>
              </div>
              <div class="col mb-2 text-right">
                <button v-if="$can('visitor:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
              </div>
            </form>

            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
            <div v-if="actionError" class="alert alert-warning py-2" role="alert">{{ actionError }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-2">
                <thead>
                  <tr>
                    <th scope="col">姓名</th>
                    <th scope="col">拜訪對象</th>
                    <th scope="col">事由</th>
                    <th scope="col" class="text-right">人數</th>
                    <th scope="col">{{ tab === 'today' ? '預約時間' : tab === 'onsite' ? '抵達時間' : '日期' }}</th>
                    <th v-if="tab !== 'today'" scope="col">門禁卡</th>
                    <th v-if="tab === 'history'" scope="col">離開</th>
                    <th v-if="tab === 'history'" scope="col">狀態</th>
                    <th scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td colspan="9" class="text-center text-muted py-4">{{ loading ? '讀取中…' : emptyText }}</td>
                  </tr>
                  <tr v-for="v in items" :key="v.visitorUid" :data-visitor="v.visitorUid">
                    <td>
                      {{ v.visitorName }}
                      <span v-if="v.source === 'resident_booking'" class="badge badge-light ml-1" title="住戶預約">預約</span>
                      <div v-if="v.phone" class="small text-muted">{{ v.phone }}</div>
                    </td>
                    <td>{{ householdText(v) }}</td>
                    <td>{{ v.purposeName || purposeLabels[v.purposeType] }}<span v-if="v.reason" class="text-muted">（{{ v.reason }}）</span></td>
                    <td class="text-right">{{ v.peopleCount }}</td>
                    <td class="text-nowrap">{{ timeCell(v) }}</td>
                    <td v-if="tab !== 'today'">{{ v.accessCardNo || '—' }}</td>
                    <td v-if="tab === 'history'" class="text-nowrap">{{ fmtTime(v.leftAt) || '—' }}</td>
                    <td v-if="tab === 'history'"><span :class="['badge', statusBadges[v.status]]">{{ v.statusName || statusLabels[v.status] }}</span></td>
                    <td class="text-right text-nowrap">
                      <template v-if="$can('visitor:edit')">
                        <button v-if="v.status === 'arrived'" type="button" class="btn btn-xs btn-primary mr-1" @click="leave(v)">離開</button>
                        <button v-if="v.status === 'booked'" type="button" class="btn btn-xs btn-primary mr-1" @click="openForm(v, true)">抵達</button>
                        <button v-if="v.status === 'booked'" type="button" class="btn btn-xs btn-outline-secondary mr-1" @click="cancel(v)">取消</button>
                        <button v-if="canUndoLeave(v)" type="button" class="btn btn-xs btn-outline-secondary mr-1" @click="undoLeave(v)">還原在場</button>
                        <button v-if="canEditVisitor(v)" type="button" class="btn btn-xs btn-default mr-1" @click="openForm(v)">修改</button>
                      </template>
                      <button v-if="v.photo" type="button" class="btn btn-xs btn-default" title="照片" @click="openPhoto(v)"><i class="fas fa-image"></i><span class="sr-only">照片</span></button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
          </div>
        </div>
      </div>
    </section>

    <visitor-form-modal :show="formOpen" :visitor="editing" :arrive="arriveMode" @close="formOpen = false" @saved="afterSave" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import VisitorFormModal from "../components/visitors/VisitorFormModal.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate, formatTaipeiDate } from "../utils/datetime";
import { STATUS_LABELS, STATUS_BADGES, PURPOSE_LABELS, householdText, canEditVisitor, canUndoLeave, leaveConfirmText } from "../utils/visitors";

const TABS = ["onsite", "today", "history"];

export default {
  name: "Visitors",
  components: { AdminPageHeader, AdminPagination, VisitorFormModal },
  data() {
    const today = todayTaipeiDate();
    return {
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      purposeLabels: PURPOSE_LABELS,
      tab: "onsite",
      counts: null,
      filters: { from: shiftDate(today, -6), to: today, status: "", purposeType: "", keyword: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      actionError: "",
      formOpen: false,
      editing: null,
      arriveMode: false,
    };
  },
  computed: {
    tabs() {
      const c = this.counts;
      return [
        { key: "onsite", label: "在場", count: c ? c.onSite : null },
        { key: "today", label: "今日預約", count: c ? c.todayBooked : null },
        { key: "history", label: "歷史", count: null },
      ];
    },
    emptyText() {
      return { onsite: "目前沒有在場訪客", today: "今天沒有待抵達的預約", history: "沒有紀錄" }[this.tab];
    },
  },
  watch: {
    "$route.query.tab": {
      immediate: true,
      handler(tab) {
        this.tab = TABS.includes(tab) ? tab : "onsite";
        this.page = 1;
        this.load();
      },
    },
  },
  created() {
    this.loadCounts();
  },
  methods: {
    householdText,
    canEditVisitor,
    canUndoLeave(v) {
      return canUndoLeave(v);
    },
    fmtTime(value) {
      const text = formatTaipeiDateTime(value);
      return formatTaipeiDate(value) === todayTaipeiDate() ? text.slice(11) : text.slice(5);
    },
    timeCell(v) {
      if (this.tab === "today") return v.expectedTime || "未指定";
      if (this.tab === "onsite") return this.fmtTime(v.arrivedAt);
      return `${v.expectedDate}${v.arrivedAt ? ` ${formatTaipeiDateTime(v.arrivedAt).slice(11)}` : v.expectedTime ? ` ${v.expectedTime}` : ""}`;
    },
    switchTab(tab) {
      this.$router.replace({ query: tab === "onsite" ? {} : { tab } });
    },
    params() {
      const f = this.filters;
      const params = {};
      if (this.tab === "onsite") params.status = "arrived";
      else if (this.tab === "today") Object.assign(params, { status: "booked", date: todayTaipeiDate() });
      else {
        if (f.from) params.from = f.from;
        if (f.to) params.to = f.to;
        if (f.status) params.status = f.status;
      }
      if (f.purposeType) params.purposeType = f.purposeType;
      if (f.keyword) params.keyword = f.keyword;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getVisitors({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取訪客失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async loadCounts() {
      try {
        const res = await api.getVisitorCounts();
        this.counts = res.data;
      } catch (error) {
        this.counts = null;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    refresh() {
      this.load();
      this.loadCounts();
    },
    async exportList() {
      try {
        await api.exportVisitors(this.params());
      } catch (error) {
        this.actionError = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
    openForm(visitor, arrive) {
      this.editing = visitor;
      this.arriveMode = !!arrive;
      this.formOpen = true;
    },
    afterSave() {
      this.formOpen = false;
      this.refresh();
    },
    async run(action) {
      this.actionError = "";
      try {
        await action();
      } catch (error) {
        this.actionError = api.getErrorMessage(error);
      } finally {
        this.refresh();
      }
    },
    leave(v) {
      if (!confirm(leaveConfirmText(v))) return;
      this.run(() => api.leaveVisitor(v.visitorUid));
    },
    undoLeave(v) {
      if (!confirm(`將 ${v.visitorName} 還原為在場？`)) return;
      this.run(() => api.undoLeaveVisitor(v.visitorUid));
    },
    cancel(v) {
      if (!confirm(`取消 ${v.visitorName} 的預約？`)) return;
      this.run(() => api.cancelVisitor(v.visitorUid));
    },
    openPhoto(v) {
      window.open(api.resolveUrl(v.photo.url), "_blank", "noopener");
    },
  },
};
</script>
