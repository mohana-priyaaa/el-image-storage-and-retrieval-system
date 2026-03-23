import React, { useState, useEffect } from 'react'
import { Layout, Card, Button, Row, Col, Statistic, Tabs, Space, Spin, Empty, Badge, Tag, Typography, Divider, Modal, Table, Drawer, Input, Form, Tooltip, Collapse, Progress, Switch, notification, DatePicker, Alert } from 'antd'
import dayjs from 'dayjs'
import { 
  ReloadOutlined, 
  CheckCircleOutlined, 
  ExclamationCircleOutlined, 
  CloseCircleOutlined, 
  DesktopOutlined, 
  ToolOutlined, 
  PlayCircleOutlined, 
  PauseCircleOutlined, 
  FileTextOutlined, 
  ClockCircleOutlined,
  DeleteOutlined,
  HistoryOutlined,
  TableOutlined,
  AppstoreOutlined,
  InfoCircleOutlined,
  ThunderboltOutlined,
  DatabaseOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined
} from '@ant-design/icons'
import useMachineStatusStore from '../stores/machinstatusstore'

const { Title, Text } = Typography

const MachineStatus = () => {
  const [viewMode, setViewMode] = useState('cards') // 'cards' or 'table'
  const [groupedMachines, setGroupedMachines] = useState({})
  const [pageSize, setPageSize] = useState(10)
  const [historyPageSize, setHistoryPageSize] = useState(15)
  const [deleteLogsForm] = Form.useForm()
  
  
  const {
    activeTab, machines, summary, loading, refreshing, copyAllState, 
    setActiveTab, 
    fetchAllData, forceRefresh, toggleCopyAll, triggerMachineCopy, 
    getConnectionStatus, getCopyStatus, initialize, cleanup, MACHINE_TYPES,
    logsOpen, logs, logsLoading, logsSearchQuery, logsDateFilter, logsMaximized, openLogsPanel, closeLogsPanel, setLogsSearchQuery, setLogsDateFilter, setLogsMaximized,
    historyModalOpen, historyLogs, historyLoading, historyMachine, historyDateFilter, historyMaximized, openHistoryModal, closeHistoryModal, setHistoryDateFilter, setHistoryMaximized,
    getLatestLogsPerMachine, 
    deleteModalOpen, deleteError, deleting,
    openDeleteModal, closeDeleteModal, confirmDeleteLogs,
    refreshSchedulerStatus,
    copyResultDialogOpen, copyResult, openCopyResultDialog, closeCopyResultDialog, copyLoading,
    requestNotificationPermission, checkForCopyFailures
  } = useMachineStatusStore()

  useEffect(() => {
    initialize()
    
    // Request notification permission on component mount
    requestNotificationPermission()
    
    // Cleanup on unmount
    return () => {
      cleanup()
    }
  }, [])

  // Group machines by IP address
  useEffect(() => {
    const grouped = machines.reduce((acc, machine) => {
      const ip = machine.ip_address || 'Unknown'
      if (!acc[ip]) {
        acc[ip] = []
      }
      acc[ip].push(machine)
      return acc
    }, {})
    setGroupedMachines(grouped)
  }, [machines])

  // Handle tab changes - ensure copy state persists
  useEffect(() => {
    // When tab changes, the setActiveTab function in the store will handle fetching
    // No need to call fetchAllData here as it's already handled in the store
    if (activeTab) {
      // The store's setActiveTab already handles this
      console.log('Tab changed to:', activeTab)
    }
  }, [activeTab])

  // Periodic refresh for scheduler status updates
  useEffect(() => {
    if (!copyAllState.is_active) return

    const interval = setInterval(async () => {
      // Refresh scheduler status every 30 seconds to get real-time updates
      const { copyAllState: currentState } = useMachineStatusStore.getState()
      if (currentState.last_triggered) {
        const previousLastTriggered = currentState.last_triggered
        await refreshSchedulerStatus()
        
        // Check if a new copy operation just completed
        const { copyAllState: newState } = useMachineStatusStore.getState()
        if (newState.last_triggered && previousLastTriggered && 
            new Date(newState.last_triggered) > new Date(previousLastTriggered)) {
          // Check for failures instead of showing success notification
          await checkForCopyFailures(activeTab)
        }
      }
    }, 60000) // Check every 60 seconds (since copy happens every hour)

    return () => clearInterval(interval)
  }, [copyAllState.is_active, copyAllState.last_triggered, refreshSchedulerStatus, activeTab])

  // Calculate copy progress
  const getCopyProgress = (machine) => {
    const copyStatus = getCopyStatus(machine.id)
    if (copyStatus.status === 'copying') {
      // Simulate progress - in real app, this would come from the API
      return Math.floor(Math.random() * 100)
    }
    return copyStatus.status === 'copied' ? 100 : 0
  }

  // Helper function to format last copy time
  const formatLastCopyTime = (machine) => {
    const copyStatus = getCopyStatus(machine.id)
    if (!copyStatus.cycle_end_time) {
      return 'Never'
    }
    
    const lastCopyTime = new Date(copyStatus.cycle_end_time)
    
    // Format date
    const dateStr = lastCopyTime.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
    
    // Format time
    const timeStr = lastCopyTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
    
    return {
      date: dateStr,
      time: timeStr,
      full: `${dateStr} ${timeStr}`
    }
  }

  // Enhanced Machine Card Component
  const MachineCard = ({ machine }) => {
    const connStatus = getConnectionStatus(machine.id)
    const copyStatus = getCopyStatus(machine.id)
    const isConnected = connStatus === 'connected' && machine.is_active !== false
    const isCopying = copyStatus.status === 'copying'
    const isInactive = machine.is_active === false
    const isFailed = ['connection_failed', 'copy_failed', 'error'].includes(copyStatus.status)
    const [isHovered, setIsHovered] = useState(false)
    const progress = getCopyProgress(machine)

    const getStatusIcon = () => {
      if (isFailed) {
        return <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: '12px' }} />
      }
      if (isInactive) {
        return <ExclamationCircleOutlined style={{ color: '#faad14', fontSize: '12px' }} />
      }
      if (isConnected) {
        return <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '12px' }} />
      }
      return <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: '12px' }} />
    }

    const getStatusLabel = () => {
      if (isFailed) return 'FAILED'
      if (isInactive) return 'INACTIVE'
      if (isConnected) return 'ONLINE'
      return 'OFFLINE'
    }

    const getStatusColor = () => {
      if (isFailed) return 'error'
      if (isInactive) return 'warning'
      if (isConnected) return 'success'
      return 'error'
    }


    return (
      <Card
        size="small"
        className="machine-card"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          minHeight: '100px',
          height: 'auto',
          backgroundColor: isFailed ? '#FFE6E6' : isInactive ? '#FFF7E6' : isConnected ? '#DDF6D2' : '#F8C4B4',
          border: `2px solid ${isFailed ? '#FFE6E6' : isInactive ? '#FFF7E6' : isConnected ? '#DDF6D2' : '#F8C4B4'}`,
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
          transition: 'all 0.3s ease',
          overflow: 'hidden',
          wordWrap: 'break-word',
          overflowWrap: 'break-word'
        }}
        bodyStyle={{ 
          padding: '12px',
          overflow: 'hidden',
          wordWrap: 'break-word',
          overflowWrap: 'break-word'
        }}
      >
        <Space direction="vertical" size="small" style={{ width: '100%', minWidth: 0 }}>
          {/* Header with device name and status */}
          <div style={{ 
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: '8px',
            gap: '8px',
            minWidth: 0,
            width: '100%'
          }}>
            <Text 
              strong 
              ellipsis={{ tooltip: machine.machine_name }}
              style={{ 
                fontSize: 'clamp(12px, 1.5vw, 16px)',
                fontWeight: isFailed ? '900' : '700',
                color: isFailed ? '#d32f2f' : '#262626',
                lineHeight: '1.3',
                flex: '1 1 auto',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'block'
              }}
            >
              {machine.machine_name}
            </Text>
            <Tag 
              color={getStatusColor()}
              icon={getStatusIcon()}
              style={{ 
                fontSize: 'clamp(8px, 1vw, 10px)', 
                padding: '2px 6px', 
                margin: 0,
                marginLeft: '8px',
                fontWeight: '600',
                borderRadius: '12px',
                flexShrink: 0,
                whiteSpace: 'nowrap'
              }}
            >
              {getStatusLabel()}
            </Tag>
          </div>
          
          {/* IP Address and Last Copied on same line */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
            gap: '8px',
            minWidth: 0,
            width: '100%'
          }}>
            <div style={{ 
              color: '#000000', 
              fontWeight: '400',
              display: 'flex',
              alignItems: 'center',
              minWidth: 0,
              flex: '1 1 auto',
              overflow: 'hidden'
            }}>
              <DesktopOutlined style={{ marginRight: '4px', color: '#000000', fontSize: 'clamp(8px, 1vw, 10px)', flexShrink: 0 }} />
              <Text 
                ellipsis={{ tooltip: machine.ip_address }}
                style={{ 
                  fontSize: 'clamp(9px, 1.2vw, 11px)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  display: 'block',
                  minWidth: 0
                }}
              >
                {machine.ip_address}
              </Text>
            </div>
            <div style={{ 
              color: '#000000', 
              fontWeight: '500',
              textAlign: 'right',
              fontSize: 'clamp(8px, 1vw, 10px)',
              flexShrink: 0,
              whiteSpace: 'nowrap'
            }}>
              {(() => {
                const lastCopyInfo = formatLastCopyTime(machine)
                if (lastCopyInfo === 'Never') {
                  return 'Never'
                }
                return (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 'clamp(8px, 1vw, 10px)', fontWeight: '600' }}>
                      {lastCopyInfo.date}
                    </div>
                    <div style={{ fontSize: 'clamp(7px, 0.9vw, 9px)', color: '#666' }}>
                      {lastCopyInfo.time}
                    </div>
                  </div>
                )
              })()}
            </div>
          </div>
          
          {/* Copy Progress */}
          {isCopying && (
            <div style={{ marginBottom: '8px', width: '100%', minWidth: 0 }}>
              <Progress 
                percent={progress} 
                size="small" 
                strokeColor="#52c41a"
                showInfo={false}
                style={{ marginBottom: '4px', width: '100%' }}
              />
            </div>
          )}
          
        </Space>
      </Card>
    )
  }

  // Table View Component
  const MachineTableView = ({ machines }) => {
    const columns = [
      {
        title: 'Device Name',
        dataIndex: 'machine_name',
        key: 'machine_name',
        width: 300,
        fixed: 'left',
        ellipsis: false,
        render: (text, record) => {
          const connStatus = getConnectionStatus(record.id)
          const isConnected = connStatus === 'connected' && record.is_active !== false
          const isInactive = record.is_active === false
          const copyStatus = getCopyStatus(record.id)
          const isFailed = ['connection_failed', 'copy_failed', 'error'].includes(copyStatus.status)
          return (
            <Space>
              <div 
                className={`status-indicator ${isInactive ? 'inactive' : !isConnected ? 'offline' : ''}`}
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: isFailed ? '#ff4d4f' : isInactive ? '#faad14' : isConnected ? '#52c41a' : '#ff4d4f',
                  flexShrink: 0
                }} 
              />
              <Text 
                strong 
                style={{ 
                  fontSize: '14px', 
                  whiteSpace: 'nowrap',
                  fontWeight: isFailed ? '900' : '600',
                  color: isFailed ? '#d32f2f' : '#262626'
                }}
              >
                {text}
              </Text>
            </Space>
          )
        }
      },
      {
        title: 'IP Address',
        dataIndex: 'ip_address',
        key: 'ip_address',
        width: 150,
        render: (text) => (
          <Text style={{ color: '#8c8c8c', fontFamily: 'monospace' }}>{text}</Text>
        )
      },
      {
        title: 'Status',
        key: 'status',
        width: 120,
        render: (_, record) => {
          const connStatus = getConnectionStatus(record.id)
          const isConnected = connStatus === 'connected' && record.is_active !== false
          const isInactive = record.is_active === false
          const copyStatus = getCopyStatus(record.id)
          const isFailed = ['connection_failed', 'copy_failed', 'error'].includes(copyStatus.status)
          return (
            <Space direction="vertical" size="small">
              <Tag 
                color={isFailed ? 'error' : isInactive ? 'warning' : isConnected ? 'success' : 'error'}
                icon={isFailed ? <CloseCircleOutlined /> : isInactive ? <ExclamationCircleOutlined /> : isConnected ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
                style={{ fontSize: '11px', margin: 0, fontWeight: isFailed ? 'bold' : 'normal' }}
              >
                {isFailed ? 'FAILED' : isInactive ? 'INACTIVE' : isConnected ? 'ONLINE' : 'OFFLINE'}
              </Tag>
              <Tag 
                color={isFailed ? 'error' : copyStatus.status === 'copied' ? 'success' : 'default'}
                style={{ fontSize: '10px', margin: 0, fontWeight: isFailed ? 'bold' : 'normal' }}
              >
                {isFailed ? 'FAILED' : copyStatus.status === 'copied' ? 'COPIED' : 'NOT COPIED'}
              </Tag>
            </Space>
          )
        }
      },
      {
        title: 'Last Copied',
        key: 'last_copied',
        width: 180,
        render: (_, record) => {
          const copyStatus = getCopyStatus(record.id)
          const lastCopyInfo = formatLastCopyTime(record)
          
          if (lastCopyInfo === 'Never') {
            return (
              <Text style={{ 
                color: '#8c8c8c',
                fontSize: '12px'
              }}>
                Never
              </Text>
            )
          }
          
          return (
            <div style={{ textAlign: 'left' }}>
              <div style={{ 
                color: copyStatus.status === 'copied' ? '#52c41a' : '#8c8c8c',
                fontSize: '12px',
                fontWeight: '500'
              }}>
                {lastCopyInfo.date}
              </div>
              <div style={{ 
                color: '#8c8c8c',
                fontSize: '11px'
              }}>
                {lastCopyInfo.time}
              </div>
            </div>
          )
        }
      },
      {
        title: 'Actions',
        key: 'actions',
        width: 120,
        fixed: 'right',
        render: (_, record) => {
          const connStatus = getConnectionStatus(record.id)
          const isConnected = connStatus === 'connected' && record.is_active !== false
          const isInactive = record.is_active === false
          const copyStatus = getCopyStatus(record.id)
          const isCopying = copyStatus.status === 'copying'
          
          const getTooltipTitle = () => {
            if (isInactive) return 'Device is inactive - cannot copy'
            if (!isConnected) return 'Device is offline'
            if (isCopying) return 'Copy in progress'
            return 'Trigger copy'
          }
          
          return (
            <Tooltip title={getTooltipTitle()}>
              <Button
                type={isConnected && !isCopying && !isInactive ? "primary" : "default"}
                size="small"
                icon={isCopying ? <ThunderboltOutlined spin /> : <PlayCircleOutlined />}
                disabled={!isConnected || isCopying || isInactive}
                onClick={() => triggerMachineCopy(record.id)}
                loading={isCopying}
                style={{
                  fontSize: '11px',
                  height: '28px',
                  fontWeight: '600'
                }}
              >
                {isCopying ? 'Copying' : 'Trigger'}
              </Button>
            </Tooltip>
          )
        }
      }
    ]

    return (
      <Table
        columns={columns}
        dataSource={machines}
        rowKey="id"
        loading={loading}
        pagination={{
          pageSize,
          showSizeChanger: true,
          onShowSizeChange: (_, size) => setPageSize(size),
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} devices`,
          pageSizeOptions: ['5', '10', '20', '50', '100'],
          style: { 
            padding: '12px 16px',
            textAlign: 'center'
          }
        }}
        scroll={{ x: 800, y: 400 }}
        size="small"
        style={{ backgroundColor: '#ffffff' }}
        rowClassName={(record, index) => 
          index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
        }
      />
    )
  }

  // Grouped View Component
  const GroupedMachineView = ({ machines }) => {
    const groupedItems = Object.entries(groupedMachines).map(([ip, ipMachines]) => ({
      key: ip,
      label: (
        <Space>
          <DesktopOutlined style={{ color: '#1890ff' }} />
          <Text strong>{ip}</Text>
          <Tag color="blue" style={{ fontSize: '10px' }}>
            {ipMachines.length} device{ipMachines.length > 1 ? 's' : ''}
          </Tag>
        </Space>
      ),
      children: (
        <Row gutter={[16, 16]} style={{ width: '100%', margin: 0 }}>
          {ipMachines.map(machine => (
            <Col xs={24} sm={12} md={8} lg={6} key={machine.id} style={{ minWidth: 0, maxWidth: '100%' }}>
              <MachineCard machine={machine} />
            </Col>
          ))}
        </Row>
      )
    }))

    return (
      <Collapse
        items={groupedItems}
        defaultActiveKey={Object.keys(groupedMachines)}
        size="small"
        style={{ backgroundColor: '#fafafa' }}
      />
    )
  }

  // Tab items using Ant Design structure
  const tabItems = MACHINE_TYPES.map(type => ({
    key: type.key,
    label: (
      <Space>
        {type.key === 'el' && <DesktopOutlined />}
        {type.key === 'rfid' && <ToolOutlined />}
        {type.key === 'ivc' && <CheckCircleOutlined />}
        {type.label}
      </Space>
    ),
    children: (
      <div>
        {machines.length === 0 && !refreshing ? (
          <Empty
            description="No machines found"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          <div>
            {/* Status Legend and View Mode Toggle */}
            <div style={{ 
              marginBottom: '16px', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              {/* Left side - Device count and Status Legend */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <Text type="secondary" style={{ fontSize: '12px' }}>
                  {machines.length} device{machines.length > 1 ? 's' : ''} found
                </Text>
                
                {/* Status Legend */}
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px',
                  padding: '6px 12px',
                  backgroundColor: '#fafafa',
                  borderRadius: '6px',
                  border: '1px solid #f0f0f0'
                }}>
                  <Text strong style={{ fontSize: '12px', marginRight: '4px' }}>Status:</Text>
                  <Space size="small">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: '#52c41a',
                        boxShadow: '0 0 6px #52c41a'
                      }} />
                      <Text style={{ fontSize: '11px' }}>Online</Text>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: '#faad14',
                        boxShadow: '0 0 6px #faad14'
                      }} />
                      <Text style={{ fontSize: '11px' }}>Inactive</Text>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: '#ff4d4f',
                        boxShadow: '0 0 6px #ff4d4f'
                      }} />
                      <Text style={{ fontSize: '11px' }}>Offline</Text>
                    </div>
                  </Space>
                </div>
              </div>

              {/* Right side - View Mode Toggle */}
              <Space>
                <Text strong style={{ fontSize: '14px' }}>View Mode:</Text>
                <Button.Group>
                  <Button
                    type={viewMode === 'cards' ? 'primary' : 'default'}
                    icon={<AppstoreOutlined />}
                    onClick={() => setViewMode('cards')}
                    size="small"
                  >
                    Cards
                  </Button>
                  <Button
                    type={viewMode === 'table' ? 'primary' : 'default'}
                    icon={<TableOutlined />}
                    onClick={() => setViewMode('table')}
                    size="small"
                  >
                    Table
                  </Button>
                  <Button
                    type={viewMode === 'grouped' ? 'primary' : 'default'}
                    icon={<DesktopOutlined />}
                    onClick={() => setViewMode('grouped')}
                    size="small"
                  >
                    Grouped
                  </Button>
                </Button.Group>
              </Space>
            </div>

            {/* Render based on view mode */}
            {viewMode === 'cards' && (
              <Row gutter={[16, 16]} style={{ width: '100%', margin: 0 }}>
                {machines.map(machine => (
                  <Col xs={24} sm={12} md={8} lg={6} key={machine.id} style={{ minWidth: 0, maxWidth: '100%' }}>
                    <MachineCard machine={machine} />
                  </Col>
                ))}
              </Row>
            )}
            
            {viewMode === 'table' && (
              <MachineTableView machines={machines} />
            )}
            
            {viewMode === 'grouped' && (
              <GroupedMachineView machines={machines} />
            )}
          </div>
        )}
      </div>
    )
  }))

  return (
    <div style={{ padding: '24px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
      <style>
        {`
          @keyframes glow-green {
            0% { box-shadow: 0 0 5px #52c41a; }
            100% { box-shadow: 0 0 15px #52c41a, 0 0 25px #52c41a; }
          }
          
          @keyframes glow-red {
            0% { box-shadow: 0 0 5px #ff4d4f; }
            100% { box-shadow: 0 0 15px #ff4d4f, 0 0 25px #ff4d4f; }
          }
          
          @keyframes glow-yellow {
            0% { box-shadow: 0 0 5px #faad14; }
            100% { box-shadow: 0 0 15px #faad14, 0 0 25px #faad14; }
          }
          
          @keyframes slideDown {
            0% {
              opacity: 0;
              transform: translateX(-50%) translateY(-20px);
            }
            100% {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
          }
          
          .status-indicator {
            animation: glow-green 2s ease-in-out infinite alternate;
          }
          
          .status-indicator.offline {
            animation: glow-red 2s ease-in-out infinite alternate;
          }
          
          .status-indicator.inactive {
            animation: glow-yellow 2s ease-in-out infinite alternate;
          }
          
          .machine-card:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
            border-color: #1890ff;
          }
          
          .machine-card {
            box-sizing: border-box;
            max-width: 100%;
          }
          
          .machine-card .ant-card-body {
            box-sizing: border-box;
            max-width: 100%;
            overflow: hidden;
          }
          
          /* Ensure text doesn't overflow in cards */
          .machine-card * {
            box-sizing: border-box;
            max-width: 100%;
          }
          
          /* Responsive grid adjustments */
          @media (max-width: 576px) {
            .machine-card {
              min-height: 90px;
            }
          }
          
          @media (min-width: 1200px) {
            .machine-card {
              min-height: 110px;
            }
          }
          
          .action-toolbar {
            background: linear-gradient(135deg, #fafafa 0%, #f5f5f5 100%);
            border: 1px solid #e8e8e8;
            border-radius: 8px;
          }
          
          .view-mode-toggle {
            background: #fafafa;
            border: 1px solid #f0f0f0;
            border-radius: 8px;
            padding: 12px 16px;
          }
          
          /* Remove extra space at bottom */
          .ant-layout-content {
            margin-bottom: 0 !important;
            padding-bottom: 0 !important;
          }
          
          /* Ensure no extra spacing in main content */
          .ant-layout {
            min-height: 100vh;
          }
          
          /* KPI Card Hover Effects */
          .kpi-card {
            position: relative;
            overflow: hidden;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            cursor: pointer;
          }
          
          .kpi-card::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent);
            transition: left 0.5s;
            z-index: 1;
          }
          
          .kpi-card:hover::before {
            left: 100%;
          }
          
          .kpi-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15) !important;
          }
          
          .kpi-card .ant-statistic-title {
            transition: all 0.3s ease;
          }
          
          .kpi-card:hover .ant-statistic-title {
            transform: translateY(-2px);
          }
          
          .kpi-card .ant-statistic-content {
            transition: all 0.3s ease;
          }
          
          .kpi-card:hover .ant-statistic-content {
            transform: translateY(-2px) scale(1.05);
          }
          
          .kpi-card .ant-statistic-content-value {
            transition: all 0.3s ease;
          }
          
          .kpi-card:hover .ant-statistic-content-value {
            text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          }
          
          .kpi-card .anticon {
            transition: all 0.3s ease;
          }
          
          .kpi-card:hover .anticon {
            transform: scale(1.1) rotate(5deg);
          }
        `}
      </style>
      <div>
        {/* Refreshing Indicator - Top of Page */}
        {refreshing && (
          <div 
            style={{
              position: 'fixed',
              top: '120px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 2000,
              width: 'auto',
              animation: 'slideDown 0.3s ease-out'
            }}
          >
            <Alert
              message={
                <Space size="small">
                  <ReloadOutlined spin style={{ fontSize: '14px' }} />
                  <span style={{ fontWeight: '500', fontSize: '13px' }}>Updating data...</span>
                </Space>
              }
              type="info"
              showIcon={false}
              closable={false}
              style={{
                borderRadius: '6px',
                boxShadow: '0 4px 12px rgba(24, 144, 255, 0.3)',
                border: '1px solid #91d5ff',
                backgroundColor: '#e6f7ff',
                padding: '8px 16px'
              }}
            />
          </div>
        )}
        
        {/* KPI Cards */}
              <Row gutter={12} style={{ marginBottom: 16 }}>
                <Col span={6}>
                  <Card 
                    className="kpi-card"
                    size="small" 
                    style={{ 
                      backgroundColor: '#FBF3D5', 
                      border: '1px solid #FBF3D5',
                      borderRadius: '8px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                    }}
                    bodyStyle={{ padding: '16px' }}
                  >
               <Statistic
                      title="Total Machines"
                      value={summary?.total_machines || 0}
                      prefix={<DesktopOutlined style={{ color: '#000000' }} />}
                      valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
                      titleStyle={{ color: '#000000', fontSize: '13px', marginBottom: '4px', opacity: 0.9 }}
               />
             </Card>
           </Col>
                
                <Col span={6}>
                  <Card 
                    className="kpi-card"
                    size="small" 
                    style={{ 
                      backgroundColor: '#FBF3D5', 
                      border: '1px solid #FBF3D5',
                      borderRadius: '8px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                    }}
                    bodyStyle={{ padding: '16px' }}
                  >
               <Statistic
                      title="Connected"
                      value={summary?.connected || 0}
                      prefix={<CheckCircleOutlined style={{ color: '#000000' }} />}
                      valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
                      titleStyle={{ color: '#000000', fontSize: '13px', marginBottom: '4px', opacity: 0.9 }}
               />
             </Card>
           </Col>
                
                <Col span={6}>
                  <Card 
                    className="kpi-card"
                    size="small" 
                    style={{ 
                      backgroundColor: '#FBF3D5', 
                      border: '1px solid #FBF3D5',
                      borderRadius: '8px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                    }}
                    bodyStyle={{ padding: '16px' }}
                  >
               <Statistic
                      title="Failed Machines"
                      value={(() => {
                        if (!machines || machines.length === 0) return 0
                        return machines.filter(machine => {
                          const connStatus = getConnectionStatus(machine.id)
                          const copyStatus = getCopyStatus(machine.id)
                          const isFailed = ['connection_failed', 'copy_failed', 'error'].includes(copyStatus.status)
                          return isFailed
                        }).length
                      })()}
                      prefix={<ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />}
                      valueStyle={{ color: '#ff4d4f', fontSize: '24px', fontWeight: '600' }}
                      titleStyle={{ color: '#000000', fontSize: '13px', marginBottom: '4px', opacity: 0.9 }}
               />
             </Card>
           </Col>
                
                <Col span={6}>
                  <Card 
                    className="kpi-card"
                    size="small" 
                    style={{ 
                      backgroundColor: '#FBF3D5', 
                      border: '1px solid #FBF3D5',
                      borderRadius: '8px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                    }}
                    bodyStyle={{ padding: '16px' }}
                  >
               <Statistic
                      title="Last Copy"
                      value={summary?.last_copy_time ? 
                        new Date(summary.last_copy_time).toLocaleString() : 
                        'Never'
                      }
                      prefix={<ClockCircleOutlined style={{ color: '#000000' }} />}
                      valueStyle={{ color: '#000000', fontSize: '20px', fontWeight: '600' }}
                      titleStyle={{ color: '#000000', fontSize: '13px', marginBottom: '4px', opacity: 0.9 }}
               />
             </Card>
           </Col>
         </Row>

            {/* Status Legend - Prominent Display
            <Card size="small" style={{ marginBottom: '16px', backgroundColor: '#fafafa' }}>
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                gap: '24px',
                flexWrap: 'wrap'
              }}>
                <Text strong style={{ fontSize: '14px', color: '#262626' }}>Machine Status Legend:</Text>
                <Space size="large">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#52c41a',
                      boxShadow: '0 0 8px #52c41a',
                      animation: 'glow-green 2s ease-in-out infinite alternate'
                    }} />
                    <Text style={{ fontSize: '13px', fontWeight: '500' }}>🟢 Online - Connected & Active</Text>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#faad14',
                      boxShadow: '0 0 8px #faad14',
                      animation: 'glow-yellow 2s ease-in-out infinite alternate'
                    }} />
                    <Text style={{ fontSize: '13px', fontWeight: '500' }}>🟡 Inactive - Disabled for Copy</Text>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: '#ff4d4f',
                      boxShadow: '0 0 8px #ff4d4f',
                      animation: 'glow-red 2s ease-in-out infinite alternate'
                    }} />
                    <Text style={{ fontSize: '13px', fontWeight: '500' }}>🔴 Offline - Connection Failed</Text>
                  </div>
                </Space>
              </div>
            </Card> */}

            {/* Machine Tabs with Action Buttons */}
            <Card>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                {/* Left side - Status message */}
                {copyAllState.is_active ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '6px 12px',
                    backgroundColor: '#f6ffed',
                    borderRadius: '4px',
                    border: '1px solid #b7eb8f'
                  }}>
                    <CheckCircleOutlined style={{ color: '#52c41a', marginRight: '6px' }} />
                    <div>
                      <Text style={{ color: '#52c41a', fontSize: '12px' }}>
                        Automatic copy is running every 1 hour
                      </Text>
                      {copyAllState.next_scheduled_time && (
                        <div style={{ marginTop: '2px' }}>
                          <Text style={{ color: '#52c41a', fontSize: '11px', opacity: 0.8 }}>
                            Next run: {new Date(copyAllState.next_scheduled_time).toLocaleString()}
                          </Text>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '6px 12px',
                    backgroundColor: '#fff2f0',
                    borderRadius: '4px',
                    border: '1px solid #ffccc7'
                  }}>
                    <CloseCircleOutlined style={{ color: '#ff4d4f', marginRight: '6px' }} />
                    <div>
                      <Text style={{ color: '#ff4d4f', fontSize: '12px' }}>
                        Automatic copy is inactive
                      </Text>
                      <div style={{ marginTop: '2px' }}>
                        <Text style={{ color: '#ff4d4f', fontSize: '11px', opacity: 0.8 }}>
                          No scheduled copy operations
                        </Text>
                      </div>
                    </div>
                  </div>
                )}

                {/* Right side - Action buttons */}
                <Space wrap>
                  <Button
                    type={copyAllState.is_active ? "default" : "primary"}
                    danger={copyAllState.is_active}
                    icon={copyAllState.is_active ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                    onClick={toggleCopyAll}
                    style={{ 
                      fontWeight: '600',
                      minWidth: '180px'
                    }}
                  >
                    {copyAllState.is_active ? 'Stop Periodic Copy' : 'Start Periodic Copy'}
                  </Button>

                  <Tooltip title="View copy operation logs">
                    <Button
                      icon={<FileTextOutlined />}
                      onClick={openLogsPanel}
                      style={{ 
                        fontWeight: '500',
                        minWidth: '100px'
                      }}
                    >
                      View Logs
                    </Button>
                  </Tooltip>

                  <Tooltip title="Refresh all machine data">
                    <Button
                      icon={<ReloadOutlined spin={refreshing} />}
                      onClick={forceRefresh}
                      loading={refreshing}
                      style={{ 
                        fontWeight: '500',
                        minWidth: '100px'
                      }}
                    >
                      {refreshing ? 'Refreshing...' : 'Refresh'}
                    </Button>
                  </Tooltip>
                </Space>
              </div>

              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                type="card"
              />
            </Card>

            {/* Logs Drawer */}
            <Drawer
              title={
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  width: '100%',
                  paddingRight: '24px'
                }}>
                  <Text strong style={{ fontSize: '18px' }}>Copy Logs</Text>
                  <Space size="small">
                    <Button
                      type="default"
                      size="small"
                      icon={logsMaximized ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                      onClick={() => setLogsMaximized(!logsMaximized)}
                      style={{ 
                        fontSize: '12px',
                        height: '28px',
                        padding: '0 12px'
                      }}
                    >
                      {logsMaximized ? 'Minimize' : 'Maximize'}
                    </Button>
                  </Space>
                </div>
              }
              placement="right"
              onClose={closeLogsPanel}
              open={logsOpen}
              width={logsMaximized ? '100%' : 600}
              height={logsMaximized ? '100vh' : undefined}
              style={logsMaximized ? { 
                zIndex: 1000
              } : {}}
              bodyStyle={logsMaximized ? { 
                padding: '24px',
                height: 'calc(100vh - 55px)',
                overflow: 'auto'
              } : {}}
              className={logsMaximized ? 'logs-drawer-maximized' : ''}
            >
              {/* Search Bar */}
              <div style={{ marginBottom: 16 }}>
                <Input.Search
                  placeholder="Search machines by name..."
                  allowClear
                  value={logsSearchQuery}
                  style={{ width: '100%' }}
                  onSearch={(value) => {
                    setLogsSearchQuery(value)
                  }}
                  onChange={(e) => {
                    setLogsSearchQuery(e.target.value)
                  }}
                />
              </div>

              <Space style={{ marginBottom: 16 }}>
                <Button 
                  type="primary" 
                  danger 
                  icon={<DeleteOutlined />}
                  onClick={openDeleteModal}
                >
                  Delete All Logs
                </Button>
                <Button 
                  icon={<ReloadOutlined spin={logsLoading} />}
                  onClick={openLogsPanel}
                  loading={logsLoading}
                >
                  Refresh
                </Button>
              </Space>

              {logsLoading ? (
                <Card>
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Spin size="large" />
                    <Title level={4} style={{ marginTop: 16 }}>
                      Loading logs...
                    </Title>
      </div>
                </Card>
              ) : logs.length === 0 ? (
                <Card>
                  <Empty 
                    description="No logs found" 
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                </Card>
              ) : (
                <Space direction="vertical" style={{ width: '100%' }} size="middle">
                  {getLatestLogsPerMachine(logs).map((log, idx) => {
                    return (
                      <Card 
                        key={log.id || idx} 
                        size="small"
                        style={{
                          backgroundColor: log.status === 'copied' ? '#f8f9fa' : 
                                          log.status === 'no_logs' ? '#f5f5f5' : '#fff2f0',
                          border: `2px solid ${log.status === 'copied' ? '#dee2e6' : 
                                          log.status === 'no_logs' ? '#d9d9d9' : '#ffccc7'}`,
                          borderRadius: '8px',
                          boxShadow: log.status === 'copied' ? 
                            '0 2px 8px rgba(0, 0, 0, 0.1)' : 
                            log.status === 'no_logs' ?
                            '0 2px 8px rgba(0, 0, 0, 0.05)' :
                            '0 2px 8px rgba(255, 77, 79, 0.2)'
                        }}
                        title={
                          <Row justify="space-between" align="middle">
                            <Col>
                              <Space size="middle">
                                <div style={{
                                  width: '8px',
                                  height: '8px',
                                  borderRadius: '50%',
                                  backgroundColor: log.status === 'copied' ? '#52c41a' : 
                                                 log.status === 'no_logs' ? '#d9d9d9' : '#ff4d4f',
                                  boxShadow: `0 0 6px ${log.status === 'copied' ? '#52c41a' : 
                                                 log.status === 'no_logs' ? '#d9d9d9' : '#ff4d4f'}`
                                }} />
                                <Text strong style={{ fontSize: '15px' }}>
                                  {log.machine_name}
                                </Text>
                                <Tag 
                                  color={log.status === 'copied' ? 'success' : 
                                        log.status === 'no_logs' ? 'default' : 'error'}
                                  style={{
                                    fontWeight: 'bold',
                                    fontSize: '11px',
                                    padding: '2px 8px'
                                  }}
                                >
                                  {['connection_failed', 'copy_failed', 'error'].includes(log.status) ? 'FAILED' :
                                   log.status === 'copied' ? 'SUCCESS' : 
                                   log.status === 'no_logs' ? 'NO LOGS' : 'FAILED'}
                                </Tag>
                              </Space>
                            </Col>
                            <Col>
                              {log.status !== 'no_logs' && (
                                <Button 
                                  type="text" 
                                  size="small" 
                                  icon={<HistoryOutlined />}
                                  onClick={() => openHistoryModal(log)}
                                  title="View History"
                                  style={{
                                    color: '#1890ff',
                                    fontSize: '16px'
                                  }}
                                />
                              )}
                            </Col>
                          </Row>
                        }
                      >
                        <Space direction="vertical" size="small" style={{ width: '100%' }}>
                          <Row>
                            <Col span={24}>
                              <div style={{
                                background: 'rgba(255,255,255,0.7)',
                                padding: '8px 12px',
                                borderRadius: '6px',
                                border: '1px solid rgba(0,0,0,0.06)'
                              }}>
                                <Text type="secondary" style={{ fontSize: '13px' }}>
                                  <ClockCircleOutlined style={{ color: '#1890ff', marginRight: '6px' }} />
                                  {log.status === 'no_logs' ? 'No copy operations yet' : 
                                   log.cycle_end_time ? new Date(log.cycle_end_time).toLocaleString() : 'No timestamp'}
                                </Text>
                              </div>
                            </Col>
                          </Row>
                          
                          {log.error_message && (
                            <Row>
                              <Col span={24}>
                                <div style={{
                                  background: '#fff2f0',
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  border: '1px solid #ffccc7'
                                }}>
                                  <Text type="danger" style={{ fontSize: '13px' }}>
                                    <ExclamationCircleOutlined style={{ marginRight: '6px' }} />
                                    <Text strong>Error: </Text>
                                    {log.error_message.length > 80 ? 
                                      `${log.error_message.substring(0, 80)}...` : 
                                      log.error_message
                                    }
                                  </Text>
                                </div>
                              </Col>
                            </Row>
                          )}
                          
                          <Row gutter={6}>
                            <Col span={6}>
                              <div style={{
                                background: '#f6ffed',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                textAlign: 'center',
                                border: '1px solid #b7eb8f'
                              }}>
                                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#52c41a' }}>
                                  {log.new_ids_to_copy || 0}
                                </div>
                                <div style={{ fontSize: '10px', color: '#666' }}>New</div>
                              </div>
                            </Col>
                            <Col span={6}>
                              <div style={{
                                background: '#e6f7ff',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                textAlign: 'center',
                                border: '1px solid #91d5ff'
                              }}>
                                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1890ff' }}>
                                  {log.newly_copied_ids || 0}
                                </div>
                                <div style={{ fontSize: '10px', color: '#666' }}>Copied</div>
                              </div>
                            </Col>
                            <Col span={6}>
                              <div style={{
                                background: '#fff2f0',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                textAlign: 'center',
                                border: '1px solid #ffccc7'
                              }}>
                                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#ff4d4f' }}>
                                  {log.failed_count || 0}
                                </div>
                                <div style={{ fontSize: '10px', color: '#666' }}>Failed</div>
                              </div>
                            </Col>
                            <Col span={6}>
                              <div style={{
                                background: '#f0f9ff',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                textAlign: 'center',
                                border: '1px solid #91d5ff'
                              }}>
                                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1890ff' }}>
                                  {log.total_ids_found || 0}
                                </div>
                                <div style={{ fontSize: '10px', color: '#666' }}>Total</div>
                              </div>
                            </Col>
                          </Row>
                        </Space>
                      </Card>
                    );
                  })}
                </Space>
              )}
            </Drawer>

            {/* History Modal */}
            <Modal
              title={
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  width: '100%',
                  paddingRight: '24px'
                }}>
                  <Space size="middle">
                    <HistoryOutlined style={{ fontSize: '18px', color: '#1890ff' }} />
                    <Text strong style={{ fontSize: '16px' }}>
                      Log History - {historyMachine?.machine_name}
                    </Text>
                  </Space>
                  <Space size="small">
                    <Button
                      type="default"
                      size="small"
                      icon={historyMaximized ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                      onClick={(e) => {
                        e.stopPropagation()
                        setHistoryMaximized(!historyMaximized)
                      }}
                      style={{ 
                        fontSize: '12px',
                        height: '28px',
                        padding: '0 12px'
                      }}
                    >
                      {historyMaximized ? 'Minimize' : 'Maximize'}
                    </Button>
                    <Button
                      type="default"
                      danger
                      size="small"
                      icon={<CloseCircleOutlined />}
                      onClick={closeHistoryModal}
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
              open={historyModalOpen}
              onCancel={closeHistoryModal}
              footer={null}
              width={historyMaximized ? '100%' : 1400}
              style={historyMaximized ? { 
                top: 0,
                paddingBottom: 0,
                maxWidth: '100%'
              } : { top: 20 }}
              bodyStyle={historyMaximized ? { 
                padding: '0',
                height: 'calc(100vh - 55px)',
                overflow: 'auto'
              } : { padding: '0' }}
              className={historyMaximized ? 'history-modal-maximized' : ''}
              closeIcon={null}
            >
              {historyLoading ? (
                <Card>
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <Spin size="large" />
                    <Title level={4} style={{ marginTop: 16 }}>
                      Loading history...
                    </Title>
                  </div>
                </Card>
              ) : historyLogs.length === 0 ? (
                <Card>
                  <Empty 
                    description="No history found" 
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                </Card>
              ) : (
                <div style={{ 
                  padding: '24px',
                  background: '#fafafa',
                  minHeight: historyMaximized ? 'calc(100vh - 100px)' : '600px'
                }}>
                  {/* Date Filter */}
                  <div style={{ marginBottom: 16 }}>
                    <Row gutter={[12, 12]}>
                      <Col span={8}>
                        <DatePicker
                          placeholder="Filter by date"
                          allowClear
                          value={historyDateFilter ? dayjs(historyDateFilter) : null}
                          onChange={(date) => {
                            setHistoryDateFilter(date ? date.toDate() : null)
                          }}
                          style={{ width: '100%' }}
                          format="YYYY-MM-DD"
                        />
                      </Col>
                      <Col span={16}>
                        <Text type="secondary" style={{ fontSize: '14px', lineHeight: '32px' }}>
                          {historyDateFilter 
                            ? `Showing logs for ${dayjs(historyDateFilter).format('YYYY-MM-DD')}`
                            : 'Showing all logs'}
                        </Text>
                      </Col>
                    </Row>
                  </div>
                  
                  <Table
                    dataSource={(() => {
                      // Filter history logs by date if date filter is set
                      if (historyDateFilter) {
                        const filterDate = new Date(historyDateFilter)
                        filterDate.setHours(0, 0, 0, 0)
                        return historyLogs.filter(log => {
                          if (!log.cycle_end_time) return false
                          const logDate = new Date(log.cycle_end_time)
                          logDate.setHours(0, 0, 0, 0)
                          return logDate.getTime() === filterDate.getTime()
                        })
                      }
                      return historyLogs
                    })()}
                    rowKey="id"
                    pagination={{
                      pageSize: historyPageSize,
                      showSizeChanger: true,
                      showQuickJumper: false,
                      showTotal: (total, range) => `Showing ${range[0]}-${range[1]} of ${total} entries`,
                      pageSizeOptions: ['10', '15', '25', '50', '100'],
                      onShowSizeChange: (current, size) => {
                        setHistoryPageSize(size)
                      },
                      style: {
                        marginTop: '16px',
                        textAlign: 'center'
                      }
                    }}
                    scroll={{ x: 1300, y: historyMaximized ? 'calc(100vh - 250px)' : 500 }}
                    size="large"
                    bordered
                    style={{
                      background: '#ffffff',
                      borderRadius: '8px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                    }}
                    rowClassName={(record, index) => 
                      index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
                    }
                    columns={[
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          Status
                        </div>
                      ),
                      dataIndex: 'status',
                      key: 'status',
                      width: 140,
                      fixed: 'left',
                      render: (status) => (
                        <div style={{ textAlign: 'center' }}>
                          <Tag 
                            color={status === 'copied' ? 'success' : 'error'}
                            icon={status === 'copied' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
                            style={{ 
                              minWidth: 90, 
                              padding: '4px 12px',
                              fontSize: '13px',
                              fontWeight: 500
                            }}
                          >
                            {['connection_failed', 'copy_failed', 'error'].includes(status) ? 'FAILED' : status === 'copied' ? 'SUCCESS' : 'FAILED'}
                          </Tag>
                        </div>
                      ),
                      filters: [
                        { text: 'Success', value: 'copied' },
                        { text: 'Connection Failed', value: 'connection_failed' },
                        { text: 'Copy Failed', value: 'copy_failed' },
                        { text: 'Error', value: 'error' }
                      ],
                      onFilter: (value, record) => record.status === value
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          End Time
                        </div>
                      ),
                      dataIndex: 'cycle_end_time',
                      key: 'end_time',
                      width: 220,
                      sorter: (a, b) => new Date(a.cycle_end_time || 0) - new Date(b.cycle_end_time || 0),
                      render: (time) => (
                        <div style={{ textAlign: 'center' }}>
                          <Space size="small" direction="vertical">
                            <div style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center',
                              gap: '6px'
                            }}>
                              <ClockCircleOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
                              <Text strong style={{ fontSize: '14px' }}>
                                {time ? new Date(time).toLocaleDateString() : '-'}
                              </Text>
                            </div>
                            <Text style={{ fontSize: '12px', color: '#666' }}>
                              {time ? new Date(time).toLocaleTimeString() : ''}
                            </Text>
                          </Space>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          New IDs
                        </div>
                      ),
                      dataIndex: 'new_ids_to_copy',
                      key: 'new_ids',
                      width: 120,
                      align: 'center',
                      sorter: (a, b) => (a.new_ids_to_copy || 0) - (b.new_ids_to_copy || 0),
                      render: (value) => (
                        <div style={{
                          background: '#f6ffed',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          display: 'inline-block',
                          minWidth: '60px'
                        }}>
                          <Text strong style={{ fontSize: '15px', color: '#52c41a' }}>
                            {value || 0}
                          </Text>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          IDs Copied
                        </div>
                      ),
                      dataIndex: 'newly_copied_ids',
                      key: 'copied_ids',
                      width: 120,
                      align: 'center',
                      sorter: (a, b) => (a.newly_copied_ids || 0) - (b.newly_copied_ids || 0),
                      render: (value) => (
                        <div style={{
                          background: '#e6f7ff',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          display: 'inline-block',
                          minWidth: '60px'
                        }}>
                          <Text strong style={{ fontSize: '15px', color: '#1890ff' }}>
                            {value || 0}
                          </Text>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          Failed
                        </div>
                      ),
                      dataIndex: 'failed_count',
                      key: 'failed',
                      width: 100,
                      align: 'center',
                      sorter: (a, b) => (a.failed_count || 0) - (b.failed_count || 0),
                      render: (value) => (
                        <div style={{
                          background: '#fff2f0',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          display: 'inline-block',
                          minWidth: '50px'
                        }}>
                          <Text strong style={{ fontSize: '15px', color: '#ff4d4f' }}>
                            {value || 0}
                          </Text>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          Total IDs
                        </div>
                      ),
                      dataIndex: 'total_ids_found',
                      key: 'total',
                      width: 120,
                      align: 'center',
                      sorter: (a, b) => (a.total_ids_found || 0) - (b.total_ids_found || 0),
                      render: (value) => (
                        <div style={{
                          background: '#f0f9ff',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          display: 'inline-block',
                          minWidth: '60px'
                        }}>
                          <Text strong style={{ fontSize: '15px', color: '#1890ff' }}>
                            {value || 0}
                          </Text>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          Start Time
                        </div>
                      ),
                      dataIndex: 'cycle_start_time',
                      key: 'start_time',
                      width: 220,
                      sorter: (a, b) => new Date(a.cycle_start_time || 0) - new Date(b.cycle_start_time || 0),
                      render: (time) => (
                        <div style={{ textAlign: 'center' }}>
                          <Space size="small" direction="vertical">
                            <div style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center',
                              gap: '6px'
                            }}>
                              <PlayCircleOutlined style={{ color: '#52c41a', fontSize: '14px' }} />
                              <Text strong style={{ fontSize: '14px' }}>
                                {time ? new Date(time).toLocaleDateString() : '-'}
                              </Text>
                            </div>
                            <Text style={{ fontSize: '12px', color: '#666' }}>
                              {time ? new Date(time).toLocaleTimeString() : ''}
                            </Text>
                          </Space>
                        </div>
                      )
                    },
                    {
                      title: (
                        <div style={{ textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
                          Error Message
                        </div>
                      ),
                      dataIndex: 'error_message',
                      key: 'error',
                      width: 380,
                      render: (error) => error ? (
                        <div style={{
                          background: '#fff2f0',
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: '1px solid #ffccc7'
                        }}>
                          <Text type="danger" style={{ fontSize: '13px' }}>
                            <ExclamationCircleOutlined style={{ marginRight: 6, color: '#ff4d4f' }} />
                            {error.length > 60 ? `${error.substring(0, 60)}...` : error}
                          </Text>
                        </div>
                      ) : (
                        <div style={{ textAlign: 'center' }}>
                          <Text type="secondary" style={{ fontSize: '14px' }}>No errors</Text>
                        </div>
                      )
                    }
                  ]} 
                />
                </div>
              )}
            </Modal>

            {/* Delete Logs Confirmation Modal */}
            <Modal
              title="Delete All Logs"
              open={deleteModalOpen}
              onCancel={() => {
                deleteLogsForm.resetFields()
                closeDeleteModal()
              }}
              footer={null}
              destroyOnClose
            >
              <Space direction="vertical" style={{ width: '100%' }}>
                <Typography.Text>
                  This action will permanently delete all logs for <strong>{activeTab.toUpperCase()}</strong> machines.
                </Typography.Text>
                <Typography.Text type="secondary">
                  Please enter the superadmin password to confirm:
                </Typography.Text>
                
                <Form
                  layout="vertical"
                  form={deleteLogsForm}
                  onFinish={async (values) => {
                    try {
                      await confirmDeleteLogs(values.adminPassword)
                      deleteLogsForm.resetFields()
                      closeDeleteModal()
                    } catch (error) {
                      // Error is handled in the store and displayed via deleteError
                      if (error.message && (error.message.includes("Authentication failed") || error.message.includes("Invalid admin password") || error.message.includes("admin credentials") || error.message.includes("Failed to delete logs"))) {
                        deleteLogsForm.setFields([
                          {
                            name: 'adminPassword',
                            errors: ['Incorrect admin password. Please verify and try again.'],
                          },
                        ]);
                      }
                    }
                  }}
                >
                  <Form.Item
                    label="Superadmin Password"
                    name="adminPassword"
                    rules={[
                      { required: true, message: "Please input superadmin password!" },
                    ]}
                  >
                    <Input.Password
                      placeholder="Enter superadmin password"
                      onPressEnter={() => deleteLogsForm.submit()}
                      onChange={() => {
                        // Clear error when user starts typing
                        deleteLogsForm.setFields([
                          {
                            name: 'adminPassword',
                            errors: undefined,
                          },
                        ]);
                      }}
                    />
                  </Form.Item>

                  {deleteError && (
                    <Alert
                      message="Delete Failed"
                      description={deleteError}
                      type="error"
                      showIcon
                      style={{ marginBottom: '16px' }}
                    />
                  )}

                  <Form.Item style={{ marginBottom: 0 }}>
                    <Space>
                      <Button 
                        type="primary" 
                        danger 
                        htmlType="submit"
                        loading={deleting}
                        disabled={deleting}
                      >
                        Delete
                      </Button>
                      <Button 
                        onClick={() => {
                          deleteLogsForm.resetFields()
                          closeDeleteModal()
                        }}
                        disabled={deleting}
                      >
                        Cancel
                      </Button>
                    </Space>
                  </Form.Item>
                </Form>
              </Space>
            </Modal>

            {/* Copy Result Dialog */}
            <Modal
              title={
                <div style={{ 
                  padding: '8px 0', 
                  borderBottom: '1px solid #f0f0f0',
                  marginBottom: '16px'
                }}>
                  <Space size="middle">
                    {copyResult?.success ? (
                      <CheckCircleOutlined style={{ fontSize: '18px', color: '#52c41a' }} />
                    ) : (
                      <CloseCircleOutlined style={{ fontSize: '18px', color: '#ff4d4f' }} />
                    )}
                    <Text strong style={{ fontSize: '16px' }}>
                      {copyResult?.success ? 'Copy Operation Completed' : 'Copy Operation Failed'}
                    </Text>
                  </Space>
                </div>
              }
              open={copyResultDialogOpen}
              onCancel={closeCopyResultDialog}
              footer={null}
              width={480}
              centered={true}
              bodyStyle={{ padding: '0' }}
            >
              {copyResult && (
                <div style={{ 
                  padding: '20px',
                  background: copyResult.success ? '#f6ffed' : '#fff2f0',
                  minHeight: '320px'
                }}>
                  {/* Machine Info */}
                  <div style={{ 
                    marginBottom: '20px',
                    padding: '12px 16px',
                    backgroundColor: copyResult.success ? '#f6ffed' : '#fff2f0',
                    border: `1px solid ${copyResult.success ? '#b7eb8f' : '#ffccc7'}`,
                    borderRadius: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <DesktopOutlined style={{ color: '#1890ff', fontSize: '16px' }} />
                      <Text strong style={{ fontSize: '16px', color: '#262626' }}>
                        {copyResult.machine.machine_name}
                      </Text>
                      <Tag color="blue" style={{ fontSize: '11px', marginLeft: 'auto' }}>
                        {copyResult.machine.ip_address}
                      </Tag>
                    </div>
                  </div>

                  {copyResult.success ? (
                    /* Success Results */
                    <div>
                      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                        <Text style={{ color: '#52c41a', fontSize: '16px', fontWeight: '600' }}>
                          ✅ Copy Successful!
                        </Text>
                      </div>
                      
                      <Row gutter={[12, 12]}>
                        <Col span={8}>
                          <div style={{ 
                            padding: '16px 12px', 
                            backgroundColor: '#e6f7ff', 
                            border: '1px solid #91d5ff',
                            borderRadius: '8px',
                            textAlign: 'center'
                          }}>
                            <DatabaseOutlined style={{ color: '#1890ff', fontSize: '20px', marginBottom: '8px' }} />
                            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1890ff', marginBottom: '4px' }}>
                              {copyResult.result.new_ids_to_copy || 0}
                            </div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Source IDs</div>
                          </div>
                        </Col>
                        <Col span={8}>
                          <div style={{ 
                            padding: '16px 12px', 
                            backgroundColor: '#f0f9ff', 
                            border: '1px solid #91d5ff',
                            borderRadius: '8px',
                            textAlign: 'center'
                          }}>
                            <ThunderboltOutlined style={{ color: '#1890ff', fontSize: '20px', marginBottom: '8px' }} />
                            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1890ff', marginBottom: '4px' }}>
                              {copyResult.result.newly_copied_ids || 0}
                            </div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Copied IDs</div>
                          </div>
                        </Col>
                        <Col span={8}>
                          <div style={{ 
                            padding: '16px 12px', 
                            backgroundColor: '#fff7e6', 
                            border: '1px solid #ffd591',
                            borderRadius: '8px',
                            textAlign: 'center'
                          }}>
                            <ClockCircleOutlined style={{ color: '#fa8c16', fontSize: '20px', marginBottom: '8px' }} />
                            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fa8c16', marginBottom: '4px' }}>
                              {(copyResult.result.copy_duration_seconds || 0).toFixed(1)}s
                            </div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Duration</div>
                          </div>
                        </Col>
                      </Row>

                      <div style={{ marginTop: '20px', textAlign: 'center' }}>
                        <Button 
                          type="primary" 
                          onClick={closeCopyResultDialog}
                          style={{ 
                            minWidth: '100px',
                            height: '36px',
                            borderRadius: '6px',
                            fontWeight: '500'
                          }}
                        >
                           Done
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* Error Results */
                    <div>
                      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                        <Text style={{ color: '#ff4d4f', fontSize: '16px', fontWeight: '600' }}>
                          ❌ Copy Failed
                        </Text>
                      </div>
                      
                      <div style={{ 
                        padding: '16px', 
                        backgroundColor: '#fff2f0',
                        border: '1px solid #ffccc7',
                        borderRadius: '8px',
                        marginBottom: '20px'
                      }}>
                        <div style={{ marginBottom: '8px' }}>
                          <Text strong style={{ color: '#ff4d4f', fontSize: '14px' }}>Error:</Text>
                        </div>
                        <div style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>
                          {copyResult.error.detail || 'Unknown error occurred'}
                        </div>
                        {copyResult.error.error_message && (
                          <div style={{ fontSize: '12px', color: '#999' }}>
                            {copyResult.error.error_message}
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'center' }}>
                        <Space>
                          <Button 
                            type="primary" 
                            onClick={closeCopyResultDialog}
                            style={{ 
                              minWidth: '80px',
                              height: '36px',
                              borderRadius: '6px',
                              fontWeight: '500'
                            }}
                          >
                            Close
                          </Button>
                          {/* <Button 
                            onClick={() => {
                              closeCopyResultDialog()
                              triggerMachineCopy(copyResult.machine.id)
                            }}
                            style={{ 
                              minWidth: '80px',
                              height: '36px',
                              borderRadius: '6px',
                              fontWeight: '500'
                            }}
                          >
                            🔄 Retry
                          </Button> */}
                        </Space>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Modal>

            {/* Copy Loading Modal */}
            <Modal
              title={
                <div style={{ 
                  padding: '8px 0', 
                  borderBottom: '1px solid #f0f0f0',
                  marginBottom: '16px'
                }}>
                  <Space size="middle">
                    <Spin size="small" />
                    <Text strong style={{ fontSize: '16px' }}>
                      Copy Operation in Progress
                    </Text>
                  </Space>
                </div>
              }
              open={copyLoading}
              closable={false}
              footer={null}
              width={400}
              centered={true}
              bodyStyle={{ padding: '24px', textAlign: 'center' }}
            >
              <div style={{ padding: '20px 0' }}>
                <Spin size="large" style={{ marginBottom: '16px' }} />
                <div>
                  <Text strong style={{ fontSize: '16px', display: 'block', marginBottom: '8px' }}>
                    Copying files...
                  </Text>
                  <Text type="secondary" style={{ fontSize: '14px' }}>
                    Please wait while the copy operation completes
                  </Text>
                </div>
              </div>
            </Modal>

      </div>
    </div>
  )
}

export default MachineStatus

// Add CSS styles for alternating row colors and maximized drawer
const styles = `
  .table-row-light {
    background-color: #ffffff;
  }
  
  .table-row-dark {
    background-color: #fafafa;
  }
  
  .table-row-light:hover,
  .table-row-dark:hover {
    background-color: #e6f7ff !important;
  }
  
  .logs-drawer-maximized .ant-drawer-content-wrapper {
    width: 100% !important;
    height: 100vh !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
  }
  
  .logs-drawer-maximized .ant-drawer-content {
    height: 100vh !important;
  }
  
  .logs-drawer-maximized .ant-drawer-body {
    height: calc(100vh - 55px) !important;
    overflow: auto !important;
  }
  
  .logs-drawer-header-button:hover,
  .logs-drawer-header-button:focus,
  .logs-drawer-header-button:active {
    background-color: transparent !important;
    color: inherit !important;
    border-color: transparent !important;
    opacity: 1 !important;
  }
  
  .ant-drawer-close:hover,
  .ant-drawer-close:focus,
  .ant-drawer-close:active {
    background-color: transparent !important;
    color: inherit !important;
    border-color: transparent !important;
    opacity: 1 !important;
  }
  
  .history-modal-maximized .ant-modal {
    max-width: 100% !important;
    top: 0 !important;
    padding-bottom: 0 !important;
  }
  
  .history-modal-maximized .ant-modal-content {
    height: 100vh !important;
    display: flex !important;
    flex-direction: column !important;
  }
  
  .history-modal-maximized .ant-modal-body {
    flex: 1 !important;
    overflow: auto !important;
    height: calc(100vh - 55px) !important;
  }
  
  .history-modal-close-container {
    pointer-events: none !important;
  }
  
  .history-modal-close-container > * {
    pointer-events: auto !important;
  }
  
  .history-modal-close-container:hover {
    background-color: transparent !important;
  }
  
  .ant-modal-close:hover {
    background-color: transparent !important;
  }
`

// Inject styles into the document
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style')
  styleSheet.textContent = styles
  document.head.appendChild(styleSheet)
}
