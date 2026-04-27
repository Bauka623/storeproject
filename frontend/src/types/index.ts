export interface User {
  id: string
  email: string
  full_name: string | null
  role: 'user' | 'admin'
  is_active: boolean
  created_at: string
}

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
}

export interface Product {
  id: string
  name: string
  description: string | null
  price: number
  stock_quantity: number
  image_url: string | null
  category_id: number
  category?: Category
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CartItemFromAPI {
  id: string
  product_id: string
  quantity: number
  added_at: string
  product_name: string | null
  product_price: number | null
  product_image_url: string | null
}

export interface CartResponse {
  items: CartItemFromAPI[]
  total_items: number
  total_amount: number
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string
  product?: Product
  quantity: number
  unit_price: number
}

export interface Order {
  id: string
  user_id: string
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
  total_amount: number
  shipping_address: string
  items: OrderItem[]
  created_at: string
  updated_at: string
}

export interface Token {
  access_token: string
  token_type: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
  pages: number
}

export interface AiChatRequest {
  message: string
}

export interface AiChatResponse {
  reply: string
}

// Legacy CartItem shape used in Cart page (mapped from API response)
export interface CartItem {
  id: string
  product_id: string
  quantity: number
  added_at: string
  product: {
    id: string
    name: string
    price: number
    image_url: string | null
    stock_quantity: number
  }
}
