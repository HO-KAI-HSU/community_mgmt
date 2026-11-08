<template>
  <div class="community-admin checkin-page">
    <admin-page-header :title="meeting ? `報到：${meeting.title}` : '區權會報到'" active-label="區權會" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="meeting">
          <div class="d-flex flex-wrap align-items-center mb-2">
            <router-link :to="`/meetings/${meeting.meetingUid}`" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 會議明細</router-link>
            <span :class="['badge mr-2 mb-1', statusBadges[meeting.status]]">{{ meeting.statusName || statusLabels[meeting.status] }}</span>
            <span class="text-muted small mb-1">{{ meeting.meetingDate }} {{ meeting.startTime }}・{{ meeting.location || '未填地點' }}</span>
            <span class="ml-auto small text-muted mb-1" aria-live="polite">每 10 秒自動更新<span v-if="refreshedAt">・{{ refreshedAt }}</span></span>
          </div>

          <div class="card card-primary card-outline">
            <div class="card-body py-3">
              <quorum-panel :quorum="quorum" :error="pollError" large />
            </div>
          </div>

          <div v-if="!open" class="alert alert-warning" role="alert">
            {{ meeting.status === 'closed' ? '會議已結束，不能再報到。' : '會議尚未發佈，發佈後才能報到。' }}
          </div>

          <div class="card">
            <div class="card-body">
              <div class="form-row align-items-center mb-2">
                <div class="col-md-6 mb-2">
                  <label for="ci-keyword" class="sr-only">戶號、姓名或代理人</label>
                  <input id="ci-keyword" ref="keyword" v-model="keyword" type="search" class="form-control form-control-lg" placeholder="戶號、姓名或代理人，例如 A12F-1" autocomplete="off" />
                </div>
                <div class="col-md-6 mb-2">
                  <div class="btn-group btn-group-toggle" role="group" aria-label="出席狀態">
                    <button v-for="(label, value) in statusFilters" :key="value" type="button"
                      :class="['btn', filter === value ? 'btn-primary' : 'btn-default']" :aria-pressed="filter === value" @click="filter = value">
                      {{ label }} <span class="badge badge-light ml-1">{{ counts[value] }}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div class="list-group checkin-list">
                <div v-if="!visible.length" class="list-group-item text-center text-muted py-4">{{ attendees.length ? '找不到符合的戶' : '沒有出席名單' }}</div>
                <div v-for="a in visible" :key="a.id" :class="['list-group-item', { 'list-group-item-primary': selectedId === a.id }]">
                  <button type="button" class="btn btn-link text-reset text-left p-0 w-100 attendee-row" :aria-expanded="selectedId === a.id" @click="select(a)">
                    <span class="font-weight-bold mr-3">{{ a.householdLabel }}</span>
                    <span class="mr-3">{{ a.ownerName || '—' }}</span>
                    <span class="text-muted mr-3">持分 {{ pct(a.ownershipRatio, 4) }}</span>
                    <span :class="['badge', attendanceBadges[a.attendanceStatus]]">{{ a.attendanceStatusName || attendanceLabels[a.attendanceStatus] }}</span>
                    <span v-if="a.attendanceStatus === 'proxy'" class="ml-2">代理人：{{ a.proxyName }}
                      <span :class="['small ml-1', a.proxyDocumentReceived ? 'text-success' : 'text-danger']">{{ a.proxyDocumentReceived ? '已收委託書' : '未收委託書' }}</span>
                    </span>
                  </button>

                  <div v-if="selectedId === a.id" class="checkin-form mt-3">
                    <!-- Not attending: check in -->
                    <form v-if="open && !attending(a)" novalidate @submit.prevent="checkIn(a)">
                      <div class="mb-2" role="radiogroup" aria-label="報到身分">
                        <div class="custom-control custom-radio custom-control-inline">
                          <input :id="`ci-self-${a.id}`" v-model="form.mode" type="radio" value="self" class="custom-control-input" />
                          <label class="custom-control-label" :for="`ci-self-${a.id}`">本人</label>
                        </div>
                        <div class="custom-control custom-radio custom-control-inline">
                          <input :id="`ci-proxy-${a.id}`" v-model="form.mode" type="radio" value="proxy" class="custom-control-input" />
                          <label class="custom-control-label" :for="`ci-proxy-${a.id}`">代理人</label>
                        </div>
                      </div>
                      <div v-if="form.mode === 'proxy'" class="form-row align-items-center">
                        <div class="col-sm-4 mb-2">
                          <label :for="`ci-name-${a.id}`" class="sr-only">代理人姓名</label>
                          <input :id="`ci-name-${a.id}`" v-model="form.proxyName" type="text" maxlength="50" class="form-control" placeholder="代理人姓名" />
                        </div>
                        <div class="col-sm-3 mb-2">
                          <div class="custom-control custom-checkbox">
                            <input :id="`ci-doc-${a.id}`" v-model="form.proxyDocumentReceived" type="checkbox" class="custom-control-input" />
                            <label class="custom-control-label" :for="`ci-doc-${a.id}`">已收代理委託書</label>
                          </div>
                        </div>
                        <div class="col-sm-5 mb-2">
                          <label :for="`ci-photo-${a.id}`" class="small text-muted mb-0 mr-1">委託書照片（選填）</label>
                          <input :id="`ci-photo-${a.id}`" type="file" accept="image/*,.pdf,.heic" capture="environment" class="form-control-file d-inline-block w-auto" @change="pickPhoto" />
                        </div>
                      </div>
                      <div v-if="form.mode === 'proxy' && proxyInfo" :class="['alert py-2', proxyInfo.over ? 'alert-warning' : 'alert-light']" role="status">
                        {{ proxyInfo.text }}
                      </div>
                      <div v-if="form.error" class="alert alert-danger py-2" role="alert">{{ form.error }}</div>
                      <button type="submit" class="btn btn-lg btn-success px-5" :disabled="busy">報 到</button>
                    </form>

                    <!-- Attending: details and actions -->
                    <div v-else-if="attending(a)">
                      <div class="text-muted small mb-2">
                        {{ formatTime(a.checkedInAt) }} 報到<span v-if="a.checkedInBy">・{{ a.checkedInBy.displayName }}</span>
                        <a v-if="a.proxyDocument" :href="resolve(a.proxyDocument.url)" target="_blank" rel="noopener" class="ml-2">委託書照片</a>
                      </div>
                      <div v-if="form.error" class="alert alert-danger py-2" role="alert">{{ form.error }}</div>
                      <template v-if="open">
                        <label v-if="a.attendanceStatus === 'proxy'" :class="['btn btn-outline-primary mr-2 mb-1', { disabled: busy }]" :for="`ci-doc-up-${a.id}`">
                          {{ a.proxyDocument ? '重新上傳委託書' : '上傳委託書照片' }}
                        </label>
                        <input v-if="a.attendanceStatus === 'proxy'" :id="`ci-doc-up-${a.id}`" type="file" accept="image/*,.pdf,.heic" capture="environment" class="d-none" @change="uploadDocument(a, $event)" />
                        <button type="button" class="btn btn-outline-secondary mr-2 mb-1" :disabled="busy" @click="checkOut(a)">簽退（離場）</button>
                        <button type="button" class="btn btn-outline-danger mb-1" :disabled="busy" @click="reset(a)">取消報到</button>
                      </template>
                    </div>
                    <div v-else class="text-muted">{{ a.attendanceStatusName || attendanceLabels[a.attendanceStatus] }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>

<script>
// Front-desk check-in (spec 12 §3–4). Needs only meeting:view.
// Quorum and the attendee list refresh quietly every 10 seconds, so several desks stay in step.
import AdminPageHeader from "../components/AdminPageHeader.vue";
import QuorumPanel from "../components/meetings/QuorumPanel.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime } from "../utils/datetime";
import {
  STATUS_LABELS, STATUS_BADGES, ATTENDANCE_LABELS, ATTENDANCE_BADGES,
  isAttending, normalizeProxyName, proxyTotals, exceedsProxyLimit, percentText,
} from "../utils/meetings";

const POLL_MS = 10000;
const FILTERS = { all: "全部", absent: "未報到", attending: "已出席", left: "已簽退" };

function searchKey(text) {
  return normalizeProxyName(text).replace(/[棟_-]/g, "");
}

function emptyForm() {
  return { mode: "self", proxyName: "", proxyDocumentReceived: false, photo: null, error: "" };
}

export default {
  name: "MeetingCheckIn",
  components: { AdminPageHeader, QuorumPanel },
  data() {
    return {
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      attendanceLabels: ATTENDANCE_LABELS,
      attendanceBadges: ATTENDANCE_BADGES,
      statusFilters: FILTERS,
      meeting: null,
      loadError: "",
      quorum: null,
      pollError: "",
      refreshedAt: "",
      attendees: [],
      keyword: "",
      filter: "all",
      selectedId: null,
      form: emptyForm(),
      busy: false,
      timer: null,
    };
  },
  computed: {
    uid() {
      return this.$route.params.uid;
    },
    open() {
      return !!this.meeting && (this.meeting.status === "published" || this.meeting.status === "in_progress");
    },
    counts() {
      const result = { all: this.attendees.length, absent: 0, attending: 0, left: 0 };
      this.attendees.forEach((a) => {
        if (isAttending(a.attendanceStatus)) result.attending += 1;
        else if (a.attendanceStatus === "left") result.left += 1;
        else result.absent += 1;
      });
      return result;
    },
    visible() {
      const key = searchKey(this.keyword);
      return this.attendees.filter((a) => {
        if (this.filter === "absent" && a.attendanceStatus !== "absent") return false;
        if (this.filter === "attending" && !isAttending(a.attendanceStatus)) return false;
        if (this.filter === "left" && a.attendanceStatus !== "left") return false;
        if (!key) return true;
        return [a.householdUid, a.householdLabel, a.ownerName, a.proxyName].some((v) => v && searchKey(v).includes(key));
      });
    },
    selected() {
      return this.attendees.find((a) => a.id === this.selectedId) || null;
    },
    // "林小姐已代理 2 戶（持分 0.9%）" plus a warning when one more would pass the limit.
    proxyInfo() {
      const a = this.selected;
      const name = this.form.proxyName.trim();
      if (!a || !name || !this.quorum) return null;
      const totals = proxyTotals(this.attendees, name, a.id);
      const over = exceedsProxyLimit(totals, a.ownershipRatio, this.quorum.totalHouseholds, this.quorum.totalRatio, this.meeting.proxyLimitRatio);
      const limit = `${Math.round((Number(this.meeting.proxyLimitRatio) || 0.2) * 10000) / 100}%`;
      const done = totals.households ? `「${name}」已代理 ${totals.households} 戶（持分 ${percentText(totals.ratio, 4)}）` : `「${name}」目前沒有代理其他戶`;
      return { over, text: over ? `${done}；再代理這戶會超過全部的 ${limit}，系統會擋下。` : `${done}。` };
    },
  },
  watch: {
    "form.mode"(mode) {
      if (mode === "self") this.form.proxyName = "";
    },
  },
  async created() {
    await this.load();
    this.timer = setInterval(this.poll, POLL_MS);
  },
  beforeUnmount() {
    clearInterval(this.timer);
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
    attending(a) {
      return isAttending(a.attendanceStatus);
    },
    stamp() {
      this.refreshedAt = formatTaipeiDateTime(new Date().toISOString()).slice(-8);
    },
    async load() {
      try {
        const [meeting, attendees, quorum] = await Promise.all([api.getMeeting(this.uid), api.getMeetingAttendees(this.uid), api.getMeetingQuorum(this.uid)]);
        this.meeting = meeting.data;
        this.attendees = Array.isArray(attendees.data) ? attendees.data : [];
        this.quorum = quorum.data;
        this.loadError = "";
        this.stamp();
      } catch (error) {
        this.loadError = "讀取會議失敗：" + api.getErrorMessage(error);
      }
    },
    async poll() {
      if (!this.meeting || this.busy || (typeof document !== "undefined" && document.hidden)) return;
      try {
        const [attendees, quorum] = await Promise.all([api.getMeetingAttendees(this.uid, undefined, true), api.getMeetingQuorum(this.uid, true)]);
        if (this.busy) return; // a desk action finished meanwhile; its own result is newer
        this.attendees = Array.isArray(attendees.data) ? attendees.data : this.attendees;
        this.quorum = quorum.data;
        this.pollError = "";
        this.stamp();
      } catch (error) {
        this.pollError = "自動更新失敗：" + api.getErrorMessage(error);
      }
    },
    select(a) {
      if (this.selectedId === a.id) {
        this.selectedId = null;
        return;
      }
      this.selectedId = a.id;
      this.form = emptyForm();
    },
    pickPhoto(event) {
      this.form.photo = (event.target.files && event.target.files[0]) || null;
    },
    apply(result) {
      if (!result) return;
      if (result.attendee) {
        const index = this.attendees.findIndex((x) => x.id === result.attendee.id);
        if (index >= 0) this.attendees.splice(index, 1, result.attendee);
      }
      if (result.quorum) this.quorum = result.quorum;
      if (this.meeting.status === "published" && this.attendees.some((x) => x.attendanceStatus !== "absent")) {
        this.meeting = { ...this.meeting, status: "in_progress", statusName: STATUS_LABELS.in_progress };
      }
    },
    // Run a desk action; on 409 (e.g. another desk got there first) show the message and reload.
    async act(run) {
      this.form.error = "";
      this.busy = true;
      try {
        const res = await run();
        this.apply(res.data);
        return true;
      } catch (error) {
        this.form.error = api.getErrorMessage(error);
        if (error.response && error.response.status === 409) {
          this.busy = false;
          await this.poll();
        }
        return false;
      } finally {
        this.busy = false;
      }
    },
    async checkIn(a) {
      const f = this.form;
      let data = { mode: "self" };
      if (f.mode === "proxy") {
        const name = f.proxyName.trim();
        if (!name) {
          f.error = "請輸入代理人姓名";
          return;
        }
        data = { mode: "proxy", proxyName: name, proxyDocumentReceived: f.proxyDocumentReceived || !!f.photo };
      }
      const photo = f.mode === "proxy" ? f.photo : null;
      const ok = await this.act(() => api.checkInMeetingAttendee(a.id, data));
      if (!ok) return;
      if (photo) {
        const uploaded = await this.act(() => api.uploadProxyDocument(a.id, photo));
        if (!uploaded) {
          this.form.error = `已報到，但委託書照片上傳失敗：${this.form.error}。可以再按「上傳委託書照片」重試。`;
          return;
        }
      }
      this.form = emptyForm();
      this.keyword = "";
      this.$nextTick(() => this.$refs.keyword && this.$refs.keyword.focus());
    },
    uploadDocument(a, event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) this.act(() => api.uploadProxyDocument(a.id, file));
    },
    checkOut(a) {
      confirm(`確定 ${a.householdLabel} 簽退離場？簽退後不計入出席。`, () => this.act(() => api.checkOutMeetingAttendee(a.id)));
    },
    reset(a) {
      confirm(`確定取消 ${a.householdLabel} 的報到？報到時間、代理人與委託書都會清除。`, () => this.act(() => api.resetMeetingAttendee(a.id)));
    },
  },
};
</script>

<style scoped>
.checkin-page .attendee-row { font-size: 1.15rem; }
.checkin-page .checkin-form { font-size: 1.05rem; }
.checkin-list { max-height: 60vh; overflow-y: auto; }
</style>
