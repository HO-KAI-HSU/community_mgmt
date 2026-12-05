<template>
  <div class="community-admin">
    <admin-page-header title="意見反映" description="住戶的建議、報修與抱怨：對話回覆、處理狀態與年度改進。" />

    <section class="content">
      <div class="container-fluid">
        <div class="row">
          <div :class="['col-lg-5', { 'd-none d-lg-block': selectedUid }]">
            <div class="card card-primary card-outline">
              <div class="card-body">
                <form class="form-row align-items-end" @submit.prevent="search">
                  <div class="col-4 mb-2">
                    <label for="fl-status" class="small text-muted mb-1">狀態</label>
                    <select id="fl-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
                      <option value="unresolved">未結</option>
                      <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                      <option value="">全部</option>
                    </select>
                  </div>
                  <div class="col-4 mb-2">
                    <label for="fl-category" class="small text-muted mb-1">類別</label>
                    <select id="fl-category" v-model="filters.category" class="form-control form-control-sm" @change="search">
                      <option value="">全部</option>
                      <option v-for="(label, value) in categoryLabels" :key="value" :value="value">{{ label }}</option>
                    </select>
                  </div>
                  <div class="col-4 mb-2">
                    <div class="custom-control custom-checkbox">
                      <input id="fl-awaiting" v-model="filters.awaitingReply" type="checkbox" class="custom-control-input" @change="search" />
                      <label class="custom-control-label small" for="fl-awaiting">只看未回覆</label>
                    </div>
                    <div class="custom-control custom-checkbox">
                      <input id="fl-improve" v-model="filters.isImprovement" type="checkbox" class="custom-control-input" @change="search" />
                      <label class="custom-control-label small" for="fl-improve">只看列入改進</label>
                    </div>
                  </div>
                  <div class="col-6 mb-2">
                    <label for="fl-from" class="small text-muted mb-1">建立期間</label>
                    <div class="d-flex align-items-center">
                      <input id="fl-from" v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="起日" @change="search" />
                      <span class="mx-1">~</span>
                      <input id="fl-to" v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="迄日" @change="search" />
                    </div>
                  </div>
                  <div class="col-6 mb-2">
                    <label for="fl-keyword" class="small text-muted mb-1">關鍵字</label>
                    <div class="input-group input-group-sm">
                      <input id="fl-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="內容、戶別或 #編號" />
                      <div class="input-group-append"><button type="submit" class="btn btn-default">搜尋</button></div>
                    </div>
                  </div>
                </form>

                <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

                <div class="list-group feedback-list mb-2" role="list">
                  <div v-if="!items.length" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有意見反映' }}</div>
                  <button
                    v-for="f in items"
                    :key="f.feedbackUid"
                    type="button"
                    role="listitem"
                    :data-feedback="f.feedbackUid"
                    :class="['list-group-item list-group-item-action py-2', { active: f.feedbackUid === selectedUid }]"
                    @click="select(f.feedbackUid)"
                  >
                    <div class="d-flex align-items-center">
                      <strong class="mr-2">#{{ f.no }}</strong>
                      <span class="mr-2">{{ f.categoryName || categoryLabels[f.category] }}</span>
                      <span class="mr-2">{{ f.household ? f.household.label : '' }}</span>
                      <span class="small mr-2">{{ shortDate(f.createdAt) }}</span>
                      <span v-if="f.awaitingReply" class="badge badge-danger ml-auto">未回覆</span>
                      <span v-else :class="['badge ml-auto', statusBadges[f.status]]">{{ f.statusName || statusLabels[f.status] }}</span>
                    </div>
                    <div class="small text-truncate">
                      {{ f.excerpt }}
                      <i v-if="f.photoCount" class="fas fa-image ml-1" :title="`${f.photoCount} 張照片`"></i>
                      <i v-if="f.isImprovement" class="fas fa-star ml-1 text-warning" title="列入年度改進"></i>
                    </div>
                  </button>
                </div>

                <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
                <div class="d-flex">
                  <router-link to="/feedback/stats" class="btn btn-sm btn-default mr-1">年度統計</router-link>
                  <button v-if="$can('feedback:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-7">
            <div class="card card-outline card-secondary">
              <div class="card-body">
                <feedback-detail v-if="selectedUid" :uid="selectedUid" @changed="load" @back="select('')" />
                <p v-else class="text-muted text-center py-5 mb-0">請從左側選擇一筆意見</p>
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
import AdminPagination from "../components/AdminPagination.vue";
import FeedbackDetail from "../components/feedback/FeedbackDetail.vue";
import api from "../plugins/api";
import { formatTaipeiDate } from "../utils/datetime";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_BADGES } from "../utils/feedback";

export default {
  name: "Feedback",
  components: { AdminPageHeader, AdminPagination, FeedbackDetail },
  data() {
    return {
      categoryLabels: CATEGORY_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      // ?awaitingReply=true comes from the home card.
      filters: { status: "unresolved", category: "", from: "", to: "", keyword: "", awaitingReply: this.$route.query.awaitingReply === "true", isImprovement: false },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
    };
  },
  computed: {
    selectedUid() {
      return typeof this.$route.query.uid === "string" ? this.$route.query.uid : "";
    },
  },
  created() {
    this.load();
  },
  methods: {
    shortDate(value) {
      return formatTaipeiDate(value).slice(5);
    },
    params() {
      const f = this.filters;
      const params = { status: f.status };
      ["category", "from", "to", "keyword"].forEach((key) => {
        if (f[key]) params[key] = f[key];
      });
      if (f.awaitingReply) params.awaitingReply = true;
      if (f.isImprovement) params.isImprovement = true;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getFeedbackList({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取意見失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    select(uid) {
      const query = { ...this.$route.query };
      if (uid) query.uid = uid;
      else delete query.uid;
      this.$router.replace({ query });
    },
    async exportList() {
      try {
        await api.exportFeedback(this.params());
      } catch (error) {
        this.listError = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>

<style scoped>
.feedback-list { max-height: 60vh; overflow-y: auto; }
</style>
