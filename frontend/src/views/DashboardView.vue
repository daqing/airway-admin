<script setup lang="ts">
import { ArrowUpRight, Boxes, KeyRound, ShieldCheck, Users } from '@lucide/vue'
import Card from '@/components/ui/Card.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const cards = [
  { label: '管理员', value: '1', note: '当前可用账号', icon: Users },
  { label: '角色', value: '1', note: '超级管理员角色', icon: ShieldCheck },
  { label: '权限', value: '—', note: '将在下一阶段配置', icon: KeyRound },
  { label: '动态资源', value: '0', note: '尚未发布资源', icon: Boxes },
]
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <span class="eyebrow eyebrow--dark">系统概览</span>
        <h1>你好，{{ auth.admin?.login }}</h1>
        <p>这里是 Airway Admin 当前的运行状态。</p>
      </div>
      <span class="secure-badge"><ShieldCheck :size="16" />安全会话已启用</span>
    </div>
    <div class="metric-grid">
      <Card v-for="card in cards" :key="card.label" class="metric-card"
        ><div class="metric-top">
          <span>{{ card.label }}</span>
          <div class="metric-icon"><component :is="card.icon" :size="19" /></div>
        </div>
        <strong>{{ card.value }}</strong>
        <p>{{ card.note }}</p></Card
      >
    </div>
    <Card class="welcome-card"
      ><div>
        <span class="eyebrow eyebrow--dark">开始使用</span>
        <h2>基础身份认证已就绪</h2>
        <p>接下来可以继续配置管理员、角色与权限，并逐步启用动态资源能力。</p>
      </div>
      <div class="welcome-link">查看项目文档 <ArrowUpRight :size="17" /></div
    ></Card>
  </div>
</template>
