import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProducts } from '../api/products'
import type { Product } from '../types'

const Home: React.FC = () => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const data = await getProducts({ size: 8 })
        setFeaturedProducts(data.items)
      } catch {
        setError('Не удалось загрузить товары')
      } finally {
        setIsLoading(false)
      }
    }
    void fetchFeatured()
  }, [])

  return (
    <main role="main">
      {/* Hero section */}
      <section className="hero" aria-label="Приветственный баннер">
        <div className="hero-content">
          <h1>Добро пожаловать в наш магазин</h1>
          <p>Широкий выбор товаров по лучшим ценам</p>
          <Link
            to="/catalog"
            className="btn btn-primary"
            aria-label="Перейти в каталог товаров"
          >
            Перейти в каталог
          </Link>
        </div>
      </section>

      {/* Featured products */}
      <section className="featured-section" aria-label="Рекомендуемые товары">
        <div className="container">
          <h2>Популярные товары</h2>

          {isLoading && (
            <div
              className="loading"
              role="status"
              aria-live="polite"
              aria-label="Загрузка товаров"
            >
              Загрузка...
            </div>
          )}

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          {!isLoading && !error && (
            <ul className="products-grid" role="list" aria-label="Список товаров">
              {featuredProducts.map((product) => (
                <li key={product.id} className="product-card">
                  <Link
                    to={`/products/${product.id}`}
                    aria-label={`Подробнее о товаре ${product.name}`}
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="product-image"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="product-image-placeholder"
                        aria-hidden="true"
                      />
                    )}
                    <div className="product-info">
                      <h3 className="product-name">{product.name}</h3>
                      <p className="product-price" aria-label={`Цена: ${product.price} ₸`}>
                        {product.price.toLocaleString('ru-RU')} ₸
                      </p>
                      {product.stock_quantity === 0 && (
                        <span className="out-of-stock" aria-label="Нет в наличии">
                          Нет в наличии
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {!isLoading && !error && featuredProducts.length === 0 && (
            <p>Товары не найдены</p>
          )}

          <div className="view-all">
            <Link
              to="/catalog"
              className="btn btn-secondary"
              aria-label="Смотреть все товары в каталоге"
            >
              Смотреть все товары
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Home
