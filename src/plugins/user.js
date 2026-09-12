import storage from './storage'

const UserKey = 'NPMBackendUser';
const previewRoles = [
    'Account',
    'Role',
    'Banner',
    'News',
    'CollageInfo',
    'CollageColleague',
    'CollageDepartment',
    'CollageCourse',
    'ActivityHistory',
    'Regulation',
    'RelatedResource',
    'CollageHeadElection',
    'SystemLog'
];

function isLocalPreview() {
    return typeof window !== 'undefined' && /localhost|127\.0\.0\.1/i.test(window.location.hostname);
}

function createPreviewUser() {
    return {
        name: '預覽管理員',
        account: 'preview-admin',
        roleId: 1,
        role: previewRoles,
        t: 'preview-token',
        isPreview: true,
    };
}

function getInitialUser() {
    const savedUser = storage.get(UserKey);
    if (savedUser) {
        return savedUser;
    }
    if (isLocalPreview()) {
        const previewUser = createPreviewUser();
        storage.set(UserKey, previewUser);
        return previewUser;
    }
    return null;
}

export default {

    updateHandler: [],

    user: getInitialUser(),

    addOnUpdateHandler(callback) {
        for (var k in this.updateHandler) {
            if (this.updateHandler[k] == callback) {
                return;
            }
        }
        this.updateHandler.push(callback);

        callback(this);
    },

    removeOnUpdateHandler(callback) {
        this.updateHandler.remove(callback);
    },

    raiseOnUpdate() {
        this.updateHandler.forEach(handler => {
            handler(this);
        });
    },

    setUser(result){
        this.user = result;
        storage.set(UserKey, result);
        this.raiseOnUpdate();
    },

    login(userName, password) {
        return new Promise(async (resolve, reject) => {
            try {
                let result = await $api.login(userName, password);
                this.user = result;
                storage.set(UserKey, result);
                resolve(result);

                this.raiseOnUpdate();
            } catch (e) {
                reject(e);
            }
        });
    },

    logout(){
        if (this.user && this.user.isPreview && isLocalPreview()) {
            this.user = createPreviewUser();
            storage.set(UserKey, this.user);
            this.raiseOnUpdate();
            return;
        }
        storage.remove(UserKey);
        this.user = null;
        this.raiseOnUpdate();
    }
}