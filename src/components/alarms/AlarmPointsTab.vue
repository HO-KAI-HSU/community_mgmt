<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-3 mb-2">
        <label for="pt-keyword" class="small text-muted mb-1">關鍵字</label>
        <div class="input-group input-group-sm">
          <input id="pt-keyword" v-model.trim="filters.keyword" type="search" class="form-control" placeholder="代碼、名稱、設備、位置" />
          <div class="input-group-append"><button type="submit" class="btn btn-default">搜尋</button></div>
        </div>
      </div>
      <div class="col-md-2 mb-2">
        <label for="pt-category" class="small text-muted mb-1">類別</label>
        <select id="pt-category" v-model="filters.category" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="pt-enabled" class="small text-muted mb-1">告警</label>
        <select id="pt-enabled" v-model="filters.alertsEnabled" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option value="true">開啟</option>
          <option value="false">關閉</option>
        </select>
      </div>
      <div class="col-md-5 mb-2 text-right">
        <button v-if="$can('alarm:edit')" type="button" class="btn btn-sm btn-success" @click="edit(null)">+ 新增點位</button>
      </div>
    </form>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
    <p class="small text-muted mb-2">外部系統送來未知的點位代碼時會自動建立，請再補上位置與類別。</p>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">點位代碼</th>
            <th scope="col">名稱</th>
            <th scope="col">設備</th>
            <th scope="col">位置</th>
            <th scope="col">類別</th>
            <th scope="col">來源</th>
            <th scope="col" class="text-right">未結</th>
            <th scope="col">最後告警</th>
            <th scope="col">告警</th>
            <th v-if="$can('alarm:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td colspan="10" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有點位' }}</td>
          </tr>
          <tr v-for="p in items" :key="p.id" :data-point-id="p.id">
            <td class="text-nowrap"><code>{{ p.pointCode }}</code></td>
            <td>{{ p.pointName || '—' }}</td>
            <td>{{ p.deviceName || '—' }}</td>
            <td>{{ p.location || '—' }}<span v-if="p.area" class="text-muted small">（{{ p.area }}）</span></td>
            <td>{{ p.category || '—' }}</td>
            <td>{{ p.source ? p.source.name : '人工建立' }}</td>
            <td class="text-right">
              <a v-if="p.unresolvedCount" href="#" class="text-danger" @click.prevent="$emit('show-alarms', p)">{{ p.unresolvedCount }}</a>
              <span v-else class="text-muted">0</span>
            </td>
            <td class="text-nowrap">{{ fmt(p.lastAlarmAt) || '—' }}</td>
            <td>
              <div v-if="$can('alarm:edit')" class="custom-control custom-switch">
                <input :id="`pt-on-${p.id}`" type="checkbox" class="custom-control-input" :checked="p.alertsEnabled" :disabled="busyId === p.id" @change="toggle(p, $event)" />
                <label class="custom-control-label" :for="`pt-on-${p.id}`">{{ p.alertsEnabled ? '開' : '關' }}</label>
              </div>
              <span v-else :class="['badge', p.alertsEnabled ? 'badge-success' : 'badge-secondary']">{{ p.alertsEnabled ? '開' : '關' }}</span>
            </td>
            <td v-if="$can('alarm:edit')" class="text-right"><button type="button" class="btn btn-xs btn-default" @click="edit(p)">編輯</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <alarm-point-form-modal :show="formOpen" :point="editing" :categories="categories" @close="formOpen = false" @saved="afterSave" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import AlarmPointFormModal from "./AlarmPointFormModal.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime } from "../../utils/datetime";

export default {
  name: "AlarmPointsTab",
  components: { AdminPagination, AlarmPointFormModal },
  emits: ["show-alarms"],
  data() {
    return {
      filters: { keyword: "", category: "", alertsEnabled: "" },
      categories: [],
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      busyId: null,
      formOpen: false,
      editing: null,
    };
  },
  created() {
    this.load();
    this.loadCategories();
  },
  methods: {
    fmt(value) {
      return formatTaipeiDateTime(value);
    },
    async load() {
      this.loading = true;
      const params = { page: this.page, pageSize: this.pageSize };
      Object.keys(this.filters).forEach((key) => {
        if (this.filters[key] !== "") params[key] = this.filters[key];
      });
      try {
        const res = await api.getAlarmPoints(params);
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取點位失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    async loadCategories() {
      try {
        const res = await api.getAlarmPointCategories();
        this.categories = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.categories = [];
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    edit(point) {
      this.editing = point;
      this.formOpen = true;
    },
    async toggle(point, event) {
      const on = event.target.checked;
      const message = on ? `開啟「${point.pointCode}」的告警？` : `關閉「${point.pointCode}」的告警？之後此點位送來的告警不會建立、也不會通知。`;
      if (!confirm(message)) {
        event.target.checked = point.alertsEnabled;
        return;
      }
      this.busyId = point.id;
      try {
        const res = await api.updateAlarmPoint(point.id, { alertsEnabled: on });
        Object.assign(point, res.data);
      } catch (error) {
        event.target.checked = point.alertsEnabled;
        this.listError = "更新失敗：" + api.getErrorMessage(error);
      } finally {
        this.busyId = null;
      }
    },
    afterSave() {
      this.formOpen = false;
      this.load();
      this.loadCategories();
    },
  },
};
</script>
