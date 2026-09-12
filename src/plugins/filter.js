import moment from 'moment'

window.Filter = window.Filter || {};

window.Filter.commaFormat = function (value) {
    if (value) {
        return value.toString().replace(/^(-?\d+?)((?:\d{3})+)(?=\.\d+$|$)/, function (all, pre, groupOf3Digital) {
            return pre + groupOf3Digital.replace(/\d{3}/g, ',$&');
        });
    }
    return value;
}

function limit(arr, length, include) {
    if (include) {
        length++;
    }

    if (arr && arr.length) {
        if (length == -1) {
            return arr;
        }
        if (length > arr.length) {
            return arr;
        }
        return arr.slice(0, length);
    }

    return null;
}

function skip(arr, start) {
    if (!arr) {
        return [];
    }
    return arr.slice(start);
}

function take(arr, count) {
    if (!arr) {
        return [];
    }
    return arr.slice(0, count);
}

function range(arr, start, count) {
    if (!arr) {
        return [];
    }
    return arr.slice(start, count);
}

function padLeft(n, width, z) {
    z = z || '0';
    n = n + '';
    return n.length >= width ? n : new Array(width - n.length + 1).join(z) + n;
}

function orderid(value) {
    if (value && value.CreateTime && value.OrderID) {
        return moment(value.CreateTime).format('YYYYMMDD') + padLeft(value.OrderID, 6);
    }
    return value;
}

function padLeftFilter(value, n) {
    return padLeft(value, n);
}

window.Filter.isoDateFormat = function (value) {
    if (!value) return '';
    return moment(value).format("YYYY-MM-DD");
}

window.Filter.isoDateTimeFormat = function (value) {
    if (!value) return '';
    return moment(value).format("YYYY-MM-DDTHH:mm:ss");
}

window.Filter.dateFormat = function (value) {
    if (!value) return '';
    return moment(value).format("YYYY/MM/DD");
}

window.Filter.dateTimeFormat = function (value) {
    if (!value) return '';
    return moment(value).format("YYYY/MM/DD HH:mm");
}

window.Filter.imageCDN = function (value) {
    if (value) {
        if (value.indexOf('http') == 0) {
            return value;
        } else {
            return config.imgUrl + value;
        }
    } else {
        return 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs%3D';
    }
    return value;
};
const DEFAULT_HEADER_IMAGE = '/images/user_img_default_96.jpg';
window.Filter.headerImage = function (user) {
    if (!user || !user.HeaderVersion) {
        return DEFAULT_HEADER_IMAGE;
    }
    return config.imgUrl + 'header/' + user.MemberID + '.jpg?ver=' + user.HeaderVersion;
};

const DEFAULT_TOP_IMAGE = '/images/profile_background_default.jpg';
function topImage(user) {
    if (!user || !user.TopVersion) {
        return DEFAULT_TOP_IMAGE;
    }
    return config.imgUrl + 'top/' + user.MemberID + '.jpg?ver=' + user.TopVersion;
}

function imageCDN(value) {
    if (value) {
        if (value.indexOf('http') == 0) {
            return value;
        } else {
            return config.imgUrl + value;
        }
    }
    return value;
}

function ivCDN(value) {
    if (value) {
        value = value.replace(/\.mp4$/g, '.jpg');
        if (value.indexOf('http') == 0) {
            return value;
        } else {
            return config.imgUrl + value;
        }
    }
    return value;
}

function contentCDN(value) {
    if (value) {
        if (value.indexOf('http') == 0) {
            return value;
        } else {
            return config.contentHost + value;
        }
    }
    return value;
}

window.Filter.toCHHMMSS = function (value) {
    return new Date(value * 1000).toISOString().substr(11, 8).replace(/^(\d{2}):(\d{2}):(\d{2})$/g, "$1時$2分$3秒").replaceAll(/00./g, '')
}

window.Filter.toHHMMSS = function (value) {
    return new Date(value * 1000).toISOString().substr(11, 8)
}

window.Filter.toMMSS = function (value) {
    return Math.floor(value / 60) + ":" + (value % 60);
}

const filters = {
    commaFormat: window.Filter.commaFormat,
    comma: window.Filter.commaFormat,
    limit,
    skip,
    take,
    range,
    orderid,
    padLeft: padLeftFilter,
    dateFormat: window.Filter.dateFormat,
    dateTimeFormat: window.Filter.dateTimeFormat,
    imageCDN,
    headerImage: window.Filter.headerImage,
    topImage,
    ivCDN,
    contentCDN,
    timeBeforeFormat: window.Filter.dateTimeFormat,
    chhmmss: window.Filter.toCHHMMSS,
    hhmmss: window.Filter.toHHMMSS,
    mmss: window.Filter.toMMSS,
};

export { filters };

export default {
    install(app) {
        app.config.globalProperties.$filters = filters;
    },
};