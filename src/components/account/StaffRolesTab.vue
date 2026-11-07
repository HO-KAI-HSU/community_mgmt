<template>
  <div class="row">
    <div class="col-md-3 mb-3">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <strong>角色</strong>
        <button v-if="$can('account:edit')" type="button" class="btn btn-success btn-xs" @click="openCreate">+ 新增角色</button>
      </div>
      <div class="list-group" role="listbox" aria-label="角色">
        <button
          v-for="role in roles"
          :key="role.id"
          type="button"
          role="option"
          :aria-selected="role.id === selectedId"
          :class="['list-group-item list-group-item-action d-flex justify-content-between align-items-center', { active: role.id === selectedId }]"
          @click="selectRole(role.id)"
        >
          <span>
            {{ role.name }}
            <i v-if="!role.isEditable" class="fas fa-lock ml-1 small" title="內建角色，權限固定為全部"></i>
          </span>
          <span class="badge badge-light" :title="`${role.accountCount || 0} 個帳號`">{{ role.accountCount || 0 }}</span>
        </button>
      </div>
    </div>

    <div class="col-md-9">
      <div v-if="!selectedRole" class="text-muted">請選擇角色。</div>
      <form v-else novalidate @submit.prevent="save">
        <div class="form-row align-items-end mb-2">
          <div class="col-md-6">
            <label for="role-name" class="small text-muted mb-1">角色名稱</label>
            <input
              id="role-name"
              v-model.trim="draftName"
              type="text"
              maxlength="30"
              class="form-control"
              :class="{ 'is-invalid': fieldErrors.name }"
              :disabled="readonly"
            />
            <div v-if="fieldErrors.name" class="invalid-feedback">{{ fieldErrors.name }}</div>
          </div>
          <div class="col-md-6 text-md-right mt-2 mt-md-0">
            <span class="text-muted small mr-2">{{ selectedRole.accountCount || 0 }} 個帳號使用此角色</span>
            <button
              v-if="$can('account:edit') && !selectedRole.isSystem"
              type="button"
              class="btn btn-outline-danger btn-sm"
              :disabled="(selectedRole.accountCount || 0) > 0"
              :title="(selectedRole.accountCount || 0) > 0 ? '還有帳號使用此角色，不能刪除' : ''"
              @click="removeRole"
            >刪除角色</button>
          </div>
        </div>

        <div v-if="!selectedRole.isEditable" class="alert alert-light py-2 small mb-2">
          最高管理者為內建角色：擁有全部權限，不能修改或刪除。
        </div>

        <div class="table-responsive permission-matrix">
          <table class="table table-sm table-bordered mb-2">
            <thead class="thead-light">
              <tr>
                <th scope="col">模組</th>
                <th v-for="action in actions" :key="action" scope="col" class="text-center action-col">{{ actionLabels[action] }}</th>
              </tr>
            </thead>
            <tbody v-for="group in groupedRows" :key="group.group">
              <tr class="group-row">
                <th :colspan="actions.length + 1" scope="rowgroup">{{ group.group }}</th>
              </tr>
              <tr v-for="row in group.rows" :key="row.module">
                <td>{{ row.name }}</td>
                <td v-for="action in actions" :key="action" class="text-center">
                  <input
                    v-if="row.actions.includes(action)"
                    type="checkbox"
                    :checked="!selectedRole.isEditable || row[action]"
                    :disabled="readonly"
                    :aria-label="`${row.name} ${actionLabels[action]}`"
                    @change="toggle(row.module, action, $event.target.checked)"
                  />
                  <span v-else class="text-muted" aria-hidden="true">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-muted small">勾選「編輯」或「匯出」時會自動勾「檢視」。儲存後，使用此角色的帳號需要重新登入才會更新選單（最晚 15 分鐘）。</p>

        <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>

        <div v-if="!readonly" class="text-right">
          <button type="button" class="btn btn-default mr-2" :disabled="!dirty || saving" @click="reset">還原</button>
          <button type="submit" class="btn btn-primary" :disabled="!dirty || saving">{{ saving ? '儲存中…' : '儲存' }}</button>
        </div>
      </form>
    </div>

    <app-modal :show="create.open" title="新增角色" size="sm" @close="create.open = false">
      <form id="create-role-form" novalidate @submit.prevent="submitCreate">
        <label for="new-role-name">角色名稱</label>
        <input
          id="new-role-name"
          v-model.trim="create.name"
          type="text"
          maxlength="30"
          class="form-control"
          :class="{ 'is-invalid': create.error }"
          placeholder="例如：清潔主管"
        />
        <div v-if="create.error" class="invalid-feedback">{{ create.error }}</div>
        <small v-else class="form-text text-muted">新角色沒有任何權限，建立後再勾選。</small>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="create.open = false">取消</button>
        <button type="submit" form="create-role-form" class="btn btn-success" :disabled="create.submitting">建立</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import auth from "../../stores/auth";
