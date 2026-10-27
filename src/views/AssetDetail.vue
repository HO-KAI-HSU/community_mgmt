<template>
  <div class="community-admin">
    <admin-page-header :title="asset ? `${asset.assetNo} ${asset.name}` : '資產明細'" active-label="資產設備" />

    <section class="content">
      <div class="container-fluid">
        <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</div>
        <template v-else-if="asset">
          <div class="d-flex flex-wrap align-items-center mb-3">
            <router-link to="/community/assets" class="btn btn-sm btn-default mr-3 mb-1"><i class="fas fa-arrow-left"></i> 回列表</router-link>
            <span :class="['badge mr-3 mb-1', statusBadges[asset.status] || 'badge-light']">{{ asset.statusName || statusLabels[asset.status] }}</span>
            <div class="ml-auto">
              <button v-if="asset.isEditable" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="formOpen = true">編輯</button>
              <button v-if="canLoan" type="button" class="btn btn-sm btn-default mr-1 mb-1" @click="loanOpen = true">借出</button>
              <div v-if="(asset.allowedChangeTypes || []).length" class="btn-group mr-1 mb-1">
                <button type="button" class="btn btn-sm btn-primary dropdown-toggle" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">登記異動</button>
                <div class="dropdown-menu dropdown-menu-right">
                  <a v-for="type in asset.allowedChangeTypes" :key="type" class="dropdown-item" href="#" @click.prevent="openChange(type)">
                    {{ changeTypes[type] ? changeTypes[type].label : type }}
                  </a>
                </div>
              </div>
              <button v-if="asset.isDeletable" type="button" class="btn btn-sm btn-outline-danger mb-1" @click="remove">刪除</button>
            </div>
          </div>

          <div class="row">
            <div class="col-lg-8">
              <div class="card">
                <div class="card-body">
                  <dl class="row mb-0 detail-grid">
                    <dt class="col-sm-3">類別</dt><dd class="col-sm-3">{{ asset.category ? asset.category.name : '—' }}</dd>
                    <dt class="col-sm-3">區域</dt><dd class="col-sm-3">{{ asset.area ? asset.area.name : '—' }}</dd>
                    <dt class="col-sm-3">廠牌</dt><dd class="col-sm-3">{{ asset.brand || '—' }}</dd>
                    <dt class="col-sm-3">型號</dt><dd class="col-sm-3">{{ asset.model || '—' }}</dd>
                    <dt class="col-sm-3">購置日</dt><dd class="col-sm-3">{{ asset.purchaseDate || '—' }}</dd>
                    <dt class="col-sm-3">購置金額</dt><dd class="col-sm-3">{{ money(asset.purchaseCost) }}</dd>
                    <dt class="col-sm-3">耐用年限</dt><dd class="col-sm-3">{{ asset.usefulLifeYears != null ? `${asset.usefulLifeYears} 年` : '—' }}</dd>
                    <dt class="col-sm-3">殘值率</dt><dd class="col-sm-3">{{ asset.salvageRate != null ? `${Math.round(asset.salvageRate * 1000) / 10}%` : '—' }}</dd>
                    <dt class="col-sm-3">帳面價值</dt><dd class="col-sm-3">{{ money(asset.bookValue) }}</dd>
                    <dt class="col-sm-3">資產性質</dt><dd class="col-sm-3">{{ kindLabels[asset.kind] || asset.kind }}</dd>
                    <dt class="col-sm-3">負責廠商</dt><dd class="col-sm-3">{{ asset.vendor ? asset.vendor.name : '—' }}</dd>
                    <dt class="col-sm-3">數量</dt>
                    <dd class="col-sm-3">{{ asset.quantity }}<span v-if="asset.loanedQuantity" class="text-muted">（借出 {{ asset.loanedQuantity }}）</span></dd>
                    <dt class="col-sm-3">可借用</dt><dd class="col-sm-3">{{ asset.isLoanable ? '是' : '否' }}</dd>
                    <dt class="col-sm-3">位置說明</dt><dd class="col-sm-3">{{ asset.locationNote || '—' }}</dd>
                    <dt class="col-sm-3">備註</dt><dd class="col-sm-9 text-pre-wrap">{{ asset.note || '—' }}</dd>
                  </dl>
                </div>
              </div>
            </div>
            <div class="col-lg-4">
              <div class="card">
                <div class="card-body text-center">
                  <img v-if="asset.photoUrl" :src="resolve(asset.photoUrl)" :alt="asset.name" class="asset-photo" />
                  <div v-else class="text-muted py-5"><i class="fas fa-image fa-2x"></i><div class="small mt-2">沒有照片</div></div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="(asset.activeLoans || []).length" class="card">
            <div class="card-header"><h3 class="card-title">借出中</h3></div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <thead><tr><th scope="col">借用人</th><th scope="col" class="text-right">數量</th><th scope="col">借出</th><th scope="col">期限</th><th v-if="$can('asset:edit')" scope="col"></th></tr></thead>
                <tbody>
                  <tr v-for="loan in asset.activeLoans" :key="loan.id">
                    <td>{{ loan.borrowerName }}<span v-if="loan.household" class="text-muted small ml-1">{{ loan.household.label }}</span></td>
                    <td class="text-right">{{ loan.quantity }}</td>
                    <td>{{ formatTime(loan.loanedAt) }}</td>
                    <td :class="{ 'text-danger font-weight-bold': loan.overdue }">{{ formatTime(loan.dueAt) }}<span v-if="loan.overdue">（逾期）</span></td>
                    <td v-if="$can('asset:edit')" class="text-right"><button type="button" class="btn btn-xs btn-default" @click="openReturn(loan)">歸還</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3 class="card-title">異動歷程</h3></div>
            <div class="card-body p-0">
              <table class="table table-sm mb-0">
                <thead>
                  <tr><th scope="col">時間</th><th scope="col">異動</th><th scope="col">狀態 / 區域</th><th scope="col" class="text-right">費用</th><th scope="col">原因</th><th scope="col">人員</th></tr>
                </thead>
                <tbody>
                  <tr v-if="!(asset.changes || []).length"><td colspan="6" class="text-center text-muted">沒有異動紀錄</td></tr>
                  <tr v-for="change in asset.changes" :key="change.id">
                    <td class="text-nowrap">{{ formatTime(change.createdAt) }}</td>
                    <td>{{ change.typeName || change.type }}</td>
                    <td class="small">
                      <span v-if="change.fromStatus !== change.toStatus && change.toStatus">{{ statusLabels[change.fromStatus] || change.fromStatus || '—' }} → {{ statusLabels[change.toStatus] || change.toStatus }}</span>
                      <span v-if="change.toArea" class="d-block">{{ change.fromArea ? change.fromArea.name : '—' }} → {{ change.toArea.name }}</span>
                    </td>
                    <td class="text-right">{{ change.cost != null ? money(change.cost) : '' }}</td>
                    <td class="text-pre-wrap">{{ change.reason || '' }}</td>
                    <td class="small">
                      {{ change.createdBy ? change.createdBy.displayName : '系統' }}
                      <span v-if="change.approvedBy" class="d-block text-muted">核准：{{ change.approvedBy.displayName }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </section>

    <asset-form-modal :show="formOpen" :asset="asset" @close="formOpen = false" @saved="afterSave" />
    <asset-change-modal :show="change.open" :asset="asset" :type="change.type" @close="change.open = false" @saved="afterSave" />
    <asset-loan-modal :show="loanOpen" :asset="asset" @close="loanOpen = false" @saved="afterLoanChange" />
    <loan-return-modal :show="returning.open" :loan="returning.loan" @close="returning.open = false" @saved="afterLoanChange" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AssetFormModal from "../components/assets/AssetFormModal.vue";
import AssetChangeModal from "../components/assets/AssetChangeModal.vue";
import AssetLoanModal from "../components/assets/AssetLoanModal.vue";
import LoanReturnModal from "../components/assets/LoanReturnModal.vue";
import api from "../plugins/api";
import lookupStore from "../stores/assetLookups";
import { STATUS_LABELS, STATUS_BADGES, KIND_LABELS, CHANGE_TYPES, formatMoney } from "../utils/assets";
import { formatTaipeiDateTime } from "../utils/datetime";

export default {
  name: "AssetDetail",
  components: { AdminPageHeader, AssetFormModal, AssetChangeModal, AssetLoanModal, LoanReturnModal },
  data() {
    return {
      statusLabels: STATUS_LABELS,
      statusBadges: STATUS_BADGES,
      kindLabels: KIND_LABELS,
      changeTypes: CHANGE_TYPES,
      asset: null,
      loadError: "",
      formOpen: false,
      loanOpen: false,
      change: { open: false, type: "" },
      returning: { open: false, loan: null },
    };
  },
  computed: {
    canLoan() {
      const a = this.asset;
      return !!a && this.$can("asset:edit") && a.isLoanable && ["in_stock", "in_use", "loaned"].includes(a.status) && a.quantity - (a.loanedQuantity || 0) > 0;
    },
  },
  watch: {
    "$route.params.uid"() {
      this.load();
    },
  },
  created() {
    lookupStore.load();
    this.load();
  },
  methods: {
    resolve(url) {
      return api.resolveUrl(url);
    },
    money(value) {
      return formatMoney(value);
    },
    formatTime(value) {
      return formatTaipeiDateTime(value, "—");
    },
    async load() {
      try {
        const res = await api.getAsset(this.$route.params.uid);
        this.asset = res.data;
        this.loadError = "";
      } catch (error) {
        this.loadError = "讀取資產失敗：" + api.getErrorMessage(error);
      }
    },
    openChange(type) {
      this.change = { open: true, type };
    },
    openReturn(loan) {
      // Loans listed in the asset detail don't repeat the asset.
      this.returning = { open: true, loan: { ...loan, asset: loan.asset || { assetNo: this.asset.assetNo, name: this.asset.name } } };
    },
    afterSave(detail) {
      this.formOpen = false;
      this.change.open = false;
      if (detail && detail.assetUid) {
        this.asset = detail.changes ? detail : { ...this.asset, ...detail };
      }
      this.load();
    },
    afterLoanChange() {
      this.loanOpen = false;
      this.returning.open = false;
      this.load();
    },
    remove() {
      confirm(`確定要刪除「${this.asset.assetNo} ${this.asset.name}」嗎？只限登錄錯誤的資產。`, async () => {
        try {
          await api.deleteAsset(this.asset.assetUid);
          this.$router.replace("/community/assets");
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
          this.load();
        }
      });
    },
  },
};
</script>

<style scoped>
.asset-photo {
  max-width: 100%;
  max-height: 260px;
  border-radius: 4px;
}
.detail-grid dt {
  font-weight: 600;
  color: #6c757d;
}
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
