<template>
  <div :class="['quorum-panel', { 'quorum-large': large }]">
    <div v-if="!quorum" class="text-muted">{{ error || '讀取出席統計中…' }}</div>
    <template v-else>
      <div class="d-flex flex-wrap align-items-baseline quorum-figures">
        <div class="mr-4 mb-1">
          出席 <strong data-test="attending">{{ quorum.attendingHouseholds }}</strong> / {{ quorum.totalHouseholds }} 戶
          <span class="text-muted">（{{ pct(quorum.householdPercent) }}）</span>
        </div>
        <div class="mr-4 mb-1">持分 <strong>{{ pct(quorum.ratioPercent) }}</strong></div>
        <div class="mr-4 mb-1 text-muted small">本人 {{ quorum.presentHouseholds }}・代理 {{ quorum.proxyHouseholds }}</div>
        <div v-if="quorum.attendingArea !== undefined && quorum.attendingArea !== null" class="mb-1 text-muted small">出席面積 {{ quorum.attendingArea }} ㎡</div>
      </div>
      <ul class="list-unstyled mb-0">
        <li v-for="t in thresholds" :key="t.key" class="threshold-row">
          <span :class="['badge mr-2', t.met ? 'badge-success' : 'badge-secondary']">{{ t.met ? '已達成' : '未達' }}</span>
          門檻（{{ t.name }}）：{{ text(t) }}
        </li>
      </ul>
      <div v-if="capped.length" class="small text-muted mt-1">
        持分超過五分之一，超過部分不計入（分母也扣除）：
        <span v-for="(c, i) in capped" :key="i" class="mr-2">{{ c.householdLabel || c.householdUid }} 計入 {{ pct(c.countedRatio, 4) }}</span>
      </div>
      <div v-if="error" class="small text-warning mt-1">{{ error }}</div>
    </template>
  </div>
</template>

<script>
import { percentText, thresholdText, thresholdList } from "../../utils/meetings";

export default {
  name: "QuorumPanel",
  props: {
    quorum: { type: Object, default: null },
    large: { type: Boolean, default: false },
    error: { type: String, default: "" },
  },
  computed: {
    thresholds() {
      return thresholdList(this.quorum && this.quorum.thresholds);
    },
    capped() {
      return (this.quorum && this.quorum.cappedHouseholds) || [];
    },
  },
  methods: {
    pct(value, digits) {
      return percentText(value, digits);
    },
    text(t) {
      return thresholdText(t);
    },
  },
};
</script>

<style scoped>
.quorum-large .quorum-figures { font-size: 1.5rem; }
.quorum-large .threshold-row { font-size: 1.15rem; }
.threshold-row { margin-top: 0.15rem; }
</style>
