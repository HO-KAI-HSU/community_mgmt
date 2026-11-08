<template>
  <div class="community-admin">
    <admin-page-header title="區權會" description="區分所有權人會議：出席名單、現場報到、出席門檻、議案表決與會議紀錄。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="search">
              <div class="col-md-2 mb-2">
                <label for="mt-status" class="small text-muted mb-1">狀態</label>
                <select id="mt-status" v-model="filters.status" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
                </select>
              </div>
              <div class="col-md-2 mb-2">
                <label for="mt-year" class="small text-muted mb-1">年度</label>
                <select id="mt-year" v-model="filters.year" class="form-control form-control-sm" @change="search">
                  <option value="">全部</option>
                  <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
                </select>
              </div>
              <div class="col-md-8 mb-2 text-md-right">
                <button v-if="$can('meeting:edit')" type="button" class="btn btn-sm btn-success" @click="formOpen = true">+ 新增會議</button>
              </div>
            </form>

            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-2">
                <thead>
                  <tr>
                    <th scope="col">會議名稱</th>
                    <th scope="col">日期</th>
                    <th scope="col">類別</th>
                    <th scope="col">狀態</th>
                    <th scope="col" class="text-right">出席／名單</th>
                    <th scope="col" class="text-right">議案</th>
                    <th scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length">
                    <td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有會議' }}</td>
                  </tr>
                  <tr v-for="m in items" :key="m.meetingUid">
                    <td>
                      <router-link :to="`/meetings/${m.meetingUid}`">{{ m.title }}</router-link>
                      <span v-if="m.isReconvened" class="badge badge-warning ml-1">重新召集</span>
                      <span v-if="m.minutesOverdue" class="badge badge-danger ml-1">會議紀錄逾期未公告</span>
                    </td>
                    <td class="text-nowrap">{{ m.meetingDate }} {{ m.startTime }}</td>
                    <td>{{ m.typeName || typeLabels[m.type] }}</td>
                    <td><span :class="['badge', statusBadges[m.status]]">{{ m.statusName || statusLabels[m.status] }}</span></td>
                    <td class="text-right">{{ m.presentCount ?? 0 }} / {{ m.attendeeCount ?? 0 }}</td>
                    <td class="text-right">{{ m.motionCount ?? 0 }}</td>
                    <td class="text-right text-nowrap">
                      <router-link v-if="m.status === 'published' || m.status === 'in_progress'" :to="`/meetings/${m.meetingUid}/check-in`" class="btn btn-xs btn-primary mr-1">報到</router-link>
                      <router-link :to="`/meetings/${m.meetingUid}`" class="btn btn-xs btn-default">明細</router-link>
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

    <meeting-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import MeetingFormModal from "../components/meetings/MeetingFormModal.vue";
import api from "../plugins/api";
import { todayTaipeiDate } from "../utils/datetime";
import { STATUS_LABELS, STATUS_BADGES, TYPE_LABELS } from "../utils/meetings";

export default {
  name: "Meetings",
  components: { AdminPageHeader, AdminPagination, MeetingFormModal },
  data() {
    const year = Number(todayTaipeiDate().slice(0, 4));
    return {
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      typeLabels: TYPE_LABELS,
      years: [year + 1, year, year - 1, year - 2, year - 3],
      filters: { status: "", year: "" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      formOpen: false,
    };
  },
  created() {
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      const params = { page: this.page, pageSize: this.pageSize };
      if (this.filters.status) params.status = this.filters.status;
      if (this.filters.year) params.year = this.filters.year;
      try {
        const res = await api.getMeetings(params);
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取會議失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    afterCreate(meeting) {
      this.formOpen = false;
      this.$router.push(`/meetings/${meeting.meetingUid}`);
    },
  },
};
</script>
