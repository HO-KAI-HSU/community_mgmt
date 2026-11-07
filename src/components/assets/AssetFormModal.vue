<template>
  <app-modal :show="show" :title="asset ? '編輯資產' : '登記資產'" size="lg" @close="$emit('close')">
    <form id="asset-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="af-no">財產編號 <span class="text-danger">*</span></label>
          <input id="af-no" v-model.trim="form.assetNo" type="text" maxlength="30" class="form-control" :class="{ 'is-invalid': errors.assetNo }" placeholder="例如 E-0001" />
          <div v-if="errors.assetNo" class="invalid-feedback">{{ errors.assetNo }}</div>
        </div>
        <div class="form-group col-md-8">
          <label for="af-name">名稱 <span class="text-danger">*</span></label>
          <input id="af-name" v-model.trim="form.name" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.name }" />
          <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="af-cat">類別 <span class="text-danger">*</span></label>
          <select id="af-cat" v-model="form.categoryId" class="form-control" :class="{ 'is-invalid': errors.categoryId }">
            <option value="">請選擇</option>
            <option v-for="c in categoryOptions" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
          <div v-if="errors.categoryId" class="invalid-feedback">{{ errors.categoryId }}</div>
        </div>
        <div class="form-group col-md-4">
          <label for="af-area">區域</label>
          <select id="af-area" v-model="form.areaId" class="form-control" :disabled="!!asset" :class="{ 'is-invalid': errors.areaId }">
            <option value="">未指定</option>
            <option v-for="a in areaOptions" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
          </select>
          <small v-if="asset" class="form-text text-muted">變更區域請用「登記異動 → 調撥」。</small>
          <div v-if="errors.areaId" class="invalid-feedback">{{ errors.areaId }}</div>
        </div>
        <div class="form-group col-md-4">
          <label for="af-vendor">負責廠商</label>
          <select id="af-vendor" v-model="form.vendorUid" class="form-control">
            <option value="">無</option>
            <option v-for="v in vendorOptions" :key="v.vendorUid" :value="v.vendorUid">{{ v.name }}</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="af-brand">廠牌</label>
          <input id="af-brand" v-model.trim="form.brand" type="text" maxlength="50" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="af-model">型號</label>
          <input id="af-model" v-model.trim="form.model" type="text" maxlength="50" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="af-qty">數量</label>
          <input id="af-qty" v-model.number="form.quantity" type="number" min="1" max="100000" class="form-control" :class="{ 'is-invalid': errors.quantity }" />
          <div v-if="errors.quantity" class="invalid-feedback">{{ errors.quantity }}</div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="af-kind">資產性質</label>
          <select id="af-kind" v-model="form.kind" class="form-control">
            <option value="general">一般</option>
            <option value="fixed">固定資產（≥ 2,000 元且耐用 ≥ 1 年）</option>
          </select>
        </div>
        <div v-if="!asset" class="form-group col-md-4">
          <label for="af-status">狀態</label>
          <select id="af-status" v-model="form.status" class="form-control">
            <option value="in_stock">在庫</option>
            <option value="in_use">使用中</option>
          </select>
        </div>
        <div class="form-group col-md-4 d-flex align-items-end">
          <div class="custom-control custom-checkbox mb-2">
            <input id="af-loanable" v-model="form.isLoanable" type="checkbox" class="custom-control-input" />
            <label class="custom-control-label" for="af-loanable">可借用</label>
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group col-md-3">
          <label for="af-pdate">購置日期</label>
          <input id="af-pdate" v-model="form.purchaseDate" type="date" class="form-control" />
        </div>
        <div class="form-group col-md-3">
          <label for="af-cost">購置金額（元）</label>
          <input id="af-cost" v-model.number="form.purchaseCost" type="number" min="0" class="form-control" :class="{ 'is-invalid': errors.purchaseCost }" />
          <div v-if="errors.purchaseCost" class="invalid-feedback">{{ errors.purchaseCost }}</div>
        </div>
        <div class="form-group col-md-3">
          <label for="af-life">耐用年限（年）</label>
          <input id="af-life" v-model.number="form.usefulLifeYears" type="number" min="0" max="100" class="form-control" :class="{ 'is-invalid': errors.usefulLifeYears }" />
          <div v-if="errors.usefulLifeYears" class="invalid-feedback">{{ errors.usefulLifeYears }}</div>
        </div>
        <div class="form-group col-md-3">
          <label for="af-salvage">殘值率（%）</label>
          <input id="af-salvage" v-model.number="form.salvagePercent" type="number" min="0" max="100" step="0.1" class="form-control" :class="{ 'is-invalid': errors.salvageRate }" />
          <div v-if="errors.salvageRate" class="invalid-feedback">{{ errors.salvageRate }}</div>
        </div>
      </div>
      <div class="form-group">
        <label for="af-loc">位置說明</label>
        <input id="af-loc" v-model.trim="form.locationNote" type="text" maxlength="100" class="form-control" placeholder="例如 A 棟電梯機房" />
      </div>
      <div class="form-group">
        <span class="d-block mb-1">照片</span>
        <div class="d-flex align-items-center">
          <img v-if="photoPreview" :src="photoPreview" alt="資產照片" class="asset-photo mr-3" />
          <div>
            <button type="button" class="btn btn-sm btn-outline-primary mr-2" :disabled="uploading" @click="$refs.photo.click()">
              <i :class="uploading ? 'fas fa-spinner fa-spin' : 'fas fa-camera'"></i> {{ photoPreview ? '更換' : '上傳' }}
            </button>
            <button v-if="photoPreview" type="button" class="btn btn-sm btn-link text-danger" @click="removePhoto">移除照片</button>
            <div class="small text-muted">jpg、png、webp</div>
          </div>
          <input ref="photo" type="file" class="d-none" accept="image/jpeg,image/png,image/webp" @change="onPhoto" />
        </div>
        <div v-if="errors.photoKey" class="text-danger small">{{ errors.photoKey }}</div>
      </div>
      <div class="form-group mb-0">
        <label for="af-note">備註</label>
        <textarea id="af-note" v-model="form.note" rows="2" maxlength="500" class="form-control"></textarea>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="asset-form" class="btn btn-primary" :disabled="saving">{{ asset ? '儲存' : '登記' }}</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import lookups from "../../stores/assetLookups";

