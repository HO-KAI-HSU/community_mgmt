<template>
  <app-modal :show="show" :title="motion ? `表決：${motion.seq}. ${motion.title}` : '表決'" size="lg" @close="$emit('close')">
    <template v-if="motion">
      <p class="mb-2">
        <span class="badge badge-info mr-1">{{ motion.resolutionTypeName || resolutionLabels[motion.resolutionType] }}</span>
        <span class="small text-muted">{{ motion.resolutionType === 'special' ? '贊成戶數與持分都需達出席的 3/4 以上' : '贊成戶數與持分都需超過出席的 1/2' }}</span>
      </p>
      <p v-if="quorum" class="small mb-2">
        目前出席 {{ quorum.attendingHouseholds }} 戶、持分 {{ pct(quorum.attendingRatio, 4) }}。表決以這個時點的出席數為基準；出席未達門檻時結果為不通過。
      </p>

      <div class="btn-group btn-group-sm mb-3" role="group" aria-label="登錄方式">
        <button type="button" :class="['btn', mode === 'households' ? 'btn-primary' : 'btn-default']" :aria-pressed="mode === 'households'" @click="mode = 'households'">逐戶勾選</button>
        <button type="button" :class="['btn', mode === 'totals' ? 'btn-primary' : 'btn-default']" :aria-pressed="mode === 'totals'" @click="mode = 'totals'">輸入合計</button>
      </div>

      <div v-if="mode === 'households'">
        <div class="d-flex flex-wrap align-items-center mb-2 small">
          <span class="mr-3">贊成 <strong>{{ tally.approve.households }}</strong> 戶（{{ pct(tally.approve.ratio, 4) }}）</span>
          <span class="mr-3">反對 <strong>{{ tally.reject.households }}</strong> 戶（{{ pct(tally.reject.ratio, 4) }}）</span>
          <span class="text-muted mr-3">未表態 {{ attending.length - tally.approve.households - tally.reject.households }} 戶</span>
          <span class="ml-auto">
            <button type="button" class="btn btn-sm btn-default mr-1" @click="setAll('approve')">全部贊成</button>
            <button type="button" class="btn btn-sm btn-default" @click="setAll('')">全部清除</button>
          </span>
        </div>
        <div class="vote-list border rounded">
          <table class="table table-sm mb-0">
            <thead><tr><th scope="col">戶別</th><th scope="col">區權人／代理人</th><th scope="col" class="text-right">計入持分</th><th scope="col">表決</th></tr></thead>
            <tbody>
              <tr v-if="!attending.length"><td colspan="4" class="text-center text-muted py-3">{{ loadingAttendees ? '讀取中…' : '目前沒有出席的戶' }}</td></tr>
              <tr v-for="a in attending" :key="a.id">
                <td class="text-nowrap">{{ a.householdLabel }}</td>
                <td>{{ a.attendanceStatus === 'proxy' ? `代理：${a.proxyName}` : a.ownerName }}</td>
                <td class="text-right">
                  {{ pct(counted(a), 4) }}
                  <span v-if="counted(a) !== a.ownershipRatio" class="d-block small text-muted" :title="`持分 ${pct(a.ownershipRatio, 4)} 超過五分之一，只計入上限`">原 {{ pct(a.ownershipRatio, 4) }}</span>
                </td>
                <td class="text-nowrap">
                  <div v-for="opt in voteOptions" :key="opt.value" class="custom-control custom-radio custom-control-inline">
                    <input :id="`v-${a.id}-${opt.value || 'none'}`" v-model="choices[a.id]" type="radio" :value="opt.value" class="custom-control-input" />
                    <label class="custom-control-label" :for="`v-${a.id}-${opt.value || 'none'}`">{{ opt.label }}</label>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <small class="form-text text-muted">持分超過全部五分之一的戶，超過部分不計入（規約第七條）；最後以系統計算為準。</small>
      </div>

      <p v-if="mode === 'totals'" class="small text-muted mb-2">持分請填計入的持分（超過五分之一的戶以上限計），合計不可超過出席持分 {{ quorum ? pct(quorum.attendingRatio, 4) : '' }}。</p>
      <div v-if="mode === 'totals'" class="form-row">
        <div class="form-group col-sm-3">
          <label for="v-ah">贊成戶數</label>
          <input id="v-ah" v-model.number="totals.approveHouseholds" type="number" min="0" step="1" class="form-control" />
        </div>
        <div class="form-group col-sm-3">
          <label for="v-ar">贊成持分（%）</label>
          <input id="v-ar" v-model.number="totals.approveRatio" type="number" min="0" step="0.0001" class="form-control" />
        </div>
        <div class="form-group col-sm-3">
          <label for="v-rh">反對戶數</label>
          <input id="v-rh" v-model.number="totals.rejectHouseholds" type="number" min="0" step="1" class="form-control" />
        </div>
        <div class="form-group col-sm-3">
          <label for="v-rr">反對持分（%）</label>
          <input id="v-rr" v-model.number="totals.rejectRatio" type="number" min="0" step="0.0001" class="form-control" />
        </div>
      </div>

      <div v-if="errorMessage" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ errorMessage }}</div>
    </template>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="button" class="btn btn-primary" :disabled="saving || !motion" @click="submit">登錄表決結果</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { RESOLUTION_LABELS, isAttending, percentText, voteTotalsError, countedRatio } from "../../utils/meetings";

