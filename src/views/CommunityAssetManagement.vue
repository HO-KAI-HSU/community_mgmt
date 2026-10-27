<template>
  <div class="community-admin">
    <admin-page-header
      title="資產管理"
      active-label="資產管理"
      description="先建立設備主檔、耗材安全存量、借還紀錄與維養追蹤的後台原型。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="alert alert-warning">
          目前後端 Swagger 尚未提供資產管理對應 API，本頁面資料為前端展示用進，後端 API 上線後將改為即時資料。
        </div>
        <div class="row">
          <div v-for="stat in assetStats" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">資產</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-primary card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">設備與借用查詢</h3>
                <div class="card-tools">
                  <button v-if="$can('asset:edit')" type="button" class="btn btn-primary btn-sm" @click="openAssetCrud('create')">新增設備</button>
                  <button type="button" class="btn btn-default btn-sm">新增耗材</button>
                  <button type="button" class="btn btn-default btn-sm">維養計畫</button>
                </div>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>分類</label>
                      <select class="form-control">
                        <option>全部</option>
                        <option>設備</option>
                        <option>會議設備</option>
                        <option>園藝設備</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>狀態</label>
                      <select class="form-control">
                        <option>全部</option>
                        <option>可借用</option>
                        <option>借出中</option>
                        <option>待保養</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>位置</label>
                      <input type="text" class="form-control" placeholder="工具室 / 倉庫" />
                    </div>
                  </div>
                  <div class="col-md-3 d-flex align-items-end">
                    <button type="button" class="btn btn-info btn-block">查詢資產</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-secondary card-outline">
              <div class="card-header">
                <h3 class="card-title">規劃建議</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="note in assetNotes" :key="note">{{ note }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-7">
            <div class="card card-primary">
              <div class="card-header">
                <h3 class="card-title">資產設備列表</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>資產編號</th>
                        <th>名稱</th>
                        <th>分類</th>
                        <th>位置</th>
                        <th>維護單位</th>
                        <th>狀態</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in assetItems" :key="item.assetCode">
                        <td>{{ item.assetCode }}</td>
                        <td>{{ item.assetName }}</td>
                        <td>{{ item.category }}</td>
                        <td>{{ item.location }}</td>
                        <td>{{ item.maintainer }}</td>
                        <td><span :class="['badge', item.statusBadge]">{{ item.statusText }}</span></td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="openAssetCrud('view', item)">查看</button>
                          <button v-if="$can('asset:edit')" type="button" class="btn btn-default btn-sm" @click="openAssetCrud('edit', item)">編輯</button>
                          <button type="button" class="btn btn-default btn-sm">借還紀錄</button>
                          <button v-if="$can('asset:edit')" type="button" class="btn btn-default btn-sm" @click="openAssetCrud('delete', item)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-5">
            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">耗材庫存</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>耗材</th>
                        <th>現有量</th>
                        <th>安全量</th>
                        <th>採購窗口</th>
                        <th>狀態</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in assetConsumables" :key="item.name">
                        <td>{{ item.name }}</td>
                        <td>{{ item.stock }}</td>
                        <td>{{ item.safetyStock }}</td>
                        <td>{{ item.buyer }}</td>
                        <td><span :class="['badge', item.alertBadge]">{{ item.alertText }}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">借還紀錄</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>資產</th>
                        <th>借用人</th>
                        <th>借出時間</th>
                        <th>應歸還</th>
                        <th>狀態</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in assetBorrowRecords" :key="item.assetName + item.borrowedAt">
                        <td>{{ item.assetName }}</td>
                        <td>{{ item.borrower }}</td>
                        <td>{{ item.borrowedAt }}</td>
                        <td>{{ item.dueAt }}</td>
                        <td><span :class="['badge', item.statusBadge]">{{ item.statusText }}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('asset:edit')"
              ref="assetCrudPanel"
              title="資產設備 CRUD 設計"
              entity-label="資產設備"
              row-key="assetCode"
              label-key="assetName"
              :fields="assetCrudFields"
              :items="assetItems"
              @create="createAsset"
              @update="updateAsset"
              @remove="removeAsset"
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
import {
  assetBorrowRecords,
  assetConsumables,
  assetItems,
  assetNotes,
  assetStats,
} from "../mock/communityAdmin";

const assetStatusBadgeMap = {
  可借用: "badge-success",
  借出中: "badge-info",
  待保養: "badge-danger",
  已報廢: "badge-secondary",
};

export default {
  name: "CommunityAssetManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
  },
  data() {
    return {
      assetBorrowRecords: assetBorrowRecords.map((item) => ({ ...item })),
      assetConsumables: assetConsumables.map((item) => ({ ...item })),
      assetItems: assetItems.map((item) => ({ ...item })),
      assetNotes: [...assetNotes],
      assetStats: assetStats.map((item) => ({ ...item })),
      assetNextSerial: assetItems.length + 1,
      assetCrudFields: [
        { key: "assetCode", label: "資產編號", placeholder: "留空自動產生", readonlyOnEdit: true },
        { key: "assetName", label: "資產名稱", required: true },
        {
          key: "category",
          label: "分類",
          type: "select",
          required: true,
          options: ["設備", "會議設備", "園藝設備", "其他"],
        },
        { key: "location", label: "存放位置", required: true },
        { key: "maintainer", label: "維護單位", required: true },
        {
          key: "statusText",
          label: "設備狀態",
          type: "select",
          required: true,
          options: ["可借用", "借出中", "待保養", "已報廢"],
        },
      ],
    };
  },
  created() {
    this.syncAssetStats();
  },
  methods: {
    openAssetCrud(mode, item) {
      const panel = this.$refs.assetCrudPanel;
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
    createAsset(payload) {
      const nextItem = this.toAssetItem(payload);
      this.assetItems.unshift(nextItem);
      this.syncAssetStats();
      this.$nextTick(() => {
        this.openAssetCrud("view", nextItem);
      });
    },
    updateAsset({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.assetItems.findIndex((item) => item.assetCode === original.assetCode);
      if (index === -1) {
        return;
      }

      this.assetItems.splice(index, 1, this.toAssetItem(payload, original.assetCode));
      this.syncAssetStats();
    },
    removeAsset(target) {
      const index = this.assetItems.findIndex((item) => item.assetCode === target.assetCode);
      if (index === -1) {
        return;
      }
      this.assetItems.splice(index, 1);
      this.syncAssetStats();
    },
    toAssetItem(payload, fixedAssetCode) {
      const assetCode = fixedAssetCode || payload.assetCode || this.generateAssetCode();
      const statusText = payload.statusText || "可借用";
      return {
        assetCode,
        assetName: payload.assetName,
        category: payload.category,
        location: payload.location,
        maintainer: payload.maintainer,
        statusText,
        statusBadge: assetStatusBadgeMap[statusText] || "badge-secondary",
      };
    },
    generateAssetCode() {
      const serial = String(this.assetNextSerial).padStart(4, "0");
      this.assetNextSerial += 1;
      return `AST-${serial}`;
    },
    syncAssetStats() {
      if (this.assetStats[0]) {
        this.assetStats[0].value = String(this.assetItems.length);
      }
      if (this.assetStats[2]) {
        const borrowedCount = this.assetItems.filter((item) => item.statusText === "借出中").length;
        this.assetStats[2].value = String(borrowedCount);
      }
      if (this.assetStats[3]) {
        const maintenanceCount = this.assetItems.filter((item) => item.statusText === "待保養").length;
        this.assetStats[3].value = String(maintenanceCount);
      }
    },
  },
};
</script>