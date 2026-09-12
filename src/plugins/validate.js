
import $ from "jquery";

const ErrorClass = 'is-invalid';

function validate(id) {
    var els = $('[required]', $(id));
    var first = null;

    for (var i in els) {
        var tag = els[i].tagName;
        if (tag) {
            var e = $(els[i]);
            if (!e.val()) {
                e.addClass(ErrorClass);
                if (first == null) {
                    first = e;
                }
            } else {
                e.removeClass(ErrorClass);
            }
        }
    }

    els = $('[validate-regex]', $(id));
    for (var j in els) {
        var targetTag = els[j].tagName;
        if (targetTag) {
            var element = $(els[j]);
            var regex = new RegExp(element.attr('validate-regex'));
            if (regex.test(element.val())) {
                element.removeClass(ErrorClass);
            } else {
                element.addClass(ErrorClass);
                if (first == null) {
                    first = element;
                }
            }
        }
    }

    if (first != null) {
        first.focus();
        return false;
    }

    return true;
}

export default {
    install(app) {
        app.config.globalProperties.validate = validate;
    },
};