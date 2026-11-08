<template>
  <div class="community-admin">
    <admin-page-header title="周邊店家" description="社區周邊店家與緊急聯絡電話；勾選「住戶可見」的會顯示在住戶 APP。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <form class="form-row align-items-end" @submit.prevent="load">
              <div class="col-md-3 mb-2">
                <label for="dr-category" class="small text-muted mb-1">類別</label>
                <select id="dr-category" v-model="filters.category" class="form-control form-control-sm" @change="load">
                  <option value="">全部</option>
                  <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="col-md-4 mb-2">
                <label for="dr-keyword" class="small text-muted mb-1">關鍵字</label>
                <input id="dr-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" />
              </div>
              <div class="col-md-5 mb-2 text-md-right">
                <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
                <button v-if="canEdit" type="button" class="btn btn-sm btn-success" @click="openForm(null)">+ 新增</button>
              </div>
            </form>
            <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
            <div class="table-responsive">
              <table class="table table-sm table-hover mb-0">
                <thead><tr><th scope="col">類別</th><th scope="col">名稱</th><th scope="col">電話</th><th scope="col">營業時間</th><th scope="col">地址</th><th scope="col">住戶可見</th><th v-if="canEdit" scope="col"></th></tr></thead>
                <tbody>
                  <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">沒有資料</td></tr>
                  <tr v-for="d in items" :key="d.id">
                    <td><span class="badge badge-light">{{ d.category }}</span></td>
                    <td>{{ d.name }}<span v-if="d.note" class="d-block small text-muted">{{ d.note }}</span></td>
                    <td class="text-nowrap">{{ d.phone }}</td>
                    <td>{{ d.hours || '—' }}</td>
                    <td>{{ d.address || '—' }}</td>
                    <td>{{ d.visibleToResidents ? '是' : '僅內部' }}</td>
                    <td v-if="canEdit" class="text-right text-nowrap">
                      <button type="button" class="btn btn-xs btn-default mr-1" @click="openForm(d)">編輯</button>
                      <button type="button" class="btn btn-xs btn-outline-danger" @click="remove(d)">刪除</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="form.open" :title="form.id ? '編輯' : '新增周邊店家'" @close="form.open = false">
      <form id="directory-form" novalidate @submit.prevent="save">
        <div class="form-row">
          <div class="form-group col-sm-4">
            <label for="df-category">類別 <span class="text-danger">*</span></label>
            <input id="df-category" v-model.trim="form.category" type="text" maxlength="20" list="df-category-options" class="form-control" />
            <datalist id="df-category-options"><option v-for="c in suggestions" :key="c" :value="c"></option></datalist>
          </div>
          <div class="form-group col-sm-8">
            <label for="df-name">名稱 <span class="text-danger">*</span></label>
            <input id="df-name" v-model.trim="form.name" type="text" maxlength="50" class="form-control" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="df-phone">電話 <span class="text-danger">*</span></label>
            <input id="df-phone" v-model.trim="form.phone" type="tel" maxlength="30" class="form-control" />
          </div>
          <div class="form-group col-sm-6">
            <label for="df-hours">營業時間</label>
            <input id="df-hours" v-model.trim="form.hours" type="text" maxlength="50" class="form-control" placeholder="例如 08:00–20:00" />
          </div>
        </div>
        <div class="form-group">
          <label for="df-address">地址</label>
          <input id="df-address" v-model.trim="form.address" type="text" maxlength="200" class="form-control" />
        </div>
        <div class="form-row">
          <div class="form-group col-sm-8">
            <label for="df-note">備註</label>
            <input id="df-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" />
          </div>
          <div class="form-group col-sm-4">
            <label for="df-sort">排序</label>
            <input id="df-sort" v-model.number="form.sort" type="number" class="form-control" />
          </div>
        </div>
        <div class="custom-control custom-checkbox">
          <input id="df-visible" v-model="form.visibleToResidents" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label" for="df-visible">住戶可見（顯示在住戶 APP）</label>
        </div>
        <div v-if="form.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ form.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="form.open = false">取消</button>
        <button type="submit" form="directory-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import api from "../plugins/api";

const SUGGESTIONS = ["水電", "電梯", "鎖匠", "醫療", "警消", "瓦斯", "餐飲", "其他"];

function emptyForm() {
  return { open: true, id: null, category: "", name: "", phone: "", hours: "", address: "", note: "", sort: "", visibleToResidents: true, error: "" };
}

export default {
  name: "Directory",
  components: { AdminPageHeader, AppModal },
  data() {
    return { suggestions: SUGGESTIONS, filters: { category: "", keyword: "" }, items: [], error: "", form: { ...emptyForm(), open: false } };
  },
  computed: {
    canEdit() {
      return this.$can("directory:edit");
    },
    categories() {
      return [...new Set([...SUGGESTIONS, ...this.items.map((d) => d.category)])];
    },
  },
  created() {
    this.load();
  },
  methods: {
    async load() {
      try {
        const params = {};
        if (this.filters.category) params.category = this.filters.category;
        if (this.filters.keyword) params.keyword = this.filters.keyword;
        const res = await api.getDirectory(params);
        this.items = Array.isArray(res.data) ? res.data : [];
        this.error = "";
      } catch (error) {
        this.error = "讀取周邊店家失敗：" + api.getErrorMessage(error);
      }
    },
    openForm(d) {
      this.form = d
        ? { open: true, id: d.id, category: d.category, name: d.name, phone: d.phone, hours: d.hours || "", address: d.address || "", note: d.note || "", sort: d.sort ?? "", visibleToResidents: !!d.visibleToResidents, error: "" }
        : emptyForm();
    },
    async save() {
      const f = this.form;
      if (!f.category || !f.name || !f.phone) {
        f.error = "請填寫類別、名稱與電話";
        return;
      }
      const data = {
        category: f.category, name: f.name, phone: f.phone, hours: f.hours || null, address: f.address || null,
        note: f.note || null, sort: f.sort === "" ? null : f.sort, visibleToResidents: f.visibleToResidents,
      };
      try {
        if (f.id) await api.updateDirectoryEntry(f.id, data);
        else await api.createDirectoryEntry(data);
        f.open = false;
        this.load();
      } catch (error) {
        f.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    remove(d) {
      confirm(`確定要刪除「${d.name}」嗎？`, async () => {
        try {
          await api.deleteDirectoryEntry(d.id);
          this.load();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>
