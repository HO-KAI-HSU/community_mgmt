/* eslint-disable no-undef */
// API layer for the admin back office (http://<config.host>/api/v1/...).
// - Adds "Authorization: Bearer <accessToken>" to every request.
// - On 401 TOKEN_EXPIRED, refreshes once (one refresh at a time) and retries the request.
// - On 401 UNAUTHENTICATED or a failed refresh, calls the handler set by setUnauthenticatedHandler.
// - Reads both error formats: new { success:false, error:{ code, message, details, traceId } }
//   and legacy { code, message, details }.
import axios from 'axios';
import qs from 'qs';
import session from './session';
import { parseContentDispositionFilename } from '../utils/download';

const ADMIN = '/api/v1/admin';

function hostBase() {
  const host = typeof config !== 'undefined' && config && config.host ? String(config.host) : '';
  return host.replace(/\/$/, '');
}

const client = axios.create({
  paramsSerializer: (params) => qs.stringify(params),
});

client.interceptors.request.use((requestConfig) => {
  requestConfig.baseURL = hostBase();
  const token = session.getAccessToken();
  if (token && !requestConfig.skipAuth) {
    requestConfig.headers = requestConfig.headers || {};
    requestConfig.headers.Authorization = `Bearer ${token}`;
  }
  return requestConfig;
});

let unauthenticatedHandler = null;
let refreshPromise = null;

function notifyUnauthenticated() {
  if (typeof unauthenticatedHandler === 'function') {
    unauthenticatedHandler();
  }
}

