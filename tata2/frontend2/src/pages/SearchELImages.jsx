import React, { useState, useEffect } from 'react'
import { Card, Button, Table, Typography, Space, Row, Col, Tabs, Upload, message, Radio, Divider, Switch, Tooltip, Input, Modal, Tag, Select } from 'antd'
import { UploadOutlined, ReloadOutlined, InboxOutlined, SearchOutlined, CloseCircleFilled, DownloadOutlined, EyeOutlined, CloudDownloadOutlined } from '@ant-design/icons'
import * as XLSX from 'xlsx'
import useDataStore from '../stores/dataStore'
import { API_BASE_URL } from '../config/api'

const ViewELImageSyncStatus = () => {
  const [dataSource, setDataSource] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [refreshIntervalId, setRefreshIntervalId] = useState(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [pageSize, setPageSize] = useState(10)

  const fetchData = async (forceRefresh = false) => {
    try {
      console.log('Fetching EL sync status data...', forceRefresh ? '(force refresh)' : '')
      setLoading(true)
      setError(null)
      
      // Add cache-busting parameter for force refresh
      const url = forceRefresh 
        ? `${API_BASE_URL}/machine-sync-status/el/?_t=${Date.now()}`
        : `${API_BASE_URL}/machine-sync-status/el/`
      
      const res = await fetch(url)
      const data = await res.json()

      const formatted = (Array.isArray(data) ? data : []).map((item, index) => ({
        key: String(index + 1),
        machine: item.machine_name,
        lastcopiedon: item.cycle_end_time,
        status: item.status,
        error_message: item.error_message,
        valid_ids_copied: item.valid_ids_copied,
        total_ids_found: item.total_ids_found,
        total_files_in_source: item.total_files_in_source,
        total_unique_ids: item.total_unique_ids,
        already_copied_ids: item.already_copied_ids,
        new_ids_to_copy: item.new_ids_to_copy,
        newly_copied_ids: item.newly_copied_ids,
        failed_count: item.failed_count,
      }))

      setDataSource(formatted)
      setLastUpdated(new Date())
    } catch (err) {
      console.error('Error fetching EL sync status:', err)
      setError('Failed to load sync status')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (autoRefresh) {
      const id = setInterval(fetchData, 30000)
      setRefreshIntervalId(id)
      return () => clearInterval(id)
    }
    if (refreshIntervalId) {
      clearInterval(refreshIntervalId)
      setRefreshIntervalId(null)
    }
  }, [autoRefresh, refreshIntervalId])

  const filteredData = dataSource.filter((row) => {
    const matchesQuery = (row.machine || '').toLowerCase().includes(query.trim().toLowerCase())
    const matchesStatus = statusFilter === 'all' || row.status === statusFilter
    return matchesQuery && matchesStatus
  })

  // Calculate summary counts
  const summaryCounts = dataSource.reduce((acc, row) => {
    switch (row.status) {
      case 'copied':
        acc.successful++
        break
      case 'skipped':
        acc.inactive++
        break
      case 'connection_failed':
      case 'copy_failed':
      case 'error':
        acc.failed++
        break
      default:
        acc.unknown++
    }
    return acc
  }, { successful: 0, inactive: 0, failed: 0, unknown: 0 })

  const columns = [
    { 
      title: 'Machine Name', 
      dataIndex: 'machine', 
      key: 'machine',
      width: '25%',
      render: (text) => (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          fontWeight: 500,
          color: '#1f2937',
          fontSize: '13px'
        }}>
          <div style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            backgroundColor: '#10b981',
            marginRight: 6
          }} />
          {text}
        </div>
      )
    },
    { 
      title: 'Last Sync', 
      dataIndex: 'lastcopiedon', 
      key: 'lastcopiedon',
      width: '15%',
      render: (text) => {
        if (!text) return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '12px' }}>Never</span>
        
        const date = new Date(text)
        return (
          <div style={{ 
            fontSize: '12px', 
            color: '#374151'
          }}>
            {date.toLocaleDateString()} <span style={{ fontWeight: 'bold', color: '#1f2937' }}>{date.toLocaleTimeString()}</span>
          </div>
        )
      }
    },
    { 
      title: 'Copy Status', 
      dataIndex: 'status', 
      key: 'status',
      width: '12%',
      render: (status, record) => {
        if (!status) return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '11px' }}>No Status</span>
        
        let statusColor = '#10b981' // green
        let statusText = 'Success'
        
        switch (status) {
          case 'copied':
            statusColor = '#10b981'
            statusText = 'Success'
            break
          case 'connection_failed':
            statusColor = '#ef4444'
            statusText = 'Connection Failed'
            break
          case 'copy_failed':
            statusColor = '#f59e0b'
            statusText = 'Copy Failed'
            break
          case 'error':
            statusColor = '#ef4444'
            statusText = 'Error'
            break
          case 'skipped':
            statusColor = '#6b7280'
            statusText = 'Inactive'
            break
          default:
            statusColor = '#6b7280'
            statusText = status
        }
        
        return (
          <div style={{
            padding: '2px 6px',
            borderRadius: '8px',
            backgroundColor: `${statusColor}15`,
            color: statusColor,
            fontSize: '10px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.3px'
          }}>
            {statusText}
          </div>
        )
      }
    },
    { 
      title: 'IDs Copied', 
      dataIndex: 'valid_ids_copied', 
      key: 'valid_ids_copied',
      width: '10%',
      render: (count) => {
        if (count === null || count === undefined) {
          return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '12px' }}>-</span>
        }
        return (
          <div style={{ 
            fontSize: '12px', 
            color: '#10b981',
            fontWeight: 600
          }}>
            {count.toLocaleString()}
          </div>
        )
      }
    },
    { 
      title: 'Total IDs', 
      dataIndex: 'total_ids_found', 
      key: 'total_ids_found',
      width: '10%',
      render: (count) => {
        if (count === null || count === undefined) {
          return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '12px' }}>-</span>
        }
        return (
          <div style={{ 
            fontSize: '12px', 
            color: '#374151',
            fontWeight: 500
          }}>
            {count.toLocaleString()}
          </div>
        )
      }
    },
    { 
      title: 'New IDs', 
      dataIndex: 'new_ids_to_copy', 
      key: 'new_ids_to_copy',
      width: '10%',
      render: (count) => {
        if (count === null || count === undefined) {
          return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '12px' }}>-</span>
        }
        return (
          <div style={{ 
            fontSize: '12px', 
            color: '#3b82f6',
            fontWeight: 600
          }}>
            {count.toLocaleString()}
          </div>
        )
      }
    },
    { 
      title: 'Failed', 
      dataIndex: 'failed_count', 
      key: 'failed_count',
      width: '8%',
      render: (count) => {
        if (count === null || count === undefined || count === 0) {
          return <span style={{ color: '#9ca3af', fontStyle: 'italic', fontSize: '12px' }}>-</span>
        }
        return (
          <div style={{ 
            fontSize: '12px', 
            color: '#ef4444',
            fontWeight: 600
          }}>
            {count.toLocaleString()}
          </div>
        )
      }
    },
  ]

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 4,
            height: 24,
            backgroundColor: '#3b82f6',
            borderRadius: '2px'
          }} />
          <Typography.Text strong style={{ color: '#111827', fontSize: '16px' }}>
            EL Images - Sync Status
          </Typography.Text>
        </div>
      }
      headStyle={{ 
        backgroundColor: '#f8fafc', 
        borderBottom: '1px solid #e2e8f0',
        padding: '16px 24px'
      }}
      bodyStyle={{ padding: 0 }}
      extra={
        <Space>
          <div style={{
            padding: '6px 12px',
            backgroundColor: '#f1f5f9',
            borderRadius: '8px',
            border: '1px solid #e2e8f0'
          }}>
            <Typography.Text style={{ 
              color: '#64748b', 
              fontSize: '13px',
              fontWeight: 500
            }}>
              {dataSource.length} Machines
            </Typography.Text>
          </div>
          <Button 
            icon={<ReloadOutlined />} 
            onClick={() => fetchData(true)}
            style={{
              backgroundColor: '#3b82f6',
              borderColor: '#3b82f6',
              color: 'white',
              fontWeight: 500
            }}
          >
            Refresh
          </Button>
        </Space>
      }
      style={{
        borderRadius: '12px',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        border: '1px solid #e2e8f0'
      }}
    >
      {error && (
        <div style={{
          padding: '12px 24px',
          backgroundColor: '#fef2f2',
          borderBottom: '1px solid #fecaca',
          color: '#dc2626',
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}
      
      {/* Summary Cards */}
      <div style={{ padding: '16px 24px', borderBottom: '1px solid #f1f5f9' }}>
        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div style={{
            flex: '1',
            minWidth: '120px',
            padding: '12px 16px',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#16a34a', marginBottom: '4px' }}>
              {summaryCounts.successful}
            </div>
            <div style={{ fontSize: '12px', color: '#15803d', fontWeight: '500' }}>
              Successful
            </div>
          </div>
          
          <div style={{
            flex: '1',
            minWidth: '120px',
            padding: '12px 16px',
            backgroundColor: '#fef3c7',
            border: '1px solid #fde68a',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#d97706', marginBottom: '4px' }}>
              {summaryCounts.inactive}
            </div>
            <div style={{ fontSize: '12px', color: '#b45309', fontWeight: '500' }}>
              Inactive
            </div>
          </div>
          
          <div style={{
            flex: '1',
            minWidth: '120px',
            padding: '12px 16px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#dc2626', marginBottom: '4px' }}>
              {summaryCounts.failed}
            </div>
            <div style={{ fontSize: '12px', color: '#b91c1c', fontWeight: '500' }}>
              Failed
            </div>
          </div>
          
          <div style={{
            flex: '1',
            minWidth: '120px',
            padding: '12px 16px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#475569', marginBottom: '4px' }}>
              {dataSource.length}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
              Total
            </div>
          </div>
        </div>
      </div>
      
      <div style={{ padding: '16px 24px', borderBottom: '1px solid #f1f5f9' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Input
            allowClear
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by machine name..."
            prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
            style={{ 
              maxWidth: 300,
              borderRadius: '8px',
              border: '1px solid #d1d5db'
            }}
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="Filter by status"
            style={{ minWidth: 160 }}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'copied', label: 'Success' },
              { value: 'connection_failed', label: 'Connection Failed' },
              { value: 'copy_failed', label: 'Copy Failed' },
              { value: 'error', label: 'Error' },
              { value: 'skipped', label: 'Inactive' }
            ]}
          />
        </div>
      </div>
      
      <Table
        dataSource={filteredData}
        columns={columns}
        loading={loading}
        size="small"
        pagination={{
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50', '100'],
          onShowSizeChange: (_, size) => setPageSize(size),
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} machines`,
          style: { padding: '12px 16px' }
        }}
        rowKey="key"
        scroll={{ x: true }}
        style={{
          backgroundColor: 'white'
        }}
        rowClassName={(record, index) => 
          index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
        }
        locale={{
          emptyText: (
            <div style={{ 
              padding: '48px 24px', 
              textAlign: 'center',
              color: '#6b7280'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
              <Typography.Text style={{ 
                color: '#6b7280', 
                fontSize: '16px',
                display: 'block',
                marginBottom: '8px'
              }}>
                No sync data available
              </Typography.Text>
              <Button 
                onClick={() => fetchData(true)} 
                icon={<ReloadOutlined />}
                style={{
                  backgroundColor: '#3b82f6',
                  borderColor: '#3b82f6',
                  color: 'white'
                }}
              >
                Reload Data
              </Button>
            </div>
          ),
        }}
      />
      
      <style jsx>{`
        .table-row-light {
          background-color: #ffffff;
        }
        .table-row-dark {
          background-color: #f8fafc;
        }
        .table-row-light:hover,
        .table-row-dark:hover {
          background-color: #f1f5f9 !important;
        }
        .ant-table-thead > tr > th {
          background-color: #f8fafc !important;
          border-bottom: 1px solid #e2e8f0 !important;
          color: #374151 !important;
          font-weight: 600 !important;
          font-size: 13px !important;
          text-transform: uppercase !important;
          letter-spacing: 0.5px !important;
        }
        .ant-table-tbody > tr > td {
          border-bottom: 1px solid #f1f5f9 !important;
          padding: 8px 12px !important;
        }
      `}</style>
    </Card>
  )
}

const UploadExcelFile = () => {
  const [fileList, setFileList] = useState([])
  const [isSingleSearchOpen, setIsSingleSearchOpen] = useState(false)
  const [serialId, setSerialId] = useState('')
  const [extractedIds, setExtractedIds] = useState([])
  const [fetchFrom, setFetchFrom] = useState(null)
  const [searchType, setSearchType] = useState('typewise')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiResponse, setApiResponse] = useState(null)
  const [isDownloadingZip, setIsDownloadingZip] = useState(false)
  const [isDownloadingToNetwork, setIsDownloadingToNetwork] = useState(false)
  const [viewModalVisible, setViewModalVisible] = useState(false)
  const [viewingFile, setViewingFile] = useState(null)
  
  // Add machine selection state
  const [elMachines, setElMachines] = useState([])
  const [selectedMachine, setSelectedMachine] = useState(null)
  const [loadingMachines, setLoadingMachines] = useState(false)
  
  // Pagination state for search results table
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  
  const { trackActivity, trackDownload } = useDataStore()

  // Fetch EL machines on component mount
  useEffect(() => {
    const fetchELMachines = async () => {
      setLoadingMachines(true)
      try {
        const response = await fetch(`${API_BASE_URL}/api/machineconfigure/el`)
        const data = await response.json()
        // Filter only active machines
        const activeMachines = data.filter(m => m.is_active)
        setElMachines(activeMachines)
      } catch (err) {
        console.error('Failed to fetch EL machines:', err)
        message.error('Failed to load EL machines')
      } finally {
        setLoadingMachines(false)
      }
    }
    
    fetchELMachines()
  }, [])

  // Reset pagination when new search results arrive
  useEffect(() => {
    if (apiResponse) {
      setCurrentPage(1)
    }
  }, [apiResponse])

  const handleSingleSearch = () => setIsSingleSearchOpen(true)

  const handleOk = async () => {
    if (!serialId.trim()) {
      message.error('Please enter a Serial ID')
      return
    }

    try {
      const filterParam = getFilterParam()
      let url = `${API_BASE_URL}/api/metadata/get-image/${serialId.trim()}`
      const params = new URLSearchParams()
      
      if (filterParam) {
        params.append('filter', filterParam)
      }
      
      if (selectedMachine) {
        params.append('machine', selectedMachine)
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`
      }
      
      const response = await fetch(url)
      
      if (!response.ok) {
        throw new Error('API request failed')
      }

      const data = await response.json()
      
      if (data.available_count > 0) {
        message.success(`Found ${data.available_count} image(s) for ID: ${serialId}`)
        setApiResponse({
          requested_count: 1,
          available_count: data.available_count,
          missing_count: data.available_count > 0 ? 0 : 1,
          available_ids: data.available_ids,
          missing_ids: data.available_count > 0 ? [] : [serialId],
          records: data.records
        })
      } else {
        message.warning(`No images found for ID: ${serialId}`)
        setApiResponse({
          requested_count: 1,
          available_count: 0,
          missing_count: 1,
          available_ids: [],
          missing_ids: [serialId],
          records: []
        })
      }
      
      // Track search activity
      trackActivity({
        type: 'search',
        searchType: 'EL Images',
        query: `Single search: ${serialId}`,
        extractedIds: [serialId],
        results: data.available_count || 0
      })
      
    } catch (err) {
      message.error('Failed to search for image')
      console.error(err)
    } finally {
      setIsSingleSearchOpen(false)
      setSerialId('')
    }
  }

  const handleCancel = () => setIsSingleSearchOpen(false)

  const handleViewFile = (record) => {
    // Extract file ID more robustly - get everything before the last underscore and date
    const fileName = record.file_name
    const parts = fileName.split('_')
    
    // For files like "A50340B_Z_101025_114354.jpg", we want "A50340B_Z"
    // Try different patterns to extract the base ID
    let fileId
    if (parts.length >= 2) {
      // Take first two parts (e.g., "A50340B" + "Z")
      fileId = parts[0] + '_' + parts[1]
    } else {
      // Fallback: take everything before the extension
      fileId = fileName.split('.')[0]
    }
    
    const viewUrl = `${API_BASE_URL}/api/metadata/view-file/${fileId}?file_type=image`
    setViewingFile({
      name: record.file_name,
      url: viewUrl,
      type: 'image'
    })
    setViewModalVisible(true)
  }

  const handleCloseViewModal = () => {
    setViewModalVisible(false)
    setViewingFile(null)
  }

  const handleFileUpload = (file) => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 })
        
        // Extract first column values (skip empty rows)
        const ids = jsonData
          .map(row => row[0])
          .filter(val => val && String(val).trim() !== '')
        
        setExtractedIds(ids)
        setFileList([file])
        message.success(`Extracted ${ids.length} IDs from Excel file`)
      } catch (err) {
        message.error('Failed to parse Excel file')
        console.error(err)
      }
    }
    
    reader.readAsArrayBuffer(file)
    return false // Prevent default upload
  }

  const uploadProps = {
    name: 'file',
    beforeUpload: handleFileUpload,
    fileList,
    onRemove: () => {
      setFileList([])
      setExtractedIds([])
      setApiResponse(null)
    },
    accept: '.xls,.xlsx',
    maxCount: 1,
  }

  const getFilterParam = () => {
    if (fetchFrom === 'any' || fetchFrom === 'after') return null
    if (fetchFrom === 'pre') return 'pre'
    if (fetchFrom === 'post') return 'post'
    if (fetchFrom === 'bad') return 'bad'
    return null
  }

  const handleSubmit = async () => {
    if (extractedIds.length === 0) {
      message.error('No IDs extracted from file')
      return
    }

    setIsSubmitting(true)
    setApiResponse(null)

    try {
      const filterParam = getFilterParam()
      let url = `${API_BASE_URL}/api/metadata/check-images`
      const params = new URLSearchParams()
      
      if (filterParam) {
        params.append('filter', filterParam)
      }
      
      if (selectedMachine) {
        params.append('machine', selectedMachine)
      }
      
      if (params.toString()) {
        url += `?${params.toString()}`
      }
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(extractedIds),
      })

      if (!response.ok) {
        throw new Error('API request failed')
      }

      const data = await response.json()
      setApiResponse(data)
      
        // Track search activity
        trackActivity({
          type: 'search',
          searchType: 'EL Images',
          query: `Batch search (${extractedIds.length} IDs)`,
          extractedIds: extractedIds,
          results: data.available_count || 0
        })
      
      message.success('Images checked successfully')
    } catch (err) {
      message.error('Failed to check images')
      console.error(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const downloadExcel = (type) => {
    if (!apiResponse) return

    const data = type === 'available' 
      ? apiResponse.available_ids 
      : apiResponse.missing_ids

    const ws = XLSX.utils.aoa_to_sheet(data.map(id => [id]))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, type === 'available' ? 'Available' : 'Missing')
    XLSX.writeFile(wb, `${type}_images.xlsx`)
    message.success(`Downloaded ${type} images list`)
  }

  const downloadZipImages = async () => {
    if (!apiResponse || !apiResponse.records || apiResponse.records.length === 0) {
      message.error('No images to download')
      return
    }

    setIsDownloadingZip(true)
    message.loading('Downloading images...', 0)

    try {
      const JSZip = (await import('jszip')).default
      const zip = new JSZip()

      // Download all images
      const downloadPromises = apiResponse.records.map(async (record, index) => {
        try {
          const response = await fetch(record.storage_path)
          if (!response.ok) throw new Error(`Failed to fetch ${record.file_name}`)
          const blob = await response.blob()
          zip.file(record.file_name, blob)
        } catch (err) {
          console.error(`Failed to download ${record.file_name}:`, err)
        }
      })

      await Promise.all(downloadPromises)

      // Generate and download zip
      const content = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(content)
      const a = document.createElement('a')
      a.href = url
      a.download = `el_images_${new Date().getTime()}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      message.destroy()
      message.success('Images downloaded successfully')
      
        // Track download activity
        trackDownload({
          fileName: `el_images_${new Date().getTime()}.zip`,
          fileSize: `${Math.round(content.size / 1024 / 1024 * 100) / 100} MB`,
          searchType: 'EL Images',
          extractedIds: extractedIds,
          downloadUrl: '/api/download/el-images'
        })
    } catch (err) {
      message.destroy()
      message.error('Failed to download images')
      console.error(err)
    } finally {
      setIsDownloadingZip(false)
    }
  }

  const downloadToNetworkShare = async () => {
    if (!apiResponse || !apiResponse.records || apiResponse.records.length === 0) {
      message.error('No files to download')
      return
    }

    setIsDownloadingToNetwork(true)
    message.loading('Downloading to network share...', 0)

    try {
      const response = await fetch(`${API_BASE_URL}/api/network-share/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          file_ids: apiResponse.records.map(record => record.file_name),
          search_type: 'el'
        })
      })

      const result = await response.json()
      
      if (result.success) {
        message.destroy()
        message.success(`Files downloaded to network share!`)
        message.info(`Location: ${result.network_folder}`)
        if (result.zip_path) {
          message.info(`Zip file created: ${result.zip_path}`)
        }
        
        // Track download activity
        // Extract folder name from network_folder path (format: search_type_user_timestamp)
        const folderName = result.network_folder.split(/[/\\]/).pop() || result.network_folder
        trackDownload({
          fileName: result.zip_path || 'Network Share Download',
          fileSize: `${result.downloaded_count} files`,
          searchType: 'Network Share',
          extractedIds: extractedIds,
          downloadUrl: `network_folder:${folderName}` // Store network folder name
        })
      } else {
        message.destroy()
        message.error(`Download failed: ${result.error}`)
      }
    } catch (err) {
      message.destroy()
      message.error('Failed to download to network share')
      console.error(err)
    } finally {
      setIsDownloadingToNetwork(false)
    }
  }

  const isSubmitDisabled = extractedIds.length === 0 || !fetchFrom

  return (
    <>
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography.Text strong style={{ color: '#111827' }}>
              Upload & Generate Reports
            </Typography.Text>
            <Button type="primary" size="small" onClick={handleSingleSearch}>
              Single Search
            </Button>
          </div>
        }
        headStyle={{ backgroundColor: '#f5f7fa', borderBottom: '1px solid #e5e7eb' }}
        bordered
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Card size="small">
            <Space size="large" align="center" wrap>
              <Space direction="vertical" style={{ width: 360, maxWidth: '100%' }}>
                <Typography.Text strong>Upload Excel File:</Typography.Text>
                <Upload.Dragger {...uploadProps} multiple={false}>
                  <p className="ant-upload-drag-icon">
                    <InboxOutlined />
                  </p>
                  <p className="ant-upload-text">Click or drag file to this area to upload</p>
                  <p className="ant-upload-hint">Only .xls or .xlsx. Max 10MB.</p>
                </Upload.Dragger>
                {extractedIds.length > 0 && (
                  <Typography.Text type="success">
                    ✓ Extracted {extractedIds.length} IDs
                  </Typography.Text>
                )}
              </Space>
              <Divider type="vertical" />
              <Space>
                <Typography.Text strong>Search Type:</Typography.Text>
                <Radio.Group 
                  value={searchType} 
                  onChange={(e) => {
                    setSearchType(e.target.value)
                    // Clear machine selection when switching to typewise
                    if (e.target.value === 'typewise') {
                      setSelectedMachine(null)
                    }
                  }}
                >
                  <Radio.Button value="typewise">Type Wise</Radio.Button>
                  <Radio.Button value="machinewise">Machine Wise</Radio.Button>
                </Radio.Group>
              </Space>
              {searchType === 'machinewise' && (
                <>
                  <Divider type="vertical" />
                  <Space direction="vertical">
                    <Typography.Text strong>Select EL Machine:</Typography.Text>
                    <Select
                      placeholder="Select machine (optional)"
                      value={selectedMachine}
                      onChange={setSelectedMachine}
                      loading={loadingMachines}
                      allowClear
                      style={{ width: 360 }}
                      options={elMachines.map(machine => ({
                        value: machine.machine_name,
                        label: machine.machine_name,
                        key: machine.id
                      }))}
                    />
                  </Space>
                </>
              )}
              <Divider type="vertical" />
              <Space>
                <Typography.Text strong>Fetch From:</Typography.Text>
                <Radio.Group value={fetchFrom} onChange={(e) => setFetchFrom(e.target.value)}>
                  <Radio.Button value="any">Any(Pre/Post)</Radio.Button>
                  <Radio.Button value="pre">Pre/Before</Radio.Button>
                  <Radio.Button value="after">After Trim/Before Frame</Radio.Button>
                  <Radio.Button value="post">Post/After</Radio.Button>
                  <Radio.Button value="bad">Bad Image</Radio.Button>
                </Radio.Group>
              </Space>
            </Space>
            <Divider />
            <Button 
              type="primary" 
              size="large" 
              onClick={handleSubmit}
              disabled={isSubmitDisabled}
              loading={isSubmitting}
              block
            >
              Submit & Check Images
            </Button>
          </Card>

          {apiResponse && (
            <Card size="small" style={{ backgroundColor: '#f9fafb' }}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Typography.Text>
                  <strong>Results:</strong> Requested: {apiResponse.requested_count} | 
                  Available: {apiResponse.available_count} | 
                  Missing: {apiResponse.missing_count}
                </Typography.Text>
                {apiResponse.filter_applied && (
                  <Typography.Text type="secondary">
                    Filter: {apiResponse.filter_applied}
                  </Typography.Text>
                )}
              </Space>
            </Card>
          )}

          {apiResponse && apiResponse.records && apiResponse.records.length > 0 && (
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <EyeOutlined />
                  <span>Search Results - Available Files</span>
                  {apiResponse.requested_count === 1 && (
                    <Tag color="blue" style={{ marginLeft: 'auto', fontSize: '14px', padding: '4px 12px' }}>
                      ID: {apiResponse.available_ids[0] || 'Unknown'}
                    </Tag>
                  )}
                </div>
              }
              size="small"
            >
              <Table
                dataSource={apiResponse.records}
                columns={[
                  {
                    title: 'File ID',
                    dataIndex: 'file_id',
                    key: 'file_id',
                    render: (fileId, record) => {
                      // Priority: minio_path (local) first, then azure_path
                      const hasMinio = record.minio_path && record.minio_path.trim() !== ''
                      const hasAzure = record.azure_path && record.azure_path.trim() !== ''
                      const isLocal = hasMinio || record.storage_type === 'local'
                      const isAzure = !hasMinio && (hasAzure || record.storage_type === 'azure')
                      
                      return (
                        <Typography.Text 
                          code 
                          style={{ 
                            fontSize: '12px',
                            backgroundColor: isLocal ? '#f0f9ff' : isAzure ? '#fff7ed' : '#f5f5f5',
                            color: isLocal ? '#0369a1' : isAzure ? '#c2410c' : '#666',
                            borderColor: isLocal ? '#bae6fd' : isAzure ? '#fed7aa' : '#d4d4d4'
                          }}
                        >
                          {fileId}
                        </Typography.Text>
                      )
                    }
                  },
                  {
                    title: 'File Name',
                    dataIndex: 'file_name',
                    key: 'file_name',
                    render: (text) => (
                      <Typography.Text code style={{ fontSize: '12px' }}>
                        {text}
                      </Typography.Text>
                    )
                  },
                  {
                    title: 'Storage',
                    dataIndex: 'storage_type',
                    key: 'storage_type',
                    render: (type, record) => {
                      // Priority: minio_path (local) first, then azure_path
                      const hasMinio = record.minio_path && record.minio_path.trim() !== ''
                      const hasAzure = record.azure_path && record.azure_path.trim() !== ''
                      const isLocal = hasMinio || type === 'local'
                      const isAzure = !hasMinio && (hasAzure || type === 'azure')
                      
                      return (
                        <Tag color={isLocal ? 'blue' : isAzure ? 'orange' : 'default'}>
                          {isLocal ? '🔵 Local' : isAzure ? '☁️ Azure' : '❌ None'}
                        </Tag>
                      )
                    }
                  },
                  {
                    title: 'Type',
                    key: 'type',
                    render: (_, record) => {
                      const extension = record.file_name.split('.').pop()?.toLowerCase()
                      const typeColors = {
                        'jpg': 'green',
                        'jpeg': 'green',
                        'png': 'blue',
                        'pdf': 'red',
                        'ivc': 'orange'
                      }
                      return (
                        <Tag color={typeColors[extension] || 'default'}>
                          {extension?.toUpperCase() || 'UNKNOWN'}
                        </Tag>
                      )
                    }
                  },
                  {
                    title: 'Created At',
                    dataIndex: 'created_at',
                    key: 'created_at',
                    render: (date) => new Date(date).toLocaleString(),
                    width: 180
                  },
                  {
                    title: 'Actions',
                    key: 'actions',
                    render: (_, record) => (
                      <Space>
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() => handleViewFile(record)}
                          disabled={!record.storage_path}
                        >
                          View
                        </Button>
                        <Button
                          size="small"
                          type="primary"
                          icon={<DownloadOutlined />}
                          onClick={() => {
                            // Use storage_path (which can be minio_path or azure_path)
                            const downloadUrl = record.storage_path || record.azure_path || record.minio_path
                            if (!downloadUrl) {
                              message.error('No download path available')
                              return
                            }
                            const link = document.createElement('a')
                            link.href = downloadUrl
                            link.download = record.file_name
                            link.target = '_blank'
                            document.body.appendChild(link)
                            link.click()
                            document.body.removeChild(link)
                          }}
                          disabled={!record.storage_path && !record.azure_path && !record.minio_path}
                        >
                          Download
                        </Button>
                      </Space>
                    ),
                    width: 150
                  }
                ]}
                rowKey="file_name"
                size="small"
                pagination={{
                  current: currentPage,
                  pageSize: pageSize,
                  showSizeChanger: true,
                  pageSizeOptions: ['10', '20', '50', '100'],
                  showQuickJumper: true,
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} files`,
                  onChange: (page, size) => {
                    setCurrentPage(page)
                    if (size !== pageSize) {
                      setPageSize(size)
                      setCurrentPage(1)
                    }
                  },
                  onShowSizeChange: (current, size) => {
                    setPageSize(size)
                    setCurrentPage(1)
                  }
                }}
                scroll={{ x: 600 }}
              />
            </Card>
          )}

          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Card title="Excel Report" size="small">
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Button 
                    block 
                    danger 
                    icon={<DownloadOutlined />}
                    disabled={!apiResponse || apiResponse.missing_count === 0}
                    onClick={() => downloadExcel('missing')}
                  >
                    Download Missing List ({apiResponse?.missing_count || 0})
                  </Button>
                  <Button 
                    block 
                    type="primary" 
                    ghost 
                    icon={<DownloadOutlined />}
                    disabled={!apiResponse || apiResponse.available_count === 0}
                    onClick={() => downloadExcel('available')}
                  >
                    Download Available List ({apiResponse?.available_count || 0})
                  </Button>
                </Space>
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card title="Fetch Images (JPG)" size="small">
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Button 
                    block
                    type="primary"
                    icon={<DownloadOutlined />}
                    disabled={!apiResponse || !apiResponse.records || apiResponse.records.length === 0}
                    loading={isDownloadingZip}
                    onClick={downloadZipImages}
                  >
                    Option 1: Download Zip File ({apiResponse?.records?.length || 0} images)
                  </Button>
                  <Button 
                    block
                    type="primary"
                    icon={<CloudDownloadOutlined />}
                    disabled={!apiResponse || !apiResponse.records || apiResponse.records.length === 0}
                    loading={isDownloadingToNetwork}
                    onClick={downloadToNetworkShare}
                  >
                    Option 2: Download To Network Share ({apiResponse?.available_count || 0} images)
                  </Button>
                </Space>
              </Card>
            </Col>
          </Row>
        </Space>
      </Card>
      <Modal
        title="Enter Serial ID"
        open={isSingleSearchOpen}
        onOk={handleOk}
        onCancel={handleCancel}
        okText="OK"
      >
        <Input
          placeholder="Serial ID"
          value={serialId}
          onChange={(e) => setSerialId(e.target.value)}
        />
      </Modal>

      {/* File View Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <EyeOutlined />
            <span>View File: {viewingFile?.name}</span>
          </div>
        }
        open={viewModalVisible}
        onCancel={handleCloseViewModal}
        footer={[
          <Button key="close" onClick={handleCloseViewModal}>
            Close
          </Button>,
          <Button 
            key="download" 
            type="primary" 
            icon={<DownloadOutlined />}
            onClick={() => {
              if (viewingFile?.url) {
                const link = document.createElement('a')
                link.href = viewingFile.url
                link.download = viewingFile.name
                link.target = '_blank'
                document.body.appendChild(link)
                link.click()
                document.body.removeChild(link)
              }
            }}
          >
            Download
          </Button>
        ]}
        width="90%"
        style={{ top: 20 }}
        bodyStyle={{ 
          height: '80vh', 
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f5f5f5'
        }}
      >
        {viewingFile && (
          <div style={{ 
            width: '100%', 
            height: '100%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: 'white',
            borderRadius: '8px',
            overflow: 'hidden'
          }}>
            {viewingFile.type === 'image' ? (
              <img
                src={viewingFile.url}
                alt={viewingFile.name}
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  borderRadius: '4px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                }}
                onError={(e) => {
                  e.target.style.display = 'none'
                  e.target.nextSibling.style.display = 'flex'
                }}
              />
            ) : (
              <iframe
                src={viewingFile.url}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  borderRadius: '4px'
                }}
                title={viewingFile.name}
              />
            )}
            <div 
              style={{ 
                display: 'none',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: '#666'
              }}
            >
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📄</div>
              <div style={{ fontSize: '18px', marginBottom: '8px' }}>Unable to display file</div>
              <div style={{ fontSize: '14px' }}>Click Download to save the file</div>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

const SearchELImages = () => {
  const labels = ['View EL Image Sync Status', 'Upload Excel File']

  const tabs = [
    {
      key: '1',
      label: labels[0],
      children: <ViewELImageSyncStatus />,
    },
    {
      key: '2',
      label: labels[1],
      children: <UploadExcelFile />,
    },
  ]

  return (
    <Card bordered={false} bodyStyle={{ padding: 0 }}>
      <Tabs defaultActiveKey="2" centered items={tabs} tabBarGutter={24} />
    </Card>
  )
}

export default SearchELImages