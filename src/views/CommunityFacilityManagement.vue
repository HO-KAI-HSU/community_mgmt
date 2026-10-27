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
                        <td>{{ item.timeRange }}</td>
                        <td><span :class="['badge', item.statusBadge]">{{ item.statusText }}</span></td>
                        <td>{{ item.checkInText }}</td>
                        <td class="table-actions">
                          <button v-if="$can('facility:edit')" type="button" class="btn btn-default btn-sm" @click="approveReservation(item)">審核通過</button>
                          <button v-if="$can('facility:edit')" type="button" class="btn btn-default btn-sm" @click="cancelReservation(item)">取消</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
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
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import CrudDesignPanel from "../components/CrudDesignPanel.vue";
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
  },
  data() {
    return {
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
      try {
        const [facilityRes, reservationRes] = await Promise.all([
          api.getFacilities({ page: 1, pageSize: 999 }),
          api.getFacilityReservations({ page: 1, pageSize: 999 }),
        ]);
        const facilities = this.extractList(facilityRes);
        const reservations = this.extractList(reservationRes);

        this.facilityItems = facilities.map((item) => this.apiToFacilityItem(item));
        this.facilityReservations = reservations.map((item) => this.apiToReservationItem(item));
      } catch (error) {
        console.error("讀取公設 API 失敗", error);
        this.facilityItems = [];
        this.facilityReservations = [];
        this.facilityError = '讀取公設資料失敗：' + api.getErrorMessage(error);
      }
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
    async approveReservation(item) {
      try {
        await api.updateFacilityReservation(item.reservationUid, this.toReservationApiPayload(item, "approved"));
        await this.fetchFacilityData();
      } catch (error) {
        alert('審核預約失敗：' + api.getErrorMessage(error));
      }
    },
    async cancelReservation(item) {
      try {
        await api.updateFacilityReservation(item.reservationUid, this.toReservationApiPayload(item, "cancelled"));
        await this.fetchFacilityData();
      } catch (error) {
        alert('取消預約失敗：' + api.getErrorMessage(error));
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
      };
    },
    apiToReservationItem(item) {
      const statusText = item.status || "pending";
      const statusMap = {
        pending: "badge-warning",
        approved: "badge-info",
        checked_in: "badge-success",
        completed: "badge-success",
        cancelled: "badge-secondary",
      };
      return {
        reservationUid: item.reservationUid,
        facilityId: item.facilityId,
        facilityName: item.facilityName || String(item.facilityId || ""),
        householdUid: item.householdUid,
        contactName: item.contactName,
        contactPhone: item.contactPhone,
        startedAt: item.startedAt,
        endAt: item.endAt,
        timeRange: `${item.startedAt || ""} ~ ${item.endAt || ""}`,
        statusText,
        statusBadge: statusMap[statusText] || "badge-secondary",
        checkInText: item.checkinCode || "-",
      };
    },
    toReservationApiPayload(item, status) {
      return {
        reservationUid: item.reservationUid,
        facilityId: item.facilityId,
        householdUid: item.householdUid,
        contactName: item.contactName,
        contactPhone: item.contactPhone,
        startedAt: item.startedAt,
        endAt: item.endAt,
        status,
      };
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