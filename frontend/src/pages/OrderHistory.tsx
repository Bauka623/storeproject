import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getOrders } from '../api/orders'
import type { Order } from '../types'

const STATUS_LABELS: Record<Order['status'], string> = {
  pending: 'Ожидает обработки',
  confirmed: 'Подтверждён',
  shipped: 'Отправлен',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
}

const OrderHistory: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchOrders = async (showLoading = false) => {
      if (showLoading) setIsLoading(true)
      try {
        const data = await getOrders()
        setOrders(data)
        setError(null)
      } catch {
        setError('Не удалось загрузить историю заказов')
      } finally {
        setIsLoading(false)
      }
    }
    void fetchOrders(true)

    // Auto-refresh every 5 seconds to pick up status changes from Telegram
    const interval = setInterval(() => { void fetchOrders(false) }, 5000)
    return () => clearInterval(interval)
  }, [])

  if (isLoading) {
    return (
      <main role="main">
        <div
          className="loading container"
          role="status"
          aria-live="polite"
          aria-label="Загрузка заказов"
        >
          Загрузка...
        </div>
      </main>
    )
  }

  return (
    <main role="main" className="order-history-page">
      <div className="container">
        <h1>История заказов</h1>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {!error && orders.length === 0 && (
          <div className="empty-orders">
            <p>У вас пока нет заказов</p>
            <Link
              to="/catalog"
              className="btn btn-primary"
              aria-label="Перейти в каталог"
            >
              Перейти в каталог
            </Link>
          </div>
        )}

        {orders.length > 0 && (
          <ul
            className="orders-list"
            role="list"
            aria-label="Список заказов"
          >
            {orders.map((order) => (
              <li key={order.id} className="order-card">
                <div className="order-card-header">
                  <div>
                    <span className="order-label">Заказ №</span>
                    <span
                      className="order-id"
                      aria-label={`Номер заказа: ${order.id}`}
                    >
                      {order.id.slice(0, 8)}...
                    </span>
                  </div>
                  <span
                    className={`order-status status-${order.status}`}
                    aria-label={`Статус: ${STATUS_LABELS[order.status]}`}
                  >
                    {STATUS_LABELS[order.status]}
                  </span>
                </div>

                <div className="order-card-body">
                  <p>
                    <span className="order-label">Дата:</span>{' '}
                    <time dateTime={order.created_at}>
                      {new Date(order.created_at).toLocaleDateString('ru-RU', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </time>
                  </p>
                  <p>
                    <span className="order-label">Сумма:</span>{' '}
                    <strong
                      aria-label={`${order.total_amount.toLocaleString('ru-RU')} тенге`}
                    >
                      {order.total_amount.toLocaleString('ru-RU')} ₸
                    </strong>
                  </p>
                  <p>
                    <span className="order-label">Адрес:</span>{' '}
                    {order.shipping_address}
                  </p>
                </div>

                {order.items && order.items.length > 0 && (
                  <details className="order-items-details">
                    <summary aria-label={`Показать товары заказа ${order.id.slice(0, 8)}`}>
                      Товары ({order.items.length})
                    </summary>
                    <ul role="list" aria-label="Товары в заказе">
                      {order.items.map((item) => (
                        <li key={item.id} className="order-item">
                          <span>{item.product?.name ?? item.product_id}</span>
                          <span>× {item.quantity}</span>
                          <span
                            aria-label={`${item.unit_price.toLocaleString('ru-RU')} ₸ за штуку`}
                          >
                            {item.unit_price.toLocaleString('ru-RU')} ₸
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}

export default OrderHistory
