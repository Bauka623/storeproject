import React, { useState, useRef, useEffect } from 'react'
import { sendAiMessage } from '../api/ai'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  isError?: boolean
}

const AiChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Привет! Я ваш помощник по магазину. Могу помочь с выбором товаров и ответить на вопросы.',
    },
  ])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen])

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus()
    }
  }, [isOpen])

  const handleSend = async () => {
    const text = inputValue.trim()
    if (!text || isLoading) return

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      const response = await sendAiMessage({ message: text })
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
      }
      setMessages((prev) => [...prev, assistantMessage])
    } catch {
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Ассистент временно недоступен. Попробуйте позже.',
        isError: true,
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  return (
    <div className="ai-chat-widget" role="complementary" aria-label="ИИ-ассистент">
      {/* Toggle button */}
      <button
        className="ai-chat-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="ai-chat-panel"
        aria-label={isOpen ? 'Закрыть чат с ассистентом' : 'Открыть чат с ассистентом'}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {/* Chat panel */}
      {isOpen && (
        <div
          id="ai-chat-panel"
          className="ai-chat-panel"
          role="dialog"
          aria-label="Чат с ИИ-ассистентом"
          aria-modal="false"
        >
          <div className="ai-chat-header">
            <h2 id="ai-chat-title">ИИ-ассистент</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="ai-chat-close"
              aria-label="Закрыть чат"
            >
              ✕
            </button>
          </div>

          <div
            className="ai-chat-messages"
            role="log"
            aria-live="polite"
            aria-label="История сообщений"
            aria-atomic="false"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`ai-message ai-message-${msg.role} ${msg.isError ? 'ai-message-error' : ''}`}
                role={msg.role === 'assistant' ? 'status' : undefined}
              >
                <span className="ai-message-role" aria-hidden="true">
                  {msg.role === 'user' ? 'Вы' : 'Ассистент'}
                </span>
                <p className="ai-message-content">{msg.content}</p>
              </div>
            ))}

            {isLoading && (
              <div
                className="ai-message ai-message-assistant ai-message-loading"
                role="status"
                aria-live="polite"
                aria-label="Ассистент печатает..."
              >
                <span className="ai-message-role" aria-hidden="true">
                  Ассистент
                </span>
                <p className="ai-message-content">...</p>
              </div>
            )}

            <div ref={messagesEndRef} aria-hidden="true" />
          </div>

          <div className="ai-chat-input-area">
            <label htmlFor="ai-chat-input" className="visually-hidden">
              Введите сообщение
            </label>
            <input
              id="ai-chat-input"
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Задайте вопрос..."
              disabled={isLoading}
              aria-label="Введите сообщение для ассистента"
              aria-disabled={isLoading}
              maxLength={1000}
            />
            <button
              onClick={() => void handleSend()}
              disabled={isLoading || !inputValue.trim()}
              className="btn btn-primary ai-send-btn"
              aria-label="Отправить сообщение"
              aria-busy={isLoading}
            >
              {isLoading ? '...' : '→'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AiChat
