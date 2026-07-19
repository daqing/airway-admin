<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { api, ApiError } from '@/lib/api'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'

interface Role { id: number; code: string; name: string }
interface Admin { id: number; login: string; email: string; status: string; super_admin: boolean; roles: Role[] }

const admins = ref<Admin[]>([])
const roles = ref<Role[]>([])
const error = ref('')
const form = reactive({ login: '', email: '', password: '' })

async function load() {
  error.value = ''
  const [adminResult, roleResult] = await Promise.allSettled([
    api.get<Admin[]>('/admins'),
    api.get<Role[]>('/roles'),
  ])
  if (adminResult.status === 'fulfilled') admins.value = adminResult.value ?? []
  else error.value = adminResult.reason instanceof ApiError ? adminResult.reason.message : '管理员加载失败'
  if (roleResult.status === 'fulfilled') roles.value = roleResult.value ?? []
  else if (!error.value)
    error.value = roleResult.reason instanceof ApiError ? roleResult.reason.message : '角色加载失败'
}
async function createAdmin() {
  try { await api.post('/admins', form); Object.assign(form, { login: '', email: '', password: '' }); await load() }
  catch (e) {
    const message = e instanceof ApiError ? e.message : '创建失败'
    await load()
    error.value = message
  }
}
async function setRole(admin: Admin, roleID: number, checked: boolean) {
  const ids = admin.roles.map((r) => r.id).filter((id) => id !== roleID)
  if (checked) ids.push(roleID)
  try { admin.roles = (await api.put<Role[] | null>(`/admins/${admin.id}/roles`, { role_ids: ids })) ?? [] }
  catch (e) { error.value = e instanceof ApiError ? e.message : '分配失败' }
}
async function toggleStatus(admin: Admin) {
  error.value = ''
  try {
    const updated = await api.patch<Admin>(`/admins/${admin.id}`, {
      email: admin.email,
      status: admin.status === 'active' ? 'disabled' : 'active',
    })
    Object.assign(admin, updated)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '状态更新失败'
  }
}
onMounted(load)
</script>

<template>
  <div class="management-page">
    <div class="page-heading"><div><span class="eyebrow eyebrow--dark">身份管理</span><h1>管理员</h1><p>创建后台账号并为其分配角色。</p></div></div>
    <p v-if="error" class="ui-alert">{{ error }}</p>
    <Card class="management-card">
      <h2>创建管理员</h2>
      <form class="inline-form" @submit.prevent="createAdmin">
        <Input v-model="form.login" placeholder="登录名" required />
        <Input v-model="form.email" type="email" placeholder="邮箱" required />
        <Input v-model="form.password" type="password" placeholder="密码（至少 12 位）" minlength="12" required />
        <Button type="submit">创建</Button>
      </form>
    </Card>
    <Card class="management-card">
      <h2>账号列表</h2>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>账号</th><th>状态</th><th>角色</th><th>操作</th></tr></thead><tbody>
        <tr v-for="admin in admins" :key="admin.id"><td><strong>{{ admin.login }}</strong><small>{{ admin.email }}</small></td><td>{{ admin.status }}<span v-if="admin.super_admin" class="tag">超级管理员</span></td><td><div class="check-list"><label v-for="role in roles" :key="role.id"><input type="checkbox" :checked="admin.roles.some((r) => r.id === role.id)" :disabled="admin.super_admin" @change="setRole(admin, role.id, ($event.target as HTMLInputElement).checked)" />{{ role.name }}</label><span v-if="!roles.length">暂无角色</span></div></td><td><Button size="sm" variant="outline" :disabled="admin.super_admin" @click="toggleStatus(admin)">{{ admin.status === 'active' ? '禁用' : '启用' }}</Button></td></tr>
      </tbody></table></div>
    </Card>
  </div>
</template>
