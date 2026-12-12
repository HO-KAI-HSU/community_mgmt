<template>
  <div v-if="warning">
    <div class="modal fade show d-block" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="idle-logout-title">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document">
        <div class="modal-content">
          <div class="modal-header">
            <h5 id="idle-logout-title" class="modal-title">即將登出</h5>
          </div>
          <div class="modal-body">
            已經 {{ idleMinutes }} 分鐘沒有操作，{{ secondsLeft }} 秒後會自動登出。
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-primary" @click="keepAlive">繼續使用</button>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-backdrop fade show"></div>
  </div>
</template>

<script>
// 15 minutes without mouse or keyboard activity: show a 60-second countdown, then log out.
const IDLE_MS = 15 * 60 * 1000;
const COUNTDOWN_SECONDS = 60;
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"];

export default {
  name: "IdleLogoutModal",
  emits: ["logout"],
  data() {
    return {
      lastActivity: Date.now(),
      warning: false,
      secondsLeft: COUNTDOWN_SECONDS,
      idleMinutes: IDLE_MS / 60000,
      timer: null,
    };
  },
  mounted() {
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, this.onActivity, { passive: true, capture: true }));
    this.timer = setInterval(this.tick, 1000);
  },
  beforeUnmount() {
    ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, this.onActivity, { capture: true }));
    clearInterval(this.timer);
  },
  methods: {
    onActivity() {
      // While the warning shows, only the button keeps the session.
      if (!this.warning) {
        this.lastActivity = Date.now();
      }
    },
    keepAlive() {
      this.warning = false;
      this.lastActivity = Date.now();
    },
    tick() {
      const idleFor = Date.now() - this.lastActivity;
      if (idleFor < IDLE_MS) {
        this.warning = false;
        return;
      }
      this.warning = true;
      this.secondsLeft = Math.max(0, COUNTDOWN_SECONDS - Math.floor((idleFor - IDLE_MS) / 1000));
      if (this.secondsLeft === 0) {
        clearInterval(this.timer);
        this.$emit("logout");
      }
    },
  },
};
</script>
