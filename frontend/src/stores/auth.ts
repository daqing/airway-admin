import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { api, ApiError } from '@/lib/api'

export interface Admin {
  id: number
  login: string
  email: string
  status: string
  super_admin: boolean
}

export const useAuthStore = defineStore('auth', () => {
  const admin = ref<Admin | null>(null)
  const ready = ref(false)
  let restorePromise: Promise<void> | null = null

  const isAuthenticated = computed(() => admin.value !== null)

  async function restore(): Promise<void> {
    if (ready.value) return
    if (restorePromise) return restorePromise
    restorePromise = api
      .get<Admin>('/session')
      .then((currentAdmin) => {
        admin.value = currentAdmin
      })
      .catch((error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 401) throw error
        admin.value = null
      })
      .finally(() => {
        ready.value = true
        restorePromise = null
      })
    return restorePromise
  }

  async function login(loginName: string, password: string): Promise<void> {
    admin.value = await api.post<Admin>('/sessions', { login: loginName, password })
    ready.value = true
  }

  async function logout(): Promise<void> {
    try {
      await api.delete('/session')
    } finally {
      admin.value = null
      ready.value = true
    }
  }

  return { admin, ready, isAuthenticated, restore, login, logout }
})
