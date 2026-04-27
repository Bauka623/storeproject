import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../store/cartStore'
import { createOrder } from '../api/orders'

const Checkout: React.FC = () => {
  const navigate = useNavigate()
  const { items, fetchCart, clearLocalCart } = useCartStore()

  const [address, setAddress] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv, setCardCvv] = useState('')
  const [cardName, setCardName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchCart()
  }, [fetchCart])

  const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)

  const formatCard = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16)
    return digits.replace(/(.{4})/g, '$1 ').trim()
  }

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4)
    if (digits.length >= 3) return digits.slice(0, 2) + '/' + digits.slice(2)
    return digits
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!address.trim()) { setError('Укажите адрес доставки'); return }
    if (cardNumber.replace(/\s/g, '').length < 16) { setError('Введите корректный номер карты'); return }
    if (cardExpiry.length < 5) { setError('Введите срок действия карты'); return }
    if (cardCvv.length < 3) { setError('Введите CVV код'); return }
    if (!cardName.trim()) { setError('Введите имя держателя карты'); return }

    setIsLoading(true)
    try {
      const order = await createOrder({
        shipping_address: address,
        items: items.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
      })
      clearLocalCart()
      navigate(`/orders/${order.id}/confirmation`)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setError(e?.response?.data?.detail ?? 'Ошибка при оформлении заказа')
    } finally {
      setIsLoading(false)
    }
  }

  if (items.length === 0) {
    return (
      <main role="main">
        <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
          <h1>Корзина пуста</h1>
          <button className="btn btn-primary" onClick={() => navigate('/catalog')}>
            В каталог
          </button>
        </div>
      </main>
    )
  }

  return (
    <main role="main" className="checkout-page">
      <div className="container">
        <h1>Оформление заказа</h1>

        <div className="checkout-layout">
          {/* Форма */}
          <form onSubmit={handleSubmit} className="checkout-form" noValidate>
            {error && <div className="error-message" role="alert">{error}</div>}

            {/* Доставка */}
            <section className="checkout-section">
              <h2>📦 Адрес доставки</h2>
              <div className="form-group">
                <label htmlFor="address">Адрес</label>
                <textarea
                  id="address"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Город, улица, дом, квартира"
                  rows={3}
                  required
                  aria-required="true"
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #d1d5db', resize: 'vertical' }}
                />
              </div>
            </section>

            {/* Оплата */}
            <section className="checkout-section">
              <h2>💳 Оплата картой</h2>

              <div className="form-group">
                <label htmlFor="cardName">Имя держателя карты</label>
                <input
                  id="cardName"
                  type="text"
                  value={cardName}
                  onChange={e => setCardName(e.target.value.toUpperCase())}
                  placeholder="IVAN IVANOV"
                  required
                  aria-required="true"
                />
              </div>

              <div className="form-group">
                <label htmlFor="cardNumber">Номер карты</label>
                <input
                  id="cardNumber"
                  type="text"
                  value={cardNumber}
                  onChange={e => setCardNumber(formatCard(e.target.value))}
                  placeholder="0000 0000 0000 0000"
                  maxLength={19}
                  required
                  aria-required="true"
                  inputMode="numeric"
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label htmlFor="cardExpiry">Срок действия</label>
                  <input
                    id="cardExpiry"
                    type="text"
                    value={cardExpiry}
                    onChange={e => setCardExpiry(formatExpiry(e.target.value))}
                    placeholder="MM/YY"
                    maxLength={5}
                    required
                    aria-required="true"
                    inputMode="numeric"
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label htmlFor="cardCvv">CVV</label>
                  <input
                    id="cardCvv"
                    type="password"
                    value={cardCvv}
                    onChange={e => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    placeholder="•••"
                    maxLength={3}
                    required
                    aria-required="true"
                    inputMode="numeric"
                  />
                </div>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.5rem' }}>
                🔒 Демо-оплата. Реальные данные карты не требуются.
              </p>
            </section>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading}
              aria-busy={isLoading}
              style={{ width: '100%', padding: '0.875rem', fontSize: '1rem' }}
            >
              {isLoading ? 'Обработка...' : `Оплатить ${total.toLocaleString('ru-RU')} ₸`}
            </button>
          </form>

          {/* Сводка заказа */}
          <aside className="checkout-summary" aria-label="Состав заказа">
            <h2>Ваш заказ</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem' }}>
              {items.map(item => (
                <li key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f3f4f6' }}>
                  <span>{item.product.name} × {item.quantity}</span>
                  <span>{(item.product.price * item.quantity).toLocaleString('ru-RU')} ₸</span>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.1rem' }}>
              <span>Итого:</span>
              <span>{total.toLocaleString('ru-RU')} ₸</span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

export default Checkout
