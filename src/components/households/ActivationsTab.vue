<template>
  <div>
    <div class="alert alert-info py-2 small">
      在 APP 註冊後還沒開通的帳號。後台開通沒有當面核對開通 QR，<strong>請先以電話或其他方式確認身分</strong>；警衛、管理者身分請改用 APP 或後台帳號開通。
    </div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-4 mb-2">
        <label for="ac-keyword" class="small text-muted mb-1">姓名／帳號／電話</label>
        <input id="ac-keyword" v-model.trim="keyword" type="search" class="form-control form-control-sm" />
      </div>
      <div class="col-md-2 mb-2"><button type="submit" class="btn btn-sm btn-primary">查詢</button></div>
    </form>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <div class="table-responsive">
      <table class="table table-sm table-hover mb-2">
        <thead><tr><th scope="col">姓名</th><th scope="col">帳號</th><th scope="col">聯絡方式</th><th scope="col">登入方式</th><th scope="col">註冊時間</th><th scope="col">開通 QR</th><th v-if="canEdit" scope="col" class="text-right">操作</th></tr></thead>
        <tbody>
          <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有待開通帳號' }}</td></tr>
          <tr v-for="a in items" :key="a.userUid">
            <td>{{ a.displayName }}</td>
            <td>{{ a.account }}</td>
            <td class="small">{{ a.phone || '' }}<span v-if="a.email" class="d-block">{{ a.email }}</span></td>
            <td class="small">{{ (a.loginMethods || []).map((m) => methodLabels[m] || m).join('、') }}</td>
            <td class="text-nowrap">{{ dateTime(a.registeredAt) }}</td>
            <td><span v-if="a.hasActiveCode" class="badge badge-info" title="使用者已在 APP 產生開通 QR，可能正在等候當面開通">等候中</span></td>
            <td v-if="canEdit" class="text-right text-nowrap">
              <button type="button" class="btn btn-xs btn-success mr-1" @click="openApprove(a)">開通</button>
              <button type="button" class="btn btn-xs btn-outline-danger" @click="openReject(a)">不通過</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <app-modal :show="approve.open" title="開通為住戶" @close="approve.open = false">
      <form v-if="approve.account" id="approve-form" novalidate @submit.prevent="submitApprove">
        <p class="mb-2">{{ approve.account.displayName }}（{{ approve.account.account }}）</p>
        <div class="form-group">
          <label for="ap-hh">戶別 <span class="text-danger">*</span></label>
          <div class="input-group">
            <input id="ap-hh" v-model.trim="approve.keyword" type="search" class="form-control" placeholder="搜尋戶別" @keydown.enter.prevent="searchHouseholds" />
            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" @click="searchHouseholds">搜尋</button></div>
          </div>
          <select v-model="approve.householdUid" class="form-control mt-2" aria-label="選擇戶別">
            <option value="">請選擇戶別</option>
            <option v-for="h in approve.households" :key="h.householdUid" :value="h.householdUid">{{ h.label }}</option>
          </select>
        </div>
        <div class="form-group">
          <label for="ap-name">顯示名稱</label>
          <input id="ap-name" v-model.trim="approve.displayName" type="text" maxlength="50" class="form-control" :placeholder="approve.account.displayName" />
          <small class="form-text text-muted">選填，可修正使用者填的名稱。</small>
        </div>
        <div class="custom-control custom-checkbox">
          <input id="ap-confirmed" v-model="approve.confirmed" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label" for="ap-confirmed">我已以電話或其他方式確認此人為該戶住戶</label>
        </div>
        <div v-if="approve.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ approve.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="approve.open = false">取消</button>
        <button type="submit" form="approve-form" class="btn btn-success" :disabled="approve.saving || !approve.confirmed">開通</button>
      </template>
    </app-modal>

    <app-modal :show="reject.open" title="不通過" @close="reject.open = false">
      <template v-if="reject.account">
        <p class="mb-2">{{ reject.account.displayName }}（{{ reject.account.account }}）</p>
        <label for="rj-reason">原因 <span class="text-danger">*</span></label>
        <input id="rj-reason" v-model.trim="reject.reason" type="text" maxlength="200" class="form-control" :class="{ 'is-invalid': reject.error }" placeholder="例如 查無此住戶" />
        <div v-if="reject.error" class="invalid-feedback">{{ reject.error }}</div>
        <small class="form-text text-muted">帳號維持待開通，可再申請；使用者會收到這個原因。</small>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="reject.open = false">取消</button>
        <button type="button" class="btn btn-danger" :disabled="reject.saving" @click="submitReject">不通過</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime } from "../../utils/datetime";

const METHOD_LABELS = { password: "帳號密碼", google: "Google", apple: "Apple" };

export default {
  name: "ActivationsTab",
  components: { AdminPagination, AppModal },
  emits: ["changed"],
  data() {
    return {
      methodLabels: METHOD_LABELS,
      keyword: "",
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      error: "",
      approve: { open: false, account: null, keyword: "", households: [], householdUid: "", displayName: "", confirmed: false, error: "", saving: false },
      reject: { open: false, account: null, reason: "", error: "", saving: false },
    };
  },
  computed: {
    canEdit() {
      return this.$can("household:edit");
    },
  },
  created() {
    this.load();
  },
  methods: {
    dateTime(value) {
      return formatTaipeiDateTime(value, "—");
    },
    async load() {
      this.loading = true;
      try {
        const params = { page: this.page, pageSize: this.pageSize };
        if (this.keyword) params.keyword = this.keyword;
        const res = await api.getActivations(params);
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.error = "";
      } catch (error) {
        this.error = "讀取待開通帳號失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    openApprove(a) {
      this.approve = { open: true, account: a, keyword: "", households: [], householdUid: "", displayName: "", confirmed: false, error: "", saving: false };
      this.searchHouseholds();
    },
    async searchHouseholds() {
      try {
        const res = await api.getHouseholdOptions({ keyword: this.approve.keyword });
        this.approve.households = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.approve.error = "搜尋戶別失敗：" + api.getErrorMessage(error);
      }
    },
    async submitApprove() {
      const a = this.approve;
      if (!a.householdUid) {
        a.error = "請選擇戶別";
        return;
      }
      a.saving = true;
      a.error = "";
      try {
        await api.approveActivation(a.account.userUid, a.householdUid, a.displayName || null);
        a.open = false;
        this.load();
        this.$emit("changed");
      } catch (error) {
        a.error = "開通失敗：" + api.getErrorMessage(error);
      } finally {
        a.saving = false;
      }
    },
    openReject(a) {
      this.reject = { open: true, account: a, reason: "", error: "", saving: false };
    },
    async submitReject() {
      const r = this.reject;
      if (!r.reason) {
        r.error = "請填寫原因";
        return;
      }
      r.saving = true;
      try {
        await api.rejectActivation(r.account.userUid, r.reason);
        r.open = false;
        this.load();
        this.$emit("changed");
      } catch (error) {
        r.error = "不通過失敗：" + api.getErrorMessage(error);
      } finally {
        r.saving = false;
      }
    },
  },
};
</script>
