<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiError, api } from '@/lib/api'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
interface Plugin {name:string;version:string;api_version:string;status:string;error_message:string|null;installed_at:string}
const plugins=ref<Plugin[]>([]),error=ref('')
const statusLabels:Record<string,string>={registered:'待启用',enabled:'已启用',disabled:'已停用',incompatible:'不兼容',dependency_error:'依赖错误',migration_failed:'迁移失败',registration_failed:'注册失败'}
async function load(){error.value='';try{plugins.value=(await api.get<Plugin[]|null>('/plugins'))??[]}catch(e){error.value=e instanceof ApiError?e.message:'插件加载失败'}}
async function change(plugin:Plugin,action:'enable'|'disable'){error.value='';try{await api.post(`/plugins/${plugin.name}/${action}`);await load()}catch(e){error.value=e instanceof ApiError?e.message:'状态更新失败'}}
onMounted(load)
</script>
<template><div class="management-page"><div class="page-heading"><div><span class="eyebrow eyebrow--dark">Plugin SDK</span><h1>插件管理</h1><p>查看静态插件兼容性、依赖、迁移与运行状态。</p></div></div><p v-if="error" class="ui-alert">{{ error }}</p><Card class="management-card"><p v-if="!plugins.length" class="empty-state">暂无已编译插件。</p><div v-else class="plugin-list"><div v-for="plugin in plugins" :key="plugin.name" class="plugin-row"><div><strong>{{ plugin.name }}</strong><code>{{ plugin.version }} · {{ plugin.api_version }}</code><p v-if="plugin.error_message">{{ plugin.error_message }}</p></div><div class="plugin-state"><span :class="['tag',`plugin-state--${plugin.status}`]">{{ statusLabels[plugin.status]||plugin.status }}</span><Button v-if="plugin.status==='enabled'" size="sm" variant="outline" @click="change(plugin,'disable')">停用</Button><Button v-else size="sm" :disabled="!['registered','disabled'].includes(plugin.status)" @click="change(plugin,'enable')">启用</Button></div></div></div></Card></div></template>
