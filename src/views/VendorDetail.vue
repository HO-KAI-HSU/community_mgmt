<template>
  <div class="community-admin">
    <admin-page-header :title="vendor ? vendor.name : '廠商'" active-label="廠商" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="vendor">
          <div class="d-flex flex-wrap align-items-center mb-3">
            <router-link to="/vendors" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span :class="['badge mr-2 mb-1', vendor.status === 'inactive' ? 'badge-secondary' : 'badge-success']">{{ vendor.status === 'inactive' ? '停用' : '啟用' }}</span>
            <button v-if="canEdit" type="button" class="btn btn-sm btn-default ml-auto mb-1" @click="formOpen = true">編輯基本資料</button>
          </div>

          <div class="card">
            <div class="card-body">
              <dl class="row mb-0">
                <dt class="col-sm-2">統一編號</dt><dd class="col-sm-4">{{ vendor.taxId || '—' }}</dd>
                <dt class="col-sm-2">服務類別</dt><dd class="col-sm-4"><span v-for="c in vendor.serviceCategories" :key="c" class="badge badge-light mr-1">{{ c }}</span></dd>
                <dt class="col-sm-2">聯絡人</dt><dd class="col-sm-4">{{ vendor.contactName || '—' }}</dd>
                <dt class="col-sm-2">電話</dt><dd class="col-sm-4">{{ vendor.phone || '—' }}</dd>
                <dt class="col-sm-2">Email</dt><dd class="col-sm-4">{{ vendor.email || '—' }}</dd>
                <dt class="col-sm-2">負責資產</dt><dd class="col-sm-4">{{ vendor.assetCount ?? 0 }}</dd>
                <dt class="col-sm-2">地址</dt><dd class="col-sm-10">{{ vendor.address || '—' }}</dd>
              </dl>
            </div>
          </div>

          <!-- Contracts -->
          <div class="card">
            <div class="card-header d-flex align-items-center">
              <h3 class="card-title">合約</h3>
              <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="openContract(null)">+ 新增合約</button>
            </div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <thead><tr><th scope="col">合約</th><th scope="col">期間</th><th scope="col" class="text-right">金額</th><th scope="col">到期</th><th scope="col">檔案</th><th v-if="canEdit" scope="col"></th></tr></thead>
                <tbody>
                  <tr v-if="!contracts.length"><td :colspan="canEdit ? 6 : 5" class="text-center text-muted py-3">尚無合約</td></tr>
                  <tr v-for="c in contracts" :key="c.id">
                    <td>
                      {{ c.title }}
                      <span v-if="c.requiresMeetingResolution" class="badge badge-warning ml-1" title="合約金額 10 萬元以上，依廠商管理辦法需區權會決議">需區權會決議</span>
                    </td>
                    <td class="text-nowrap">{{ c.startDate }} ~ {{ c.endDate }}</td>
                    <td class="text-right">{{ money(c.amount) }}</td>
                    <td :class="expiry(c.daysToExpire).className">{{ expiry(c.daysToExpire).text }}</td>
                    <td><a v-if="c.file" :href="resolve(c.file.url)" target="_blank" rel="noopener">{{ c.file.fileName }}</a></td>
                    <td v-if="canEdit" class="text-right text-nowrap">
                      <button type="button" class="btn btn-xs btn-default mr-1" @click="openContract(c)">編輯</button>
                      <button type="button" class="btn btn-xs btn-outline-danger" @click="removeContract(c)">刪除</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Licenses -->
          <div class="card">
            <div class="card-header d-flex align-items-center">
              <h3 class="card-title">證照</h3>
              <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="openLicense(null)">+ 新增證照</button>
            </div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <thead><tr><th scope="col">證照</th><th scope="col">人員</th><th scope="col">字號</th><th scope="col">到期日</th><th scope="col">檔案</th><th v-if="canEdit" scope="col"></th></tr></thead>
                <tbody>
                  <tr v-if="!licenses.length"><td :colspan="canEdit ? 6 : 5" class="text-center text-muted py-3">尚無證照</td></tr>
                  <tr v-for="l in licenses" :key="l.id">
                    <td>{{ l.licenseName }}</td>
                    <td>{{ l.staffName || '—' }}</td>
                    <td>{{ l.licenseNo || '—' }}</td>
                    <td>{{ l.expiresOn || '—' }} <span :class="['small ml-1', expiry(l.daysToExpire).className]">{{ l.expiresOn ? expiry(l.daysToExpire).text : '' }}</span></td>
                    <td><a v-if="l.file" :href="resolve(l.file.url)" target="_blank" rel="noopener">{{ l.file.fileName }}</a></td>
                    <td v-if="canEdit" class="text-right text-nowrap">
                      <button type="button" class="btn btn-xs btn-default mr-1" @click="openLicense(l)">編輯</button>
                      <button type="button" class="btn btn-xs btn-outline-danger" @click="removeLicense(l)">刪除</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Maintenance plans of this vendor -->
          <div v-if="$can('maintenance:view')" class="card">
            <div class="card-header"><h3 class="card-title">維養計畫</h3></div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <tbody>
                  <tr v-if="!plans.length"><td class="text-center text-muted py-3">沒有維養計畫</td></tr>
                  <tr v-for="p in plans" :key="p.planUid">
                    <td><router-link :to="`/maintenance-plans/${p.planUid}`">{{ p.name }}</router-link></td>
                    <td class="text-nowrap">{{ p.startDate }} ~ {{ p.endDate }}</td>
                    <td class="text-right">{{ p.expectedCount }} / {{ p.doneCount }}</td>
                    <td><span :class="['badge', p.status === 'active' ? 'badge-success' : 'badge-secondary']">{{ p.statusName || p.status }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </section>

    <vendor-form-modal :show="formOpen" :vendor="vendor" @close="formOpen = false" @saved="afterVendorSave" />

    <app-modal :show="contract.open" :title="contract.id ? '編輯合約' : '新增合約'" @close="contract.open = false">
      <form id="contract-form" novalidate @submit.prevent="saveContract">
        <div class="form-group">
          <label for="ct-title">合約名稱 <span class="text-danger">*</span></label>
          <input id="ct-title" v-model.trim="contract.form.title" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': contract.errors.title }" />
          <div v-if="contract.errors.title" class="invalid-feedback">{{ contract.errors.title }}</div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="ct-start">開始日 <span class="text-danger">*</span></label>
            <input id="ct-start" v-model="contract.form.startDate" type="date" class="form-control" :class="{ 'is-invalid': contract.errors.startDate }" />
            <div v-if="contract.errors.startDate" class="invalid-feedback">{{ contract.errors.startDate }}</div>
          </div>
          <div class="form-group col-sm-6">
            <label for="ct-end">結束日 <span class="text-danger">*</span></label>
            <input id="ct-end" v-model="contract.form.endDate" type="date" :min="contract.form.startDate" class="form-control" :class="{ 'is-invalid': contract.errors.endDate }" />
            <div v-if="contract.errors.endDate" class="invalid-feedback">{{ contract.errors.endDate }}</div>
          </div>
        </div>
        <div class="form-group">
          <label for="ct-amount">金額（元）</label>
          <input id="ct-amount" v-model.number="contract.form.amount" type="number" min="0" class="form-control" :class="{ 'is-invalid': contract.errors.amount }" />
          <div v-if="contract.errors.amount" class="invalid-feedback">{{ contract.errors.amount }}</div>
          <small v-else-if="contract.form.amount >= meetingAmount" class="form-text text-warning">10 萬元以上的合約，依廠商管理辦法需區權會決議。</small>
        </div>
        <file-field v-model="contract.form.file" input-id="ct-file" />
        <div class="form-group mb-0">
          <label for="ct-note">備註</label>
          <textarea id="ct-note" v-model="contract.form.note" rows="2" maxlength="500" class="form-control"></textarea>
        </div>
        <div v-if="contract.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ contract.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="contract.open = false">取消</button>
        <button type="submit" form="contract-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>

    <app-modal :show="license.open" :title="license.id ? '編輯證照' : '新增證照'" @close="license.open = false">
      <form id="license-form" novalidate @submit.prevent="saveLicense">
        <div class="form-group">
          <label for="lc-name">證照名稱 <span class="text-danger">*</span></label>
          <input id="lc-name" v-model.trim="license.form.licenseName" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': license.errors.licenseName }" placeholder="例如 消防設備士" />
          <div v-if="license.errors.licenseName" class="invalid-feedback">{{ license.errors.licenseName }}</div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="lc-staff">持有人</label>
            <input id="lc-staff" v-model.trim="license.form.staffName" type="text" maxlength="50" class="form-control" />
          </div>
          <div class="form-group col-sm-6">
            <label for="lc-no">證照字號</label>
            <input id="lc-no" v-model.trim="license.form.licenseNo" type="text" maxlength="50" class="form-control" />
          </div>
        </div>
        <div class="form-group">
          <label for="lc-exp">到期日</label>
          <input id="lc-exp" v-model="license.form.expiresOn" type="date" class="form-control" />
          <small class="form-text text-muted">留空表示不會到期。</small>
        </div>
        <file-field v-model="license.form.file" input-id="lc-file" />
        <div v-if="license.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ license.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="license.open = false">取消</button>
        <button type="submit" form="license-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import { h } from "vue";
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import VendorFormModal from "../components/assets/VendorFormModal.vue";
import api from "../plugins/api";
import lookupStore from "../stores/assetLookups";
import { formatMoney } from "../utils/assets";
import { expiryLabel, MEETING_RESOLUTION_AMOUNT } from "../utils/maintenance";

// One attachment for a contract or license. v-model: { fileKey?, fileName, url } | null.
// A new upload sets fileKey; removing sets null.
const FileField = {
  props: { modelValue: { type: Object, default: null }, inputId: { type: String, required: true } },
  emits: ["update:modelValue"],
  data() {
    return { uploading: false, error: "" };
  },
  methods: {
    async onPick(event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      this.uploading = true;
      this.error = "";
      try {
        const res = await api.uploadVendorFile(file);
        const uploaded = Array.isArray(res.data) ? res.data[0] : res.data;
        this.$emit("update:modelValue", { fileKey: uploaded.fileKey, fileName: uploaded.fileName, url: uploaded.url });
      } catch (error) {
        this.error = "上傳失敗：" + api.getErrorMessage(error);
      } finally {
        this.uploading = false;
      }
    },
  },
  render() {
    const file = this.modelValue;
    return h("div", { class: "form-group" }, [
      h("label", { for: this.inputId }, "檔案"),
      h("div", { class: "d-flex align-items-center flex-wrap" }, [
        file ? h("a", { href: api.resolveUrl(file.url), target: "_blank", rel: "noopener", class: "mr-2" }, file.fileName) : h("span", { class: "text-muted mr-2" }, "未上傳"),
        h("label", { class: "btn btn-sm btn-outline-primary mb-0 mr-2", for: this.inputId }, this.uploading ? "上傳中…" : file ? "更換" : "上傳"),
        file ? h("button", { type: "button", class: "btn btn-sm btn-link text-danger p-0", onClick: () => this.$emit("update:modelValue", null) }, "移除") : null,
        h("input", { id: this.inputId, type: "file", class: "d-none", accept: ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx", onChange: this.onPick }),
      ]),
      this.error ? h("div", { class: "text-danger small", role: "alert" }, this.error) : h("small", { class: "form-text text-muted" }, "pdf、圖片或 Office 檔"),
    ]);
  },
};

// fileKey for the API: a new upload sends its key, a removed file sends "", unchanged sends nothing.
function fileKeyChange(original, current) {
  if (current && current.fileKey) return current.fileKey;
  if (!current && original) return "";
  return undefined;
}

function emptyContract() {
  return { title: "", startDate: "", endDate: "", amount: "", note: "", file: null };
}
function emptyLicense() {
  return { licenseName: "", staffName: "", licenseNo: "", expiresOn: "", file: null };
}

export default {
  name: "VendorDetail",
  components: { AdminPageHeader, AppModal, VendorFormModal, FileField },
  data() {
    return {
      meetingAmount: MEETING_RESOLUTION_AMOUNT,
      vendor: null,
      loadError: "",
      contracts: [],
      licenses: [],
      plans: [],
      formOpen: false,
      contract: { open: false, id: null, original: null, form: emptyContract(), errors: {}, error: "" },
      license: { open: false, id: null, original: null, form: emptyLicense(), errors: {}, error: "" },
    };
  },
  computed: {
    uid() {
      return this.$route.params.uid;
    },
    canEdit() {
      return this.$can("vendor:edit");
    },
  },
  created() {
    this.load();
  },
  methods: {
    money(value) {
      return formatMoney(value);
    },
    expiry(days) {
      return expiryLabel(days);
    },
    resolve(url) {
      return api.resolveUrl(url);
    },
    async load() {
      try {
        const [vendor, contracts, licenses] = await Promise.all([api.getVendor(this.uid), api.getVendorContracts(this.uid), api.getVendorLicenses(this.uid)]);
        this.vendor = vendor.data;
        this.contracts = Array.isArray(contracts.data) ? contracts.data : [];
        this.licenses = Array.isArray(licenses.data) ? licenses.data : [];
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取廠商失敗：" + api.getErrorMessage(error);
      }
      if (this.$can("maintenance:view")) {
        try {
          const res = await api.getMaintenancePlans({ vendorUid: this.uid, page: 1, pageSize: 100 });
          this.plans = Array.isArray(res.data) ? res.data : [];
        } catch (error) {
          this.plans = [];
        }
      }
    },
    afterVendorSave(vendor) {
      this.formOpen = false;
      if (vendor) this.vendor = vendor;
      lookupStore.reload();
    },
    openContract(c) {
      this.contract = {
        open: true,
        id: c ? c.id : null,
        original: c,
        form: c ? { title: c.title, startDate: c.startDate, endDate: c.endDate, amount: c.amount ?? "", note: c.note || "", file: c.file ? { ...c.file } : null } : emptyContract(),
        errors: {},
        error: "",
      };
    },
    async saveContract() {
      const c = this.contract;
      const f = c.form;
      const errors = {};
      if (!f.title) errors.title = "請輸入合約名稱";
      if (!f.startDate) errors.startDate = "請選擇開始日";
      if (!f.endDate) errors.endDate = "請選擇結束日";
      else if (f.startDate && f.endDate < f.startDate) errors.endDate = "結束日不可早於開始日";
      if (f.amount !== "" && (!Number.isInteger(f.amount) || f.amount < 0)) errors.amount = "需為 0 以上的整數";
      c.errors = errors;
      if (Object.keys(errors).length) return;
      const data = { title: f.title, startDate: f.startDate, endDate: f.endDate, amount: f.amount === "" ? null : f.amount, note: f.note || null };
      const fileKey = fileKeyChange(c.original && c.original.file, f.file);
      if (fileKey !== undefined) {
        data.fileKey = fileKey;
        if (fileKey) data.fileName = f.file.fileName; // keep the original name, not the stored one
      }
      try {
        if (c.id) await api.updateVendorContract(c.id, data);
        else await api.createVendorContract(this.uid, data);
        c.open = false;
        this.load();
      } catch (error) {
        c.errors = api.getFieldErrors(error);
        c.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    removeContract(c) {
      confirm(`確定要刪除合約「${c.title}」嗎？`, async () => {
        try {
          await api.deleteVendorContract(c.id);
          this.load();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
    openLicense(l) {
      this.license = {
        open: true,
        id: l ? l.id : null,
        original: l,
        form: l ? { licenseName: l.licenseName, staffName: l.staffName || "", licenseNo: l.licenseNo || "", expiresOn: l.expiresOn || "", file: l.file ? { ...l.file } : null } : emptyLicense(),
        errors: {},
        error: "",
      };
    },
    async saveLicense() {
      const l = this.license;
      const f = l.form;
      l.errors = f.licenseName ? {} : { licenseName: "請輸入證照名稱" };
      if (!f.licenseName) return;
      const data = { licenseName: f.licenseName, staffName: f.staffName || null, licenseNo: f.licenseNo || null };
      if (f.expiresOn) data.expiresOn = f.expiresOn;
      else if (l.original && l.original.expiresOn) data.clearExpiresOn = true;
      const fileKey = fileKeyChange(l.original && l.original.file, f.file);
      if (fileKey !== undefined) {
        data.fileKey = fileKey;
        if (fileKey) data.fileName = f.file.fileName;
      }
      try {
        if (l.id) await api.updateVendorLicense(l.id, data);
        else await api.createVendorLicense(this.uid, data);
        l.open = false;
        this.load();
      } catch (error) {
        l.errors = api.getFieldErrors(error);
        l.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    removeLicense(l) {
      confirm(`確定要刪除證照「${l.licenseName}」嗎？`, async () => {
        try {
          await api.deleteVendorLicense(l.id);
          this.load();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>
