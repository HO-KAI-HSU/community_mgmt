<template>
  <app-modal :show="show" title="加入保養項目" size="lg" @close="$emit('close')">
    <form id="item-add-form" novalidate @submit.prevent="submit">
      <fieldset class="form-group">
        <legend class="col-form-label pt-0">加入方式</legend>
        <div class="custom-control custom-radio custom-control-inline">
          <input id="ia-mode-asset" v-model="mode" type="radio" value="asset" class="custom-control-input" />
          <label class="custom-control-label" for="ia-mode-asset">挑選資產（可多筆）</label>
        </div>
        <div class="custom-control custom-radio custom-control-inline">
          <input id="ia-mode-category" v-model="mode" type="radio" value="category" class="custom-control-input" />
          <label class="custom-control-label" for="ia-mode-category">整個類別（例如全區滅火器）</label>
        </div>
      </fieldset>

      <template v-if="mode === 'asset'">
        <div class="form-row align-items-end">
          <div class="form-group col-sm-4">
            <label for="ia-cat-filter">類別</label>
            <select id="ia-cat-filter" v-model="assetFilter.categoryId" class="form-control" @change="searchAssets">
              <option value="">全部</option>
              <option v-for="c in categories" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
            </select>
          </div>
          <div class="form-group col-sm-5">
            <label for="ia-keyword">關鍵字</label>
            <input id="ia-keyword" v-model.trim="assetFilter.keyword" type="search" class="form-control" placeholder="財編／名稱" @keydown.enter.prevent="searchAssets" />
          </div>
          <div class="form-group col-sm-3">
            <button type="button" class="btn btn-outline-primary btn-block" @click="searchAssets">搜尋</button>
          </div>
        </div>
        <div class="asset-pick-list mb-2">
          <div v-if="!assets.length" class="text-muted small p-2">{{ searching ? '搜尋中…' : '沒有符合的資產（已報廢的不能加入）' }}</div>
          <div v-for="a in assets" :key="a.assetUid" class="custom-control custom-checkbox">
            <input :id="`ia-a-${a.assetUid}`" v-model="selectedAssets" type="checkbox" class="custom-control-input" :value="a.assetUid" :disabled="existingAssetUids.includes(a.assetUid)" />
            <label class="custom-control-label" :for="`ia-a-${a.assetUid}`">
              {{ a.assetNo }} {{ a.name }}
              <span class="text-muted small">{{ a.category ? a.category.name : '' }}{{ a.area ? '・' + a.area.name : '' }}</span>
              <span v-if="existingAssetUids.includes(a.assetUid)" class="badge badge-light ml-1">已在計畫中</span>
            </label>
          </div>
        </div>
        <p class="small text-muted">已選 {{ selectedAssets.length }} 筆。項目名稱預設為資產名稱。</p>
      </template>

      <div v-else class="form-row">
        <div class="form-group col-sm-5">
          <label for="ia-cat">類別 <span class="text-danger">*</span></label>
          <select id="ia-cat" v-model="categoryId" class="form-control">
            <option value="">請選擇</option>
            <option v-for="c in categories" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>
        <div class="form-group col-sm-7">
          <label for="ia-title">項目名稱 <span class="text-danger">*</span></label>
          <input id="ia-title" v-model.trim="title" type="text" maxlength="100" class="form-control" placeholder="例如 全區滅火器" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group col-sm-6">
          <label for="ia-period">週期</label>
          <select id="ia-period" v-model="period" class="form-control">
            <option v-for="(label, value) in periodLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group col-sm-6">
          <label for="ia-frequency">每個週期幾次</label>
          <input id="ia-frequency" v-model.number="frequency" type="number" min="1" max="31" class="form-control" />
        </div>
      </div>
      <p class="small text-muted mb-0">系統會依週期與次數算出應檢次數，排出每次的預定日，並寫入社區行事曆。</p>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="item-add-form" class="btn btn-primary" :disabled="saving">加入</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import lookups from "../../stores/assetLookups";
import { PERIOD_LABELS, validateItems } from "../../utils/maintenance";

const ACTIVE_STATUSES = "in_stock,in_use,loaned,repairing,faulty,idle,dispose_requested";

export default {
  name: "ItemAddModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    planUid: { type: String, default: "" },
    existingAssetUids: { type: Array, default: () => [] },
  },
  emits: ["close", "saved"],
  data() {
    return {
      periodLabels: PERIOD_LABELS,
      mode: "asset",
      assetFilter: { categoryId: "", keyword: "" },
      assets: [],
      searching: false,
      selectedAssets: [],
      categoryId: "",
      title: "",
      period: "month",
      frequency: 1,
      errorMessage: "",
      saving: false,
    };
  },
  computed: {
    categories() {
      return lookups.state.categories;
    },
  },
  watch: {
    show(value) {
      if (!value) return;
      lookups.load();
      Object.assign(this, { mode: "asset", assetFilter: { categoryId: "", keyword: "" }, selectedAssets: [], categoryId: "", title: "", period: "month", frequency: 1, errorMessage: "" });
      this.searchAssets();
    },
  },
  methods: {
    async searchAssets() {
      this.searching = true;
      try {
        const params = { status: ACTIVE_STATUSES, page: 1, pageSize: 100 };
        if (this.assetFilter.categoryId) params.categoryId = this.assetFilter.categoryId;
        if (this.assetFilter.keyword) params.keyword = this.assetFilter.keyword;
        const res = await api.getAssets(params);
        this.assets = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.errorMessage = "搜尋資產失敗：" + api.getErrorMessage(error);
      } finally {
        this.searching = false;
      }
    },
    buildItems() {
      if (this.mode === "asset") {
        return this.selectedAssets.map((assetUid) => ({ assetUid, period: this.period, frequency: this.frequency }));
      }
      return [{ assetCategoryId: this.categoryId ? Number(this.categoryId) : null, title: this.title, period: this.period, frequency: this.frequency }];
    },
    async submit() {
      this.errorMessage = "";
      const items = this.buildItems();
      if (!items.length) {
        this.errorMessage = "請至少勾選一筆資產";
        return;
      }
      const errors = validateItems(items);
      if (Object.keys(errors).length) {
        this.errorMessage = Object.values(errors)[0];
        return;
      }
      this.saving = true;
      try {
        const res = await api.addMaintenanceItems(this.planUid, items);
        this.$emit("saved", res.data);
      } catch (error) {
        this.errorMessage = "加入失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.asset-pick-list {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 6px 10px;
}
</style>
