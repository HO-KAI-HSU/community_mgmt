<template>
  <app-modal :show="show" title="連結會議紀錄" size="lg" @close="$emit('close')">
    <p class="small text-muted">
      規約第十條：會議紀錄應於會後 15 日內公告。請先到「社區公告」以類型「會議」發佈會議紀錄，再於此選擇。
      <router-link to="/announcements/new" target="_blank">新增公告</router-link>
    </p>
    <form class="form-row align-items-end mb-2" @submit.prevent="load">
      <div class="col-sm-8 mb-2">
        <label for="ml-keyword" class="sr-only">公告標題</label>
        <input id="ml-keyword" v-model.trim="keyword" type="search" class="form-control form-control-sm" placeholder="公告標題" />
      </div>
      <div class="col-sm-4 mb-2"><button type="submit" class="btn btn-sm btn-default">查詢</button></div>
    </form>
    <div class="table-responsive">
      <table class="table table-sm table-hover mb-0">
        <thead><tr><th scope="col"></th><th scope="col">標題</th><th scope="col">公告日</th><th scope="col">狀態</th></tr></thead>
        <tbody>
          <tr v-if="!items.length"><td colspan="4" class="text-center text-muted py-3">{{ loading ? '讀取中…' : '沒有「會議」類型的公告' }}</td></tr>
          <tr v-for="a in items" :key="a.announcementUid">
            <td>
              <div class="custom-control custom-radio">
                <input :id="`ml-${a.announcementUid}`" v-model="selected" type="radio" :value="a.announcementUid" class="custom-control-input" />
                <label class="custom-control-label" :for="`ml-${a.announcementUid}`"><span class="sr-only">{{ a.title }}</span></label>
              </div>
            </td>
            <td><label :for="`ml-${a.announcementUid}`" class="mb-0 font-weight-normal">{{ a.title }}</label></td>
            <td class="text-nowrap">{{ a.startDate || '—' }}</td>
            <td>{{ a.statusName || a.status }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="button" class="btn btn-primary" :disabled="!selected || saving" @click="save">連結</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";

export default {
  name: "MinutesLinkModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    meetingUid: { type: String, required: true },
  },
  emits: ["close", "saved"],
  data() {
    return { keyword: "", items: [], selected: "", loading: false, saving: false, errorMessage: "" };
  },
  watch: {
    show(value) {
      if (!value) return;
      this.selected = "";
      this.errorMessage = "";
      this.load();
    },
  },
  methods: {
    async load() {
      this.loading = true;
      const params = { type: "meeting", page: 1, pageSize: 50 };
      if (this.keyword) params.keyword = this.keyword;
      try {
        const res = await api.getAnnouncements(params);
        this.items = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.errorMessage = "讀取公告失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async save() {
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = await api.updateMeeting(this.meetingUid, { minutesAnnouncementUid: this.selected });
        this.$emit("saved", res.data);
      } catch (error) {
        this.errorMessage = "連結失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
