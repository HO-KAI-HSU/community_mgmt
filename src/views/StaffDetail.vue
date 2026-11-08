<template>
  <div class="community-admin">
    <admin-page-header :title="staff ? staff.name : '工作人員'" active-label="工作人員" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="staff">
          <div class="d-flex flex-wrap align-items-center mb-3">
            <router-link to="/staff" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span :class="['badge mr-2 mb-1', active ? 'badge-success' : 'badge-secondary']">{{ active ? '在職' : `離職 ${staff.leftOn || ''}` }}</span>
            <div v-if="$can('staff:edit')" class="ml-auto">
              <button type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="formOpen = true">編輯</button>
              <button v-if="active" type="button" class="btn btn-sm btn-outline-danger mb-1" @click="leaveOpen = true">登記離職</button>
            </div>
          </div>

          <div class="card">
            <div class="card-body">
              <dl class="row mb-0">
                <dt class="col-sm-2">職務</dt><dd class="col-sm-4">{{ staff.jobTitle ? staff.jobTitle.name : '—' }}</dd>
                <dt class="col-sm-2">班別</dt><dd class="col-sm-4">{{ staff.shift ? `${staff.shift.name}（${staff.shift.startTime}–${staff.shift.endTime}）` : '未指定' }}</dd>
                <dt class="col-sm-2">電話</dt><dd class="col-sm-4">{{ staff.phone || '—' }}</dd>
                <dt class="col-sm-2">到職日</dt><dd class="col-sm-4">{{ staff.hiredOn || '—' }}</dd>
                <dt class="col-sm-2">APP 帳號</dt><dd class="col-sm-4">{{ staff.account ? `${staff.account.displayName}（${staff.account.account}）` : '未綁定' }}</dd>
                <dt class="col-sm-2">外包廠商</dt><dd class="col-sm-4">{{ staff.vendor ? staff.vendor.name : '自聘' }}</dd>
                <dt class="col-sm-2">巡邏人員</dt><dd class="col-sm-4">{{ staff.patrolUid || '—' }}</dd>
                <dt class="col-sm-2">備註</dt><dd class="col-sm-4">{{ staff.note || '—' }}</dd>
              </dl>
            </div>
          </div>

          <div class="card">
            <div class="card-header d-flex align-items-center">
              <h3 class="card-title">證照</h3>
              <button v-if="$can('staff:edit')" type="button" class="btn btn-sm btn-success ml-auto" @click="openLicense(null)">+ 新增證照</button>
            </div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <thead><tr><th scope="col">證照</th><th scope="col">字號</th><th scope="col">到期日</th><th scope="col">檔案</th><th v-if="$can('staff:edit')" scope="col"></th></tr></thead>
                <tbody>
                  <tr v-if="!(staff.licenses || []).length"><td colspan="5" class="text-center text-muted py-3">尚無證照</td></tr>
                  <tr v-for="l in staff.licenses" :key="l.id">
                    <td>{{ l.licenseName }}</td>
                    <td>{{ l.licenseNo || '—' }}</td>
                    <td>{{ l.expiresOn || '—' }} <span v-if="l.expiresOn" :class="['small ml-1', expiry(l.daysToExpire).className]">{{ expiry(l.daysToExpire).text }}</span></td>
                    <td><a v-if="l.file" :href="resolve(l.file.url)" target="_blank" rel="noopener">{{ l.file.fileName }}</a></td>
                    <td v-if="$can('staff:edit')" class="text-right text-nowrap">
                      <button type="button" class="btn btn-xs btn-default mr-1" @click="openLicense(l)">編輯</button>
                      <button type="button" class="btn btn-xs btn-outline-danger" @click="removeLicense(l)">刪除</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </section>

    <staff-form-modal :show="formOpen" :staff="staff" @close="formOpen = false" @saved="afterSave" />

    <app-modal :show="leaveOpen" title="登記離職" size="sm" @close="leaveOpen = false">
      <label for="lv-date">離職日</label>
      <input id="lv-date" v-model="leftOn" type="date" class="form-control" />
      <p class="small text-muted mt-2 mb-0">離職後不能再打卡；APP 帳號綁定會保留供查詢。</p>
      <template #footer>
        <button type="button" class="btn btn-default" @click="leaveOpen = false">取消</button>
        <button type="button" class="btn btn-danger" @click="leave">確認離職</button>
      </template>
    </app-modal>

    <app-modal :show="license.open" :title="license.id ? '編輯證照' : '新增證照'" @close="license.open = false">
      <form id="staff-license-form" novalidate @submit.prevent="saveLicense">
        <div class="form-group">
          <label for="sl-name">證照名稱 <span class="text-danger">*</span></label>
          <input id="sl-name" v-model.trim="license.form.licenseName" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': license.errors.licenseName }" />
          <div v-if="license.errors.licenseName" class="invalid-feedback">{{ license.errors.licenseName }}</div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="sl-no">證照字號</label>
            <input id="sl-no" v-model.trim="license.form.licenseNo" type="text" maxlength="50" class="form-control" />
          </div>
          <div class="form-group col-sm-6">
            <label for="sl-exp">到期日</label>
            <input id="sl-exp" v-model="license.form.expiresOn" type="date" class="form-control" />
          </div>
        </div>
        <file-field v-model="license.form.file" input-id="sl-file" :upload="uploadStaffFile" accept=".pdf,.jpg,.jpeg,.png,.webp" hint="pdf 或圖片" />
        <div v-if="license.error" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ license.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="license.open = false">取消</button>
        <button type="submit" form="staff-license-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import FileField, { fileFields } from "../components/FileField.vue";
