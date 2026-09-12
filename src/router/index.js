import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/account',
    name: 'Account',
    component: () => import('../views/Account.vue')
  },
  {
    path: '/banner',
    name: 'Banner',
    component: () => import('../views/Banner.vue')
  },
  {
    path: '/css',
    name: 'Css',
    component: () => import('../views/Css.vue')
  },
  {
    path: '/setting',
    name: 'Setting',
    component: () => import('../views/Setting.vue')
  },
  {
    path: '/systemLogs',
    name: 'SystemLogList',
    component: () => import('../views/SystemLogList.vue')
  },
  {
    path: '/community/rules',
    name: 'CommunityRuleManagement',
    component: () => import('../views/CommunityRuleManagement.vue')
  },
  {
    path: '/community/logistics',
    name: 'CommunityLogisticsManagement',
    component: () => import('../views/CommunityLogisticsManagement.vue')
  },
  {
    path: '/community/patrol',
    name: 'CommunityPatrolManagement',
    component: () => import('../views/CommunityPatrolManagement.vue')
  },
  {
    path: '/community/facilities',
    name: 'CommunityFacilityManagement',
    component: () => import('../views/CommunityFacilityManagement.vue')
  },
  {
    path: '/community/assets',
    name: 'CommunityAssetManagement',
    component: () => import('../views/CommunityAssetManagement.vue')
  },
  {
    path: '/community/points',
    name: 'CommunityPointManagement',
    component: () => import('../views/CommunityPointManagement.vue')
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
