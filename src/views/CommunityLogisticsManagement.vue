<template>
  <div class="community-admin">
    <admin-page-header
      title="郵務管理"
      active-label="郵務管理"
      description="處理包裹到件、通知住戶、領件與退回流程的後台畫面原型。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-success card-outline card-outline-tabs">
          <div class="card-header p-0 border-bottom-0 d-flex align-items-center">
            <ul class="nav nav-tabs" role="tablist">
              <li v-for="t in tabs" :key="t.key" class="nav-item">
                <a :class="['nav-link', { active: tab === t.key }]" href="#" role="tab" :aria-selected="tab === t.key" @click.prevent="switchTab(t.key)">{{ t.label }}</a>
              </li>
            </ul>
            <span v-if="$can('logistics:edit')" class="ml-auto mr-2">
              <button type="button" class="btn btn-default btn-sm mr-1" @click="batchOpen = true">批次登記</button>
              <button type="button" class="btn btn-success btn-sm" @click="openLogisticsCrud('create')">新增郵務</button>
            </span>
          </div>
          <div class="card-body">
            <logistics-report-tab v-if="tab === 'report'" />
            <template v-else>
              <form class="form-row align-items-end" @submit.prevent="searchLogistics">
                <div class="col-md-2 mb-2">
                  <label for="lg-temperature" class="small text-muted mb-1">溫層</label>
                  <select id="lg-temperature" v-model="searchTemperature" class="form-control form-control-sm" @change="searchLogistics">
                    <option value="">全部</option>
                    <option v-for="(label, value) in temperatureLabels" :key="value" :value="value">{{ label }}</option>
                  </select>
                </div>
                <div v-if="tabStatusOptions.length > 1" class="col-md-2 mb-2">
                  <label for="lg-status" class="small text-muted mb-1">狀態</label>
                  <select id="lg-status" v-model="searchStatus" class="form-control form-control-sm" @change="searchLogistics">
                    <option value="">全部</option>
                    <option v-for="value in tabStatusOptions" :key="value" :value="value">{{ statusLabels[value] }}</option>
                  </select>
                </div>
                <div class="col-md-4 mb-2">
                  <label for="lg-keyword" class="small text-muted mb-1">關鍵字</label>
                  <div class="input-group input-group-sm">
                    <input id="lg-keyword" v-model.trim="searchKeyword" type="search" class="form-control" placeholder="流水號、單號、物品、收件人、戶別" />
                    <div class="input-group-append"><button type="submit" class="btn btn-default">查詢</button></div>
                  </div>
                </div>
                <div class="col mb-2 text-right">
                  <button type="button" class="btn btn-default btn-sm" @click="fetchLogisticsList">重新整理</button>
                </div>
              </form>

              <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
              <div v-if="actionMessage" :class="['alert', 'py-2', actionMessage.ok ? 'alert-success' : 'alert-warning']" role="status">{{ actionMessage.text }}</div>

              <div class="table-responsive">
                <table class="table table-hover table-sm mb-2">
                  <thead>
                    <tr>
                      <th scope="col">流水號</th>
                      <th scope="col">戶別／收件人</th>
                      <th scope="col">類別</th>
                      <th scope="col">物品／物流</th>
                      <th scope="col">位置</th>
                      <th scope="col">到件</th>
                      <th v-if="tab === 'waiting'" scope="col" class="text-right">提醒</th>
                      <th v-if="tab === 'returns'" scope="col">退件物流</th>
                      <th scope="col">狀態</th>
                      <th scope="col" class="text-right">功能</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="!logisticsItems.length">
                      <td colspan="10" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '沒有包裹' }}</td>
                    </tr>
                    <tr v-for="item in logisticsItems" :key="item.uid" :data-parcel="item.uid">
                      <td class="text-nowrap">{{ item.serialNo || '—' }}</td>
                      <td>
                        {{ item.householdLabel }}
                        <div v-if="item.recipientName" class="small text-muted">{{ item.recipientName }}</div>
                      </td>
                      <td>
                        {{ item.type }}
                        <span v-if="item.temperature && item.temperature !== 'normal'" :class="['badge', 'ml-1', temperatureBadges[item.temperature]]">{{ temperatureLabels[item.temperature] }}</span>
                      </td>
                      <td>
                        <strong class="d-block">{{ item.itemName }}</strong>
                        <span class="text-muted text-sm">{{ item.vendor }} / {{ item.trackingNumber }}</span>
                        <span v-if="item.images.length" class="text-muted text-sm ml-1" :title="`${item.images.length} 張圖片`"><i class="fas fa-image"></i> {{ item.images.length }}</span>
                      </td>
                      <td>{{ item.storageLocation || '—' }}</td>
                      <td class="text-nowrap">
                        <div>{{ displayTime(item.arrivedAt) }}</div>
                        <span v-if="item.waitingText" :class="['text-sm', item.rawStatus === 'overdue' ? 'text-danger font-weight-bold' : 'text-muted']">{{ item.waitingText }}</span>
                      </td>
                      <td v-if="tab === 'waiting'" class="text-right" :title="item.lastRemindedAt ? `最後提醒 ${displayTime(item.lastRemindedAt)}` : ''">{{ item.reminderCount }}</td>
                      <td v-if="tab === 'returns'" class="small">
                        <template v-if="item.returnCarrier">{{ item.returnCarrier }}<span v-if="item.returnTrackingNumber"> / {{ item.returnTrackingNumber }}</span></template>
                        <span v-else class="text-muted">未登記</span>
                        <div v-if="item.returnedAt" class="text-muted">退回 {{ displayTime(item.returnedAt) }}</div>
                      </td>
                      <td><span :class="['badge', item.statusBadge]">{{ item.statusText }}</span></td>
                      <td class="table-actions text-right text-nowrap">
                        <button type="button" class="btn btn-default btn-sm" @click="viewLogistics(item)">查看</button>
                        <template v-if="$can('logistics:edit')">
                          <template v-if="isWaiting(item.rawStatus)">
                            <button type="button" class="btn btn-success btn-sm" @click="pickupLogistics(item)">簽收</button>
                            <button type="button" class="btn btn-warning btn-sm" @click="returnLogistics(item)">退件</button>
                            <button type="button" class="btn btn-outline-primary btn-sm" @click="remind(item)">提醒</button>
                          </template>
                          <template v-if="item.rawStatus === 'return-requested'">
                            <button type="button" class="btn btn-outline-secondary btn-sm" @click="openReturnRegister(item)">登記退件資料</button>
                            <button type="button" class="btn btn-dark btn-sm" @click="openReturned(item)">已退回物流</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm" @click="cancelReturn(item)">取消退件</button>
                          </template>
                          <button v-if="item.rawStatus !== 'returned'" type="button" class="btn btn-default btn-sm" @click="openLogisticsCrud('edit', item)">編輯</button>
                        </template>
                        <button v-if="item.rawStatus === 'pick-up'" type="button" class="btn btn-default btn-sm" @click="openSignature(item)">簽名</button>
                        <button v-if="$can('logistics:edit')" type="button" class="btn btn-default btn-sm" @click="openLogisticsCrud('delete', item)">刪除</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="fetchLogisticsList" />
            </template>
          </div>
        </div>

        <crud-design-panel
          :can-edit="$can('logistics:edit')"
          ref="logisticsCrudPanel"
          title="郵務登記與修改"
          entity-label="郵務"
          row-key="uid"
          label-key="itemName"
          :fields="logisticsCrudFields"
          :items="logisticsItems"
          :upload-files="uploadLogisticsImages"
          @create="createLogistics"
          @update="updateLogistics"
          @remove="removeLogistics"
        />
      </div>
    </section>

    <app-modal :show="!!selectedLogistics" title="包裹明細" size="lg" @close="selectedLogistics = null">
      <dl v-if="selectedLogistics" class="row small mb-0" data-test="parcel-detail">
        <dt class="col-sm-2">流水號</dt><dd class="col-sm-4">{{ selectedLogistics.serialNo || '—' }}</dd>
        <dt class="col-sm-2">狀態</dt><dd class="col-sm-4">{{ selectedLogistics.statusText }}<span v-if="selectedLogistics.waitingText">（{{ selectedLogistics.waitingText }}）</span></dd>
        <dt class="col-sm-2">戶別</dt><dd class="col-sm-4">{{ selectedLogistics.householdLabel }}</dd>
        <dt class="col-sm-2">收件人</dt><dd class="col-sm-4">{{ selectedLogistics.recipientName || '—' }}</dd>
        <dt class="col-sm-2">類別</dt><dd class="col-sm-4">{{ selectedLogistics.type }}・{{ temperatureLabels[selectedLogistics.temperature] || '常溫' }}</dd>
        <dt class="col-sm-2">擺放位置</dt><dd class="col-sm-4">{{ selectedLogistics.storageLocation || '—' }}</dd>
        <dt class="col-sm-2">物品</dt><dd class="col-sm-4">{{ selectedLogistics.itemName }}</dd>
        <dt class="col-sm-2">物流</dt><dd class="col-sm-4">{{ selectedLogistics.vendor }} / {{ selectedLogistics.trackingNumber }}</dd>
        <dt class="col-sm-2">到件</dt><dd class="col-sm-4">{{ displayTime(selectedLogistics.arrivedAt) }}</dd>
        <dt class="col-sm-2">再通知</dt><dd class="col-sm-4">{{ selectedLogistics.reminderCount }} 次<span v-if="selectedLogistics.lastRemindedAt">（最後 {{ displayTime(selectedLogistics.lastRemindedAt) }}）</span></dd>
        <template v-if="selectedLogistics.returnCarrier || selectedLogistics.returnedAt">
          <dt class="col-sm-2">退件物流</dt>
          <dd class="col-sm-4">{{ selectedLogistics.returnCarrier || '—' }}<span v-if="selectedLogistics.returnTrackingNumber"> / {{ selectedLogistics.returnTrackingNumber }}</span></dd>
          <dt class="col-sm-2">退回時間</dt><dd class="col-sm-4">{{ displayTime(selectedLogistics.returnedAt) }}</dd>
        </template>
        <dt class="col-sm-2">圖片</dt><dd class="col-sm-10">{{ selectedLogistics.images.length }} 張</dd>
        <dt class="col-sm-2">備註</dt><dd class="col-sm-10 note-text">{{ selectedLogistics.note || '—' }}</dd>
      </dl>
      <template #footer>
        <button type="button" class="btn btn-default" @click="selectedLogistics = null">關閉</button>
      </template>
    </app-modal>

    <app-modal :show="returnRegister.open" title="登記退件資料" @close="returnRegister.open = false">
      <form id="return-register-form" novalidate @submit.prevent="submitReturnRegister">
        <p v-if="returnRegister.item" class="mb-3"><strong>{{ returnRegister.item.itemName }}</strong>（{{ returnRegister.item.householdLabel }}）</p>
        <div class="form-group">
          <label for="rr-carrier">物流公司 <span class="text-danger">*</span></label>
          <input id="rr-carrier" v-model.trim="returnRegister.form.carrier" type="text" maxlength="30" class="form-control" :class="{ 'is-invalid': returnRegister.errors.carrier }" />
          <div v-if="returnRegister.errors.carrier" class="invalid-feedback">{{ returnRegister.errors.carrier }}</div>
        </div>
        <div class="form-group">
          <label for="rr-tracking">退件單號</label>
          <input id="rr-tracking" v-model.trim="returnRegister.form.trackingNumber" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': returnRegister.errors.trackingNumber }" />
          <div v-if="returnRegister.errors.trackingNumber" class="invalid-feedback">{{ returnRegister.errors.trackingNumber }}</div>
        </div>
        <div class="form-group mb-0">
          <label for="rr-note">備註</label>
          <input id="rr-note" v-model.trim="returnRegister.form.note" type="text" maxlength="200" class="form-control" />
        </div>
        <div v-if="returnRegister.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ returnRegister.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="returnRegister.open = false">取消</button>
        <button type="submit" form="return-register-form" class="btn btn-primary" :disabled="returnRegister.saving">儲存</button>
      </template>
    </app-modal>

    <app-modal :show="returned.open" title="已退回物流" @close="returned.open = false">
      <form id="returned-form" novalidate @submit.prevent="submitReturned">
        <p v-if="returned.item" class="mb-2"><strong>{{ returned.item.itemName }}</strong>（{{ returned.item.householdLabel }}）</p>
        <p v-if="returned.item && !returned.item.returnCarrier" class="small text-warning">還沒登記退件物流與單號，也可以直接完成。</p>
        <label for="rt-note">備註</label>
        <input id="rt-note" v-model.trim="returned.note" type="text" maxlength="200" class="form-control" />
        <small class="form-text text-muted">確認後會通知該戶「包裹已退回物流」。</small>
        <div v-if="returned.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ returned.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="returned.open = false">取消</button>
        <button type="submit" form="returned-form" class="btn btn-dark" :disabled="returned.saving">確認已退回</button>
      </template>
    </app-modal>

    <logistics-batch-modal :show="batchOpen" :types="logisticsTypes" @close="batchOpen = false" @saved="afterBatch" />

    <app-modal :show="pickup.open" title="包裹簽收" @close="pickup.open = false">
      <form id="pickup-form" novalidate @submit.prevent="submitPickup">
        <p v-if="pickup.item" class="mb-3">
          <strong>{{ pickup.item.itemName }}</strong>（{{ pickup.item.householdUid }}）
        </p>
        <div class="form-group">
          <label for="pickup-by">取件人 <span class="text-danger">*</span></label>
          <input id="pickup-by" v-model.trim="pickup.pickedupBy" type="text" maxlength="50" class="form-control" :class="{ 'is-invalid': pickup.errors.pickedupBy }" />
          <div v-if="pickup.errors.pickedupBy" class="invalid-feedback">{{ pickup.errors.pickedupBy }}</div>
        </div>
        <div class="form-group mb-0">
          <span class="d-block mb-1">取件人簽名 <span class="text-danger">*</span></span>
          <signature-pad v-if="pickup.open" ref="signaturePad" />
          <div v-if="pickup.errors.signature" class="invalid-feedback d-block">{{ pickup.errors.signature }}</div>
        </div>
        <div v-if="pickup.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ pickup.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="pickup.open = false">取消</button>
        <button type="submit" form="pickup-form" class="btn btn-success" :disabled="pickup.saving">確認簽收</button>
      </template>
    </app-modal>

    <app-modal :show="signature.open" title="簽收紀錄" @close="signature.open = false">
      <p v-if="signature.item" class="mb-2">
        <strong>{{ signature.item.itemName }}</strong>（{{ signature.item.householdUid }}）
      </p>
      <div v-if="signature.error" class="alert alert-danger py-2" role="alert">{{ signature.error }}</div>
      <div v-else-if="signature.loading" class="text-muted">讀取中…</div>
      <template v-else-if="signature.detail">
        <p class="mb-2">取件人：{{ signature.detail.pickedupBy || '—' }}</p>
        <img v-if="signature.detail.signatureUrl" :src="resolveUrl(signature.detail.signatureUrl)" alt="取件人簽名" class="signature-image" />
        <p v-else class="text-muted mb-0">沒有簽名紀錄（可能是 APP 掃碼取件或舊資料）。</p>
      </template>
      <template #footer>
        <button type="button" class="btn btn-default" @click="signature.open = false">關閉</button>
      </template>
    </app-modal>

    <app-modal :show="returning.open" title="登記退件" @close="returning.open = false">
      <form id="return-form" novalidate @submit.prevent="submitReturn">
        <p v-if="returning.item" class="mb-3">
          <strong>{{ returning.item.itemName }}</strong>（{{ returning.item.householdUid }}）
        </p>
        <label for="return-reason">退件原因 <span class="text-danger">*</span></label>
        <textarea id="return-reason" v-model.trim="returning.reason" rows="3" maxlength="500" class="form-control" :class="{ 'is-invalid': returning.errors.reason }"></textarea>
        <div v-if="returning.errors.reason" class="invalid-feedback">{{ returning.errors.reason }}</div>
        <small v-else class="form-text text-muted">原因會附加在備註，並通知該戶。</small>
        <div v-if="returning.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ returning.error }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="returning.open = false">取消</button>
        <button type="submit" form="return-form" class="btn btn-warning" :disabled="returning.saving">確認退件</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import CrudDesignPanel from "../components/CrudDesignPanel.vue";
