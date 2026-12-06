<template>
  <main class="report">
    <div v-if="invalid" class="notice">
      <h1>此 QR Code 已失效</h1>
      <p>{{ invalid }}</p>
    </div>
    <p v-else-if="!plan" class="muted center">讀取中…</p>

    <template v-else>
      <header class="report-head">
        <div class="muted">{{ plan.communityName }} 維養回報</div>
        <h1>{{ plan.planName }}</h1>
        <div v-if="plan.vendorName" class="muted">{{ plan.vendorName }}</div>
      </header>

      <!-- Step 1: phone and name -->
      <form v-if="!session" class="card" novalidate @submit.prevent="startSession">
        <label for="m-phone">手機</label>
        <input id="m-phone" v-model.trim="login.phone" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel" placeholder="09xxxxxxxx" />
        <label for="m-name">姓名</label>
        <input id="m-name" v-model.trim="login.name" type="text" maxlength="50" autocomplete="name" />
        <p v-if="message" class="error" role="alert">{{ message }}</p>
        <button type="submit" class="primary" :disabled="busy">開始回報</button>
      </form>

      <!-- Step 2: items -->
      <template v-else-if="!editing">
        <p class="muted small">{{ session.name }}・{{ session.phone }} <button type="button" class="link" @click="logout">更換</button></p>
        <p v-if="message" :class="messageOk ? 'ok' : 'error'" role="status">{{ message }}</p>
        <section v-for="g in plan.groups" :key="g.categoryName" class="card">
          <h2>{{ g.categoryName }}</h2>
          <ul class="items">
            <li v-for="item in g.items" :key="item.itemId" :data-item="item.itemId">
              <div class="item-main">
                <span :class="['status', item.status]">{{ statusText(item.status) }}</span>
                <span class="item-title">{{ item.title }}</span>
                <span v-if="item.locationNote" class="muted small">{{ item.locationNote }}</span>
                <div class="muted small">{{ item.periodLabel }}<template v-if="item.dueDate">・到期 {{ item.dueDate }}</template></div>
              </div>
              <button v-if="item.status !== 'none'" type="button" :class="item.status === 'done' ? 'secondary' : 'primary'" @click="edit(item)">
                {{ item.status === 'done' ? '再回報' : '回報' }}
              </button>
            </li>
          </ul>
        </section>
      </template>

      <!-- Step 3: report one item -->
      <form v-else class="card" novalidate @submit.prevent="submit">
        <h2>{{ editing.title }}</h2>
        <fieldset>
          <legend>結果</legend>
          <label class="inline"><input v-model="form.result" type="radio" value="done" /> 完成</label>
          <label class="inline"><input v-model="form.result" type="radio" value="abnormal" /> 異常</label>
        </fieldset>
        <label for="m-next">下次維養日（選填）</label>
        <input id="m-next" v-model="form.nextDueDate" type="date" :min="today" />
        <label for="m-note">備註<span v-if="form.result === 'abnormal'" class="error">（異常必填）</span></label>
        <textarea id="m-note" v-model.trim="form.note" rows="3" maxlength="500"></textarea>
        <label for="m-photos">照片（最多 3 張）</label>
        <input id="m-photos" ref="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" multiple capture="environment" @change="choosePhotos" />
        <p v-if="photos.length" class="muted small">已選 {{ photos.length }} 張</p>
        <p v-if="message" class="error" role="alert">{{ message }}</p>
        <div class="row">
          <button type="button" class="secondary" @click="editing = null">返回</button>
          <button type="submit" class="primary" :disabled="busy">{{ busy ? '送出中…' : '送出' }}</button>
        </div>
      </form>
    </template>
  </main>
</template>

<script>
// Vendor maintenance report (spec 09 §7, wireframe 10.2): phone + name -> 2-hour session ->
// report each item (multipart, up to 3 photos). The session is kept per code in this tab.
import { readJson } from '../route.js';
import { checkLogin, checkReport, todayTaipei, STATUS_TEXT } from '../maintenance.js';

