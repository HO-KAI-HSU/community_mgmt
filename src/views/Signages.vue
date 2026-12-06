<template>
  <div class="community-admin">
    <admin-page-header title="電子看板" description="大廳螢幕顯示的公告與近期行事。看板網址只在新增或重新產生時顯示一次。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-body">
            <div class="d-flex align-items-center mb-2">
              <p class="small text-muted mb-0">看板用網址授權，不需要登入；網址外流時請「重產網址」，舊網址會立即失效。</p>
              <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="edit(null)">+ 新增看板</button>
            </div>
            <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>

            <div class="table-responsive">
              <table class="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th scope="col">名稱</th>
                    <th scope="col">顯示公告</th>
                    <th scope="col">顯示行事曆</th>
                    <th scope="col" class="text-right">輪播秒數</th>
                    <th scope="col">最後連線</th>
                    <th scope="col">狀態</th>
                    <th scope="col" class="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!items.length"><td colspan="7" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '尚無看板' }}</td></tr>
                  <tr v-for="s in items" :key="s.id" :data-signage="s.id">
                    <td>{{ s.name }}</td>
                    <td>{{ s.showAnnouncements ? '是' : '否' }}</td>
                    <td>{{ s.showCalendar ? '是' : '否' }}</td>
                    <td class="text-right">{{ s.slideSeconds }}</td>
                    <td class="text-nowrap">
                      {{ fmt(s.lastSeenAt) || '尚未連線' }}
                      <span v-if="s.isActive && s.lastSeenAt && offline(s)" class="badge badge-warning ml-1">離線超過 1 小時</span>
                    </td>
                    <td><span :class="['badge', s.isActive ? 'badge-success' : 'badge-secondary']">{{ s.isActive ? '啟用' : '停用' }}</span></td>
                    <td class="text-right text-nowrap">
                      <button type="button" class="btn btn-xs btn-default mr-1" @click="preview(s)">預覽</button>
                      <template v-if="canEdit">
                        <button type="button" class="btn btn-xs btn-default mr-1" @click="edit(s)">編輯</button>
                        <button type="button" class="btn btn-xs btn-outline-danger mr-1" @click="rotate(s)">重產網址</button>
                        <button type="button" class="btn btn-xs btn-outline-secondary" @click="toggle(s)">{{ s.isActive ? '停用' : '啟用' }}</button>
                      </template>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="formOpen" :title="editing ? `編輯看板・${editing.name}` : '新增看板'" @close="formOpen = false">
      <form id="signage-form" novalidate @submit.prevent="save">
        <div class="form-group">
          <label for="sg-name">名稱 <span class="text-danger">*</span></label>
          <input id="sg-name" v-model.trim="form.name" type="text" maxlength="50" class="form-control" placeholder="例如 A 棟大廳" :class="{ 'is-invalid': errors.name }" />
          <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
        </div>
        <div class="custom-control custom-checkbox">
          <input id="sg-ann" v-model="form.showAnnouncements" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label" for="sg-ann">顯示公告（全社區、上架中，最多 10 則）</label>
        </div>
        <div class="custom-control custom-checkbox mb-2">
          <input id="sg-cal" v-model="form.showCalendar" type="checkbox" class="custom-control-input" />
          <label class="custom-control-label" for="sg-cal">顯示近期行事（14 天內）</label>
        </div>
        <div v-if="errors.show" class="invalid-feedback d-block mb-2">{{ errors.show }}</div>
        <div class="form-group mb-0">
          <label for="sg-seconds">每則公告顯示秒數</label>
          <input id="sg-seconds" v-model.number="form.slideSeconds" type="number" min="5" max="120" class="form-control" style="max-width: 140px" :class="{ 'is-invalid': errors.slideSeconds }" />
          <div v-if="errors.slideSeconds" class="invalid-feedback">{{ errors.slideSeconds }}</div>
        </div>
        <div v-if="saveError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ saveError }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="formOpen = false">取消</button>
        <button type="submit" form="signage-form" class="btn btn-primary" :disabled="saving">儲存</button>
      </template>
    </app-modal>

    <app-modal :show="!!issued" title="看板網址" @close="issued = null">
      <template v-if="issued">
        <div class="alert alert-warning py-2" role="alert">請立即複製並設定到看板，關閉後無法再查看。網址外流時請重產網址。</div>
        <p class="mb-1">{{ issued.name }}</p>
        <div class="input-group">
          <input id="sg-url" :value="issued.url" type="text" readonly class="form-control" aria-label="看板網址" @focus="$event.target.select()" />
          <div class="input-group-append"><button type="button" class="btn btn-primary" @click="copy">{{ copied ? '已複製' : '複製' }}</button></div>
        </div>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="issued = null">我已複製，關閉</button>
      </template>
    </app-modal>

    <app-modal :show="!!previewing" :title="previewing ? `預覽・${previewing.name}` : ''" size="xl" @close="previewing = null">
      <div v-if="previewError" class="alert alert-danger py-2" role="alert">{{ previewError }}</div>
      <signage-display v-if="previewContent" :content="previewContent" compact />
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import SignageDisplay from "../components/signage/SignageDisplay.vue";
import api from "../plugins/api";
import { formatTaipeiDateTime } from "../utils/datetime";
import { signageOffline } from "../utils/kpi";

