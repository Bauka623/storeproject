import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getProduct } from '../api/products'
import { useCartStore } from '../store/cartStore'
import { useAuthStore } from '../store/authStore'
import type { Product } from '../types'

const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { token } = useAuthStore()
  const { addItem } = useCartStore()

  const [product, setProduct] = useState<Product | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [addSuccess, setAddSuccess] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    if (!id) return
    const fetchProduct = async () => {
      try {
        const data = await getProduct(id)
        setProduct(data)
      } catch {
        setError('Товар не найден')
      } finally {
        setIsLoading(false)
      }
    }
    void fetchProduct()
  }, [id])

  const handleAddToCart = async () => {
    if (!token) {
      navigate('/login')
      return
    }
    if (!product) return

    setIsAdding(true)
    setAddError(null)
    setAddSuccess(false)

    try {
      await addItem(product.id, quantity)
      setAddSuccess(true)
      setTimeout(() => setAddSuccess(false), 3000)
    } catch (err: unknown) {
      if (
        err &&
        typeof err === 'object' &&
        'response' in err &&
        err.response &&
        typeof err.response === 'object' &&
        'data' in err.response
      ) {
        const data = (err.response as { data: { detail?: string } }).data
        setAddError(data.detail ?? 'Не удалось добавить товар в корзину')
      } else {
        setAddError('Не удалось добавить товар в корзину')
      }
    } finally {
      setIsAdding(false)
    }
  }

  if (isLoading) {
    return (
      <main role="main">
        <div
          className="loading container"
          role="status"
          aria-live="polite"
          aria-label="Загрузка товара"
        >
          Загрузка...
        </div>
      </main>
    )
  }

  if (error || !product) {
    return (
      <main role="main">
        <div className="container">
          <div className="error-message" role="alert">
            {error ?? 'Товар не найден'}
          </div>
          <button
            onClick={() => navigate(-1)}
            className="btn btn-secondary"
            aria-label="Вернуться назад"
          >
            Назад
          </button>
        </div>
      </main>
    )
  }

  const isOutOfStock = product.stock_quantity === 0

  return (
    <main role="main" className="product-detail-page">
      <div className="container">
        <nav aria-label="Хлебные крошки">
          <ol className="breadcrumb">
            <li>
              <a href="/">Главная</a>
            </li>
            <li>
              <a href="/catalog">Каталог</a>
            </li>
            <li aria-current="page">{product.name}</li>
          </ol>
        </nav>

        <article className="product-detail" aria-label={`Товар: ${product.name}`}>
          <div className="product-detail-image">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="product-image-large"
              />
            ) : (
              <div
                className="product-image-placeholder-large"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="product-detail-info">
            <h1>{product.name}</h1>

            {product.description && (
              <p className="product-description">{product.description}</p>
            )}

            <p
              className="product-price-large"
              aria-label={`Цена: ${product.price} тенге`}
            >
              {product.price.toLocaleString('ru-RU')} ₸
            </p>

            <p
              className={`stock-status ${isOutOfStock ? 'out-of-stock' : 'in-stock'}`}
              aria-label={
                isOutOfStock
                  ? 'Нет в наличии'
                  : `В наличии: ${product.stock_quantity} шт.`
              }
            >
              {isOutOfStock
                ? 'Нет в наличии'
                : `В наличии: ${product.stock_quantity} шт.`}
            </p>

            {!isOutOfStock && (
              <div className="add-to-cart-section">
                <div className="quantity-selector">
                  <label htmlFor="quantity">Количество:</label>
                  <input
                    id="quantity"
                    type="number"
                    min={1}
                    max={product.stock_quantity}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.min(
                          product.stock_quantity,
                          Math.max(1, Number(e.target.value))
                        )
                      )
                    }
                    aria-label="Количество товара"
                  />
                </div>

                <button
                  onClick={() => void handleAddToCart()}
                  className="btn btn-primary"
                  disabled={isAdding || isOutOfStock}
                  aria-busy={isAdding}
                  aria-label={`Добавить ${product.name} в корзину`}
                >
                  {isAdding ? 'Добавление...' : 'Добавить в корзину'}
                </button>
              </div>
            )}

            {addSuccess && (
              <div
                className="success-message"
                role="status"
                aria-live="polite"
              >
                Товар добавлен в корзину!
              </div>
            )}

            {addError && (
              <div className="error-message" role="alert" aria-live="assertive">
                {addError}
              </div>
            )}
          </div>
        </article>
      </div>
    </main>
  )
}

export default ProductDetail