import AdminPagination from "../components/AdminPagination.vue";
import AppModal from "../components/AppModal.vue";
import SignaturePad from "../components/SignaturePad.vue";
import LogisticsReportTab from "../components/logistics/LogisticsReportTab.vue";
import LogisticsBatchModal from "../components/logistics/LogisticsBatchModal.vue";
import { toTaipeiInputValue, taipeiInputToUtcIso } from "../utils/datetime";
import {
  STATUS_LABELS,
  STATUS_BADGES,
  TEMPERATURE_LABELS,
  TEMPERATURE_BADGES,
  TAB_STATUSES,
  isWaiting,
  waitingText,
  returnRegisterErrors,
} from "../utils/logistics";
import api from "../plugins/api";

// Tabs from wireframe 6.4 (寄放物品 is a later stage).
const TABS = [
  { key: "waiting", label: "未領取" },
  { key: "picked", label: "已領取" },
  { key: "returns", label: "退件" },
  { key: "report", label: "報表" },
];

function readLogisticsImageField(file, keys) {
  const normalizedKeyMap = Object.keys(file || {}).reduce((result, key) => {
    result[key.toLowerCase()] = key;
    return result;
  }, {});

  for (const key of keys) {
    const originalKey = normalizedKeyMap[key.toLowerCase()];
    if (!originalKey) {
      continue;
    }
    const value = file[originalKey];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }

  return undefined;
}

