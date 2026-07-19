import { createRouter, createWebHistory } from 'vue-router'

import AdminLayout from '@/layouts/AdminLayout.vue'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, guestOnly: true },
    },
    {
      path: '/',
      component: AdminLayout,
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/DashboardView.vue') },
        { path: 'admins', name: 'admins', component: () => import('@/views/AdminsView.vue') },
        { path: 'roles', name: 'roles', component: () => import('@/views/RolesView.vue') },
        { path: 'resource-definitions', name: 'resource-definitions', component: () => import('@/views/ResourceDefinitionsView.vue') },
        { path: 'resources/:resource', name: 'dynamic-resource', component: () => import('@/views/DynamicResourceView.vue') },
        { path: 'resources/:resource/docs', name: 'dynamic-resource-docs', component: () => import('@/views/DynamicResourceDocsView.vue') },
        { path: 'plugins/system-info', name: 'plugin-system-info', component: () => import('@/views/SystemInfoPluginView.vue') },
        { path: 'plugins', name: 'plugins', component: () => import('@/views/PluginsView.vue') },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  try {
    await auth.restore()
  } catch {
    if (!to.meta.public) return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (!to.meta.public && !auth.isAuthenticated)
    return { name: 'login', query: { redirect: to.fullPath } }
  if (to.meta.guestOnly && auth.isAuthenticated) return { name: 'dashboard' }
})

export default router
