import React, { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

const Profile: React.FC = () => {
  const { user, token, logout, loadUser } = useAuthStore()
  const { items } = useCartStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    if (!user) {
      void loadUser()
    }
  }, [token, user, loadUser, navigate])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  if (!user) {
    return (
      <main role="main">
        <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
          <p>Загрузка профиля...</p>
        </div>
      </main>
    )
  }

  return (
    <main role="main" className="profile-page">
      <div className="container">
        <h1>Мой профиль</h1>

        <div className="profile-card">
          {/* Аватар */}
          <div className="profile-avatar" aria-hidden="true">
            {user.full_name ? user.full_name[0].toUpperCase() : user.email[0].toUpperCase()}
          </div>

          {/* Информация */}
          <div className="profile-info">
            <dl className="profile-details">
              <div className="profile-detail-row">
                <dt>Имя</dt>
                <dd>{user.full_name ?? '—'}</dd>
              </div>
              <div className="profile-detail-row">
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div className="profile-detail-row">
                <dt>Роль</dt>
                <dd>
                  <span className={`role-badge role-${user.role}`}>
                    {user.role === 'admin' ? 'Администратор' : 'Покупатель'}
                  </span>
                </dd>
              </div>
              <div className="profile-detail-row">
                <dt>Статус</dt>
                <dd>
                  <span className="status-active">● Активен</span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Быстрые ссылки */}
        <div className="profile-actions">
          <h2>Быстрые действия</h2>
          <div className="profile-links">
            <Link to="/orders" className="profile-link-card">
              <span className="profile-link-icon" aria-hidden="true">📦</span>
              <span>Мои заказы</span>
            </Link>
            <Link to="/cart" className="profile-link-card">
              <span className="profile-link-icon" aria-hidden="true">🛒</span>
              <span>Корзина {items.length > 0 && <strong>({items.length})</strong>}</span>
            </Link>
            <Link to="/catalog" className="profile-link-card">
              <span className="profile-link-icon" aria-hidden="true">🛍️</span>
              <span>Каталог</span>
            </Link>
          </div>
        </div>

        {/* Выход */}
        <div style={{ marginTop: '2rem' }}>
          <button
            onClick={handleLogout}
            className="btn btn-secondary"
            aria-label="Выйти из аккаунта"
          >
            Выйти из аккаунта
          </button>
        </div>
      </div>
    </main>
  )
}

export default Profile
