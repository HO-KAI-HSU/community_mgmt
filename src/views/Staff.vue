<template>
  <div class="community-admin">
    <admin-page-header title="工作人員" description="管理社區工作人員、職務與班別；綁定 APP 帳號後即可在 APP 打卡。" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="lookups.error" class="alert alert-warning py-2" role="alert">{{ lookups.error }}</div>
        <div class="card card-primary card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0">
            <ul class="nav nav-tabs" role="tablist">
              <li class="nav-item"><a :class="['nav-link', { active: tab === 'staff' }]" href="#" role="tab" :aria-selected="tab === 'staff'" @click.prevent="switchTab('staff')">工作人員</a></li>
              <li class="nav-item"><a :class="['nav-link', { active: tab === 'titles' }]" href="#" role="tab" :aria-selected="tab === 'titles'" @click.prevent="switchTab('titles')">職務與班別</a></li>
            </ul>
          </div>
          <div class="card-body">
            <div v-show="tab === 'staff'">
              <form class="form-row align-items-end" @submit.prevent="search">
                <div class="col-md-3 mb-2">
                  <label for="st-keyword" class="small text-muted mb-1">姓名／電話</label>
                  <input id="st-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" />
                </div>
                <div class="col-md-2 mb-2">
                  <label for="st-job" class="small text-muted mb-1">職務</label>
                  <select id="st-job" v-model="filters.jobTitleId" class="form-control form-control-sm" @change="search">
                    <option value="">全部</option>
                    <option v-for="j in lookups.jobTitles" :key="j.id" :value="String(j.id)">{{ j.name }}</option>
                  </select>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="st-shift" class="small text-muted mb-1">班別</label>
                  <select id="st-shift" v-model="filters.shiftId" class="form-control form-control-sm" @change="search">
                    <option value="">全部</option>
                    <option v-for="s in lookups.shifts" :key="s.id" :value="String(s.id)">{{ s.name }}</option>
                  </select>
                </div>
                <div class="col-md-2 mb-2">
                  <label for="st-status" class="small text-muted mb-1">在職狀態</label>
                  <select id="st-status" v-model="filters.employmentStatus" class="form-control form-control-sm" @change="search">
                    <option value="">全部</option>
                    <option value="active">在職</option>
                    <option value="left">離職</option>
                  </select>
                </div>
                <div class="col-md-3 mb-2 text-md-right">
                  <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                  <button v-if="$can('staff:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出</button>
                  <button v-if="$can('staff:edit')" type="button" class="btn btn-sm btn-success" @click="formOpen = true">+ 新增人員</button>
                </div>
              </form>

              <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
              <div class="table-responsive">
                <table class="table table-hover table-sm mb-2">
                  <thead>
                    <tr><th scope="col">姓名</th><th scope="col">職務</th><th scope="col">班別</th><th scope="col">電話</th><th scope="col">證照到期</th><th scope="col">APP 帳號</th><th scope="col">狀態</th></tr>
                  </thead>
                  <tbody>
                    <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有工作人員' }}</td></tr>
                    <tr v-for="s in items" :key="s.staffUid" :class="{ 'text-muted': s.employmentStatus === 'left' }">
                      <td>
                        <router-link :to="`/staff/${s.staffUid}`">{{ s.name }}</router-link>
                        <span v-if="s.vendor" class="small text-muted d-block">{{ s.vendor.name }}</span>
                      </td>
                      <td>{{ s.jobTitle ? s.jobTitle.name : '—' }}</td>
                      <td>{{ s.shift ? s.shift.name : '—' }}</td>
                      <td class="text-nowrap">{{ s.phone || '—' }}</td>
                      <td :class="{ 'text-danger font-weight-bold': s.licenseExpiringSoon }">{{ s.nearestLicenseExpiry || '—' }}</td>
                      <td>{{ s.account ? s.account.account : '未綁定' }}</td>
                      <td><span :class="['badge', s.employmentStatus === 'left' ? 'badge-secondary' : 'badge-success']">{{ s.employmentStatus === 'left' ? '離職' : '在職' }}</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
            </div>

            <div v-if="opened.titles" v-show="tab === 'titles'" class="row">
              <div class="col-lg-5 mb-4">
                <lookup-list-editor
                  title="職務"
                  :items="lookups.jobTitles"
                  :can-edit="$can('staff:edit')"
                  :create="createJobTitle"
                  :update="updateJobTitle"
                  count-key="staffCount"
                  count-label="人數"
                  @changed="reloadLookups"
                />
              </div>
              <div class="col-lg-7 mb-4">
                <h5 class="mb-2">班別</h5>
                <div v-if="shiftError" class="alert alert-danger py-2" role="alert">{{ shiftError }}</div>
                <table class="table table-sm mb-2">
                  <thead><tr><th scope="col">班別</th><th scope="col">時間</th><th scope="col" style="width: 160px">遲到寬限（分鐘）</th><th scope="col" class="text-right">人數</th></tr></thead>
                  <tbody>
                    <tr v-if="!lookups.shifts.length"><td colspan="4" class="text-center text-muted">尚無班別</td></tr>
                    <tr v-for="s in lookups.shifts" :key="s.id">
                      <td>{{ s.name }}</td>
                      <td class="text-nowrap">{{ s.startTime }}–{{ s.endTime }}<span v-if="s.overnight" class="badge badge-light ml-1">跨夜</span></td>
                      <td>
                        <div class="input-group input-group-sm">
                          <input v-model.number="graceDraft[s.id]" type="number" min="0" max="120" class="form-control" :aria-label="`${s.name} 遲到寬限分鐘`" :disabled="!$can('staff:edit')" />
                          <div v-if="$can('staff:edit')" class="input-group-append">
                            <button type="button" class="btn btn-outline-primary" :disabled="graceDraft[s.id] === s.lateGraceMinutes" @click="saveGrace(s)">儲存</button>
                          </div>
                        </div>
                      </td>
                      <td class="text-right">{{ s.staffCount }}</td>
                    </tr>
                  </tbody>
                </table>
                <p class="small text-muted mb-0">班別名稱與時間請到「巡邏」頁的班別設定修改；這裡只調整遲到寬限。</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <staff-form-modal :show="formOpen" @close="formOpen = false" @saved="afterCreate" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AdminPagination from "../components/AdminPagination.vue";
