<template>
  <app-modal :show="show" title="規約類型" size="lg" @close="$emit('close')">
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <table class="table table-sm mb-3">
      <thead>
        <tr>
          <th scope="col">名稱</th>
          <th scope="col" style="width: 110px">排序</th>
          <th scope="col" style="width: 90px">狀態</th>
          <th scope="col" class="text-right" style="width: 70px">規約數</th>
          <th v-if="canEdit" scope="col" class="text-right" style="width: 150px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!types.length"><td :colspan="canEdit ? 5 : 4" class="text-muted text-center">{{ loading ? '讀取中…' : '尚無類型' }}</td></tr>
        <tr v-for="type in types" :key="type.id" :class="{ 'text-muted': !type.isActive }">
          <template v-if="editingId === type.id">
            <td><input v-model.trim="draft.name" type="text" maxlength="30" class="form-control form-control-sm" aria-label="類型名稱" /></td>
            <td><input v-model.number="draft.sort" type="number" class="form-control form-control-sm" aria-label="排序" /></td>
            <td colspan="2"></td>
            <td class="text-right text-nowrap">
              <button type="button" class="btn btn-sm btn-primary mr-1" @click="saveEdit(type)">儲存</button>
              <button type="button" class="btn btn-sm btn-default" @click="editingId = null">取消</button>
            </td>
          </template>
          <template v-else>
            <td>{{ type.name }}</td>
            <td>{{ type.sort }}</td>
            <td><span :class="['badge', type.isActive ? 'badge-success' : 'badge-secondary']">{{ type.isActive ? '啟用' : '停用' }}</span></td>
            <td class="text-right">{{ type.ruleCount }}</td>
            <td v-if="canEdit" class="text-right text-nowrap">
              <button type="button" class="btn btn-sm btn-default mr-1" @click="startEdit(type)">編輯</button>
              <button type="button" class="btn btn-sm btn-default" @click="toggleActive(type)">{{ type.isActive ? '停用' : '啟用' }}</button>
            </td>
          </template>
        </tr>
      </tbody>
    </table>
    <form v-if="canEdit" class="form-inline" novalidate @submit.prevent="create">
      <label for="rt-new" class="sr-only">新類型名稱</label>
      <input id="rt-new" v-model.trim="newName" type="text" maxlength="30" class="form-control form-control-sm mr-2" placeholder="新類型名稱" />
      <button type="submit" class="btn btn-sm btn-success" :disabled="!newName">新增</button>
    </form>
    <p class="small text-muted mt-2 mb-0">類型不能刪除；不再使用的請停用，停用後不會出現在新增規約的選項。</p>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">關閉</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "./AppModal.vue";
import api from "../plugins/api";

export default {
  name: "RuleTypesModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
  },
  emits: ["close", "changed"],
  data() {
    return { types: [], loading: false, error: "", editingId: null, draft: { name: "", sort: 0 }, newName: "" };
  },
  computed: {
    canEdit() {
      return this.$can("rule:edit");
    },
  },
  watch: {
    show(value) {
      if (value) {
        this.editingId = null;
        this.error = "";
        this.load();
      }
    },
  },
  methods: {
    async load() {
      this.loading = true;
      try {
        const res = await api.getRuleTypes();
        this.types = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.error = "讀取類型失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async run(action) {
      this.error = "";
      try {
        await action();
        await this.load();
        this.$emit("changed");
        return true;
      } catch (error) {
        this.error = api.getErrorMessage(error);
        return false;
      }
    },
    startEdit(type) {
      this.editingId = type.id;
      this.draft = { name: type.name, sort: type.sort };
    },
    async saveEdit(type) {
      if (!this.draft.name) {
        this.error = "請輸入類型名稱";
        return;
      }
      const data = {};
      if (this.draft.name !== type.name) data.name = this.draft.name;
      if (Number.isFinite(this.draft.sort) && this.draft.sort !== type.sort) data.sort = this.draft.sort;
      if (!Object.keys(data).length || (await this.run(() => api.updateRuleType(type.id, data)))) {
        this.editingId = null;
      }
    },
    toggleActive(type) {
      this.run(() => api.updateRuleType(type.id, { isActive: !type.isActive }));
    },
    async create() {
      if (await this.run(() => api.createRuleType({ name: this.newName }))) {
        this.newName = "";
      }
    },
  },
};
</script>