const ASSET_NO = /^[A-Za-z0-9\-_.]{1,30}$/;

function emptyForm() {
  return {
    assetNo: "", name: "", categoryId: "", areaId: "", vendorUid: "", brand: "", model: "", quantity: 1,
    kind: "general", status: "in_stock", isLoanable: false, purchaseDate: "", purchaseCost: "", usefulLifeYears: "",
    salvagePercent: "", locationNote: "", note: "", photoKey: undefined,
  };
}

function blankToNull(value) {
  return value === "" || value === undefined ? null : value;
}

export default {
  name: "AssetFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    asset: { type: Object, default: null }, // asset detail when editing
  },
  emits: ["close", "saved"],
  data() {
    return { form: emptyForm(), photoPreview: "", errors: {}, errorMessage: "", saving: false, uploading: false };
  },
  computed: {
    // Inactive options stay listed only when the asset already uses them.
    categoryOptions() {
      const current = this.asset && this.asset.category ? this.asset.category.id : null;
      return lookups.state.categories.filter((c) => c.isActive || c.id === current);
    },
    areaOptions() {
      const current = this.asset && this.asset.area ? this.asset.area.id : null;
      return lookups.state.areas.filter((a) => a.isActive || a.id === current);
    },
    vendorOptions() {
      const list = [...lookups.state.vendors];
      const current = this.asset && this.asset.vendor;
      if (current && !list.some((v) => v.vendorUid === current.vendorUid)) {
        list.push(current);
      }
      return list;
    },
  },
  watch: {
    show(value) {
      if (value) {
        this.reset();
      }
    },
  },
  methods: {
    reset() {
      this.errors = {};
      this.errorMessage = "";
      const a = this.asset;
      if (!a) {
        this.form = emptyForm();
        this.photoPreview = "";
        return;
      }
      this.form = {
        assetNo: a.assetNo || "",
        name: a.name || "",
        categoryId: a.category ? String(a.category.id) : "",
        areaId: a.area ? String(a.area.id) : "",
        vendorUid: a.vendor ? a.vendor.vendorUid : "",
        brand: a.brand || "",
        model: a.model || "",
        quantity: a.quantity || 1,
        kind: a.kind || "general",
        status: a.status,
        isLoanable: !!a.isLoanable,
        purchaseDate: a.purchaseDate || "",
        purchaseCost: a.purchaseCost ?? "",
        usefulLifeYears: a.usefulLifeYears ?? "",
        salvagePercent: a.salvageRate === null || a.salvageRate === undefined ? "" : Math.round(a.salvageRate * 1000) / 10,
        locationNote: a.locationNote || "",
        note: a.note || "",
        photoKey: undefined, // unchanged unless a new photo is uploaded or removed
      };
      this.photoPreview = a.photoUrl ? api.resolveUrl(a.photoUrl) : "";
    },
    async onPhoto(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      this.uploading = true;
      this.errors = { ...this.errors, photoKey: "" };
      try {
        const res = await api.uploadAssetPhoto(file);
        // The API returns one object for this single-photo upload; accept a list too.
        const uploaded = Array.isArray(res.data) ? res.data[0] : res.data;
        if (uploaded) {
          this.form.photoKey = uploaded.fileKey;
          this.photoPreview = api.resolveUrl(uploaded.url);
        }
      } catch (error) {
        this.errors = { ...this.errors, photoKey: "照片上傳失敗：" + api.getErrorMessage(error) };
      } finally {
        this.uploading = false;
      }
    },
    removePhoto() {
      this.form.photoKey = "";
      this.photoPreview = "";
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!ASSET_NO.test(f.assetNo || "")) errors.assetNo = "1～30 字，只能用英數字與 - _ .";
      if (!f.name) errors.name = "請輸入名稱";
      if (!f.categoryId) errors.categoryId = "請選擇類別";
      if (!Number.isInteger(f.quantity) || f.quantity < 1 || f.quantity > 100000) errors.quantity = "數量需為 1～100,000";
      if (f.purchaseCost !== "" && (!Number.isInteger(f.purchaseCost) || f.purchaseCost < 0 || f.purchaseCost > 999999999)) {
        errors.purchaseCost = "需為 0～999,999,999 的整數";
      }
      if (f.usefulLifeYears !== "" && (!Number.isInteger(f.usefulLifeYears) || f.usefulLifeYears < 0 || f.usefulLifeYears > 100)) {
        errors.usefulLifeYears = "需為 0～100 的整數";
      }
      if (f.salvagePercent !== "" && (typeof f.salvagePercent !== "number" || f.salvagePercent < 0 || f.salvagePercent > 100)) {
        errors.salvageRate = "需為 0～100";
      }
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    payload() {
      const f = this.form;
      const data = {
        assetNo: f.assetNo,
        name: f.name,
        categoryId: Number(f.categoryId),
        brand: blankToNull(f.brand),
        model: blankToNull(f.model),
        vendorUid: blankToNull(f.vendorUid),
        quantity: f.quantity,
        kind: f.kind,
        purchaseDate: blankToNull(f.purchaseDate),
        purchaseCost: blankToNull(f.purchaseCost),
        usefulLifeYears: blankToNull(f.usefulLifeYears),
        salvageRate: f.salvagePercent === "" ? null : Math.round(f.salvagePercent * 10) / 1000,
        isLoanable: f.isLoanable,
        locationNote: blankToNull(f.locationNote),
        note: blankToNull(f.note),
      };
      if (!this.asset) {
        // status and area are set only when registering; later they change through asset changes.
        data.status = f.status;
        data.areaId = f.areaId ? Number(f.areaId) : null;
      }
      if (f.photoKey !== undefined) {
        data.photoKey = f.photoKey;
      }
      return data;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      this.saving = true;
      try {
        const res = this.asset ? await api.updateAsset(this.asset.assetUid, this.payload()) : await api.createAsset(this.payload());
        this.$emit("saved", res.data);
      } catch (error) {
        this.errors = api.getFieldErrors(error);
        this.errorMessage = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.asset-photo {
  width: 96px;
  height: 72px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid #dee2e6;
}
</style>
