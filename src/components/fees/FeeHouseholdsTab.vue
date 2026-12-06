<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-2 mb-2">
        <label for="fh-building" class="small text-muted mb-1">棟別</label>
        <input id="fh-building" v-model.trim="filters.building" type="text" class="form-control form-control-sm" placeholder="全部" />
      </div>
      <div class="col-md-2 mb-2">
        <label for="fh-item" class="small text-muted mb-1">附加項目</label>
        <select id="fh-item" v-model="filters.itemId" class="form-control form-control-sm" @change="search">
          <option value="">全部</option>
          <option v-for="i in items" :key="i.id" :value="String(i.id)">{{ i.name }}</option>
        </select>
      </div>
      <div class="col-md-3 mb-2">
        <label for="fh-keyword" class="small text-muted mb-1">戶別</label>
        <div class="input-group input-group-sm">
          <input id="fh-keyword" v-model.trim="filters.keyword" type="search" class="form-control" />
          <div class="input-group-append"><button type="submit" class="btn btn-default">查詢</button></div>
        </div>
      </div>
      <div class="col-md-2 mb-2">
        <div class="custom-control custom-checkbox">
          <input id="fh-missing" v-model="filters.missingOnly" type="checkbox" class="custom-control-input" @change="search" />
          <label class="custom-control-label small" for="fh-missing">只看無法計費</label>
        </div>
      </div>
      <div class="col mb-2 text-right">
        <button v-if="$can('fee:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
      </div>
    </form>

    <p class="small text-muted mb-2">試算以目前費率計算（每坪 {{ unitPrice === null ? '未設定' : `${unitPrice} 元` }}）。坪數＝專有面積 ㎡ × 0.3025。</p>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>

    <div class="table-responsive">
      <table class="table table-hover table-sm mb-2">
        <thead>
          <tr>
            <th scope="col">戶別</th>
            <th scope="col" class="text-right">面積 ㎡</th>
            <th scope="col" class="text-right">坪數</th>
            <th scope="col">計費方式</th>
            <th scope="col" class="text-right">管理費</th>
            <th scope="col">附加項目</th>
            <th scope="col" class="text-right">每月合計</th>
            <th v-if="$can('fee:edit')" scope="col" class="text-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length"><td colspan="8" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有戶別' }}</td></tr>
          <tr v-for="h in rows" :key="h.household.householdUid" :data-fee-household="h.household.householdUid" :class="{ 'table-warning': !h.billable }">
            <td>{{ h.household.label }}<div v-if="h.note" class="small text-muted">{{ h.note }}</div></td>
            <td class="text-right">{{ h.exclusiveArea ?? '—' }}</td>
            <td class="text-right">{{ h.ping ?? '—' }}</td>
            <td>
              <span v-if="!h.billable" class="badge badge-danger">無法計費</span>
              <template v-else>{{ modeText(h) }}</template>
            </td>
            <td class="text-right">{{ money(h.baseAmount) }}</td>
            <td class="small">
              <div v-for="i in h.items" :key="i.itemId">{{ i.name }} × {{ i.quantity }}</div>
              <span v-if="!h.items || !h.items.length" class="text-muted">—</span>
            </td>
            <td class="text-right font-weight-bold">{{ money(h.monthlyTotal) }}</td>
            <td v-if="$can('fee:edit')" class="text-right"><button type="button" class="btn btn-xs btn-default" @click="edit(h)">設定</button></td>
          </tr>
        </tbody>
      </table>
    </div>
    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <app-modal :show="!!editing" :title="editing ? `計費設定・${editing.household.label}` : ''" @close="editing = null">
      <form v-if="editing" id="fee-household-form" novalidate @submit.prevent="save">
        <p class="small text-muted">專有面積 {{ editing.exclusiveArea ?? '未填' }} ㎡<template v-if="editing.ping !== null && editing.ping !== undefined">（{{ editing.ping }} 坪）</template></p>
        <fieldset class="form-group">
          <legend class="col-form-label pt-0">管理費</legend>
          <div v-for="m in modes" :key="m.value" class="custom-control custom-radio">
            <input :id="`fhm-${m.value}`" v-model="form.mode" type="radio" :value="m.value" class="custom-control-input" />
            <label class="custom-control-label" :for="`fhm-${m.value}`">{{ m.label }}</label>
          </div>
          <div v-if="form.mode === 'fixed'" class="input-group mt-2" style="max-width: 220px">
            <input id="fh-fixed" v-model.number="form.fixedAmount" type="number" min="1" step="1" class="form-control" aria-label="固定金額" :class="{ 'is-invalid': errors.fixedAmount }" />
            <div class="input-group-append"><span class="input-group-text">元／月</span></div>
          </div>
          <div v-if="errors.fixedAmount" class="invalid-feedback d-block">{{ errors.fixedAmount }}</div>
          <small v-if="form.mode === 'area' && (editing.exclusiveArea === null || editing.exclusiveArea === undefined)" class="form-text text-danger">這戶沒有面積資料，請到「戶別與產權」補面積，或改用固定金額。</small>
        </fieldset>

        <div class="form-group">
          <span class="d-block mb-1">附加項目</span>
          <div v-for="(row, index) in form.items" :key="index" class="form-row mb-1">
            <div class="col-7">
              <select v-model="row.itemId" class="form-control form-control-sm" :aria-label="`附加項目 ${index + 1}`">
                <option value="">請選擇</option>
                <option v-for="i in itemChoices(row)" :key="i.id" :value="String(i.id)">{{ i.name }}（{{ money(i.monthlyAmount) }} 元）</option>
              </select>
            </div>
            <div class="col-3">
              <input v-model.number="row.quantity" type="number" min="1" max="20" class="form-control form-control-sm" :aria-label="`數量 ${index + 1}`" />
            </div>
            <div class="col-2"><button type="button" class="btn btn-sm btn-link text-danger" @click="form.items.splice(index, 1)">移除</button></div>
          </div>
          <button type="button" class="btn btn-xs btn-outline-secondary" :disabled="!activeItems.length" @click="form.items.push({ itemId: '', quantity: 1 })">+ 加項目</button>
          <div v-if="errors.items" class="invalid-feedback d-block">{{ errors.items }}</div>
        </div>
        <div class="form-group mb-0">
          <label for="fh-note">備註</label>
          <input id="fh-note" v-model.trim="form.note" type="text" maxlength="200" class="form-control" placeholder="例如 店面、管委會辦公室" />
        </div>
        <p class="small text-muted mt-2 mb-0">只影響之後產生或重算的帳單。</p>
        <div v-if="saveError" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ saveError }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="editing = null">取消</button>
        <button type="submit" form="fee-household-form" class="btn btn-primary" :disabled="saving">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import AdminPagination from "../AdminPagination.vue";
