import apiClient from './client'
import type { Product, Category, PaginatedResponse } from '../types'

export interface ProductsQuery {
  category_id?: number
  search?: string
  page?: number
  size?: number
}

export interface ProductCreate {
  name: string
  description?: string
  price: number
  stock_quantity: number
  image_url?: string
  category_id: number
}

export async function getProducts(
  query: ProductsQuery = {}
): Promise<PaginatedResponse<Product>> {
  const params = new URLSearchParams()
  if (query.category_id !== undefined)
    params.append('category_id', String(query.category_id))
  if (query.search) params.append('search', query.search)
  if (query.page !== undefined) params.append('page', String(query.page))
  if (query.size !== undefined) params.append('size', String(query.size))

  const response = await apiClient.get<PaginatedResponse<Product>>(
    `/products?${params.toString()}`
  )
  return response.data
}

export async function getProduct(id: string): Promise<Product> {
  const response = await apiClient.get<Product>(`/products/${id}`)
  return response.data
}

export async function createProduct(data: ProductCreate): Promise<Product> {
  const response = await apiClient.post<Product>('/products', data)
  return response.data
}

export async function updateProduct(
  id: string,
  data: Partial<ProductCreate>
): Promise<Product> {
  const response = await apiClient.put<Product>(`/products/${id}`, data)
  return response.data
}

export async function deleteProduct(id: string): Promise<void> {
  await apiClient.delete(`/products/${id}`)
}

export async function getCategories(): Promise<Category[]> {
  const response = await apiClient.get<Category[]>('/categories')
  return response.data
}
