<template>
  <signage-display v-if="content" :content="content" :offline="offline" />
  <main v-else class="notice">
    <h1>{{ error ? '無法顯示看板' : '讀取中…' }}</h1>
    <p v-if="error">{{ error }}</p>
  </main>
</template>

<script>
// Full-screen signage (spec 18 §2.2): refetch every refreshSeconds; on failure keep the
// last content and show 離線 in the corner.
import SignageDisplay from '@admin/components/signage/SignageDisplay.vue';
import { readJson } from '../route.js';

export default {
  name: 'SignagePage',
  components: { SignageDisplay },
  props: {
    code: { type: String, required: true },
  },
  data() {
    return { content: null, offline: false, error: '', timer: null };
  },
  created() {
    document.title = '電子看板';
    this.load();
  },
  beforeUnmount() {
    clearTimeout(this.timer);
  },
  methods: {
    async load() {
      let next = 300;
      try {
        const res = await fetch(`/api/v1/public/signage/${encodeURIComponent(this.code)}/content`, { cache: 'no-store' });
        const data = await readJson(res);
        this.content = data;
        this.offline = false;
        this.error = '';
        if (data.signageName) document.title = `${data.signageName}・電子看板`;
        next = Number(data.refreshSeconds) || 300;
      } catch (e) {
        // 404: stopped or wrong code. Without earlier content there's nothing to show.
        if (e.status === 404) {
          this.content = null;
          this.error = e.message || '看板不存在或已停用';
        } else if (this.content) {
          this.offline = true;
        } else {
          this.error = '無法連線，稍後自動重試。';
        }
        next = 60;
      }
      this.timer = setTimeout(() => this.load(), next * 1000);
    },
  },
};
</script>
