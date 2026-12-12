<template>
  <div class="community-admin">
    <admin-page-header title="意見反映年度統計" description="依建立月份統計各類別件數、解決與列入改進件數，以及第一次回覆的平均時間。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <div class="d-flex flex-wrap align-items-end mb-3">
              <div class="mr-2">
                <label for="fs-year" class="small text-muted mb-1">年度</label>
                <select id="fs-year" v-model.number="year" class="form-control form-control-sm" @change="load">
                  <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
                </select>
              </div>
              <router-link to="/feedback" class="btn btn-sm btn-default mr-1">回意見列表</router-link>
              <button v-if="$can('feedback:export')" type="button" class="btn btn-sm btn-default" @click="exportStats">匯出</button>
            </div>

            <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>

            <div v-if="stats && stats.total" class="d-flex flex-wrap mb-3 small" data-test="stats-total">
              <span class="mr-3">全年 <strong>{{ stats.total.total }}</strong> 件</span>
              <span class="mr-3">住戶抱怨 <strong>{{ categoryCount(stats.total, 'complaint') }}</strong> 件</span>
              <span class="mr-3">已解決 {{ stats.total.resolved }} 件</span>
              <span class="mr-3">列入改進 {{ stats.total.improvements }} 件</span>
              <span class="mr-3">平均第一次回覆 {{ hoursText(stats.total.avgFirstReplyHours) }}</span>
            </div>

            <div v-if="stats && stats.total" class="table-responsive">
              <table class="table table-sm table-bordered mb-0 text-right">
                <thead>
                  <tr>
                    <th scope="col" class="text-left">月份</th>
                    <th scope="col">合計</th>
                    <th v-for="(label, key) in categoryLabels" :key="key" scope="col">{{ label }}</th>
                    <th scope="col">已解決</th>
                    <th scope="col">列入改進</th>
                    <th scope="col">平均第一次回覆</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="m in stats.months" :key="m.month">
                    <th scope="row" class="text-left font-weight-normal">{{ m.month }} 月</th>
                    <td>{{ m.total }}</td>
                    <td v-for="(label, key) in categoryLabels" :key="key">{{ categoryCount(m, key) }}</td>
                    <td>{{ m.resolved }}</td>
                    <td>{{ m.improvements }}</td>
                    <td>{{ hoursText(m.avgFirstReplyHours) }}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr class="font-weight-bold">
                    <th scope="row" class="text-left">全年</th>
                    <td>{{ stats.total.total }}</td>
                    <td v-for="(label, key) in categoryLabels" :key="key">{{ categoryCount(stats.total, key) }}</td>
                    <td>{{ stats.total.resolved }}</td>
                    <td>{{ stats.total.improvements }}</td>
                    <td>{{ hoursText(stats.total.avgFirstReplyHours) }}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import api from "../plugins/api";
import { todayTaipeiDate } from "../utils/datetime";
import { CATEGORY_LABELS, hoursText } from "../utils/feedback";

export default {
  name: "FeedbackStats",
  components: { AdminPageHeader },
  data() {
    const year = Number(todayTaipeiDate().slice(0, 4));
    return { categoryLabels: CATEGORY_LABELS, year, years: [year, year - 1, year - 2, year - 3, year - 4], stats: null, error: "" };
  },
  created() {
    this.load();
  },
  methods: {
    hoursText,
    categoryCount(row, key) {
      return (row.byCategory && row.byCategory[key]) || 0;
    },
    async load() {
      try {
        const res = await api.getFeedbackStats(this.year);
        this.stats = res.data;
        this.error = "";
      } catch (error) {
        this.stats = null;
        this.error = "讀取統計失敗：" + api.getErrorMessage(error);
      }
    },
    async exportStats() {
      try {
        await api.exportFeedbackStats(this.year);
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
