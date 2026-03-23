import React, { useState, useEffect } from 'react'
import { Layout, Menu, Button } from 'antd'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  DashboardOutlined,
  UserOutlined,
  SettingOutlined,
  MonitorOutlined,
  FileSearchOutlined,
  DatabaseOutlined,
  BarChartOutlined,
  CloudServerOutlined,
  ToolOutlined,
  SearchOutlined,
  DownloadOutlined,
  FileTextOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined
} from '@ant-design/icons'
import useAuthStore from '../stores/authStore'

const { Sider } = Layout

const Sidebar = ({ expanded, setExpanded }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuthStore()

  // Check for admin role (superadmin or systemadmin)
  const isAdmin = user?.role === 'superadmin' || user?.role === 'systemadmin'

  // If no valid role, show nothing (like original)
  if (!user?.role) return null

  const menuItems = isAdmin ? [
    {
      key: '/admin-dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard'
    },
    {
      key: '/user-management',
      icon: <UserOutlined />,
      label: 'User Management'
    },
    {
      key: '/file-machine-configure',
      icon: <SettingOutlined />,
      label: 'File Machine Configure'
    },
    {
      key: '/machine-status',
      icon: <MonitorOutlined />,
      label: 'Machine Status'
    },
    {
      key: '/search-files',
      icon: <SearchOutlined />,
      label: 'Search Files'
    },
    {
      key: '/mbd-data-management',
      icon: <DatabaseOutlined />,
      label: 'MDB Data Management'
    },
    {
      key: '/reports-admin',
      icon: <BarChartOutlined />,
      label: 'Reports'
    },
    {
      key: '/storage-monitor',
      icon: <CloudServerOutlined />,
      label: 'Storage Monitor'
    }
  ] : [
    {
      key: '/user-dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard'
    },
    {
      key: '/search-files',
      icon: <SearchOutlined />,
      label: 'Search Files'
    },
    {
      key: '/mdb-data-download',
      icon: <DownloadOutlined />,
      label: 'MDB Data Download'
    },
    {
      key: '/user-reports',
      icon: <FileTextOutlined />,
      label: 'User Reports'
    }
  ]

  const handleMenuClick = ({ key }) => {
    navigate(key)
  }

  const getSelectedKeys = () => {
    return [location.pathname]
  }

  const getOpenKeys = () => {
    // No dropdown menus anymore, return empty array
    return []
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: '80px',
        left: 0,
        width: expanded ? '240px' : '60px',
        background: '#f8f5ec',
        color: '#061a31',
        boxShadow: '2px 0 12px rgba(0, 0, 0, 0.08)',
        zIndex: 99,
        display: 'flex',
        height: 'calc(100vh - 80px)',
        flexDirection: 'column',
        alignItems: expanded ? 'flex-start' : 'center',
        fontFamily: "'Source Code Pro', 'Consolas', 'Monaco', 'Courier New', monospace",
        transition: 'all 0.2s cubic-bezier(0.4,0,0.2,1)',
        overflowY: 'auto',
        overflowX: 'hidden',
        paddingTop: 0
      }}
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          alignItems: expanded ? 'flex-start' : 'center',
          padding: '16px 8px',
          flex: 1,
          overflowY: 'auto'
        }}
      >
        <Menu
          mode="inline"
          selectedKeys={getSelectedKeys()}
          defaultOpenKeys={getOpenKeys()}
          items={menuItems}
          onClick={handleMenuClick}
          style={{
            border: 'none',
            background: 'transparent',
            width: '100%',
            fontSize: '0.83rem',
            fontWeight: 500
          }}
          theme="light"
          inlineCollapsed={!expanded}
        />
      </div>
      
      <Button
        type="text"
        icon={<MenuFoldOutlined style={{ color: '#061a31' }} />}
        onClick={() => setExpanded(prev => !prev)}
        style={{
          background: 'none',
          border: 'none',
          outline: 'none',
          cursor: 'pointer',
          margin: '12px 0 24px 12px',
          padding: '4px',
          alignSelf: expanded ? 'flex-start' : 'center'
        }}
        aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
      />
    </div>
  )
}

export default Sidebar