function refreshTokens() {
  if (!refreshPromise) {
    const refreshToken = session.getRefreshToken();
    refreshPromise = (refreshToken
      ? client.post(`${ADMIN}/auth/refresh`, { refreshToken }, { skipAuth: true })
      : Promise.reject(new Error('沒有可用的登入資訊'))
    )
      .then((res) => {
        session.save(res.data.data);
        return res.data.data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Error bodies of blob requests (exports) arrive as Blob; turn JSON ones into objects.
async function normalizeBlobError(error) {
  const response = error && error.response;
  if (response && typeof Blob !== 'undefined' && response.data instanceof Blob) {
    try {
      response.data = JSON.parse(await response.data.text());
    } catch (parseError) {
      // not JSON; leave as is
    }
  }
}

function readErrorCode(error) {
  const data = error && error.response && error.response.data;
  if (!data || typeof data !== 'object') {
    return '';
  }
  if (data.error && typeof data.error === 'object') {
    return data.error.code || '';
  }
  return data.code || '';
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    await normalizeBlobError(error);
    const requestConfig = error.config || {};
    const status = error.response && error.response.status;
    if (status === 401 && !requestConfig.skipAuth) {
      if (readErrorCode(error) === 'TOKEN_EXPIRED' && !requestConfig._retried) {
        try {
          await refreshTokens();
        } catch (refreshError) {
          notifyUnauthenticated();
          throw error;
        }
        requestConfig._retried = true;
        return client(requestConfig);
      }
      notifyUnauthenticated();
    }
    throw error;
  }
);

function lowerFirst(text) {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function showLoading() {
  if (typeof window.blockUI === 'function') {
    window.blockUI();
  }
}

function hideLoading() {
  if (typeof window.unblockUI === 'function') {
    window.unblockUI();
  }
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default {
  client,

  // Called when the session can't be used any more (go back to the login page).
  setUnauthenticatedHandler(handler) {
    unauthenticatedHandler = handler;
  },

  // Full URL for a path returned by the API, e.g. "/api/v1/admin/files/..." or "/uploads/...".
  resolveUrl(path) {
    if (!path) {
      return '';
    }
    if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
      return path;
    }
    return `${hostBase()}${path.startsWith('/') ? '' : '/'}${path}`;
  },

  // Resolves with the ApiResponse body when success is true; otherwise throws an Error
  // carrying the axios response (read it with getErrorMessage / getFieldErrors).
  // options.quiet: no loading overlay (for background polling).
  async handle(requestPromise, options) {
    const quiet = !!(options && options.quiet);
    if (!quiet) showLoading();
    try {
      const res = await requestPromise;
      const body = res.data;
      if (body && body.success) {
        return body;
      }
      const failure = new Error((body && body.message) || '操作失敗');
      failure.response = res;
      throw failure;
    } finally {
      if (!quiet) hideLoading();
    }
  },

  get(url, params) {
    return this.handle(client.get(url, { params }));
  },
  quietGet(url, params) {
    return this.handle(client.get(url, { params }), { quiet: true });
  },
  post(url, data, options) {
    return this.handle(client.post(url, data, options));
  },
  put(url, data) {
    return this.handle(client.put(url, data));
  },
  patch(url, data) {
    return this.handle(client.patch(url, data));
  },
  delete(url) {
    return this.handle(client.delete(url));
  },

  // Downloads an export (format=xlsx). The API returns JSON instead of a file when it fails.
  download(url, params) {
    return this.downloadFile(url, Object.assign({}, params, { format: 'xlsx' }));
  },

  // Downloads any file the API serves as an attachment (e.g. an import template).
  async downloadFile(url, params) {
    showLoading();
    try {
      const res = await client.get(url, {
        params,
        responseType: 'blob',
      });
      const contentType = String(res.headers['content-type'] || '');
      if (contentType.includes('json')) {
        const body = JSON.parse(await res.data.text());
        const failure = new Error('匯出失敗');
        failure.response = { status: res.status, data: body };
        throw failure;
      }
      const fileName = parseContentDispositionFilename(res.headers['content-disposition']) || 'export.xlsx';
      saveBlob(res.data, fileName);
    } finally {
      hideLoading();
    }
  },

  getErrorCode(e) {
    return readErrorCode(e);
  },

  // A message that can be shown to the user.
  getErrorMessage(e) {
    const response = e && e.response;
    const data = response && response.data;
    const status = response && response.status;

    if (data && typeof data === 'object') {
      if (data.error && typeof data.error === 'object') {
        const message = data.error.message || '';
        const traceId = data.error.traceId;
        if (status >= 500 || data.error.code === 'INTERNAL_ERROR') {
          return `${message || '伺服器發生錯誤，請稍後再試'}${traceId ? `（追蹤碼：${traceId}）` : ''}`;
        }
        if (message) {
          return message;
        }
      }
      if (typeof data.message === 'string' && data.message) {
        return data.message;
      }
      if (typeof data.title === 'string' && data.title) {
        return data.title;
      }
      if (typeof data.error === 'string' && data.error) {
        return data.error;
      }
      if (Array.isArray(data.errors) && data.errors.length) {
        return data.errors.join('; ');
      }
      if (data.errors && typeof data.errors === 'object') {
        const messages = Object.values(data.errors).flat().filter(Boolean);
        if (messages.length) {
          return messages.join('; ');
        }
      }
    }
    if (typeof data === 'string' && data) {
      return data;
    }
    if (response && status) {
      return `伺服器回應錯誤（狀態碼 ${status}）`;
    }
    if (e && e.request && !response) {
      return '無法連線到伺服器，請確認網路或稍後再試';
    }
    if (e && e.message) {
      return e.message;
    }
    return '發生未知錯誤，請稍後再試';
  },

  // error.details[] messages as plain strings (e.g. the households a 409 lists).
  getErrorDetails(e) {
    const data = e && e.response && e.response.data;
    const details = data && typeof data === 'object' ? (data.error && data.error.details) || data.details : null;
    if (!Array.isArray(details)) {
      return [];
    }
    return details
      .map((item) => (item && typeof item === 'object' ? item.message || item.field || '' : String(item || '')))
      .filter(Boolean);
  },

  // Field errors as { fieldName: message }, from error.details[] (or ASP.NET "errors").
  getFieldErrors(e) {
    const data = e && e.response && e.response.data;
    const result = {};
    if (!data || typeof data !== 'object') {
      return result;
    }
    const details = (data.error && data.error.details) || data.details;
    if (Array.isArray(details)) {
      details.forEach((item) => {
        if (item && item.field && item.message && !result[lowerFirst(item.field)]) {
          result[lowerFirst(item.field)] = item.message;
        }
      });
    }
    if (data.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
      Object.keys(data.errors).forEach((key) => {
        const messages = [].concat(data.errors[key]).filter(Boolean);
        if (messages.length && !result[lowerFirst(key)]) {
          result[lowerFirst(key)] = messages[0];
        }
      });
    }
    return result;
  },

  // ====== Login (stage A) ======
  login(account, password) {
    return this.post(`${ADMIN}/auth/login`, { account, password }, { skipAuth: true });
  },
  logout(refreshToken) {
    return this.handle(client.post(`${ADMIN}/auth/logout`, { refreshToken }, { skipAuth: true }));
  },
  getMe() {
    return this.get(`${ADMIN}/auth/me`);
  },
  changePassword(currentPassword, newPassword) {
    return this.post(`${ADMIN}/auth/password`, { currentPassword, newPassword });
  },

  // ====== Back-office accounts (stage A, section 4) ======
  // params: keyword, staffRoleId, status, inactiveOnly, page, pageSize
  getStaffAccounts(params) {
    return this.get(`${ADMIN}/staff-accounts`, params);
  },
  exportStaffAccounts(params) {
    return this.download(`${ADMIN}/staff-accounts`, params);
  },
  getStaffAccountCandidates(keyword) {
    return this.get(`${ADMIN}/staff-accounts/candidates`, { keyword });
  },
  createStaffAccount(userUid, staffRoleId) {
    return this.post(`${ADMIN}/staff-accounts`, { userUid, staffRoleId });
  },
  // data: { staffRoleId?, staffStatus? }
  updateStaffAccount(userUid, data) {
    return this.patch(`${ADMIN}/staff-accounts/${userUid}`, data);
  },
  deleteStaffAccount(userUid) {
    return this.delete(`${ADMIN}/staff-accounts/${userUid}`);
  },
  revokeStaffSessions(userUid) {
    return this.post(`${ADMIN}/staff-accounts/${userUid}/revoke-sessions`);
  },

  // ====== Roles and permissions (section 5) ======
  getPermissionModules() {
    return this.get(`${ADMIN}/permission-modules`);
  },
  getStaffRoles() {
    return this.get(`${ADMIN}/staff-roles`);
  },
  createStaffRole(name) {
    return this.post(`${ADMIN}/staff-roles`, { name });
  },
  renameStaffRole(id, name) {
    return this.patch(`${ADMIN}/staff-roles/${id}`, { name });
  },
  deleteStaffRole(id) {
    return this.delete(`${ADMIN}/staff-roles/${id}`);
  },
  // permissions: [{ module, view, edit, export }]
  setStaffRolePermissions(id, permissions) {
    return this.put(`${ADMIN}/staff-roles/${id}/permissions`, { permissions });
  },

  // ====== Audit and API access logs (section 6) ======
  // params: from, to (yyyy-MM-dd), module, channel, userUid, keyword, page, pageSize
  getAuditLogs(params) {
    return this.get(`${ADMIN}/audit-logs`, params);
  },
  exportAuditLogs(params) {
    return this.download(`${ADMIN}/audit-logs`, params);
  },
  // params: from, to, userUid, method ("GET,POST"), module, status, keyword, traceId, page, pageSize
  getApiAccessLogs(params) {
    return this.get(`${ADMIN}/api-access-logs`, params);
  },
  getApiAccessLog(id) {
    return this.get(`${ADMIN}/api-access-logs/${id}`);
  },
  exportApiAccessLogs(params) {
    return this.download(`${ADMIN}/api-access-logs`, params);
  },

  // ====== Settings, lookups, dashboard (sections 7–9) ======
  getSettings() {
    return this.get(`${ADMIN}/settings`);
  },
  // All fields every time (PUT replaces the whole set; a missing alarmEscalateMinutes is kept).
  updateSettings(settings) {
    return this.put(`${ADMIN}/settings`, settings);
  },
  getBuildings() {
    return this.get(`${ADMIN}/buildings`);
  },
  getHouseholdOptions(params) {
    return this.get(`${ADMIN}/households/options`, params);
  },
  getDashboardSummary() {
    return this.get(`${ADMIN}/dashboard/summary`);
  },

  // ====== Rule types (section 10) ======
  getRuleTypes() {
    return this.get(`${ADMIN}/rule-types`);
  },
  createRuleType(data) {
    return this.post(`${ADMIN}/rule-types`, data);
  },
  // data: { name?, sort?, isActive? }
  updateRuleType(id, data) {
    return this.patch(`${ADMIN}/rule-types/${id}`, data);
  },

  // ====== Announcements (section 11) ======
  // params: type, status, keyword, from, to, page, pageSize
  getAnnouncements(params) {
    return this.get(`${ADMIN}/announcements`, params);
  },
  exportAnnouncements(params) {
    return this.download(`${ADMIN}/announcements`, params);
  },
  getAnnouncement(uid) {
    return this.get(`${ADMIN}/announcements/${uid}`);
  },
  createAnnouncement(data) {
    return this.post(`${ADMIN}/announcements`, data);
  },
  // Fields left out stay unchanged; send clearEndDate: true to remove the end date.
  updateAnnouncement(uid, data) {
    return this.patch(`${ADMIN}/announcements/${uid}`, data);
  },
  deleteAnnouncement(uid) {
    return this.delete(`${ADMIN}/announcements/${uid}`);
  },
  publishAnnouncement(uid, push) {
    return this.post(`${ADMIN}/announcements/${uid}/publish`, { push: !!push });
  },
  unpublishAnnouncement(uid) {
    return this.post(`${ADMIN}/announcements/${uid}/unpublish`);
  },
  // kind: "image" | "attachment"; up to 5 files -> [{ fileKey, fileName, url, size }]
  uploadAnnouncementFiles(kind, files) {
    const formData = new FormData();
    formData.append('kind', kind);
    files.forEach((file) => formData.append('files', file));
    return this.post(`${ADMIN}/announcements/files`, formData);
  },

  // ====== Calendar (section 12) ======
  // params: from, to (required, yyyy-MM-dd), category ("event,meeting")
  getCalendarEvents(params) {
    return this.get(`${ADMIN}/calendar`, params);
  },
  createCalendarEvent(data) {
    return this.post(`${ADMIN}/calendar`, data);
  },
  updateCalendarEvent(id, data) {
    return this.patch(`${ADMIN}/calendar/${id}`, data);
  },
  deleteCalendarEvent(id) {
    return this.delete(`${ADMIN}/calendar/${id}`);
  },

  // ====== Push messages (section 13) ======
  // data: { targetType, targetValue, title, body }
  sendPushMessage(data) {
    return this.post(`${ADMIN}/push-messages`, data);
  },
  // quiet: no loading overlay (auto refresh while messages are still sending).
  getPushMessages(params, quiet) {
    const url = `${ADMIN}/push-messages`;
    return quiet ? this.quietGet(url, params) : this.get(url, params);
  },
  getPushDeliveries(id, params) {
    return this.get(`${ADMIN}/push-messages/${id}/deliveries`, params);
  },

  // ====== Assets and vendors (stage B-1, spec 08) ======
  getAssetCategories() {
    return this.get(`${ADMIN}/asset-categories`);
  },
  createAssetCategory(data) {
    return this.post(`${ADMIN}/asset-categories`, data);
  },
  updateAssetCategory(id, data) {
    return this.patch(`${ADMIN}/asset-categories/${id}`, data);
  },
  getAssetAreas() {
    return this.get(`${ADMIN}/asset-areas`);
  },
  createAssetArea(data) {
    return this.post(`${ADMIN}/asset-areas`, data);
  },
  updateAssetArea(id, data) {
    return this.patch(`${ADMIN}/asset-areas/${id}`, data);
  },

  // params: keyword, status, serviceCategory, page, pageSize
  getVendors(params) {
    return this.get(`${ADMIN}/vendors`, params);
  },
  exportVendors(params) {
    return this.download(`${ADMIN}/vendors`, params);
  },
  getVendorOptions() {
    return this.get(`${ADMIN}/vendors/options`);
  },
  getVendor(uid) {
    return this.get(`${ADMIN}/vendors/${uid}`);
  },
  createVendor(data) {
    return this.post(`${ADMIN}/vendors`, data);
  },
  updateVendor(uid, data) {
    return this.patch(`${ADMIN}/vendors/${uid}`, data);
  },

  // params: keyword, categoryId, areaId, vendorUid, status ("in_use,idle"), kind, isLoanable, page, pageSize
  getAssets(params) {
    return this.get(`${ADMIN}/assets`, params);
  },
  exportAssets(params) {
    return this.download(`${ADMIN}/assets`, params);
  },
  // Same filters as getAssets except status.
  getAssetStatusCounts(params) {
    return this.get(`${ADMIN}/assets/status-counts`, params);
  },
  getAsset(uid) {
    return this.get(`${ADMIN}/assets/${uid}`);
  },
  createAsset(data) {
    return this.post(`${ADMIN}/assets`, data);
  },
  // status and areaId can't change here; use addAssetChange.
  updateAsset(uid, data) {
    return this.patch(`${ADMIN}/assets/${uid}`, data);
  },
  deleteAsset(uid) {
    return this.delete(`${ADMIN}/assets/${uid}`);
  },
  // One photo -> [{ fileKey, fileName, url, size }]
  uploadAssetPhoto(file) {
    const formData = new FormData();
    formData.append('files', file);
    return this.post(`${ADMIN}/assets/files`, formData);
  },
  // data: { type, cost?, reason?, toStatus?, toAreaId? } -> asset detail
  addAssetChange(uid, data) {
    return this.post(`${ADMIN}/assets/${uid}/changes`, data);
  },
  downloadAssetImportTemplate() {
    return this.downloadFile(`${ADMIN}/assets/import-template`);
  },
  // Both send the same xlsx; commit checks it again and writes only when every row is valid.
  validateAssetImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/assets/import/validate`, formData);
  },
  commitAssetImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/assets/import/commit`, formData);
  },

  // params: status (active | overdue | returned), assetUid, householdUid, keyword, from, to, page, pageSize
  getAssetLoans(params) {
    return this.get(`${ADMIN}/asset-loans`, params);
  },
  exportAssetLoans(params) {
    return this.download(`${ADMIN}/asset-loans`, params);
  },
  createAssetLoan(data) {
    return this.post(`${ADMIN}/asset-loans`, data);
  },
  // data: { returnCondition: good | damaged | missing, returnNote }
  returnAssetLoan(id, data) {
    return this.post(`${ADMIN}/asset-loans/${id}/return`, data);
  },

  // ====== Vendor contracts and licenses (stage B-2, spec 09 §1) ======
  getVendorContracts(uid) {
    return this.get(`${ADMIN}/vendors/${uid}/contracts`);
  },
  createVendorContract(uid, data) {
    return this.post(`${ADMIN}/vendors/${uid}/contracts`, data);
  },
  updateVendorContract(id, data) {
    return this.patch(`${ADMIN}/vendor-contracts/${id}`, data);
  },
  deleteVendorContract(id) {
    return this.delete(`${ADMIN}/vendor-contracts/${id}`);
  },
  getVendorLicenses(uid) {
    return this.get(`${ADMIN}/vendors/${uid}/licenses`);
  },
  createVendorLicense(uid, data) {
    return this.post(`${ADMIN}/vendors/${uid}/licenses`, data);
  },
  // Send clearExpiresOn: true to remove the expiry date.
  updateVendorLicense(id, data) {
    return this.patch(`${ADMIN}/vendor-licenses/${id}`, data);
  },
  deleteVendorLicense(id) {
    return this.delete(`${ADMIN}/vendor-licenses/${id}`);
  },
  // One file -> { fileKey, fileName, url, size }
  uploadVendorFile(file) {
    const formData = new FormData();
    formData.append('files', file);
    return this.post(`${ADMIN}/vendors/files`, formData);
  },
  getExpiringVendorItems(days = 60) {
    return this.get(`${ADMIN}/vendors/expiring`, { days });
  },

  // ====== Maintenance (spec 09 §2–6) ======
  // params: status, vendorUid, keyword, page, pageSize
  getMaintenancePlans(params) {
    return this.get(`${ADMIN}/maintenance-plans`, params);
  },
  exportMaintenancePlans(params) {
    return this.download(`${ADMIN}/maintenance-plans`, params);
  },
  getMaintenancePlan(uid) {
    return this.get(`${ADMIN}/maintenance-plans/${uid}`);
  },
  createMaintenancePlan(data) {
    return this.post(`${ADMIN}/maintenance-plans`, data);
  },
  updateMaintenancePlan(uid, data) {
    return this.patch(`${ADMIN}/maintenance-plans/${uid}`, data);
  },
  endMaintenancePlan(uid) {
    return this.post(`${ADMIN}/maintenance-plans/${uid}/end`);
  },
  // items: [{ assetUid, period, frequency } | { assetCategoryId, title, period, frequency }] -> plan detail
  addMaintenanceItems(uid, items) {
    return this.post(`${ADMIN}/maintenance-plans/${uid}/items`, { items });
  },
  updateMaintenanceItem(id, data) {
    return this.patch(`${ADMIN}/maintenance-items/${id}`, data);
  },
  deleteMaintenanceItem(id) {
    return this.delete(`${ADMIN}/maintenance-items/${id}`);
  },
  // params: from, to (≤ 93 days), status, planUid, assetUid
  getMaintenanceSchedules(params) {
    return this.get(`${ADMIN}/maintenance-schedules`, params);
  },
  skipMaintenanceSchedule(id, reason) {
    return this.post(`${ADMIN}/maintenance-schedules/${id}/skip`, { reason });
  },
  // params: planUid, itemId, assetUid, from, to, page, pageSize
  getMaintenanceRecords(params) {
    return this.get(`${ADMIN}/maintenance-records`, params);
  },
  exportMaintenanceRecords(params) {
    return this.download(`${ADMIN}/maintenance-records`, params);
  },
  createMaintenanceRecord(data) {
    return this.post(`${ADMIN}/maintenance-records`, data);
  },
  // Up to 3 photos -> [{ fileKey, fileName, url, size }]
  uploadMaintenancePhotos(files) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return this.post(`${ADMIN}/maintenance/files`, formData);
  },
  // -> { code, reportUrl, validUntil }; shown only once, the old code stops working
  createMaintenanceReportCode(uid) {
    return this.post(`${ADMIN}/maintenance-plans/${uid}/report-code`);
  },
  disableMaintenanceReportCode(uid) {
    return this.delete(`${ADMIN}/maintenance-plans/${uid}/report-code`);
  },

  // ====== Organization (stage B-3, spec 10 §1–6) ======
  getJobTitles() {
    return this.get(`${ADMIN}/job-titles`);
  },
  createJobTitle(data) {
    return this.post(`${ADMIN}/job-titles`, data);
  },
  updateJobTitle(id, data) {
    return this.patch(`${ADMIN}/job-titles/${id}`, data);
  },
  getShifts() {
    return this.get(`${ADMIN}/shifts`);
  },
  // Only lateGraceMinutes can change here; names and times are edited on the patrol page.
  updateShiftGrace(id, lateGraceMinutes) {
    return this.patch(`${ADMIN}/shifts/${id}`, { lateGraceMinutes });
  },
  // params: keyword, jobTitleId, shiftId, employmentStatus, page, pageSize
  getStaff(params) {
    return this.get(`${ADMIN}/staff`, params);
  },
  exportStaff(params) {
    return this.download(`${ADMIN}/staff`, params);
  },
  getStaffOptions() {
    return this.get(`${ADMIN}/staff/options`);
  },
  getStaffMember(uid) {
    return this.get(`${ADMIN}/staff/${uid}`);
  },
  createStaffMember(data) {
    return this.post(`${ADMIN}/staff`, data);
  },
  updateStaffMember(uid, data) {
    return this.patch(`${ADMIN}/staff/${uid}`, data);
  },
  createStaffLicense(uid, data) {
    return this.post(`${ADMIN}/staff/${uid}/licenses`, data);
  },
  updateStaffLicense(id, data) {
    return this.patch(`${ADMIN}/staff-licenses/${id}`, data);
  },
  deleteStaffLicense(id) {
    return this.delete(`${ADMIN}/staff-licenses/${id}`);
  },
  // One file -> { fileKey, fileName, url, size }
  uploadStaffFile(file) {
    const formData = new FormData();
    formData.append('files', file);
    return this.post(`${ADMIN}/staff/files`, formData);
  },
  // params: from, to (≤ 93 days), staffUid, shiftId, status ("late,missing_out"), page, pageSize
  getAttendance(params) {
    return this.get(`${ADMIN}/attendance`, params);
  },
  exportAttendance(params) {
    return this.download(`${ADMIN}/attendance`, params);
  },
  // params: status (pending | approved | rejected), staffUid, page, pageSize
  getAttendanceCorrections(params) {
    return this.get(`${ADMIN}/attendance/corrections`, params);
  },
  approveAttendanceCorrection(id) {
    return this.post(`${ADMIN}/attendance/corrections/${id}/approve`);
  },
  rejectAttendanceCorrection(id, reason) {
    return this.post(`${ADMIN}/attendance/corrections/${id}/reject`, { reason });
  },
  // params: from, to, staffUid, acknowledged, page, pageSize
  getHandoverLogs(params) {
    return this.get(`${ADMIN}/handover-logs`, params);
  },
  exportHandoverLogs(params) {
    return this.download(`${ADMIN}/handover-logs`, params);
  },
  getCommitteeTerms() {
    return this.get(`${ADMIN}/committee-terms`);
  },
  getCommitteeTerm(id) {
    return this.get(`${ADMIN}/committee-terms/${id}`);
  },
  createCommitteeTerm(data) {
    return this.post(`${ADMIN}/committee-terms`, data);
  },
  updateCommitteeTerm(id, data) {
    return this.patch(`${ADMIN}/committee-terms/${id}`, data);
  },
  createCommitteeMember(termId, data) {
    return this.post(`${ADMIN}/committee-terms/${termId}/members`, data);
  },
  // Resign with status: "resigned"
  updateCommitteeMember(id, data) {
    return this.patch(`${ADMIN}/committee-members/${id}`, data);
  },
  // Activated APP accounts for binding (≤ 20). params: keyword, role, householdUid
  getAppAccountOptions(params) {
    return this.get(`${ADMIN}/app-accounts/options`, params);
  },
  // params: category, keyword
  getDirectory(params) {
    return this.get(`${ADMIN}/directory`, params);
  },
  createDirectoryEntry(data) {
    return this.post(`${ADMIN}/directory`, data);
  },
  updateDirectoryEntry(id, data) {
    return this.patch(`${ADMIN}/directory/${id}`, data);
  },
  deleteDirectoryEntry(id) {
    return this.delete(`${ADMIN}/directory/${id}`);
  },

  // ====== Households and ownership (stage B-4, spec 11) ======
  getHouseholdTree(includeInactive = false) {
    return this.get(`${ADMIN}/households/tree`, includeInactive ? { includeInactive: true } : undefined);
  },
  // params: building, floor, householdType, activation, keyword, includeInactive, page, pageSize
  getHouseholds(params) {
    return this.get(`${ADMIN}/households`, params);
  },
  exportHouseholds(params) {
    return this.download(`${ADMIN}/households`, params);
  },
  getHouseholdSummary() {
    return this.get(`${ADMIN}/households/summary`);
  },
  getHousehold(uid) {
    return this.get(`${ADMIN}/households/${encodeURIComponent(uid)}`);
  },
  createHousehold(data) {
    return this.post(`${ADMIN}/households`, data);
  },
  // clearExclusiveArea / clearOwnershipRatio: true to reset; householdUid can't change.
  updateHousehold(uid, data) {
    return this.patch(`${ADMIN}/households/${encodeURIComponent(uid)}`, data);
  },
  // Owner writes return the whole household detail.
  addHouseholdOwner(uid, data) {
    return this.post(`${ADMIN}/households/${encodeURIComponent(uid)}/owners`, data);
  },
  updateHouseholdOwner(id, data) {
    return this.patch(`${ADMIN}/household-owners/${id}`, data);
  },
  deleteHouseholdOwner(id) {
    return this.delete(`${ADMIN}/household-owners/${id}`);
  },
  // Can't be undone: the account goes back to pending and is logged out of the APP.
  unbindHouseholdAccount(uid, userUid, reason) {
    return this.post(`${ADMIN}/households/${encodeURIComponent(uid)}/accounts/${userUid}/unbind`, reason ? { reason } : {});
  },
  getActivations(params) {
    return this.get(`${ADMIN}/activations`, params);
  },
  approveActivation(userUid, householdUid, displayName) {
    return this.post(`${ADMIN}/activations/${userUid}/approve`, displayName ? { householdUid, displayName } : { householdUid });
  },
  rejectActivation(userUid, reason) {
    return this.post(`${ADMIN}/activations/${userUid}/reject`, { reason });
  },
  downloadHouseholdImportTemplate() {
    return this.downloadFile(`${ADMIN}/households/import-template`);
  },
  validateHouseholdImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/households/import/validate`, formData);
  },
  commitHouseholdImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/households/import/commit`, formData);
  },

  // ====== Owners' meetings (stage B-5, spec 12 §1–6) ======
  // params: status, year, page, pageSize
  getMeetings(params) {
    return this.get(`${ADMIN}/meetings`, params);
  },
  getMeeting(uid) {
    return this.get(`${ADMIN}/meetings/${uid}`);
  },
  createMeeting(data) {
    return this.post(`${ADMIN}/meetings`, data);
  },
  // notify: true re-notifies residents after a published meeting's date, time or place changes.
  // minutesAnnouncementUid: "" unlinks the minutes.
  updateMeeting(uid, data) {
    return this.patch(`${ADMIN}/meetings/${uid}`, data);
  },
  deleteMeeting(uid) {
    return this.delete(`${ADMIN}/meetings/${uid}`);
  },
  publishMeeting(uid) {
    return this.post(`${ADMIN}/meetings/${uid}/publish`);
  },
  closeMeeting(uid) {
    return this.post(`${ADMIN}/meetings/${uid}/close`);
  },
  // Agenda or proxy form template (one file) -> { fileKey, fileName, url }
  uploadMeetingFile(file) {
    const formData = new FormData();
    formData.append('files', file);
    return this.post(`${ADMIN}/meetings/files`, formData);
  },
  // -> { attendeeCount, totalRatio, missing }; 409 lists households without a share unless allowMissing
  generateMeetingAttendees(uid, allowMissing) {
    return this.post(`${ADMIN}/meetings/${uid}/attendees/generate`, { allowMissing: !!allowMissing });
  },
  // Not paged. params: keyword, status (absent | present | proxy | left), building
  getMeetingAttendees(uid, params, quiet) {
    const url = `${ADMIN}/meetings/${uid}/attendees`;
    return quiet ? this.quietGet(url, params) : this.get(url, params);
  },
  // Includes a signature column for printing.
  exportMeetingAttendees(uid, params) {
    return this.download(`${ADMIN}/meetings/${uid}/attendees`, params);
  },
  // Check-in endpoints need only meeting:view and return { attendee, quorum }.
  // data: { mode: "self" } | { mode: "proxy", proxyName, proxyDocumentReceived }
  checkInMeetingAttendee(id, data) {
    return this.post(`${ADMIN}/meeting-attendees/${id}/check-in`, data);
  },
  checkOutMeetingAttendee(id) {
    return this.post(`${ADMIN}/meeting-attendees/${id}/check-out`);
  },
  resetMeetingAttendee(id) {
    return this.post(`${ADMIN}/meeting-attendees/${id}/reset`);
  },
  uploadProxyDocument(id, file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/meeting-attendees/${id}/proxy-document`, formData);
  },
  getMeetingQuorum(uid, quiet) {
    const url = `${ADMIN}/meetings/${uid}/quorum`;
    return quiet ? this.quietGet(url) : this.get(url);
  },
  getMeetingMotions(uid) {
    return this.get(`${ADMIN}/meetings/${uid}/motions`);
  },
  exportMeetingMotions(uid) {
    return this.download(`${ADMIN}/meetings/${uid}/motions`);
  },
  // data: { title, content, resolutionType (ordinary | special), seq?, note? }
  createMeetingMotion(uid, data) {
    return this.post(`${ADMIN}/meetings/${uid}/motions`, data);
  },
  updateMeetingMotion(id, data) {
    return this.patch(`${ADMIN}/meeting-motions/${id}`, data);
  },
  deleteMeetingMotion(id) {
    return this.delete(`${ADMIN}/meeting-motions/${id}`);
  },
  // Either { approveAttendeeIds, rejectAttendeeIds } or
  // { approveHouseholds, approveRatio, rejectHouseholds, rejectRatio } (ratios in %)
  voteMeetingMotion(id, data) {
    return this.post(`${ADMIN}/meeting-motions/${id}/vote`, data);
  },
  resetMeetingMotionVote(id) {
    return this.post(`${ADMIN}/meeting-motions/${id}/reset-vote`);
  },

  // ====== Alarms (stage B-6, spec 13 §1–4) ======
  // params: status (default "unresolved", "" = all), level ("3,4"), from, to, category, pointId,
  // sourceId (0 = manual), keyword, page, pageSize
  getAlarms(params) {
    return this.get(`${ADMIN}/alarms`, params);
  },
  exportAlarms(params) {
    return this.download(`${ADMIN}/alarms`, params);
  },
  // Detail includes logs (oldest first).
  getAlarm(id) {
    return this.get(`${ADMIN}/alarms/${id}`);
  },
  // { level, message, pointId | location, occurredAt, note }
  createAlarm(data) {
    return this.post(`${ADMIN}/alarms`, data);
  },
  acknowledgeAlarm(id, note) {
    return this.post(`${ADMIN}/alarms/${id}/acknowledge`, { note: note || null });
  },
  resolveAlarm(id, note) {
    return this.post(`${ADMIN}/alarms/${id}/resolve`, { note });
  },
  addAlarmNote(id, note) {
    return this.post(`${ADMIN}/alarms/${id}/notes`, { note });
  },
  // Header badge and home banner; polled every 60 s without the loading overlay.
  getAlarmSummary() {
    return this.quietGet(`${ADMIN}/alarms/summary`);
  },
  // params: keyword, sourceId (0 = manual), category, alertsEnabled, page, pageSize
  getAlarmPoints(params) {
    return this.get(`${ADMIN}/alarm-points`, params);
  },
  getAlarmPointCategories() {
    return this.get(`${ADMIN}/alarm-points/categories`);
  },
  createAlarmPoint(data) {
    return this.post(`${ADMIN}/alarm-points`, data);
  },
  // pointCode and source can't change.
  updateAlarmPoint(id, data) {
    return this.patch(`${ADMIN}/alarm-points/${id}`, data);
  },
  // Sources need account:view / account:edit. Create and rotate-secret return the secret once.
  getAlarmSources() {
    return this.get(`${ADMIN}/alarm-sources`);
  },
  createAlarmSource(data) {
    return this.post(`${ADMIN}/alarm-sources`, data);
  },
  updateAlarmSource(id, data) {
    return this.patch(`${ADMIN}/alarm-sources/${id}`, data);
  },
  // The old secret stops working at once.
  rotateAlarmSourceSecret(id) {
    return this.post(`${ADMIN}/alarm-sources/${id}/rotate-secret`);
  },

  // ====== Visitors (stage C-1, spec 14 §1) ======
  // params: status ("booked,arrived"), date, from, to (expectedDate), householdUid, purposeType, source, keyword, page, pageSize
  getVisitors(params) {
    return this.get(`${ADMIN}/visitors`, params);
  },
  exportVisitors(params) {
    return this.download(`${ADMIN}/visitors`, params);
  },
  // { onSite, onSitePeople, todayBooked, todayArrived }
  getVisitorCounts() {
    return this.get(`${ADMIN}/visitors/counts`);
  },
  getVisitor(uid) {
    return this.get(`${ADMIN}/visitors/${uid}`);
  },
  // Desk check-in: the visitor is on site at once.
  createVisitor(data) {
    return this.post(`${ADMIN}/visitors`, data);
  },
  updateVisitor(uid, data) {
    return this.patch(`${ADMIN}/visitors/${uid}`, data);
  },
  arriveVisitor(uid, data) {
    return this.post(`${ADMIN}/visitors/${uid}/arrive`, data || {});
  },
  leaveVisitor(uid, note) {
    return this.post(`${ADMIN}/visitors/${uid}/leave`, note ? { note } : {});
  },
  // Only for visitors who left today (Taiwan date).
  undoLeaveVisitor(uid) {
    return this.post(`${ADMIN}/visitors/${uid}/undo-leave`);
  },
  cancelVisitor(uid, reason) {
    return this.post(`${ADMIN}/visitors/${uid}/cancel`, reason ? { reason } : {});
  },
  // -> { fileKey, fileName, url }; send fileKey as photoKey.
  uploadVisitorPhoto(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.post(`${ADMIN}/visitors/files`, formData);
  },

  // ====== Feedback (stage C-1, spec 14 §5–6) ======
  // params: status (default "unresolved", "" = all), category, from, to, householdUid, awaitingReply, isImprovement, keyword, page, pageSize
  getFeedbackList(params) {
    return this.get(`${ADMIN}/feedback`, params);
  },
  exportFeedback(params) {
    return this.download(`${ADMIN}/feedback`, params);
  },
  // Detail includes messages (oldest first; the first one is the resident's original post).
  getFeedback(uid) {
    return this.get(`${ADMIN}/feedback/${uid}`);
  },
  // resolve: true also marks it resolved (the resident gets one notification).
  replyFeedback(uid, content, photos, resolve) {
    const formData = new FormData();
    formData.append('content', content || '');
    (photos || []).forEach((file) => formData.append('photos', file));
    if (resolve) formData.append('resolve', 'true');
    return this.post(`${ADMIN}/feedback/${uid}/replies`, formData);
  },
  // { status?, isImprovement? }
  updateFeedback(uid, data) {
    return this.patch(`${ADMIN}/feedback/${uid}`, data);
  },
  getFeedbackStats(year) {
    return this.get(`${ADMIN}/feedback/stats`, { year });
  },
  exportFeedbackStats(year) {
    return this.download(`${ADMIN}/feedback/stats`, { year });
  },

  // ====== Fees (stage C-3, spec 17 §1–5) ======
  // { current, upcoming, history }
  getFeeSettings() {
    return this.get(`${ADMIN}/fee-settings`);
  },
  // { effectiveMonth, unitPricePerPing, dueDay, autoGenerate }; the same month again overwrites.
  saveFeeSettings(data) {
    return this.put(`${ADMIN}/fee-settings`, data);
  },
  // Only a month that hasn't started.
  deleteFeeSettings(effectiveMonth) {
    return this.delete(`${ADMIN}/fee-settings/${effectiveMonth}`);
  },
  getFeeItems() {
    return this.get(`${ADMIN}/fee-items`);
  },
  createFeeItem(data) {
    return this.post(`${ADMIN}/fee-items`, data);
  },
  updateFeeItem(id, data) {
    return this.patch(`${ADMIN}/fee-items/${id}`, data);
  },
  // params: building, keyword, missingOnly, itemId, page, pageSize
  getFeeHouseholds(params) {
    return this.get(`${ADMIN}/fee-households`, params);
  },
  exportFeeHouseholds(params) {
    return this.download(`${ADMIN}/fee-households`, params);
  },
  // { fixedAmount (null = by area, 0 = exempt), items: [{ itemId, quantity }] (replaces all), note }
  saveFeeHousehold(householdUid, data) {
    return this.put(`${ADMIN}/fee-households/${encodeURIComponent(householdUid)}`, data);
  },
  // Notifies the household (409 within an hour of the last reminder).
  remindFeeHousehold(householdUid) {
    return this.post(`${ADMIN}/fee-households/${encodeURIComponent(householdUid)}/remind`);
  },
  // Pays the oldest unpaid bills first -> { receiptNo, amount, allocations: [{ billUid, billMonth, amount, status }] }
  payFeeHousehold(householdUid, data) {
    return this.post(`${ADMIN}/fee-households/${encodeURIComponent(householdUid)}/payments`, data);
  },
  // { month, allowMissing, notify, dryRun, householdUid } -> { month, created, skipped, missing, totalAmount }
  generateFeeBills(data) {
    return this.post(`${ADMIN}/fee-bills/generate`, data);
  },
  // [{ month, billCount, totalAmount, paidAmount, collectionRate, overdueCount }], newest first
  getFeeBillMonths() {
    return this.get(`${ADMIN}/fee-bills/months`);
  },
  // params: month, status, overdueOnly, building, householdUid, keyword, page, pageSize; meta.summary
  getFeeBills(params) {
    return this.get(`${ADMIN}/fee-bills`, params);
  },
  exportFeeBills(params) {
    return this.download(`${ADMIN}/fee-bills`, params);
  },
  // Detail includes lines and payments.
  getFeeBill(uid) {
    return this.get(`${ADMIN}/fee-bills/${uid}`);
  },
  recalculateFeeBill(uid) {
    return this.post(`${ADMIN}/fee-bills/${uid}/recalculate`);
  },
  // -> { recalculated, skipped }
  recalculateFeeMonth(month) {
    return this.post(`${ADMIN}/fee-bills/recalculate`, { month });
  },
  voidFeeBill(uid, reason) {
    return this.post(`${ADMIN}/fee-bills/${uid}/void`, { reason });
  },
  remindFeeBill(uid) {
    return this.post(`${ADMIN}/fee-bills/${uid}/remind`);
  },
  // { amount, method, paidOn, receiptNo (blank = auto), note } -> bill detail
  payFeeBill(uid, data) {
    return this.post(`${ADMIN}/fee-bills/${uid}/payments`, data);
  },
  // params: building, minMonths; meta.summary { householdCount, balance }
  getFeeArrears(params) {
    return this.get(`${ADMIN}/fee-bills/arrears`, params);
  },
  exportFeeArrears(params) {
    return this.download(`${ADMIN}/fee-bills/arrears`, params);
  },
  // params: from, to (required), method, keyword, page, pageSize; meta.summary { cash, transfer, other, total, count }
  getFeePayments(params) {
    return this.get(`${ADMIN}/fee-payments`, params);
  },
  exportFeePayments(params) {
    return this.download(`${ADMIN}/fee-payments`, params);
  },
  // Writes a negative record; the original stays.
  reverseFeePayment(id, reason) {
    return this.post(`${ADMIN}/fee-payments/${id}/reverse`, { reason });
  },

  // ====== KPI, signage, patrol reports, retention (stage C-4, spec 18) ======
  // params: { period: 'month', month } or { period: 'year', year }
  getKpi(params) {
    return this.get(`${ADMIN}/kpi`, params);
  },
  exportKpi(params) {
    return this.download(`${ADMIN}/kpi`, params);
  },
  getSignages() {
    return this.get(`${ADMIN}/signages`);
  },
  // Create and rotate-code return { code, url } once.
  createSignage(data) {
    return this.post(`${ADMIN}/signages`, data);
  },
  updateSignage(id, data) {
    return this.patch(`${ADMIN}/signages/${id}`, data);
  },
  // The old URL stops working at once.
  rotateSignageCode(id) {
    return this.post(`${ADMIN}/signages/${id}/rotate-code`);
  },
  // Same content as the public page (works for inactive signages too).
  getSignagePreview(id) {
    return this.get(`${ADMIN}/signages/${id}/preview`);
  },
  // params: lineId -> [{ pointId, name, pointCode, qrContent, lines }]
  getPatrolQrSheet(params) {
    return this.get(`${ADMIN}/patrol/points/qr-sheet`, params);
  },
  // params: from, to (≤93 days), classId, lineId, patrolUid, incompleteOnly, page, pageSize
  getPatrolTaskSummary(params) {
    return this.get(`${ADMIN}/patrol/tasks/summary`, params);
  },
  exportPatrolTaskSummary(params) {
    return this.download(`${ADMIN}/patrol/tasks/summary`, params);
  },
  // params: from, to (or taskId), classId, lineId, pointId, patrolUid, hasComment, hasPhoto, late, page, pageSize
  getPatrolCheckinRecords(params) {
    return this.get(`${ADMIN}/patrol/records`, params);
  },
  exportPatrolCheckinRecords(params) {
    return this.download(`${ADMIN}/patrol/records`, params);
  },
  // params: from, to, status, lineId, patrolUid, page, pageSize
  getPatrolIssues(params) {
    return this.get(`${ADMIN}/patrol/issues`, params);
  },
  exportPatrolIssues(params) {
    return this.download(`${ADMIN}/patrol/issues`, params);
  },
  // { status: open | in_progress | resolved, note }
  updatePatrolIssue(id, data) {
    return this.patch(`${ADMIN}/patrol/issues/${id}`, data);
  },
  getRetentionPolicies() {
    return this.get(`${ADMIN}/retention-policies`);
  },
  // [{ key, years }]
  saveRetentionPolicies(list) {
    return this.put(`${ADMIN}/retention-policies`, list);
  },
  // -> { key, years, pendingCount }
  previewRetention(key, years) {
    return this.get(`${ADMIN}/retention-policies/preview`, { key, years });
  },

  // ====== Uploads ======
  uploadFiles(url, formData) {
    return this.post(url, formData);
  },
  async uploadLogisticsImages(files) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    try {
      const res = await this.post(`${ADMIN}/logistics/images`, formData);
      return res && res.data !== undefined ? res.data : res;
    } catch (err) {
      throw new Error(this.getErrorMessage(err));
    }
  },

  // ====== Existing community endpoints (stage A4) ======
  // Lists page on the server: pageSize up to 100, or 1000 for lookup lists
  // (patrol class/line/point/person/management, facilities, rules). Empty or "*" = no filter.
  // The old LegacyMode required type/keyword strings, so "*" is still filled in.
  withListFilterDefaults(params) {
    return Object.assign({ type: '*', keyword: '*' }, params || {});
  },

  // Rules
  getRules(params) {
    return this.get(`${ADMIN}/rules`, this.withListFilterDefaults(params));
  },
  getRule(ruleUid) {
    return this.get(`${ADMIN}/rules/${ruleUid}`);
  },
  createRule(data) {
    return this.post(`${ADMIN}/rules`, data);
  },
  updateRule(ruleUid, data) {
    return this.patch(`${ADMIN}/rules/${ruleUid}`, data);
  },
  deleteRule(ruleUid) {
    return this.delete(`${ADMIN}/rules/${ruleUid}`);
  },

  // Facilities
  getFacilities(params) {
    return this.get(`${ADMIN}/facilities/list`, this.withListFilterDefaults(params));
  },
  getFacility(id) {
    return this.get(`${ADMIN}/facilities/${id}`);
  },
  createFacility(data) {
    return this.post(`${ADMIN}/facilities`, data);
  },
  updateFacility(id, data) {
    return this.patch(`${ADMIN}/facilities/${id}`, data);
  },
  deleteFacility(id) {
    return this.delete(`${ADMIN}/facilities/${id}`);
  },
  getFacilityReservations(params) {
    return this.get(`${ADMIN}/facilities/reservations/list`, this.withListFilterDefaults(params));
  },
  getFacilityReservation(id) {
    return this.get(`${ADMIN}/facilities/reservations/${id}`);
  },
  // `status` must be sent back unchanged; use approve/reject to change it.
  updateFacilityReservation(id, data) {
    return this.patch(`${ADMIN}/facilities/reservations/${id}`, data);
  },
  approveFacilityReservation(uid) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/approve`);
  },
  rejectFacilityReservation(uid, reason) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/reject`, { reason });
  },
  deleteFacilityReservation(id) {
    return this.delete(`${ADMIN}/facilities/reservations/${id}`);
  },
  // Stage C-2 (spec 15 §5). The reservation id in the routes above is the reservationUid.
  // params: status (in_use, auto, completed, no_show; comma separated), date or from/to, facilityId, householdUid, keyword, page, pageSize
  getFacilityUsage(params) {
    return this.get(`${ADMIN}/facilities/usage`, params);
  },
  exportFacilityUsage(params) {
    return this.download(`${ADMIN}/facilities/usage`, params);
  },
  // { inUse, autoCheckedOutToday, noShowToday }
  getFacilityUsageCounts() {
    return this.get(`${ADMIN}/facilities/usage/counts`);
  },
  checkinFacilityReservation(uid) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/checkin`);
  },
  checkoutFacilityReservation(uid) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/checkout`);
  },
  // Only before the slot ends.
  undoFacilityCheckout(uid) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/undo-checkout`);
  },
  revertFacilityNoShow(uid, reason) {
    return this.post(`${ADMIN}/facilities/reservations/${uid}/revert-no-show`, reason ? { reason } : {});
  },

  // Patrol
  getPatrolClasses(params) {
    return this.get(`${ADMIN}/patrol/class/list`, params);
  },
  createPatrolClass(data) {
    return this.post(`${ADMIN}/patrol/class`, data);
  },
  updatePatrolClass(id, data) {
    return this.patch(`${ADMIN}/patrol/class/${id}`, data);
  },
  deletePatrolClass(id) {
    return this.delete(`${ADMIN}/patrol/class/${id}`);
  },
  getPatrolLines(params) {
    return this.get(`${ADMIN}/patrol/line/list`, params);
  },
  createPatrolLine(data) {
    return this.post(`${ADMIN}/patrol/line`, data);
  },
  updatePatrolLine(id, data) {
    return this.patch(`${ADMIN}/patrol/line/${id}`, data);
  },
  deletePatrolLine(id) {
    return this.delete(`${ADMIN}/patrol/line/${id}`);
  },
  getPatrolPersons(params) {
    return this.get(`${ADMIN}/patrol/person/list`, params);
  },
  createPatrolPerson(data) {
    return this.post(`${ADMIN}/patrol/person`, data);
  },
  updatePatrolPerson(patrolUId, data) {
    return this.patch(`${ADMIN}/patrol/person/${patrolUId}`, data);
  },
  deletePatrolPerson(patrolUId) {
    return this.delete(`${ADMIN}/patrol/person/${patrolUId}`);
  },
  getPatrolPoints(params) {
    return this.get(`${ADMIN}/patrol/point/list`, params);
  },
  createPatrolPoint(data) {
    return this.post(`${ADMIN}/patrol/point`, data);
  },
  updatePatrolPoint(id, data) {
    return this.patch(`${ADMIN}/patrol/point/${id}`, data);
  },
  deletePatrolPoint(id) {
    return this.delete(`${ADMIN}/patrol/point/${id}`);
  },
  getPatrolManagements(params) {
    return this.get(`${ADMIN}/patrol/management/list`, params);
  },
  createPatrolManagement(data) {
    return this.post(`${ADMIN}/patrol/management`, data);
  },
  updatePatrolManagement(id, data) {
    return this.patch(`${ADMIN}/patrol/management/${id}`, data);
  },
  deletePatrolManagement(id) {
    return this.delete(`${ADMIN}/patrol/management/${id}`);
  },
  getPatrolTasks(params) {
    return this.get(`${ADMIN}/patrol/task/list`, params);
  },
  // Creates the tasks for one day now (no duplicates); date within ±7 days, default today.
  generatePatrolTasks(date) {
    return this.post(`${ADMIN}/patrol/tasks/generate`, date ? { date } : {});
  },
  getPatrolStatistics(params) {
    return this.get(`${ADMIN}/patrol/statistic/list`, params);
  },

  // Logistics. The legacy list endpoint requires status/type/keyword strings.
  getAdminLogistics(params) {
    return this.get(`${ADMIN}/logistics/list`, Object.assign({ status: '*' }, this.withListFilterDefaults(params)));
  },
  getAdminLogistic(uId) {
    return this.get(`${ADMIN}/logistics/${uId}`);
  },
  createAdminLogistic(data) {
    return this.post(`${ADMIN}/logistics`, data);
  },
  updateAdminLogistic(uId, data) {
    return this.patch(`${ADMIN}/logistics/${uId}`, data);
  },
  deleteAdminLogistic(uId) {
    return this.delete(`${ADMIN}/logistics/${uId}`);
  },
  // Manual pickup: who picked it up plus a PNG signature (both required).
  pickupLogistic(uId, pickedupBy, signature) {
    const formData = new FormData();
    formData.append('pickedupBy', pickedupBy);
    formData.append('signature', signature, 'signature.png');
    return this.post(`${ADMIN}/logistics/${uId}/pickup`, formData);
  },
  // Only unclaimed packages can be returned (409 otherwise).
  returnLogistic(uId, reason) {
    return this.post(`${ADMIN}/logistics/${uId}/return`, { reason });
  },
  // Stage C-2 (spec 15 §1–2).
  // { items: [...], notify } -> { results: [{ index, result: created|invalid|duplicate, uid, serialNo, message }] }
  createLogisticsBatch(items, notify) {
    return this.post(`${ADMIN}/logistics/batch`, { items, notify: notify !== false });
  },
  // -> ["一般包裹", "大型包裹", ...]; temperature is a separate field.
  getLogisticsTypes() {
    return this.get(`${ADMIN}/logistics/types`);
  },
  // -> ["王小美", ...]
  getLogisticsRecipients(householdUid) {
    return this.get(`${ADMIN}/logistics/recipients`, { householdUid });
  },
  // Notifies the household now; doesn't count toward reminderCount.
  remindLogistic(uid) {
    return this.post(`${ADMIN}/logistics/${uid}/remind`);
  },
  registerLogisticReturn(uid, data) {
    return this.post(`${ADMIN}/logistics/${uid}/return-register`, data);
  },
  markLogisticReturned(uid, note) {
    return this.post(`${ADMIN}/logistics/${uid}/returned`, note ? { note } : {});
  },
  cancelLogisticReturn(uid, reason) {
    return this.post(`${ADMIN}/logistics/${uid}/return-cancel`, reason ? { reason } : {});
  },
  // from, to required (≤366 days); meta.summary has the totals and avgPickupDays. pageSize up to 1000.
  getLogisticsReport(params) {
    return this.get(`${ADMIN}/logistics/report`, params);
  },
  exportLogisticsReport(params) {
    return this.download(`${ADMIN}/logistics/report`, params);
  },
  getLogisticsHouseholdReport(params) {
    return this.get(`${ADMIN}/logistics/report/households`, params);
  },
  exportLogisticsHouseholdReport(params) {
    return this.download(`${ADMIN}/logistics/report/households`, params);
  },
};
