import React, { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCartStore } from '../store/cartStore'

const Cart: React.FC = () => {
  const navigate = useNavigate()
  const { items, isLoading, error, fetchCart, updateItem, removeItem } =
    useCartStore()

  useEffect(() => {
    void fetchCart()
  }, [fetchCart])

  const totalAmount = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  )

  const handleQuantityChange = async (id: string, quantity: number) => {
    if (quantity < 1) return
    await updateItem(id, quantity)
  }

  const handleRemove = async (id: string) => {
    await removeItem(id)
  }

  if (isLoading && items.length === 0) {
    return (
      <main role="main">
        <div
          className="loading container"
          role="status"
          aria-live="polite"
          aria-label="Загрузка корзины"
        >
          Загрузка...
        </div>
      </main>
    )
  }

  return (
    <main role="main" className="cart-page">
      <div className="container">
        <h1>Корзина</h1>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {items.length === 0 ? (
          <div className="empty-cart">
            <p>Ваша корзина пуста</p>
            <Link
              to="/catalog"
              className="btn btn-primary"
              aria-label="Перейти в каталог"
            >
              Перейти в каталог
            </Link>
          </div>
        ) : (
          <>
            <ul
              className="cart-items"
              role="list"
              aria-label="Товары в корзине"
            >
              {items.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className="cart-item-image">
                    {item.product.image_url ? (
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="cart-product-image"
                      />
                    ) : (
                      <div
                        className="product-image-placeholder"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="cart-item-info">
                    <Link
                      to={`/products/${item.product_id}`}
                      className="cart-item-name"
                      aria-label={`Перейти к товару ${item.product.name}`}
                    >
                      {item.product.name}
                    </Link>
                    <p
                      className="cart-item-price"
                      aria-label={`Цена: ${item.product.price} ₸`}
                    >
                      {item.product.price.toLocaleString('ru-RU')} ₸
                    </p>
                  </div>

                  <div className="cart-item-quantity">
                    <label
                      htmlFor={`qty-${item.id}`}
                      className="visually-hidden"
                    >
                      Количество {item.product.name}
                    </label>
                    <button
                      onClick={() =>
                        void handleQuantityChange(item.id, item.quantity - 1)
                      }
                      disabled={item.quantity <= 1}
                      aria-label={`Уменьшить количество ${item.product.name}`}
                      className="qty-btn"
                    >
                      −
                    </button>
                    <input
                      id={`qty-${item.id}`}
                      type="number"
                      min={1}
                      max={item.product.stock_quantity}
                      value={item.quantity}
                      onChange={(e) =>
                        void handleQuantityChange(
                          item.id,
                          Number(e.target.value)
                        )
                      }
                      aria-label={`Количество товара ${item.product.name}`}
                      className="qty-input"
                    />
                    <button
                      onClick={() =>
                        void handleQuantityChange(item.id, item.quantity + 1)
                      }
                      disabled={item.quantity >= item.product.stock_quantity}
                      aria-label={`Увеличить количество ${item.product.name}`}
                      className="qty-btn"
                    >
                      +
                    </button>
                  </div>

                  <p
                    className="cart-item-subtotal"
                    aria-label={`Итого за ${item.product.name}: ${(item.product.price * item.quantity).toLocaleString('ru-RU')} ₸`}
                  >
                    {(item.product.price * item.quantity).toLocaleString(
                      'ru-RU'
                    )}{' '}
                    ₸
                  </p>

                  <button
                    onClick={() => void handleRemove(item.id)}
                    className="btn btn-danger btn-sm"
                    aria-label={`Удалить ${item.product.name} из корзины`}
                  >
                    Удалить
                  </button>
                </li>
              ))}
            </ul>

            <div className="cart-summary" aria-label="Итого по корзине">
              <p className="cart-total">
                Итого:{' '}
                <strong aria-label={`${totalAmount.toLocaleString('ru-RU')} тенге`}>
                  {totalAmount.toLocaleString('ru-RU')} ₸
                </strong>
              </p>
              <button
                onClick={() => navigate('/checkout')}
                className="btn btn-primary"
                aria-label="Перейти к оформлению заказа"
              >
                Оформить заказ
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

export default Cart
