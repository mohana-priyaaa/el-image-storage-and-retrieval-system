import React, { useState, useEffect } from 'react'
import { Card, Typography, Row, Col, Statistic, Table, Alert, Space, Button, Select, Tag, Spin, Tabs, notification, Drawer } from 'antd'
import { CloudServerOutlined, HddOutlined, DatabaseOutlined, ReloadOutlined, WarningOutlined, CheckCircleOutlined, CloseCircleOutlined, PlayCircleOutlined, PauseCircleOutlined, CloudUploadOutlined, InfoCircleOutlined } from '@ant-design/icons'
import useStorageStore from '../stores/storageStore'

const { Title, Text } = Typography
const { Option } = Select

const StorageMonitor = () => {
  const {
    selectedProvider,
    providers,
    storageInfo,
    loading,
    error,
    lastUpdated,
    setSelectedProvider,
    fetchStorageInfo,
    checkConnectivity,
    refreshData,
    clearError,
    getConnectionStatus,
    getStorageUsage,
    getBucketInfo,
    // Azure upload scheduler
    azureUploadStates,
    fetchAzureUploadStates,
    startAzureUploadScheduler,
    stopAzureUploadScheduler
  } = useStorageStore()

  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState('el')
  const [connectivityDrawerVisible, setConnectivityDrawerVisible] = useState(false)
  const [detailsDrawerVisible, setDetailsDrawerVisible] = useState(false)
  const [azureButtonLoading, setAzureButtonLoading] = useState({})

  // Add CSS styles for interactive effects (matching ReportsAdmin style)
  const cardStyles = `
    .kpi-card {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
      cursor: pointer;
      position: relative;
      overflow: hidden;
    }
    
    .kpi-card:hover {
      transform: translateY(-6px) !important;
      box-shadow: 0 12px 28px rgba(0,0,0,0.15) !important;
    }
    
    .storage-info-table .ant-table-tbody > tr:hover > td {
      background-color: #f8f9fa !important;
    }
    
    .storage-info-table .ant-table {
      border-radius: 6px !important;
      overflow: hidden !important;
    }
    
    .storage-info-table .ant-table-container {
      border: 1px solid #e9ecef !important;
      border-radius: 6px !important;
    }
  `

  useEffect(() => {
    // Only fetch Azure upload states on mount, don't fetch storage info initially
    fetchAzureUploadStates()
  }, [fetchAzureUploadStates])

  const handleRefresh = async () => {
    setRefreshing(true)
    await refreshData()
    setRefreshing(false)
  }

  const handleProviderChange = (provider) => {
    setSelectedProvider(provider)
  }

  const handleConnectivityCheck = async () => {
    // Open the connectivity drawer first
    setConnectivityDrawerVisible(true)
    
    try {
      // Clear any previous errors
      clearError()
      await checkConnectivity()
      // After connectivity check, fetch storage info
      await fetchStorageInfo()
    } catch (error) {
      console.error('Connectivity check failed:', error)
      // Error will be displayed in the sidebar
    }
  }

  const handleDetailsClick = () => {
    setDetailsDrawerVisible(true)
  }

  // Azure Upload Scheduler Controls
  const handleToggleAzureUpload = async (machineType) => {
    const currentState = azureUploadStates[machineType]
    
    console.log(`Toggling Azure upload for ${machineType}, current state:`, currentState)
    
    // Set loading state for this specific button
    setAzureButtonLoading(prev => ({ ...prev, [machineType]: true }))
    
    try {
      if (currentState.is_active) {
        console.log(`Stopping Azure upload for ${machineType}`)
        const result = await stopAzureUploadScheduler(machineType)
        if (result.success) {
          notification.success({
            message: 'Azure Upload Scheduler Stopped',
            description: `Azure upload scheduler stopped for ${machineType.toUpperCase()} machines`,
            duration: 3
          })
        } else {
          notification.error({
            message: 'Failed to Stop Azure Upload Scheduler',
            description: result.message,
            duration: 4
          })
        }
      } else {
        console.log(`Starting Azure upload for ${machineType}`)
        const result = await startAzureUploadScheduler(machineType)
        if (result.success) {
          notification.success({
            message: 'Azure Upload Scheduler Started',
            description: `Azure upload scheduler started for ${machineType.toUpperCase()} machines (every 2 hours)`,
            duration: 3
          })
        } else {
          notification.error({
            message: 'Failed to Start Azure Upload Scheduler',
            description: result.message,
            duration: 4
          })
        }
      }
      
      // Force refresh states after action
      console.log('Refreshing Azure upload states...')
      await fetchAzureUploadStates()
    } finally {
      // Clear loading state
      setAzureButtonLoading(prev => ({ ...prev, [machineType]: false }))
    }
  }

  // Azure Upload Scheduler Status Component
  const AzureUploadSchedulerStatus = () => (
    <Card 
      title={
        <div className="flex items-center">
          <CloudUploadOutlined className="mr-2" />
          Azure Upload Scheduler
        </div>
      }
      className="mb-6"
      headStyle={{ 
        backgroundColor: '#E6F7FF', 
        borderBottom: '1px solid #C5D5D8',
        color: '#000000' 
      }}
    >
      <Tabs activeKey={activeTab} onChange={setActiveTab}>
        {['el', 'rfid', 'ivc'].map(machineType => {
          const state = azureUploadStates[machineType] || { is_active: false }
          return (
            <Tabs.TabPane tab={machineType.toUpperCase()} key={machineType}>
              <Row gutter={[16, 16]}>
                <Col span={24}>
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <Title level={4} className="mb-0">
                        {machineType.toUpperCase()} Machine Azure Upload
                      </Title>
                      <Text type="secondary">
                        Automatically upload {machineType.toUpperCase()} machine data to Azure every 2 hours
                      </Text>
                    </div>
                    <Space>
                      {/* <Button
                        type={state.is_active ? "default" : "primary"}
                        danger={state.is_active}
                        icon={state.is_active ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                        onClick={() => handleToggleAzureUpload(machineType)}
                        loading={azureButtonLoading[machineType]}
                        style={{ fontWeight: '600', minWidth: '200px' }}
                      >
                        {state.is_active ? 'Stop Azure Upload' : 'Start Azure Upload'}
                      </Button> */}
                      <Button 
                        icon={<ReloadOutlined />} 
                        onClick={fetchAzureUploadStates}
                        loading={refreshing}
                      >
                        Refresh
                      </Button>
                    </Space>
                  </div>
                </Col>
                
                <Col span={24}>
                  <Table
                    dataSource={[
                      {
                        key: 'status',
                        label: 'Scheduler Status',
                        value: state.is_active ? 'Active' : 'Inactive',
                        type: 'tag',
                        color: state.is_active ? 'green' : 'red'
                      },
                      {
                        key: 'last_triggered',
                        label: 'Last Upload',
                        value: state.last_triggered ? new Date(state.last_triggered).toLocaleString() : 'Never',
                        type: 'text'
                      },
                      {
                        key: 'next_scheduled',
                        label: 'Next Scheduled Upload',
                        value: state.next_scheduled_time ? new Date(state.next_scheduled_time).toLocaleString() : 'Not scheduled',
                        type: 'text'
                      },
                      {
                        key: 'execution_status',
                        label: 'Last Execution Status',
                        value: state.last_execution_status || 'N/A',
                        type: 'tag',
                        color: state.last_execution_status === 'success' ? 'green' : 
                               state.last_execution_status === 'failed' ? 'red' : 'blue'
                      }
                    ]}
                    columns={[
                      {
                        title: 'Property',
                        dataIndex: 'label',
                        key: 'label',
                        width: '30%'
                      },
                      {
                        title: 'Value',
                        dataIndex: 'value',
                        key: 'value',
                        render: (value, record) => {
                          if (record.type === 'tag') {
                            return <Tag color={record.color}>{value}</Tag>
                          }
                          return <Text>{value}</Text>
                        }
                      }
                    ]}
                    pagination={false}
                    size="small"
                  />
                </Col>
              </Row>
            </Tabs.TabPane>
          )
        })}
      </Tabs>
    </Card>
  )

  // Get current storage data
  const storageUsage = getStorageUsage()
  const bucketInfo = getBucketInfo()
  const isConnected = getConnectionStatus()

  // Connection status component
  const ConnectionStatus = () => {
    if (loading) {
      return <Spin size="small" />
    }
    
    if (isConnected) {
      return (
        <Tag color="green" icon={<CheckCircleOutlined />}>
          Connected
        </Tag>
      )
    } else {
      return (
        <Tag color="red" icon={<CloseCircleOutlined />}>
          Disconnected
        </Tag>
      )
    }
  }

  return (
    <div className="p-6 min-h-screen" style={{ backgroundColor: '#f5f5f5' }}>
      <style>{cardStyles}</style>
      
      {/* Provider Selection and Actions */}
      <div className="mb-6 p-6 rounded-lg" style={{ backgroundColor: '#ffffff', border: '1px solid #e8e8e8', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <div className="flex justify-between items-center">
          <div>
            <div style={{ marginBottom: '8px' }}>
              <Text style={{ color: '#262626', fontSize: '14px', fontWeight: '500' }}>
                Storage Provider
            </Text>
          </div>
            <Select
              value={selectedProvider}
              onChange={handleProviderChange}
              style={{ width: '300px' }}
              size="large"
              placeholder="Select storage provider"
            >
              {providers.map(provider => (
                <Option key={provider.value} value={provider.value}>
                  {provider.label}
                </Option>
              ))}
            </Select>
            </div>
          <Space size="middle">
            <Button 
              type="primary"
              icon={<CheckCircleOutlined />} 
              onClick={handleConnectivityCheck}
              loading={refreshing}
              size="large"
            >
              Check Connectivity
            </Button>
            {/* <Button 
              icon={<InfoCircleOutlined />} 
              onClick={handleDetailsClick}
              size="large"
            >
              Details
            </Button> */}
          </Space>
        </div>
            </div>

      {/* Azure Upload Scheduler Section */}
      <AzureUploadSchedulerStatus />


      {/* Connectivity Drawer */}
      <Drawer
        title={
          <div className="flex items-center">
            <CheckCircleOutlined className="mr-2" />
            Connectivity Status
          </div>
        }
        placement="right"
        width={600}
        onClose={() => setConnectivityDrawerVisible(false)}
        open={connectivityDrawerVisible}
        extra={
          <Button 
            icon={<ReloadOutlined />} 
            onClick={handleConnectivityCheck}
            loading={refreshing}
          >
            Refresh
          </Button>
        }
      >
        {loading ? (
          <div className="flex justify-center items-center" style={{ height: '400px' }}>
            <Spin size="large" />
            <Text className="ml-3">Loading connectivity data...</Text>
          </div>
        ) : error ? (
          <div className="flex justify-center items-center" style={{ height: '400px' }}>
        <Alert
              message="Connection Error"
          description={error}
          type="error"
          showIcon
              style={{ width: '100%' }}
            />
          </div>
        ) : (
          <div className="space-y-6">
      {/* KPI Cards */}
          <Row gutter={[16, 16]}>
        <Col xs={24} sm={12}>
          <Card
            style={{
              backgroundColor: '#FAEED1', 
              border: '1px solid #FAEED1', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic 
              title="Storage Used" 
              value={storageUsage.total_size_gb} 
              suffix="GB"
              prefix={<DatabaseOutlined style={{ color: '#000000' }} />}
              valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
              titleStyle={{ color: '#000000', fontSize: '14px', fontWeight: '500', opacity: 0.8 }}
              formatter={(value) => value.toFixed(2)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12}>
          <Card
            style={{
              backgroundColor: '#DED0B6', 
              border: '1px solid #DED0B6', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic 
              title="Object Count" 
              value={storageUsage.object_count} 
              prefix={<CloudServerOutlined style={{ color: '#000000' }} />}
              valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
              titleStyle={{ color: '#000000', fontSize: '14px', fontWeight: '500', opacity: 0.8 }}
              formatter={(value) => value.toLocaleString()}
            />
          </Card>
        </Col>
      </Row>

          {/* Storage Information */}
          <Card 
            title={
              <div className="flex items-center">
                <HddOutlined className="mr-2" />
                Storage Information
              </div>
            }
            style={{ 
              backgroundColor: '#ffffff', 
              border: '1px solid #e8e8e8', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            headStyle={{ 
              backgroundColor: '#D9E6E8', 
              borderBottom: '1px solid #C5D5D8',
              borderRadius: '8px 8px 0 0',
              padding: '12px 16px'
            }}
            bodyStyle={{ padding: '16px' }}
          >
              <Table
                dataSource={[
                  {
                    key: 'provider',
                    label: 'Storage Provider',
                    value: selectedProvider.toUpperCase(),
                    type: 'tag',
                    color: 'blue'
                  },
                  {
                    key: 'connection',
                    label: 'Connection Status',
                    value: isConnected ? 'Connected' : 'Disconnected',
                    type: 'tag',
                    color: isConnected ? 'green' : 'red'
                  },
                  {
                    key: 'bucket',
                    label: selectedProvider === 'azure' ? 'Container Name' : 'Bucket Name',
                    value: bucketInfo?.bucket_name || bucketInfo?.container_name || 'N/A',
                    type: 'text'
                  },
                  {
                    key: 'status',
                    label: selectedProvider === 'azure' ? 'Container Status' : 'Bucket Status',
                    value: bucketInfo?.exists ? 'Active' : 'Not Found',
                    type: 'tag',
                    color: bucketInfo?.exists ? 'green' : 'red'
                  },
                  {
                    key: 'size',
                    label: 'Total Storage',
                    value: `${storageUsage.total_size_gb || 0} GB (${storageUsage.total_size_mb || 0} MB)`,
                    type: 'text'
                  },
                  {
                    key: 'objects',
                    label: 'Object Count',
                    value: (storageUsage.object_count || 0).toLocaleString(),
                    type: 'text'
                  },
                  {
                    key: 'bytes',
                    label: 'Total Bytes',
                    value: (storageUsage.total_size_bytes || 0).toLocaleString(),
                    type: 'text'
                  },
                  {
                    key: 'updated',
                    label: 'Last Updated',
                    value: lastUpdated ? new Date(lastUpdated).toLocaleString() : 'Never',
                    type: 'text'
                  }
                ]}
                columns={[
                  {
                    title: 'Property',
                    dataIndex: 'label',
                    key: 'label',
                    width: '40%',
                    render: (text) => (
                      <Text strong style={{ color: '#262626', fontSize: '13px' }}>
                        {text}
                      </Text>
                    )
                  },
                  {
                    title: 'Value',
                    dataIndex: 'value',
                    key: 'value',
                    width: '60%',
                    render: (value, record) => {
                      if (record.type === 'tag') {
                        return (
                          <Tag 
                            color={record.color} 
                            style={{ 
                              fontSize: '11px',
                              fontWeight: '500',
                              borderRadius: '4px',
                              padding: '2px 8px'
                            }}
                          >
                            {value}
                          </Tag>
                        )
                      }
                      return (
                        <Text style={{ fontSize: '13px', color: '#595959' }}>
                          {value}
                        </Text>
                      )
                    }
                  }
                ]}
                pagination={false}
                size="small"
              style={{ backgroundColor: '#ffffff' }}
                className="storage-info-table"
            />
          </Card>
        </div>
        )}
      </Drawer>

      {/* Details Drawer */}
      <Drawer
        title={
          <div className="flex items-center">
            <InfoCircleOutlined className="mr-2" />
            Storage Details
          </div>
        }
        placement="right"
        width={600}
        onClose={() => setDetailsDrawerVisible(false)}
        open={detailsDrawerVisible}
      >
        <div className="space-y-6">
          <Card 
            title="Azure Upload Scheduler Details"
            style={{
              backgroundColor: '#ffffff', 
              border: '1px solid #e8e8e8', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
          >
            <Tabs activeKey={activeTab} onChange={setActiveTab}>
              {['el', 'rfid', 'ivc'].map(machineType => {
                const state = azureUploadStates[machineType] || { is_active: false }
                return (
                  <Tabs.TabPane tab={machineType.toUpperCase()} key={machineType}>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <Title level={5} className="mb-0">
                            {machineType.toUpperCase()} Machine Azure Upload
                          </Title>
                          <Text type="secondary">
                            Automatically upload {machineType.toUpperCase()} machine data to Azure every 2 hours
                          </Text>
                        </div>
                        <Button
                          type={state.is_active ? "default" : "primary"}
                          danger={state.is_active}
                          icon={state.is_active ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                          onClick={() => handleToggleAzureUpload(machineType)}
                          size="small"
                        >
                          {state.is_active ? 'Stop' : 'Start'}
                        </Button>
                      </div>
                      
                      <Table
                        dataSource={[
                          {
                            key: 'status',
                            label: 'Scheduler Status',
                            value: state.is_active ? 'Active' : 'Inactive',
                            type: 'tag',
                            color: state.is_active ? 'green' : 'red'
                          },
                          {
                            key: 'last_triggered',
                            label: 'Last Upload',
                            value: state.last_triggered ? new Date(state.last_triggered).toLocaleString() : 'Never',
                            type: 'text'
                          },
                          {
                            key: 'next_scheduled',
                            label: 'Next Scheduled Upload',
                            value: state.next_scheduled_time ? new Date(state.next_scheduled_time).toLocaleString() : 'Not scheduled',
                            type: 'text'
                          },
                          {
                            key: 'execution_status',
                            label: 'Last Execution Status',
                            value: state.last_execution_status || 'N/A',
                            type: 'tag',
                            color: state.last_execution_status === 'success' ? 'green' : 
                                   state.last_execution_status === 'failed' ? 'red' : 'blue'
                          }
                        ]}
                        columns={[
                          {
                            title: 'Property',
                            dataIndex: 'label',
                            key: 'label',
                            width: '50%'
                          },
                          {
                            title: 'Value',
                            dataIndex: 'value',
                            key: 'value',
                            render: (value, record) => {
                              if (record.type === 'tag') {
                                return <Tag color={record.color}>{value}</Tag>
                              }
                              return <Text>{value}</Text>
                            }
                          }
                        ]}
                        pagination={false}
                        size="small"
              />
            </div>
                  </Tabs.TabPane>
                )
              })}
            </Tabs>
          </Card>
        </div>
      </Drawer>
    </div>
  )
}

export default StorageMonitor