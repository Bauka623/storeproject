import React, { useEffect, useState, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getProducts, getCategories } from '../api/products'
import type { Product, Category } from '../types'

const DEBOUNCE_DELAY = 400

const Catalog: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()

  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState(
    searchParams.get('search') ?? ''
  )
  const [debouncedSearch, setDebouncedSearch] = useState(searchInput)
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(
    searchParams.get('category')
      ? Number(searchParams.get('category'))
      : undefined
  )
  const [page, setPage] = useState(1)
  const pageSize = 12

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, DEBOUNCE_DELAY)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Sync URL params
  useEffect(() => {
    const params: Record<string, string> = {}
    if (debouncedSearch) params.search = debouncedSearch
    if (selectedCategory !== undefined)
      params.category = String(selectedCategory)
    setSearchParams(params, { replace: true })
  }, [debouncedSearch, selectedCategory, setSearchParams])

  // Fetch categories once
  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => { /* categories are optional */ })
  }, [])

  // Fetch products
  const fetchProducts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await getProducts({
        search: debouncedSearch || undefined,
        category_id: selectedCategory,
        page,
        size: pageSize,
      })
      setProducts(data.items)
      setTotal(data.total)
    } catch {
      setError('Не удалось загрузить товары')
    } finally {
      setIsLoading(false)
    }
  }, [debouncedSearch, selectedCategory, page])

  useEffect(() => {
    void fetchProducts()
  }, [fetchProducts])

  const totalPages = Math.ceil(total / pageSize)

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    setSelectedCategory(val ? Number(val) : undefined)
    setPage(1)
  }

  return (
    <main role="main" className="catalog-page">
      <div className="container">
        <h1>Каталог товаров</h1>

        {/* Filters */}
        <section className="filters" aria-label="Фильтры товаров">
          <div className="filter-group">
            <label htmlFor="search-input">Поиск</label>
            <input
              id="search-input"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Название товара..."
              aria-label="Поиск по названию товара"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="category-select">Категория</label>
            <select
              id="category-select"
              value={selectedCategory ?? ''}
              onChange={handleCategoryChange}
              aria-label="Фильтр по категории"
            >
              <option value="">Все категории</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Status */}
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

        {/* Products grid */}
        {!isLoading && !error && (
          <>
            <p className="results-count" aria-live="polite">
              Найдено товаров: {total}
            </p>

            {products.length === 0 ? (
              <p>Товары не найдены. Попробуйте изменить параметры поиска.</p>
            ) : (
              <ul
                className="products-grid"
                role="list"
                aria-label="Список товаров"
              >
                {products.map((product) => (
                  <li key={product.id} className="product-card">
                    <Link
                      to={`/products/${product.id}`}
                      aria-label={`Подробнее о товаре ${product.name}, цена ${product.price} ₸`}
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
                        <h2 className="product-name">{product.name}</h2>
                        <p
                          className="product-price"
                          aria-label={`Цена: ${product.price} ₸`}
                        >
                          {product.price.toLocaleString('ru-RU')} ₸
                        </p>
                        {product.stock_quantity === 0 && (
                          <span
                            className="out-of-stock"
                            aria-label="Нет в наличии"
                          >
                            Нет в наличии
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                className="pagination"
                aria-label="Навигация по страницам"
              >
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  aria-label="Предыдущая страница"
                  className="btn btn-secondary"
                >
                  ←
                </button>
                <span aria-current="page">
                  Страница {page} из {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  aria-label="Следующая страница"
                  className="btn btn-secondary"
                >
                  →
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </main>
  )
}

export default Catalog
