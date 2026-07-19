<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Boxes, LayoutDashboard, LogOut, Menu, Puzzle, Settings, ShieldCheck, Users, X } from '@lucide/vue'

import Button from '@/components/ui/Button.vue'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/api'

const router = useRouter()
const auth = useAuthStore()
const mobileOpen = ref(false)

const navigationItems = [
  { label: '概览', to: '/', icon: LayoutDashboard },
  { label: '管理员', to: '/admins', icon: Users },
  { label: '角色与权限', to: '/roles', icon: ShieldCheck },
  { label: '资源定义', to: '/resource-definitions', icon: Boxes, superOnly: true },
  { label: '插件管理', to: '/plugins', icon: Puzzle, superOnly: true },
  { label: '系统设置', to: '/settings', icon: Settings, disabled: true },
]
const pluginMenus = ref<Array<{ code: string; label: string; path: string }>>([])
const navigation = computed(() => [
  ...navigationItems.filter((item) => !item.superOnly || auth.admin?.super_admin),
  ...pluginMenus.value.map((item) => ({ label: item.label, to: item.path, icon: Puzzle, disabled: false, superOnly: false })),
])
onMounted(async () => { try { pluginMenus.value = (await api.get<Array<{ code: string; label: string; path: string }> | null>('/plugin-menus')) ?? [] } catch { pluginMenus.value = [] } })

async function signOut() {
  await auth.logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <div class="admin-shell">
    <div v-if="mobileOpen" class="sidebar-backdrop" @click="mobileOpen = false" />
    <aside :class="['admin-sidebar', { 'admin-sidebar--open': mobileOpen }]">
      <div class="brand">
        <div class="brand-mark">A</div>
        <div><strong>Airway</strong><span>Admin Console</span></div>
        <Button
          class="mobile-close"
          variant="ghost"
          size="icon"
          aria-label="关闭菜单"
          @click="mobileOpen = false"
          ><X :size="18"
        /></Button>
      </div>
      <nav class="sidebar-nav" aria-label="主导航">
        <p>工作区</p>
        <RouterLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.disabled ? '#' : item.to"
          :class="{ disabled: item.disabled }"
          @click="mobileOpen = false"
        >
          <component :is="item.icon" :size="18" /><span>{{ item.label }}</span
          ><small v-if="item.disabled">即将推出</small>
        </RouterLink>
      </nav>
      <div class="sidebar-foot"><span class="status-dot" />系统运行正常</div>
    </aside>

    <div class="admin-main">
      <header class="admin-header">
        <Button
          class="mobile-menu"
          variant="ghost"
          size="icon"
          aria-label="打开菜单"
          @click="mobileOpen = true"
          ><Menu :size="20"
        /></Button>
        <div>
          <p>管理后台</p>
          <span>安全地管理你的 Airway 应用</span>
        </div>
        <div class="account">
          <div class="avatar">{{ auth.admin?.login.slice(0, 1).toUpperCase() }}</div>
          <div class="account-copy">
            <strong>{{ auth.admin?.login }}</strong
            ><span>{{ auth.admin?.email }}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="退出登录"
            title="退出登录"
            @click="signOut"
            ><LogOut :size="18"
          /></Button>
        </div>
      </header>
      <main class="admin-content"><RouterView /></main>
    </div>
  </div>
</template>
