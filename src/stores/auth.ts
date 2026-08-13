import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { getSession, login as loginRequest, logout as logoutRequest } from '@/api/auth'
import { ApiError, clearSessionTokens, registerUnauthorizedHandler } from '@/api/client'
import type { Session } from '@/types/auth'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session>()
  const loading = ref(true)
  const error = ref<ApiError>()
  const initialized = ref(false)
  let operationRevision = 0
  let initializePromise: Promise<void> | undefined

  const isAuthenticated = computed(() => Boolean(session.value))

  registerUnauthorizedHandler(() => {
    operationRevision += 1
    session.value = undefined
    error.value = undefined
    initialized.value = true
    loading.value = false
  })

  async function initialize() {
    if (initialized.value) return
    if (!initializePromise) {
      const revision = ++operationRevision
      loading.value = true
      initializePromise = (async () => {
        try {
          const restoredSession = await getSession()
          if (revision !== operationRevision) return
          session.value = restoredSession
          error.value = undefined
        } catch (caught) {
          if (revision !== operationRevision) return
          if (caught instanceof ApiError && caught.status === 401) {
            session.value = undefined
            error.value = undefined
          } else {
            error.value =
              caught instanceof ApiError
                ? caught
                : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '无法恢复登录状态')
          }
        } finally {
          if (revision === operationRevision) {
            initialized.value = true
            loading.value = false
          }
          initializePromise = undefined
        }
      })()
    }
    return initializePromise
  }

  async function login(username: string, password: string) {
    const revision = ++operationRevision
    try {
      const authenticatedSession = await loginRequest(username, password)
      if (revision !== operationRevision) return
      session.value = authenticatedSession
      error.value = undefined
    } finally {
      if (revision === operationRevision) {
        initialized.value = true
        loading.value = false
      }
    }
  }

  async function logout() {
    const revision = ++operationRevision
    try {
      await logoutRequest()
    } finally {
      clearSessionTokens()
      if (revision === operationRevision) {
        session.value = undefined
        error.value = undefined
        initialized.value = true
        loading.value = false
      }
    }
  }

  function clearSession() {
    operationRevision += 1
    clearSessionTokens()
    session.value = undefined
    error.value = undefined
    initialized.value = true
    loading.value = false
  }

  return {
    session,
    loading,
    error,
    initialized,
    isAuthenticated,
    initialize,
    login,
    logout,
    clearSession,
  }
})