import { ACTIONS, buildMatrix, toggleAction, toPermissionsPayload, groupRows, sameMatrix } from "../../utils/permissionMatrix";

export default {
  name: "StaffRolesTab",
  components: { AppModal },
  props: {
    roles: { type: Array, default: () => [] },
    modules: { type: Array, default: () => [] },
  },
  emits: ["changed"],
  data() {
    return {
      actions: ACTIONS,
      actionLabels: { view: "檢視", edit: "編輯", export: "匯出" },
      selectedId: null,
      draftRoleId: null, // the role the form below was loaded from
      draftName: "",
      rows: [],
      savedRows: [],
      fieldErrors: {},
      errorMessage: "",
      saving: false,
      create: { open: false, name: "", error: "", submitting: false },
    };
  },
  computed: {
    selectedRole() {
      return this.roles.find((role) => role.id === this.selectedId) || null;
    },
    readonly() {
      return !this.$can("account:edit") || !this.selectedRole || !this.selectedRole.isEditable;
    },
    groupedRows() {
      return groupRows(this.rows);
    },
    dirty() {
      // The form may still hold another role (e.g. right after creating one).
      if (!this.selectedRole || this.draftRoleId !== this.selectedRole.id) {
        return false;
      }
      return this.draftName !== this.selectedRole.name || !sameMatrix(this.rows, this.savedRows);
    },
  },
  watch: {
    roles: {
      immediate: true,
      handler(roles) {
        if (!roles.length) {
          return;
        }
        const keep = roles.some((role) => role.id === this.selectedId);
        if (!keep) {
          this.selectedId = roles[0].id;
        }
        // Reload the form unless the user is editing this same role.
        if (!keep || this.draftRoleId !== this.selectedId || !this.dirty) {
          this.loadDraft();
        }
      },
    },
    modules() {
      if (!this.dirty) {
        this.loadDraft();
      }
    },
  },
  methods: {
    loadDraft() {
      const role = this.selectedRole;
      if (!role) {
        return;
      }
      this.draftRoleId = role.id;
      this.draftName = role.name;
      this.rows = buildMatrix(this.modules, role.permissions);
      this.savedRows = this.rows;
      this.fieldErrors = {};
      this.errorMessage = "";
    },
    selectRole(id) {
      if (id === this.selectedId) {
        if (this.draftRoleId !== id) {
          this.loadDraft();
        }
        return;
      }
      const go = () => {
        this.selectedId = id;
        this.loadDraft();
      };
      if (this.dirty) {
        confirm("這個角色有尚未儲存的變更，確定要放棄嗎？", go);
        return;
      }
      go();
    },
    toggle(module, action, checked) {
      this.rows = this.rows.map((row) => (row.module === module ? toggleAction(row, action, checked) : row));
    },
    reset() {
      this.loadDraft();
    },
    isOwnRole(role) {
      const user = auth.state.user;
      return !!(user && user.staffRole && role && user.staffRole.id === role.id);
    },
    async save() {
      const role = this.selectedRole;
      if (!this.draftName) {
        this.fieldErrors = { name: "請輸入角色名稱" };
        return;
      }
      this.saving = true;
      this.fieldErrors = {};
      this.errorMessage = "";
      try {
        if (this.draftName !== role.name) {
          await api.renameStaffRole(role.id, this.draftName);
        }
        if (!sameMatrix(this.rows, this.savedRows)) {
          await api.setStaffRolePermissions(role.id, toPermissionsPayload(this.rows));
        }
        this.savedRows = this.rows;
        this.$emit("changed");
        if (this.isOwnRole(role)) {
          await auth.reloadMe();
        }
      } catch (error) {
        this.errorMessage = "儲存失敗：" + api.getErrorMessage(error);
        this.fieldErrors = api.getFieldErrors(error);
      } finally {
        this.saving = false;
      }
    },
    removeRole() {
      const role = this.selectedRole;
      confirm(`確定要刪除角色「${role.name}」嗎？`, async () => {
        try {
          await api.deleteStaffRole(role.id);
          this.selectedId = null;
          this.$emit("changed");
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
    openCreate() {
      this.create = { open: true, name: "", error: "", submitting: false };
    },
    async submitCreate() {
      if (!this.create.name) {
        this.create.error = "請輸入角色名稱";
        return;
      }
      this.create.submitting = true;
      try {
        const res = await api.createStaffRole(this.create.name);
        this.create.open = false;
        if (res.data && res.data.id) {
          this.selectedId = res.data.id;
        }
        this.$emit("changed");
      } catch (error) {
        this.create.error = api.getFieldErrors(error).name || api.getErrorMessage(error);
      } finally {
        this.create.submitting = false;
      }
    },
  },
};
</script>

<style scoped>
.permission-matrix {
  max-height: 60vh;
  overflow-y: auto;
}
.permission-matrix .action-col {
  width: 80px;
}
.permission-matrix .group-row th {
  background: #f4f6f9;
  font-size: 0.85rem;
}
</style>
