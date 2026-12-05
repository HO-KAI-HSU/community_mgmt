<template>
  <div class="community-admin">
    <admin-page-header
      title="公設管理"
      active-label="公設管理"
      description="涵蓋公設主檔、預約審核、使用紀錄與黑名單控管。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="row">
          <div v-for="stat in facilityStats" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">預約</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-danger card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">公設查詢與規則入口</h3>
                <div class="card-tools">
                  <button v-if="$can('facility:edit')" type="button" class="btn btn-danger btn-sm" @click="openFacilityCrud('create')">新增公設</button>
                  <button type="button" class="btn btn-default btn-sm">封館設定</button>
                </div>
              </div>
              <div class="card-body">
                <div v-if="facilityError" class="alert alert-warning py-2">{{ facilityError }}</div>
                <div class="row">
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>公設名稱</label>
                      <select class="form-control">
                        <option>全部公設</option>
                        <option>健身房</option>
                        <option>KTV</option>
                        <option>會議室</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>預約狀態</label>
                      <select class="form-control">
                        <option>全部狀態</option>
                        <option>pending</option>
                        <option>approved</option>
                        <option>checked_in</option>
                        <option>completed</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>住戶戶別</label>
                      <input type="text" class="form-control" placeholder="例如 1_A9_3" />
                    </div>
                  </div>
                  <div class="col-md-3 d-flex align-items-end">
                    <button type="button" class="btn btn-info btn-block">查詢預約</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">預約規則摘要</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="rule in facilityRules" :key="rule">{{ rule }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-12">
            <div class="card card-danger">
              <div class="card-header">
                <h3 class="card-title">公設列表</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>公設</th>
                        <th>位置</th>
                        <th>開放時間</th>
                        <th>預約單位</th>
                        <th>可預約範圍</th>
                        <th>人數上限</th>
                        <th>審核模式</th>
                        <th>啟用狀態</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in facilityItems" :key="item.name">
                        <td>{{ item.name }}</td>
                        <td>{{ item.location }}</td>
                        <td>{{ item.openHours }}</td>
                        <td>{{ item.slotMinutes }} 分鐘</td>
                        <td>{{ item.bookingWindow }}</td>
                        <td>{{ maxPeopleText(item.maxPeople) }}</td>
                        <td><span :class="['badge', item.approvalBadge]">{{ item.approvalText }}</span></td>
                        <td><span :class="['badge', item.isActiveText === '啟用' ? 'badge-success' : 'badge-secondary']">{{ item.isActiveText }}</span></td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="openFacilityCrud('view', item)">查看</button>
                          <button v-if="$can('facility:edit')" type="button" class="btn btn-default btn-sm" @click="openFacilityCrud('edit', item)">編輯</button>
                          <button type="button" class="btn btn-default btn-sm">查看大屏</button>
                          <button v-if="$can('facility:edit')" type="button" class="btn btn-default btn-sm" @click="openFacilityCrud('delete', item)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">預約審核與使用狀態</h3>
              </div>
              <form class="card-body pb-0 form-row align-items-end" @submit.prevent="searchReservations">
                <div class="col-md-3 mb-2">
                  <label for="rv-status" class="small text-muted mb-1">狀態</label>
                  <select id="rv-status" v-model="reservationFilter.status" class="form-control form-control-sm" @change="searchReservations">
                    <option value="">全部</option>
                    <option v-for="(label, value) in reservationStatusLabels" :key="value" :value="value">{{ label }}</option>
                  </select>
                </div>
                <div class="col-md-3 mb-2">
                  <label for="rv-facility" class="small text-muted mb-1">公設</label>
                  <select id="rv-facility" v-model="reservationFilter.facilityId" class="form-control form-control-sm" @change="searchReservations">
                    <option value="">全部</option>
                    <option v-for="f in facilityItems" :key="f.id" :value="String(f.id)">{{ f.name }}</option>
                  </select>
                </div>
                <div class="col-md-4 mb-2">
                  <label for="rv-keyword" class="small text-muted mb-1">戶別／聯絡人</label>
                  <input id="rv-keyword" v-model.trim="reservationFilter.keyword" type="search" class="form-control form-control-sm" />
                </div>
                <div class="col-md-2 mb-2">
                  <button type="submit" class="btn btn-sm btn-info btn-block">查詢</button>
                </div>
              </form>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>預約單號</th>
                        <th>公設</th>
                        <th>戶別</th>
                        <th>聯絡人</th>
                        <th>預約時段</th>
                        <th class="text-right">人數</th>
                        <th>狀態</th>
                        <th>入場碼</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in facilityReservations" :key="item.reservationUid">
                        <td>{{ item.reservationUid }}</td>
                        <td>{{ item.facilityName }}</td>
                        <td>{{ item.householdUid }}</td>
                        <td>{{ item.contactName }}</td>
                        <td class="text-nowrap">{{ item.timeRange }}</td>
                        <td class="text-right">{{ item.peopleCount }}</td>
                        <td><span :class="['badge', item.statusBadge]">{{ item.statusLabel }}</span></td>
                        <td>{{ item.checkInText }}</td>
                        <td class="table-actions text-nowrap">
                          <template v-if="$can('facility:edit') && item.statusText === 'pending'">
                            <button type="button" class="btn btn-success btn-sm" @click="approveReservation(item)">核准</button>
                            <button type="button" class="btn btn-outline-danger btn-sm" @click="openReject(item)">駁回…</button>
                          </template>
                          <button v-if="$can('facility:edit') && canCheckIn(item)" type="button" class="btn btn-primary btn-sm" @click="staffCheckin(item)">代為入場</button>
                          <button v-if="$can('facility:edit') && item.statusText === 'checked_in'" type="button" class="btn btn-default btn-sm" @click="staffCheckout(item)">代為結束</button>
                        </td>
                      </tr>
                      <tr v-if="!facilityReservations.length">
                        <td colspan="9" class="text-center text-muted">沒有符合條件的預約</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div class="px-3 pt-2">
                  <admin-pagination v-model:page="reservationPage" v-model:page-size="reservationPageSize" :total="reservationTotal" @change="fetchReservations" />
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-secondary card-outline">
              <div class="card-header">
                <h3 class="card-title">黑名單紀錄</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>戶別</th>
                        <th>原因</th>
                        <th>期間</th>
                        <th>建立人</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in facilityBlacklist" :key="item.householdUid + item.reason">
                        <td>{{ item.householdUid }}</td>
                        <td>{{ item.reason }}</td>
                        <td>{{ item.effectiveRange }}</td>
                        <td>{{ item.operator }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <facility-usage-panel ref="usagePanel" :facilities="facilityItems" @changed="fetchReservations" />

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('facility:edit')"
              ref="facilityCrudPanel"
              title="公設主檔 CRUD 設計"
              entity-label="公設"
              row-key="name"
              label-key="name"
              :fields="facilityCrudFields"
              :items="facilityItems"
              @create="createFacility"
              @update="updateFacility"
              @remove="removeFacility"
            />
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="reject.open" title="駁回預約" @close="reject.open = false">
      <form id="reject-form" novalidate @submit.prevent="submitReject">
        <p v-if="reject.item" class="mb-3">
          {{ reject.item.facilityName }}・{{ reject.item.householdUid }}・{{ reject.item.timeRange }}
        </p>
        <label for="reject-reason">駁回原因 <span class="text-danger">*</span></label>
        <textarea id="reject-reason" v-model.trim="reject.reason" rows="3" maxlength="500" class="form-control" :class="{ 'is-invalid': reject.errors.reason }"></textarea>
        <div v-if="reject.errors.reason" class="invalid-feedback">{{ reject.errors.reason }}</div>
        <small v-else class="form-text text-muted">會通知住戶。</small>
        <div v-if="reject.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ reject.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="reject.open = false">取消</button>
        <button type="submit" form="reject-form" class="btn btn-danger" :disabled="reject.saving">確認駁回</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import CrudDesignPanel from "../components/CrudDesignPanel.vue";
import AdminPagination from "../components/AdminPagination.vue";
import AppModal from "../components/AppModal.vue";
import FacilityUsagePanel from "../components/facilities/FacilityUsagePanel.vue";
import { formatTaipeiDateTime } from "../utils/datetime";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_BADGES, canCheckIn, maxPeopleText } from "../utils/facilityUsage";
import {
  facilityBlacklist,
  facilityRules,
  facilityStats,
} from "../mock/communityAdmin";
import api from "../plugins/api";

