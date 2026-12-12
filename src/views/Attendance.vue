<template>
  <div class="community-admin">
    <admin-page-header title="差勤與交接" description="工作人員的上下班打卡、補打卡審核與交接紀錄。時間皆為台灣時間。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li v-for="(label, key) in tabs" :key="key" class="nav-item">
                <a :class="['nav-link', { active: tab === key }]" href="#" role="tab" :aria-selected="tab === key" @click.prevent="switchTab(key)">
                  {{ label }}<span v-if="key === 'corrections' && pendingCount" class="badge badge-danger ml-1">{{ pendingCount }}</span>
                </a>
              </li>
            </ul>
          </div>
          <div class="card-body">
            <!-- Attendance -->
            <div v-show="tab === 'records'">
              <form class="form-row align-items-end" @submit.prevent="searchRecords">
                <div class="col-md-4 mb-2">
                  <span class="small text-muted d-block mb-1">日期（最多 93 天）</span>
                  <div class="d-flex align-items-center">
                    <input v-model="rf.from" type="date" class="form-control form-control-sm" aria-label="開始日期" />
                    <span class="mx-1">~</span>
                    <input v-model="rf.to" type="date" class="form-control form-control-sm" aria-label="結束日期" />
                  </div>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="at-staff" class="small text-muted mb-1">人員</label>
                  <select id="at-staff" v-model="rf.staffUid" class="form-control form-control-sm">
                    <option value="">全部</option>
                    <option v-for="s in lookups.staff" :key="s.staffUid" :value="s.staffUid">{{ s.name }}</option>
                  </select>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="at-status" class="small text-muted mb-1">狀態</label>
                  <select id="at-status" v-model="rf.status" class="form-control form-control-sm">
                    <option value="">全部</option>
                    <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                  </select>
                </div>
                <div class="col-md-4 mb-2 text-md-right">
                  <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                  <button v-if="$can('attendance:export')" type="button" class="btn btn-sm btn-default" @click="exportRecords">匯出</button>
                </div>
              </form>
              <div v-if="recordError" class="alert alert-danger py-2" role="alert">{{ recordError }}</div>
              <div class="table-responsive">
                <table class="table table-sm table-hover mb-2">
                  <thead>
                    <tr><th scope="col">日期</th><th scope="col">姓名</th><th scope="col">班別</th><th scope="col">上班</th><th scope="col">下班</th><th scope="col" class="text-right">工時</th><th scope="col">狀態</th></tr>
                  </thead>
                  <tbody>
                    <tr v-if="!records.length"><td colspan="7" class="text-center text-muted py-4">沒有差勤紀錄</td></tr>
                    <tr v-for="r in records" :key="r.id">
                      <td class="text-nowrap">{{ r.workDate }}</td>
                      <td>{{ r.staff.name }}<span class="small text-muted d-block">{{ r.staff.jobTitle }}</span></td>
                      <td>{{ r.shift ? r.shift.name : '—' }}</td>
                      <td :class="{ 'text-danger font-weight-bold': r.late || r.missingIn }">
                        {{ clock(r.clockInAt, r.missingIn) }}
                        <a v-if="r.clockInPhotoUrl" :href="resolve(r.clockInPhotoUrl)" target="_blank" rel="noopener" class="ml-1" title="上班打卡照片"><i class="fas fa-user-circle"></i></a>
                      </td>
                      <td :class="{ 'text-danger font-weight-bold': r.earlyLeave || r.missingOut }">
                        {{ clock(r.clockOutAt, r.missingOut) }}
                        <a v-if="r.clockOutPhotoUrl" :href="resolve(r.clockOutPhotoUrl)" target="_blank" rel="noopener" class="ml-1" title="下班打卡照片"><i class="fas fa-user-circle"></i></a>
                      </td>
                      <td class="text-right">{{ hours(r.workMinutes) }}</td>
                      <td>
                        <span :class="['badge', statusBadges[r.status] || 'badge-light']">{{ r.statusName || statusLabels[r.status] }}</span>
                        <span v-if="r.late && r.lateMinutes" class="small text-danger ml-1">{{ r.lateMinutes }} 分</span>
                        <span v-if="r.pendingCorrection" class="badge badge-warning ml-1">補打卡待審</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <admin-pagination v-model:page="recordPage" v-model:page-size="recordPageSize" :total="recordTotal" @change="loadRecords" />
            </div>

            <!-- Corrections -->
            <div v-if="opened.corrections" v-show="tab === 'corrections'">
              <div class="form-row align-items-end mb-2">
                <div class="col-md-3">
                  <label for="cr-status" class="small text-muted mb-1">審核狀態</label>
                  <select id="cr-status" v-model="cf.status" class="form-control form-control-sm" @change="searchCorrections">
                    <option value="pending">待審核</option>
                    <option value="approved">已核准</option>
                    <option value="rejected">已駁回</option>
                  </select>
                </div>
              </div>
              <div class="table-responsive">
                <table class="table table-sm mb-2">
                  <thead>
                    <tr><th scope="col">申請時間</th><th scope="col">姓名</th><th scope="col">日期</th><th scope="col">補登</th><th scope="col">原因</th><th scope="col">結果</th><th v-if="$can('attendance:edit')" scope="col" class="text-right">操作</th></tr>
                  </thead>
                  <tbody>
                    <tr v-if="!corrections.length"><td colspan="7" class="text-center text-muted py-4">沒有補打卡申請</td></tr>
                    <tr v-for="c in corrections" :key="c.id">
                      <td class="text-nowrap">{{ dateTime(c.requestedAt) }}</td>
                      <td>{{ c.staff.name }}</td>
                      <td>{{ c.workDate }}</td>
                      <td class="text-nowrap">{{ c.field === 'in' ? '上班' : '下班' }} {{ dateTime(c.requestedTime).slice(11) }}</td>
                      <td>{{ c.reason }}</td>
                      <td class="small">
                        <template v-if="c.status !== 'pending'">
                          <span :class="['badge', c.status === 'approved' ? 'badge-success' : 'badge-danger']">{{ c.status === 'approved' ? '已核准' : '已駁回' }}</span>
                          <span class="d-block text-muted">{{ c.reviewedBy ? c.reviewedBy.displayName : '' }} {{ dateTime(c.reviewedAt) }}</span>
                          <span v-if="c.rejectReason" class="d-block">{{ c.rejectReason }}</span>
                        </template>
                        <span v-else class="badge badge-warning">待審核</span>
                      </td>
                      <td v-if="$can('attendance:edit')" class="text-right text-nowrap">
                        <template v-if="c.status === 'pending'">
                          <button type="button" class="btn btn-sm btn-success mr-1" @click="approve(c)">核准</button>
                          <button type="button" class="btn btn-sm btn-outline-danger" @click="openReject(c)">駁回…</button>
                        </template>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <admin-pagination v-model:page="correctionPage" v-model:page-size="correctionPageSize" :total="correctionTotal" @change="loadCorrections" />
            </div>

            <!-- Handover -->
            <div v-if="opened.handover" v-show="tab === 'handover'">
              <form class="form-row align-items-end" @submit.prevent="searchHandover">
                <div class="col-md-4 mb-2">
                  <span class="small text-muted d-block mb-1">日期（最多 93 天）</span>
                  <div class="d-flex align-items-center">
                    <input v-model="hf.from" type="date" class="form-control form-control-sm" aria-label="交接開始日期" />
                    <span class="mx-1">~</span>
                    <input v-model="hf.to" type="date" class="form-control form-control-sm" aria-label="交接結束日期" />
                  </div>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="ho-ack" class="small text-muted mb-1">確認</label>
                  <select id="ho-ack" v-model="hf.acknowledged" class="form-control form-control-sm">
                    <option value="">全部</option>
                    <option value="true">已確認</option>
                    <option value="false">未確認</option>
                  </select>
                </div>
                <div class="col-md-6 mb-2 text-md-right">
                  <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                  <button v-if="$can('attendance:export')" type="button" class="btn btn-sm btn-default" @click="exportHandover">匯出</button>
                </div>
              </form>
              <div class="table-responsive">
                <table class="table table-sm mb-2">
                  <thead><tr><th scope="col">日期</th><th scope="col">班別</th><th scope="col">交班 → 接班</th><th scope="col">內容</th><th scope="col">包裹／現金</th><th scope="col">確認</th></tr></thead>
                  <tbody>
                    <tr v-if="!handovers.length"><td colspan="6" class="text-center text-muted py-4">沒有交接紀錄</td></tr>
                    <tr v-for="h in handovers" :key="h.id">
                      <td class="text-nowrap">{{ h.shiftDate }}</td>
                      <td>{{ h.shift ? h.shift.name : '—' }}</td>
                      <td class="text-nowrap">{{ h.fromStaff ? h.fromStaff.name : '—' }} → {{ h.toStaff ? h.toStaff.name : '—' }}</td>
                      <td class="text-pre-wrap">{{ h.content }}<span v-if="h.otherItems" class="d-block small text-muted">其他：{{ h.otherItems }}</span></td>
                      <td class="text-nowrap">{{ h.parcelCount ?? 0 }} 件／{{ money(h.cashAmount) }}</td>
                      <td class="small">
                        <template v-if="h.acknowledgedAt">{{ h.acknowledgedBy ? h.acknowledgedBy.name : '' }}<span class="d-block text-muted">{{ dateTime(h.acknowledgedAt) }}</span></template>
                        <span v-else class="badge badge-warning">未確認</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <admin-pagination v-model:page="handoverPage" v-model:page-size="handoverPageSize" :total="handoverTotal" @change="loadHandover" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="reject.open" title="駁回補打卡" size="sm" @close="reject.open = false">
      <label for="cr-reason">駁回原因 <span class="text-danger">*</span></label>
      <textarea id="cr-reason" v-model.trim="reject.reason" rows="3" maxlength="200" class="form-control" :class="{ 'is-invalid': reject.error }"></textarea>
      <div v-if="reject.error" class="invalid-feedback">{{ reject.error }}</div>
      <template #footer>
        <button type="button" class="btn btn-default" @click="reject.open = false">取消</button>
        <button type="button" class="btn btn-danger" @click="submitReject">確認駁回</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import AppModal from "../components/AppModal.vue";