export default {
  name: "Signages",
  components: { AdminPageHeader, AppModal, SignageDisplay },
  data() {
    return {
      items: [],
      loading: false,
      error: "",
      formOpen: false,
      editing: null,
      form: {},
      errors: {},
      saveError: "",
      saving: false,
      issued: null,
      copied: false,
      previewing: null,
      previewContent: null,
      previewError: "",
    };
  },
  computed: {
    canEdit() {
      return this.$can("account:edit");
    },
  },
  created() {
    this.load();
  },
  methods: {
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    offline(s) {
      return signageOffline(s.lastSeenAt);
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getSignages();
        this.items = Array.isArray(res.data) ? res.data : [];
        this.error = "";
      } catch (error) {
        this.error = "讀取看板失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    edit(s) {
      this.editing = s;
      this.form = s
        ? { name: s.name, showAnnouncements: s.showAnnouncements, showCalendar: s.showCalendar, slideSeconds: s.slideSeconds }
        : { name: "", showAnnouncements: true, showCalendar: true, slideSeconds: 15 };
      this.errors = {};
      this.saveError = "";
      this.formOpen = true;
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.name || f.name.length > 50) errors.name = "請輸入 1～50 字的名稱";
      if (!f.showAnnouncements && !f.showCalendar) errors.show = "公告與行事曆至少顯示一項";
      if (!Number.isInteger(f.slideSeconds) || f.slideSeconds < 5 || f.slideSeconds > 120) errors.slideSeconds = "請輸入 5～120 秒";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async save() {
      if (!this.validate()) return;
      this.saving = true;
      this.saveError = "";
      try {
        if (this.editing) {
          const data = {};
          ["name", "showAnnouncements", "showCalendar", "slideSeconds"].forEach((key) => {
            if (this.form[key] !== this.editing[key]) data[key] = this.form[key];
          });
          if (Object.keys(data).length) await api.updateSignage(this.editing.id, data);
        } else {
          const res = await api.createSignage({ ...this.form });
          this.showUrl(res.data);
        }
        this.formOpen = false;
        this.load();
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.saveError = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
    showUrl(data) {
      this.copied = false;
      this.issued = data && data.url ? data : null;
    },
    async rotate(s) {
      if (!confirm(`重新產生「${s.name}」的網址？\n舊網址會立即失效，看板要換上新網址才能繼續顯示。`)) return;
      try {
        const res = await api.rotateSignageCode(s.id);
        this.showUrl(res.data);
        this.load();
      } catch (error) {
        this.error = "重產網址失敗：" + api.getErrorMessage(error);
      }
    },
    async toggle(s) {
      if (s.isActive && !confirm(`停用「${s.name}」？看板會顯示「看板不存在或已停用」。`)) return;
      try {
        await api.updateSignage(s.id, { isActive: !s.isActive });
        this.load();
      } catch (error) {
        this.error = "更新失敗：" + api.getErrorMessage(error);
      }
    },
    async preview(s) {
      this.previewing = s;
      this.previewContent = null;
      this.previewError = "";
      try {
        const res = await api.getSignagePreview(s.id);
        this.previewContent = res.data;
      } catch (error) {
        this.previewError = "讀取預覽失敗：" + api.getErrorMessage(error);
      }
    },
    async copy() {
      try {
        await navigator.clipboard.writeText(this.issued.url);
        this.copied = true;
      } catch (error) {
        const input = document.getElementById("sg-url");
        if (input) input.select();
      }
    },
  },
};
</script>
