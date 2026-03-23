import React, { useState } from 'react'
import { Card, Form, Input, Button, Typography, message, Space, Alert } from 'antd'
import { UserOutlined, LockOutlined, EyeInvisibleOutlined, EyeTwoTone, LoginOutlined, UserAddOutlined } from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import useAuthStore from '../stores/authStore'

const { Title, Text } = Typography

const Login = () => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuthStore()
  const navigate = useNavigate()

  const onFinish = async (values) => {
    setLoading(true)
    setError('') // Clear previous errors
    try {
      const result = await login(values)
      if (result.success) {
        message.success('Welcome back! Login successful!')
        // Navigation will be handled by the App component based on user role
      } else {
        // Show friendly error message based on error type
        if (result.error && result.error.includes('account has been disabled')) {
          // Account locked after 3 failed attempts
          setError(result.error)
        } else if (result.error && result.error.includes('Incorrect password')) {
          // Wrong password with remaining attempts
          setError(result.error)
        } else if (result.error && result.error.includes('Username not found')) {
          // Username doesn't exist
          setError(result.error)
        } else if (result.error && result.error.includes('account is inactive')) {
          // Account manually deactivated
          setError(result.error)
        } else if (result.error && result.error.includes('Invalid credentials')) {
          // Generic invalid credentials (fallback)
          setError('The username or password you entered is incorrect. Please double-check your credentials and try again.')
        } else {
          // Show the exact error message from backend, or fallback
          setError(result.error || 'Unable to sign in at this time. Please try again or contact support if the problem persists.')
        }
      }
    } catch (error) {
      setError('An unexpected error occurred while signing in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div 
      style={{
        minHeight: '100vh',
        height: '100vh',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1rem',
        boxSizing: 'border-box',
        position: 'relative',
        zIndex: 1,
        backgroundImage: "url('/logos/hero.png')",
        backgroundPosition: 'center center',
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#dbf1fc',
        filter: 'blur(0px) brightness(0.97)',
        fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
      }}
    >
      <Card
        style={{
          maxWidth: '400px',
          width: '100%',
          margin: '0 auto',
          padding: '32px',
          background: 'linear-gradient(135deg, rgba(227,235,242,0.95) 0%, rgba(227,235,242,0.98) 100%)',
          borderRadius: '12px',
          boxShadow: '0 8px 32px rgba(6,40,36,0.12), 0 4px 16px rgba(6,40,36,0.08)',
          position: 'relative',
          zIndex: 2,
          border: '1px solid rgba(199,224,231,0.6)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          boxSizing: 'border-box',
          animation: 'fadeInUp 0.6s ease-out',
          fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
        }}
        bordered={false}
      >
        {/* Logo Section */}
        <div style={{ marginBottom: '24px', textAlign: 'center' }}>
          <div 
            style={{
              width: '48px',
              height: '48px',
              background: 'linear-gradient(135deg, #061a31 0%, #0a2442 100%)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 4px 16px rgba(6,26,49,0.25)'
            }}
          >
            <LoginOutlined style={{ fontSize: '20px', color: '#fff' }} />
          </div>
          
          <Title 
            level={2} 
            style={{ 
              color: '#062824', 
              fontSize: '24px',
              fontWeight: 600,
              marginBottom: '8px',
              letterSpacing: '-0.5px',
              textAlign: 'center',
              background: 'linear-gradient(135deg, #062824 0%, #061a31 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
            }}
          >
            Welcome Back
          </Title>
          <Text 
            style={{
              textAlign: 'center',
              fontSize: '14px',
              color: '#5a7a8a',
              fontWeight: 400,
              lineHeight: 1.4,
              fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
            }}
          >
            Sign in to your account
          </Text>
        </div>
        
        <Form
          name="login"
          onFinish={onFinish}
          layout="vertical"
          style={{ width: '100%' }}
        >
          {error && (
            <Alert
              message="Sign In Failed"
              description={error}
              type="error"
              showIcon
              closable
              onClose={() => setError('')}
              style={{
                marginBottom: '16px',
                borderRadius: '8px',
                fontSize: '14px'
              }}
            />
          )}
          <Form.Item
            label={
              <span style={{ 
                color: '#062824', 
                fontWeight: 500, 
                fontSize: '14px',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}>
                Username
              </span>
            }
            name="username"
            rules={[
              {
                required: true,
                message: 'Please enter your username',
              },
            ]}
            style={{ marginBottom: '16px' }}
          >
            <Input
              style={{
                padding: '12px 16px',
                fontSize: '14px',
                color: '#062824',
                backgroundColor: 'rgba(247,252,255,0.9)',
                border: '1px solid #c7e0e7',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                transition: 'all 0.3s ease',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                height: '44px'
              }}
              placeholder="Enter your username"
              prefix={<UserOutlined style={{ color: '#5a7a8a', fontSize: '16px' }} />}
              onFocus={(e) => {
                e.target.style.borderColor = '#061a31'
                e.target.style.boxShadow = '0 0 0 3px rgba(6,26,49,0.1)'
                e.target.style.backgroundColor = '#fff'
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#c7e0e7'
                e.target.style.boxShadow = '0 2px 4px rgba(6,40,36,0.04)'
                e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
              }}
            />
          </Form.Item>

          <Form.Item
            label={
              <span style={{ 
                color: '#062824', 
                fontWeight: 500, 
                fontSize: '14px',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}>
                Password
              </span>
            }
            name="password"
            rules={[
              {
                required: true,
                message: 'Please enter your password',
              },
            ]}
            style={{ marginBottom: '24px' }}
          >
            <Input.Password
              style={{
                padding: '12px 16px',
                fontSize: '14px',
                color: '#062824',
                backgroundColor: 'rgba(247,252,255,0.9)',
                border: '1px solid #c7e0e7',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                transition: 'all 0.3s ease',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                height: '44px'
              }}
              placeholder="Enter your password"
              prefix={<LockOutlined style={{ color: '#5a7a8a', fontSize: '16px' }} />}
              iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
              onFocus={(e) => {
                e.target.style.borderColor = '#061a31'
                e.target.style.boxShadow = '0 0 0 3px rgba(6,26,49,0.1)'
                e.target.style.backgroundColor = '#fff'
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#c7e0e7'
                e.target.style.boxShadow = '0 2px 4px rgba(6,40,36,0.04)'
                e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
              }}
            />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              icon={!loading && <LoginOutlined />}
              style={{
                width: '100%',
                padding: '12px 24px',
                fontSize: '16px',
                fontWeight: 600,
                color: '#fff',
                background: 'linear-gradient(135deg, #062824 0%, #061a31 100%)',
                border: 'none',
                borderRadius: '8px',
                boxShadow: '0 4px 8px rgba(6,40,36,0.2)',
                letterSpacing: '0.5px',
                height: '48px',
                transition: 'all 0.3s ease',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)'
                e.target.style.boxShadow = '0 6px 16px rgba(6,40,36,0.3)'
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)'
                e.target.style.boxShadow = '0 4px 8px rgba(6,40,36,0.2)'
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </Form.Item>
        </Form>

        {/* Divider */}
        <div style={{ 
          width: '100%', 
          height: '1px', 
          background: 'linear-gradient(90deg, transparent 0%, #c7e0e7 50%, transparent 100%)', 
          margin: '20px 0',
          position: 'relative'
        }}>
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: '#e3ebf2',
            padding: '0 12px',
            color: '#5a7a8a',
            fontSize: '12px',
            fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
          }}>
            
          </div>
        </div>

        {/* Register Link
        <div style={{ textAlign: 'center', width: '100%' }}>
          <Text style={{ 
            color: '#5a7a8a', 
            fontSize: '14px', 
            marginBottom: '12px', 
            display: 'block',
            fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
          }}>
            Don't have an account?
          </Text>
          <Link to="/register" style={{ textDecoration: 'none' }}>
            <Button
              type="default"
              icon={<UserAddOutlined />}
              style={{
                padding: '10px 20px',
                fontSize: '14px',
                fontWeight: 500,
                color: '#061a31',
                background: 'rgba(255,255,255,0.8)',
                border: '1px solid #c7e0e7',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                transition: 'all 0.3s ease',
                height: '40px',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}
              onMouseEnter={(e) => {
                e.target.style.borderColor = '#061a31'
                e.target.style.backgroundColor = '#fff'
                e.target.style.transform = 'translateY(-1px)'
                e.target.style.boxShadow = '0 4px 8px rgba(6,40,36,0.08)'
              }}
              onMouseLeave={(e) => {
                e.target.style.borderColor = '#c7e0e7'
                e.target.style.backgroundColor = 'rgba(255,255,255,0.8)'
                e.target.style.transform = 'translateY(0)'
                e.target.style.boxShadow = '0 2px 4px rgba(6,40,36,0.04)'
              }}
            >
              Create Account
            </Button>
          </Link>
        </div> */}

        {/* Footer */}
        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <Text style={{ 
            color: '#7a9aa8', 
            fontSize: '14px',
            fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
          }}>
            © 2025 CMTI
          </Text>
        </div>
      </Card>

      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }
      `}</style>
    </div>
  )
}

export default Login
