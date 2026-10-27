<template>
  <div class="community-admin">
    <admin-page-header :title="isNew ? '新增公告' : (readonly ? '查看公告' : '編輯公告')" active-label="社區公告" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>

        <div v-else-if="loaded" class="card card-primary card-outline announcement-editor">
          <div class="card-header d-flex align-items-center">
            <router-link to="/announcements" class="btn btn-sm btn-default mr-3"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span v-if="detail" :class="['badge', statusBadges[detail.status] || 'badge-light', 'mr-2']">{{ statusLabels[detail.status] || detail.status }}</span>
            <span v-if="detail && detail.pushSentAt" class="small text-muted mr-2"><i class="fas fa-bell"></i> 已推播 {{ formatDateTime(detail.pushSentAt) }}</span>
            <span v-if="detail && detail.isPublished" class="small text-muted">閱讀 {{ detail.visitCount }}</span>
          </div>

          <form class="card-body" novalidate @submit.prevent="saveDraft">
            <div class="form-group">
              <label for="ae-title">標題 <span class="text-danger">*</span></label>
              <div class="input-group">
                <input id="ae-title" v-model.trim="form.title" type="text" maxlength="100" class="form-control"
                  :class="{ 'is-invalid': errors.title }" :disabled="readonly" />
                <div class="input-group-append"><span class="input-group-text small">{{ form.title.length }}/100</span></div>
              </div>
              <div v-if="errors.title" class="invalid-feedback d-block">{{ errors.title }}</div>
            </div>

            <div class="form-row">
              <div class="form-group col-md-3">
                <label for="ae-type">類型 <span class="text-danger">*</span></label>
                <select id="ae-type" v-model="form.type" class="form-control" :class="{ 'is-invalid': errors.type }" :disabled="readonly">
                  <option v-for="(label, value) in typeLabels" :key="value" :value="value">{{ label }}</option>
                </select>
                <div v-if="errors.type" class="invalid-feedback">{{ errors.type }}</div>
              </div>
              <div class="form-group col-md-5">
                <span class="d-block mb-2 font-weight-bold">上架期間 <span class="text-danger">*</span></span>
                <div class="d-flex align-items-center">
                  <input v-model="form.startDate" type="date" class="form-control" aria-label="上架日"
                    :class="{ 'is-invalid': errors.startDate }" :disabled="readonly" />
                  <span class="mx-2">~</span>
                  <input v-model="form.endDate" type="date" class="form-control" aria-label="下架日（留空表示不下架）"
                    :min="form.startDate" :class="{ 'is-invalid': errors.endDate }" :disabled="readonly" />
                </div>
                <div v-if="errors.startDate || errors.endDate" class="invalid-feedback d-block">{{ errors.startDate || errors.endDate }}</div>
                <small v-else class="form-text text-muted">下架日留空表示不下架。住戶在上架日之後才看得到。</small>
              </div>
              <div class="form-group col-md-4">
                <span class="d-block mb-2 font-weight-bold">對象</span>
                <div class="d-flex align-items-center flex-wrap">
                  <div class="custom-control custom-radio custom-control-inline">
                    <input id="ae-aud-all" v-model="form.audience" type="radio" value="all" class="custom-control-input" :disabled="readonly" />
                    <label class="custom-control-label" for="ae-aud-all">全社區</label>
                  </div>
                  <div class="custom-control custom-radio custom-control-inline">
                    <input id="ae-aud-building" v-model="form.audience" type="radio" value="building" class="custom-control-input" :disabled="readonly" />
                    <label class="custom-control-label" for="ae-aud-building">指定棟別</label>
                  </div>
                  <select v-if="form.audience === 'building'" v-model="form.audienceValue" class="form-control form-control-sm w-auto"
                    aria-label="棟別" :class="{ 'is-invalid': errors.audienceValue }" :disabled="readonly">
                    <option value="">請選擇</option>
                    <option v-for="b in buildings" :key="b.building" :value="b.building">{{ b.building }} 棟（{{ b.householdCount }} 戶）</option>
                  </select>
                </div>
                <div v-if="errors.audienceValue" class="invalid-feedback d-block">{{ errors.audienceValue }}</div>
              </div>
            </div>

            <div class="custom-control custom-checkbox mb-3">
              <input id="ae-pinned" v-model="form.isPinned" type="checkbox" class="custom-control-input" :disabled="readonly" />
              <label class="custom-control-label" for="ae-pinned">置頂</label>
            </div>

            <div class="form-group">
              <span class="d-block mb-2 font-weight-bold">內文</span>
              <rich-text-editor v-model="form.contentHtml" :disabled="readonly" :invalid="!!errors.contentHtml" :upload-image="uploadContentImage" />
              <div v-if="errors.contentHtml" class="invalid-feedback d-block">{{ errors.contentHtml }}</div>
              <small v-else class="form-text text-muted">內文圖片最多 20 張；外部網站的圖片儲存後會被移除。</small>
            </div>

            <div class="form-group">
              <span class="d-block mb-2 font-weight-bold">圖片</span>
              <announcement-file-list v-model="form.images" kind="image" :disabled="readonly" />
              <div v-if="errors.images" class="text-danger small">{{ errors.images }}</div>
            </div>

            <div class="form-group">
              <span class="d-block mb-2 font-weight-bold">附件</span>
              <announcement-file-list v-model="form.attachments" kind="attachment" :disabled="readonly" />
              <div v-if="errors.attachments" class="text-danger small">{{ errors.attachments }}</div>
            </div>

            <div v-if="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
            <div v-if="notice" class="alert alert-success py-2" role="status">{{ notice }}</div>

            <div v-if="!readonly" class="d-flex flex-wrap justify-content-end align-items-center action-bar">
              <button v-if="detail" type="button" class="btn btn-outline-danger mr-auto" :disabled="busy" @click="remove">刪除</button>
              <router-link to="/announcements" class="btn btn-default mr-2">取消</router-link>
              <button v-if="!(detail && detail.isPublished)" type="submit" class="btn btn-secondary mr-2" :disabled="busy">存草稿</button>
              <button v-if="detail && detail.isPublished" type="button" class="btn btn-warning mr-2" :disabled="busy" @click="unpublish">下架</button>
              <button type="button" class="btn btn-primary" :disabled="busy" @click="startPublish">
                {{ detail && detail.isPublished ? '儲存' : '發佈' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>

    <app-modal :show="publishDialog.open" title="發佈公告" @close="publishDialog.open = false">
      <template v-if="publishDialog.canPush">
        <p class="mb-0">是否推播通知住戶？</p>
        <p class="small text-muted mb-0">推播對象：{{ audienceLabel }}。推播標題為「【{{ typeLabels[form.type] }}】{{ form.title }}」，同一則公告只會推播一次。</p>
      </template>
      <p v-else class="mb-0">{{ publishDialog.reason }}</p>
      <template #footer>
        <button type="button" class="btn btn-default" @click="publishDialog.open = false">取消</button>
        <button type="button" :class="['btn', publishDialog.canPush ? 'btn-outline-primary' : 'btn-primary']" :disabled="busy" @click="publish(false)">只上架</button>
        <button v-if="publishDialog.canPush" type="button" class="btn btn-primary" :disabled="busy" @click="publish(true)">上架並推播</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import RichTextEditor from "../components/RichTextEditor.vue";
import AnnouncementFileList from "../components/AnnouncementFileList.vue";
import api from "../plugins/api";
import { TYPE_LABELS, STATUS_LABELS, STATUS_BADGES, toEditorHtml, toApiHtml } from "../utils/announcement";
import { formatTaipeiDateTime, todayTaipeiDate } from "../utils/datetime";

function hostBase() {
  /* eslint-disable-next-line no-undef */
  return typeof config !== "undefined" && config && config.host ? String(config.host) : "";
}

function emptyForm() {
  return {
    type: "general",
    title: "",
    startDate: todayTaipeiDate(),
    endDate: "",
    isPinned: false,
    audience: "all",
    audienceValue: "",
    contentHtml: "",
    images: [],
    attachments: [],
  };
}

function fileRefs(list) {
  return (list || []).map((f) => ({ fileKey: f.fileKey, fileName: f.fileName, url: f.url }));
}

export default {
  name: "AnnouncementEdit",
  components: { AdminPageHeader, AppModal, RichTextEditor, AnnouncementFileList },
  beforeRouteLeave() {
    if (this.dirty && !this.leaving) {
      return window.confirm("公告有尚未儲存的變更，確定要離開嗎？");
    }
    return true;
  },
  data() {
    return {
      typeLabels: TYPE_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      detail: null,
      form: emptyForm(),
      snapshot: JSON.stringify(emptyForm()),
      buildings: [],
      loaded: false,
      loadError: "",
      errors: {},
      errorMessage: "",
      notice: "",
      busy: false,
      leaving: false,
      publishDialog: { open: false, canPush: false, reason: "" },
    };
  },
  computed: {
    uid() {
      return this.$route.params.uid;
    },
    isNew() {
      return !this.uid || this.uid === "new";
    },
    readonly() {
      return !this.$can("announcement:edit");
    },
    dirty() {
      return this.loaded && JSON.stringify(this.form) !== this.snapshot;
    },
    audienceLabel() {
      return this.form.audience === "building" ? `${this.form.audienceValue} 棟住戶` : "全社區住戶";
    },
  },
  watch: {
    uid() {
      // After creating, the route changes from /new to /:uid; the data is already applied.
      if (!this.detail || this.detail.announcementUid !== this.uid) {
        this.load();
      }
    },
  },
  created() {
    this.load();
    this.loadBuildings();
  },
  methods: {
    formatDateTime(value) {
      return formatTaipeiDateTime(value, "");
    },
    async loadBuildings() {
      try {
        const res = await api.getBuildings();
        this.buildings = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        // The building list just stays empty.
      }
    },
    async load() {
      this.errors = {};
      this.errorMessage = "";
      if (this.isNew) {
        this.detail = null;
        this.form = emptyForm();
        this.snapshot = JSON.stringify(this.form);
        this.loaded = true;
        return;
      }
      try {
        const res = await api.getAnnouncement(this.uid);
        this.applyDetail(res.data);
        this.loaded = true;
      } catch (error) {
        this.loadError = "讀取公告失敗：" + api.getErrorMessage(error);
      }
    },
    applyDetail(detail) {
      this.detail = detail;
      this.form = {
        type: detail.type || "general",
        title: detail.title || "",
        startDate: detail.startDate || "",
        endDate: detail.endDate || "",
        isPinned: !!detail.isPinned,
        audience: detail.audience || "all",
        audienceValue: detail.audienceValue || "",
        contentHtml: toEditorHtml(detail.contentHtml || "", hostBase()),
        images: fileRefs(detail.images),
        attachments: fileRefs(detail.attachments),
      };
      this.snapshot = JSON.stringify(this.form);
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.title) {
        errors.title = "請輸入標題";
      }
      if (!f.startDate) {
        errors.startDate = "請選擇上架日";
      } else if (f.endDate && f.endDate < f.startDate) {
        errors.endDate = "下架日不可早於上架日";
      }
      if (f.audience === "building" && !f.audienceValue) {
        errors.audienceValue = "請選擇棟別";
      }
      if ((f.contentHtml || "").length > 50000) {
        errors.contentHtml = "內文最多 50,000 字元";
      }
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    payload() {
      const f = this.form;
      const data = {
        type: f.type,
        title: f.title,
        contentHtml: toApiHtml(f.contentHtml, hostBase()),
        startDate: f.startDate,
        isPinned: f.isPinned,
        audience: f.audience,
        audienceValue: f.audience === "building" ? f.audienceValue : null,
        images: f.images.map(({ fileKey, fileName }) => ({ fileKey, fileName })),
        attachments: f.attachments.map(({ fileKey, fileName }) => ({ fileKey, fileName })),
      };
      if (f.endDate) {
        data.endDate = f.endDate;
      } else if (this.detail && this.detail.endDate) {
        data.clearEndDate = true;
      }
      return data;
    },
    // Saves the form; returns the saved detail or null when it failed.
    async save() {
      this.notice = "";
      this.errorMessage = "";
      if (!this.validate()) {
        return null;
      }
      try {
        const res = this.detail
          ? await api.updateAnnouncement(this.detail.announcementUid, this.payload())
          : await api.createAnnouncement(this.payload());
        const created = !this.detail;
        this.applyDetail(res.data);
        if (created) {
          this.$router.replace(`/announcements/${res.data.announcementUid}`);
        }
        return res.data;
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "儲存失敗：" + api.getErrorMessage(error);
        return null;
      }
    },
    async saveDraft() {
      this.busy = true;
      try {
        if (await this.save()) {
          this.notice = "已儲存";
        }
      } finally {
        this.busy = false;
      }
    },
    uploadContentImage(file) {
      return api.uploadAnnouncementFiles("image", [file]).then((res) => {
        const uploaded = Array.isArray(res.data) ? res.data[0] : null;
        if (!uploaded) {
          throw new Error("圖片上傳失敗");
        }
        return api.resolveUrl(uploaded.url);
      }).catch((error) => {
        throw new Error(error.message && !error.response ? error.message : "圖片上傳失敗：" + api.getErrorMessage(error));
      });
    },
    async startPublish() {
      // Already published: just save the changes.
      if (this.detail && this.detail.isPublished) {
        await this.saveDraft();
        return;
      }
      this.busy = true;
      const saved = await this.save();
      this.busy = false;
      if (!saved) {
        return;
      }
      const today = todayTaipeiDate();
      if (saved.endDate && saved.endDate < today) {
        this.errorMessage = "下架日已過，請先修改上架期間再發佈";
        return;
      }
      let reason = "";
      if (saved.pushSentAt) {
        reason = "這則公告已推播過，這次上架不會再推播。";
      } else if (saved.startDate > today) {
        reason = `上架日（${saved.startDate}）還沒到，住戶還看不到，所以這次先上架、不推播。需要推播請在上架日再發佈。`;
      }
      this.publishDialog = { open: true, canPush: !reason, reason };
    },
    async publish(push) {
      this.busy = true;
      try {
        const res = await api.publishAnnouncement(this.detail.announcementUid, push);
        this.applyDetail(res.data);
        this.publishDialog.open = false;
        this.notice = push ? "已上架並推播" : "已上架";
      } catch (error) {
        this.publishDialog.open = false;
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "發佈失敗：" + api.getErrorMessage(error);
      } finally {
        this.busy = false;
      }
    },
    unpublish() {
      confirm("確定要下架這則公告嗎？住戶將看不到。", async () => {
        this.busy = true;
        try {
          if (this.dirty && !(await this.save())) {
            return;
          }
          const res = await api.unpublishAnnouncement(this.detail.announcementUid);
          this.applyDetail(res.data);
          this.notice = "已下架";
        } catch (error) {
          this.errorMessage = "下架失敗：" + api.getErrorMessage(error);
        } finally {
          this.busy = false;
        }
      });
    },
    remove() {
      confirm("確定要刪除這則公告嗎？住戶將立即看不到。", async () => {
        this.busy = true;
        try {
          await api.deleteAnnouncement(this.detail.announcementUid);
          this.leaving = true;
          this.$router.replace("/announcements");
        } catch (error) {
          this.errorMessage = "刪除失敗：" + api.getErrorMessage(error);
        } finally {
          this.busy = false;
        }
      });
    },
  },
};
</script>

<style scoped>
.announcement-editor {
  max-width: 1100px;
}
.action-bar .btn {
  margin-bottom: 4px;
}
</style>
