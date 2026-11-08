<template>
  <div>
    <div v-if="error" class="alert alert-danger py-2" role="alert">{{ error }}</div>
    <template v-if="detail">
      <div class="d-flex flex-wrap align-items-center mb-2">
        <h5 class="mb-0 mr-2">{{ detail.displayLabel }}</h5>
        <span class="badge badge-light mr-2">{{ detail.householdUid }}</span>
        <span :class="['badge mr-2', detail.isActive ? 'badge-success' : 'badge-secondary']">{{ detail.isActive ? '啟用' : '停用' }}</span>
        <button type="button" class="btn btn-sm btn-link ml-auto" @click="$emit('back')">回列表</button>
        <button v-if="canEdit" type="button" class="btn btn-sm btn-default" @click="formOpen = true">編輯</button>
      </div>
      <dl class="row small mb-3">
        <dt class="col-sm-2">類型</dt><dd class="col-sm-4">{{ detail.householdTypeName || typeLabels[detail.householdType] }}</dd>
        <dt class="col-sm-2">專有面積</dt><dd class="col-sm-4">{{ detail.exclusiveArea != null ? `${detail.exclusiveArea} ㎡` : '未填' }}</dd>
        <dt class="col-sm-2">持分比例</dt>
        <dd class="col-sm-4">{{ ratio(detail.ownershipRatio) }}<span class="text-muted ml-1">{{ detail.ratioIsManual ? '（手動）' : detail.ownershipRatio != null ? '（依面積自動）' : '' }}</span></dd>
        <dt class="col-sm-2">備註</dt><dd class="col-sm-4">{{ detail.note || '—' }}</dd>
      </dl>

      <ul class="nav nav-tabs" role="tablist">
        <li class="nav-item"><a :class="['nav-link', { active: tab === 'owners' }]" href="#" role="tab" :aria-selected="tab === 'owners'" @click.prevent="tab = 'owners'">區分所有權人</a></li>
        <li class="nav-item"><a :class="['nav-link', { active: tab === 'accounts' }]" href="#" role="tab" :aria-selected="tab === 'accounts'" @click.prevent="tab = 'accounts'">住戶帳號（{{ (detail.accounts || []).length }}）</a></li>
      </ul>

      <div v-show="tab === 'owners'" class="pt-2">
        <div class="d-flex align-items-center mb-2">
          <span class="small text-muted">持分合計 {{ totalText }}<span v-if="remaining.n" class="ml-2">尚可分配 {{ remainingText }}</span></span>
          <button v-if="canEdit" type="button" class="btn btn-sm btn-success ml-auto" @click="openOwner(null)">+ 新增</button>
        </div>
        <table class="table table-sm mb-0">
          <thead><tr><th scope="col">姓名</th><th scope="col">持分</th><th scope="col">電話</th><th scope="col">綁定帳號</th><th v-if="canEdit" scope="col"></th></tr></thead>
          <tbody>
            <tr v-if="!(detail.owners || []).length"><td colspan="5" class="text-center text-muted py-3">尚未登記區分所有權人</td></tr>
            <tr v-for="o in detail.owners" :key="o.id">
              <td>{{ o.name }}<span v-if="o.isRepresentative" class="badge badge-primary ml-1">代表人</span></td>
              <td>{{ o.share }}</td>
              <td class="text-nowrap">{{ o.phone || '—' }}</td>
              <td>{{ o.account ? o.account.account : '—' }}</td>
              <td v-if="canEdit" class="text-right text-nowrap">
                <button type="button" class="btn btn-xs btn-default mr-1" @click="openOwner(o)">編輯</button>
                <button type="button" class="btn btn-xs btn-outline-danger" @click="removeOwner(o)">移除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-show="tab === 'accounts'" class="pt-2">
        <table class="table table-sm mb-0">
          <thead><tr><th scope="col">姓名</th><th scope="col">帳號</th><th scope="col">狀態</th><th scope="col">開通時間</th><th scope="col">最後登入</th><th scope="col" class="text-right">裝置</th><th v-if="canEdit" scope="col"></th></tr></thead>
          <tbody>
            <tr v-if="!(detail.accounts || []).length"><td colspan="7" class="text-center text-muted py-3">沒有綁定這一戶的住戶帳號</td></tr>
            <tr v-for="a in detail.accounts" :key="a.userUid">
              <td>{{ a.displayName }}</td>
              <td>{{ a.account }}</td>
              <td>{{ statusLabels[a.status] || a.status }}</td>
              <td class="text-nowrap">{{ dateTime(a.activatedAt) }}</td>
              <td class="text-nowrap">{{ dateTime(a.lastLoginAt) }}</td>
              <td class="text-right">{{ a.deviceCount }}</td>
              <td v-if="canEdit" class="text-right"><button type="button" class="btn btn-xs btn-outline-danger" @click="openUnbind(a)">解除綁定</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <household-form-modal :show="formOpen" :household="detail" @close="formOpen = false" @saved="afterSave" />
    <owner-form-modal :show="owner.open" :household-uid="uid" :owner="owner.item" :owners="(detail && detail.owners) || []" @close="owner.open = false" @saved="afterSave" />

    <app-modal :show="unbind.open" title="解除綁定" @close="unbind.open = false">
      <template v-if="unbind.account">
        <p>確定要解除「{{ unbind.account.displayName }}（{{ unbind.account.account }}）」與這一戶的綁定嗎？</p>
        <ul class="small text-danger">
          <li>帳號回到「待開通」，APP 會立即登出。</li>
          <li>推播裝置會刪除；若綁定在區權人上也會一併解除。</li>
          <li>這個動作無法復原，之後需重新開通。</li>
        </ul>
        <label for="ub-reason">原因（選填）</label>
        <input id="ub-reason" v-model.trim="unbind.reason" type="text" maxlength="200" class="form-control" placeholder="例如 已搬離" />
        <div v-if="unbind.error" class="alert alert-danger py-2 mt-2 mb-0" role="alert">{{ unbind.error }}</div>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="unbind.open = false">取消</button>
        <button type="button" class="btn btn-danger" :disabled="unbind.saving" @click="submitUnbind">確認解除</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AppModal from "../AppModal.vue";
