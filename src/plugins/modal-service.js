const modalRegistry = new Map();

function getController(id) {
  if (!id) {
    return null;
  }
  return modalRegistry.get(id) || null;
}

export default {
  register(id, controller) {
    if (!id || !controller) {
      return;
    }
    modalRegistry.set(id, controller);
  },
  unregister(id, controller) {
    if (!id) {
      return;
    }
    const current = modalRegistry.get(id);
    if (current === controller) {
      modalRegistry.delete(id);
    }
  },
  show(id) {
    const controller = getController(id);
    if (controller && typeof controller.show === "function") {
      controller.show();
    }
  },
  hide(id) {
    const controller = getController(id);
    if (controller && typeof controller.hide === "function") {
      controller.hide();
    }
  },
};
