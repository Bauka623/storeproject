import apiClient from './client'
import type { CartItem, CartItemFromAPI, CartResponse as CartResponseType } from '../types'

export interface AddCartItemRequest {
  product_id: string
  quantity: number
}

export interface UpdateCartItemRequest {
  quantity: number
}

function mapCartItem(item: CartItemFromAPI): CartItem {
  return {
    id: item.id,
    product_id: item.product_id,
    quantity: item.quantity,
    added_at: item.added_at,
    product: {
      id: item.product_id,
      name: item.product_name ?? 'Товар',
      price: item.product_price ?? 0,
      image_url: item.product_image_url ?? null,
      stock_quantity: 999,
    },
  }
}

export async function getCart(): Promise<CartItem[]> {
  const response = await apiClient.get<CartResponseType>('/cart')
  const data = response.data
  if (Array.isArray(data)) return data
  if (data && 'items' in data) return data.items.map(mapCartItem)
  return []
}

export async function addCartItem(data: AddCartItemRequest): Promise<CartItem> {
  const response = await apiClient.post<CartItemFromAPI>('/cart/items', data)
  return mapCartItem(response.data)
}

export async function updateCartItem(
  id: string,
  data: UpdateCartItemRequest
): Promise<CartItem> {
  const response = await apiClient.put<CartItemFromAPI>(`/cart/items/${id}`, data)
  return mapCartItem(response.data)
}

export async function removeCartItem(id: string): Promise<void> {
  await apiClient.delete(`/cart/items/${id}`)
}

export async function clearCart(): Promise<void> {
  await apiClient.delete('/cart')
}