import api from "../../plugins/api";
import { money, householdPayload, householdErrors } from "../../utils/fees";

const MODES = [
  { value: "area", label: "依坪數計算" },
  { value: "fixed", label: "固定金額" },
  { value: "exempt", label: "免收" },
];

export default {
  name: "FeeHouseholdsTab",
  components: { AppModal, AdminPagination },
  props: {
    items: { type: Array, default: () => [] },
    unitPrice: { type: Number, default: null },
  },
  data() {
    return {
      modes: MODES,
      filters: { building: "", keyword: "", itemId: "", missingOnly: false },
      page: 1,
      pageSize: 50,
      total: 0,
      rows: [],
      loading: false,
      error: "",
      editing: null,
      form: {},
      errors: {},
      saveError: "",
      saving: false,
    };
  },
  computed: {
    activeItems() {
      return this.items.filter((i) => i.isActive);
    },
  },
  created() {
    this.load();
  },
  methods: {
    money,
    modeText(h) {
      if (h.fixedAmount === 0) return "免收";
      if (h.fixedAmount) return "固定金額";
      return "依坪數";
    },
    // Active items, plus an inactive one this household already has.
    itemChoices(row) {
      return this.items.filter((i) => i.isActive || String(i.id) === String(row.itemId));
    },
    params() {
      const f = this.filters;
      const params = {};
      if (f.building) params.building = f.building;
      if (f.keyword) params.keyword = f.keyword;
      if (f.itemId) params.itemId = f.itemId;
      if (f.missingOnly) params.missingOnly = true;
      return params;
    },
    async load() {
      this.loading = true;
      try {
        const res = await api.getFeeHouseholds({ ...this.params(), page: this.page, pageSize: this.pageSize });
        this.rows = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.rows.length;
        this.error = "";
      } catch (error) {
        this.rows = [];
        this.error = "讀取各戶設定失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    // From the items table: households with that item.
    showItem(itemId) {
      this.filters = { building: "", keyword: "", itemId: String(itemId), missingOnly: false };
      this.search();
    },
    edit(h) {
      let mode = "area";
      if (h.fixedAmount === 0) mode = "exempt";
      else if (h.fixedAmount) mode = "fixed";
      this.form = {
        mode,
        fixedAmount: h.fixedAmount || "",
        items: (h.items || []).map((i) => ({ itemId: String(i.itemId), quantity: i.quantity })),
        note: h.note || "",
      };
      this.errors = {};
      this.saveError = "";
      this.editing = h;
    },
    async save() {
      this.errors = householdErrors(this.form);
      if (Object.keys(this.errors).length) return;
      this.saving = true;
      this.saveError = "";
      try {
        await api.saveFeeHousehold(this.editing.household.householdUid, householdPayload(this.form));
        this.editing = null;
        this.load();
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.saveError = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
    async exportList() {
      try {
        await api.exportFeeHouseholds(this.params());
      } catch (error) {
        this.error = "匯出失敗：" + api.getErrorMessage(error);
      }
    },
  },
};
</script>
