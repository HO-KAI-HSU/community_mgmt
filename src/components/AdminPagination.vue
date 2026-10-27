<template>
  <div class="d-flex flex-wrap align-items-center justify-content-between admin-pagination">
    <div class="text-muted small mb-2">
      共 {{ total }} 筆<span v-if="total">，第 {{ rangeStart }}–{{ rangeEnd }} 筆</span>
    </div>
    <div class="d-flex align-items-center mb-2">
      <label class="mb-0 mr-2 small text-muted" :for="sizeSelectId">每頁</label>
      <select
        :id="sizeSelectId"
        class="form-control form-control-sm mr-3"
        style="width: auto"
        :value="pageSize"
        @change="changePageSize(Number($event.target.value))"
      >
        <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
      </select>
      <nav aria-label="分頁">
        <ul class="pagination pagination-sm mb-0">
          <li :class="['page-item', { disabled: page <= 1 }]">
            <button type="button" class="page-link" aria-label="上一頁" :disabled="page <= 1" @click="go(page - 1)">‹</button>
          </li>
          <li
            v-for="item in pageItems"
            :key="item.key"
            :class="['page-item', { active: item.page === page, disabled: !item.page }]"
          >
            <button
              v-if="item.page"
              type="button"
              class="page-link"
              :aria-current="item.page === page ? 'page' : null"
              @click="go(item.page)"
            >
              {{ item.page }}
            </button>
            <span v-else class="page-link">…</span>
          </li>
          <li :class="['page-item', { disabled: page >= pageCount }]">
            <button type="button" class="page-link" aria-label="下一頁" :disabled="page >= pageCount" @click="go(page + 1)">›</button>
          </li>
        </ul>
      </nav>
    </div>
  </div>
</template>

<script>
// Server-side paging bar. Bind page / pageSize and read meta.total from the list response:
//   <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="meta.total" @change="load" />
let instanceCount = 0;

export default {
  name: "AdminPagination",
  props: {
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 20 },
    total: { type: Number, default: 0 },
    pageSizes: { type: Array, default: () => [20, 50, 100] },
  },
  emits: ["update:page", "update:pageSize", "change"],
  data() {
    instanceCount += 1;
    return { sizeSelectId: `admin-pagination-size-${instanceCount}` };
  },
  computed: {
    pageCount() {
      return Math.max(1, Math.ceil(this.total / this.pageSize));
    },
    rangeStart() {
      return (this.page - 1) * this.pageSize + 1;
    },
    rangeEnd() {
      return Math.min(this.total, this.page * this.pageSize);
    },
    // First, last, and two pages around the current one.
    pageItems() {
      const pages = new Set([1, this.pageCount]);
      for (let p = this.page - 2; p <= this.page + 2; p += 1) {
        if (p >= 1 && p <= this.pageCount) {
          pages.add(p);
        }
      }
      const sorted = [...pages].sort((a, b) => a - b);
      const items = [];
      sorted.forEach((p, index) => {
        if (index > 0 && p - sorted[index - 1] > 1) {
          items.push({ key: `gap-${p}`, page: null });
        }
        items.push({ key: `page-${p}`, page: p });
      });
      return items;
    },
  },
  methods: {
    go(target) {
      const next = Math.min(Math.max(1, target), this.pageCount);
      if (next === this.page) {
        return;
      }
      this.$emit("update:page", next);
      this.$emit("change", { page: next, pageSize: this.pageSize });
    },
    changePageSize(size) {
      this.$emit("update:pageSize", size);
      this.$emit("update:page", 1);
      this.$emit("change", { page: 1, pageSize: size });
    },
  },
};
</script>