import StaffFormModal from "../components/org/StaffFormModal.vue";
import api from "../plugins/api";
import orgLookups from "../stores/orgLookups";
import { expiryLabel } from "../utils/maintenance";
import { todayTaipeiDate } from "../utils/datetime";

function emptyLicense() {
  return { licenseName: "", licenseNo: "", expiresOn: "", file: null };
}

export default {
  name: "StaffDetail",
  components: { AdminPageHeader, AppModal, FileField, StaffFormModal },
  data() {
    return {
      staff: null,
      loadError: "",
      formOpen: false,
      leaveOpen: false,
      leftOn: todayTaipeiDate(),
      license: { open: false, id: null, original: null, form: emptyLicense(), errors: {}, error: "" },
    };
  },
  computed: {
    active() {
      return !!this.staff && this.staff.employmentStatus !== "left";
    },
  },
  created() {
    this.load();
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    expiry(days) {
      return expiryLabel(days);
    },
    uploadStaffFile(file) {
      return api.uploadStaffFile(file);
    },
    async load() {
      try {
        const res = await api.getStaffMember(this.$route.params.uid);
        this.staff = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取工作人員失敗：" + api.getErrorMessage(error);
      }
    },
    afterSave() {
      this.formOpen = false;
      this.load();
    },
    async leave() {
      try {
        await api.updateStaffMember(this.staff.staffUid, { employmentStatus: "left", leftOn: this.leftOn || null });
        this.leaveOpen = false;
        orgLookups.reload();
        this.load();
      } catch (error) {
        alert("登記離職失敗：" + api.getErrorMessage(error));
      }
    },
    openLicense(l) {
      this.license = {
        open: true,
        id: l ? l.id : null,
        original: l,
        form: l ? { licenseName: l.licenseName, licenseNo: l.licenseNo || "", expiresOn: l.expiresOn || "", file: l.file ? { ...l.file } : null } : emptyLicense(),
        errors: {},
        error: "",
      };
    },
    async saveLicense() {
      const l = this.license;
      const f = l.form;
      l.errors = f.licenseName ? {} : { licenseName: "請輸入證照名稱" };
      if (!f.licenseName) return;
      const data = { licenseName: f.licenseName, licenseNo: f.licenseNo || null };
      if (f.expiresOn) data.expiresOn = f.expiresOn;
      else if (l.original && l.original.expiresOn) data.clearExpiresOn = true;
      Object.assign(data, fileFields(l.original && l.original.file, f.file));
      try {
        if (l.id) await api.updateStaffLicense(l.id, data);
        else await api.createStaffLicense(this.staff.staffUid, data);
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
          await api.deleteStaffLicense(l.id);
          this.load();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>
