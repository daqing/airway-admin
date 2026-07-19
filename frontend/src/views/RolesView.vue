<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { api, ApiError } from '@/lib/api'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import { useAuthStore } from '@/stores/auth'

interface Role { id: number; code: string; name: string; system: boolean }
interface Permission { id: number; code: string; name: string; source: string }
const roles=ref<Role[]>([]), permissions=ref<Permission[]>([]), selected=ref<Record<number,number[]>>({}), error=ref('')
const roleForm=reactive({code:'',name:''}), permissionForm=reactive({code:'',name:''})
const auth=useAuthStore()
const editingRoleID=ref<number|null>(null)
const editForm=reactive({code:'',name:''})
const editingPermissionID=ref<number|null>(null)
const permissionEditForm=reactive({code:'',name:''})
async function load(){
  error.value=''
  try{
    const [roleItems,permissionItems]=await Promise.all([
      api.get<Role[]|null>('/roles'),
      api.get<Permission[]|null>('/permissions'),
    ])
    roles.value=roleItems??[]
    permissions.value=permissionItems??[]
    selected.value={}
    for(const role of roles.value){
      const items=await api.get<Permission[]|null>(`/roles/${role.id}/permissions`)
      selected.value[role.id]=(items??[]).map((p)=>p.id)
    }
  }catch(e){error.value=e instanceof ApiError?e.message:'加载失败'}
}
async function createRole(){try{await api.post('/roles',roleForm);Object.assign(roleForm,{code:'',name:''});await load()}catch(e){error.value=e instanceof ApiError?e.message:'创建失败'}}
async function createPermission(){try{await api.post('/permissions',permissionForm);Object.assign(permissionForm,{code:'',name:''});await load()}catch(e){error.value=e instanceof ApiError?e.message:'创建失败'}}
async function toggle(role:Role,id:number,checked:boolean){const ids=(selected.value[role.id]||[]).filter((x)=>x!==id);if(checked)ids.push(id);try{const items=await api.put<Permission[]|null>(`/roles/${role.id}/permissions`,{permission_ids:ids});selected.value[role.id]=(items??[]).map((p)=>p.id)}catch(e){error.value=e instanceof ApiError?e.message:'分配失败'}}
function startEdit(role:Role){editingRoleID.value=role.id;editForm.code=role.code;editForm.name=role.name}
function cancelEdit(){editingRoleID.value=null}
async function saveRole(role:Role){
  error.value=''
  try{
    const updated=await api.patch<Role>(`/roles/${role.id}`,editForm)
    Object.assign(role,updated)
    editingRoleID.value=null
  }catch(e){error.value=e instanceof ApiError?e.message:'编辑失败'}
}
function startPermissionEdit(permission:Permission){editingPermissionID.value=permission.id;permissionEditForm.code=permission.code;permissionEditForm.name=permission.name}
function cancelPermissionEdit(){editingPermissionID.value=null}
async function savePermission(permission:Permission){
  error.value=''
  try{
    const updated=await api.patch<Permission>(`/permissions/${permission.id}`,permissionEditForm)
    Object.assign(permission,updated)
    editingPermissionID.value=null
  }catch(e){error.value=e instanceof ApiError?e.message:'编辑失败'}
}
onMounted(load)
</script>
<template><div class="management-page"><div class="page-heading"><div><span class="eyebrow eyebrow--dark">访问控制</span><h1>角色与权限</h1><p>使用稳定权限编码组合角色能力。</p></div></div><p v-if="error" class="ui-alert">{{ error }}</p>
<div class="management-grid"><Card class="management-card"><h2>创建角色</h2><form class="stack-form" @submit.prevent="createRole"><Input v-model="roleForm.code" placeholder="角色编码，如 editor" required/><Input v-model="roleForm.name" placeholder="角色名称" required/><Button type="submit">创建角色</Button></form></Card><Card class="management-card"><h2>创建权限</h2><form class="stack-form" @submit.prevent="createPermission"><Input v-model="permissionForm.code" placeholder="权限编码，如 articles:read" required/><Input v-model="permissionForm.name" placeholder="权限名称" required/><Button type="submit">创建权限</Button></form></Card></div>
<Card class="management-card"><h2>权限列表</h2><p v-if="!permissions.length" class="empty-state">暂无权限，请先创建权限。</p><div v-else class="permission-list"><div v-for="permission in permissions" :key="permission.id" class="permission-row"><template v-if="editingPermissionID!==permission.id"><span><strong>{{ permission.name }}</strong><small>{{ permission.code }}</small></span><Button v-if="auth.admin?.super_admin" size="sm" variant="outline" @click="startPermissionEdit(permission)">编辑</Button></template><form v-else class="permission-edit-form" @submit.prevent="savePermission(permission)"><Input v-model="permissionEditForm.code" placeholder="权限编码" required/><Input v-model="permissionEditForm.name" placeholder="权限名称" required/><Button size="sm" type="submit">保存</Button><Button size="sm" type="button" variant="ghost" @click="cancelPermissionEdit">取消</Button></form></div></div></Card>
<Card v-if="!roles.length" class="management-card empty-state"><p>暂无角色，请先创建角色。</p></Card>
<Card v-for="role in roles" :key="role.id" class="management-card"><div v-if="editingRoleID!==role.id" class="role-heading"><h2>{{ role.name }} <code>{{ role.code }}</code></h2><Button v-if="auth.admin?.super_admin" size="sm" variant="outline" @click="startEdit(role)">编辑</Button></div><form v-else class="role-edit-form" @submit.prevent="saveRole(role)"><Input v-model="editForm.code" placeholder="角色编码" required/><Input v-model="editForm.name" placeholder="角色名称" required/><Button size="sm" type="submit">保存</Button><Button size="sm" type="button" variant="ghost" @click="cancelEdit">取消</Button></form><div class="permission-grid"><label v-for="permission in permissions" :key="permission.id"><input type="checkbox" :checked="selected[role.id]?.includes(permission.id)" @change="toggle(role,permission.id,($event.target as HTMLInputElement).checked)"/><span><strong>{{ permission.name }}</strong><small>{{ permission.code }}</small></span></label><p v-if="!permissions.length">暂无权限，请先创建权限。</p></div></Card></div></template>
