<template>
  <div>
    <h5 class="mb-2">{{ title }}</h5>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <table class="table table-sm mb-2">
      <thead>
        <tr>
          <th scope="col">名稱</th>
          <th scope="col" style="width: 90px">排序</th>
          <th scope="col" style="width: 80px">狀態</th>
          <th scope="col" class="text-right" style="width: 70px">{{ countLabel }}</th>
          <th v-if="canEdit" scope="col" class="text-right" style="width: 140px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!items.length"><td :colspan="canEdit ? 5 : 4" class="text-muted text-center">{{ emptyText }}</td></tr>
        <tr v-for="item in items" :key="item.id" :class="{ 'text-muted': !item.isActive }">
          <template v-if="editingId === item.id">
            <td><input v-model.trim="draft.name" type="text" maxlength="30" class="form-control form-control-sm" :aria-label="`${title}名稱`" /></td>
            <td><input v-model.number="draft.sort" type="number" class="form-control form-control-sm" aria-label="排序" /></td>
            <td colspan="2"></td>
            <td class="text-right text-nowrap">
              <button type="button" class="btn btn-sm btn-primary mr-1" @click="saveEdit(item)">儲存</button>
              <button type="button" class="btn btn-sm btn-default" @click="editingId = null">取消</button>
            </td>
          </template>
          <template v-else>
            <td>{{ item.name }}</td>
            <td>{{ item.sort }}</td>
            <td><span :class="['badge', item.isActive ? 'badge-success' : 'badge-secondary']">{{ item.isActive ? '啟用' : '停用' }}</span></td>
            <td class="text-right">{{ item[countKey] }}</td>
            <td v-if="canEdit" class="text-right text-nowrap">
              <button type="button" class="btn btn-sm btn-default mr-1" @click="startEdit(item)">編輯</button>
              <button type="button" class="btn btn-sm btn-default" @click="toggle(item)">{{ item.isActive ? '停用' : '啟用' }}</button>
            </td>
          </template>
        </tr>
      </tbody>
    </table>
    <form v-if="canEdit" class="form-inline" novalidate @submit.prevent="submitNew">
      <label :for="inputId" class="sr-only">新{{ title }}名稱</label>
      <input :id="inputId" v-model.trim="newName" type="text" maxlength="30" class="form-control form-control-sm mr-2" :placeholder="`新${title}名稱`" />
      <button type="submit" class="btn btn-sm btn-success" :disabled="!newName">新增</button>
    </form>
  </div>
</template>

<script>
// Name / sort / active list editor (asset categories and areas, job titles; no delete, deactivate instead).
// create(data) and update(id, data) are API functions; emits "changed" after a write.
import api from "../../plugins/api";

let editorCount = 0;

export default {
  name: "LookupListEditor",
  props: {
    title: { type: String, required: true },
    items: { type: Array, default: () => [] },
    canEdit: { type: Boolean, default: false },
    create: { type: Function, required: true },
    update: { type: Function, required: true },
    emptyText: { type: String, default: "尚無資料" },
    countKey: { type: String, default: "assetCount" },
    countLabel: { type: String, default: "資產數" },
  },
  emits: ["changed"],
  data() {
    editorCount += 1;
    return { inputId: `lookup-new-${editorCount}`, editingId: null, draft: { name: "", sort: 0 }, newName: "", error: "" };
  },
  methods: {
    async run(action) {
      this.error = "";
      try {
        await action();
        this.$emit("changed");
        return true;
      } catch (error) {
        this.error = api.getErrorMessage(error);
        return false;
      }
    },
    startEdit(item) {
      this.editingId = item.id;
      this.draft = { name: item.name, sort: item.sort };
    },
    async saveEdit(item) {
      if (!this.draft.name) {
        this.error = "請輸入名稱";
        return;
      }
      const data = {};
      if (this.draft.name !== item.name) data.name = this.draft.name;
      if (Number.isFinite(this.draft.sort) && this.draft.sort !== item.sort) data.sort = this.draft.sort;
      if (!Object.keys(data).length || (await this.run(() => this.update(item.id, data)))) {
        this.editingId = null;
      }
    },
    toggle(item) {
      this.run(() => this.update(item.id, { isActive: !item.isActive }));
    },
    async submitNew() {
      if (await this.run(() => this.create({ name: this.newName }))) {
        this.newName = "";
      }
    },
  },
};
</script>
