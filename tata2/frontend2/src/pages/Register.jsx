import React, { useState } from 'react'
import { Card, Form, Input, Button, Typography, message, Select, Row, Col } from 'antd'
import { 
  UserOutlined, 
  LockOutlined, 
  MailOutlined, 
  EyeInvisibleOutlined, 
  EyeTwoTone, 
  LeftOutlined,
  UserAddOutlined,
  PhoneOutlined,
  LoginOutlined
} from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import useAuthStore from '../stores/authStore'

const { Title, Text } = Typography
const { Option } = Select

const Register = () => {
  const [loading, setLoading] = useState(false)
  const { register } = useAuthStore()
  const navigate = useNavigate()

  const onFinish = async (values) => {
    setLoading(true)
    try {
      const result = await register(values)
      if (result.success) {
        message.success('🎉 Registration successful! Please login to continue.')
        navigate('/login')
      } else {
        message.error(result.error || 'Registration failed')
      }
    } catch (error) {
      message.error('An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div 
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '32px 16px',
        boxSizing: 'border-box',
        position: 'relative',
        zIndex: 1,
        backgroundImage: "url('/logos/hero.png')",
        backgroundPosition: 'center center',
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#dbf1fc',
        filter: 'blur(0px) brightness(0.97)',
        overflowY: 'auto',
        fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
      }}
    >
      <Card
        style={{
          maxWidth: '520px',
          width: '100%',
          margin: '16px auto',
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
        {/* Header */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          width: '100%',
          marginBottom: '24px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div 
              style={{
                width: '40px',
                height: '40px',
                background: 'linear-gradient(135deg, #062824 0%, #061a31 100%)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 16px rgba(6,40,36,0.25)'
              }}
            >
              <UserAddOutlined style={{ fontSize: '18px', color: '#fff' }} />
            </div>
            <div>
              <Title 
                level={3}
                style={{ 
                  margin: 0,
                  color: '#062824',
                  fontSize: '20px',
                  fontWeight: 600,
                  letterSpacing: '-0.3px',
                  background: 'linear-gradient(135deg, #062824 0%, #061a31 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
                }}
              >
                Join Us
              </Title>
              <Text style={{ 
                color: '#5a7a8a', 
                fontSize: '14px',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}>
                Create your account
              </Text>
            </div>
          </div>
          
          <Link 
            to="/login"
            style={{ textDecoration: 'none' }}
          >
            <Button
              type="text"
              icon={<LeftOutlined />}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '4px', 
                color: '#061a31', 
                fontWeight: 500, 
                fontSize: '14px',
                padding: '8px 12px',
                borderRadius: '6px',
                transition: 'all 0.3s ease',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
              }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = 'rgba(6,26,49,0.1)'
                e.target.style.transform = 'translateX(-2px)'
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = 'transparent'
                e.target.style.transform = 'translateX(0)'
              }}
            >
              Back
            </Button>
          </Link>
        </div>
        
        <Form
          name="register"
          onFinish={onFinish}
          layout="vertical"
          style={{ width: '100%' }}
        >
          <Row gutter={16}>
            <Col span={24}>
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
                  {
                    min: 3,
                    message: 'Username must be at least 3 characters',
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
                  placeholder="Choose username"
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
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                label={
                  <span style={{ 
                    color: '#062824', 
                    fontWeight: 500, 
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
                  }}>
                    Email
                  </span>
                }
                name="email"
                rules={[
                  {
                    required: true,
                    message: 'Please enter your email',
                  },
                  {
                    type: 'email',
                    message: 'Please enter a valid email address',
                  },
                ]}
                style={{ marginBottom: '16px' }}
              >
                <Input
                  style={{
                    padding: '0.6rem 0.9rem',
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                    color: '#062824',
                    backgroundColor: 'rgba(247,252,255,0.9)',
                    border: '1px solid #c7e0e7',
                    borderRadius: '8px',
                    boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                    transition: 'all 0.3s ease'
                  }}
                  placeholder="your@email.com"
                  prefix={<MailOutlined style={{ color: '#5a7a8a', fontSize: '0.8rem' }} />}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#061a31'
                    e.target.style.boxShadow = '0 0 0 2px rgba(6,26,49,0.1)'
                    e.target.style.backgroundColor = '#fff'
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#c7e0e7'
                    e.target.style.boxShadow = '0 1px 3px rgba(6,40,36,0.04)'
                    e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
                  }}
                />
              </Form.Item>
            </Col>
            
            <Col xs={24} md={12}>
              <Form.Item
                label={
                  <span style={{ 
                    color: '#062824', 
                    fontWeight: 500, 
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
                  }}>
                    Phone
                  </span>
                }
                name="phone"
                style={{ marginBottom: '16px' }}
              >
                <Input
                  style={{
                    padding: '0.6rem 0.9rem',
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                    color: '#062824',
                    backgroundColor: 'rgba(247,252,255,0.9)',
                    border: '1px solid #c7e0e7',
                    borderRadius: '8px',
                    boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                    transition: 'all 0.3s ease'
                  }}
                  placeholder="Optional"
                  prefix={<PhoneOutlined style={{ color: '#5a7a8a', fontSize: '0.8rem' }} />}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#061a31'
                    e.target.style.boxShadow = '0 0 0 2px rgba(6,26,49,0.1)'
                    e.target.style.backgroundColor = '#fff'
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#c7e0e7'
                    e.target.style.boxShadow = '0 1px 3px rgba(6,40,36,0.04)'
                    e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
                  }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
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
                    message: 'Please create a password',
                  },
                  {
                    min: 6,
                    message: 'Password must be at least 6 characters',
                  },
                ]}
                style={{ marginBottom: '16px' }}
              >
                <Input.Password
                  style={{
                    padding: '0.6rem 0.9rem',
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                    color: '#062824',
                    backgroundColor: 'rgba(247,252,255,0.9)',
                    border: '1px solid #c7e0e7',
                    borderRadius: '8px',
                    boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                    transition: 'all 0.3s ease'
                  }}
                  placeholder="Create password"
                  prefix={<LockOutlined style={{ color: '#5a7a8a', fontSize: '0.8rem' }} />}
                  iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#061a31'
                    e.target.style.boxShadow = '0 0 0 2px rgba(6,26,49,0.1)'
                    e.target.style.backgroundColor = '#fff'
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#c7e0e7'
                    e.target.style.boxShadow = '0 1px 3px rgba(6,40,36,0.04)'
                    e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
                  }}
                />
              </Form.Item>
            </Col>
            
            <Col xs={24} md={12}>
              <Form.Item
                label={
                  <span style={{ 
                    color: '#062824', 
                    fontWeight: 500, 
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
                  }}>
                    Confirm Password
                  </span>
                }
                name="confirmPassword"
                dependencies={['password']}
                rules={[
                  {
                    required: true,
                    message: 'Please confirm your password',
                  },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve()
                      }
                      return Promise.reject(new Error('Passwords do not match'))
                    },
                  }),
                ]}
                style={{ marginBottom: '20px' }}
              >
                <Input.Password
                  style={{
                    padding: '0.6rem 0.9rem',
                    fontSize: '14px',
                    fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                    color: '#062824',
                    backgroundColor: 'rgba(247,252,255,0.9)',
                    border: '1px solid #c7e0e7',
                    borderRadius: '8px',
                    boxShadow: '0 2px 4px rgba(6,40,36,0.04)',
                    transition: 'all 0.3s ease'
                  }}
                  placeholder="Confirm password"
                  prefix={<LockOutlined style={{ color: '#5a7a8a', fontSize: '0.8rem' }} />}
                  iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#061a31'
                    e.target.style.boxShadow = '0 0 0 2px rgba(6,26,49,0.1)'
                    e.target.style.backgroundColor = '#fff'
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#c7e0e7'
                    e.target.style.boxShadow = '0 1px 3px rgba(6,40,36,0.04)'
                    e.target.style.backgroundColor = 'rgba(247,252,255,0.9)'
                  }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              icon={!loading && <UserAddOutlined />}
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
              {loading ? 'Creating Account...' : 'Create Account'}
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
            or
          </div>
        </div>

        {/* Login Link */}
        <div style={{ textAlign: 'center', width: '100%' }}>
          <Text style={{ 
            color: '#5a7a8a', 
            fontSize: '14px', 
            marginBottom: '12px', 
            display: 'block',
            fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
          }}>
            Already have an account?
          </Text>
          <Link to="/login" style={{ textDecoration: 'none' }}>
            <Button
              type="default"
              icon={<LoginOutlined />}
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
              Sign In Instead
            </Button>
          </Link>
        </div>

        {/* Footer */}
        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <Text style={{ 
            color: '#7a9aa8', 
            fontSize: '12px',
            fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
          }}>
            By creating an account, you agree to our Terms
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

export default Register