const VOTE_OPTIONS = [
  { value: "approve", label: "贊成" },
  { value: "reject", label: "反對" },
  { value: "", label: "未表態" },
];

export default {
  name: "VoteModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    meetingUid: { type: String, required: true },
    motion: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return {
      resolutionLabels: RESOLUTION_LABELS,
      voteOptions: VOTE_OPTIONS,
      mode: "households",
      attendees: [],
      loadingAttendees: false,
      quorum: null,
      choices: {},
      totals: {},
      errorMessage: "",
      saving: false,
    };
  },
  computed: {
    attending() {
      return this.attendees.filter((a) => isAttending(a.attendanceStatus));
    },
    tally() {
      const result = { approve: { households: 0, ratio: 0 }, reject: { households: 0, ratio: 0 } };
      this.attending.forEach((a) => {
        const side = result[this.choices[a.id]];
        if (side) {
          side.households += 1;
          side.ratio += countedRatio(a, this.quorum);
        }
      });
      return result;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      this.mode = "households";
      this.choices = {};
      this.totals = { approveHouseholds: "", approveRatio: "", rejectHouseholds: "", rejectRatio: "" };
      this.errorMessage = "";
      this.load();
    },
  },
  methods: {
    pct(value, digits) {
      return percentText(value, digits);
    },
    counted(a) {
      return countedRatio(a, this.quorum);
    },
    async load() {
      this.loadingAttendees = true;
      try {
        const [attendees, quorum] = await Promise.all([api.getMeetingAttendees(this.meetingUid), api.getMeetingQuorum(this.meetingUid)]);
        this.attendees = Array.isArray(attendees.data) ? attendees.data : [];
        this.quorum = quorum.data;
        const choices = {};
        this.attendees.forEach((a) => { choices[a.id] = ""; });
        this.choices = choices;
      } catch (error) {
        this.errorMessage = "讀取出席名單失敗：" + api.getErrorMessage(error);
      } finally {
        this.loadingAttendees = false;
      }
    },
    setAll(value) {
      this.attending.forEach((a) => { this.choices[a.id] = value; });
    },
    payload() {
      if (this.mode === "households") {
        const ids = (side) => this.attending.filter((a) => this.choices[a.id] === side).map((a) => a.id);
        const data = { approveAttendeeIds: ids("approve"), rejectAttendeeIds: ids("reject") };
        if (!data.approveAttendeeIds.length && !data.rejectAttendeeIds.length) {
          this.errorMessage = "請至少勾選一戶贊成或反對";
          return null;
        }
        return data;
      }
      const q = this.quorum || {};
      const error = voteTotalsError(this.totals, q.attendingHouseholds ?? 0, q.attendingRatio ?? 0);
      if (error) {
        this.errorMessage = error;
        return null;
      }
      const t = this.totals;
      return { approveHouseholds: t.approveHouseholds, approveRatio: t.approveRatio, rejectHouseholds: t.rejectHouseholds, rejectRatio: t.rejectRatio };
    },
    async submit() {
      this.errorMessage = "";
      const data = this.payload();
      if (!data) return;
      this.saving = true;
      try {
        const res = await api.voteMeetingMotion(this.motion.id, data);
        this.$emit("saved", res.data);
      } catch (error) {
        this.errorMessage = "登錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.vote-list { max-height: 45vh; overflow-y: auto; }
</style>
