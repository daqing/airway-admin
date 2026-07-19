<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiError, api } from '@/lib/api'
import Card from '@/components/ui/Card.vue'
interface Status {status:string;plugin:string;version:string;go_version:string;server_time:string}
const status=ref<Status|null>(null),error=ref('')
onMounted(async()=>{try{status.value=await api.get('/plugins/system-info/status')}catch(e){error.value=e instanceof ApiError?e.message:'插件 API 加载失败'}})
</script>
<template><div class="management-page"><div class="page-heading"><div><span class="eyebrow eyebrow--dark">示例插件</span><h1>系统信息</h1><p>此页面由插件菜单贡献进入，数据来自插件注册的受保护 API。</p></div></div><p v-if="error" class="ui-alert">{{ error }}</p><Card v-if="status" class="management-card plugin-status"><div><span>运行状态</span><strong>{{ status.status }}</strong></div><div><span>插件</span><strong>{{ status.plugin }}</strong></div><div><span>插件版本</span><strong>{{ status.version }}</strong></div><div><span>Go 版本</span><strong>{{ status.go_version }}</strong></div><div><span>服务器时间</span><strong>{{ new Date(status.server_time).toLocaleString() }}</strong></div></Card></div></template>
