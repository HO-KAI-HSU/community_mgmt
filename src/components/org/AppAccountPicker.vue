<template>
  <div>
    <div v-if="modelValue" class="d-flex align-items-center mb-1">
      <span class="mr-2">{{ modelValue.displayName }}（{{ modelValue.account }}）</span>
      <button type="button" class="btn btn-sm btn-link text-danger p-0" @click="$emit('update:modelValue', null)">解除綁定</button>
    </div>
    <div class="input-group input-group-sm">
      <input
        :id="inputId"
        v-model.trim="keyword"
        type="search"
        class="form-control"
        :placeholder="modelValue ? '搜尋其他帳號以更換' : '搜尋姓名、帳號或電話'"
        @keydown.enter.prevent="search"
      />
      <div class="input-group-append"><button type="button" class="btn btn-outline-primary" @click="search">搜尋</button></div>
    </div>
    <div v-if="error" class="text-danger small mt-1" role="alert">{{ error }}</div>
    <div v-if="searched" class="list-group mt-1 account-results">
      <div v-if="!results.length" class="list-group-item small text-muted">找不到已開通的帳號</div>
      <button
        v-for="a in results"
        :key="a.userUid"
        type="button"
        class="list-group-item list-group-item-action py-1"
        :disabled="isBoundElsewhere(a)"
        @click="pick(a)"
      >
        {{ a.displayName }}（{{ a.account }}）
        <small class="text-muted">{{ roleLabels[a.role] || a.role }}{{ a.householdLabel ? '・' + a.householdLabel : '' }}{{ a.phone ? '・' + a.phone : '' }}</small>
        <small v-if="isBoundElsewhere(a)" class="d-block text-danger">已綁定在職人員：{{ a.boundStaffName }}</small>
      </button>
    </div>
  </div>
</template>

<script>
// Searches activated APP accounts (GET app-accounts/options). v-model: { userUid, displayName, account } | null.
import api from "../../plugins/api";

const ROLE_LABELS = { resident: "住戶", guard: "警衛", admin: "管理員" };

export default {
  name: "AppAccountPicker",
  props: {
    modelValue: { type: Object, default: null },
    inputId: { type: String, required: true },
    role: { type: String, default: "" },
    householdUid: { type: String, default: "" },
    // Staff binding: an account already bound to another active staff member can't be picked.
    ownStaffUid: { type: String, default: "" },
    checkStaffBinding: { type: Boolean, default: false },
  },
  emits: ["update:modelValue"],
  data() {
    return { roleLabels: ROLE_LABELS, keyword: "", results: [], searched: false, error: "" };
  },
  methods: {
    isBoundElsewhere(a) {
      return this.checkStaffBinding && !!a.boundStaffUid && a.boundStaffUid !== this.ownStaffUid;
    },
    async search() {
      this.error = "";
      try {
        const params = { keyword: this.keyword };
        if (this.role) params.role = this.role;
        if (this.householdUid) params.householdUid = this.householdUid;
        const res = await api.getAppAccountOptions(params);
        this.results = Array.isArray(res.data) ? res.data : [];
        this.searched = true;
      } catch (error) {
        this.error = "搜尋帳號失敗：" + api.getErrorMessage(error);
      }
    },
    pick(a) {
      this.$emit("update:modelValue", { userUid: a.userUid, displayName: a.displayName, account: a.account });
      this.searched = false;
      this.keyword = "";
    },
  },
};
</script>

<style scoped>
.account-results {
  max-height: 200px;
  overflow-y: auto;
}
</style>