const facilityApprovalBadgeMap = {
  自動核准: "badge-success",
  人工審核: "badge-warning",
};

export default {
  name: "CommunityFacilityManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
    AdminPagination,
    AppModal,
    FacilityUsagePanel,
  },
  data() {
    return {
      reservationStatusLabels: RESERVATION_STATUS_LABELS,
      reservationFilter: { status: "pending", facilityId: "", keyword: "" },
      reservationPage: 1,
      reservationPageSize: 20,
      reservationTotal: 0,
      reject: { open: false, item: null, reason: "", errors: {}, error: "", saving: false },
      facilityBlacklist: facilityBlacklist.map((item) => ({ ...item })),
      facilityItems: [],
      facilityReservations: [],
      facilityRules: [...facilityRules],
      facilityStats: facilityStats.map((item) => ({ ...item })),
      facilityError: "",
      facilityCrudFields: [
        { key: "name", label: "公設名稱", required: true },
        { key: "location", label: "位置", required: true },
        { key: "openTime", label: "開放開始時間", type: "time", required: true },
        { key: "closeTime", label: "開放結束時間", type: "time", required: true },
        { key: "slotMinutes", label: "預約單位(分鐘)", type: "number", required: true },
        { key: "bookingWindow", label: "可預約範圍", required: true },
        { key: "maxPeople", label: "人數上限（空白為不限）", type: "number", required: false },
        {
          key: "approvalText",
          label: "審核模式",
          type: "select",
          required: true,
          options: ["自動核准", "人工審核"],
        },
        {
          key: "isActiveText",
          label: "啟用狀態",
          type: "select",
          required: true,
          options: ["啟用", "停用"],
          default: "啟用",
        },
      ],
    };
  },
  async created() {
    await this.fetchFacilityData();
    this.syncFacilityStats();
  },
  methods: {
    extractList(res) {
      if (!res) return [];
      if (Array.isArray(res.data)) return res.data;
      if (res.data && Array.isArray(res.data.data)) return res.data.data;
      if (res.data && Array.isArray(res.data.items)) return res.data.items;
      if (Array.isArray(res.items)) return res.items;
      return [];
    },
    async fetchFacilityData() {
      await Promise.all([this.fetchFacilities(), this.fetchReservations()]);
    },
    // Facilities are a lookup list: up to 1000 in one request.
    async fetchFacilities() {
      try {
        const facilityRes = await api.getFacilities({ page: 1, pageSize: 1000 });
        this.facilityItems = this.extractList(facilityRes).map((item) => this.apiToFacilityItem(item));
      } catch (error) {
        console.error("讀取公設 API 失敗", error);
        this.facilityItems = [];
        this.facilityError = '讀取公設資料失敗：' + api.getErrorMessage(error);
      }
    },
    async fetchReservations() {
      try {
        const params = { page: this.reservationPage, pageSize: this.reservationPageSize };
        if (this.reservationFilter.status) params.status = this.reservationFilter.status;
        if (this.reservationFilter.facilityId) params.facilityId = this.reservationFilter.facilityId;
        if (this.reservationFilter.keyword) params.keyword = this.reservationFilter.keyword;
        const res = await api.getFacilityReservations(params);
        const reservations = this.extractList(res);
        this.facilityReservations = reservations.map((item) => this.apiToReservationItem(item));
        this.reservationTotal = res && res.meta && Number.isFinite(res.meta.total) ? res.meta.total : reservations.length;
      } catch (error) {
        console.error("讀取預約 API 失敗", error);
        this.facilityReservations = [];
        this.reservationTotal = 0;
        this.facilityError = '讀取預約資料失敗：' + api.getErrorMessage(error);
      }
      this.syncFacilityStats();
    },
    searchReservations() {
      this.reservationPage = 1;
      this.fetchReservations();
    },
    openFacilityCrud(mode, item) {
      const panel = this.$refs.facilityCrudPanel;
      if (!panel) {
        return;
      }

      if (mode === "create") {
        panel.openCreate();
        return;
      }
      if (mode === "edit") {
        panel.openEdit(item);
        return;
      }
      if (mode === "delete") {
        panel.openDelete(item);
        return;
      }
      panel.openView(item);
    },
    async createFacility(payload) {
      try {
        const res = await api.createFacility(this.toFacilityApiPayload(payload));
        const created = this.apiToFacilityItem(res.data || payload);
        this.facilityItems.unshift(created);
        this.syncFacilityStats();
        this.$nextTick(() => {
          this.openFacilityCrud("view", created);
        });
      } catch (error) {
        alert('新增公設失敗：' + api.getErrorMessage(error));
      }
    },
    async updateFacility({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.facilityItems.findIndex((item) => item.name === original.name);
      if (index === -1) {
        return;
      }

      try {
        const res = await api.updateFacility(original.id, this.toFacilityApiPayload(payload, original.id));
        this.facilityItems.splice(index, 1, this.apiToFacilityItem(res.data || payload));
        this.syncFacilityStats();
      } catch (error) {
        alert('更新公設失敗：' + api.getErrorMessage(error));
      }
    },
    async removeFacility(target) {
      const index = this.facilityItems.findIndex((item) => item.name === target.name);
      if (index === -1) {
        return;
      }

      try {
        await api.deleteFacility(target.id);
        this.facilityItems.splice(index, 1);
        this.syncFacilityStats();
      } catch (error) {
        alert('刪除公設失敗：' + api.getErrorMessage(error));
      }
    },
    maxPeopleText,
    canCheckIn(item) {
      return canCheckIn({ status: item.statusText, startedAt: item.startedAt, endAt: item.endAt });
    },
    async staffAction(action, failText) {
      try {
        await action();
      } catch (error) {
        alert(failText + api.getErrorMessage(error));
      }
      await this.fetchReservations();
      if (this.$refs.usagePanel) this.$refs.usagePanel.refresh();
    },
    staffCheckin(item) {
      confirm(`代 ${item.householdUid} 入場「${item.facilityName}」？`, () =>
        this.staffAction(() => api.checkinFacilityReservation(item.reservationUid), "代為入場失敗："));
    },
    staffCheckout(item) {
      confirm(`代 ${item.householdUid} 結束「${item.facilityName}」的使用？`, () =>
        this.staffAction(() => api.checkoutFacilityReservation(item.reservationUid), "代為結束失敗："));
    },
    // Status changes only through approve / reject; both notify the resident.
    approveReservation(item) {
      confirm(`確定要核准 ${item.householdUid} 的「${item.facilityName}」預約嗎？會通知住戶。`, async () => {
        try {
          await api.approveFacilityReservation(item.reservationUid);
          await this.fetchReservations();
        } catch (error) {
          alert('核准預約失敗：' + api.getErrorMessage(error));
          this.fetchReservations();
        }
      });
    },
    openReject(item) {
      this.reject = { open: true, item, reason: "", errors: {}, error: "", saving: false };
    },
    async submitReject() {
      if (!this.reject.reason) {
        this.reject.errors = { reason: "請輸入駁回原因" };
        return;
      }
      this.reject.saving = true;
      this.reject.error = "";
      try {
        await api.rejectFacilityReservation(this.reject.item.reservationUid, this.reject.reason);
        this.reject.open = false;
        await this.fetchReservations();
      } catch (error) {
        this.reject.errors = api.getFieldErrors(error);
        this.reject.error = '駁回失敗：' + api.getErrorMessage(error);
      } finally {
        this.reject.saving = false;
      }
    },
    apiToFacilityItem(item) {
      const approvalText = item.needApproval ? "人工審核" : "自動核准";
      return {
        id: item.facilityId,
        name: item.facilityName,
        location: item.location,
        openTime: item.openTime || "",
        closeTime: item.closeTime || "",
        openHours: `${item.openTime || ""} - ${item.closeTime || ""}`,
        slotMinutes: Number(item.slotMinutes) || 30,
        bookingWindow: `最多提前 ${item.advanceDays || 0} 天`,
        approvalText,
        approvalBadge: facilityApprovalBadgeMap[approvalText] || "badge-secondary",
        isActiveText: item.isActive === false ? "停用" : "啟用",
        maxPeople: item.maxPeople || "",
      };
    },
    apiToReservationItem(item) {
      const statusText = item.status || "pending";
      return {
        reservationUid: item.reservationUid,
        facilityId: item.facilityId,
        facilityName: item.facilityName || String(item.facilityId || ""),
        householdUid: item.householdUid,
        contactName: item.contactName,
        contactPhone: item.contactPhone,
        startedAt: item.startedAt,
        endAt: item.endAt,
        timeRange: this.reservationTimeRange(item.startedAt, item.endAt),
        statusText,
        statusLabel: RESERVATION_STATUS_LABELS[statusText] || statusText,
        statusBadge: RESERVATION_STATUS_BADGES[statusText] || "badge-secondary",
        peopleCount: item.peopleCount || 1,
        checkInText: item.checkinCode || "-",
      };
    },
    // "2026-11-01 14:00 ~ 16:00" in Taiwan time
    reservationTimeRange(startedAt, endAt) {
      const start = formatTaipeiDateTime(startedAt);
      const end = formatTaipeiDateTime(endAt);
      if (!start) {
        return "-";
      }
      return start.slice(0, 10) === end.slice(0, 10) ? `${start} ~ ${end.slice(11)}` : `${start} ~ ${end}`;
    },
    toFacilityApiPayload(payload, fixedId) {
      return {
        facilityId: fixedId || payload.id || undefined,
        facilityName: payload.name,
        location: payload.location,
        description: payload.name,
        openTime: this.toTimeOnly(payload.openTime) || "08:00:00",
        closeTime: this.toTimeOnly(payload.closeTime) || "22:00:00",
        slotMinutes: Number(payload.slotMinutes) || 30,
        minDurationMinutes: Number(payload.slotMinutes) || 30,
        maxDurationMinutes: Number(payload.slotMinutes) || 120,
        advanceDays: 14,
        maxBookingsPerDayPerHousehold: 1,
        maxBookingsPerWeekPerHousehold: 3,
        needApproval: payload.approvalText === "人工審核",
        fee: 0,
        deposit: 0,
        isActive: payload.isActiveText === "啟用",
        maxPeople: Number(payload.maxPeople) > 0 ? Number(payload.maxPeople) : null,
      };
    },
    toTimeOnly(value) {
      if (!value) {
        return "";
      }
      const parts = value.split(":");
      if (parts.length >= 3) {
        return value;
      }
      if (parts.length === 2) {
        return `${value}:00`;
      }
      return "";
    },
    toFacilityItem(payload) {
      const approvalText = payload.approvalText || "自動核准";
      return {
        id: payload.id,
        name: payload.name,
        location: payload.location,
        openHours: payload.openHours,
        slotMinutes: Number(payload.slotMinutes) || 30,
        bookingWindow: payload.bookingWindow,
        approvalText,
        approvalBadge: facilityApprovalBadgeMap[approvalText] || "badge-secondary",
      };
    },
    syncFacilityStats() {
      if (this.facilityStats[0]) {
        this.facilityStats[0].value = String(this.facilityItems.length);
      }
      const pendingCount = this.facilityReservations.filter(
        (item) => item.statusText === "pending"
      ).length;
      if (this.facilityStats[2]) {
        this.facilityStats[2].value = String(pendingCount);
      }
    },
  },
};
</script>