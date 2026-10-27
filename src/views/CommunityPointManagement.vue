<template>
  <div class="community-admin">
    <admin-page-header
      title="點數管理"
      active-label="點數管理"
      description="先建立戶別點數台帳、異動紀錄與排行榜，方便後續接獎懲機制。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="alert alert-warning">
          目前後端 Swagger 尚未提供點數管理對應 API，本頁面資料為前端展示用途，後端 API 上線後將改為即時資料。
        </div>
        <div class="row">
          <div v-for="stat in pointStats" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">台帳</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-secondary card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">點數查詢與人工調整</h3>
                <div class="card-tools">
                  <button v-if="$can('point:edit')" type="button" class="btn btn-secondary btn-sm" @click="openPointCrud('create')">新增點數事件</button>
                  <button type="button" class="btn btn-default btn-sm">匯出明細</button>
                </div>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>戶別</label>
                      <input type="text" class="form-control" placeholder="例如 1_A9_3" />
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group">
                      <label>事件類型</label>
                      <select class="form-control">
                        <option>全部</option>
                        <option>加點</option>
                        <option>扣點</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-4 d-flex align-items-end">
                    <button type="button" class="btn btn-info btn-block">查詢點數</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">設計規則</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="rule in pointRules" :key="rule">{{ rule }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-secondary">
              <div class="card-header">
                <h3 class="card-title">點數紀錄列表</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>戶別</th>
                        <th>事件</th>
                        <th>類型</th>
                        <th>異動</th>
                        <th>餘額</th>
                        <th>建立人</th>
                        <th>時間</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in pointLedger" :key="item.ledgerUid">
                        <td>{{ item.householdUid }}</td>
                        <td>{{ item.eventName }}</td>
                        <td><span :class="['badge', item.typeBadge]">{{ item.typeText }}</span></td>
                        <td>{{ item.change }}</td>
                        <td>{{ item.balance }}</td>
                        <td>{{ item.operator }}</td>
                        <td>{{ item.createdAt }}</td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="openPointCrud('view', item)">查看</button>
                          <button v-if="$can('point:edit')" type="button" class="btn btn-default btn-sm" @click="openPointCrud('edit', item)">編輯</button>
                          <button type="button" class="btn btn-default btn-sm">明細</button>
                          <button v-if="$can('point:edit')" type="button" class="btn btn-default btn-sm" @click="openPointCrud('delete', item)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-success card-outline">
              <div class="card-header">
                <h3 class="card-title">戶別點數排行</h3>
              </div>
              <div class="card-body">
                <div v-for="item in pointRanking" :key="item.householdUid" class="mini-kpi">
                  <div>
                    <div class="text-muted">{{ item.householdUid }}</div>
                    <strong>{{ item.score }} 分</strong>
                  </div>
                  <span class="badge badge-light">{{ item.trend }}</span>
                </div>
              </div>
            </div>

            <div class="card card-warning card-outline">
              <div class="card-header">
                <h3 class="card-title">擴充方向</h3>
              </div>
              <div class="card-body">
                <span class="section-tag">活動參與加點</span>
                <span class="section-tag">公設違規扣點</span>
                <span class="section-tag">人工審核事件</span>
                <span class="section-tag">樓層戶別統計</span>
                <span class="section-tag">未來可接兌換商城</span>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('point:edit')"
              ref="pointCrudPanel"
              title="點數台帳 CRUD 設計"
              entity-label="點數事件"
              row-key="ledgerUid"
              label-key="eventName"
              :fields="pointCrudFields"
              :items="pointLedger"
              @create="createPointLedger"
              @update="updatePointLedger"
              @remove="removePointLedger"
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
  pointLedger,
  pointRanking,
  pointRules,
  pointStats,
} from "../mock/communityAdmin";

const pointTypeBadgeMap = {
  加點: "badge-success",
  扣點: "badge-danger",
};

