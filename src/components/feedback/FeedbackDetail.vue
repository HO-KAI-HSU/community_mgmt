<template>
  <div class="feedback-detail">
    <div v-if="loadError" class="alert alert-danger py-2" role="alert">{{ loadError }}</div>
    <div v-if="!item && !loadError" class="text-muted py-4 text-center">讀取中…</div>
    <template v-if="item">
      <div class="d-flex flex-wrap align-items-center mb-2">
        <h5 class="mb-0 mr-2">#{{ item.no }}</h5>
        <span class="badge badge-info mr-2">{{ item.categoryName || categoryLabels[item.category] }}</span>
        <span class="mr-2">{{ item.household ? item.household.label : '—' }}</span>
        <span class="mr-2">{{ item.submitter ? item.submitter.displayName : '' }}</span>
        <span class="text-muted small">{{ fmt(item.createdAt) }}</span>
        <button type="button" class="btn btn-sm btn-link ml-auto d-lg-none" @click="$emit('back')">返回列表</button>
      </div>

      <div class="d-flex flex-wrap align-items-center mb-3">
        <label for="fb-status" class="mb-0 mr-2">狀態</label>
        <select v-if="canEdit" id="fb-status" :value="item.status" class="form-control form-control-sm mr-3" style="width: auto" :disabled="saving" @change="changeStatus($event)">
          <option v-if="item.status === 'open'" value="open" disabled>{{ statusLabels.open }}</option>
          <option v-for="s in settable" :key="s" :value="s">{{ statusLabels[s] }}</option>
        </select>
        <span v-else :class="['badge', 'mr-3', statusBadges[item.status]]">{{ item.statusName || statusLabels[item.status] }}</span>
        <div class="custom-control custom-checkbox" :title="canImprove ? '' : '已解決或已結案的意見才能列入改進'">
          <input id="fb-improve" type="checkbox" class="custom-control-input" :checked="item.isImprovement" :disabled="!canEdit || !canImprove || saving" @change="changeImprovement($event)" />
          <label class="custom-control-label" for="fb-improve">列入年度改進</label>
        </div>
      </div>

      <ul class="list-unstyled feedback-messages border rounded p-2" data-test="feedback-messages">
        <li v-for="m in messages" :key="m.id" :class="['message mb-2 p-2 rounded', m.authorType === 'staff' ? 'staff' : 'resident']">
          <div class="small text-muted mb-1">
            <strong>{{ m.authorType === 'staff' ? '管理室' : (m.author && m.author.displayName) || '住戶' }}</strong>
            <span v-if="m.authorType === 'staff' && m.staffName">（{{ m.staffName }}）</span>
            <span class="ml-1">{{ fmt(m.createdAt) }}</span>
          </div>
          <div v-if="m.content" class="message-content">{{ m.content }}</div>
          <div v-if="m.photos && m.photos.length" class="mt-1">
            <a v-for="p in m.photos" :key="p.url" :href="resolve(p.url)" target="_blank" rel="noopener" class="mr-1">
              <img :src="resolve(p.url)" :alt="p.fileName" class="message-photo" />
            </a>
          </div>
        </li>
      </ul>

      <form v-if="canEdit" novalidate class="mt-2" @submit.prevent="reply(false)">
        <p v-if="!replyOpen" class="small text-muted mb-0">已結案的意見不能回覆；要回覆請先把狀態改回「處理中」。</p>
        <template v-else>
          <label for="fb-reply" class="sr-only">回覆內容</label>
          <textarea id="fb-reply" v-model="content" rows="3" maxlength="1000" class="form-control" placeholder="回覆住戶（住戶會收到通知）"></textarea>
          <div class="d-flex flex-wrap align-items-center mt-2">
            <label for="fb-photos" class="small mb-0 mr-2">照片（最多 {{ maxPhotos }} 張）</label>
            <input id="fb-photos" ref="photos" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,.heic" class="form-control-file w-auto" @change="choosePhotos" />
            <span class="ml-auto">
              <button type="submit" class="btn btn-sm btn-primary mr-1" :disabled="saving">送出</button>
              <button v-if="item.status !== 'resolved'" type="button" class="btn btn-sm btn-success" :disabled="saving" @click="reply(true)">回覆並標為已解決</button>
            </span>
          </div>
        </template>
      </form>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ errorMessage }}</div>
    </template>
  </div>
