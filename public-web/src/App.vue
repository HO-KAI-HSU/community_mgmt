<template>
  <signage-page v-if="route.page === 'signage'" :code="route.code" />
  <maintenance-report v-else-if="route.page === 'maintenance'" :code="route.code" />
  <main v-else class="notice">
    <h1>找不到頁面</h1>
    <p>請確認網址是否正確，或洽管理室。</p>
  </main>
</template>

<script>
// Two pages, chosen by path (nginx returns index.html for every path):
// /s/{code} signage, /m/{code} vendor maintenance report.
import SignagePage from './pages/SignagePage.vue';
import MaintenanceReport from './pages/MaintenanceReport.vue';
import { parseRoute } from './route.js';

export default {
  name: 'App',
  components: { SignagePage, MaintenanceReport },
  data() {
    return { route: parseRoute(window.location.pathname) };
  },
};
</script>
