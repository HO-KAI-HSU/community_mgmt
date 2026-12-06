// Sidebar menu, following docs/smart-building/04-wireframes-admin-web.md section 1.
// An item shows only when the user has its permission; an empty group is hidden.
// Add items here as their pages are built (system pages arrive in F1/F2).
export default [
  {
    items: [{ label: '首頁', route: '/', icon: 'fas fa-home' }],
  },
  {
    group: '資產管理',
    items: [
      { label: '資產設備', route: '/community/assets', icon: 'fas fa-tools', permission: 'asset:view' },
      { label: '維養計畫', route: '/maintenance-plans', icon: 'fas fa-calendar-check', permission: 'maintenance:view' },
      { label: '規約辦法', route: '/community/rules', icon: 'fas fa-book-open', permission: 'rule:view' },
      { label: '戶別與產權', route: '/households', icon: 'fas fa-building', permission: 'household:view' },
    ],
  },
  {
    group: '效能管理',
    items: [
      { label: '社區公告', route: '/announcements', icon: 'fas fa-bullhorn', permission: 'announcement:view' },
      { label: '社區行事曆', route: '/calendar', icon: 'fas fa-calendar-alt', permission: 'calendar:view' },
      { label: '推播通知', route: '/push-messages', icon: 'fas fa-bell', permission: 'announcement:view' },
      { label: '郵務', route: '/community/logistics', icon: 'fas fa-box', permission: 'logistics:view' },
      { label: '巡邏', route: '/community/patrol', icon: 'fas fa-route', permission: 'patrol:view' },
      { label: '公設與預約', route: '/community/facilities', icon: 'fas fa-dumbbell', permission: 'facility:view' },
      { label: '點數', route: '/community/points', icon: 'fas fa-coins', permission: 'point:view' },
      { label: '管理費', route: '/fees', icon: 'fas fa-file-invoice-dollar', permission: 'fee:view' },
      { label: '訪客', route: '/visitors', icon: 'fas fa-user-friends', permission: 'visitor:view' },
      { label: '意見反映', route: '/feedback', icon: 'fas fa-comments', permission: 'feedback:view' },
    ],
  },
  {
    group: '組織管理',
    items: [
      { label: '工作人員', route: '/staff', icon: 'fas fa-id-badge', permission: 'staff:view' },
      { label: '差勤與交接', route: '/attendance', icon: 'fas fa-user-clock', permission: 'attendance:view' },
      { label: '管委會', route: '/committee', icon: 'fas fa-users', permission: 'committee:view' },
      { label: '區權會', route: '/meetings', icon: 'fas fa-gavel', permission: 'meeting:view' },
      { label: '廠商', route: '/vendors', icon: 'fas fa-handshake', permission: 'vendor:view' },
      { label: '周邊店家', route: '/directory', icon: 'fas fa-store', permission: 'directory:view' },
    ],
  },
  {
    group: '維運管理',
    items: [
      { label: '告警管理', route: '/alarms', icon: 'fas fa-exclamation-triangle', permission: 'alarm:view' },
      // Opens baPortalUrl (system settings) in a new tab; hidden when it isn't set.
      { label: '中央監控', external: true, icon: 'fas fa-desktop' },
    ],
  },
  {
    group: '報表',
    items: [{ label: '績效儀表', route: '/reports/kpi', icon: 'fas fa-chart-line', permission: 'report:view' }],
  },
  {
    group: '系統',
    items: [
      { label: '帳號與權限', route: '/system/accounts', icon: 'fas fa-user-shield', permission: 'account:view' },
      { label: '稽核紀錄', route: '/system/audit', icon: 'fas fa-clipboard-list', permission: 'audit:view' },
      { label: '系統設定', route: '/system/settings', icon: 'fas fa-cog', permission: 'account:view' },
      { label: '電子看板', route: '/system/signages', icon: 'fas fa-tv', permission: 'account:view' },
      { label: '資料保存', route: '/system/retention', icon: 'fas fa-archive', permission: 'account:view' },
    ],
  },
];
