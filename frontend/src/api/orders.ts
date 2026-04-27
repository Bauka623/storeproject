import apiClient from './client'
import type { Order } from '../types'

export interface CreateOrderRequest {
  shipping_address: string
  items?: { product_id: string; quantity: number }[]
}

export async function createOrder(data: CreateOrderRequest): Promise<Order> {
  const response = await apiClient.post<Order>('/orders', data)
  return response.data
}

export async function getOrders(): Promise<Order[]> {
  const response = await apiClient.get<Order[]>('/orders')
  return response.data
}

export async function getOrder(id: string): Promise<Order> {
  const response = await apiClient.get<Order>(`/orders/${id}`)
  return response.data
}

export async function updateOrderStatus(
  id: string,
  status: string
): Promise<Order> {
  const response = await apiClient.put<Order>(`/orders/${id}/status`, {
    status,
  })
  return response.data
}
