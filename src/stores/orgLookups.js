// Job titles, shifts and staff options shared by the organization pages (stage B-3).
import { reactive } from 'vue';
import api from '../plugins/api';

const state = reactive({ jobTitles: [], shifts: [], staff: [], error: '' });
let pending = null;

async function fetchAll() {
  const results = await Promise.allSettled([api.getJobTitles(), api.getShifts(), api.getStaffOptions()]);
  const list = (r) => (r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []);
  state.jobTitles = list(results[0]);
  state.shifts = list(results[1]);
  state.staff = list(results[2]);
  const failed = results.find((r) => r.status === 'rejected');
  state.error = failed ? '讀取職務、班別或人員失敗：' + api.getErrorMessage(failed.reason) : '';
}

export default {
  state,
  load() {
    if (!pending) pending = fetchAll();
    return pending;
  },
  reload() {
    pending = fetchAll();
    return pending;
  },
};
