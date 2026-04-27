import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import AiChat from './components/AiChat'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import OrderHistory from './pages/OrderHistory'

import Profile from './pages/Profile'

const App: React.FC = () => {
  return (
    <>
      <Navbar />

      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected routes */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        {/* Protected routes */}
        <Route
          path="/cart"
          element={
            <ProtectedRoute>
              <Cart />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id/confirmation"
          element={
            <ProtectedRoute>
              <OrderConfirmation />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <OrderHistory />
            </ProtectedRoute>
          }
        />

        {/* 404 fallback */}
        <Route
          path="*"
          element={
            <main role="main">
              <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
                <h1>404 — Страница не найдена</h1>
                <p style={{ marginTop: '1rem', marginBottom: '1.5rem', color: '#6b7280' }}>
                  Запрошенная страница не существует.
                </p>
                <a href="/" className="btn btn-primary">
                  На главную
                </a>
              </div>
            </main>
          }
        />
      </Routes>

      <footer className="footer" role="contentinfo">
        <p>© {new Date().getFullYear()} Интернет-магазин. Все права защищены.</p>
      </footer>

      {/* AI Chat widget — available on all pages */}
      <AiChat />
    </>
  )
}

export default App
