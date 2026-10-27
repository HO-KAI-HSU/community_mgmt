<template>
  <div class="community-admin">
    <admin-page-header
      title="郵務管理"
      active-label="郵務管理"
      description="處理包裹到件、通知住戶、領件與退回流程的後台畫面原型。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="row">
          <div v-for="stat in logisticsStats" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">即時</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-success card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">到件查詢與操作</h3>
                <div class="card-tools">
                  <button v-if="$can('logistics:edit')" type="button" class="btn btn-success btn-sm" @click="openLogisticsCrud('create')">新增郵務</button>
                  <button type="button" class="btn btn-default btn-sm" @click="fetchLogisticsList">重新整理</button>
                </div>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>戶別（選填）</label>
                      <input
                        type="text"
                        class="form-control"
                        v-model="searchHouseholdUid"
                        placeholder="例如 1_A9_3"
                        @keyup.enter="fetchLogisticsList"
                      />
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>狀態</label>
                      <select class="form-control" v-model="searchStatus" @change="fetchLogisticsList">
                        <option value="">全部狀態</option>
                        <option v-for="opt in logisticsStatusOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>關鍵字</label>
                      <input
                        type="text"
                        class="form-control"
                        v-model="searchKeyword"
                        placeholder="品項 / 物流業者 / 條碼"
                        @keyup.enter="fetchLogisticsList"
                      />
                    </div>
                  </div>
                  <div class="col-md-3 d-flex align-items-end">
                    <button type="button" class="btn btn-info btn-block" @click="fetchLogisticsList">查詢郵務</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">欄位與通知規則</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="item in logisticsFieldHighlights" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-success">
              <div class="card-header">
                <h3 class="card-title">郵務列表</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>編號</th>
                        <th>戶別</th>
                        <th>類型</th>
                        <th>物流資訊</th>
                        <th>圖片</th>
                        <th>送達 / 截止</th>
                        <th>通知</th>
                        <th>狀態</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in logisticsItems" :key="item.uid">
                        <td>{{ item.uid }}</td>
                        <td>{{ item.householdUid }}</td>
                        <td>{{ item.type }}</td>
                        <td>
                          <strong class="d-block">{{ item.itemName }}</strong>
                          <span class="text-muted text-sm">{{ item.vendor }} / {{ item.trackingNumber }}</span>
                        </td>
                        <td>
                          <div v-if="(item.images || []).length" class="d-flex flex-wrap align-items-center logistics-image-preview">
                            <div
                              v-for="(image, imageIndex) in (item.images || []).slice(0, 3)"
                              :key="image.id || image.picUrl || image.fileUrl || imageIndex"
                              class="logistics-thumb mr-1 mb-1"
                              :title="getLogisticsImageLabel(image)"
                            >
                              <img
                                v-if="getLogisticsImageUrl(image)"
                                :src="getLogisticsImageUrl(image)"
                                :alt="getLogisticsImageLabel(image)"
                                class="logistics-thumb-img"
                              />
                              <div v-else class="logistics-thumb-placeholder">
                                {{ getLogisticsImageLabel(image).charAt(0) || '圖' }}
                              </div>
                            </div>
                            <span class="text-muted text-sm ml-1">共 {{ item.images.length }} 張</span>
                          </div>
                          <span v-else class="text-muted text-sm">無圖片</span>
                        </td>
                        <td>
                          <div>{{ item.arrivedAt }}</div>
                          <span class="text-muted text-sm">截止：{{ item.deadlineAt }}</span>
                        </td>
                        <td><span :class="['badge', item.notifyBadge]">{{ item.notifyText }}</span></td>
                        <td><span :class="['badge', item.statusBadge]">{{ item.statusText }}</span></td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="viewLogistics(item)">查看</button>
                          <button v-if="$can('logistics:edit')" type="button" class="btn btn-default btn-sm" @click="openLogisticsCrud('edit', item)">編輯</button>
                          <button
                            v-if="$can('logistics:edit')"
                            type="button"
                            class="btn btn-success btn-sm"
                            :disabled="item.rawStatus !== 'arrival' && item.rawStatus !== 'overdue'"
                            @click="pickupLogistics(item)"
                          >
                            簽收
                          </button>
                          <button
                            v-if="$can('logistics:edit')"
                            type="button"
                            class="btn btn-warning btn-sm"
                            :disabled="item.rawStatus === 'returned' || item.rawStatus === 'picked-up'"
                            @click="returnLogistics(item)"
                          >
                            退回
                          </button>
                          <button v-if="$can('logistics:edit')" type="button" class="btn btn-default btn-sm" @click="openLogisticsCrud('delete', item)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">推播與收件流程</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="item in logisticsWorkflow" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>

            <div class="card card-danger card-outline">
              <div class="card-header">
                <h3 class="card-title">異常提醒</h3>
              </div>
              <div class="card-body">
                <div class="mini-kpi">
                  <div>
                    <div class="text-muted">逾時未領</div>
                    <strong>3 件</strong>
                  </div>
                  <span class="badge badge-danger">需追蹤</span>
                </div>
                <div class="mini-kpi">
                  <div>
                    <div class="text-muted">待再次推播</div>
                    <strong>2 件</strong>
                  </div>
                  <span class="badge badge-warning">待處理</span>
                </div>
                <div class="status-note mt-3">
                  後續建議在郵務明細頁加入圖片上傳、簽收紀錄與退件原因，方便住戶與管理員雙向追蹤。
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <div class="card card-dark card-outline">
              <div class="card-header">
                <h3 class="card-title">郵務明細</h3>
              </div>
              <div class="card-body">
                <div v-if="selectedLogistics" class="row">
                  <div class="col-md-3 mb-2"><strong>編號：</strong>{{ selectedLogistics.uid }}</div>
                  <div class="col-md-3 mb-2"><strong>戶別：</strong>{{ selectedLogistics.householdUid }}</div>
                  <div class="col-md-3 mb-2"><strong>類型：</strong>{{ selectedLogistics.type }}</div>
                  <div class="col-md-3 mb-2"><strong>狀態：</strong>{{ selectedLogistics.statusText }}</div>
                  <div class="col-md-3 mb-2"><strong>物流單位：</strong>{{ selectedLogistics.vendor }}</div>
                  <div class="col-md-3 mb-2"><strong>物流條碼：</strong>{{ selectedLogistics.trackingNumber }}</div>
                  <div class="col-md-3 mb-2"><strong>送達時間：</strong>{{ selectedLogistics.arrivedAt }}</div>
                  <div class="col-md-3 mb-2"><strong>領取截止：</strong>{{ selectedLogistics.deadlineAt }}</div>
                  <div class="col-md-12 mb-2"><strong>圖片：</strong>{{ (selectedLogistics.images || []).length }} 張</div>
                </div>
                <div v-else class="text-muted">請從左側列表點選「查看」以顯示郵務明細。</div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('logistics:edit')"
              ref="logisticsCrudPanel"
              title="物流郵務 CRUD 設計"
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
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import CrudDesignPanel from "../components/CrudDesignPanel.vue";
import { buildRuleFilePayload } from "../utils/ruleFilePayload";
import {
  logisticsFieldHighlights,
  logisticsStats,
  logisticsWorkflow,
} from "../mock/communityAdmin";
import api from "../plugins/api";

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

