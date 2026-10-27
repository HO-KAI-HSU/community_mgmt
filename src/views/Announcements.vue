<template>
  <div class="community-admin">
    <admin-page-header title="社區公告" description="建立、上架與下架社區公告，上架時可推播通知住戶。日期皆為台灣日期。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="search">
              <div class="col-md-2 mb-2">
                <label for="an-type" class="small text-muted mb-1">類型</label>
                <select id="an-type" v-model="filters.type" class="form-control form-control-sm">
                  <option value="">全部</option>
                  <option v-for="(label, value) in typeLabels" :key="value" :value="value">{{ label }}</option>
                </select>
              </div>
              <div class="col-md-2 mb-2">
                <label for="an-status" class="small text-muted mb-1">狀態</label>
                <select id="an-status" v-model="filters.status" class="form-control form-control-sm">
                  <option value="">全部</option>
                  <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                </select>
              </div>
              <div class="col-md-3 mb-2">
                <span class="small text-muted d-block mb-1">上架期間</span>
                <div class="d-flex align-items-center">
                  <input v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="期間起" />
                  <span class="mx-1">~</span>
                  <input v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="期間迄" />
                </div>
              </div>
              <div class="col-md-2 mb-2">
                <label for="an-keyword" class="small text-muted mb-1">標題</label>
                <input id="an-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" />
              </div>
              <div class="col-md-3 mb-2 text-md-right">
                <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                <button v-if="$can('announcement:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出 Excel</button>
                <router-link v-if="$can('announcement:edit')" to="/announcements/new" class="btn btn-sm btn-success">+ 新增公告</router-link>
              </div>
            </form>

            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-2">
                <thead>
                  <tr>
                    <th scope="col" style="width: 32px"><span class="sr-only">置頂</span></th>
                    <th scope="col">標題</th>
                    <th scope="col">類型</th>
                    <th scope="col">上架期間</th>
                    <th scope="col">狀態</th>
                    <th scope="col" class="text-right">閱讀</th>
                    <th scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有符合條件的公告' }}</td>
                  </tr>
                  <tr v-for="item in items" :key="item.announcementUid">
                    <td><i v-if="item.isPinned" class="fas fa-thumbtack text-danger" title="置頂"></i></td>
                    <td>
                      {{ item.title }}
                      <span v-if="item.audience === 'building'" class="badge badge-light ml-1">{{ item.audienceValue }} 棟</span>
                      <i v-if="item.pushSentAt" class="fas fa-bell text-muted ml-1" :title="`已推播 ${formatDateTime(item.pushSentAt)}`"></i>
                    </td>
                    <td>{{ typeLabels[item.type] || item.type }}</td>
                    <td class="text-nowrap">{{ period(item) }}</td>
                    <td><span :class="['badge', statusBadges[item.status] || 'badge-light']">{{ statusLabels[item.status] || item.status }}</span></td>
                    <td class="text-right">{{ item.isPublished ? item.visitCount : '—' }}</td>
                    <td class="text-right">
                      <router-link :to="`/announcements/${item.announcementUid}`" class="btn btn-xs btn-default">
                        {{ $can('announcement:edit') ? '編輯' : '查看' }}
                      </router-link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import api from "../plugins/api";
import { TYPE_LABELS, STATUS_LABELS, STATUS_BADGES, periodLabel } from "../utils/announcement";
import { formatTaipeiDateTime } from "../utils/datetime";

export default {
  name: "Announcements",
  components: { AdminPageHeader, AdminPagination },
  data() {
    return {
      typeLabels: TYPE_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      filters: { type: "", status: "", keyword: "", from: "", to: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
    };
  },
  created() {
    this.load();
  },
  methods: {
    period(item) {
      return periodLabel(item.startDate, item.endDate);
    },
    formatDateTime(value) {
      return formatTaipeiDateTime(value, "");
    },
    queryParams() {
      const params = {};
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key]) {
          params[key] = this.filters[key];
        }
      });
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getAnnouncements({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取公告失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    async exportList() {
      try {
        await api.exportAnnouncements(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
  },
};
</script>
