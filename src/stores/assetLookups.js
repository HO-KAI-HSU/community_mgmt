// Asset categories, areas and vendor options shared by the asset pages.
// load() fetches once; reload() after categories/areas/vendors change.
import { reactive } from 'vue';
import api from '../plugins/api';

const state = reactive({
  categories: [],
  areas: [],
  vendors: [],
  loaded: false,
  error: '',
});

let pending = null;

async function fetchAll() {
  const results = await Promise.allSettled([api.getAssetCategories(), api.getAssetAreas(), api.getVendorOptions()]);
  const [categories, areas, vendors] = results;
  state.categories = categories.status === 'fulfilled' && Array.isArray(categories.value.data) ? categories.value.data : [];
  state.areas = areas.status === 'fulfilled' && Array.isArray(areas.value.data) ? areas.value.data : [];
  state.vendors = vendors.status === 'fulfilled' && Array.isArray(vendors.value.data) ? vendors.value.data : [];
  const failed = results.find((r) => r.status === 'rejected');
  state.error = failed ? '讀取類別、區域或廠商失敗：' + api.getErrorMessage(failed.reason) : '';
  state.loaded = true;
}

export default {
  state,
  load() {
    if (!pending) {
      pending = fetchAll();
    }
    return pending;
  },
  reload() {
    pending = fetchAll();
    return pending;
  },
  activeCategories() {
    return state.categories.filter((c) => c.isActive);
  },
  activeAreas() {
    return state.areas.filter((a) => a.isActive);
  },
};
