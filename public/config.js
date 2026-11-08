//for TEST
var config = {
    "host": "http://localhost:5168",
    // "host": "https://localhost:44355/",
    "imgUrl": 'http://localhost:5168/',
    // false: log in with a back-office account (the backend requires login since 2026-11-08).
    // true skips login on localhost for UI-only work; API calls then fail with 401.
    "previewAuth": false,
};

//for production
// var config = {
//     "host": "https://ipalace.mitsuki.work",
//     "imgUrl": 'https://ipalace.mitsuki.work/cdn/',
// };