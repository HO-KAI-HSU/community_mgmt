<template>
  <div class="community-admin">
    <admin-page-header :title="meeting ? meeting.title : '區權會'" active-label="區權會" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="meeting">
          <div class="d-flex flex-wrap align-items-center mb-3">
            <router-link to="/meetings" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span :class="['badge mr-2 mb-1', statusBadges[meeting.status]]">{{ meeting.statusName || statusLabels[meeting.status] }}</span>
            <span v-if="meeting.isReconvened" class="badge badge-warning mr-2 mb-1">重新召集</span>
            <span class="text-muted small mr-3 mb-1">
              {{ meeting.typeName || typeLabels[meeting.type] }}・{{ meeting.meetingDate }} {{ meeting.startTime }}・{{ meeting.location || '未填地點' }}
            </span>
            <div class="ml-auto">
              <router-link v-if="checkInOpen" :to="`/meetings/${meeting.meetingUid}/check-in`" class="btn btn-sm btn-primary mr-1 mb-1"><i class="fas fa-user-check"></i> 報到</router-link>
              <template v-if="canEdit">
                <button type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="formOpen = true">編輯</button>
                <button v-if="canGenerate" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="generate(false)">{{ meeting.attendeeCount ? '重新產生名單' : '產生出席名單' }}</button>
                <button v-if="meeting.status === 'draft'" type="button" class="btn btn-sm btn-success mr-1 mb-1" @click="publish">發佈並通知</button>
                <button v-if="meeting.status === 'published' || meeting.status === 'in_progress'" type="button" class="btn btn-sm btn-outline-dark mr-1 mb-1" @click="closeMeeting">結束會議</button>
                <button v-if="meeting.status === 'draft'" type="button" class="btn btn-sm btn-outline-danger mb-1" @click="remove">刪除</button>
              </template>
            </div>
          </div>

          <div v-if="meeting.minutesOverdue" class="alert alert-danger py-2" role="alert">
            <i class="fas fa-exclamation-triangle mr-1"></i>會議紀錄逾期未公告（期限 {{ meeting.minutesDueDate }}）。請發佈會議紀錄公告並連結。
          </div>
          <div v-if="actionError" class="alert alert-danger py-2" role="alert">{{ actionError }}</div>

          <div v-if="meeting.attendeeCount" class="card card-primary card-outline">
            <div class="card-body py-3">
              <quorum-panel :quorum="quorum" :error="quorumError" />
            </div>
          </div>
          <div v-else class="alert alert-info py-2" role="note">
            尚未產生出席名單。名單依目前的戶別與產權快照，{{ canEdit ? '請按「產生出席名單」；' : '' }}發佈前必須先產生。
          </div>

          <div class="card card-primary card-outline card-outline-tabs">
            <div class="card-header p-0 border-bottom-0">
              <ul class="nav nav-tabs" role="tablist">
                <li v-for="(label, key) in tabs" :key="key" class="nav-item">
                  <a :class="['nav-link', { active: tab === key }]" href="#" role="tab" :aria-selected="tab === key" @click.prevent="tab = key">
                    {{ label }}<span v-if="key === 'motions'" class="badge badge-light ml-1">{{ meeting.motionCount ?? motions.length }}</span>
                  </a>
                </li>
              </ul>
            </div>
            <div class="card-body">
              <!-- Attendees -->
              <div v-show="tab === 'attendees'">
                <form class="form-row align-items-end" @submit.prevent="loadAttendees">
                  <div class="col-md-3 mb-2">
                    <label for="md-keyword" class="small text-muted mb-1">關鍵字</label>
                    <input id="md-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="戶別、區權人、代理人" />
                  </div>
                  <div class="col-md-2 mb-2">
                    <label for="md-status" class="small text-muted mb-1">出席狀態</label>
                    <select id="md-status" v-model="filters.status" class="form-control form-control-sm" @change="loadAttendees">
                      <option value="">全部</option>
                      <option v-for="(label, value) in attendanceLabels" :key="value" :value="value">{{ label }}</option>
                    </select>
                  </div>
                  <div class="col-md-2 mb-2">
                    <label for="md-building" class="small text-muted mb-1">棟別</label>
                    <select id="md-building" v-model="filters.building" class="form-control form-control-sm" @change="loadAttendees">
                      <option value="">全部</option>
                      <option v-for="b in buildings" :key="b" :value="b">{{ b }}</option>
                    </select>
                  </div>
                  <div class="col-md-5 mb-2 text-md-right">
                    <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                    <button v-if="$can('meeting:export') && meeting.attendeeCount" type="button" class="btn btn-sm btn-default" @click="exportAttendees">匯出簽到表（含簽名欄）</button>
                  </div>
                </form>
                <div v-if="attendeeError" class="alert alert-danger py-2" role="alert">{{ attendeeError }}</div>
                <div class="table-responsive">
                  <table class="table table-sm table-hover mb-0">
                    <thead>
                      <tr>
                        <th scope="col">戶別</th>
                        <th scope="col">區權人</th>
                        <th scope="col" class="text-right">面積（㎡）</th>
                        <th scope="col" class="text-right">持分</th>
                        <th scope="col">出席</th>
                        <th scope="col">報到時間</th>
                        <th scope="col">代理人</th>
                        <th scope="col">報到人員</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-if="!attendees.length"><td colspan="8" class="text-center text-muted py-3">{{ loadingAttendees ? '讀取中…' : '沒有資料' }}</td></tr>
                      <tr v-for="a in attendees" :key="a.id">
                        <td class="text-nowrap">{{ a.householdLabel }}</td>
                        <td>{{ a.ownerName || '—' }}</td>
                        <td class="text-right">{{ a.exclusiveArea ?? '—' }}</td>
                        <td class="text-right">{{ pct(a.ownershipRatio, 4) }}</td>
                        <td><span :class="['badge', attendanceBadges[a.attendanceStatus]]">{{ a.attendanceStatusName || attendanceLabels[a.attendanceStatus] }}</span></td>
                        <td class="text-nowrap small">
                          {{ a.checkedInAt ? formatTime(a.checkedInAt) : '' }}
                          <span v-if="a.checkedOutAt" class="d-block text-muted">簽退 {{ formatTime(a.checkedOutAt) }}</span>
                        </td>
                        <td>
                          <template v-if="a.proxyName">
                            {{ a.proxyName }}
                            <a v-if="a.proxyDocument" :href="resolve(a.proxyDocument.url)" target="_blank" rel="noopener" class="small ml-1">委託書</a>
                            <span v-else :class="['small ml-1', a.proxyDocumentReceived ? 'text-success' : 'text-danger']">{{ a.proxyDocumentReceived ? '已收委託書' : '未收委託書' }}</span>
                          </template>
                        </td>
                        <td class="small">{{ a.checkedInBy ? a.checkedInBy.displayName : '' }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Motions -->
              <div v-if="opened.motions" v-show="tab === 'motions'">
                <div class="d-flex justify-content-end mb-2">
                  <button v-if="$can('meeting:export') && motions.length" type="button" class="btn btn-sm btn-default mr-1" @click="exportMotions">匯出議案總表</button>
                  <button v-if="canEdit && meeting.status !== 'closed'" type="button" class="btn btn-sm btn-success" @click="openMotion(null)">+ 新增議案</button>
                </div>
                <div v-if="motionError" class="alert alert-danger py-2" role="alert">{{ motionError }}</div>
                <div class="table-responsive">
                  <table class="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th scope="col">序號</th>
                        <th scope="col">議案</th>
                        <th scope="col">決議類型</th>
                        <th scope="col" class="text-right">出席（表決時）</th>
                        <th scope="col" class="text-right">贊成</th>
                        <th scope="col" class="text-right">反對</th>
                        <th scope="col">結果</th>
                        <th scope="col" class="text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-if="!motions.length"><td colspan="8" class="text-center text-muted py-3">尚無議案</td></tr>
                      <tr v-for="m in motions" :key="m.id">
                        <td>{{ m.seq }}</td>
                        <td>
                          {{ m.title }}
                          <div v-if="m.content" class="small text-muted text-pre-wrap">{{ m.content }}</div>
                        </td>
                        <td class="text-nowrap">{{ m.resolutionTypeName || resolutionLabels[m.resolutionType] }}</td>
                        <td class="text-right text-nowrap">{{ voted(m) ? `${m.baseHouseholds} 戶／${pct(m.baseRatio, 4)}` : '—' }}</td>
                        <td class="text-right text-nowrap">
                          <template v-if="voted(m)">
                            {{ m.approveHouseholds }} 戶／{{ pct(m.approveRatio, 4) }}
                            <span v-if="m.approvePercent" class="d-block small text-muted">出席的 {{ pct(m.approvePercent.households) }}／{{ pct(m.approvePercent.ratio) }}</span>
                          </template>
                          <template v-else>—</template>
                        </td>
                        <td class="text-right text-nowrap">{{ voted(m) ? `${m.rejectHouseholds} 戶／${pct(m.rejectRatio, 4)}` : '—' }}</td>
                        <td>
                          <span :class="['badge', resultBadges[m.result] || 'badge-light']">{{ m.resultName || resultLabels[m.result] }}</span>
                          <span v-if="m.note" class="d-block small text-muted">{{ m.note }}</span>
                        </td>
                        <td class="text-right text-nowrap">
                          <template v-if="canEdit && meeting.status === 'in_progress'">
                            <button v-if="!voted(m)" type="button" class="btn btn-xs btn-primary mr-1" @click="openVote(m)">表決</button>
                            <button v-else type="button" class="btn btn-xs btn-outline-secondary mr-1" @click="resetVote(m)">清除表決</button>
                          </template>
                          <template v-if="canEdit && meeting.status !== 'closed'">
                            <button type="button" class="btn btn-xs btn-default mr-1" @click="openMotion(m)">編輯</button>
                            <button v-if="!voted(m)" type="button" class="btn btn-xs btn-outline-danger" @click="removeMotion(m)">刪除</button>
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p v-if="canEdit && meeting.status !== 'in_progress' && meeting.status !== 'closed'" class="small text-muted mt-2 mb-0">會議進行中（第一戶報到後）才能登錄表決。</p>
              </div>

              <!-- Info and minutes -->
              <div v-show="tab === 'info'">
                <dl class="row mb-0">
                  <dt class="col-sm-3">同一代理人上限</dt>
                  <dd class="col-sm-9">全部戶數與持分的 {{ pct((meeting.proxyLimitRatio || 0.2) * 100) }}</dd>
                  <dt class="col-sm-3">議程</dt>
                  <dd class="col-sm-9"><a v-if="meeting.agendaFile" :href="resolve(meeting.agendaFile.url)" target="_blank" rel="noopener">{{ meeting.agendaFile.fileName }}</a><span v-else class="text-muted">未上傳</span></dd>
                  <dt class="col-sm-3">委託書範本</dt>
                  <dd class="col-sm-9"><a v-if="meeting.proxyForm" :href="resolve(meeting.proxyForm.url)" target="_blank" rel="noopener">{{ meeting.proxyForm.fileName }}</a><span v-else class="text-muted">未上傳</span></dd>
                  <dt class="col-sm-3">備註</dt>
                  <dd class="col-sm-9 text-pre-wrap">{{ meeting.note || '—' }}</dd>
                  <dt class="col-sm-3">發佈時間</dt>
                  <dd class="col-sm-9">{{ meeting.publishedAt ? formatTime(meeting.publishedAt) : '—' }}</dd>
                  <dt class="col-sm-3">開始／結束</dt>
                  <dd class="col-sm-9">{{ meeting.startedAt ? formatTime(meeting.startedAt) : '—' }} ／ {{ meeting.closedAt ? formatTime(meeting.closedAt) : '—' }}</dd>
                  <dt class="col-sm-3">會議紀錄</dt>
                  <dd class="col-sm-9">
                    <template v-if="meeting.minutesAnnouncement">
                      <router-link :to="`/announcements/${meeting.minutesAnnouncement.announcementUid}`">{{ meeting.minutesAnnouncement.title }}</router-link>
                      <span v-if="meeting.minutesAnnouncement.startDate" class="small text-muted ml-1">{{ meeting.minutesAnnouncement.startDate }} 公告</span>
                      <button v-if="canEdit && meeting.status === 'closed'" type="button" class="btn btn-xs btn-link text-danger" @click="unlinkMinutes">取消連結</button>
                    </template>
                    <template v-else-if="meeting.status === 'closed'">
                      <span :class="meeting.minutesOverdue ? 'text-danger' : 'text-muted'">尚未連結（期限 {{ meeting.minutesDueDate || '—' }}）</span>
                      <button v-if="canEdit" type="button" class="btn btn-xs btn-primary ml-2" @click="minutesOpen = true">連結會議紀錄公告</button>
                    </template>
                    <span v-else class="text-muted">會議結束後連結（應於會後 15 日內公告）</span>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </template>
      </div>
    </section>

    <meeting-form-modal :show="formOpen" :meeting="meeting" @close="formOpen = false" @saved="afterSave" />
    <template v-if="meeting">
      <motion-form-modal :show="motionForm.open" :meeting-uid="meeting.meetingUid" :motion="motionForm.motion" @close="motionForm.open = false" @saved="afterMotion" />
      <vote-modal :show="vote.open" :meeting-uid="meeting.meetingUid" :motion="vote.motion" @close="vote.open = false" @saved="afterMotion" />
      <minutes-link-modal :show="minutesOpen" :meeting-uid="meeting.meetingUid" @close="minutesOpen = false" @saved="afterSave" />
    </template>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import MeetingFormModal from "../components/meetings/MeetingFormModal.vue";
import MotionFormModal from "../components/meetings/MotionFormModal.vue";
import VoteModal from "../components/meetings/VoteModal.vue";
import MinutesLinkModal from "../components/meetings/MinutesLinkModal.vue";
import QuorumPanel from "../components/meetings/QuorumPanel.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime } from "../utils/datetime";
import {
  TYPE_LABELS, STATUS_LABELS, STATUS_BADGES, ATTENDANCE_LABELS, ATTENDANCE_BADGES,
  RESOLUTION_LABELS, RESULT_LABELS, RESULT_BADGES, percentText,
} from "../utils/meetings";

const TABS = { attendees: "出席名單", motions: "議案與表決", info: "會議資訊與紀錄" };

export default {
  name: "MeetingDetail",
  components: { AdminPageHeader, MeetingFormModal, MotionFormModal, VoteModal, MinutesLinkModal, QuorumPanel },
  data() {
    return {
      tabs: TABS,
      tab: "attendees",
      opened: { motions: false },
      typeLabels: TYPE_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      attendanceLabels: ATTENDANCE_LABELS,
      attendanceBadges: ATTENDANCE_BADGES,
      resolutionLabels: RESOLUTION_LABELS,
      resultLabels: RESULT_LABELS,
      resultBadges: RESULT_BADGES,
      meeting: null,
      loadError: "",
      actionError: "",
      quorum: null,
      quorumError: "",
      filters: { keyword: "", status: "", building: "" },
      attendees: [],
      buildings: [],
      loadingAttendees: false,
      attendeeError: "",
      motions: [],
      motionError: "",
      formOpen: false,
      minutesOpen: false,
      motionForm: { open: false, motion: null },
      vote: { open: false, motion: null },
    };
  },
  computed: {
    uid() {
      return this.$route.params.uid;
    },
    canEdit() {
      return this.$can("meeting:edit");
    },
    checkInOpen() {
      return !!this.meeting && (this.meeting.status === "published" || this.meeting.status === "in_progress");
    },
    // Spec 12 §2: only draft/published with nobody checked in yet.
    canGenerate() {
      const m = this.meeting;
      return !!m && (m.status === "draft" || (m.status === "published" && !m.presentCount));
    },
  },
  watch: {
    tab(value) {
      if (value === "motions" && !this.opened.motions) {
        this.opened.motions = true;
        this.loadMotions();
      }
    },
    "$route.query.tab": {
      immediate: true,
      handler(value) {
        if (value && TABS[value]) this.tab = value;
      },
    },
  },
  created() {
    this.load();
  },
  methods: {
    pct(value, digits) {
      return percentText(value, digits);
    },
    formatTime(value) {
      return formatTaipeiDateTime(value);
    },
    resolve(url) {
      return api.resolveUrl(url);
    },
    voted(m) {
      return m.result && m.result !== "pending";
    },
    async load() {
      try {
        const res = await api.getMeeting(this.uid);
        this.meeting = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取會議失敗：" + api.getErrorMessage(error);
        return;
      }
      this.loadAttendees();
      this.loadQuorum();
      if (this.opened.motions) this.loadMotions();
    },
    async loadQuorum() {
      if (!this.meeting.attendeeCount) {
        this.quorum = null;
        return;
      }
      try {
        const res = await api.getMeetingQuorum(this.uid);
        this.quorum = res.data;
        this.quorumError = "";
      } catch (error) {
        this.quorumError = "讀取出席統計失敗：" + api.getErrorMessage(error);
      }
    },
    attendeeParams() {
      const params = {};
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      return params;
    },
    async loadAttendees() {
      this.loadingAttendees = true;
      try {
        const res = await api.getMeetingAttendees(this.uid, this.attendeeParams());
        this.attendees = Array.isArray(res.data) ? res.data : [];
        if (!this.filters.building) {
          this.buildings = [...new Set(this.attendees.map((a) => a.building).filter(Boolean))];
        }
        this.attendeeError = "";
      } catch (error) {
        this.attendeeError = "讀取出席名單失敗：" + api.getErrorMessage(error);
      } finally {
        this.loadingAttendees = false;
      }
    },
    async loadMotions() {
      try {
        const res = await api.getMeetingMotions(this.uid);
        this.motions = Array.isArray(res.data) ? res.data : [];
        this.motionError = "";
      } catch (error) {
        this.motionError = "讀取議案失敗：" + api.getErrorMessage(error);
      }
    },
    async run(action, failPrefix) {
      this.actionError = "";
      try {
        await action();
        await this.load();
        return true;
      } catch (error) {
        this.actionError = `${failPrefix}：${api.getErrorMessage(error)}`;
        return false;
      }
    },
    async generate(allowMissing) {
      const again = this.meeting.attendeeCount && !allowMissing;
      const go = async () => {
        this.actionError = "";
        try {
          const res = await api.generateMeetingAttendees(this.uid, allowMissing);
          const r = res.data || {};
          await this.load();
          alert(`已產生出席名單：${r.attendeeCount} 戶，持分合計 ${percentText(r.totalRatio, 4)}${r.missing ? `；${r.missing} 戶沒有持分，以 0% 列入` : ""}。`);
        } catch (error) {
          const details = api.getErrorDetails(error);
          if (error.response && error.response.status === 409 && details.length && !allowMissing) {
            const list = details.slice(0, 20).join("、") + (details.length > 20 ? ` 等 ${details.length} 戶` : "");
            confirm(`${api.getErrorMessage(error)}\n\n${list}\n\n要先以 0% 列入名單嗎？（之後補齊產權再重新產生）`, () => this.generate(true));
            return;
          }
          this.actionError = "產生名單失敗：" + api.getErrorMessage(error);
        }
      };
      if (again) confirm("重新產生會以目前的戶別與產權覆蓋現有名單，確定嗎？", go);
      else go();
    },
    publish() {
      confirm("發佈後會通知名單上每一戶已開通的住戶，並建立行事曆事件。確定發佈嗎？", () => this.run(() => api.publishMeeting(this.uid), "發佈失敗"));
    },
    closeMeeting() {
      confirm("結束後名單、報到、議案都不能再修改，並開始計算會議紀錄公告期限（15 日）。確定結束會議嗎？", () => this.run(() => api.closeMeeting(this.uid), "結束失敗"));
    },
    remove() {
      confirm("確定刪除這個草稿會議？名單與議案會一起刪除。", async () => {
        try {
          await api.deleteMeeting(this.uid);
          this.$router.push("/meetings");
        } catch (error) {
          this.actionError = "刪除失敗：" + api.getErrorMessage(error);
        }
      });
    },
    unlinkMinutes() {
      confirm("確定取消連結會議紀錄？", () => this.run(() => api.updateMeeting(this.uid, { minutesAnnouncementUid: "" }), "取消連結失敗"));
    },
    afterSave(detail) {
      this.formOpen = false;
      this.minutesOpen = false;
      if (detail && detail.meetingUid) this.meeting = detail;
      this.load();
    },
    exportAttendees() {
      api.exportMeetingAttendees(this.uid, this.attendeeParams()).catch((error) => alert("匯出失敗：" + api.getErrorMessage(error)));
    },
    exportMotions() {
      api.exportMeetingMotions(this.uid).catch((error) => alert("匯出失敗：" + api.getErrorMessage(error)));
    },
    openMotion(motion) {
      this.motionForm = { open: true, motion };
    },
    openVote(motion) {
      this.vote = { open: true, motion };
    },
    afterMotion() {
      this.motionForm.open = false;
      this.vote.open = false;
      this.opened.motions = true;
      this.load();
    },
    removeMotion(m) {
      confirm(`確定刪除議案「${m.title}」？`, async () => {
        try {
          await api.deleteMeetingMotion(m.id);
          this.load();
        } catch (error) {
          this.motionError = "刪除失敗：" + api.getErrorMessage(error);
        }
      });
    },
    resetVote(m) {
      confirm(`確定清除議案「${m.title}」的表決結果？`, async () => {
        try {
          await api.resetMeetingMotionVote(m.id);
          this.load();
        } catch (error) {
          this.motionError = "清除失敗：" + api.getErrorMessage(error);
        }
      });
    },
  },
};
</script>
