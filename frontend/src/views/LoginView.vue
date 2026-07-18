<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, LoaderCircle, LockKeyhole, ShieldCheck } from '@lucide/vue'

import Alert from '@/components/ui/Alert.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import { ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const loginName = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')

async function submit() {
  errorMessage.value = ''
  loading.value = true
  try {
    await auth.login(loginName.value, password.value)
    const redirect =
      typeof route.query.redirect === 'string' &&
      route.query.redirect.startsWith('/') &&
      !route.query.redirect.startsWith('//')
        ? route.query.redirect
        : '/'
    await router.replace(redirect)
  } catch (error) {
    if (error instanceof ApiError && error.status === 429)
      errorMessage.value = '登录尝试过于频繁，请稍后再试。'
    else if (error instanceof ApiError && error.status === 401)
      errorMessage.value = '登录名或密码不正确。'
    else errorMessage.value = '暂时无法连接服务器，请稍后重试。'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-story">
      <div class="story-inner">
        <div class="story-brand">
          <div class="brand-mark brand-mark--light">A</div>
          <span>Airway Admin</span>
        </div>
        <div class="story-copy">
          <span class="eyebrow"><ShieldCheck :size="16" /> 开源管理后台</span>
          <h1>让管理工作<br />清晰而可靠。</h1>
          <p>基于 Vue 3 与 Airway 构建，提供安全、简洁且可扩展的管理体验。</p>
        </div>
        <p class="story-foot">MIT Licensed · Built for modern teams</p>
      </div>
    </section>
    <section class="login-panel">
      <Card class="login-card">
        <div class="login-icon"><LockKeyhole :size="22" /></div>
        <div class="login-heading">
          <h2>欢迎回来</h2>
          <p>使用你的管理员账号登录控制台</p>
        </div>
        <Alert v-if="errorMessage">{{ errorMessage }}</Alert>
        <form @submit.prevent="submit">
          <label for="login">登录名或邮箱</label>
          <Input
            id="login"
            v-model="loginName"
            autocomplete="username"
            placeholder="admin@example.com"
            required
            autofocus
          />
          <div class="password-label">
            <label for="password">密码</label><span>至少 12 个字符</span>
          </div>
          <Input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="输入你的密码"
            required
          />
          <Button class="login-submit" type="submit" :disabled="loading">
            <LoaderCircle v-if="loading" class="spin" :size="17" /><template v-else
              >登录<ArrowRight :size="17"
            /></template>
          </Button>
        </form>
        <p class="login-help">超级管理员账号需通过服务端 <code>admin:init</code> 命令创建。</p>
      </Card>
    </section>
  </main>
</template>
