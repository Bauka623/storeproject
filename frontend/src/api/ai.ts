import apiClient from './client'
import type { AiChatRequest, AiChatResponse } from '../types'

export async function sendAiMessage(
  data: AiChatRequest
): Promise<AiChatResponse> {
  const response = await apiClient.post<AiChatResponse>('/ai/chat', data)
  return response.data
}