function buildLogisticsImagePayload(entries) {
  const mappedEntries = (Array.isArray(entries) ? entries : [])
    .map((entry) => {
      if (!entry || typeof entry !== 'object') {
        return null;
      }
      const picUrl = readLogisticsImageField(entry, ['picUrl', 'fileUrl', 'url']);
      const picPath = readLogisticsImageField(entry, ['picPath', 'filePath', 'path']);
      const fileName = readLogisticsImageField(entry, ['fileName', 'name', 'originalName'])
        || getLogisticsImageNameFromUrl(picUrl || picPath);
      if (!fileName && !picUrl && !picPath) {
        return null;
      }
      const result = { type: entry.type || 'file' };
      if (fileName) {
        result.fileName = fileName;
      }
      if (picUrl) {
        result.picUrl = picUrl;
      }
      if (picPath) {
        result.picPath = picPath;
      }
      if (entry.id !== undefined && entry.id !== null) {
        result.id = entry.id;
      }
      if (entry.logisticUid !== undefined && entry.logisticUid !== null) {
        result.logisticUid = entry.logisticUid;
      }
      if (entry.isActive !== undefined && entry.isActive !== null) {
        result.isActive = entry.isActive;
      }
      if (entry.id !== undefined && entry.id !== null && Number.isFinite(Number(entry.seqNumber))) {
        result.seqNumber = Number(entry.seqNumber);
      }
      return result;
    })
    .filter(Boolean);

  const existingSequenceNumbers = mappedEntries
    .filter((entry) => entry.id !== undefined && entry.seqNumber !== undefined)
    .map((entry) => entry.seqNumber);
  let nextSequenceNumber = existingSequenceNumbers.length
    ? Math.max(...existingSequenceNumbers) + 1
    : 1;

  return mappedEntries.map((entry) => {
    if (entry.seqNumber !== undefined) {
      return entry;
    }
    return {
      ...entry,
      seqNumber: nextSequenceNumber++,
    };
  });
}

