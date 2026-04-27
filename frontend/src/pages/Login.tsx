import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { login } from '../api/auth'
import { useAuthStore } from '../store/authStore'

const Login: React.FC = () => {
  const navigate = useNavigate()
  const { login: storeLogin } = useAuthStore()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      const token = await login(email, password)
      await storeLogin(token.access_token)
      navigate('/')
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
        setError(data.detail ?? 'Неверный email или пароль')
      } else {
        setError('Неверный email или пароль')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="auth-container" role="main">
      <div className="auth-card">
        <h1>Вход в аккаунт</h1>
        <form onSubmit={handleSubmit} noValidate aria-label="Форма входа">
          {error && (
            <div
              className="error-message"
              role="alert"
              aria-live="assertive"
            >
              {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              aria-required="true"
              aria-describedby={error ? 'login-error' : undefined}
              placeholder="example@mail.ru"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Пароль</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              aria-required="true"
              placeholder="Введите пароль"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <p className="auth-link">
          Нет аккаунта?{' '}
          <Link to="/register" aria-label="Перейти к регистрации">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </main>
  )
}

export default Login
