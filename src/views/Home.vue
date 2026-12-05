<template>
  <div class="community-dashboard">
    <admin-page-header
      title="社區物管總覽"
      active-label="社區物管總覽"
      description="依照目前規格書，先整理後台資訊架構、模組入口與實作優先順序。"
    />

    <section class="content">
      <div class="container-fluid">
        <alarm-banner v-if="!$auth.state.preview && $can('alarm:view')" />
        <dashboard-summary v-if="!$auth.state.preview" />
        <div v-else class="row">
          <div
            v-for="stat in dashboardStats"
            :key="stat.label"
            class="col-lg-3 col-md-6 col-sm-12 mb-3"
          >
            <div class="metric-card">
              <div class="metric-label">{{ stat.label }}</div>
              <div class="metric-value">{{ stat.value }}</div>
              <div class="metric-hint">{{ stat.hint }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-primary card-outline">
              <div class="card-header">
                <h3 class="card-title">模組導覽</h3>
              </div>
              <div class="card-body">
                <div class="row">
                  <div
                    v-for="module in communityModules"
                    :key="module.route"
                    class="col-xl-6 col-md-6 mb-3"
                  >
                    <router-link :to="module.route" class="text-decoration-none text-reset d-block h-100">
                      <div class="module-card">
                        <div :class="['module-icon', module.accent]">
                          <i :class="module.icon"></i>
                        </div>
                        <div class="module-title">{{ module.title }}</div>
                        <p class="module-summary mt-2 mb-2">{{ module.summary }}</p>
                        <p class="text-sm text-muted mb-3">{{ module.progress }}</p>
                        <ul class="module-metrics">
                          <li v-for="metric in module.metrics" :key="metric">{{ metric }}</li>
                        </ul>
                      </div>
                    </router-link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">分階段實作建議</h3>
              </div>
              <div class="card-body">
                <ul class="compact-list">
                  <li v-for="phase in dashboardMilestones" :key="phase.title">
                    <strong class="d-block mb-1">{{ phase.title }}</strong>
                    <span class="text-muted">{{ phase.description }}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div class="card card-secondary card-outline">
              <div class="card-header">
                <h3 class="card-title">設計重點</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="highlight in dashboardHighlights" :key="highlight">{{ highlight }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-5">
            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">資料實體拆解</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>領域</th>
                        <th>規劃數量</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="entity in dashboardEntities" :key="entity.name">
                        <td>{{ entity.name }}</td>
                        <td>{{ entity.count }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-7">
            <div class="card card-success card-outline">
              <div class="card-header">
                <h3 class="card-title">目前原型範圍</h3>
              </div>
              <div class="card-body">
                <div class="status-note">
                  目前先完成後台管理畫面原型，包含 KPI、篩選區、資料表與規則摘要。下一步可依優先順序逐頁接上 API、權限與資料編修流程。
                </div>
                <div class="mt-3">
                  <span class="section-tag">AdminLTE 版型沿用</span>
                  <span class="section-tag">Vue 2 靜態原型</span>
                  <span class="section-tag">可直接擴充 API</span>
                  <span class="section-tag">對應規格欄位命名</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import DashboardSummary from "../components/DashboardSummary.vue";
import AlarmBanner from "../components/alarms/AlarmBanner.vue";
import {
  communityModules,
  dashboardEntities,
  dashboardHighlights,
  dashboardMilestones,
  dashboardStats,
} from "../mock/communityAdmin";

export default {
  name: "Home",
  components: {
    AdminPageHeader,
    AlarmBanner,
    DashboardSummary,
  },
  data() {
    return {
      communityModules,
      dashboardEntities,
      dashboardHighlights,
      dashboardMilestones,
      dashboardStats,
    };
  },
};
</script>
