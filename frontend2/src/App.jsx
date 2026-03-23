import React, { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout, message } from 'antd'
import useAuthStore from './stores/authStore'
import Header from './components/Header'
import Sidebar from './components/Sidebar'

// Import pages
import Login from './pages/Login'
import Register from './pages/Register'
import AdminDashboard from './pages/AdminDashboard'
import UserDashboard from './pages/UserDashboard'
import UserManagement from './pages/UserManagement'
import MachineManagement from './pages/MachineManagement'
import MachineStatus from './pages/MachineStatus'
import SearchELImages from './pages/SearchELImages'
import SearchIVCFiles from './pages/SearchIVCFiles'
import SearchRFID from './pages/SearchRFID'
import MBDDataManagement from './pages/MBDDataManagement'
import MDBDataDownload from './pages/MDBDataDownload'
import ReportsAdmin from './pages/ReportsAdmin'
import ReportsUser from './pages/ReportsUser'
import UserReports from './pages/UserReports'
import StorageMonitor from './pages/StorageMonitor'
import SearchFiles from './pages/SearchFiles.jsx'

const { Content } = Layout

// Configure message
message.config({
  top: 100,
  duration: 3,
  maxCount: 3,
})

// Protected Route Component
const ProtectedRoute = ({ children, requiredRole = null }) => {
  const { isAuthenticated, user } = useAuthStore()
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  
  if (requiredRole) {
    // For superadmin routes, allow both superadmin and systemadmin
    if (requiredRole === 'superadmin') {
      const isAdmin = user?.role === 'superadmin' || user?.role === 'systemadmin'
      if (!isAdmin) {
        return <Navigate to="/user-dashboard" replace />
      }
    } else if (user?.role !== requiredRole) {
      // For other specific roles, check exact match
      const isAdmin = user?.role === 'superadmin' || user?.role === 'systemadmin'
      return isAdmin 
        ? <Navigate to="/admin-dashboard" replace />
        : <Navigate to="/user-dashboard" replace />
    }
  }
  
  return children
}

// Public Route Component (redirect if authenticated)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthStore()
  
  if (isAuthenticated) {
    // Check if user has admin privileges (superadmin or systemadmin)
    const isAdmin = user?.role === 'superadmin' || user?.role === 'systemadmin'
    return isAdmin 
      ? <Navigate to="/admin-dashboard" replace />
      : <Navigate to="/user-dashboard" replace />
  }
  
  return children
}

// Main Layout Component
const MainLayout = ({ children }) => {
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  
  return (
    <div style={{ 
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column'
    }}>
      <Header />
      <Sidebar expanded={sidebarExpanded} setExpanded={setSidebarExpanded} />
      <div style={{
        marginLeft: sidebarExpanded ? '240px' : '60px',
        marginTop: '80px',
        transition: 'margin-left 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 'calc(100vh - 80px)'
      }}>
        <div
          style={{
            padding: '24px',
            flex: '1 1 auto',
            paddingBottom: '50px' // Add padding to prevent content from being hidden behind fixed footer
          }}
          className="fade-in"
        >
          {children}
        </div>
      </div>
      {/* Footer - Fixed at bottom, z-index below modals */}
      <footer
        style={{
          position: 'fixed',
          bottom: 0,
          left: sidebarExpanded ? '240px' : '60px',
          right: 0,
          height: '35px',
          backgroundColor: '#ffffff',
          borderTop: '1px solid #f0f0f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'left 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          zIndex: 100,
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.05)',
          width: `calc(100% - ${sidebarExpanded ? '240px' : '60px'})`,
          pointerEvents: 'auto'
        }}
        className="app-footer"
      >
        <div style={{
          color: '#000000',
          fontSize: '12px',
          fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
          fontWeight: 'bold',
          textAlign: 'center',
          padding: '0 20px'
        }}>
          © 2025 CMTI. All rights reserved.
        </div>
      </footer>
    </div>
  )
}

function App() {
  const { initializeAuth } = useAuthStore()
  
  useEffect(() => {
    initializeAuth()
  }, [initializeAuth])

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />

      {/* Protected routes */}
      <Route
        path="/admin-dashboard"
        element={
          <ProtectedRoute>
            <MainLayout>
              <AdminDashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user-dashboard"
        element={
          <ProtectedRoute>
            <MainLayout>
              <UserDashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user-management"
        element={
          <ProtectedRoute>
            <MainLayout>
              <UserManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/machine-management"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <MainLayout>
              <MachineManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/machine-status"
        element={
          <ProtectedRoute>
            <MainLayout>
              <MachineStatus />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/file-machine-configure"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <MainLayout>
              <MachineManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/search-files"
        element={
          <ProtectedRoute>
            <MainLayout>
              <SearchFiles/>
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/mbd-data-management"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <MainLayout>
              <MBDDataManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/mdb-data-download"
        element={
          <ProtectedRoute>
            <MainLayout>
              <MDBDataDownload />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports-admin"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <MainLayout>
              <ReportsAdmin />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/user-reports"
        element={
          <ProtectedRoute>
            <MainLayout>
              <UserReports />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/storage-monitor"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <MainLayout>
              <StorageMonitor />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      {/* Unauthorized route */}
      <Route
        path="/unauthorized"
        element={
          <div style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            height: '100vh',
            flexDirection: 'column',
            gap: '1rem'
          }}>
            <h1>Access Denied</h1>
            <p>You don't have permission to access this page.</p>
            <button 
              onClick={() => window.history.back()}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#2563eb',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Go Back
            </button>
          </div>
        }
      />

      {/* Default redirect */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      
      {/* Catch all route */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
