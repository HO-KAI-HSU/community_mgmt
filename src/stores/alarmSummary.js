// Unresolved alarm summary for the header badge and the home banner (spec 13 §2).
// AdminLayout starts polling every 60 s when the user has alarm:view. A larger
// summary.latestId than last time means a new alarm: the badge flashes and, if
// the sound is on, a short beep plays.
import { reactive } from 'vue';
import api from '../plugins/api';
import { isNewAlarm } from '../utils/alarms';

const POLL_MS = 60 * 1000;
const SOUND_KEY = 'alarmSound';

const state = reactive({
  summary: null,
  error: '',
  flashing: false,
  sound: localStorage.getItem(SOUND_KEY) !== 'off',
});

let timer = null;
let lastLatestId; // undefined until the first poll
let audioContext = null;

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext || new Ctx();
    const now = audioContext.currentTime;
    [0, 0.3].forEach((offset) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = 'square';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.25);
      osc.connect(gain).connect(audioContext.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.25);
    });
  } catch (e) {
    // Browsers block audio until the page has had a click; the flashing badge still shows.
  }
}

async function refresh() {
  try {
    const res = await api.getAlarmSummary();
    const summary = res.data || null;
    const latestId = summary ? summary.latestId : null;
    if (isNewAlarm(lastLatestId, latestId)) {
      state.flashing = true;
      if (state.sound) beep();
    }
    lastLatestId = latestId === undefined ? null : latestId;
    state.summary = summary;
    state.error = '';
  } catch (error) {
    state.error = api.getErrorMessage(error);
  }
}

function tick() {
  if (document.hidden) return;
  refresh();
}

const alarmSummary = {
  state,
  refresh,
  start() {
    if (timer) return;
    refresh();
    timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
  },
  stop() {
    clearInterval(timer);
    timer = null;
    document.removeEventListener('visibilitychange', tick);
    lastLatestId = undefined;
    state.summary = null;
    state.flashing = false;
  },
  // Seen: stop flashing (opening the alarms page or clicking the badge).
  seen() {
    state.flashing = false;
  },
  setSound(on) {
    state.sound = !!on;
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    if (on) beep();
  },
};

export default alarmSummary;
