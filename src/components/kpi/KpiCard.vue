<template>
  <div class="kpi-card h-100" :data-kpi="card.key">
    <div class="kpi-label">{{ card.name }}</div>
    <div class="kpi-value">{{ valueText(card.value, card.unit) }}</div>
    <div class="kpi-meta">
      <span v-if="change" :class="['kpi-delta', change.good === true ? 'good' : change.good === false ? 'bad' : 'flat']" data-test="kpi-delta">
        <i v-if="change.direction !== 'flat'" :class="change.direction === 'up' ? 'fas fa-arrow-up' : 'fas fa-arrow-down'" aria-hidden="true"></i>
        {{ change.text }}<span class="sr-only">{{ change.good === true ? '（變好）' : change.good === false ? '（變差）' : '' }}</span>
      </span>
      <span class="text-muted">{{ change ? `較${previousLabel}` : `${previousLabel}無資料` }}</span>
    </div>
    <div v-if="basis" class="kpi-basis">{{ basis }}</div>

    <div class="kpi-spark" @pointerleave="hover = null">
      <svg
        v-if="spark.points.length"
        :viewBox="`0 0 ${width} ${height}`"
        :width="width"
        :height="height"
        role="img"
        :aria-label="`${card.name}近 12 個月趨勢`"
        @pointermove="move"
      >
        <polyline v-for="(seg, i) in spark.segments" :key="i" :points="seg" class="spark-line" />
        <line v-if="hoverPoint" :x1="hoverPoint.x" :x2="hoverPoint.x" y1="0" :y2="height" class="spark-cross" />
        <circle v-if="last && last.y !== null" :cx="last.x" :cy="last.y" r="3" class="spark-current" />
        <circle v-if="hoverPoint && hoverPoint.y !== null" :cx="hoverPoint.x" :cy="hoverPoint.y" r="3" class="spark-hover" />
      </svg>
      <div class="kpi-readout" aria-live="polite">
        <template v-if="hoverPoint"><strong>{{ valueText(hoverPoint.value, card.unit) }}</strong> {{ hoverPoint.label }}</template>
        <template v-else>&nbsp;</template>
      </div>
    </div>
  </div>
</template>

<script>
// Stat tile: value, change vs the previous period (colored by betterWhen, with an arrow
// and text), and a 12-month sparkline with a hover readout. The table view is on the page.
import { valueText, delta, sparkline, basisText } from "../../utils/kpi";

export default {
  name: "KpiCard",
  props: {
    card: { type: Object, required: true },
    period: { type: String, default: "month" },
  },
  data() {
    return { width: 180, height: 40, hover: null };
  },
  computed: {
    change() {
      return delta(this.card);
    },
    basis() {
      return basisText(this.card);
    },
    previousLabel() {
      return this.period === "year" ? "去年" : "上月";
    },
    spark() {
      return sparkline(this.card.trend, this.width, this.height);
    },
    last() {
      const pts = this.spark.points;
      return pts.length ? pts[pts.length - 1] : null;
    },
    hoverPoint() {
      return this.hover === null ? null : this.spark.points[this.hover];
    },
  },
  methods: {
    valueText,
    // Snap to the nearest month.
    move(event) {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * this.width;
      let best = 0;
      this.spark.points.forEach((p, i) => {
        if (Math.abs(p.x - x) < Math.abs(this.spark.points[best].x - x)) best = i;
      });
      this.hover = best;
    },
  },
};
</script>

<style scoped>
.kpi-card { background: #fff; border: 1px solid rgba(11, 11, 11, 0.1); border-radius: 6px; padding: 12px 14px; }
.kpi-label { color: #52514e; font-size: 0.875rem; }
.kpi-value { font-size: 1.75rem; font-weight: 600; color: #0b0b0b; line-height: 1.2; }
.kpi-meta { font-size: 0.8rem; }
.kpi-delta { font-weight: 600; margin-right: 4px; }
.kpi-delta.good { color: #006300; }
.kpi-delta.bad { color: #b42318; }
.kpi-delta.flat { color: #52514e; }
.kpi-basis { font-size: 0.75rem; color: #898781; }
.kpi-spark { margin-top: 6px; }
.kpi-spark svg { display: block; max-width: 100%; height: auto; cursor: crosshair; }
.spark-line { fill: none; stroke: #898781; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.spark-current { fill: #1e6fd9; stroke: #fff; stroke-width: 2; }
.spark-hover { fill: #0b0b0b; stroke: #fff; stroke-width: 2; }
.spark-cross { stroke: #c3c2b7; stroke-width: 1; }
.kpi-readout { font-size: 0.75rem; color: #52514e; min-height: 1.1em; }
</style>
