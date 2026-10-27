<template>
  <div class="community-admin">
    <admin-page-header
      title="社區公約管理"
      active-label="社區公約管理"
      description="對應社區公約後台建立、上架、文件關聯與住戶查閱需求。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="row">
          <div v-for="stat in ruleStats" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">概覽</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-primary card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">查詢與操作</h3>
                <div class="card-tools">
                  <button v-if="$can('rule:view')" type="button" class="btn btn-default btn-sm" @click="ruleTypesOpen = true">管理類型</button>
                  <button v-if="$can('rule:edit')" type="button" class="btn btn-primary btn-sm" @click="openRuleCrud('create')">新增公約</button>
                  <button type="button" class="btn btn-default btn-sm">匯出列表</button>
                </div>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>公約類別</label>
                      <select class="form-control" v-model="ruleFilterTypeId">
                        <option value="">全部</option>
                        <option v-for="t in ruleTypes" :key="t.id" :value="String(t.id)">{{ t.name }}{{ t.isActive ? '' : '（停用）' }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>刊登狀態</label>
                      <select class="form-control" v-model="ruleFilterStatus">
                        <option>全部</option>
                        <option>上架中</option>
                        <option>排程上架</option>
                        <option>下架</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>關鍵字</label>
                      <input type="text" class="form-control" placeholder="標題 / 內容 / 檔名" v-model="ruleFilterKeyword" />
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>刊登開始</label>
                      <input type="date" class="form-control" v-model="ruleFilterStartDate" />
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>刊登結束</label>
                      <input type="date" class="form-control" v-model="ruleFilterEndDate" />
                    </div>
                  </div>
                  <div class="col-md-4 d-flex align-items-end">
                    <div class="form-group mb-0 w-100">
                      <button type="button" class="btn btn-info btn-block" @click="applyRuleFilters">套用篩選</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">管理流程</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="item in ruleWorkflow" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-primary">
              <div class="card-header">
                <h3 class="card-title">公約列表</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>編號</th>
                        <th>類別</th>
                        <th>標題</th>
                        <th>刊登區間</th>
                        <th>文件</th>
                        <th>瀏覽</th>
                        <th>狀態</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in ruleItems" :key="item.uId">
                        <td>{{ item.uId }}</td>
                        <td>{{ item.type }}</td>
                        <td>
                          <strong class="d-block">{{ item.title }}</strong>
                          <span class="text-muted text-sm">更新時間：{{ item.updatedAt }}</span>
                        </td>
                        <td class="text-nowrap">{{ item.publishWindow }}</td>
                        <td>
                          <span
                            v-for="attachment in item.attachments"
                            :key="attachment"
                            class="attachment-tag"
                          >
                            {{ attachment }}
                          </span>
                        </td>
                        <td>{{ item.visitCount }}</td>
                        <td><span :class="['badge', item.publishBadge]">{{ item.publishText }}</span></td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="openRuleCrud('view', item)">查看</button>
                          <button v-if="$can('rule:edit')" type="button" class="btn btn-default btn-sm" @click="openRuleCrud('edit', item)">編輯</button>
                          <button type="button" class="btn btn-default btn-sm">文件</button>
                          <button v-if="$can('rule:edit')" type="button" class="btn btn-default btn-sm" @click="openRuleCrud('delete', item)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-secondary card-outline">
              <div class="card-header">
                <h3 class="card-title">欄位重點</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="item in ruleFieldHighlights" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>

            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">畫面提示</h3>
              </div>
              <div class="card-body">
                <div class="mini-kpi">
                  <div>
                    <div class="text-muted">檔案關聯上限</div>
                    <strong>5 份</strong>
                  </div>
                  <span class="badge badge-warning">必顯示</span>
                </div>
                <div class="mini-kpi">
                  <div>
                    <div class="text-muted">住戶端查詢條件</div>
                    <strong>類別 / 日期 / 關鍵字</strong>
                  </div>
                  <span class="badge badge-info">前台同步</span>
                </div>
                <div class="status-note mt-3">
                  建議後續在建立 / 編輯頁加入文件關聯區塊、刊登區間和上架切換，避免公約與文件分成兩個獨立流程。
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('rule:edit')"
              ref="ruleCrudPanel"
              title="社區公約 CRUD 設計"
              entity-label="公約"
              row-key="uId"
              label-key="title"
              :fields="ruleCrudFields"
              :items="ruleItems"
              :upload-files="uploadRuleFiles"
              @create="createRule"
              @update="updateRule"
              @remove="removeRule"
            />
          </div>
        </div>
      </div>
    </section>
    <rule-types-modal :show="ruleTypesOpen" @close="ruleTypesOpen = false" @changed="loadRuleTypes" />
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import CrudDesignPanel from "../components/CrudDesignPanel.vue";
import RuleTypesModal from "../components/RuleTypesModal.vue";

import {
  ruleFieldHighlights,
  ruleStats,
  ruleWorkflow,
} from "../mock/communityAdmin";
import api from '../plugins/api';
import { buildRuleFilePayload } from '../utils/ruleFilePayload';
import { formatTaipeiDateTime, toTaipeiInputValue, taipeiInputToUtcIso } from '../utils/datetime';

function readFileField(file, keys) {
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

const ruleStatusBadgeMap = {
  上架中: "badge-success",
  排程上架: "badge-info",
  下架: "badge-secondary",
};

export default {
  name: "CommunityRuleManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
    RuleTypesModal,
  },
  data() {
    return {
      ruleTypesOpen: false,
      ruleFieldHighlights: [...ruleFieldHighlights],
      ruleItems: [],
      ruleStats: ruleStats.map((item) => ({ ...item })),
      ruleWorkflow: [...ruleWorkflow],
      ruleNextSerial: this.ruleItems?.length > 0 ? this.ruleItems.length + 1 : 1,
      ruleFilterTypeId: "",
      ruleTypes: [],
      ruleFilterStatus: "全部",
      ruleFilterKeyword: "",
      ruleFilterStartDate: "",
      ruleFilterEndDate: "",
      ruleCrudFields: [
        { key: "uId", label: "公約編號", placeholder: "留空自動產生", readonlyOnEdit: true },
        {
          key: "ruleTypeId",
          apiField: "ruleTypeId",
          label: "公約類別",
          type: "select",
          required: true,
          options: [],
        },
        { key: "title", label: "公約標題", required: true, fullWidth: true },
        { key: "startAt", label: "刊登開始時間", type: "datetime-local", required: true },
        { key: "endAt", label: "刊登結束時間", type: "datetime-local", required: true },
        {
          key: "attachmentsText",
          label: "關聯文件",
          type: "fileupload",
          fullWidth: true,
          placeholder: "可拖曳多個檔案到此處，或點選選取",
          accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.zip,.rar",
          multiple: true,
        },
        { key: "visitCount", label: "瀏覽次數", type: "number", default: 0 },
        { key: "updatedAt", label: "更新時間", type: "datetime-local" },
        {
          key: "publishText",
          label: "刊登狀態",
          type: "select",
          required: true,
          options: ["上架中", "排程上架", "下架"],
        },
        {
          key: "notifyOnUpdate",
          label: "儲存後通知住戶",
          type: "select",
          options: ["否", "是"],
          default: "否",
          placeholder: "",
        },
      ],
    };
  },
  async created() {
    await this.loadRuleTypes();
    await this.fetchRuleList();
    this.syncRuleStats();
  },
  methods: {
    openRuleCrud(mode, item) {
      const panel = this.$refs.ruleCrudPanel;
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
    // Types for the filter and the form. Inactive types can't be used for new rules.
    async loadRuleTypes() {
      try {
        const res = await api.getRuleTypes();
        this.ruleTypes = Array.isArray(res.data) ? res.data : [];
      } catch (e) {
        this.ruleTypes = [];
      }
      const field = this.ruleCrudFields.find((f) => f.key === "ruleTypeId");
      if (field) {
        field.options = this.ruleTypes.map((t) => ({ value: String(t.id), label: t.isActive ? t.name : `${t.name}（停用）` }));
      }
    },
    ruleTypeName(id) {
      const type = this.ruleTypes.find((t) => String(t.id) === String(id));
      return type ? type.name : "";
    },
    async fetchRuleList() {
      try {
        // Rules are a lookup-style list: up to 1000 in one request.
        var param = {
          page: 1,
          pageSize: 1000,
          ruleTypeId: this.ruleFilterTypeId || null,
          // the old LegacyMode filtered by the type name
          type: this.ruleFilterTypeId ? this.ruleTypeName(this.ruleFilterTypeId) : null,
          keyword: this.ruleFilterKeyword ? this.ruleFilterKeyword : null,
        };
        const res = await api.getRules(param);
        console.log('API response:', res);
        let items = [];
        if (res && Array.isArray(res.data)) {
          items = res.data;
        } else if (res && res.data && Array.isArray(res.data.data)) {
          // 若 API 回傳格式為 { data: { data: [...] } }
          items = res.data.data;
        }
        let ruleItems = items.map((item) => this.apiToRuleItem(item));
        if (this.ruleFilterStatus && this.ruleFilterStatus !== "全部") {
          ruleItems = ruleItems.filter((item) => item.publishText === this.ruleFilterStatus);
        }
        if (this.ruleFilterStartDate) {
          ruleItems = ruleItems.filter(
            (item) => item.startAt && item.startAt.slice(0, 10) >= this.ruleFilterStartDate
          );
        }
        if (this.ruleFilterEndDate) {
          ruleItems = ruleItems.filter(
            (item) => item.endAt && item.endAt.slice(0, 10) <= this.ruleFilterEndDate
          );
        }
        this.ruleItems = ruleItems;
      } catch (e) {
        console.error('讀取公約列表失敗', e);
        this.ruleItems = [];
      }
    },
    async applyRuleFilters() {
      await this.fetchRuleList();
      this.syncRuleStats();
    },
    async uploadRuleFiles(files) {
      if (!files || !files.length) {
        return [];
      }

      const formData = new FormData();
      files.forEach((file) => formData.append('files', file));
      const response = await api.uploadFiles('/api/v1/admin/rules/files', formData);
      return response && response.data !== undefined ? response.data : response;
    },
    async createRule(payload) {
      try {
        const apiPayload = this.ruleItemToApi(payload);
        console.log('Creating rule with API payload:', apiPayload);
        const res = await api.createRule(apiPayload);
        const newItem = this.apiToRuleItem(res.data);
        this.ruleItems.unshift(newItem);
        this.syncRuleStats();
        this.$nextTick(() => {
          this.openRuleCrud('view', newItem);
        });
      } catch (e) {
        alert('新增公約失敗：' + api.getErrorMessage(e));
      }
    },
    async updateRule({ original, payload }) {
      if (!original) return;
      try {
        const apiPayload = this.ruleItemToApi(payload);
        const res = await api.updateRule(original.uId, apiPayload);
        const updatedItem = this.apiToRuleItem(res.data);
        const index = this.ruleItems.findIndex((item) => item.uId === original.uId);
        if (index !== -1) {
          this.ruleItems.splice(index, 1, updatedItem);
          this.syncRuleStats();
        }
      } catch (e) {
        alert('更新公約失敗：' + api.getErrorMessage(e));
      }
    },
    async removeRule(target) {
      if (!target) return;
      try {
        await api.deleteRule(target.uId);
        const index = this.ruleItems.findIndex((item) => item.uId === target.uId);
        if (index !== -1) {
          this.ruleItems.splice(index, 1);
          this.syncRuleStats();
        }
      } catch (e) {
        alert('刪除公約失敗：' + api.getErrorMessage(e));
      }
    },
    // API <-> local item 轉換
    apiToRuleItem(apiItem) {
      console.log('Converting API item to local item:', apiItem);

      // 依據 API response 結構
      const attachmentFiles = (apiItem.files || []).map((file) => ({
        id: file.id,
        name: readFileField(file, ['fileName', 'name']) || '',
        fileName: readFileField(file, ['fileName', 'name']) || '',
        fileUrl: readFileField(file, ['fileUrl', 'url']),
        filePath: readFileField(file, ['filePath', 'path']),
        type: file.type || 'file',
        uploaded: true,
      })).filter((file) => file.fileName);
      const attachments = attachmentFiles.map((file) => file.fileName);
      const matchedType = this.ruleTypes.find((t) => t.name === apiItem.type);
      const ruleTypeId = apiItem.ruleTypeId ?? (matchedType ? matchedType.id : "");
      return {
        uId: apiItem.uId,
        type: apiItem.type,
        ruleTypeId: ruleTypeId === "" || ruleTypeId === null ? "" : String(ruleTypeId),
        title: apiItem.title,
        startAt: toTaipeiInputValue(apiItem.startAt),
        endAt: toTaipeiInputValue(apiItem.endAt),
        publishWindow: `${formatTaipeiDateTime(apiItem.startAt, '-')} ~ ${formatTaipeiDateTime(apiItem.endAt, '-')}`,
        attachments,
        attachmentsText: attachmentFiles,
        visitCount: apiItem.visitCount || 0,
        updatedAt: formatTaipeiDateTime(apiItem.updatedAt, '-'),
        notifyOnUpdate: "否",
        publishText: apiItem.isPublic ? '上架中' : '下架',
        publishBadge: apiItem.isPublic ? 'badge-success' : 'badge-secondary',
      };
    },
    ruleItemToApi(item) {
      // 依據 local item 結構轉換為 API payload
      console.log('Converting local item to API payload:', item);
      const attachments = Array.isArray(item.attachmentsText)
        ? item.attachmentsText
        : (item.attachmentsText || '')
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean);
      const files = buildRuleFilePayload(attachments);

      return {
        uId: item.uId || null,
        ruleTypeId: item.ruleTypeId ? Number(item.ruleTypeId) : null,
        // still required for one version; the backend replaces it with the type name
        type: this.ruleTypeName(item.ruleTypeId) || item.type || '',
        title: item.title,
        content: item.content || '',
        isPublic: item.publishText === '上架中',
        startAt: taipeiInputToUtcIso(item.startAt),
        endAt: taipeiInputToUtcIso(item.endAt),
        // true + public: clears read marks and pushes to every resident
        notifyOnUpdate: item.notifyOnUpdate === '是',
        files,
      };
    },
    toRuleItem(payload, fixedUid) {
      const uId = payload.uId;
      const publishText = payload.publishText || "上架中";
      const attachments = Array.isArray(payload.attachmentsText)
        ? payload.attachmentsText
            .map((item) => item.fileName || item.name || '')
            .filter((item) => item)
        : (payload.attachmentsText || "")
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item);

      return {
        uId,
        type: payload.type,
        title: payload.title,
        startAt: payload.startAt,
        endAt: payload.endAt,
        publishWindow: `${payload.startAt || ''} ~ ${payload.endAt || ''}`,
        attachments,
        attachmentsText: Array.isArray(payload.attachmentsText)
          ? payload.attachmentsText
          : attachments.join(", "),
        visitCount: Number(payload.visitCount) || 0,
        updatedAt: payload.updatedAt || this.getNowText(),
        publishText,
        publishBadge: ruleStatusBadgeMap[publishText] || "badge-secondary",
      };
    },
    generateRuleUid() {
      const serial = String(this.ruleNextSerial).padStart(3, "0");
      this.ruleNextSerial += 1;
      return `RULE-2026-${serial}`;
    },
    syncRuleStats() {
      const publishedCount = this.ruleItems.filter((item) => item.publishText === "上架中").length;
      const nonPublishedCount = this.ruleItems.length - publishedCount;
      if (this.ruleStats[0]) {
        this.ruleStats[0].value = String(publishedCount);
      }
      if (this.ruleStats[1]) {
        this.ruleStats[1].value = String(nonPublishedCount);
      }
    },
    getNowText() {
      const now = new Date();
      const pad = (value) => String(value).padStart(2, "0");
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
        now.getHours()
      )}:${pad(now.getMinutes())}`;
    },
  },
};
</script>