<template>
  <div class="community-admin">
    <admin-page-header title="社區行事曆" description="社區維修保養、活動、會議與停水停電行程。時間皆為台灣時間。" />

    <section class="content">
      <div class="container-fluid">
        <div class="card card-primary card-outline">
          <div class="card-header d-flex flex-wrap align-items-center">
            <div class="d-flex align-items-center mr-3 mb-1">
              <button type="button" class="btn btn-sm btn-default" aria-label="上個月" @click="shiftMonth(-1)">‹</button>
              <h3 class="card-title mx-3 mb-0 month-title" aria-live="polite">{{ year }} 年 {{ month }} 月</h3>
              <button type="button" class="btn btn-sm btn-default mr-2" aria-label="下個月" @click="shiftMonth(1)">›</button>
              <button type="button" class="btn btn-sm btn-default" @click="goToday">今天</button>
            </div>
            <fieldset class="d-flex flex-wrap align-items-center mb-1">
              <legend class="sr-only">顯示類別</legend>
              <div v-for="(label, value) in categoryLabels" :key="value" class="custom-control custom-checkbox custom-control-inline">
                <input :id="`cal-cat-${value}`" v-model="categories" type="checkbox" class="custom-control-input" :value="value" @change="load" />
                <label :class="['custom-control-label small', `cat-text-${value}`]" :for="`cal-cat-${value}`">{{ label }}</label>
              </div>
            </fieldset>
            <button v-if="$can('calendar:edit')" type="button" class="btn btn-sm btn-success ml-auto mb-1" @click="openCreate(today)">+ 新增事件</button>
          </div>
          <div class="card-body p-2">
            <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>
            <div class="table-responsive">
              <table class="table table-bordered calendar-table mb-0">
                <thead>
                  <tr>
                    <th v-for="name in weekdayNames" :key="name" scope="col" class="text-center">{{ name }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(week, w) in grid.weeks" :key="w">
                    <td
                      v-for="day in week"
                      :key="day"
                      :class="['calendar-cell', { 'other-month': !day.startsWith(grid.monthPrefix), 'is-today': day === today }]"
                    >
                      <div class="d-flex justify-content-between align-items-start">
                        <span class="day-number">{{ Number(day.slice(8)) }}</span>
                        <button v-if="$can('calendar:edit')" type="button" class="btn btn-link btn-xs p-0 add-btn" :aria-label="`在 ${day} 新增事件`" @click="openCreate(day)">+</button>
                      </div>
                      <button
                        v-for="event in eventsOn(day)"
                        :key="event.id"
                        type="button"
                        :class="['event-chip', `cat-${event.category}`]"
                        :title="event.title"
                        @click="openDetail(event)"
                      >
                        <i :class="categoryIcons[event.category]" aria-hidden="true"></i>
                        <span v-if="!event.allDay" class="event-time">{{ startTime(event) }}</span>
                        {{ event.title }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Event detail -->
    <app-modal :show="detail.open" :title="detail.event ? detail.event.title : ''" @close="detail.open = false">
      <dl v-if="detail.event" class="row mb-0">
        <dt class="col-sm-3">類別</dt><dd class="col-sm-9">{{ categoryLabels[detail.event.category] || detail.event.category }}</dd>
        <dt class="col-sm-3">時間</dt><dd class="col-sm-9">{{ timeLabel(detail.event) }}</dd>
        <dt class="col-sm-3">地點</dt><dd class="col-sm-9">{{ detail.event.location || '—' }}</dd>
        <dt class="col-sm-3">對象</dt><dd class="col-sm-9">{{ detail.event.audience === 'building' ? `${detail.event.audienceValue} 棟` : '全社區' }}</dd>
        <dt class="col-sm-3">備註</dt><dd class="col-sm-9 text-pre-wrap">{{ detail.event.note || '—' }}</dd>
        <dt class="col-sm-3">來源</dt>
        <dd class="col-sm-9">
          {{ sourceLabel(detail.event) }}
          <div v-if="!detail.event.editable" class="small text-muted">自動產生的事件，請從來源修改。</div>
        </dd>
      </dl>
      <template #footer>
        <button v-if="canModify(detail.event)" type="button" class="btn btn-outline-danger mr-auto" @click="removeEvent(detail.event)">刪除</button>
        <button type="button" class="btn btn-default" @click="detail.open = false">關閉</button>
        <button v-if="canModify(detail.event)" type="button" class="btn btn-primary" @click="openEdit(detail.event)">編輯</button>
      </template>
    </app-modal>

    <!-- Create / edit -->
    <app-modal :show="edit.open" :title="edit.id ? '編輯事件' : '新增事件'" @close="edit.open = false">
      <form id="calendar-event-form" novalidate @submit.prevent="submitEdit">
        <div class="form-group">
          <label for="ce-title">標題 <span class="text-danger">*</span></label>
          <input id="ce-title" v-model.trim="edit.form.title" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': edit.errors.title }" />
          <div v-if="edit.errors.title" class="invalid-feedback">{{ edit.errors.title }}</div>
        </div>
        <div class="form-row">
          <div class="form-group col-sm-6">
            <label for="ce-category">類別</label>
            <select id="ce-category" v-model="edit.form.category" class="form-control">
              <option v-for="(label, value) in categoryLabels" :key="value" :value="value">{{ label }}</option>
            </select>
          </div>
          <div class="form-group col-sm-6 d-flex align-items-end">
            <div class="custom-control custom-checkbox mb-2">
              <input id="ce-allday" v-model="edit.form.allDay" type="checkbox" class="custom-control-input" />
              <label class="custom-control-label" for="ce-allday">全天</label>
            </div>
          </div>
        </div>
        <div v-if="edit.form.allDay" class="form-row">
          <div class="form-group col-sm-6">
            <label for="ce-sdate">開始日期 <span class="text-danger">*</span></label>
            <input id="ce-sdate" v-model="edit.form.startDate" type="date" class="form-control" :class="{ 'is-invalid': edit.errors.startDate }" />
            <div v-if="edit.errors.startDate" class="invalid-feedback">{{ edit.errors.startDate }}</div>
          </div>
          <div class="form-group col-sm-6">
            <label for="ce-edate">結束日期</label>
            <input id="ce-edate" v-model="edit.form.endDate" type="date" class="form-control" :min="edit.form.startDate" :class="{ 'is-invalid': edit.errors.endDate }" />
            <div v-if="edit.errors.endDate" class="invalid-feedback">{{ edit.errors.endDate }}</div>
          </div>
        </div>
        <div v-else class="form-row">
          <div class="form-group col-sm-6">
            <label for="ce-sat">開始 <span class="text-danger">*</span></label>
            <input id="ce-sat" v-model="edit.form.startAt" type="datetime-local" class="form-control" :class="{ 'is-invalid': edit.errors.startAt }" />
            <div v-if="edit.errors.startAt" class="invalid-feedback">{{ edit.errors.startAt }}</div>
          </div>
          <div class="form-group col-sm-6">
            <label for="ce-eat">結束 <span class="text-danger">*</span></label>
            <input id="ce-eat" v-model="edit.form.endAt" type="datetime-local" class="form-control" :class="{ 'is-invalid': edit.errors.endAt }" />
            <div v-if="edit.errors.endAt" class="invalid-feedback">{{ edit.errors.endAt }}</div>
          </div>
        </div>
        <div class="form-group">
          <label for="ce-location">地點</label>
          <input id="ce-location" v-model.trim="edit.form.location" type="text" maxlength="100" class="form-control" :class="{ 'is-invalid': edit.errors.location }" />
          <div v-if="edit.errors.location" class="invalid-feedback">{{ edit.errors.location }}</div>
        </div>
        <div class="form-group">
          <span class="d-block mb-1">對象</span>
          <div class="d-flex align-items-center flex-wrap">
            <div class="custom-control custom-radio custom-control-inline">
              <input id="ce-aud-all" v-model="edit.form.audience" type="radio" value="all" class="custom-control-input" />
              <label class="custom-control-label" for="ce-aud-all">全社區</label>
            </div>
            <div class="custom-control custom-radio custom-control-inline">
              <input id="ce-aud-building" v-model="edit.form.audience" type="radio" value="building" class="custom-control-input" />
              <label class="custom-control-label" for="ce-aud-building">指定棟別</label>
            </div>
            <select v-if="edit.form.audience === 'building'" v-model="edit.form.audienceValue" class="form-control form-control-sm w-auto" aria-label="棟別" :class="{ 'is-invalid': edit.errors.audienceValue }">
              <option value="">請選擇</option>
              <option v-for="b in buildings" :key="b.building" :value="b.building">{{ b.building }} 棟</option>
            </select>
          </div>
          <div v-if="edit.errors.audienceValue" class="invalid-feedback d-block">{{ edit.errors.audienceValue }}</div>
        </div>
        <div class="form-group mb-0">
          <label for="ce-note">備註</label>
          <textarea id="ce-note" v-model="edit.form.note" rows="3" maxlength="500" class="form-control" :class="{ 'is-invalid': edit.errors.note }"></textarea>
          <div v-if="edit.errors.note" class="invalid-feedback">{{ edit.errors.note }}</div>
        </div>
        <div v-if="edit.errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ edit.errorMessage }}</div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-default" @click="edit.open = false">取消</button>
        <button type="submit" form="calendar-event-form" class="btn btn-primary" :disabled="edit.saving">儲存</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPageHeader from "../components/AdminPageHeader.vue";
import AppModal from "../components/AppModal.vue";
import api from "../plugins/api";
import { CATEGORY_LABELS, CATEGORY_ICONS, buildMonthGrid, eventsByDate } from "../utils/calendar";
import { formatTaipeiDateTime, todayTaipeiDate, toTaipeiInputValue, taipeiInputToUtcIso } from "../utils/datetime";

const SOURCE_LABELS = { manual: "手動新增", maintenance_schedule: "由維養排程產生", meeting: "由區權會產生" };

function emptyEventForm(day) {
  return {
    title: "",
    category: "event",
    allDay: false,
    startDate: day,
    endDate: "",
    startAt: `${day}T09:00`,
    endAt: `${day}T10:00`,
    location: "",
    audience: "all",
    audienceValue: "",
    note: "",
  };
}

export default {
  name: "CommunityCalendar",
  components: { AdminPageHeader, AppModal },
  data() {
    const today = todayTaipeiDate();
    return {
      today,
      year: Number(today.slice(0, 4)),
      month: Number(today.slice(5, 7)),
      categoryLabels: CATEGORY_LABELS,
      categoryIcons: CATEGORY_ICONS,
      categories: Object.keys(CATEGORY_LABELS),
      weekdayNames: ["一", "二", "三", "四", "五", "六", "日"],
      events: [],
      buildings: [],
      listError: "",
      detail: { open: false, event: null },
      edit: { open: false, id: null, form: emptyEventForm(today), errors: {}, errorMessage: "", saving: false },
    };
  },
  computed: {
    grid() {
      return buildMonthGrid(this.year, this.month);
    },
    byDate() {
      return eventsByDate(this.events, this.grid.from, this.grid.to);
    },
  },
  created() {
    this.load();
    this.loadBuildings();
  },
  methods: {
    eventsOn(day) {
      return this.byDate[day] || [];
    },
    startTime(event) {
      return formatTaipeiDateTime(event.startAt).slice(11);
    },
    timeLabel(event) {
      if (event.allDay) {
        return event.endDate && event.endDate !== event.startDate ? `${event.startDate} ~ ${event.endDate}（全天）` : `${event.startDate}（全天）`;
      }
      const start = formatTaipeiDateTime(event.startAt);
      const end = formatTaipeiDateTime(event.endAt);
      return start.slice(0, 10) === end.slice(0, 10) ? `${start} ~ ${end.slice(11)}` : `${start} ~ ${end}`;
    },
    sourceLabel(event) {
      return SOURCE_LABELS[event.sourceType] || event.sourceType;
    },
    canModify(event) {
      return !!event && event.editable && this.$can("calendar:edit");
    },
    shiftMonth(offset) {
      const index = this.year * 12 + (this.month - 1) + offset;
      this.year = Math.floor(index / 12);
      this.month = (index % 12) + 1;
      this.load();
    },
    goToday() {
      this.year = Number(this.today.slice(0, 4));
      this.month = Number(this.today.slice(5, 7));
      this.load();
    },
    async load() {
      if (!this.categories.length) {
        this.events = [];
        return;
      }
      const params = { from: this.grid.from, to: this.grid.to };
      if (this.categories.length < Object.keys(CATEGORY_LABELS).length) {
        params.category = this.categories.join(",");
      }
      try {
        const res = await api.getCalendarEvents(params);
        this.events = Array.isArray(res.data) ? res.data : [];
        this.listError = "";
      } catch (error) {
        this.listError = "讀取行事曆失敗：" + api.getErrorMessage(error);
      }
    },
    async loadBuildings() {
      try {
        const res = await api.getBuildings();
        this.buildings = Array.isArray(res.data) ? res.data : [];
      } catch (error) {
        // The building list just stays empty.
      }
    },
    openDetail(event) {
      this.detail = { open: true, event };
    },
    openCreate(day) {
      this.edit = { open: true, id: null, form: emptyEventForm(day), errors: {}, errorMessage: "", saving: false };
    },
    openEdit(event) {
      const startDay = event.startDate || formatTaipeiDateTime(event.startAt).slice(0, 10) || this.today;
      const form = {
        ...emptyEventForm(startDay),
        title: event.title,
        category: event.category,
        allDay: !!event.allDay,
        location: event.location || "",
        audience: event.audience || "all",
        audienceValue: event.audienceValue || "",
        note: event.note || "",
      };
      if (event.allDay) {
        form.startDate = event.startDate;
        form.endDate = event.endDate && event.endDate !== event.startDate ? event.endDate : "";
      } else {
        form.startAt = toTaipeiInputValue(event.startAt);
        form.endAt = toTaipeiInputValue(event.endAt);
      }
      this.detail.open = false;
      this.edit = { open: true, id: event.id, form, errors: {}, errorMessage: "", saving: false };
    },
    validate() {
      const f = this.edit.form;
      const errors = {};
      if (!f.title) errors.title = "請輸入標題";
      if (f.allDay) {
        if (!f.startDate) errors.startDate = "請選擇開始日期";
        if (f.endDate && f.endDate < f.startDate) errors.endDate = "結束日期不可早於開始日期";
      } else {
        if (!f.startAt) errors.startAt = "請選擇開始時間";
        if (!f.endAt) errors.endAt = "請選擇結束時間";
        else if (f.startAt && f.endAt < f.startAt) errors.endAt = "結束時間不可早於開始時間";
      }
      if (f.audience === "building" && !f.audienceValue) errors.audienceValue = "請選擇棟別";
      if ((f.note || "").length > 500) errors.note = "備註最多 500 字";
      this.edit.errors = errors;
      return !Object.keys(errors).length;
    },
    payload() {
      const f = this.edit.form;
      const data = {
        title: f.title,
        category: f.category,
        allDay: f.allDay,
        location: f.location || null,
        audience: f.audience,
        audienceValue: f.audience === "building" ? f.audienceValue : null,
        note: f.note || null,
      };
      if (f.allDay) {
        data.startDate = f.startDate;
        data.endDate = f.endDate || f.startDate;
      } else {
        data.startAt = taipeiInputToUtcIso(f.startAt);
        data.endAt = taipeiInputToUtcIso(f.endAt);
      }
      return data;
    },
    async submitEdit() {
      this.edit.errorMessage = "";
      if (!this.validate()) {
        return;
      }
      this.edit.saving = true;
      try {
        if (this.edit.id) {
          await api.updateCalendarEvent(this.edit.id, this.payload());
        } else {
          await api.createCalendarEvent(this.payload());
        }
        this.edit.open = false;
        await this.load();
      } catch (error) {
        this.edit.errors = api.getFieldErrors(error);
        this.edit.errorMessage = "儲存失敗：" + api.getErrorMessage(error);
      } finally {
        this.edit.saving = false;
      }
    },
    removeEvent(event) {
      confirm(`確定要刪除「${event.title}」嗎？`, async () => {
        try {
          await api.deleteCalendarEvent(event.id);
          this.detail.open = false;
          await this.load();
        } catch (error) {
          alert("刪除失敗：" + api.getErrorMessage(error));
        }
      });
    },
  },
};
</script>

<style scoped>
.month-title {
  min-width: 120px;
  text-align: center;
  float: none;
}
.calendar-table {
  table-layout: fixed;
  min-width: 720px;
}
.calendar-table td.calendar-cell {
  height: 110px;
  vertical-align: top;
  padding: 4px;
}
.calendar-cell.other-month {
  background: #f8f9fa;
  color: #adb5bd;
}
.calendar-cell.is-today .day-number {
  background: #007bff;
  color: #fff;
  border-radius: 50%;
  padding: 0 6px;
}
.day-number {
  font-size: 0.85rem;
  font-weight: 600;
}
.add-btn {
  visibility: hidden;
  line-height: 1;
}
.calendar-cell:hover .add-btn,
.add-btn:focus {
  visibility: visible;
}
.event-chip {
  display: block;
  width: 100%;
  text-align: left;
  border: 0;
  border-left: 3px solid;
  border-radius: 3px;
  padding: 1px 4px;
  margin-top: 2px;
  font-size: 0.75rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  color: #343a40;
}
.event-time {
  font-weight: 600;
}
.cat-maintenance { background: #fff3cd; border-color: #e0a800; }
.cat-event { background: #d4edda; border-color: #28a745; }
.cat-meeting { background: #d1ecf1; border-color: #17a2b8; }
.cat-outage { background: #f8d7da; border-color: #dc3545; }
.cat-other { background: #e2e3e5; border-color: #6c757d; }
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
