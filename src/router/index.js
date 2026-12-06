import { createRouter, createWebHashHistory } from 'vue-router'
import auth from '../stores/auth'
import AdminLayout from '../layouts/AdminLayout.vue'
import Home from '../views/Home.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { public: true }
  },
  {
    path: '/',
    component: AdminLayout,
    children: [
      {
        path: '',
        name: 'Home',
        component: Home
      },
      {
        path: 'community/rules',
        name: 'CommunityRuleManagement',
        component: () => import('../views/CommunityRuleManagement.vue'),
        meta: { permission: 'rule:view' }
      },
      {
        path: 'community/logistics',
        name: 'CommunityLogisticsManagement',
        component: () => import('../views/CommunityLogisticsManagement.vue'),
        meta: { permission: 'logistics:view' }
      },
      {
        path: 'community/patrol',
        name: 'CommunityPatrolManagement',
        component: () => import('../views/CommunityPatrolManagement.vue'),
        meta: { permission: 'patrol:view' }
      },
      {
        path: 'community/facilities',
        name: 'CommunityFacilityManagement',
        component: () => import('../views/CommunityFacilityManagement.vue'),
        meta: { permission: 'facility:view' }
      },
      {
        path: 'community/assets',
        name: 'CommunityAssetManagement',
        component: () => import('../views/CommunityAssetManagement.vue'),
        meta: { permission: 'asset:view' }
      },
      {
        path: 'community/assets/:uid',
        name: 'AssetDetail',
        component: () => import('../views/AssetDetail.vue'),
        meta: { permission: 'asset:view' }
      },
      {
        path: 'maintenance-plans',
        name: 'MaintenancePlans',
        component: () => import('../views/MaintenancePlans.vue'),
        meta: { permission: 'maintenance:view' }
      },
      {
        path: 'maintenance-plans/:uid',
        name: 'MaintenancePlanDetail',
        component: () => import('../views/MaintenancePlanDetail.vue'),
        meta: { permission: 'maintenance:view' }
      },
      {
        path: 'households',
        name: 'Households',
        component: () => import('../views/Households.vue'),
        meta: { permission: 'household:view' }
      },
      {
        path: 'staff',
        name: 'Staff',
        component: () => import('../views/Staff.vue'),
        meta: { permission: 'staff:view' }
      },
      {
        path: 'staff/:uid',
        name: 'StaffDetail',
        component: () => import('../views/StaffDetail.vue'),
        meta: { permission: 'staff:view' }
      },
      {
        path: 'attendance',
        name: 'Attendance',
        component: () => import('../views/Attendance.vue'),
        meta: { permission: 'attendance:view' }
      },
      {
        path: 'committee',
        name: 'Committee',
        component: () => import('../views/Committee.vue'),
        meta: { permission: 'committee:view' }
      },
      {
        path: 'reports/kpi',
        name: 'KpiDashboard',
        component: () => import('../views/KpiDashboard.vue'),
        meta: { permission: 'report:view' }
      },
      {
        path: 'system/signages',
        name: 'Signages',
        component: () => import('../views/Signages.vue'),
        meta: { permission: 'account:view' }
      },
      {
        path: 'system/retention',
        name: 'RetentionPolicies',
        component: () => import('../views/RetentionPolicies.vue'),
        meta: { permission: 'account:view' }
      },
      {
        path: 'community/patrol/qr-sheet',
        name: 'PatrolQrSheet',
        component: () => import('../views/PatrolQrSheet.vue'),
        meta: { permission: 'patrol:view' }
      },
      {
        path: 'fees',
        name: 'Fees',
        component: () => import('../views/Fees.vue'),
        meta: { permission: 'fee:view' }
      },
      {
        path: 'visitors',
        name: 'Visitors',
        component: () => import('../views/Visitors.vue'),
        meta: { permission: 'visitor:view' }
      },
      {
        path: 'feedback',
        name: 'Feedback',
        component: () => import('../views/Feedback.vue'),
        meta: { permission: 'feedback:view' }
      },
      {
        path: 'feedback/stats',
        name: 'FeedbackStats',
        component: () => import('../views/FeedbackStats.vue'),
        meta: { permission: 'feedback:view' }
      },
      {
        path: 'alarms',
        name: 'Alarms',
        component: () => import('../views/Alarms.vue'),
        meta: { permission: 'alarm:view' }
      },
      {
        path: 'meetings',
        name: 'Meetings',
        component: () => import('../views/Meetings.vue'),
        meta: { permission: 'meeting:view' }
      },
      {
        path: 'meetings/:uid',
        name: 'MeetingDetail',
        component: () => import('../views/MeetingDetail.vue'),
        meta: { permission: 'meeting:view' }
      },
      {
        path: 'meetings/:uid/check-in',
        name: 'MeetingCheckIn',
        component: () => import('../views/MeetingCheckIn.vue'),
        meta: { permission: 'meeting:view' }
      },
      {
        path: 'directory',
        name: 'Directory',
        component: () => import('../views/Directory.vue'),
        meta: { permission: 'directory:view' }
      },
      {
        path: 'vendors/:uid',
        name: 'VendorDetail',
        component: () => import('../views/VendorDetail.vue'),
        meta: { permission: 'vendor:view' }
      },
      {
        path: 'vendors',
        name: 'Vendors',
        component: () => import('../views/Vendors.vue'),
        meta: { permission: 'vendor:view' }
      },
      {
        path: 'community/points',
        name: 'CommunityPointManagement',
        component: () => import('../views/CommunityPointManagement.vue'),
        meta: { permission: 'point:view' }
      },
      {
        path: 'announcements',
        name: 'Announcements',
        component: () => import('../views/Announcements.vue'),
        meta: { permission: 'announcement:view' }
      },
      {
        path: 'announcements/new',
        name: 'AnnouncementCreate',
        component: () => import('../views/AnnouncementEdit.vue'),
        meta: { permission: 'announcement:edit' }
      },
      {
        path: 'announcements/:uid',
        name: 'AnnouncementEdit',
        component: () => import('../views/AnnouncementEdit.vue'),
        meta: { permission: 'announcement:view' }
      },
      {
        path: 'calendar',
        name: 'CommunityCalendar',
        component: () => import('../views/CommunityCalendar.vue'),
        meta: { permission: 'calendar:view' }
      },
      {
        path: 'push-messages',
        name: 'PushMessages',
        component: () => import('../views/PushMessages.vue'),
        meta: { permission: 'announcement:view' }
      },
      {
        path: 'system/accounts',
        name: 'AccountManagement',
        component: () => import('../views/AccountManagement.vue'),
        meta: { permission: 'account:view' }
      },
      {
        path: 'system/audit',
        name: 'AuditLogs',
        component: () => import('../views/AuditLogs.vue'),
        meta: { permission: 'audit:view' }
      },
      {
        path: 'system/settings',
        name: 'SystemSettings',
        component: () => import('../views/SystemSettings.vue'),
        meta: { permission: 'account:view' }
      },
      {
        path: 'forbidden',
        name: 'Forbidden',
        component: () => import('../views/Forbidden.vue')
      },
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach(async (to) => {
  await auth.ready()

  if (to.meta.public) {
    if (to.name === 'Login' && auth.isLoggedIn()) {
      return { path: typeof to.query.redirect === 'string' ? to.query.redirect : '/' }
    }
    return true
  }

  if (!auth.isLoggedIn()) {
    return { name: 'Login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} }
  }

  const permission = to.matched.map((record) => record.meta.permission).filter(Boolean).pop()
  if (permission && !auth.can(permission)) {
    return { name: 'Forbidden' }
  }
  return true
})

export default router
