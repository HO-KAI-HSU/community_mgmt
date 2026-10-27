<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-3 mb-2">
        <label for="sa-keyword" class="small text-muted mb-1">搜尋</label>
        <input id="sa-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="姓名／帳號／電話" />
      </div>
      <div class="col-md-2 mb-2">
        <label for="sa-role" class="small text-muted mb-1">角色</label>
        <select id="sa-role" v-model="filters.staffRoleId" class="form-control form-control-sm">
          <option value="">全部</option>
          <option v-for="role in roles" :key="role.id" :value="String(role.id)">{{ role.name }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="sa-status" class="small text-muted mb-1">狀態</label>
        <select id="sa-status" v-model="filters.status" class="form-control form-control-sm">
          <option value="">全部</option>
          <option value="active">啟用</option>
          <option value="disabled">停用</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <div class="custom-control custom-checkbox mb-1">
          <input id="sa-inactive" v-model="filters.inactiveOnly" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label small" for="sa-inactive">只看多日未登入</label>
        </div>
      </div>
      <div class="col-md-3 mb-2 text-md-right">
        <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
        <button v-if="$can('account:export')" type="button" class="btn btn-sm btn-default mr-1" @click="exportList">匯出 Excel</button>
        <button v-if="$can('account:edit')" type="button" class="btn btn-sm btn-success" @click="openAssign">+ 指派後台身分</button>
      </div>
    </form>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">姓名</th>
            <th scope="col">帳號</th>
            <th scope="col">角色</th>
            <th scope="col">最後登入</th>
            <th scope="col">狀態</th>
            <th v-if="$can('account:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td :colspan="$can('account:edit') ? 6 : 5" class="text-center text-muted py-4">
              {{ loading ? '讀取中…' : '沒有符合條件的後台帳號' }}
            </td>
          </tr>
          <tr v-for="item in items" :key="item.userUid">
            <td>
              {{ item.displayName }}
              <span v-if="isSelf(item)" class="badge badge-light ml-1">我</span>
            </td>
            <td>{{ item.account }}</td>
            <td>{{ item.staffRole ? item.staffRole.name : '—' }}</td>
            <td :class="{ 'text-danger': item.inactive }" :title="item.inactive ? '超過系統設定天數未登入' : ''">
              {{ item.lastWebLoginAt ? formatDateTime(item.lastWebLoginAt) : '從未登入' }}
              <span v-if="item.inactive" class="sr-only">（多日未登入）</span>
            </td>
            <td>
              <span :class="['badge', item.staffStatus === 'active' ? 'badge-success' : 'badge-secondary']">
                {{ item.staffStatus === 'active' ? '啟用' : '停用' }}
              </span>
            </td>
            <td v-if="$can('account:edit')" class="text-right text-nowrap">
              <button type="button" class="btn btn-default btn-xs mr-1" @click="openEdit(item)">編輯</button>
              <button
                v-if="item.staffStatus === 'active'"
                type="button"
                class="btn btn-default btn-xs mr-1"
                title="撤銷這個帳號所有後台登入"
                @click="revokeSessions(item)"
              >登出全部</button>
              <button v-if="!isSelf(item)" type="button" class="btn btn-outline-danger btn-xs" @click="removeStaff(item)">移除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
    <p class="text-muted small mb-0">紅字＝超過系統設定天數未登入（預設 30 天）。帳號本身由 APP 註冊與開通；這裡只管理後台身分。</p>

    <!-- Assign a back-office role to an APP account -->
    <app-modal :show="assign.open" title="指派後台身分" @close="assign.open = false">
      <form id="assign-form" novalidate @submit.prevent="submitAssign">
        <label for="assign-keyword">搜尋 APP 帳號</label>
        <div class="input-group mb-2">
          <input id="assign-keyword" v-model.trim="assign.keyword" type="search" class="form-control" placeholder="姓名或帳號" @keydown.enter.prevent="searchCandidates" />
          <div class="input-group-append">
            <button type="button" class="btn btn-outline-primary" @click="searchCandidates">搜尋</button>
          </div>
        </div>
        <div v-if="assign.searched" class="list-group mb-3 candidate-list">
          <div v-if="!assign.candidates.length" class="list-group-item text-muted small">
            找不到可指派的帳號（需為已開通、尚無後台身分的 APP 帳號）
          </div>
          <label
            v-for="candidate in assign.candidates"
            :key="candidate.userUid"
            :class="['list-group-item list-group-item-action mb-0', { active: assign.userUid === candidate.userUid }]"
          >
            <input v-model="assign.userUid" type="radio" class="sr-only" name="assign-candidate" :value="candidate.userUid" />
            {{ candidate.displayName }}（{{ candidate.account }}）
            <small class="d-block">{{ candidate.phone || '' }} {{ appRoleLabel(candidate.appRole) }}</small>
          </label>
        </div>
        <div class="form-group mb-2">
          <label for="assign-role">後台角色</label>
          <select id="assign-role" v-model="assign.staffRoleId" class="form-control" :class="{ 'is-invalid': assign.fieldErrors.staffRoleId }">
            <option value="">請選擇</option>
            <option v-for="role in roles" :key="role.id" :value="String(role.id)">{{ role.name }}</option>
          </select>
          <div v-if="assign.fieldErrors.staffRoleId" class="invalid-feedback">{{ assign.fieldErrors.staffRoleId }}</div>
        </div>
        <div v-if="assign.error" class="alert alert-danger py-2 mb-0" role="alert">{{ assign.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="assign.open = false">取消</button>
        <button type="submit" form="assign-form" class="btn btn-success" :disabled="assign.submitting">指派</button>
      </template>
    </app-modal>

    <!-- Change role or status -->
    <app-modal :show="edit.open" title="編輯後台身分" @close="edit.open = false">
      <form id="edit-staff-form" novalidate @submit.prevent="submitEdit">
        <p class="mb-3"><strong>{{ edit.item && edit.item.displayName }}</strong>（{{ edit.item && edit.item.account }}）</p>
        <div class="form-group">
          <label for="edit-role">後台角色</label>
          <select id="edit-role" v-model="edit.staffRoleId" class="form-control" :class="{ 'is-invalid': edit.fieldErrors.staffRoleId }">
            <option v-for="role in roles" :key="role.id" :value="String(role.id)">{{ role.name }}</option>
          </select>
          <div v-if="edit.fieldErrors.staffRoleId" class="invalid-feedback">{{ edit.fieldErrors.staffRoleId }}</div>
        </div>
        <div v-if="edit.item && !isSelf(edit.item)" class="form-group">
          <label for="edit-status">後台身分狀態</label>
          <select id="edit-status" v-model="edit.staffStatus" class="form-control">
            <option value="active">啟用</option>
            <option value="disabled">停用（不影響 APP 使用）</option>
          </select>
        </div>
        <p class="text-muted small">變更角色或停用後，這個帳號的後台登入會在 15 分鐘內失效，需要重新登入。</p>
        <div v-if="edit.error" class="alert alert-danger py-2 mb-0" role="alert">{{ edit.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="edit.open = false">取消</button>
        <button type="submit" form="edit-staff-form" class="btn btn-primary" :disabled="edit.submitting">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import AdminPagination from "../AdminPagination.vue";
import api from "../../plugins/api";
import auth from "../../stores/auth";
import { formatTaipeiDateTime } from "../../utils/datetime";

const APP_ROLE_LABELS = { resident: "住戶", guard: "警衛", admin: "管理員" };

function emptyAssign() {
  return { open: false, keyword: "", searched: false, candidates: [], userUid: "", staffRoleId: "", error: "", fieldErrors: {}, submitting: false };
}

export default {
  name: "StaffAccountsTab",
  components: { AppModal, AdminPagination },
  props: {
    roles: { type: Array, default: () => [] },
  },
  emits: ["changed"],
  data() {
    return {
      filters: { keyword: "", staffRoleId: "", status: "", inactiveOnly: false },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      assign: emptyAssign(),
      edit: { open: false, item: null, staffRoleId: "", staffStatus: "active", error: "", fieldErrors: {}, submitting: false },
    };
  },
  created() {
    this.load();
  },
  methods: {
    formatDateTime(value) {
      return formatTaipeiDateTime(value, "—");
    },
    appRoleLabel(role) {
      return APP_ROLE_LABELS[role] || role || "";
    },
    isSelf(item) {
      return !!(auth.state.user && item && item.userUid === auth.state.user.userUid);
    },
    queryParams() {
      const params = {};
      if (this.filters.keyword) params.keyword = this.filters.keyword;
      if (this.filters.staffRoleId) params.staffRoleId = this.filters.staffRoleId;
      if (this.filters.status) params.status = this.filters.status;
      if (this.filters.inactiveOnly) params.inactiveOnly = true;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getStaffAccounts({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取後台帳號失敗：" + api.getErrorMessage(error);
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
        await api.exportStaffAccounts(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
    async afterChange(item) {
      await this.load();
      this.$emit("changed");
      if (item && this.isSelf(item)) {
        await auth.reloadMe();
      }
    },

    openAssign() {
      this.assign = { ...emptyAssign(), open: true };
    },
    async searchCandidates() {
      try {
        const res = await api.getStaffAccountCandidates(this.assign.keyword);
        this.assign.candidates = Array.isArray(res.data) ? res.data : [];
        this.assign.searched = true;
        this.assign.error = "";
        if (!this.assign.candidates.some((c) => c.userUid === this.assign.userUid)) {
          this.assign.userUid = "";
        }
      } catch (error) {
        this.assign.error = api.getErrorMessage(error);
      }
    },
    async submitAssign() {
      this.assign.error = "";
      this.assign.fieldErrors = {};
      if (!this.assign.userUid) {
        this.assign.error = "請先搜尋並選擇要指派的帳號";
        return;
      }
      if (!this.assign.staffRoleId) {
        this.assign.fieldErrors = { staffRoleId: "請選擇角色" };
        return;
      }
      this.assign.submitting = true;
      try {
        await api.createStaffAccount(this.assign.userUid, Number(this.assign.staffRoleId));
        this.assign.open = false;
        await this.afterChange();
      } catch (error) {
        this.assign.error = api.getErrorMessage(error);
        this.assign.fieldErrors = api.getFieldErrors(error);
      } finally {
        this.assign.submitting = false;
      }
    },

    openEdit(item) {
      this.edit = {
        open: true,
        item,
        staffRoleId: item.staffRole ? String(item.staffRole.id) : "",
        staffStatus: item.staffStatus || "active",
        error: "",
        fieldErrors: {},
        submitting: false,
      };
    },
    async submitEdit() {
      const { item } = this.edit;
      const data = {};
      if (!item.staffRole || String(item.staffRole.id) !== this.edit.staffRoleId) {
        data.staffRoleId = Number(this.edit.staffRoleId);
      }
      if (!this.isSelf(item) && this.edit.staffStatus !== item.staffStatus) {
        data.staffStatus = this.edit.staffStatus;
      }
      if (!Object.keys(data).length) {
        this.edit.open = false;
        return;
      }
      this.edit.submitting = true;
      this.edit.error = "";
      try {
        await api.updateStaffAccount(item.userUid, data);
        this.edit.open = false;
        await this.afterChange(item);
      } catch (error) {
        this.edit.error = api.getErrorMessage(error);
        this.edit.fieldErrors = api.getFieldErrors(error);
      } finally {
        this.edit.submitting = false;
      }
    },

    removeStaff(item) {
      confirm(`確定要移除「${item.displayName}」的後台身分嗎？APP 帳號不受影響。`, async () => {
        try {
          await api.deleteStaffAccount(item.userUid);
          await this.afterChange();
        } catch (error) {
          alert("移除失敗：" + api.getErrorMessage(error));
          this.load();
        }
      });
    },
    revokeSessions(item) {
      confirm(`確定要登出「${item.displayName}」所有後台登入嗎？`, async () => {
        try {
          await api.revokeStaffSessions(item.userUid);
          alert("已撤銷，該帳號的後台登入會在 15 分鐘內失效。");
        } catch (error) {
          alert("登出失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>

<style scoped>
.candidate-list {
  max-height: 240px;
  overflow-y: auto;
}
.candidate-list .list-group-item {
  cursor: pointer;
}
</style>
