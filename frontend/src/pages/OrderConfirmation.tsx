import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getOrder } from '../api/orders'
import type { Order } from '../types'

const OrderConfirmation: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<Order | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    const fetchOrder = async () => {
      try {
        const data = await getOrder(id)
        setOrder(data)
      } catch {
        setError('Не удалось загрузить данные заказа')
      } finally {
        setIsLoading(false)
      }
    }
    void fetchOrder()
  }, [id])

  if (isLoading) {
    return (
      <main role="main">
        <div
          className="loading container"
          role="status"
          aria-live="polite"
          aria-label="Загрузка данных заказа"
        >
          Загрузка...
        </div>
      </main>
    )
  }

  if (error || !order) {
    return (
      <main role="main">
        <div className="container">
          <div className="error-message" role="alert">
            {error ?? 'Заказ не найден'}
          </div>
          <Link to="/" className="btn btn-primary">
            На главную
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main role="main" className="order-confirmation-page">
      <div className="container">
        <div
          className="confirmation-card"
          aria-label="Подтверждение заказа"
        >
          <div className="confirmation-icon" aria-hidden="true">
            ✓
          </div>
          <h1>Заказ оформлен!</h1>
          <p>Спасибо за покупку. Ваш заказ принят в обработку.</p>

          <dl className="order-details">
            <div className="order-detail-row">
              <dt>Номер заказа:</dt>
              <dd
                data-testid="order-id"
                aria-label={`Номер заказа: ${order.id}`}
              >
                {order.id}
              </dd>
            </div>

            <div className="order-detail-row">
              <dt>Сумма заказа:</dt>
              <dd
                data-testid="order-total"
                aria-label={`Сумма заказа: ${order.total_amount.toLocaleString('ru-RU')} тенге`}
              >
                {order.total_amount.toLocaleString('ru-RU')} ₸
              </dd>
            </div>

            <div className="order-detail-row">
              <dt>Статус:</dt>
              <dd aria-label={`Статус заказа: ${order.status}`}>
                {order.status}
              </dd>
            </div>

            <div className="order-detail-row">
              <dt>Адрес доставки:</dt>
              <dd>{order.shipping_address}</dd>
            </div>
          </dl>

          <div className="confirmation-actions">
            <Link
              to="/orders"
              className="btn btn-secondary"
              aria-label="Перейти к истории заказов"
            >
              История заказов
            </Link>
            <Link
              to="/catalog"
              className="btn btn-primary"
              aria-label="Продолжить покупки"
            >
              Продолжить покупки
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

export default OrderConfirmation
