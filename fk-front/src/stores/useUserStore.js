import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useUserStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isSuper: false,
      
      setUser: (user) => set({ user }),
      setToken: (token) => set({ token }),
      setIsSuper: (isSuper) => set({ isSuper }),
      
      login: (userData) => set({
        user: userData.username,
        token: userData.token,
        isSuper: userData.is_super
      }),
      
      logout: () => set({
        user: null,
        token: null,
        isSuper: false
      })
    }),
    {
      name: 'user-storage',
    }
  )
)

