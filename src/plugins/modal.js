import BModal from "../components/BModal.vue";
import modalService from "./modal-service";

const nativeAlert = window.alert ? window.alert.bind(window) : () => {};
const nativeConfirm = window.confirm ? window.confirm.bind(window) : () => false;

const bvModal = {
  show(id) {
    modalService.show(id);
  },
  hide(id) {
    modalService.hide(id);
  },
  msgBoxOk(message) {
    nativeAlert(message);
    return Promise.resolve(true);
  },
  msgBoxConfirm(message) {
    return Promise.resolve(nativeConfirm(message));
  },
};

export { nativeAlert, nativeConfirm, bvModal };

export default {
  install(app) {
    app.component("b-modal", BModal);
    app.config.globalProperties.$bvModal = bvModal;
  },
};