import LookupListEditor from "../components/assets/LookupListEditor.vue";
import StaffFormModal from "../components/org/StaffFormModal.vue";
import api from "../plugins/api";
import orgLookups from "../stores/orgLookups";

export default {
  name: "Staff",
  components: { AdminPageHeader, AdminPagination, LookupListEditor, StaffFormModal },
  data() {
    const tab = this.$route.query.tab === "titles" ? "titles" : "staff";
    return {
      lookups: orgLookups.state,
      tab,
      opened: { titles: tab === "titles" },
      filters: { keyword: "", jobTitleId: "", shiftId: "", employmentStatus: "active" },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      formOpen: false,
      graceDraft: {},
      shiftError: "",
    };
  },
  watch: {
    "$route.query.tab"(value) {
      this.showTab(value === "titles" ? "titles" : "staff");
    },
    "lookups.shifts": {
      immediate: true,
      handler(shifts) {
        this.graceDraft = Object.fromEntries((shifts || []).map((s) => [s.id, s.lateGraceMinutes]));
      },
    },
  },
  created() {
    orgLookups.load();
    this.load();
  },
  methods: {
    showTab(tab) {
      this.tab = tab;
      if (tab === "titles") this.opened.titles = true;
    },
    switchTab(tab) {
      this.showTab(tab);
      this.$router.replace({ query: tab === "titles" ? { tab } : {} });
    },
    queryParams() {
      const params = {};
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key]) params[key] = this.filters[key];
      });
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getStaff({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取工作人員失敗：" + api.getErrorMessage(error);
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
        await api.exportStaff(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    afterCreate(staff) {
      this.formOpen = false;
      this.$router.push(`/staff/${staff.staffUid}`);
    },
    reloadLookups() {
      orgLookups.reload();
    },
    createJobTitle(data) {
      return api.createJobTitle(data);
    },
    updateJobTitle(id, data) {
      return api.updateJobTitle(id, data);
    },
    async saveGrace(shift) {
      const value = this.graceDraft[shift.id];
      if (!Number.isInteger(value) || value < 0 || value > 120) {
        this.shiftError = "遲到寬限需為 0～120 分鐘";
        return;
      }
      this.shiftError = "";
      try {
        await api.updateShiftGrace(shift.id, value);
        orgLookups.reload();
      } catch (error) {
        this.shiftError = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
