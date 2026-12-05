<template>
  <app-modal :show="show" title="批次登記包裹" size="lg" @close="$emit('close')">
    <template v-if="!results">
      <p class="small text-muted">一行一件：<code>戶別, 物品, 單號, 寄件者, 收件人</code>（物品之後都可省略）。最多 50 件，不含照片；需要照片請用單筆登記。</p>
      <div class="form-row">
        <div class="form-group col-sm-4">
          <label for="lb-type">類型</label>
          <select id="lb-type" v-model="defaults.logisticsType" class="form-control">
            <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        <div class="form-group col-sm-4">
          <label for="lb-temperature">溫層</label>
          <select id="lb-temperature" v-model="defaults.temperature" class="form-control">
            <option v-for="(label, value) in temperatureLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="form-group col-sm-4">
          <label for="lb-location">擺放位置</label>
          <input id="lb-location" v-model.trim="defaults.storageLocation" type="text" maxlength="50" class="form-control" placeholder="例如 A 櫃" />
        </div>
      </div>
      <div class="form-group">
        <label for="lb-lines">包裹清單</label>
        <textarea id="lb-lines" v-model="text" rows="8" class="form-control text-monospace" placeholder="A-12F-1, 紙箱, 7731002, 黑貓, 王小美&#10;B-3F-2, 信封, 8812055"></textarea>
        <small class="form-text text-muted">已輸入 {{ parsed.items.length }} 件。單號與待領取中的包裹重複時不會建立。</small>
      </div>
      <div class="custom-control custom-checkbox">
        <input id="lb-notify" v-model="notify" type="checkbox" class="custom-control-input" />
        <label class="custom-control-label" for="lb-notify">通知住戶（同戶多件合併成一則）</label>
      </div>
      <div v-if="errorMessage" class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ errorMessage }}</div>
    </template>

    <template v-else>
      <p class="mb-2" data-test="batch-summary">
        建立 <strong>{{ counts.created }}</strong> 件<span v-if="counts.duplicate">，重複 {{ counts.duplicate }} 件</span><span v-if="counts.invalid" class="text-danger">，失敗 {{ counts.invalid }} 件</span>
      </p>
      <table class="table table-sm mb-0">
        <thead><tr><th scope="col">#</th><th scope="col">戶別</th><th scope="col">單號</th><th scope="col">結果</th></tr></thead>
        <tbody>
          <tr v-for="r in results" :key="r.index">
            <td>{{ r.index + 1 }}</td>
            <td>{{ submitted[r.index] && submitted[r.index].householdUid }}</td>
            <td>{{ submitted[r.index] && submitted[r.index].trackingNumber }}</td>
            <td>
              <span :class="['badge', resultBadges[r.result] || 'badge-light']">{{ resultLabels[r.result] || r.result }}</span>
              <span v-if="r.serialNo" class="ml-1">{{ r.serialNo }}</span>
              <span v-if="r.message" class="ml-1 small text-muted">{{ r.message }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </template>

    <template #footer>
      <button type="button" class="btn btn-default" @click="$emit('close')">{{ results ? '關閉' : '取消' }}</button>
      <button v-if="!results" type="button" class="btn btn-primary" :disabled="saving" @click="submit">登記 {{ parsed.items.length }} 件</button>
      <button v-else type="button" class="btn btn-primary" @click="reset">再登記一批</button>
    </template>
  </app-modal>
</template>

<script>
import AppModal from "../AppModal.vue";
import api from "../../plugins/api";
import { TEMPERATURE_LABELS, parseBatchLines } from "../../utils/logistics";

export default {
  name: "LogisticsBatchModal",
  components: { AppModal },
  props: {
    show: { type: Boolean, default: false },
    // From GET logistics/types.
    types: { type: Array, default: () => [] },
  },
  emits: ["close", "saved"],
  data() {
    return {
      temperatureLabels: TEMPERATURE_LABELS,
      resultLabels: { created: "已建立", duplicate: "重複", invalid: "失敗" },
      resultBadges: { created: "badge-success", duplicate: "badge-warning", invalid: "badge-danger" },
      defaults: { logisticsType: "一般包裹", temperature: "normal", storageLocation: "" },
      text: "",
      notify: true,
      results: null,
      submitted: [],
      errorMessage: "",
      saving: false,
    };
  },
  computed: {
    typeOptions() {
      return this.types.length ? this.types : ["一般包裹"];
    },
    parsed() {
      return parseBatchLines(this.text, this.defaults);
    },
    counts() {
      return (this.results || []).reduce((acc, r) => {
        acc[r.result] = (acc[r.result] || 0) + 1;
        return acc;
      }, { created: 0, duplicate: 0, invalid: 0 });
    },
  },
  watch: {
    show(value) {
      if (value) this.reset();
    },
  },
  methods: {
    reset() {
      this.text = "";
      this.results = null;
      this.submitted = [];
      this.errorMessage = "";
    },
    async submit() {
      const { items, errors } = this.parsed;
      if (!items.length) {
        this.errorMessage = "請輸入至少一件包裹";
        return;
      }
      if (errors.length) {
        this.errorMessage = errors.join("；");
        return;
      }
      this.saving = true;
      this.errorMessage = "";
      try {
        const res = await api.createLogisticsBatch(items, this.notify);
        this.submitted = items;
        this.results = (res.data && res.data.results) || [];
        if (this.counts.created) this.$emit("saved");
      } catch (error) {
        this.errorMessage = "登記失敗：" + api.getErrorMessage(error);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
