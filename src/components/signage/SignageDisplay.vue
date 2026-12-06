<template>
  <div class="signage" :class="{ compact }" data-test="signage-display">
    <header class="signage-header">
      <span class="signage-community">{{ content.communityName }}</span>
      <span class="signage-clock">{{ clock }}</span>
    </header>
    <div class="signage-body">
      <section v-if="announcements.length || !calendar.length" class="signage-main" aria-label="公告">
        <template v-if="current">
          <h2 class="signage-title"><span v-if="current.isPinned" class="signage-pin">📌</span>{{ current.title }}</h2>
          <p class="signage-summary">{{ current.summary }}</p>
          <img v-if="current.imageUrl" :src="current.imageUrl" alt="" class="signage-image" />
          <div v-if="announcements.length > 1" class="signage-dots" aria-hidden="true">
            <span v-for="(a, i) in announcements" :key="i" :class="['dot', { on: i === index }]"></span>
          </div>
        </template>
        <p v-else class="signage-empty">目前沒有公告</p>
      </section>
      <aside v-if="calendar.length" class="signage-side" aria-label="近期行事">
        <h3>近期行事</h3>
        <ul>
          <li v-for="(e, i) in calendar" :key="i">
            <span class="when">{{ eventWhen(e) }}</span>
            <span class="what">{{ e.title }}<small v-if="e.location">・{{ e.location }}</small></span>
          </li>
        </ul>
      </aside>
    </div>
    <span v-if="offline" class="signage-offline">離線</span>
  </div>
</template>

<script>
// Shared by the back-office preview and the public /s/{code} page (spec 18 §2.2):
// one announcement at a time every slideSeconds, upcoming events on the right.
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function md(date) {
  const [, m, d] = String(date).split("-");
  return `${Number(m)}/${Number(d)}`;
}

export default {
  name: "SignageDisplay",
  props: {
    content: { type: Object, required: true },
    offline: { type: Boolean, default: false },
    compact: { type: Boolean, default: false },
  },
  data() {
    return { index: 0, now: Date.now(), slideTimer: null, clockTimer: null };
  },
  computed: {
    announcements() {
      return this.content.announcements || [];
    },
    calendar() {
      return this.content.calendar || [];
    },
    current() {
      return this.announcements[this.index % Math.max(this.announcements.length, 1)] || null;
    },
    // Taiwan time, corrected by the server clock offset when given.
    clock() {
      const offset = this.content.serverTime ? Date.parse(this.content.serverTime) - this.loadedAt : 0;
      const t = new Date(this.now + (Number.isFinite(offset) ? offset : 0) + 8 * 3600 * 1000);
      const p = (n) => String(n).padStart(2, "0");
      return `${t.getUTCFullYear()}/${p(t.getUTCMonth() + 1)}/${p(t.getUTCDate())}（${WEEKDAYS[t.getUTCDay()]}） ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
    },
  },
  watch: {
    content() {
      this.loadedAt = Date.now();
      if (this.index >= this.announcements.length) this.index = 0;
      this.startSlides();
    },
  },
  created() {
    this.loadedAt = Date.now();
  },
  mounted() {
    this.startSlides();
    this.clockTimer = setInterval(() => { this.now = Date.now(); }, 15000);
  },
  beforeUnmount() {
    clearInterval(this.slideTimer);
    clearInterval(this.clockTimer);
  },
  methods: {
    startSlides() {
      clearInterval(this.slideTimer);
      const seconds = Number(this.content.slideSeconds) || 15;
      if (this.announcements.length > 1) {
        this.slideTimer = setInterval(() => {
          this.index = (this.index + 1) % this.announcements.length;
        }, seconds * 1000);
      }
    },
    eventWhen(e) {
      const day = e.endDate && e.endDate !== e.date ? `${md(e.date)}～${md(e.endDate)}` : md(e.date);
      return e.allDay || !e.time ? `${day} 全天` : `${day} ${e.time}`;
    },
  },
};
</script>

<style scoped>
.signage { position: relative; background: #0f1d2e; color: #f3f6fa; display: flex; flex-direction: column; min-height: 100vh; padding: 2.5vh 3vw; font-size: 2.2vh; }
.signage.compact { min-height: 360px; font-size: 13px; padding: 16px 20px; border-radius: 6px; }
.signage-header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(255, 255, 255, 0.2); padding-bottom: 1em; margin-bottom: 1.2em; }
.signage-community { font-size: 1.6em; font-weight: 600; }
.signage-clock { font-size: 1.3em; }
.signage-body { display: flex; gap: 2.5em; flex: 1; }
.signage-main { flex: 2; }
.signage-side { flex: 1; border-left: 1px solid rgba(255, 255, 255, 0.2); padding-left: 1.5em; }
.signage-side h3 { font-size: 1.3em; margin-bottom: 0.8em; }
.signage-side ul { list-style: none; padding: 0; margin: 0; }
.signage-side li { margin-bottom: 0.8em; display: flex; flex-direction: column; }
.signage-side .when { color: #b9c7d8; font-size: 0.9em; }
.signage-title { font-size: 2em; font-weight: 600; margin-bottom: 0.6em; }
.signage-pin { margin-right: 0.3em; }
.signage-summary { font-size: 1.3em; line-height: 1.6; white-space: pre-wrap; }
.signage-image { max-width: 100%; max-height: 40vh; border-radius: 6px; margin-top: 1em; }
.compact .signage-image { max-height: 140px; }
.signage-dots { margin-top: 1.5em; }
.dot { display: inline-block; width: 0.6em; height: 0.6em; border-radius: 50%; border: 1px solid #f3f6fa; margin-right: 0.5em; }
.dot.on { background: #f3f6fa; }
.signage-empty { color: #b9c7d8; font-size: 1.3em; }
.signage-offline { position: absolute; right: 1em; bottom: 1em; background: #b42318; color: #fff; padding: 0.2em 0.8em; border-radius: 4px; }
</style>