const logisticsStatusTextMap = {
  arrival: "待領取",
  "pick-up": "已領取",
  canceled: "已取消",
  "return-requested": "退回要求",
  returned: "已退回",
  overdue: "逾時未領",
};

const logisticsTextStatusMap = Object.keys(logisticsStatusTextMap).reduce((result, rawStatus) => {
  result[logisticsStatusTextMap[rawStatus]] = rawStatus;
  return result;
}, {});

const logisticsStatusBadgeMap = {
  待領取: "badge-warning",
  已領取: "badge-success",
  逾時未領: "badge-danger",
  退回要求: "badge-secondary",
  已退回: "badge-dark",
  已取消: "badge-secondary",
};

const logisticsNotifyBadgeMap = {
  已推播: "badge-success",
  待再次通知: "badge-warning",
  未推播: "badge-secondary",
};

export default {
  name: "CommunityLogisticsManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
  },
  data() {
    return {
      logisticsFieldHighlights: [...logisticsFieldHighlights],
      logisticsItems: [],
      logisticsStats: logisticsStats.map((item) => ({ ...item })),
      logisticsWorkflow: [...logisticsWorkflow],
      selectedLogistics: null,
      searchHouseholdUid: "",
      searchStatus: "",
      searchKeyword: "",
      logisticsStatusOptions: Object.keys(logisticsStatusTextMap).map((value) => ({
        value,
        label: logisticsStatusTextMap[value],
      })),
      logisticsCrudFields: [
        { key: "householdUid", label: "戶別", required: true },
        { key: "type", label: "類型", required: true },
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
  async created() {
    await this.fetchLogisticsList();
  },
  methods: {
    extractList(res) {
      if (!res) return [];
      if (Array.isArray(res.data)) return res.data;
      if (res.data && Array.isArray(res.data.data)) return res.data.data;
      if (res.data && Array.isArray(res.data.items)) return res.data.items;
      if (Array.isArray(res.items)) return res.items;
      return [];
    },
    async fetchLogisticsList() {
      try {
        const params = {
          page: 1,
          pageSize: 999,
        };
        if (this.searchStatus) {
          params.status = this.searchStatus;
        }
        const keyword = (this.searchKeyword || "").trim() || (this.searchHouseholdUid || "").trim();
        if (keyword) {
          params.keyword = keyword;
        }
        const res = await api.getAdminLogistics(params);
        const items = this.extractList(res);
        this.logisticsItems = items.map((item) => this.apiToLogisticsItem(item));
      } catch (error) {
        console.error("讀取郵務 API 失敗", error);
        this.logisticsItems = [];
      }
      this.syncLogisticsStats();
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
        this.syncLogisticsStats();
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
        this.syncLogisticsStats();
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
        this.syncLogisticsStats();
      } catch (error) {
        alert('刪除郵務失敗：' + api.getErrorMessage(error));
      }
    },
    async pickupLogistics(item) {
      const pickedupBy = window.prompt("請輸入取件人姓名", item.householdUid || "");
      if (pickedupBy === null) {
        return;
      }
      try {
        await api.pickupLogistic(item.uid, { pickedupBy });
        await this.fetchLogisticsList();
      } catch (error) {
        alert('簽收失敗：' + api.getErrorMessage(error));
      }
    },
    async returnLogistics(item) {
      const note = window.prompt("請輸入退回原因（可留空）", "");
      if (note === null) {
        return;
      }
      try {
        await api.returnLogistic(item.uid, { note });
        await this.fetchLogisticsList();
      } catch (error) {
        alert('退回失敗：' + api.getErrorMessage(error));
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
      return {
        uid: item.uId || item.uid,
        householdUid: item.householdUid,
        type: item.type || item.logisticsType || "一般包裹",
        vendor: item.logisticsSender || item.vendor || "-",
        itemName: item.logisticsThingsName || item.itemName || "未命名包裹",
        trackingNumber: item.trackingNumber || "-",
        address: item.address || "",
        note: item.note || "",
        arrivedAt: item.arrivedAt || item.createdAt || "-",
        deadlineAt: item.pickupDeadlineAt || item.deadlineAt || "-",
        rawStatus,
        statusText,
        statusBadge: logisticsStatusBadgeMap[statusText] || "badge-secondary",
        notifyText,
        notifyBadge: logisticsNotifyBadgeMap[notifyText] || "badge-secondary",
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
    toDateTimeOrUndefined(value) {
      if (!value || value === "-") {
        return undefined;
      }
      return value;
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
    syncLogisticsStats() {
      const waitingCount = this.logisticsItems.filter((item) => item.statusText === "待領取").length;
      const overdueCount = this.logisticsItems.filter((item) => item.statusText === "逾時未領").length;
      const pushedCount = this.logisticsItems.filter((item) => item.notifyText === "已推播").length;

      if (this.logisticsStats[0]) {
        this.logisticsStats[0].value = String(this.logisticsItems.length);
      }
      if (this.logisticsStats[1]) {
        this.logisticsStats[1].value = String(waitingCount);
      }
      if (this.logisticsStats[2]) {
        this.logisticsStats[2].value = String(overdueCount);
      }
      if (this.logisticsStats[3]) {
        this.logisticsStats[3].value = String(pushedCount);
      }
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

.logistics-thumb-placeholder {
  font-size: 12px;
  color: #6c757d;
  line-height: 1;
}
</style>