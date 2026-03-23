import React from 'react'
import { Layout, Avatar, Button, Typography, message, Badge, List, Modal, Pagination, Switch, Space, Popconfirm } from 'antd'
import { 
  UserOutlined, 
  LogoutOutlined, 
  SettingOutlined,
  BellOutlined,
  CloseCircleOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  CheckCircleOutlined,
  DeleteOutlined
} from '@ant-design/icons'
import useAuthStore from '../stores/authStore'
import useNotificationStore from '../stores/notificationStore'

const { Header: AntHeader } = Layout
const { Text, Title } = Typography

const Header = ({ collapsed, onToggle }) => {
  const { user, logout } = useAuthStore()
  const { 
    notifications, 
    fetchNotifications,
    markNotificationAsRead, 
    markAllNotificationsAsRead, 
    clearNotifications,
    getUnreadCount,
    deleteNotification,
    deleteAllNotifications
  } = useNotificationStore()
  
  const unreadNotifications = getUnreadCount()
  const [notificationModalVisible, setNotificationModalVisible] = React.useState(false)
  const [notificationModalMaximized, setNotificationModalMaximized] = React.useState(false)
  const [notificationPage, setNotificationPage] = React.useState(1)
  const [showAllNotifications, setShowAllNotifications] = React.useState(false)
  const pageSize = 10
  
  // Fetch notifications on mount and when user changes (only for superadmin)
  React.useEffect(() => {
    if (user && user.role === 'superadmin') {
      console.log('Fetching notifications for superadmin user:', user.username)
      // Fetch immediately
      fetchNotifications()
      // Set up polling every 30 seconds
      const interval = setInterval(() => {
        fetchNotifications()
      }, 30000)
      return () => clearInterval(interval)
    } else {
      console.log('User is not superadmin, skipping notifications:', user?.role)
      // Clear notifications if user is not superadmin
      clearNotifications()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, user?.username]) // Only depend on role and username
  
  // Fetch notifications when modal opens or showAll changes
  React.useEffect(() => {
    if (notificationModalVisible && user && user.role === 'superadmin') {
      console.log('📬 Modal opened, fetching notifications (force)...', { showAllNotifications })
      // Force fetch when modal opens (bypass throttling)
      fetchNotifications(true, showAllNotifications)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notificationModalVisible, user?.role, showAllNotifications])

  const handleLogout = () => {
    logout()
    message.success('Logged out successfully')
  }

  const handleNotificationBellClick = () => {
    console.log('🔔 Notification bell clicked, opening modal and fetching notifications...')
    setNotificationModalVisible(true)
    // Force fetch when modal opens (bypass throttling)
    fetchNotifications(true, showAllNotifications)
  }
  
  const handleShowAllToggle = (checked) => {
    setShowAllNotifications(checked)
    setNotificationPage(1) // Reset to first page
    // Fetch with new filter
    fetchNotifications(true, checked)
  }
  
  const handleDeleteNotification = async (notificationId) => {
    try {
      await deleteNotification(notificationId)
      message.success('Notification deleted successfully')
      // Refresh notifications after delete
      fetchNotifications(true, showAllNotifications)
    } catch (error) {
      message.error('Failed to delete notification')
      console.error('Delete error:', error)
    }
  }
  
  const handleDeleteAllNotifications = async () => {
    try {
      const result = await deleteAllNotifications()
      message.success(`Successfully deleted ${result?.deleted_count || notifications.length} notification(s)`)
      // Refresh notifications after delete
      fetchNotifications(true, showAllNotifications)
    } catch (error) {
      message.error('Failed to delete all notifications')
      console.error('Delete all error:', error)
    }
  }

  const handleCloseNotificationModal = () => {
    setNotificationModalVisible(false)
    setNotificationModalMaximized(false)
    setNotificationPage(1) // Reset to first page when closing
  }

  const handleToggleMaximize = () => {
    setNotificationModalMaximized(!notificationModalMaximized)
  }

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
      onClick: () => {
        message.info('Profile page coming soon')
      }
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Settings',
      onClick: () => {
        message.info('Settings page coming soon')
      }
    },
    {
      type: 'divider'
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
      onClick: handleLogout
    }
  ]

  return (
    <AntHeader 
      style={{
        background: '#007FC5',
        color: '#fff',
        padding: '0 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
        position: 'fixed',
        top: 0,
        width: '100%',
        zIndex: 100,
        height: '80px',
        boxSizing: 'border-box',
        fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace"
      }}
    >
      {/* Left Side - Logo */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center',
        minWidth: 0,
        flex: '0 0 auto',
        overflow: 'hidden',
        maxHeight: '80px'
      }}>
        <div style={{ 
          display: 'flex', 
          alignItems: 'center',
          gap: '20px',
          pointerEvents: 'none'
        }}>
          <img 
            src="/logos/logo4.png" 
            alt="TATA" 
            style={{ 
              height: '50px',
              width: 'auto',
              objectFit: 'contain',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
              pointerEvents: 'none'
            }}
            onError={(e) => {
              e.target.style.display = 'none'
            }}
          />
          <img 
            src="/logos/logo3.png" 
            alt="TATA POWER" 
            style={{ 
              height: '45px',
              width: 'auto',
              objectFit: 'contain',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
              pointerEvents: 'none'
            }}
            onError={(e) => {
              e.target.style.display = 'none'
            }}
          />
        </div>
      </div>

      {/* Right Side - User Info */}
      {user && (
        <div 
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'rgba(255,255,255,0.25)',
            padding: '12px 24px',
            borderRadius: '40px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
            height: '12px',
            flex: '0 1 auto',
            maxWidth: 'calc(100vw - 400px)',
            border: '1px solid rgba(255,255,255,0.3)'
          }}
        >
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '16px',
            minWidth: 0,
            flex: 1
          }}>
            {/* User Text */}
            <Text 
              style={{ 
                fontSize: '16px', 
                fontWeight: 500, 
                color: '#fff',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
                flex: '1 1 auto',
                textShadow: '0 1px 2px rgba(0,0,0,0.2)'
              }}
            >
              <span style={{ opacity: 0.9 }}>Welcome,</span>{' '}
              <strong style={{ color: '#fff' }}>{user?.username}</strong>{' '}
              <span style={{ 
                opacity: 0.8,
                fontSize: '14px',
                background: 'rgba(255,255,255,0.15)',
                padding: '4px 12px',
                borderRadius: '20px',
                marginLeft: '12px',
                fontWeight: 600
              }}>
                {(user?.role === 'superadmin' || user?.role === 'systemadmin') ? 'Admin' : 'User'}
              </span>
            </Text>

            {/* Notification Bell - Only for superadmin */}
            {user?.role === 'superadmin' && (
              <>
                <Button
                  type="text"
                  onClick={handleNotificationBellClick}
                  style={{
                    color: '#fff',
                    border: 'none',
                    background: 'transparent',
                    padding: '8px',
                    height: '40px',
                    width: '40px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    transition: 'all 0.3s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = 'rgba(255,255,255,0.1)'
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'transparent'
                  }}
                >
                  <Badge 
                    count={unreadNotifications} 
                    size="small"
                    overflowCount={99}
                    style={{ 
                      backgroundColor: '#ff4d4f',
                      boxShadow: '0 0 0 1px #fff'
                    }}
                  >
                    <BellOutlined style={{ 
                      fontSize: '18px',
                      color: unreadNotifications > 0 ? '#ff4d4f' : '#fff'
                    }} />
                  </Badge>
                </Button>
                
                {/* Notification Modal */}
                <Modal
                  title={
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      width: '100%',
                      paddingRight: '24px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <BellOutlined style={{ fontSize: '18px' }} />
                        <span>Notifications</span>
                        {unreadNotifications > 0 && (
                          <Badge 
                            count={unreadNotifications} 
                            style={{ 
                              backgroundColor: '#ff4d4f',
                              marginLeft: '8px'
                            }}
                          />
                        )}
                      </div>
                      <Space size="small">
                        {notifications.length > 0 && (
                          <Popconfirm
                            title="Delete all notifications"
                            description={`Are you sure you want to delete all ${notifications.length} notification(s)? This action cannot be undone.`}
                            onConfirm={handleDeleteAllNotifications}
                            okText="Yes, Delete All"
                            cancelText="Cancel"
                            okButtonProps={{ danger: true }}
                          >
                            <Button 
                              type="default"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              style={{ 
                                fontSize: '12px',
                                height: '28px',
                                padding: '0 12px'
                              }}
                            >
                              Delete All
                            </Button>
                          </Popconfirm>
                        )}
                        {unreadNotifications > 0 && (
                          <Button 
                            type="default" 
                            size="small"
                            onClick={markAllNotificationsAsRead}
                            style={{ 
                              fontSize: '12px',
                              height: '28px',
                              padding: '0 12px'
                            }}
                          >
                            Mark all read
                          </Button>
                        )}
                        <Button
                          type="default"
                          size="small"
                          icon={notificationModalMaximized ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                          onClick={handleToggleMaximize}
                          style={{ 
                            fontSize: '12px',
                            height: '28px',
                            padding: '0 12px'
                          }}
                        >
                          {notificationModalMaximized ? 'Minimize' : 'Maximize'}
                        </Button>
                        <Button
                          type="default"
                          danger
                          size="small"
                          icon={<CloseCircleOutlined />}
                          onClick={handleCloseNotificationModal}
                          style={{ 
                            fontSize: '12px',
                            height: '28px',
                            padding: '0 12px'
                          }}
                        >
                          Close
                        </Button>
                      </Space>
                    </div>
                  }
                  open={notificationModalVisible}
                  onCancel={handleCloseNotificationModal}
                  closable={false}
                  footer={null}
                  width={notificationModalMaximized ? '90vw' : 600}
                  style={{ top: notificationModalMaximized ? 20 : 100 }}
                  styles={{ 
                    body: { 
                      maxHeight: notificationModalMaximized ? 'calc(90vh - 200px)' : '500px',
                      overflowY: 'auto',
                      padding: '16px'
                    }
                  }}
                  destroyOnClose={false}
                >
                  {/* Filter Toggle */}
                  <div style={{ 
                    marginBottom: '16px', 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: '1px solid #f0f0f0'
                  }}>
                    <Space>
                      <span style={{ fontSize: '14px', fontWeight: 500 }}>Show all notifications</span>
                      <Switch 
                        checked={showAllNotifications}
                        onChange={handleShowAllToggle}
                        checkedChildren="All"
                        unCheckedChildren="Unread"
                      />
                    </Space>
                    <span style={{ fontSize: '12px', color: '#999' }}>
                      {notifications.length} {showAllNotifications ? 'total' : 'unread'} notification{notifications.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  
                  {notifications.length === 0 ? (
                    <div style={{ 
                      textAlign: 'center', 
                      padding: '40px 20px',
                      color: '#999'
                    }}>
                      <BellOutlined style={{ fontSize: '48px', marginBottom: '16px', opacity: 0.3 }} />
                      <div style={{ fontSize: '16px' }}>No notifications</div>
                      <div style={{ fontSize: '12px', marginTop: '8px' }}>You're all caught up!</div>
                    </div>
                  ) : (
                    <>
                      <List
                        dataSource={notifications.slice((notificationPage - 1) * pageSize, notificationPage * pageSize)}
                        renderItem={(notification) => (
                          <List.Item
                            style={{
                              backgroundColor: notification.read ? '#f6ffed' : '#fff2f0',
                              borderRadius: '8px',
                              marginBottom: '8px',
                              padding: '12px',
                              border: notification.read ? '1px solid #b7eb8f' : '1px solid #ffccc7',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                              if (!notification.read) {
                                e.currentTarget.style.backgroundColor = '#ffe7e6'
                              } else {
                                e.currentTarget.style.backgroundColor = '#f0f9e8'
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!notification.read) {
                                e.currentTarget.style.backgroundColor = '#fff2f0'
                              } else {
                                e.currentTarget.style.backgroundColor = '#f6ffed'
                              }
                            }}
                          >
                            <List.Item.Meta
                              avatar={
                                notification.read ? (
                                  <CheckCircleOutlined style={{ 
                                    color: '#52c41a', 
                                    fontSize: '20px',
                                    marginTop: '4px'
                                  }} />
                                ) : (
                                  <CloseCircleOutlined style={{ 
                                    color: '#ff4d4f', 
                                    fontSize: '20px',
                                    marginTop: '4px'
                                  }} />
                                )
                              }
                              title={
                                <div style={{ 
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center'
                                }}>
                                  <div style={{ 
                                    fontWeight: notification.read ? 'normal' : 'bold',
                                    fontSize: '14px',
                                    marginBottom: '4px',
                                    color: notification.read ? '#52c41a' : '#ff4d4f'
                                  }}>
                                    {notification.title}
                                  </div>
                                  <Space>
                                    {!notification.read && (
                                      <Button
                                        type="text"
                                        size="small"
                                        icon={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          markNotificationAsRead(notification.id)
                                        }}
                                        style={{ 
                                          padding: '4px 8px',
                                          height: 'auto',
                                          fontSize: '12px'
                                        }}
                                      >
                                        Mark as read
                                      </Button>
                                    )}
                                    <Popconfirm
                                      title="Delete notification"
                                      description="Are you sure you want to delete this notification?"
                                      onConfirm={(e) => {
                                        e?.stopPropagation()
                                        handleDeleteNotification(notification.id)
                                      }}
                                      onCancel={(e) => e?.stopPropagation()}
                                      okText="Yes"
                                      cancelText="No"
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        danger
                                        icon={<DeleteOutlined />}
                                        onClick={(e) => e.stopPropagation()}
                                        style={{ 
                                          padding: '4px 8px',
                                          height: 'auto',
                                          fontSize: '12px'
                                        }}
                                      >
                                        Delete
                                      </Button>
                                    </Popconfirm>
                                  </Space>
                                </div>
                              }
                              description={
                                <div>
                                  <div style={{ 
                                    fontSize: '13px', 
                                    color: notification.read ? '#595959' : '#666',
                                    marginBottom: '4px',
                                    lineHeight: '1.5'
                                  }}>
                                    {notification.message}
                                  </div>
                                  <div style={{ 
                                    fontSize: '11px', 
                                    color: '#999'
                                  }}>
                                    {notification.timestamp ? notification.timestamp.toLocaleString() : 'Just now'}
                                  </div>
                                </div>
                              }
                            />
                          </List.Item>
                        )}
                      />
                      {notifications.length > pageSize && (
                        <div style={{ 
                          marginTop: '16px',
                          display: 'flex',
                          justifyContent: 'center'
                        }}>
                          <Pagination
                            current={notificationPage}
                            total={notifications.length}
                            pageSize={pageSize}
                            onChange={(page) => setNotificationPage(page)}
                            showSizeChanger={false}
                            showQuickJumper
                            showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} notifications`}
                          />
                        </div>
                      )}
                    </>
                  )}
                </Modal>
              </>
            )}
            
            {/* Avatar */}
            <Avatar 
              className="user-avatar"
              style={{
                background: 'linear-gradient(135deg, #fff 0%, #f8f9fa 100%)',
                color: '#061a31',
                fontWeight: 700,
                width: '44px',
                height: '44px',
                fontSize: '18px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                flex: '0 0 auto',
                border: '2px solid rgba(255,255,255,0.2)',
                cursor: 'pointer',
                transition: 'all 0.3s ease'
              }}
            >
              {user?.username ? user.username[0].toUpperCase() : '?'}
            </Avatar>
            
            {/* Logout Button */}
            <Button
              onClick={handleLogout}
              style={{
                background: 'linear-gradient(135deg, #fff 0%, #f8f9fa 100%)',
                color: '#061a31',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '10px',
                padding: '8px 20px',
                fontSize: '14px',
                fontWeight: 600,
                boxShadow: '0 3px 10px rgba(0,0,0,0.15)',
                height: '40px',
                fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
                flex: '0 0 auto',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)'
                e.target.style.transform = 'translateY(-2px)'
                e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.2)'
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'linear-gradient(135deg, #fff 0%, #f8f9fa 100%)'
                e.target.style.transform = 'translateY(0)'
                e.target.style.boxShadow = '0 3px 10px rgba(0,0,0,0.15)'
              }}
            >
              Logout
            </Button>
          </div>
        </div>
      )}
      
      {/* Responsive styles */}
      <style jsx>{`
        .user-avatar:hover {
          transform: scale(1.1);
          box-shadow: 0 6px 20px rgba(0,0,0,0.3) !important;
          border-color: rgba(255,255,255,0.5) !important;
        }
        @media (max-width: 1200px) {
          .user-info {
            max-width: calc(100vw - 350px) !important;
          }
        }
        @media (max-width: 768px) {
          .user-text {
            font-size: 14px !important;
          }
          .header-title {
            font-size: 20px !important;
          }
          .logo-main {
            height: 50px !important;
          }
        }
        @media (max-width: 480px) {
          .header-title {
            font-size: 16px !important;
          }
          .user-info {
            padding: 8px 16px !important;
            max-width: calc(100vw - 200px) !important;
          }
          .logo-main {
            height: 40px !important;
          }
          .logo-secondary {
            height: 28px !important;
          }
        }
      `}</style>
    </AntHeader>
  )
}

export default Header
