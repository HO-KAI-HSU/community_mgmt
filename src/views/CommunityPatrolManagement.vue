<template>
  <div class="community-admin">
    <admin-page-header
      title="巡邏管理"
      active-label="巡邏管理"
      description="整合巡邏點、動線、班別、人員、任務與統計的後台畫面原型。"
    />

    <section class="content">
      <div class="container-fluid">
        <div class="row">
          <div v-for="stat in patrolStatsCards" :key="stat.label" class="col-lg-3 col-md-6 col-sm-12 mb-3">
            <div class="metric-card">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="metric-label mb-0">{{ stat.label }}</span>
                <span :class="['badge', stat.badge]">今日</span>
              </div>
              <div class="metric-value">{{ stat.value }}</div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-8">
            <div class="card card-warning card-outline filter-card">
              <div class="card-header">
                <h3 class="card-title">巡邏配置入口</h3>
                <div class="card-tools">
                  <button v-if="$can('patrol:edit')" type="button" class="btn btn-warning btn-sm" @click="openPatrolLineCrud('create')">新增動線</button>
                  <button v-if="$can('patrol:edit')" type="button" class="btn btn-default btn-sm" @click="openPatrolPointCrud('create')">新增巡邏點</button>
                  <button v-if="$can('patrol:edit')" type="button" class="btn btn-default btn-sm" @click="openPatrolClassCrud('create')">新增班別</button>
                  <button v-if="$can('patrol:edit')" type="button" class="btn btn-default btn-sm" @click="openPatrolPersonCrud('create')">新增人員</button>
                </div>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>巡邏班別</label>
                      <select class="form-control" v-model="taskFilterClassName">
                        <option value="">全部班別</option>
                        <option v-for="cls in patrolClasses" :key="cls.id" :value="cls.patrolClassName">{{ cls.patrolClassName }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>人員</label>
                      <select class="form-control" v-model="taskFilterPatrolUid">
                        <option value="">全部人員</option>
                        <option v-for="person in patrolPersons" :key="person.patrolUId" :value="person.patrolUId">{{ person.patrolPersonName }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-3">
                    <div class="form-group">
                      <label>巡邏日期</label>
                      <input type="date" class="form-control" v-model="taskFilterDate" />
                    </div>
                  </div>
                  <div class="col-md-3 d-flex align-items-end">
                    <button type="button" class="btn btn-info btn-block" @click="fetchPatrolTasks">查詢任務</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="card card-danger card-outline">
              <div class="card-header">
                <h3 class="card-title">統計規則</h3>
              </div>
              <div class="card-body">
                <ul class="bullet-list">
                  <li v-for="rule in patrolRules" :key="rule">{{ rule }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-12">
            <div class="card card-warning">
              <div class="card-header">
                <h3 class="card-title">巡邏動線與人員配置</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>動線名稱</th>
                        <th>巡邏點（依序）</th>
                        <th>班別</th>
                        <th>排班</th>
                        <th>啟用狀態</th>
                        <th>功能</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="line in patrolLines" :key="line.id">
                        <td>{{ line.lineName }}</td>
                        <td>{{ line.points || '尚未設定' }}</td>
                        <td>{{ line.classNames }}</td>
                        <td class="text-nowrap">{{ line.scheduleText }}</td>
                        <td><span :class="['badge', line.isActiveText === '啟用' ? 'badge-success' : 'badge-secondary']">{{ line.isActiveText }}</span></td>
                        <td class="table-actions">
                          <button type="button" class="btn btn-default btn-sm" @click="openPatrolLineCrud('view', line)">查看</button>
                          <button v-if="$can('patrol:edit')" type="button" class="btn btn-default btn-sm" @click="openPatrolLineCrud('edit', line)">編輯</button>
                          <button type="button" class="btn btn-default btn-sm">打卡紀錄</button>
                          <button v-if="$can('patrol:edit')" type="button" class="btn btn-default btn-sm" @click="openPatrolLineCrud('delete', line)">刪除</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row">
          <div class="col-lg-6">
            <div class="card card-info card-outline">
              <div class="card-header">
                <h3 class="card-title">今日巡邏任務</h3>
                <div class="card-tools">
                  <button
                    v-if="$can('patrol:edit')"
                    type="button"
                    class="btn btn-default btn-sm"
                    :disabled="generatingTasks"
                    title="排班改完要今天就生效時使用；已產生的任務不會重複"
                    @click="generateTodayTasks"
                  >立即產生今日任務</button>
                </div>
              </div>
              <div v-if="generateNotice" class="alert alert-info py-1 px-3 mb-0 small rounded-0" role="status">{{ generateNotice }}</div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>日期</th>
                        <th>次數</th>
                        <th>班別</th>
                        <th>動線</th>
                        <th>人員</th>
                        <th>時段</th>
                        <th>狀態</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-if="!patrolTasks.length">
                        <td colspan="7" class="text-center text-muted">目前尚無巡邏任務資料。</td>
                      </tr>
                      <tr v-if="patrolTaskTotal > patrolTasks.length">
                        <td colspan="7" class="text-center text-muted small">只顯示前 {{ patrolTasks.length }} 筆（共 {{ patrolTaskTotal }} 筆），請用日期或人員篩選。</td>
                      </tr>
                      <tr v-for="task in patrolTasks" :key="task.seqNumber + task.person">
                        <td>{{ task.patrolDate }}</td>
                        <td>{{ task.seqNumber }}</td>
                        <td>{{ task.className }}</td>
                        <td>{{ task.lineName }}</td>
                        <td>{{ task.person }}</td>
                        <td>{{ task.timeRange }}</td>
                        <td><span :class="['badge', task.statusBadge]">{{ task.statusText }}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-6">
            <div class="card card-success card-outline">
              <div class="card-header">
                <h3 class="card-title">巡邏統計</h3>
              </div>
              <div class="card-body p-0">
                <div class="table-responsive">
                  <table class="table table-striped mb-0">
                    <thead>
                      <tr>
                        <th>統計時間</th>
                        <th>人員</th>
                        <th>動線</th>
                        <th>應巡</th>
                        <th>已巡</th>
                        <th>漏點</th>
                        <th>狀態</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-if="!patrolRecords.length">
                        <td colspan="7" class="text-center text-muted">目前尚無巡邏統計資料。</td>
                      </tr>
                      <tr v-if="patrolRecordTotal > patrolRecords.length">
                        <td colspan="7" class="text-center text-muted small">只顯示最新 {{ patrolRecords.length }} 筆（共 {{ patrolRecordTotal }} 筆）。</td>
                      </tr>
                      <tr v-for="record in patrolRecords" :key="record.generatedAt + record.person">
                        <td>{{ record.generatedAt }}</td>
                        <td>{{ record.person }}</td>
                        <td>{{ record.lineName }}</td>
                        <td>{{ record.expected }}</td>
                        <td>{{ record.checked }}</td>
                        <td>{{ record.missed }}</td>
                        <td><span :class="['badge', record.statusBadge]">{{ record.statusText }}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <patrol-reports-panel :lines="patrolLines.map((l) => ({ id: l.id, name: l.lineName }))" />

        <div class="row">
          <div class="col-lg-6">
            <crud-design-panel
              :can-edit="$can('patrol:edit')"
              ref="patrolPointCrudPanel"
              title="巡邏點 CRUD 設計"
              entity-label="巡邏點"
              row-key="id"
              label-key="patrolPointName"
              :fields="patrolPointCrudFields"
              :items="patrolPoints"
              @create="createPatrolPoint"
              @update="updatePatrolPoint"
              @remove="removePatrolPoint"
            />
          </div>
          <div class="col-lg-6">
            <crud-design-panel
              :can-edit="$can('patrol:edit')"
              ref="patrolClassCrudPanel"
              title="班別 CRUD 設計"
              entity-label="班別"
              row-key="id"
              label-key="patrolClassName"
              :fields="patrolClassCrudFields"
              :items="patrolClasses"
              @create="createPatrolClass"
              @update="updatePatrolClass"
              @remove="removePatrolClass"
            />
          </div>
        </div>

        <div class="row">
          <div class="col-lg-6">
            <crud-design-panel
              :can-edit="$can('patrol:edit')"
              ref="patrolPersonCrudPanel"
              title="巡邏人員 CRUD 設計"
              entity-label="人員"
              row-key="patrolUId"
              label-key="patrolPersonName"
              :fields="patrolPersonCrudFields"
              :items="patrolPersons"
              @create="createPatrolPerson"
              @update="updatePatrolPerson"
              @remove="removePatrolPerson"
            />
          </div>
        </div>

        <div class="row">
          <div class="col-12">
            <crud-design-panel
              :can-edit="$can('patrol:edit')"
              ref="patrolLineCrudPanel"
              title="巡邏動線 CRUD 設計"
              entity-label="巡邏動線"
              row-key="id"
              label-key="lineName"
              :fields="patrolCrudFields"
              :items="patrolLines"
              @create="createPatrolLine"
              @update="updatePatrolLine"
              @remove="removePatrolLine"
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
import PatrolReportsPanel from "../components/patrol/PatrolReportsPanel.vue";
import { patrolRules, patrolStatsCards } from "../mock/communityAdmin";
import { formatTaipeiDateTime, todayTaipeiDate } from "../utils/datetime";
import api from "../plugins/api";

export default {
  name: "CommunityPatrolManagement",
  components: {
    PatrolReportsPanel,
    AdminPageHeader,
    CrudDesignPanel,
  },
  data() {
    return {
      patrolLines: [],
      patrolPoints: [],
      patrolClasses: [],
      patrolPersons: [],
      patrolManagements: [],
      patrolRecords: [],
      patrolRules: [...patrolRules],
      patrolStatsCards: patrolStatsCards.map((item) => ({ ...item })),
      patrolTasks: [],
      patrolTaskTotal: 0,
      generatingTasks: false,
      generateNotice: "",
      patrolRecordTotal: 0,
      taskFilterClassName: "",
      taskFilterPatrolUid: "",
      taskFilterDate: todayTaipeiDate(),
      patrolCrudFields: [
        { key: "lineName", label: "動線名稱", required: true },
        {
          key: "pointIds",
          label: "巡邏點（依勾選順序，可複選）",
          type: "multiselect",
          fullWidth: true,
          required: true,
          viewJoin: " -> ",
          options: [],
        },
        {
          key: "classIds",
          label: "班別（可複選，指派後將建立巡邏排程）",
          type: "multiselect",
          fullWidth: true,
          required: false,
          options: [],
        },
        {
          key: "patrolPersonUid",
          label: "巡邏人員（已選擇班別時必填）",
          type: "select",
          required: false,
          options: [],
        },
        {
          key: "repeatMonthlyText",
          label: "排班（每月延續：從本月起每月產生任務）",
          type: "select",
          required: true,
          options: ["每月延續", "僅本月"],
          default: "每月延續",
        },
        {
          key: "isActiveText",
          label: "啟用狀態",
          type: "select",
          required: true,
          options: ["啟用", "停用"],
          default: "啟用",
        },
      ],
      patrolPointCrudFields: [
        { key: "patrolPointName", label: "巡邏點名稱", required: true },
        {
          key: "isActiveText",
          label: "啟用狀態",
          type: "select",
          required: true,
          options: ["啟用", "停用"],
          default: "啟用",
        },
      ],
      patrolClassCrudFields: [
        { key: "patrolClassName", label: "班別名稱", required: true },
        { key: "startTime", label: "開始時間", type: "time", required: true },
        { key: "endTime", label: "結束時間", type: "time", required: true },
        {
          key: "isActiveText",
          label: "啟用狀態",
          type: "select",
          required: true,
          options: ["啟用", "停用"],
          default: "啟用",
        },
      ],
      patrolPersonCrudFields: [
        { key: "patrolPersonName", label: "人員姓名", required: true },
        {
          key: "isActiveText",
          label: "啟用狀態",
          type: "select",
          required: true,
          options: ["啟用", "停用"],
          default: "啟用",
        },
      ],
    };
  },
  async created() {
    await Promise.all([
      this.fetchPatrolPoints(),
      this.fetchPatrolClasses(),
      this.fetchPatrolPersons(),
      this.fetchPatrolManagements(),
    ]);
    await this.fetchPatrolLines();
    await Promise.all([this.fetchPatrolTasks(), this.fetchPatrolStatistics()]);
    this.syncPatrolStats();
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
    toTimeOnly(value) {
      if (!value) {
        return "00:00:00";
      }
      const parts = value.split(":");
      if (parts.length >= 3) {
        return value;
      }
      if (parts.length === 2) {
        return `${value}:00`;
      }
      return "00:00:00";
    },

    // ====== 巡邏動線 ======
    async fetchPatrolLines() {
      try {
        const res = await api.getPatrolLines({ page: 1, pageSize: 1000 });
        const items = this.extractList(res);
        this.patrolLines = items.map((item) => this.apiToPatrolLine(item));
      } catch (error) {
        console.error("讀取巡邏動線 API 失敗", error);
        this.patrolLines = [];
      }
    },
    openPatrolLineCrud(mode, item) {
      const panel = this.$refs.patrolLineCrudPanel;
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
    async createPatrolLine(payload) {
      try {
        const classIds = Array.isArray(payload.classIds) ? payload.classIds : [];
        if (classIds.length && !payload.patrolPersonUid) {
          alert('已選擇班別時，請選擇負責的巡邏人員');
          return;
        }
        const res = await api.createPatrolLine(this.toPatrolLineApiPayload(payload));
        const newLineId = res.data && res.data.id;
        if (newLineId) {
          await this.syncPatrolLineClasses(newLineId, classIds, payload.patrolPersonUid, payload.repeatMonthlyText !== "僅本月");
        }
        await this.fetchPatrolManagements();
        await this.fetchPatrolLines();
        this.syncPatrolStats();
        if (newLineId) {
          const created = this.patrolLines.find((item) => item.id === newLineId);
          if (created) {
            this.$nextTick(() => {
              this.openPatrolLineCrud("view", created);
            });
          }
        }
      } catch (error) {
        alert('新增巡邏動線失敗：' + api.getErrorMessage(error));
      }
    },
    async updatePatrolLine({ original, payload }) {
      if (!original) {
        return;
      }

      try {
        const classIds = Array.isArray(payload.classIds) ? payload.classIds : [];
        if (classIds.length && !payload.patrolPersonUid) {
          alert('已選擇班別時，請選擇負責的巡邏人員');
          return;
        }
        await api.updatePatrolLine(original.id, this.toPatrolLineApiPayload(payload, original.id));
        await this.syncPatrolLineClasses(original.id, classIds, payload.patrolPersonUid, payload.repeatMonthlyText !== "僅本月");
        await this.fetchPatrolManagements();
        await this.fetchPatrolLines();
        this.syncPatrolStats();
      } catch (error) {
        alert('更新巡邏動線失敗：' + api.getErrorMessage(error));
      }
    },
    async removePatrolLine(target) {
      try {
        const related = this.patrolManagements.filter((item) => item.patrolLineId === target.id);
        for (const item of related) {
          await api.deletePatrolManagement(item.id);
        }
        await api.deletePatrolLine(target.id);
        await this.fetchPatrolManagements();
        await this.fetchPatrolLines();
        this.syncPatrolStats();
      } catch (error) {
        alert('刪除巡邏動線失敗：' + api.getErrorMessage(error));
      }
    },
    apiToPatrolLine(item) {
      const sortedPoints = [...(item.patrolLineMapPoints || [])].sort(
        (a, b) => a.seqNumber - b.seqNumber
      );
      const pointIds = sortedPoints.map((p) => p.patrolPointId);
      const pointNames = pointIds.map((id) => {
        const point = this.patrolPoints.find((pt) => pt.id === id);
        return point ? point.patrolPointName : `#${id}`;
      });
      const classAssignments = this.patrolManagements.filter(
        (m) => m.patrolLineId === item.id && m.isActive !== false
      );
      const classIds = classAssignments.map((m) => m.patrolClassId);
      const classNames = classIds.map((id) => {
        const cls = this.patrolClasses.find((c) => c.id === id);
        return cls ? cls.patrolClassName : `#${id}`;
      });
      const patrolPersonUid = classAssignments.length ? classAssignments[0].patrolUid : "";
      // repeatMonthly: missing (older backend) means monthly.
      const oneMonth = classAssignments.find((m) => m.repeatMonthly === false);
      let scheduleText = "—";
      if (classAssignments.length) {
        scheduleText = oneMonth ? `僅 ${oneMonth.patrolYear}/${String(oneMonth.patrolMonth).padStart(2, "0")}` : "每月";
      }
      return {
        id: item.id,
        lineName: item.patrolLineName,
        scheduleText,
        repeatMonthlyText: oneMonth ? "僅本月" : "每月延續",
        points: pointNames.join(" -> "),
        pointIds,
        classIds,
        classNames: classNames.length ? classNames.join("、") : "尚未指派",
        patrolPersonUid,
        isActiveText: item.isActive ? "啟用" : "停用",
      };
    },
    toPatrolLineApiPayload(payload, fixedId) {
      const lineId = fixedId || payload.id || undefined;
      const pointIds = Array.isArray(payload.pointIds) ? payload.pointIds : [];
      const mapPoints = pointIds.map((id, index) => ({
        seqNumber: index,
        patrolPointId: Number(id),
        patrolLineId: lineId,
      }));
      return {
        id: lineId,
        patrolLineName: payload.lineName,
        isActive: payload.isActiveText === "啟用",
        patrolLineMapPoints: mapPoints,
      };
    },
    // One schedule per shift: removes unselected shifts, adds new ones from this month (Taiwan),
    // and updates "每月延續" on the ones kept.
    async syncPatrolLineClasses(lineId, classIds, personUid, repeatMonthly = true) {
      const desired = (classIds || []).map((id) => Number(id));
      const existing = this.patrolManagements.filter((m) => m.patrolLineId === lineId);
      const toRemove = existing.filter((m) => !desired.includes(m.patrolClassId));
      const toKeep = existing.filter((m) => desired.includes(m.patrolClassId));
      const toAdd = desired.filter((id) => !existing.some((m) => m.patrolClassId === id));

      for (const item of toRemove) {
        await api.deletePatrolManagement(item.id);
      }
      for (const item of toKeep) {
        if ((item.repeatMonthly !== false) !== repeatMonthly) {
          await api.updatePatrolManagement(item.id, { repeatMonthly });
        }
      }
      const today = todayTaipeiDate();
      for (const classId of toAdd) {
        await api.createPatrolManagement({
          patrolClassId: classId,
          patrolLineId: lineId,
          patrolUid: personUid,
          patrolYear: Number(today.slice(0, 4)),
          patrolMonth: Number(today.slice(5, 7)),
          patrolTime: 1,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          repeatMonthly,
          isActive: true,
        });
      }
    },
    async generateTodayTasks() {
      this.generatingTasks = true;
      this.generateNotice = "";
      try {
        const res = await api.generatePatrolTasks(todayTaipeiDate());
        const created = res.data && Number.isFinite(res.data.created) ? res.data.created : 0;
        this.generateNotice = created ? `已產生 ${created} 筆今日任務` : "今日任務都已產生，沒有新增";
        await this.fetchPatrolTasks();
        this.syncPatrolStats();
      } catch (error) {
        alert("產生任務失敗：" + api.getErrorMessage(error));
      } finally {
        this.generatingTasks = false;
      }
    },
    async fetchPatrolManagements() {
      try {
        const res = await api.getPatrolManagements({ page: 1, pageSize: 1000 });
        this.patrolManagements = this.extractList(res);
      } catch (error) {
        console.error("讀取巡邏排程 API 失敗", error);
        this.patrolManagements = [];
      }
    },
    async fetchPatrolPersons() {
      try {
        const res = await api.getPatrolPersons({ page: 1, pageSize: 1000 });
        const items = this.extractList(res);
        this.patrolPersons = items.map((item) => this.apiToPatrolPerson(item));
        this.syncPersonFieldOptions();
      } catch (error) {
        console.error("讀取巡邏人員 API 失敗", error);
        this.patrolPersons = [];
      }
    },
    openPatrolPersonCrud(mode, item) {
      const panel = this.$refs.patrolPersonCrudPanel;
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
    async createPatrolPerson(payload) {
      try {
        const res = await api.createPatrolPerson(this.toPatrolPersonApiPayload(payload));
        const created = this.apiToPatrolPerson(res.data || payload);
        this.patrolPersons.unshift(created);
        this.syncPersonFieldOptions();
        this.$nextTick(() => {
          this.openPatrolPersonCrud("view", created);
        });
      } catch (error) {
        alert('新增巡邏人員失敗：' + api.getErrorMessage(error));
      }
    },
    async updatePatrolPerson({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.patrolPersons.findIndex((item) => item.patrolUId === original.patrolUId);
      if (index === -1) {
        return;
      }
      try {
        const res = await api.updatePatrolPerson(original.patrolUId, this.toPatrolPersonApiPayload(payload, original.patrolUId));
        this.patrolPersons.splice(index, 1, this.apiToPatrolPerson(res.data || payload));
        this.syncPersonFieldOptions();
      } catch (error) {
        alert('更新巡邏人員失敗：' + api.getErrorMessage(error));
      }
    },
    async removePatrolPerson(target) {
      const index = this.patrolPersons.findIndex((item) => item.patrolUId === target.patrolUId);
      if (index === -1) {
        return;
      }
      try {
        await api.deletePatrolPerson(target.patrolUId);
        this.patrolPersons.splice(index, 1);
        this.syncPersonFieldOptions();
      } catch (error) {
        alert('刪除巡邏人員失敗：' + api.getErrorMessage(error));
      }
    },
    apiToPatrolPerson(item) {
      return {
        patrolUId: item.patrolUId,
        patrolPersonName: item.patrolPersonName,
        isActiveText: item.isActive ? "啟用" : "停用",
      };
    },
    toPatrolPersonApiPayload(payload, fixedPatrolUId) {
      return {
        patrolUId: fixedPatrolUId || payload.patrolUId || undefined,
        patrolPersonName: payload.patrolPersonName,
        isActive: payload.isActiveText === "啟用",
      };
    },
    syncPointFieldOptions() {
      const field = this.patrolCrudFields.find((f) => f.key === "pointIds");
      if (field) {
        field.options = this.patrolPoints.map((p) => ({ label: p.patrolPointName, value: p.id }));
      }
    },
    syncClassFieldOptions() {
      const field = this.patrolCrudFields.find((f) => f.key === "classIds");
      if (field) {
        field.options = this.patrolClasses.map((c) => ({ label: c.patrolClassName, value: c.id }));
      }
    },
    syncPersonFieldOptions() {
      const field = this.patrolCrudFields.find((f) => f.key === "patrolPersonUid");
      if (field) {
        field.options = this.patrolPersons.map((p) => ({
          label: p.patrolPersonName,
          value: p.patrolUId,
        }));
      }
    },
    syncPatrolStats() {
      const totalPoints = this.patrolLines.reduce(
        (sum, line) => sum + (Array.isArray(line.pointIds) ? line.pointIds.length : 0),
        0
      );
      if (this.patrolStatsCards[0]) {
        this.patrolStatsCards[0].value = String(totalPoints);
      }
      const totalTasks = this.patrolTasks.length;
      const inProgress = this.patrolTasks.filter((t) => t.rawStatus === "in-progress").length;
      const notCompleted = this.patrolTasks.filter(
        (t) => t.rawStatus === "not-started" || t.rawStatus === "incomplete"
      ).length;
      if (this.patrolStatsCards[1]) {
        this.patrolStatsCards[1].value = String(totalTasks);
      }
      if (this.patrolStatsCards[2]) {
        this.patrolStatsCards[2].value = String(inProgress);
      }
      if (this.patrolStatsCards[3]) {
        this.patrolStatsCards[3].value = String(notCompleted);
      }
    },
    patrolTaskStatusMeta(status) {
      const map = {
        "not-started": { text: "未開始", badge: "badge-secondary" },
        "in-progress": { text: "進行中", badge: "badge-warning" },
        completed: { text: "已完成", badge: "badge-success" },
        incomplete: { text: "未完成", badge: "badge-warning" },
        expired: { text: "已逾期", badge: "badge-danger" },
      };
      return map[status] || { text: status || "-", badge: "badge-secondary" };
    },
    // UTC timestamp -> Taiwan "yyyy-MM-dd HH:mm"; a date-only value is shown as-is.
    toTaipeiText(value) {
      if (!value) {
        return "-";
      }
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : formatTaipeiDateTime(value, String(value));
    },
    // Task startTime/endTime are Taiwan time with +08:00, so the clock part is used as-is.
    toHHMM(value) {
      if (!value) {
        return "-";
      }
      const isoLike = String(value).replace(" ", "T");
      const timePart = isoLike.includes("T") ? isoLike.split("T")[1] : isoLike;
      return (timePart || "").slice(0, 5) || "-";
    },
    apiToPatrolTask(item) {
      const meta = this.patrolTaskStatusMeta(item.patrolStatus);
      return {
        patrolDate: item.patrolDate,
        seqNumber: `#${item.taskSeqNumber}`,
        className: item.patrolClassName,
        lineName: item.patrolLineName,
        person: item.patrolPersonName,
        patrolUid: item.patrolUid,
        timeRange: `${this.toHHMM(item.startTime)} - ${this.toHHMM(item.endTime)}`,
        statusText: meta.text,
        statusBadge: meta.badge,
        rawStatus: item.patrolStatus,
      };
    },
    async fetchPatrolTasks() {
      try {
        // Tasks and statistics allow at most 100 per page.
        const params = { page: 1, pageSize: 100 };
        if (this.taskFilterDate) {
          params.date = this.taskFilterDate;
        }
        if (this.taskFilterPatrolUid) {
          params.patrolUid = this.taskFilterPatrolUid;
        }
        const res = await api.getPatrolTasks(params);
        this.patrolTaskTotal = res && res.meta && Number.isFinite(res.meta.total) ? res.meta.total : 0;
        let items = this.extractList(res).map((item) => this.apiToPatrolTask(item));
        if (this.taskFilterClassName) {
          items = items.filter((item) => item.className === this.taskFilterClassName);
        }
        this.patrolTasks = items;
      } catch (error) {
        console.error("讀取巡邏任務 API 失敗", error);
        this.patrolTasks = [];
      }
    },
    apiToPatrolStatistic(item) {
      const expected = item.expectedCount ?? item.expected ?? 0;
      const checked = item.checkedCount ?? item.checked ?? 0;
      const missed = item.missedCount ?? item.missed ?? Math.max(expected - checked, 0);
      const meta = this.patrolTaskStatusMeta(item.status || item.patrolStatus);
      return {
        generatedAt: this.toTaipeiText(item.generatedAt || item.statisticDate || item.createdAt),
        person: item.patrolPersonName || item.personName || "-",
        lineName: item.patrolLineName || item.lineName || "-",
        expected,
        checked,
        missed,
        statusText: meta.text,
        statusBadge: meta.badge,
      };
    },
    async fetchPatrolStatistics() {
      try {
        const res = await api.getPatrolStatistics({ page: 1, pageSize: 100 });
        const items = this.extractList(res);
        this.patrolRecordTotal = res && res.meta && Number.isFinite(res.meta.total) ? res.meta.total : items.length;
        this.patrolRecords = items.map((item) => this.apiToPatrolStatistic(item));
      } catch (error) {
        console.error("讀取巡邏統計 API 失敗", error);
        this.patrolRecords = [];
      }
    },

    // ====== 巡邏點 ======
    async fetchPatrolPoints() {
      try {
        const res = await api.getPatrolPoints({ page: 1, pageSize: 1000 });
        const items = this.extractList(res);
        this.patrolPoints = items.map((item) => this.apiToPatrolPoint(item));
        this.syncPointFieldOptions();
      } catch (error) {
        console.error("讀取巡邏點 API 失敗", error);
        this.patrolPoints = [];
      }
    },
    openPatrolPointCrud(mode, item) {
      const panel = this.$refs.patrolPointCrudPanel;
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
    async createPatrolPoint(payload) {
      try {
        const res = await api.createPatrolPoint(this.toPatrolPointApiPayload(payload));
        const created = this.apiToPatrolPoint(res.data || payload);
        this.patrolPoints.unshift(created);
        this.syncPointFieldOptions();
        this.$nextTick(() => {
          this.openPatrolPointCrud("view", created);
        });
      } catch (error) {
        alert('新增巡邏點失敗：' + api.getErrorMessage(error));
      }
    },
    async updatePatrolPoint({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.patrolPoints.findIndex((item) => item.id === original.id);
      if (index === -1) {
        return;
      }
      try {
        const res = await api.updatePatrolPoint(original.id, this.toPatrolPointApiPayload(payload, original.id));
        this.patrolPoints.splice(index, 1, this.apiToPatrolPoint(res.data || payload));
        this.syncPointFieldOptions();
        await this.fetchPatrolLines();
      } catch (error) {
        alert('更新巡邏點失敗：' + api.getErrorMessage(error));
      }
    },
    async removePatrolPoint(target) {
      const index = this.patrolPoints.findIndex((item) => item.id === target.id);
      if (index === -1) {
        return;
      }
      try {
        await api.deletePatrolPoint(target.id);
        this.patrolPoints.splice(index, 1);
        this.syncPointFieldOptions();
      } catch (error) {
        alert('刪除巡邏點失敗：' + api.getErrorMessage(error));
      }
    },
    apiToPatrolPoint(item) {
      return {
        id: item.id,
        patrolPointName: item.patrolPointName,
        isActiveText: item.isActive ? "啟用" : "停用",
      };
    },
    toPatrolPointApiPayload(payload, fixedId) {
      return {
        id: fixedId || payload.id || undefined,
        patrolPointName: payload.patrolPointName,
        isActive: payload.isActiveText === "啟用",
      };
    },

    // ====== 班別 ======
    async fetchPatrolClasses() {
      try {
        const res = await api.getPatrolClasses({ page: 1, pageSize: 1000 });
        const items = this.extractList(res);
        this.patrolClasses = items.map((item) => this.apiToPatrolClass(item));
        this.syncClassFieldOptions();
      } catch (error) {
        console.error("讀取班別 API 失敗", error);
        this.patrolClasses = [];
      }
    },
    openPatrolClassCrud(mode, item) {
      const panel = this.$refs.patrolClassCrudPanel;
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
    async createPatrolClass(payload) {
      try {
        const res = await api.createPatrolClass(this.toPatrolClassApiPayload(payload));
        const created = this.apiToPatrolClass(res.data || payload);
        this.patrolClasses.unshift(created);
        this.syncClassFieldOptions();
        this.$nextTick(() => {
          this.openPatrolClassCrud("view", created);
        });
      } catch (error) {
        alert('新增班別失敗：' + api.getErrorMessage(error));
      }
    },
    async updatePatrolClass({ original, payload }) {
      if (!original) {
        return;
      }
      const index = this.patrolClasses.findIndex((item) => item.id === original.id);
      if (index === -1) {
        return;
      }
      try {
        const res = await api.updatePatrolClass(original.id, this.toPatrolClassApiPayload(payload, original.id));
        this.patrolClasses.splice(index, 1, this.apiToPatrolClass(res.data || payload));
        this.syncClassFieldOptions();
      } catch (error) {
        alert('更新班別失敗：' + api.getErrorMessage(error));
      }
    },
    async removePatrolClass(target) {
      const index = this.patrolClasses.findIndex((item) => item.id === target.id);
      if (index === -1) {
        return;
      }
      try {
        await api.deletePatrolClass(target.id);
        this.patrolClasses.splice(index, 1);
        this.syncClassFieldOptions();
      } catch (error) {
        alert('刪除班別失敗：' + api.getErrorMessage(error));
      }
    },
    apiToPatrolClass(item) {
      return {
        id: item.id,
        patrolClassName: item.patrolClassName,
        startTime: item.startTime,
        endTime: item.endTime,
        isActiveText: item.isActive ? "啟用" : "停用",
      };
    },
    toPatrolClassApiPayload(payload, fixedId) {
      return {
        id: fixedId || payload.id || undefined,
        patrolClassName: payload.patrolClassName,
        isActive: payload.isActiveText === "啟用",
        startTime: this.toTimeOnly(payload.startTime),
        endTime: this.toTimeOnly(payload.endTime),
      };
    },
  },
};
</script>