export default {
  name: "CommunityPointManagement",
  components: {
    AdminPageHeader,
    CrudDesignPanel,
  },
  data() {
    return {
      pointLedger: pointLedger.map((item, index) => ({
        ...item,
        ledgerUid: `POINT-${String(index + 1).padStart(4, "0")}`,
      })),
      pointRanking: pointRanking.map((item) => ({ ...item })),
      pointRules: [...pointRules],
      pointStats: pointStats.map((item) => ({ ...item })),
      pointNextSerial: pointLedger.length + 1,
      pointCrudFields: [
        { key: "householdUid", label: "戶別", required: true },
        { key: "eventName", label: "事件名稱", required: true, fullWidth: true },
        {
          key: "typeText",
          label: "事件類型",
          type: "select",
          required: true,
          options: ["加點", "扣點"],
        },
        { key: "change", label: "異動點數", type: "number", required: true, default: 0 },
        { key: "balance", label: "異動後餘額", type: "number", required: true, default: 0 },
        { key: "operator", label: "建立人", required: true },
        { key: "createdAt", label: "建立時間", type: "datetime-local", required: false },
      ],
    };
  },
  created() {
    this.syncPointSummary();
  },
  methods: {
    openPointCrud(mode, item) {
      const panel = this.$refs.pointCrudPanel;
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
    createPointLedger(payload) {
      const nextItem = this.toPointLedgerItem(payload);
      this.pointLedger.unshift(nextItem);
      this.syncPointSummary();
      this.$nextTick(() => {
        this.openPointCrud("view", nextItem);
      });
    },
    updatePointLedger({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.pointLedger.findIndex((item) => item.ledgerUid === original.ledgerUid);
      if (index === -1) {
        return;
      }

      this.pointLedger.splice(index, 1, this.toPointLedgerItem(payload, original.ledgerUid));
      this.syncPointSummary();
    },
    removePointLedger(target) {
      const index = this.pointLedger.findIndex((item) => item.ledgerUid === target.ledgerUid);
      if (index === -1) {
        return;
      }
      this.pointLedger.splice(index, 1);
      this.syncPointSummary();
    },
    toPointLedgerItem(payload, fixedLedgerUid) {
      const ledgerUid = fixedLedgerUid || `POINT-${String(this.pointNextSerial).padStart(4, "0")}`;
      if (!fixedLedgerUid) {
        this.pointNextSerial += 1;
      }

      const typeText = payload.typeText || "加點";
      const changeNumber = Math.abs(Number(payload.change) || 0);
      const signedChange = typeText === "扣點" ? `-${changeNumber}` : `+${changeNumber}`;
      const balance = Number(payload.balance) || 0;

      return {
        ledgerUid,
        householdUid: payload.householdUid,
        eventName: payload.eventName,
        typeText,
        typeBadge: pointTypeBadgeMap[typeText] || "badge-secondary",
        change: signedChange,
        balance,
        operator: payload.operator,
        createdAt: payload.createdAt || this.getNowText(),
      };
    },
    syncPointSummary() {
      const addTotal = this.pointLedger.reduce((sum, item) => {
        const parsed = this.parseChange(item.change);
        return parsed > 0 ? sum + parsed : sum;
      }, 0);
      const deductTotal = this.pointLedger.reduce((sum, item) => {
        const parsed = this.parseChange(item.change);
        return parsed < 0 ? sum + Math.abs(parsed) : sum;
      }, 0);
      const activeHouseholdCount = new Set(this.pointLedger.map((item) => item.householdUid)).size;

      if (this.pointStats[0]) {
        this.pointStats[0].value = `+${addTotal.toLocaleString()}`;
      }
      if (this.pointStats[1]) {
        this.pointStats[1].value = `-${deductTotal.toLocaleString()}`;
      }
      if (this.pointStats[2]) {
        this.pointStats[2].value = String(activeHouseholdCount);
      }

      const householdBalanceMap = this.pointLedger.reduce((result, item) => {
        result[item.householdUid] = Number(item.balance) || 0;
        return result;
      }, {});

      this.pointRanking = Object.keys(householdBalanceMap)
        .map((householdUid) => ({
          householdUid,
          score: householdBalanceMap[householdUid],
          trend: "由台帳計算",
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    },
    parseChange(value) {
      if (typeof value === "number") {
        return value;
      }
      const parsed = Number(String(value).replace(/[^\d+-]/g, ""));
      return Number.isNaN(parsed) ? 0 : parsed;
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