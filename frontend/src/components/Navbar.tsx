import React, { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

const Navbar: React.FC = () => {
  const navigate = useNavigate()
  const { token, user, logout, loadUser } = useAuthStore()
  const { items } = useCartStore()

  useEffect(() => {
    if (token && !user) {
      void loadUser()
    }
  }, [token, user, loadUser])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <header role="banner">
      <nav className="navbar" aria-label="Основная навигация">
        <div className="navbar-inner">
          <Link
            to="/"
            className="navbar-brand"
            aria-label="Интернет-магазин — на главную"
          >
            🛍 Магазин
          </Link>

          <ul className="navbar-nav" role="list">
            <li>
              <Link to="/catalog" aria-label="Каталог товаров">
                Каталог
              </Link>
            </li>

            {token ? (
              <>
                <li>
                  <Link
                    to="/cart"
                    aria-label={`Корзина${cartCount > 0 ? `, ${cartCount} товаров` : ''}`}
                  >
                    Корзина{cartCount > 0 && ` (${cartCount})`}
                  </Link>
                </li>
                <li>
                  <Link to="/orders" aria-label="История заказов">
                    Заказы
                  </Link>
                </li>
                {user && (
                  <li>
                    <Link
                      to="/profile"
                      aria-label="Мой профиль"
                      style={{ fontWeight: 500 }}
                    >
                      👤 {user.full_name ?? user.email.split('@')[0]}
                    </Link>
                  </li>
                )}
                <li>
                  <button
                    onClick={handleLogout}
                    className="btn btn-secondary btn-sm"
                    aria-label="Выйти из аккаунта"
                  >
                    Выйти
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link to="/login" aria-label="Войти в аккаунт">
                    Войти
                  </Link>
                </li>
                <li>
                  <Link
                    to="/register"
                    className="btn btn-primary btn-sm"
                    aria-label="Зарегистрироваться"
                  >
                    Регистрация
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </nav>
    </header>
  )
}

export default Navbar