import api from "../plugins/api";
import orgLookups from "../stores/orgLookups";
import { formatMoney } from "../utils/assets";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate, daysBetweenInclusive } from "../utils/datetime";

const TABS = { records: "差勤紀錄", corrections: "補打卡審核", handover: "交接紀錄" };
const STATUS_LABELS = { normal: "正常", late: "遲到", early_leave: "早退", missing_in: "未打上班", missing_out: "未打下班", corrected: "已補登" };
const STATUS_BADGES = { normal: "badge-success", late: "badge-danger", early_leave: "badge-warning", missing_in: "badge-danger", missing_out: "badge-danger", corrected: "badge-info" };

export default {
  name: "Attendance",
  components: { AdminPageHeader, AdminPagination, AppModal },
  data() {
    const today = todayTaipeiDate();
    const tab = TABS[this.$route.query.tab] ? this.$route.query.tab : "records";
    return {
      tabs: TABS,
      tab,
      opened: { corrections: tab === "corrections", handover: tab === "handover" },
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      lookups: orgLookups.state,
      rf: { from: `${today.slice(0, 7)}-01`, to: today, staffUid: "", status: "" },
      records: [],
      recordPage: 1,
      recordPageSize: 20,
      recordTotal: 0,
      recordError: "",
      cf: { status: "pending" },
      corrections: [],
      correctionPage: 1,
      correctionPageSize: 20,
      correctionTotal: 0,
      pendingCount: 0,
      hf: { from: shiftDate(today, -6), to: today, acknowledged: "" },
      handovers: [],
      handoverPage: 1,
      handoverPageSize: 20,
      handoverTotal: 0,
      reject: { open: false, item: null, reason: "", error: "" },
    };
  },
  watch: {
    "$route.query.tab"(value) {
      this.showTab(TABS[value] ? value : "records");
    },
  },
  created() {
    orgLookups.load();
    this.loadRecords();
    this.loadPendingCount();
    if (this.opened.corrections) this.loadCorrections();
    if (this.opened.handover) this.loadHandover();
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    dateTime(value) {
      return formatTaipeiDateTime(value, "");
    },
    clock(value, missing) {
      if (missing) return "未打卡";
      return value ? formatTaipeiDateTime(value).slice(11) : "—";
    },
    hours(minutes) {
      return Number.isFinite(minutes) ? (minutes / 60).toFixed(1) : "—";
    },
    money(value) {
      return formatMoney(value, "NT$0");
    },
    showTab(tab) {
      this.tab = tab;
      if (tab === "corrections" && !this.opened.corrections) {
        this.opened.corrections = true;
        this.loadCorrections();
      }
      if (tab === "handover" && !this.opened.handover) {
        this.opened.handover = true;
        this.loadHandover();
      }
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "records" ? {} : { tab } });
    },
    recordParams() {
      const params = { from: this.rf.from, to: this.rf.to };
      if (this.rf.staffUid) params.staffUid = this.rf.staffUid;
      if (this.rf.status) params.status = this.rf.status;
      return params;
    },
    async loadRecords() {
      const days = daysBetweenInclusive(this.rf.from, this.rf.to);
      if (!(days >= 1) || days > 93) {
        this.recordError = "日期區間需為 1～93 天";
        return;
      }
      try {
        const res = await api.getAttendance({ ...this.recordParams(), page: this.recordPage, pageSize: this.recordPageSize });
        this.records = Array.isArray(res.data) ? res.data : [];
        this.recordTotal = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.records.length;
        this.recordError = "";
      } catch (error) {
        this.recordError = "讀取差勤紀錄失敗：" + api.getErrorMessage(error);
      }
    },
    searchRecords() {
      this.recordPage = 1;
      this.loadRecords();
    },
    async exportRecords() {
      try {
        await api.exportAttendance(this.recordParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    async loadPendingCount() {
      try {
        const res = await api.getAttendanceCorrections({ status: "pending", page: 1, pageSize: 1 });
        this.pendingCount = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : 0;
      } catch (error) {
        this.pendingCount = 0;
      }
    },
    async loadCorrections() {
      try {
        const res = await api.getAttendanceCorrections({ status: this.cf.status, page: this.correctionPage, pageSize: this.correctionPageSize });
        this.corrections = Array.isArray(res.data) ? res.data : [];
        this.correctionTotal = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.corrections.length;
      } catch (error) {
        this.corrections = [];
      }
    },
    searchCorrections() {
      this.correctionPage = 1;
      this.loadCorrections();
    },
    afterReview() {
      this.loadCorrections();
      this.loadPendingCount();
      this.loadRecords();
    },
    approve(c) {
      confirm(`核准 ${c.staff.name} ${c.workDate} 的${c.field === "in" ? "上班" : "下班"}補打卡？`, async () => {
        try {
          await api.approveAttendanceCorrection(c.id);
          this.afterReview();
        } catch (error) {
          alert("核准失敗：" + api.getErrorMessage(error));
        }
      });
    },
    openReject(c) {
      this.reject = { open: true, item: c, reason: "", error: "" };
    },
    async submitReject() {
      if (!this.reject.reason) {
        this.reject.error = "請填寫駁回原因";
        return;
      }
      try {
        await api.rejectAttendanceCorrection(this.reject.item.id, this.reject.reason);
        this.reject.open = false;
        this.afterReview();
      } catch (error) {
        this.reject.error = "駁回失敗：" + api.getErrorMessage(error);
      }
    },
    handoverParams() {
      const params = { from: this.hf.from, to: this.hf.to };
      if (this.hf.acknowledged) params.acknowledged = this.hf.acknowledged;
      return params;
    },
    async loadHandover() {
      try {
        const res = await api.getHandoverLogs({ ...this.handoverParams(), page: this.handoverPage, pageSize: this.handoverPageSize });
        this.handovers = Array.isArray(res.data) ? res.data : [];
        this.handoverTotal = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.handovers.length;
      } catch (error) {
        this.handovers = [];
      }
    },
    searchHandover() {
      this.handoverPage = 1;
      this.loadHandover();
    },
    async exportHandover() {
      try {
        await api.exportHandoverLogs(this.handoverParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
  },
};
</script>

<style scoped>
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
