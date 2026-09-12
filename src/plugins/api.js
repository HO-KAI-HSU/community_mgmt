/* eslint-disable no-undef */
import $ from 'jquery';
import qs from 'qs';
import user from '../plugins/user'
import userip from '../plugins/user-ip-info'

import $axios from 'axios';

let token = user.user ? user.user.t : null;
let _ip = userip.ipInfo ? userip.ipInfo.ip : null;
var enableBlockUI = true;

export default {
    setToken(t) {
        token = t;
    },
    setEnableBlockUI(value) {
        enableBlockUI = value;
    },
    setIp() {
        userip.getIpInfo()
        .then(ip => {
            _ip = ip.ip;
        });
    },
    getUrl(url) {
        return config.host + url;
    },
    getBackendUrl(url) {
        return config.host.replace(/\/$/, '') + url;
    },

    handle(p) {
        if (enableBlockUI && window.blockUI) {
            window.blockUI();
        }
        return p
            .then((res) => {
                const data = res.data;
                console.log(data);
                if (data.success) {
                    return data;
                }
                if (data.Status == 6) {
                    window.alert('登入逾時，請重新登入');
                    user.logout();
                    window.location.href = "login.html";
                }
                throw res;
            })
            .catch((err) => {
                console.log(err);
                throw err;
            })
            .finally(() => {
                if (typeof window.unblockUI === 'function') {
                    window.unblockUI();
                }
            });
    },

    downloadFile(fileName, content) {
        if (window.navigator.msSaveOrOpenBlob) {
            navigator.msSaveBlob(content, fileName);
        } else {
            var aLink = document.createElement('a');
            var blob = new Blob([content], { type: 'text/csv' });
            var evt = document.createEvent("HTMLEvents");
            evt.initEvent("click", false, false);//initEvent 不加后两个参数在FF下会报错, 感谢 Barret Lee 的反馈
            aLink.download = fileName;
            aLink.href = URL.createObjectURL(blob);
            aLink.dispatchEvent(evt); 
            aLink.id = "alink";
            aLink.click(); 
        }
    },


    async getCsv(endpoint) {
        const { data } = await $axios.get(this.getUrl(endpoint));
        return data;
    },
    fetchData(url) {
        return new Promise((resolve, reject) => {
            url.then(res => {
                resolve(res);
            })
            .catch((err) => {
                reject(err)
            })
        });
    },
    get(url, data) {
        if (!data) {
            return this.handle($axios.get(this.getUrl(url)));
        } else {
            return this.handle($axios.get(this.getUrl(url) + '?' + qs.stringify(data)));
        }
    },
    post(url, data, config) {
        return this.handle($axios.post(this.getUrl(url), data, config));
    },
    multipartPost(url, data) {
        url = this.getUrl(url);
        var fdata = new FormData();
        for (var key in data) {
            fdata.append(key, data[key]);
        }
        return $.ajax({
            type: "POST",
            url: url,
            contentType: false,
            processData: false,
            data: fdata
        });
    },
    uploadFiles(url, formData) {
        console.log('uploadFiles', url, formData);
        url = this.getUrl(url);
        return this.handle($axios.post(url, formData));
    },
    uploadLogisticsImages(files) {
        const formData = new FormData();
        files.forEach((file) => formData.append('files', file));
        return $.ajax({
            type: "POST",
            url: config.host.replace(/\/$/, '') + '/api/v1/admin/logistics/images',
            contentType: false,
            processData: false,
            data: formData,
        })
            .then((res) => (res && res.data !== undefined ? res.data : res))
            .catch((err) => {
                throw new Error(this.getErrorMessage(err));
            });
    },
    put(url, data) {
        return this.handle($axios.put(this.getUrl(url), data));
    },
    patch(url, data) {
        return this.handle($axios.patch(this.getUrl(url), data));
    },
    putStatus(url) {
        return this.handle($axios.post(this.getUrl(url)));
    },
    delete(url) {
        return this.handle($axios.delete(this.getUrl(url)));
    },
    hasToken() {
        return token != null && token != undefined && token != "";
    },

    getErrorMessage(e) {
        if (e && e.response && e.response.data) {
            const data = e.response.data;
            if (typeof data === 'string' && data) {
                return data;
            }
            if (data.message) {
                return data.message;
            }
            if (data.title) {
                return data.title;
            }
            if (data.error) {
                return data.error;
            }
            if (Array.isArray(data.errors) && data.errors.length) {
                return data.errors.join('; ');
            }
        }
        if (e && e.responseText) {
            const responseText = String(e.responseText).trim();
            if (responseText) {
                try {
                    const parsed = JSON.parse(responseText);
                    if (typeof parsed === 'string' && parsed) {
                        return parsed;
                    }
                    if (parsed.message) {
                        return parsed.message;
                    }
                    if (parsed.title) {
                        return parsed.title;
                    }
                    if (parsed.error) {
                        return parsed.error;
                    }
                    if (Array.isArray(parsed.errors) && parsed.errors.length) {
                        return parsed.errors.join('; ');
                    }
                } catch (parseError) {
                    return responseText;
                }
            }
        }
        if (e && e.response && e.response.status) {
            return `伺服器回應錯誤（狀態碼 ${e.response.status}）`;
        }
        if (e && e.status) {
            return `伺服器回應錯誤（狀態碼 ${e.status}）`;
        }
        if (e && e.message) {
            return e.message;
        }
        return '發生未知錯誤，請稍後再試';
    },

    getAccounts() {
        return this.get('/pfantua/public/backend/api/users');
    },

    getAccount(id) {
        return this.get('/pfantua/public/backend/api/user/' + id);
    },

    createAccount(data) {
        return this.post('/pfantua/public/backend/api/user', data);
    },

    updateAccount(id, data) {
        return this.put('/pfantua/public/backend/api/user/' + id, data);
    },

    deleteAccount(id) {
        return this.delete('/pfantua/public/backend/api/user/' + id);
    },

    getBanners() {
        return this.get('/pfantua/public/backend/api/banners');
    },
    getBanner(id) {
        return this.get('/pfantua/public/backend/api/banner/' + id);
    },
    createBanner(data) {
        return this.post('/pfantua/public/backend/api/banner', data);
    },
    updateBanner(id, data) {
        return this.put('/pfantua/public/backend/api/banner/' + id, data);
    },
    deleteBanner(id) {
        return this.delete('/pfantua/public/backend/api/banner/' + id);
    },
    updateBannerStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/bannerStatus/' + id, data);
    },

    getActivityHistories() {
        return this.get('/pfantua/public/backend/api/activities');
    },
    getActivityHistory(id) {
        return this.get('/pfantua/public/backend/api/activity/' + id);
    },
    createActivityHistory(data) {
        return this.post('/pfantua/public/backend/api/activity', data);
    },
    updateActivityHistory(id, data) {
        return this.put('/pfantua/public/backend/api/activity/' + id, data);
    },
    deleteActivityHistory(id) {
        return this.delete('/pfantua/public/backend/api/activity/' + id);
    },
    updateActivityHistoryStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/activityStatus/' + id, data);
    },

    getRoles() {
        return this.get('/pfantua/public/backend/api/roles');
    },
    getRole(id) {
        return this.get('/pfantua/public/backend/api/role/' + id);
    },
    createRole(data) {
        return this.post('/pfantua/public/backend/api/role', data, config);
    },
    updateRole(id, data) {
        return this.put('/pfantua/public/backend/api/role/' + id, data, config);
    },
    deleteRole(id) {
        return this.delete('/pfantua/public/backend/api/role/' + id);
    },

    getNewsCategories() {
        return this.get('/pfantua/public/backend/api/newsCategories');
    },
    getNewsList() {
        return this.get('/pfantua/public/backend/api/newsList');
    },
    getNews(id) {
        return this.get('/pfantua/public/backend/api/news/' + id);
    },
    createNews(data) {
        return this.post('/pfantua/public/backend/api/news', data, config);
    },
    updateNews(id, data) {
        return this.put('/pfantua/public/backend/api/news/' + id, data, config);
    },
    deleteNews(id) {
        return this.delete('/pfantua/public/backend/api/news/' + id);
    },
    updateNewsStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/newsStatus/' + id, data);
    },

    getCollageDepartments() {
        return this.get('/pfantua/public/backend/api/collageDepartments');
    },
    getCollageDepartment(id) {
        return this.get('/pfantua/public/backend/api/collageDepartment/' + id);
    },
    createCollageDepartment(data) {
        return this.post('/pfantua/public/backend/api/collageDepartment', data, config);
    },
    updateCollageDepartment(id, data) {
        return this.put('/pfantua/public/backend/api/collageDepartment/' + id, data, config);
    },
    deleteCollageDepartment(id) {
        return this.delete('/pfantua/public/backend/api/collageDepartment/' + id);
    },
    updateCollageDepartmentStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/collageDepartmentStatus/' + id, data);
    },

    getCollageColleagues() {
        return this.get('/pfantua/public/backend/api/collageColleagues');
    },
    getCollageColleague(id) {
        return this.get('/pfantua/public/backend/api/collageColleague/' + id);
    },
    createCollageColleague(data) {
        return this.post('/pfantua/public/backend/api/collageColleague', data, config);
    },
    updateCollageColleague(id, data) {
        return this.put('/pfantua/public/backend/api/collageColleague/' + id, data, config);
    },
    deleteCollageColleague(id) {
        return this.delete('/pfantua/public/backend/api/collageColleague/' + id);
    },
    updateCollageColleagueStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/collageColleagueStatus/' + id, data);
    },

    getCollageInfo() {
        return this.get('/pfantua/public/backend/api/collageInfo');
    },
    updateCollageInfo(id, data) {
        return this.put('/pfantua/public/backend/api/collageInfo/'+ id, data);
    },

    getRelatedResourceCategories() {
        return this.get('/pfantua/public/backend/api/relatedResourceCategories');
    },
    getRelatedResources() {
        return this.get('/pfantua/public/backend/api/relatedResources');
    },
    getRelatedResource(id, data) {
        return this.get('/pfantua/public/backend/api/relatedResource/'+ id, data);
    },
    createRelatedResource(data) {
        return this.post('/pfantua/public/backend/api/relatedResource', data);
    },
    updateRelatedResource(id, data) {
        return this.put('/pfantua/public/backend/api/relatedResource/'+ id, data);
    },
    deleteRelatedResource(id) {
        return this.delete('/pfantua/public/backend/api/relatedResource/'+ id);
    },
    updateRelatedResourceStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/relatedResourceStatus/' + id, data);
    },


    // ====== 社區管理 API（Swagger: /api/v1） ======

    // Swagger 上 type/keyword 標示非必填，但後端實際會驗證為必填字串，故一律補上預設值
    withListFilterDefaults(params) {
        return Object.assign({ type: '*', keyword: '*' }, params || {});
    },

    // Rules
    getRules(params) {
        return this.get('/api/v1/admin/rules', this.withListFilterDefaults(params));
    },
    getRule(ruleUid) {
        return this.get(`/api/v1/admin/rules/${ruleUid}`);
    },
    createRule(data) {
        return this.post('/api/v1/admin/rules', data);
    },
    updateRule(ruleUid, data) {
        return this.patch(`/api/v1/admin/rules/${ruleUid}`, data);
    },
    deleteRule(ruleUid) {
        return this.delete(`/api/v1/admin/rules/${ruleUid}`);
    },

    // Facilities
    getFacilities(params) {
        return this.get('/api/v1/admin/facilities/list', this.withListFilterDefaults(params));
    },
    getFacility(id) {
        return this.get(`/api/v1/admin/facilities/${id}`);
    },
    createFacility(data) {
        return this.post('/api/v1/admin/facilities', data);
    },
    updateFacility(id, data) {
        return this.patch(`/api/v1/admin/facilities/${id}`, data);
    },
    deleteFacility(id) {
        return this.delete(`/api/v1/admin/facilities/${id}`);
    },
    getFacilityReservations(params) {
        return this.get('/api/v1/admin/facilities/reservations/list', this.withListFilterDefaults(params));
    },
    getFacilityReservation(id) {
        return this.get(`/api/v1/admin/facilities/reservations/${id}`);
    },
    updateFacilityReservation(id, data) {
        return this.patch(`/api/v1/admin/facilities/reservations/${id}`, data);
    },
    deleteFacilityReservation(id) {
        return this.delete(`/api/v1/admin/facilities/reservations/${id}`);
    },

    // Patrol
    getPatrolClasses(params) {
        return this.get('/api/v1/admin/patrol/class/list', params);
    },
    createPatrolClass(data) {
        return this.post('/api/v1/admin/patrol/class', data);
    },
    updatePatrolClass(id, data) {
        return this.patch(`/api/v1/admin/patrol/class/${id}`, data);
    },
    deletePatrolClass(id) {
        return this.delete(`/api/v1/admin/patrol/class/${id}`);
    },
    getPatrolLines(params) {
        return this.get('/api/v1/admin/patrol/line/list', params);
    },
    createPatrolLine(data) {
        return this.post('/api/v1/admin/patrol/line', data);
    },
    updatePatrolLine(id, data) {
        return this.patch(`/api/v1/admin/patrol/line/${id}`, data);
    },
    deletePatrolLine(id) {
        return this.delete(`/api/v1/admin/patrol/line/${id}`);
    },
    getPatrolPersons(params) {
        return this.get('/api/v1/admin/patrol/person/list', params);
    },
    createPatrolPerson(data) {
        return this.post('/api/v1/admin/patrol/person', data);
    },
    updatePatrolPerson(patrolUId, data) {
        return this.patch(`/api/v1/admin/patrol/person/${patrolUId}`, data);
    },
    deletePatrolPerson(patrolUId) {
        return this.delete(`/api/v1/admin/patrol/person/${patrolUId}`);
    },
    getPatrolPoints(params) {
        return this.get('/api/v1/admin/patrol/point/list', params);
    },
    createPatrolPoint(data) {
        return this.post('/api/v1/admin/patrol/point', data);
    },
    updatePatrolPoint(id, data) {
        return this.patch(`/api/v1/admin/patrol/point/${id}`, data);
    },
    deletePatrolPoint(id) {
        return this.delete(`/api/v1/admin/patrol/point/${id}`);
    },
    getPatrolManagements(params) {
        return this.get('/api/v1/admin/patrol/management/list', params);
    },
    createPatrolManagement(data) {
        return this.post('/api/v1/admin/patrol/management', data);
    },
    updatePatrolManagement(id, data) {
        return this.patch(`/api/v1/admin/patrol/management/${id}`, data);
    },
    deletePatrolManagement(id) {
        return this.delete(`/api/v1/admin/patrol/management/${id}`);
    },
    getPatrolTasks(params) {
        return this.get('/api/v1/admin/patrol/task/list', params);
    },
    getPatrolStatistics(params) {
        return this.get('/api/v1/admin/patrol/statistic/list', params);
    },

    // Logistics
    getLogistics(params) {
        return this.get('/api/v1/logistics/list', params);
    },
    getLogistic(uId) {
        return this.get(`/api/v1/logistics/${uId}`);
    },

    // Admin Logistics (full CRUD)
    // status 雖然 Swagger 標示非必填，但後端實際會驗證為必填字串，故一律補上預設值
    getAdminLogistics(params) {
        const query = qs.stringify(Object.assign({ status: '*' }, this.withListFilterDefaults(params)));
        return this.handle($axios.get(`${this.getBackendUrl('/api/v1/admin/logistics/list')}?${query}`));
    },
    getAdminLogistic(uId) {
        return this.handle($axios.get(this.getBackendUrl(`/api/v1/admin/logistics/${uId}`)));
    },
    createAdminLogistic(data) {
        return this.handle($axios.post(this.getBackendUrl('/api/v1/admin/logistics'), data));
    },
    updateAdminLogistic(uId, data) {
        return this.handle($axios.patch(this.getBackendUrl(`/api/v1/admin/logistics/${uId}`), data));
    },
    deleteAdminLogistic(uId) {
        return this.handle($axios.delete(this.getBackendUrl(`/api/v1/admin/logistics/${uId}`)));
    },

    pickupLogistic(uId, data) {
        return this.handle($axios.post(this.getBackendUrl(`/api/v1/logistics/${uId}/pickup`), data));
    },
    returnLogistic(uId, data) {
        return this.handle($axios.post(this.getBackendUrl(`/api/v1/logistics/${uId}/return`), data));
    },

    getCollageHeadElections() {
        return this.get('/pfantua/public/backend/api/collageHeadElections');
    },
    getCollageHeadElection(id, data) {
        return this.get('/pfantua/public/backend/api/collageHeadElection/'+ id, data);
    },
    createCollageHeadElection(data) {
        return this.post('/pfantua/public/backend/api/collageHeadElection', data);
    },
    updateCollageHeadElection(id, data) {
        return this.put('/pfantua/public/backend/api/collageHeadElection/'+ id, data);
    },
    deleteCollageHeadElection(id) {
        return this.delete('/pfantua/public/backend/api/collageHeadElection/'+ id);
    },
    updateCollageHeadElectionStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/collageHeadElectionStatus/' + id, data);
    },

    getCollageCourses() {
        return this.get('/pfantua/public/backend/api/collageCourses');
    },
    getCollageCourse(id) {
        return this.get('/pfantua/public/backend/api/collageCourse/' + id);
    },
    createCollageCourse(data) {
        return this.post('/pfantua/public/backend/api/collageCourse', data, config);
    },
    updateCollageCourse(id, data) {
        return this.put('/pfantua/public/backend/api/collageCourse/' + id, data, config);
    },
    deleteCollageCourse(id) {
        return this.delete('/pfantua/public/backend/api/collageCourse/' + id);
    },
    updateCollageCourseStatus(id, data) {
        return this.patch('/pfantua/public/backend/api/collageCourseStatus/' + id, data);
    },

    getSystemLogs() {
        return this.get('/pfantua/public/backend/api/systemLogs');
    },
    getMemberIpInfo() {
        return this.fetchData($.get('https://ipinfo.io/json'));
    },

    getCancelToken() {
        return $axios.CancelToken.source();
    },
    upload(url, file, cancel, uploadProgressCallback) {
        var data = new FormData();
        data.append('userfile', file);
        var token = null;
        if (cancel) {
            token = cancel.token;
        }
        return this.post(url, data, {
            cancelToken: token,
            onUploadProgress(evt) {
                if (evt.lengthComputable) {
                    var percentComplete = evt.loaded / evt.total;
                    if (uploadProgressCallback) {
                        uploadProgressCallback((percentComplete * 100.0).toFixed(2));
                    }
                }
            }
        });
    },
}