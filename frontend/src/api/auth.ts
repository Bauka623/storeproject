import apiClient from './client'
import type { Token, User } from '../types'

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  full_name?: string
}

export async function login(email: string, password: string): Promise<Token> {
  // Our API accepts JSON with email/password
  const response = await apiClient.post<Token>('/auth/login', { email, password })
  return response.data
}

export async function register(data: RegisterRequest): Promise<User> {
  const response = await apiClient.post<User>('/auth/register', data)
  return response.data
}

export async function getMe(): Promise<User> {
  const response = await apiClient.get<User>('/auth/me')
  return response.data
}
