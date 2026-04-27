import { create } from 'zustand'
import { getMe } from '../api/auth'
import type { User } from '../types'

interface AuthState {
  token: string | null
  user: User | null
  isLoading: boolean
  login: (token: string) => Promise<void>
  logout: () => void
  loadUser: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('access_token'),
  user: null,
  isLoading: false,

  login: async (token: string) => {
    localStorage.setItem('access_token', token)
    set({ token, isLoading: true })
    try {
      const user = await getMe()
      set({ user, isLoading: false })
    } catch {
      set({ isLoading: false })
    }
  },

  logout: () => {
    localStorage.removeItem('access_token')
    set({ token: null, user: null })
  },

  loadUser: async () => {
    const token = localStorage.getItem('access_token')
    if (!token) return
    set({ isLoading: true })
    try {
      const user = await getMe()
      set({ user, token, isLoading: false })
    } catch {
      localStorage.removeItem('access_token')
      set({ token: null, user: null, isLoading: false })
    }
  },
}))
