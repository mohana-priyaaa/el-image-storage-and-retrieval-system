import React, { useState, useEffect } from 'react'
import { Card, Button, Select, Typography, Space, DatePicker, message, Spin, Alert, Input } from 'antd'
import { DownloadOutlined, CheckCircleOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import useMDBStore from '../stores/mdbStore'

const { Title, Text } = Typography
const { Option } = Select
const { RangePicker } = DatePicker

const MBDDataManagement = () => {
  const [selectedDateRange, setSelectedDateRange] = useState([
    dayjs().subtract(7, 'days'),
    dayjs()
  ])
  const [selectedMachine, setSelectedMachine] = useState(null)
  const [moduleId, setModuleId] = useState('')
  const [inlineError, setInlineError] = useState(null)

  const { 
    machineOptions, 
    loadingOptions, 
    downloadLoading, 
    error,
    lastDownloadInfo,
    fetchMachineOptions, 
    downloadMDBData, 
    clearError 
  } = useMDBStore()

  // Fetch machine options from store
  useEffect(() => {
    fetchMachineOptions()
  }, [fetchMachineOptions])

  const handleRefresh = async () => {
    setInlineError(null)
    const result = await fetchMachineOptions()
    if (result.success) {
      message.success('Machine options refreshed successfully')
    } else {
      message.error('Failed to refresh machine options')
    }
  }

  const handleDownload = async () => {
    // Clear any previous inline error
    setInlineError(null)
    if (!selectedMachine) {
      message.error('Please select a machine')
      return
    }

    if (!selectedDateRange || selectedDateRange.length !== 2) {
      message.error('Please select a date range')
      return
    }

    const [startDate, endDate] = selectedDateRange
    const params = {
      machine_db: selectedMachine,
      start_date: startDate.format('YYYY-MM-DD'),
      end_date: endDate.format('YYYY-MM-DD'),
      module_id: moduleId?.trim() || undefined
    }

    const result = await downloadMDBData(params)
    
    if (result.success) {
      const { rowCount, fileName } = result.data
      message.success(`✅ Download successful! ${rowCount.toLocaleString()} rows exported to ${fileName}`)
    } else {
      if (result.error?.includes('No data found')) {
        setInlineError('No data found for the selected date range')
      } else if (result.error?.includes('Database configuration not found')) {
        setInlineError('Database configuration not found for the selected machine')
      } else {
        setInlineError(result.error || 'Failed to download data')
      }
    }
  }

  return (
    <div className="p-6 min-h-screen" style={{ backgroundColor: '#f5f5f5' }}>
      <div style={{ marginBottom: '24px' }}>
        <div style={{ 
          backgroundColor: '#ffffff', 
          padding: '16px 20px', 
          borderRadius: '8px',
          border: '1px solid #e8e8e8',
          marginBottom: '16px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <Title level={2} style={{ margin: 0, color: '#000000' }}>
                <DownloadOutlined className="mr-2" />
                MDB Data Management
              </Title>
              <Text type="secondary" style={{ fontSize: '16px', color: '#666666' }}>
                Export and download MDB data with custom filters
              </Text>
            </div>
            <Button 
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
              loading={loadingOptions}
              style={{ 
                backgroundColor: '#f0f0f0',
                borderColor: '#d9d9d9',
                color: '#595959'
              }}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>
      
      <Card 
        title="Data Export"
        style={{
          backgroundColor: '#ffffff', 
          border: '1px solid #e8e8e8', 
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
        }}
        headStyle={{ 
          backgroundColor: '#E6F7FF', 
          borderBottom: '1px solid #e8e8e8',
          borderRadius: '8px 8px 0 0',
          padding: '16px 20px',
          color: '#1890ff'
        }}
        bodyStyle={{ padding: '20px' }}
      >
        <Spin spinning={loadingOptions}>
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <label className="block text-sm font-medium mb-2" style={{ color: '#262626', fontWeight: '500' }}>Machine Database</label>
                <Select
                  placeholder="Select Machine Database"
                  value={selectedMachine}
                  onChange={setSelectedMachine}
                  style={{ width: '100%' }}
                  allowClear
                  loading={loadingOptions}
                >
                  {machineOptions.map(machine => (
                    <Option key={machine.value} value={machine.value}>
                      {machine.label} ({machine.default_table})
                    </Option>
                  ))}
                </Select>
              </div>

              <div style={{ flex: 1, minWidth: '200px' }}>
                <label className="block text-sm font-medium mb-2" style={{ color: '#262626', fontWeight: '500' }}>Date Range</label>
                <RangePicker
                  value={selectedDateRange}
                  onChange={setSelectedDateRange}
                  style={{ width: '100%' }}
                  format="YYYY-MM-DD"
                  placeholder={['Start Date', 'End Date']}
                />
              </div>

              <div style={{ flex: 1, minWidth: '200px' }}>
                <label className="block text-sm font-medium mb-2" style={{ color: '#262626', fontWeight: '500' }}>Module ID (Optional)</label>
                <Input
                  placeholder="Enter Module ID"
                  value={moduleId}
                  onChange={(e) => setModuleId(e.target.value)}
                  allowClear
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <Button 
              type="primary" 
              icon={<DownloadOutlined />}
              onClick={handleDownload}
              size="large"
              style={{ width: '100%' }}
              loading={downloadLoading}
              disabled={!selectedMachine || !selectedDateRange || selectedDateRange.length !== 2}
            >
              Download CSV Data
            </Button>
            {inlineError && (
              <Alert 
                type="error" 
                showIcon 
                closable 
                onClose={() => setInlineError(null)}
                style={{ marginTop: 12 }}
                message={inlineError}
              />
            )}
          </Space>
        </Spin>
      </Card>

      {/* Success Info Card */}
      {lastDownloadInfo && (
        <Card 
          style={{
            backgroundColor: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: '8px',
            marginTop: '16px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
          }}
          bodyStyle={{ padding: '16px' }}
        >
          <Space align="center">
            <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '20px' }} />
            <div>
              <Text strong style={{ color: '#52c41a' }}>
                Last Download Successful
              </Text>
              <br />
              <Text type="secondary">
                {lastDownloadInfo.rowCount.toLocaleString()} rows exported from {lastDownloadInfo.machine_db} 
                ({dayjs(lastDownloadInfo.start_date).format('MMM DD')} - {dayjs(lastDownloadInfo.end_date).format('MMM DD, YYYY')})
                {lastDownloadInfo.module_id && ` • Module ID: ${lastDownloadInfo.module_id}`}
              </Text>
              <br />
              <Text type="secondary" style={{ fontSize: '12px' }}>
                File: {lastDownloadInfo.fileName} • Downloaded at {dayjs(lastDownloadInfo.timestamp).format('HH:mm:ss')}
              </Text>
            </div>
          </Space>
        </Card>
      )}

      {/* 
      // COMMENTED OUT ORIGINAL CODE
      
      const [loading, setLoading] = useState(false)
      const [selectedAction, setSelectedAction] = useState('upload')

      // Mock data
      const mockData = [
        { id: 1, fileName: 'MDB_Data_Batch_001.zip', size: '45.2 MB', uploadDate: '2024-01-09', status: 'processed', records: 15000 },
        { id: 2, fileName: 'MDB_Data_Batch_002.zip', size: '38.7 MB', uploadDate: '2024-01-08', status: 'processing', records: 12000 },
        { id: 3, fileName: 'MDB_Data_Batch_003.zip', size: '52.1 MB', uploadDate: '2024-01-07', status: 'processed', records: 18000 },
      ]

      const columns = [
        { title: 'File Name', dataIndex: 'fileName', key: 'fileName' },
        { title: 'Size', dataIndex: 'size', key: 'size' },
        { title: 'Upload Date', dataIndex: 'uploadDate', key: 'uploadDate' },
        { title: 'Records', dataIndex: 'records', key: 'records' },
        {
          title: 'Status',
          dataIndex: 'status',
          key: 'status',
          render: (status) => (
            <span className={status === 'processed' ? 'text-green-600' : 'text-orange-600'}>
              {status.toUpperCase()}
            </span>
          ),
        },
        {
          title: 'Actions',
          key: 'actions',
          render: (_, record) => (
            <Space>
              <Button type="link" icon={<DownloadOutlined />}>Download</Button>
              <Button type="link" danger icon={<DeleteOutlined />}>Delete</Button>
            </Space>
          ),
        },
      ]

      const uploadProps = {
        name: 'file',
        multiple: true,
        action: '/api/mdb-data/upload',
        onChange(info) {
          const { status } = info.file
          if (status === 'done') {
            message.success(`${info.file.name} file uploaded successfully.`)
          } else if (status === 'error') {
            message.error(`${info.file.name} file upload failed.`)
          }
        },
      }

      // Statistics
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Total Files"
              value={mockData.length}
              prefix={<FileOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Total Size"
              value="136.0"
              suffix="MB"
              prefix={<DatabaseOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Total Records"
              value={45000}
              prefix={<DatabaseOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Processing"
              value={1}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Data Operations">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                <Text strong>Select Action:</Text>
                <Select
                  value={selectedAction}
                  onChange={setSelectedAction}
                  style={{ width: '100%', marginTop: 8 }}
                >
                  <Option value="upload">Upload Data</Option>
                  <Option value="process">Process Data</Option>
                  <Option value="export">Export Data</Option>
                  <Option value="cleanup">Cleanup Old Data</Option>
                </Select>
              </div>

              {selectedAction === 'upload' && (
                <div>
                  <Text>Upload MDB data files:</Text>
                  <Upload.Dragger {...uploadProps} className="mt-2">
                    <p className="ant-upload-drag-icon">
                      <UploadOutlined />
                    </p>
                    <p className="ant-upload-text">Click or drag files to upload</p>
                    <p className="ant-upload-hint">
                      Support for .zip, .csv, and .json files
                    </p>
                  </Upload.Dragger>
                </div>
              )}

              {selectedAction === 'process' && (
                <div>
                  <Text>Process uploaded data files:</Text>
                  <Button type="primary" block className="mt-2" loading={loading}>
                    Start Processing
                  </Button>
                  <Progress percent={30} className="mt-2" />
                </div>
              )}

              {selectedAction === 'export' && (
                <div>
                  <Text>Export processed data:</Text>
                  <Space direction="vertical" style={{ width: '100%' }} className="mt-2">
                    <Button block>Export as CSV</Button>
                    <Button block>Export as JSON</Button>
                    <Button block>Export as Excel</Button>
                  </Space>
                </div>
              )}

              {selectedAction === 'cleanup' && (
                <div>
                  <Text>Cleanup old data files:</Text>
                  <Button danger block className="mt-2">
                    Delete Files Older Than 30 Days
                  </Button>
                </div>
              )}
            </Space>
          </Card>
        </Col>
        
        <Col xs={24} lg={16}>
          <Card title="Data Files">
            <Table
              columns={columns}
              dataSource={mockData}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </Col>
      </Row>
      */}
    </div>
  )
}

export default MBDDataManagement
