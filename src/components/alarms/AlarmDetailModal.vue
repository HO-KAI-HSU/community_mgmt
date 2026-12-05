<template>
  <app-modal :show="show" :title="alarm ? `告警 #${alarm.id}` : '告警'" size="lg" @close="$emit('close')">
    <div v-if="loadError" class="alert alert-danger py-2" role="alert">{{ loadError }}</div>
    <template v-if="alarm">
      <div class="d-flex flex-wrap align-items-center mb-3">
        <span :class="['badge', 'mr-2', levelBadges[alarm.level]]">{{ levelText(alarm.level) }}</span>
        <strong class="mr-2">{{ alarm.message }}</strong>
        <span v-if="alarm.value" class="text-muted mr-2">{{ alarm.value }}{{ alarm.unit ? ` ${alarm.unit}` : '' }}</span>
        <span :class="['badge', statusBadge(alarm)]" data-test="detail-status">{{ statusText(alarm) }}</span>
        <span v-if="alarm.escalatedAt" class="badge badge-dark ml-1" :title="`${fmt(alarm.escalatedAt)} 已再通知`">已升級提醒</span>
      </div>

      <dl class="row small mb-2">
        <dt class="col-sm-2">點位</dt>
        <dd class="col-sm-4">
          <template v-if="alarm.point">{{ alarm.point.pointName || alarm.point.pointCode }}<span class="text-muted">（{{ alarm.point.pointCode }}）</span></template>
          <template v-else>—</template>
        </dd>
        <dt class="col-sm-2">設備</dt>
        <dd class="col-sm-4">{{ (alarm.point && alarm.point.deviceName) || '—' }}</dd>
        <dt class="col-sm-2">位置</dt>
        <dd class="col-sm-4">{{ (alarm.point && alarm.point.location) || alarm.location || '—' }}</dd>
        <dt class="col-sm-2">類別</dt>
        <dd class="col-sm-4">{{ (alarm.point && alarm.point.category) || '—' }}</dd>
        <dt class="col-sm-2">來源</dt>
        <dd class="col-sm-4">{{ sourceText(alarm) }}<span v-if="alarm.sourceEventId" class="text-muted">（{{ alarm.sourceEventId }}）</span></dd>
        <dt class="col-sm-2">次數</dt>
        <dd class="col-sm-4">{{ alarm.occurrences }}</dd>
        <dt class="col-sm-2">發生時間</dt>
        <dd class="col-sm-4">{{ fmt(alarm.occurredAt) }}</dd>
        <dt class="col-sm-2">最後偵測</dt>
        <dd class="col-sm-4">{{ fmt(alarm.lastDetectedAt) || '—' }}</dd>
        <template v-if="alarm.recoveredAt">
          <dt class="col-sm-2">恢復時間</dt>
          <dd class="col-sm-4">{{ fmt(alarm.recoveredAt) }}</dd>
        </template>
        <template v-if="alarm.acknowledgedAt">
          <dt class="col-sm-2">確認</dt>
          <dd class="col-sm-4">{{ by(alarm.acknowledgedBy) }} {{ fmt(alarm.acknowledgedAt) }}</dd>
        </template>
        <template v-if="alarm.resolvedAt">
          <dt class="col-sm-2">結案</dt>
          <dd class="col-sm-4">{{ alarm.resolution === 'auto' ? '自動恢復' : by(alarm.resolvedBy) }} {{ fmt(alarm.resolvedAt) }}</dd>
        </template>
      </dl>

      <h6 class="mt-3">處理歷程</h6>
      <ul class="list-unstyled alarm-logs border rounded p-2 mb-3" data-test="alarm-logs">
        <li v-if="!logs.length" class="text-muted small">沒有紀錄</li>
        <li v-for="(log, i) in logs" :key="i" class="small mb-1">
          <span class="text-muted text-nowrap mr-2">{{ fmtSeconds(log.at) }}</span>
          <strong class="mr-1">{{ log.actionName || log.action }}</strong>
          <span v-if="log.by" class="text-muted mr-1">{{ log.by.displayName }}</span>
          <span v-if="log.note">：{{ log.note }}</span>
        </li>
      </ul>

      <form v-if="canEdit" id="alarm-action-form" novalidate @submit.prevent>
        <div class="form-group mb-2">
          <label for="ad-note">處理備註</label>
          <textarea id="ad-note" v-model="note" rows="2" maxlength="500" class="form-control" :class="{ 'is-invalid': noteError }"
            :placeholder="canResolve(alarm) ? '結案必填；確認可不填' : '補充說明'"></textarea>
          <div v-if="noteError" class="invalid-feedback">{{ noteError }}</div>
        </div>
      </form>
      <div v-if="errorMessage" class="alert alert-danger py-2 mb-0" role="alert">{{ errorMessage }}</div>
    </template>

    <template #footer>
      <button type="button" class="btn btn-default mr-auto" @click="$emit('close')">關閉</button>
      <template v-if="alarm && canEdit">
        <button type="button" class="btn btn-outline-secondary" :disabled="saving" @click="act('note')">新增備註</button>
        <button v-if="canAcknowledge(alarm)" type="button" class="btn btn-warning" :disabled="saving" @click="act('acknowledge')">確認收到</button>
        <button v-if="canResolve(alarm)" type="button" class="btn btn-success" :disabled="saving" @click="act('resolve')">結案</button>
      </template>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime, formatTaipeiDateTimeSeconds } from "../../utils/datetime";
import { LEVEL_BADGES, levelText, statusText, statusBadge, canAcknowledge, canResolve, sourceText } from "../../utils/alarms";

export default {
  name: "AlarmDetailModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    alarmId: { type: [Number, String], default: null },
  },
  emits: ["close", "changed"],
  data() {
    return { alarm: null, logs: [], loadError: "", note: "", noteError: "", errorMessage: "", saving: false, levelBadges: LEVEL_BADGES };
  },
  computed: {
    canEdit() {
      return this.$can("alarm:edit");
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.alarm = null;
      this.logs = [];
      this.note = "";
      this.noteError = "";
      this.errorMessage = "";
      this.load();
    },
  },
  methods: {
    levelText,
    statusText,
    statusBadge,
    canAcknowledge,
    canResolve,
    sourceText,
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    fmtSeconds(value) {
      return formatTaipeiDateTimeSeconds(value);
    },
    by(user) {
      return user ? user.displayName : "";
    },
    async load() {
      try {
        const res = await api.getAlarm(this.alarmId);
        this.alarm = res.data;
        this.logs = Array.isArray(res.data.logs) ? res.data.logs : [];
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取告警失敗：" + api.getErrorMessage(error);
      }
    },
    async act(action) {
      const note = this.note.trim();
      this.noteError = "";
      this.errorMessage = "";
      if ((action === "resolve" || action === "note") && !note) {
        this.noteError = action === "resolve" ? "結案請填寫處理備註" : "請輸入備註";
        return;
      }
      this.saving = true;
      try {
        if (action === "acknowledge") await api.acknowledgeAlarm(this.alarm.id, note);
        else if (action === "resolve") await api.resolveAlarm(this.alarm.id, note);
        else await api.addAlarmNote(this.alarm.id, note);
        this.note = "";
        this.$emit("changed");
        await this.load();
      } catch (error) {
        this.errorMessage = api.getErrorMessage(error);
        // 409: someone else already acknowledged or resolved it.
        if (error.response && error.response.status === 409) {
          this.$emit("changed");
          await this.load();
        }
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.alarm-logs { max-height: 30vh; overflow-y: auto; }
</style>