</template>

<script>
import api from "../../plugins/api";
import { formatTaipeiDateTime } from "../../utils/datetime";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_BADGES, SETTABLE_STATUSES, MAX_PHOTOS, canSetImprovement, canReply, visibleMessages, replyError } from "../../utils/feedback";

export default {
  name: "FeedbackDetail",
  props: {
    uid: { type: String, required: true },
  },
  emits: ["changed", "back"],
  data() {
    return {
      categoryLabels: CATEGORY_LABELS,
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      settable: SETTABLE_STATUSES,
      maxPhotos: MAX_PHOTOS,
      item: null,
      loadError: "",
      content: "",
      photos: [],
      errorMessage: "",
      saving: false,
    };
  },
  computed: {
    canEdit() {
      return this.$can("feedback:edit");
    },
    canImprove() {
      return canSetImprovement(this.item && this.item.status);
    },
    replyOpen() {
      return canReply(this.item && this.item.status);
    },
    messages() {
      return visibleMessages(this.item && this.item.messages);
    },
  },
  watch: {
    uid: {
      immediate: true,
      handler() {
        this.item = null;
        this.content = "";
        this.photos = [];
        this.errorMessage = "";
        this.load();
      },
    },
  },
  methods: {
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    resolve(url) {
      return api.resolveUrl(url);
    },
    async load() {
      try {
        const res = await api.getFeedback(this.uid);
        this.item = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取意見失敗：" + api.getErrorMessage(error);
      }
    },
    choosePhotos(event) {
      this.photos = Array.from(event.target.files || []);
      this.errorMessage = this.photos.length > MAX_PHOTOS ? `照片最多 ${MAX_PHOTOS} 張` : "";
    },
    async save(action) {
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = await action();
        if (res && res.data && res.data.feedbackUid) this.item = { ...this.item, ...res.data };
        else await this.load();
        this.$emit("changed");
        return true;
      } catch (error) {
        this.errorMessage = api.getErrorMessage(error);
        await this.load();
        return false;
      } finally {
        this.saving = false;
      }
    },
    changeStatus(event) {
      const status = event.target.value;
      const reopening = this.item.status === "closed" && status === "in_progress";
      if (status === "resolved" && !confirm("標為已解決？住戶會收到「您的意見已處理完成」通知。")) {
        event.target.value = this.item.status;
        return;
      }
      if (reopening && this.item.isImprovement && !confirm("改回處理中會取消「列入年度改進」，確定嗎？")) {
        event.target.value = this.item.status;
        return;
      }
      this.save(() => api.updateFeedback(this.uid, { status }));
    },
    changeImprovement(event) {
      this.save(() => api.updateFeedback(this.uid, { isImprovement: event.target.checked }));
    },
    async reply(resolve) {
      const error = replyError(this.content, this.photos);
      if (error) {
        this.errorMessage = error;
        return;
      }
      const done = await this.save(() => api.replyFeedback(this.uid, this.content.trim(), this.photos, resolve));
      if (done) {
        this.content = "";
        this.photos = [];
        if (this.$refs.photos) this.$refs.photos.value = "";
      }
    },
  },
};
</script>

<style scoped>
.feedback-messages { max-height: 55vh; overflow-y: auto; background: #fafafa; }
.message { max-width: 85%; white-space: pre-wrap; }
.message.resident { background: #fff; border: 1px solid #dee2e6; }
.message.staff { background: #e8f4fd; margin-left: auto; }
.message-photo { max-height: 90px; max-width: 140px; border-radius: 4px; }
</style>
