<template>
  <div class="community-admin">
    <admin-page-header title="管委會" description="各屆管理委員會與委員名單。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-header d-flex flex-wrap align-items-center">
            <label for="cm-term" class="mb-0 mr-2">屆別</label>
            <select id="cm-term" v-model="termId" class="form-control form-control-sm w-auto mr-2" @change="loadTerm">
              <option v-for="t in terms" :key="t.id" :value="t.id">{{ t.name }}（{{ t.startDate }} ~ {{ t.endDate }}）{{ t.isCurrent ? '・本屆' : '' }}</option>
            </select>
            <button v-if="canEdit && term" type="button" class="btn btn-sm btn-default mr-2" @click="openTerm(term)">編輯屆別</button>
            <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="openTerm(null)">+ 新增屆別</button>
          </div>
          <div class="card-body">
            <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
            <p v-if="!terms.length && !error" class="text-muted mb-0">尚未建立屆別。</p>
            <template v-if="term">
              <div class="d-flex align-items-center mb-2">
                <span class="text-muted small">委員 {{ term.memberCount }} 位・已綁定 APP {{ term.boundCount }} 位</span>
                <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="openMember(null)">+ 新增委員</button>
              </div>
              <div class="table-responsive">
                <table class="table table-sm mb-0">
                  <thead><tr><th scope="col">職稱</th><th scope="col">戶別</th><th scope="col">姓名</th><th scope="col">電話</th><th scope="col">APP 帳號</th><th scope="col">狀態</th><th v-if="canEdit" scope="col"></th></tr></thead>
                  <tbody>
                    <tr v-if="!(term.members || []).length"><td colspan="7" class="text-center text-muted py-3">尚無委員</td></tr>
                    <tr v-for="m in term.members" :key="m.id" :class="{ 'text-muted': m.status === 'resigned' }">
                      <td>{{ m.title }}</td>
                      <td>{{ m.household ? m.household.label : '—' }}</td>
                      <td>{{ m.name }}</td>
                      <td class="text-nowrap">{{ m.phone || '—' }}</td>
                      <td>{{ m.account ? '已綁定' : '未綁定' }}</td>
                      <td><span :class="['badge', m.status === 'resigned' ? 'badge-secondary' : 'badge-success']">{{ m.status === 'resigned' ? '卸任' : '在任' }}</span></td>
                      <td v-if="canEdit" class="text-right text-nowrap">
                        <button type="button" class="btn btn-xs btn-default mr-1" @click="openMember(m)">編輯</button>
                        <button v-if="m.status !== 'resigned'" type="button" class="btn btn-xs btn-outline-danger" @click="resign(m)">卸任</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>
        </div>
      </div>
    </section>

    <app-modal :show="termForm.open" :title="termForm.id ? '編輯屆別' : '新增屆別'" @close="termForm.open = false">
      <form id="term-form" novalidate @submit.prevent="saveTerm">
        <div class="form-group">
          <label for="tf-name">名稱 <span class="text-danger">*</span></label>
          <input id="tf-name" v-model.trim="termForm.name" type="text" maxlength="50" class="form-control" placeholder="例如 第 9 屆管理委員會" />
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="tf-start">任期開始 <span class="text-danger">*</span></label>
            <input id="tf-start" v-model="termForm.startDate" type="date" class="form-control" />
          </div>
          <div class="form-group col-sm-6">
            <label for="tf-end">任期結束 <span class="text-danger">*</span></label>
            <input id="tf-end" v-model="termForm.endDate" type="date" :min="termForm.startDate" class="form-control" />
          </div>
        </div>
        <div v-if="termForm.error" class="alert alert-danger py-2 mb-0" role="alert">{{ termForm.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="termForm.open = false">取消</button>
        <button type="submit" form="term-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>

    <app-modal :show="memberForm.open" :title="memberForm.id ? '編輯委員' : '新增委員'" @close="memberForm.open = false">
      <form id="member-form" novalidate @submit.prevent="saveMember">
        <div class="form-row">
          <div class="form-group col-sm-5">
            <label for="mf-title">職稱 <span class="text-danger">*</span></label>
            <input id="mf-title" v-model.trim="memberForm.title" type="text" maxlength="20" list="mf-title-options" class="form-control" />
            <datalist id="mf-title-options">
              <option v-for="t in titleSuggestions" :key="t" :value="t"></option>
            </datalist>
          </div>
          <div class="form-group col-sm-7">
            <label for="mf-name">姓名 <span class="text-danger">*</span></label>
            <input id="mf-name" v-model.trim="memberForm.name" type="text" maxlength="50" class="form-control" />
          </div>
        </div>
        <div class="form-group">
          <label for="mf-hh">戶別</label>
          <div class="input-group">
            <input id="mf-hh" v-model.trim="householdKeyword" type="search" class="form-control" placeholder="搜尋戶別" @keydown.enter.prevent="searchHouseholds" />
            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" @click="searchHouseholds">搜尋</button></div>
          </div>
          <select v-model="memberForm.householdUid" class="form-control mt-2" aria-label="選擇戶別">
            <option value="">不指定</option>
            <option v-if="memberForm.household && !households.some((h) => h.householdUid === memberForm.household.householdUid)" :value="memberForm.household.householdUid">{{ memberForm.household.label }}</option>
            <option v-for="h in households" :key="h.householdUid" :value="h.householdUid">{{ h.label }}</option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="mf-phone">電話</label>
            <input id="mf-phone" v-model.trim="memberForm.phone" type="tel" maxlength="30" class="form-control" />
          </div>
          <div class="form-group col-sm-6">
            <label for="mf-sort">排序</label>
            <input id="mf-sort" v-model.number="memberForm.sort" type="number" class="form-control" />
          </div>
        </div>
        <div class="form-group">
          <label for="mf-account">APP 帳號</label>
          <app-account-picker v-model="memberForm.account" input-id="mf-account" role="resident" :household-uid="memberForm.householdUid" />
        </div>
        <div v-if="memberForm.error" class="alert alert-danger py-2 mb-0" role="alert">{{ memberForm.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="memberForm.open = false">取消</button>
        <button type="submit" form="member-form" class="btn btn-primary">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import AppAccountPicker from "../components/org/AppAccountPicker.vue";
import api from "../plugins/api";

const TITLE_SUGGESTIONS = ["主任委員", "副主任委員", "財務委員", "監察委員", "委員"];

export default {
  name: "Committee",
  components: { AdminPageHeader, AppModal, AppAccountPicker },
  data() {
    return {
      titleSuggestions: TITLE_SUGGESTIONS,
      terms: [],
      termId: null,
      term: null,
      error: "",
      termForm: { open: false, id: null, name: "", startDate: "", endDate: "", error: "" },
      memberForm: { open: false, id: null, original: null, title: "", name: "", householdUid: "", household: null, phone: "", sort: "", account: null, error: "" },
      householdKeyword: "",
      households: [],
    };
  },
  computed: {
    canEdit() {
      return this.$can("committee:edit");
    },
  },
  created() {
    this.loadTerms();
  },
  methods: {
    async loadTerms(selectId) {
      try {
        const res = await api.getCommitteeTerms();
        this.terms = Array.isArray(res.data) ? res.data : [];
        const current = this.terms.find((t) => t.isCurrent);
        this.termId = selectId || this.termId || (current ? current.id : this.terms[0] && this.terms[0].id) || null;
        this.error = "";
        if (this.termId) await this.loadTerm();
      } catch (error) {
        this.error = "讀取管委會失敗：" + api.getErrorMessage(error);
      }
    },
    async loadTerm() {
      try {
        const res = await api.getCommitteeTerm(this.termId);
        this.term = res.data;
      } catch (error) {
        this.error = "讀取屆別失敗：" + api.getErrorMessage(error);
      }
    },
    openTerm(t) {
      this.termForm = t
        ? { open: true, id: t.id, name: t.name, startDate: t.startDate, endDate: t.endDate, error: "" }
        : { open: true, id: null, name: "", startDate: "", endDate: "", error: "" };
    },
    async saveTerm() {
      const f = this.termForm;
      if (!f.name || !f.startDate || !f.endDate) {
        f.error = "請填寫名稱與任期";
        return;
      }
      if (f.endDate < f.startDate) {
        f.error = "任期結束不可早於開始";
        return;
      }
      try {
        const data = { name: f.name, startDate: f.startDate, endDate: f.endDate };
        const res = f.id ? await api.updateCommitteeTerm(f.id, data) : await api.createCommitteeTerm(data);
        f.open = false;
        await this.loadTerms(res.data && res.data.id);
      } catch (error) {
        f.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    openMember(m) {
      this.households = [];
      this.householdKeyword = "";
      this.memberForm = m
        ? { open: true, id: m.id, original: m, title: m.title, name: m.name, householdUid: m.household ? m.household.householdUid : "", household: m.household, phone: m.phone || "", sort: m.sort ?? "", account: m.account, error: "" }
        : { open: true, id: null, original: null, title: "委員", name: "", householdUid: "", household: null, phone: "", sort: "", account: null, error: "" };
    },
    async searchHouseholds() {
      try {
        const res = await api.getHouseholdOptions({ keyword: this.householdKeyword });
        this.households = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        this.memberForm.error = "搜尋戶別失敗：" + api.getErrorMessage(error);
      }
    },
    async saveMember() {
      const f = this.memberForm;
      if (!f.title || !f.name) {
        f.error = "請填寫職稱與姓名";
        return;
      }
      const data = { title: f.title, name: f.name, householdUid: f.householdUid || null, phone: f.phone || null, sort: f.sort === "" ? null : f.sort };
      const before = f.original && f.original.account ? f.original.account.userUid : null;
      const after = f.account ? f.account.userUid : null;
      if (after !== before) data.userUid = after || "";
      try {
        if (f.id) await api.updateCommitteeMember(f.id, data);
        else await api.createCommitteeMember(this.termId, data);
        f.open = false;
        await this.loadTerms(this.termId);
      } catch (error) {
        f.error = "儲存失敗：" + api.getErrorMessage(error);
      }
    },
    resign(m) {
      confirm(`確定「${m.name}」卸任嗎？`, async () => {
        try {
          await api.updateCommitteeMember(m.id, { status: "resigned" });
          await this.loadTerms(this.termId);
        } catch (error) {
          alert("卸任失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>