function getLogisticsImageNameFromUrl(value) {
  if (!value) {
    return '';
  }
  const parts = String(value).split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || '';
}

// The legacy POST/PATCH still need status; the form edits it as a label.
const logisticsStatusTextMap = STATUS_LABELS;

const logisticsTextStatusMap = Object.keys(logisticsStatusTextMap).reduce((result, rawStatus) => {
  result[logisticsStatusTextMap[rawStatus]] = rawStatus;
  return result;
}, {});

const temperatureByLabel = Object.keys(TEMPERATURE_LABELS).reduce((result, key) => {
  result[TEMPERATURE_LABELS[key]] = key;
  return result;
}, {});

export default {
  name: "CommunityLogisticsManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
    AdminPagination,
    AppModal,
    SignaturePad,
    LogisticsReportTab,
    LogisticsBatchModal,
  },
  data() {
    return {
      tabs: TABS,
      tab: "waiting",
      statusLabels: STATUS_LABELS,
      temperatureLabels: TEMPERATURE_LABELS,
      temperatureBadges: TEMPERATURE_BADGES,
      loading: false,
      listError: "",
      actionMessage: null,
      batchOpen: false,
      logisticsTypes: [],
      returnRegister: { open: false, item: null, form: {}, errors: {}, error: "", saving: false },
      returned: { open: false, item: null, note: "", error: "", saving: false },
      searchTemperature: "",
      page: 1,
      pageSize: 20,
      total: 0,
      pickup: { open: false, item: null, pickedupBy: "", errors: {}, error: "", saving: false },
      returning: { open: false, item: null, reason: "", errors: {}, error: "", saving: false },
      signature: { open: false, item: null, detail: null, loading: false, error: "" },
      logisticsItems: [],
      selectedLogistics: null,
      searchStatus: "",
      searchKeyword: "",
      logisticsCrudFields: [
        { key: "householdUid", label: "戶別", required: true },
        { key: "recipientName", label: "收件人", required: false },
        // Options come from GET logistics/types.
        { key: "type", label: "類型", type: "select", required: true, options: [], default: "一般包裹" },
        {
          key: "temperatureText",
          label: "溫層",
          type: "select",
          required: true,
          options: Object.values(TEMPERATURE_LABELS),
          default: TEMPERATURE_LABELS.normal,
        },
        { key: "storageLocation", label: "擺放位置", required: false },
        { key: "itemName", label: "品項名稱", required: true },
        { key: "vendor", label: "物流業者/寄件人", required: false },
        { key: "trackingNumber", label: "物流條碼", required: false },
        { key: "address", label: "地址", required: false },
        {
          key: "statusText",
          label: "狀態",
          type: "select",
          required: true,
          options: Object.values(logisticsStatusTextMap),
          default: "待領取",
        },
        {
          key: "notifyText",
          label: "是否已推播",
          type: "select",
          required: true,
          options: ["已推播", "未推播"],
          default: "未推播",
        },
        { key: "arrivedAt", label: "送達時間", type: "datetime-local", required: false },
        { key: "deadlineAt", label: "領取截止時間", type: "datetime-local", required: false },
        {
          key: "images",
          label: "郵務圖片",
          type: "fileupload",
          required: true,
          fullWidth: true,
          placeholder: "最多 3 張，可拖曳或點選上傳",
          accept: "image/*",
          multiple: true,
          maxFiles: 3,
        },
        { key: "note", label: "備註", type: "textarea", required: false },
      ],
    };
  },
  computed: {
    // Status choices inside the current tab.
    tabStatusOptions() {
      return (TAB_STATUSES[this.tab] || "").split(",").filter(Boolean);
    },
  },
  watch: {
    "$route.query.tab": {
      immediate: true,
      handler(tab) {
        this.tab = TABS.some((t) => t.key === tab) ? tab : "waiting";
        this.searchStatus = "";
        this.page = 1;
        if (this.tab !== "report") this.fetchLogisticsList();
      },
    },
  },
  created() {
    this.loadTypes();
  },
  methods: {
    isWaiting,
    async loadTypes() {
      try {
        const res = await api.getLogisticsTypes();
        const types = Array.isArray(res.data) ? res.data : [];
        const field = this.logisticsCrudFields.find((f) => f.key === "type");
        if (field) field.options = types;
        this.logisticsTypes = types;
      } catch (error) {
        this.logisticsTypes = [];
      }
    },
    switchTab(tab) {
      this.$router.replace({ query: tab === "waiting" ? {} : { tab } });
    },
    extractList(res) {
      if (!res) return [];
      if (Array.isArray(res.data)) return res.data;
      if (res.data && Array.isArray(res.data.data)) return res.data.data;
      if (res.data && Array.isArray(res.data.items)) return res.data.items;
      if (Array.isArray(res.items)) return res.items;
      return [];
    },
    async fetchLogisticsList() {
      if (this.tab === "report") return;
      this.loading = true;
      try {
        const params = {
          page: this.page,
          pageSize: this.pageSize,
          status: this.searchStatus || TAB_STATUSES[this.tab],
        };
        if (this.searchTemperature) {
          params.temperature = this.searchTemperature;
        }
        if (this.searchKeyword) {
          params.keyword = this.searchKeyword;
        }
        const res = await api.getAdminLogistics(params);
        const items = this.extractList(res);
        this.logisticsItems = items.map((item) => this.apiToLogisticsItem(item));
        this.total = res && res.meta && Number.isFinite(res.meta.total) ? res.meta.total : items.length;
        this.listError = "";
      } catch (error) {
        this.logisticsItems = [];
        this.total = 0;
        this.listError = "讀取郵務失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    searchLogistics() {
      this.page = 1;
      this.fetchLogisticsList();
    },
    viewLogistics(item) {
      this.selectedLogistics = item;
    },
    openLogisticsCrud(mode, item) {
      const panel = this.$refs.logisticsCrudPanel;
      if (!panel) {
        return;
      }
      if (mode === "create") {
        panel.openCreate();
        return;
      }
      if (mode === "edit") {
        panel.openEdit(item);
        return;
      }
      if (mode === "delete") {
        panel.openDelete(item);
        return;
      }
      panel.openView(item);
    },
    async createLogistics(payload) {
      try {
        const res = await api.createAdminLogistic(this.toLogisticsApiPayload(payload));
        const created = this.apiToLogisticsItem(res.data || payload);
        this.logisticsItems.unshift(created);
        this.$nextTick(() => {
          this.openLogisticsCrud("view", created);
        });
      } catch (error) {
        alert('新增郵務失敗：' + api.getErrorMessage(error));
      }
    },
    async updateLogistics({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.logisticsItems.findIndex((item) => item.uid === original.uid);
      if (index === -1) {
        return;
      }
      try {
        const res = await api.updateAdminLogistic(original.uid, this.toLogisticsApiPayload(payload, original.uid));
        this.logisticsItems.splice(index, 1, this.apiToLogisticsItem(res.data || payload));
      } catch (error) {
        alert('更新郵務失敗：' + api.getErrorMessage(error));
      }
    },
    async removeLogistics(target) {
      const index = this.logisticsItems.findIndex((item) => item.uid === target.uid);
      if (index === -1) {
        return;
      }
      try {
        await api.deleteAdminLogistic(target.uid);
        this.logisticsItems.splice(index, 1);
        if (this.selectedLogistics && this.selectedLogistics.uid === target.uid) {
          this.selectedLogistics = null;
        }
      } catch (error) {
        alert('刪除郵務失敗：' + api.getErrorMessage(error));
      }
    },
    // "2026-10-27T10:30" (Taiwan) -> "2026-10-27 10:30"
    displayTime(value) {
      return value && value !== "-" ? String(value).replace("T", " ") : "-";
    },
    pickupLogistics(item) {
      this.pickup = { open: true, item, pickedupBy: "", errors: {}, error: "", saving: false };
    },
    async submitPickup() {
      const pad = this.$refs.signaturePad;
      const errors = {};
      if (!this.pickup.pickedupBy) {
        errors.pickedupBy = "請輸入取件人";
      }
      if (!pad || pad.isEmpty()) {
        errors.signature = "請取件人簽名";
      }
      this.pickup.errors = errors;
      if (Object.keys(errors).length) {
        return;
      }
      this.pickup.saving = true;
      this.pickup.error = "";
      try {
        const signature = await pad.toBlob();
        await api.pickupLogistic(this.pickup.item.uid, this.pickup.pickedupBy, signature);
        this.pickup.open = false;
        await this.fetchLogisticsList();
      } catch (error) {
        this.pickup.errors = api.getFieldErrors(error);
        this.pickup.error = "簽收失敗：" + api.getErrorMessage(error);
      } finally {
        this.pickup.saving = false;
      }
    },
    resolveUrl(url) {
      return api.resolveUrl(url);
    },
    async runAction(action, okText) {
      this.actionMessage = null;
      try {
        await action();
        this.actionMessage = { ok: true, text: okText };
      } catch (error) {
        this.actionMessage = { ok: false, text: api.getErrorMessage(error) };
      }
      await this.fetchLogisticsList();
    },
    remind(item) {
      if (!confirm(`立即通知 ${item.householdLabel} 領取「${item.itemName}」？`)) return;
      this.runAction(() => api.remindLogistic(item.uid), `已通知 ${item.householdLabel}`);
    },
    cancelReturn(item) {
      if (!confirm(`取消「${item.itemName}」的退件？包裹會回到待領取。`)) return;
      this.runAction(() => api.cancelLogisticReturn(item.uid), "已取消退件");
    },
    openReturnRegister(item) {
      const form = { carrier: item.returnCarrier || item.vendor || "", trackingNumber: item.returnTrackingNumber || "", note: "" };
      if (form.carrier === "-") form.carrier = "";
      this.returnRegister = { open: true, item, form, errors: {}, error: "", saving: false };
    },
    async submitReturnRegister() {
      const r = this.returnRegister;
      r.errors = returnRegisterErrors(r.form);
      if (Object.keys(r.errors).length) return;
      r.saving = true;
      r.error = "";
      try {
        await api.registerLogisticReturn(r.item.uid, {
          carrier: r.form.carrier,
          trackingNumber: r.form.trackingNumber || null,
          note: r.form.note || null,
        });
        r.open = false;
        await this.fetchLogisticsList();
      } catch (error) {
        r.errors = api.getFieldErrors(error);
        r.error = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        r.saving = false;
      }
    },
    openReturned(item) {
      this.returned = { open: true, item, note: "", error: "", saving: false };
    },
    async submitReturned() {
      const r = this.returned;
      r.saving = true;
      r.error = "";
      try {
        await api.markLogisticReturned(r.item.uid, r.note);
        r.open = false;
        await this.fetchLogisticsList();
      } catch (error) {
        r.error = api.getErrorMessage(error);
      } finally {
        r.saving = false;
      }
    },
    afterBatch() {
      this.fetchLogisticsList();
    },
    // The signature URL is short-lived, so it's read from the detail when opened.
    async openSignature(item) {
      this.signature = { open: true, item, detail: null, loading: true, error: "" };
      try {
        const res = await api.getAdminLogistic(item.uid);
        this.signature.detail = res.data || {};
      } catch (error) {
        this.signature.error = "讀取簽收紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.signature.loading = false;
      }
    },
    returnLogistics(item) {
      this.returning = { open: true, item, reason: "", errors: {}, error: "", saving: false };
    },
    async submitReturn() {
      if (!this.returning.reason) {
        this.returning.errors = { reason: "請輸入退件原因" };
        return;
      }
      this.returning.saving = true;
      this.returning.error = "";
      try {
        await api.returnLogistic(this.returning.item.uid, this.returning.reason);
        this.returning.open = false;
        await this.fetchLogisticsList();
      } catch (error) {
        this.returning.errors = api.getFieldErrors(error);
        this.returning.error = "退件失敗：" + api.getErrorMessage(error);
      } finally {
        this.returning.saving = false;
      }
    },
    apiToLogisticsItem(item) {
      const rawStatus = item.status || "arrival";
      const statusText = logisticsStatusTextMap[rawStatus] || rawStatus;
      const notifyText = item.isNotify ? "已推播" : "未推播";
      const images = (item.pics || item.images || [])
        .map((file) => {
          const picUrl = readLogisticsImageField(file, ['picUrl', 'fileUrl', 'url']) || "";
          const picPath = readLogisticsImageField(file, ['picPath', 'filePath', 'path']) || "";
          const fileName = readLogisticsImageField(file, ['fileName', 'name']) || this.getLogisticsImageLabel({
            picUrl,
            picPath,
          });

          return {
            id: file.id,
            logisticUid: file.logisticUid,
            seqNumber: file.seqNumber,
            name: fileName,
            fileName,
            fileUrl: picUrl,
            filePath: picPath,
            picUrl,
            picPath,
            type: file.type || 'file',
            isActive: file.isActive,
            uploaded: true,
          };
        })
        .filter((file) => file.picUrl || file.fileUrl || file.fileName)
        .sort((left, right) => {
          const leftSeq = Number.isFinite(Number(left.seqNumber)) ? Number(left.seqNumber) : 0;
          const rightSeq = Number.isFinite(Number(right.seqNumber)) ? Number(right.seqNumber) : 0;
          return leftSeq - rightSeq;
        });
      const temperature = item.temperature || "normal";
      return {
        uid: item.uid || item.uId,
        householdUid: item.householdUid,
        householdLabel: item.householdLabel || (item.household && item.household.label) || item.householdUid,
        serialNo: item.serialNo || "",
        recipientName: item.recipientName || "",
        storageLocation: item.storageLocation || "",
        temperature,
        temperatureText: TEMPERATURE_LABELS[temperature] || TEMPERATURE_LABELS.normal,
        waitingDays: item.waitingDays,
        waitingText: waitingText(item),
        reminderCount: item.reminderCount || 0,
        lastRemindedAt: item.lastRemindedAt ? toTaipeiInputValue(item.lastRemindedAt) : "",
        returnCarrier: item.returnCarrier || "",
        returnTrackingNumber: item.returnTrackingNumber || "",
        returnedAt: item.returnedAt ? toTaipeiInputValue(item.returnedAt) : "",
        type: item.type || item.logisticsType || "一般包裹",
        vendor: item.logisticsSender || item.vendor || "-",
        itemName: item.logisticsThingsName || item.itemName || "未命名包裹",
        trackingNumber: item.trackingNumber || "-",
        address: item.address || "",
        note: item.note || "",
        arrivedAt: toTaipeiInputValue(item.arrivedAt || item.createdAt) || "-",
        deadlineAt: toTaipeiInputValue(item.pickupDeadlineAt || item.deadlineAt) || "-",
        rawStatus,
        statusText,
        statusBadge: STATUS_BADGES[rawStatus] || "badge-secondary",
        notifyText,
        images,
      };
    },
    async uploadLogisticsImages(files) {
      if (!files || !files.length) {
        return [];
      }
      const response = await api.uploadLogisticsImages(files);
      return response && response.data !== undefined ? response.data : response;
    },
    toLogisticsApiPayload(payload, fixedUid) {
      const orderedImages = Array.isArray(payload.images)
        ? [...payload.images].sort((left, right) => {
            const leftSeq = Number.isFinite(Number(left && left.seqNumber)) ? Number(left.seqNumber) : Number.MAX_SAFE_INTEGER;
            const rightSeq = Number.isFinite(Number(right && right.seqNumber)) ? Number(right.seqNumber) : Number.MAX_SAFE_INTEGER;
            return leftSeq - rightSeq;
          })
        : [];
      const pics = buildLogisticsImagePayload(orderedImages);
      return {
        uid: fixedUid || payload.uid || undefined,
        logisticsType: payload.type,
        householdUid: payload.householdUid,
        recipientName: payload.recipientName || "",
        storageLocation: payload.storageLocation || "",
        temperature: temperatureByLabel[payload.temperatureText] || "normal",
        address: payload.address || "",
        logisticsThingsName: payload.itemName,
        logisticsSender: payload.vendor || "",
        isNotify: payload.notifyText === "已推播",
        status: logisticsTextStatusMap[payload.statusText] || "arrival",
        trackingNumber: payload.trackingNumber || "",
        note: payload.note || "",
        arrivedAt: this.toDateTimeOrUndefined(payload.arrivedAt),
        pickupDeadlineAt: this.toDateTimeOrUndefined(payload.deadlineAt),
        pics,
      };
    },
    // Taiwan input value -> UTC ISO for the API.
    toDateTimeOrUndefined(value) {
      if (!value || value === "-") {
        return undefined;
      }
      return taipeiInputToUtcIso(value) || undefined;
    },
    getLogisticsImageUrl(image) {
      if (!image || typeof image !== "object") {
        return "";
      }
      const rawUrl = image.picUrl || image.fileUrl || "";
      if (!rawUrl) {
        return "";
      }
      if (/^(https?:)?\/\//i.test(rawUrl) || rawUrl.startsWith("data:")) {
        return rawUrl;
      }
      const host = (typeof config !== "undefined" && config && config.host) ? String(config.host).replace(/\/$/, "") : "";
      if (!host) {
        return rawUrl;
      }
      return rawUrl.startsWith("/") ? `${host}${rawUrl}` : `${host}/${rawUrl}`;
    },
    getLogisticsImageLabel(image) {
      if (!image || typeof image !== "object") {
        return "圖片";
      }
      if (image.fileName || image.name) {
        return image.fileName || image.name;
      }
      const url = image.picUrl || image.fileUrl || "";
      if (!url) {
        return "圖片";
      }
      const parts = String(url).split("/").filter(Boolean);
      return parts[parts.length - 1] || "圖片";
    },
  },
};
</script>

<style scoped>
.logistics-image-preview {
  gap: 4px;
}

.logistics-thumb {
  width: 42px;
  height: 42px;
  border: 1px solid #dfe3e8;
  border-radius: 6px;
  overflow: hidden;
  background: #f8f9fb;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.logistics-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.note-text {
  white-space: pre-wrap;
}

.signature-image {
  max-width: 100%;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  background: #fff;
}

.logistics-thumb-placeholder {
  font-size: 12px;
  color: #6c757d;
  line-height: 1;
}
</style>