<template>
  <app-modal :show="show" :title="vendor ? '編輯廠商' : '新增廠商'" size="lg" @close="$emit('close')">
    <form id="vendor-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-group col-md-8">
          <label for="vf-name">廠商名稱 <span class="text-danger">*</span></label>
          <input id="vf-name" v-model.trim="form.name" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.name }" />
          <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
        </div>
        <div class="form-group col-md-4">
          <label for="vf-tax">統一編號</label>
          <input id="vf-tax" v-model.trim="form.taxId" type="text" inputmode="numeric" maxlength="8" class="form-control" :class="{ 'is-invalid': errors.taxId }" />
          <div v-if="errors.taxId" class="invalid-feedback">{{ errors.taxId }}</div>
        </div>
      </div>
      <fieldset class="form-group">
        <legend class="col-form-label pt-0">服務類別</legend>
        <div>
          <div v-for="category in categoryChoices" :key="category" class="custom-control custom-checkbox custom-control-inline">
            <input :id="`vf-cat-${category}`" v-model="form.serviceCategories" type="checkbox" class="custom-control-input" :value="category" />
            <label class="custom-control-label" :for="`vf-cat-${category}`">{{ category }}</label>
          </div>
        </div>
        <div class="input-group input-group-sm mt-2" style="max-width: 280px">
          <input v-model.trim="customCategory" type="text" maxlength="20" class="form-control" placeholder="其他類別（自填）" aria-label="自填服務類別" @keydown.enter.prevent="addCategory" />
          <div class="input-group-append">
            <button type="button" class="btn btn-outline-secondary" :disabled="!customCategory" @click="addCategory">加入</button>
          </div>
        </div>
        <div v-if="errors.serviceCategories" class="text-danger small mt-1">{{ errors.serviceCategories }}</div>
      </fieldset>
      <div class="form-row">
        <div class="form-group col-md-4">
          <label for="vf-contact">聯絡人</label>
          <input id="vf-contact" v-model.trim="form.contactName" type="text" maxlength="50" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="vf-phone">電話</label>
          <input id="vf-phone" v-model.trim="form.phone" type="tel" maxlength="30" class="form-control" />
        </div>
        <div class="form-group col-md-4">
          <label for="vf-email">Email</label>
          <input id="vf-email" v-model.trim="form.email" type="email" maxlength="100" class="form-control" :class="{ 'is-invalid': errors.email }" />
          <div v-if="errors.email" class="invalid-feedback">{{ errors.email }}</div>
        </div>
      </div>
      <div class="form-group">
        <label for="vf-address">地址</label>
        <input id="vf-address" v-model.trim="form.address" type="text" maxlength="200" class="form-control" />
      </div>
      <div class="form-group">
        <label for="vf-note">備註</label>
        <textarea id="vf-note" v-model="form.note" rows="2" maxlength="500" class="form-control"></textarea>
      </div>
      <div v-if="vendor" class="custom-control custom-switch">
        <input id="vf-active" v-model="form.active" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="vf-active">啟用（停用後不會出現在資產的負責廠商選項）</label>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </form>
    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">取消</button>
      <button type="submit" form="vendor-form" class="btn btn-primary" :disabled="saving">儲存</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { SERVICE_CATEGORY_SUGGESTIONS } from "../../utils/assets";

function emptyForm() {
  return { name: "", taxId: "", serviceCategories: [], contactName: "", phone: "", email: "", address: "", note: "", active: true };
}

function blankToNull(value) {
  return value === "" || value === undefined ? null : value;
}

export default {
  name: "VendorFormModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    vendor: { type: Object, default: null },
  },
  emits: ["close", "saved"],
  data() {
    return { form: emptyForm(), customCategory: "", errors: {}, errorMessage: "", saving: false };
  },
  computed: {
    // Suggestions plus any custom categories already on the vendor.
    categoryChoices() {
      const extra = this.form.serviceCategories.filter((c) => !SERVICE_CATEGORY_SUGGESTIONS.includes(c));
      return [...SERVICE_CATEGORY_SUGGESTIONS, ...extra];
    },
  },
  watch: {
    show(value) {
      if (!value) {
        return;
      }
      this.errors = {};
      this.errorMessage = "";
      this.customCategory = "";
      const v = this.vendor;
      this.form = v
        ? {
            name: v.name || "",
            taxId: v.taxId || "",
            serviceCategories: [...(v.serviceCategories || [])],
            contactName: v.contactName || "",
            phone: v.phone || "",
            email: v.email || "",
            address: v.address || "",
            note: v.note || "",
            active: v.status !== "inactive",
          }
        : emptyForm();
    },
  },
  methods: {
    addCategory() {
      const value = this.customCategory;
      if (value && !this.form.serviceCategories.includes(value)) {
        this.form.serviceCategories.push(value);
      }
      this.customCategory = "";
    },
    validate() {
      const f = this.form;
      const errors = {};
      if (!f.name) errors.name = "請輸入廠商名稱";
      if (f.taxId && !/^\d{8}$/.test(f.taxId)) errors.taxId = "統一編號為 8 碼數字";
      if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) errors.email = "Email 格式不正確";
      if (f.serviceCategories.length > 10) errors.serviceCategories = "服務類別最多 10 個";
      this.errors = errors;
      return !Object.keys(errors).length;
    },
    async submit() {
      this.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      const f = this.form;
      const data = {
        name: f.name,
        taxId: blankToNull(f.taxId),
        serviceCategories: f.serviceCategories,
        contactName: blankToNull(f.contactName),
        phone: blankToNull(f.phone),
        email: blankToNull(f.email),
        address: blankToNull(f.address),
        note: blankToNull(f.note),
      };
      if (this.vendor) {
        data.status = f.active ? "active" : "inactive";
      }
      this.saving = true;
      try {
        const res = this.vendor ? await api.updateVendor(this.vendor.vendorUid, data) : await api.createVendor(data);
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