import HouseholdFormModal from "./HouseholdFormModal.vue";
import OwnerFormModal from "./OwnerFormModal.vue";
import api from "../../plugins/api";
import { TYPE_LABELS, ACCOUNT_STATUS_LABELS, sumShares, remainingShare, fractionText, ratioText } from "../../utils/households";
import { formatTaipeiDateTime } from "../../utils/datetime";

export default {
  name: "HouseholdDetailPanel",
  components: { AppModal, HouseholdFormModal, OwnerFormModal },
  props: {
    uid: { type: String, required: true },
  },
  emits: ["back", "changed"],
  data() {
    return {
      typeLabels: TYPE_LABELS,
      statusLabels: ACCOUNT_STATUS_LABELS,
      detail: null,
      error: "",
      tab: "owners",
      formOpen: false,
      owner: { open: false, item: null },
      unbind: { open: false, account: null, reason: "", error: "", saving: false },
    };
  },
  computed: {
    canEdit() {
      return this.$can("household:edit");
    },
    remaining() {
      return remainingShare((this.detail && this.detail.owners) || []);
    },
    remainingText() {
      return fractionText(this.remaining);
    },
    totalText() {
      return fractionText(sumShares((this.detail && this.detail.owners) || []));
    },
  },
  watch: {
    uid: {
      immediate: true,
      handler() {
        this.tab = "owners";
        this.load();
      },
    },
  },
  methods: {
    ratio(value) {
      return ratioText(value, "—");
    },
    dateTime(value) {
      return formatTaipeiDateTime(value, "—");
    },
    async load() {
      try {
        const res = await api.getHousehold(this.uid);
        this.detail = res.data;
        this.error = "";
      } catch (error) {
        this.detail = null;
        this.error = "讀取戶別失敗：" + api.getErrorMessage(error);
      }
    },
    afterSave(detail) {
      this.formOpen = false;
      this.owner.open = false;
      if (detail && detail.householdUid) this.detail = detail;
      else this.load();
      this.$emit("changed");
    },
    openOwner(o) {
      this.owner = { open: true, item: o };
    },
    removeOwner(o) {
      confirm(`確定要移除區分所有權人「${o.name}」嗎？`, async () => {
        try {
          const res = await api.deleteHouseholdOwner(o.id);
          if (res.data && res.data.householdUid) this.detail = res.data;
          else this.load();
          this.$emit("changed");
        } catch (error) {
          alert("移除失敗：" + api.getErrorMessage(error));
        }
      });
    },
    openUnbind(a) {
      this.unbind = { open: true, account: a, reason: "", error: "", saving: false };
    },
    async submitUnbind() {
      this.unbind.saving = true;
      try {
        const res = await api.unbindHouseholdAccount(this.uid, this.unbind.account.userUid, this.unbind.reason);
        this.unbind.open = false;
        if (res.data && res.data.householdUid) this.detail = res.data;
        else this.load();
        this.$emit("changed");
      } catch (error) {
        this.unbind.error = "解除失敗：" + api.getErrorMessage(error);
      } finally {
        this.unbind.saving = false;
      }
    },
  },
};
</script>
