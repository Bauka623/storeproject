import { create } from 'zustand'
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart as clearCartApi,
} from '../api/cart'
import type { CartItem } from '../types'

interface CartState {
  items: CartItem[]
  isLoading: boolean
  error: string | null
  fetchCart: () => Promise<void>
  addItem: (productId: string, quantity: number) => Promise<void>
  updateItem: (id: string, quantity: number) => Promise<void>
  removeItem: (id: string) => Promise<void>
  clearCart: () => Promise<void>
  clearLocalCart: () => void
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  isLoading: false,
  error: null,

  fetchCart: async () => {
    set({ isLoading: true, error: null })
    try {
      const items = await getCart()
      set({ items, isLoading: false })
    } catch {
      set({ error: 'Не удалось загрузить корзину', isLoading: false })
    }
  },

  addItem: async (productId: string, quantity: number) => {
    set({ isLoading: true, error: null })
    try {
      const item = await addCartItem({ product_id: productId, quantity })
      set((state) => {
        const existing = state.items.find((i) => i.product_id === productId)
        if (existing) {
          return {
            items: state.items.map((i) =>
              i.product_id === productId ? item : i
            ),
            isLoading: false,
          }
        }
        return { items: [...state.items, item], isLoading: false }
      })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Не удалось добавить товар'
      set({ error: message, isLoading: false })
      throw err
    }
  },

  updateItem: async (id: string, quantity: number) => {
    set({ isLoading: true, error: null })
    try {
      const updated = await updateCartItem(id, { quantity })
      set((state) => ({
        items: state.items.map((i) => (i.id === id ? updated : i)),
        isLoading: false,
      }))
    } catch {
      set({ error: 'Не удалось обновить количество', isLoading: false })
    }
  },

  removeItem: async (id: string) => {
    set({ isLoading: true, error: null })
    try {
      await removeCartItem(id)
      set((state) => ({
        items: state.items.filter((i) => i.id !== id),
        isLoading: false,
      }))
    } catch {
      set({ error: 'Не удалось удалить товар', isLoading: false })
    }
  },

  clearCart: async () => {
    set({ isLoading: true, error: null })
    try {
      await clearCartApi()
      set({ items: [], isLoading: false })
    } catch {
      set({ error: 'Не удалось очистить корзину', isLoading: false })
    }
  },

  clearLocalCart: () => {
    set({ items: [] })
  },
}))