export default {
  name: 'MaintenanceReport',
  props: {
    code: { type: String, required: true },
  },
  data() {
    return {
      plan: null,
      invalid: '',
      session: null,
      login: { phone: '', name: '' },
      editing: null,
      form: {},
      photos: [],
      message: '',
      messageOk: false,
      busy: false,
      today: todayTaipei(),
    };
  },
  computed: {
    storageKey() {
      return `maintenance-session:${this.code}`;
    },
  },
  created() {
    document.title = '維養回報';
    try {
      const saved = JSON.parse(sessionStorage.getItem(this.storageKey) || 'null');
      if (saved && Date.parse(saved.expiresAt) > Date.now()) this.session = saved;
    } catch (e) {
      this.session = null;
    }
    this.load();
  },
  methods: {
    statusText(status) {
      return STATUS_TEXT[status] || status;
    },
    url(path) {
      return `/api/v1/public/maintenance/${encodeURIComponent(this.code)}${path || ''}`;
    },
    async load() {
      try {
        this.plan = await readJson(await fetch(this.url(), { cache: 'no-store' }));
      } catch (e) {
        this.invalid = e.status === 404 ? e.message || '請洽管理室' : `無法連線：${e.message}`;
      }
    },
    async startSession() {
      this.message = checkLogin(this.login);
      if (this.message) return;
      this.busy = true;
      try {
        const res = await fetch(this.url('/session'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.login),
        });
        const data = await readJson(res);
        this.session = { token: data.sessionToken, expiresAt: data.expiresAt, phone: this.login.phone, name: this.login.name };
        sessionStorage.setItem(this.storageKey, JSON.stringify(this.session));
        this.message = '';
      } catch (e) {
        this.message = e.message;
      } finally {
        this.busy = false;
      }
    },
    logout() {
      sessionStorage.removeItem(this.storageKey);
      this.session = null;
      this.message = '';
    },
    edit(item) {
      this.editing = item;
      this.form = { result: 'done', nextDueDate: '', note: '' };
      this.photos = [];
      this.message = '';
    },
    choosePhotos(event) {
      this.photos = Array.from(event.target.files || []);
    },
    async submit() {
      this.message = checkReport(this.form, this.photos, this.today);
      if (this.message) return;
      const body = new FormData();
      body.append('itemId', String(this.editing.itemId));
      body.append('result', this.form.result);
      if (this.form.nextDueDate) body.append('nextDueDate', this.form.nextDueDate);
      if (this.form.note) body.append('note', this.form.note);
      this.photos.forEach((file) => body.append('photos', file));
      this.busy = true;
      try {
        const res = await fetch(this.url('/records'), { method: 'POST', headers: { 'X-Report-Session': this.session.token }, body });
        const data = await readJson(res);
        this.editing.status = data.itemStatus || 'done';
        this.message = `已回報「${this.editing.title}」，謝謝！`;
        this.messageOk = true;
        this.editing = null;
      } catch (e) {
        if (e.status === 401) {
          this.logout();
          this.message = e.message || '請重新輸入手機與姓名';
          this.editing = null;
        } else {
          this.message = e.message;
        }
        this.messageOk = false;
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>

<style scoped>
.report { max-width: 560px; margin: 0 auto; padding: 16px; }
.report-head { margin-bottom: 12px; }
.report-head h1 { font-size: 1.3rem; margin: 2px 0; }
.card { background: #fff; border-radius: 10px; padding: 16px; margin-bottom: 12px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); }
.card h2 { font-size: 1.05rem; margin: 0 0 8px; }
label { display: block; font-weight: 600; margin: 10px 0 4px; }
label.inline { display: inline-flex; align-items: center; gap: 4px; font-weight: 400; margin-right: 16px; }
input[type="tel"], input[type="text"], input[type="date"], textarea { width: 100%; font-size: 16px; padding: 10px; border: 1px solid #c8ccd2; border-radius: 6px; }
fieldset { border: 0; padding: 0; margin: 10px 0 0; }
legend { font-weight: 600; margin-bottom: 4px; }
button { font-size: 16px; border-radius: 6px; padding: 10px 16px; border: 1px solid transparent; cursor: pointer; }
button.primary { background: #1e6fd9; color: #fff; }
button.secondary { background: #fff; color: #1e6fd9; border-color: #1e6fd9; }
button.link { background: none; border: 0; color: #1e6fd9; padding: 0; font-size: inherit; text-decoration: underline; }
button:disabled { opacity: 0.6; }
form.card > button.primary { width: 100%; margin-top: 16px; }
.row { display: flex; justify-content: space-between; gap: 12px; margin-top: 16px; }
.row button { flex: 1; }
.items { list-style: none; padding: 0; margin: 0; }
.items li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #eef0f3; }
.items li:first-child { border-top: 0; }
.item-title { font-weight: 600; margin-right: 6px; }
.status { display: inline-block; font-size: 0.8rem; padding: 1px 8px; border-radius: 10px; margin-right: 6px; background: #eef0f3; }
.status.done { background: #dff3e4; color: #0b6b2b; }
.status.pending { background: #fff3cd; color: #7a5a00; }
.muted { color: #6b7280; }
.small { font-size: 0.85rem; }
.center { text-align: center; margin-top: 30vh; }
.error { color: #b42318; }
.ok { color: #0b6b2b; }
</style>
