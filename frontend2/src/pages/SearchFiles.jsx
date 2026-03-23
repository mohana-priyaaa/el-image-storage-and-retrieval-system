import React, { useState, useEffect } from 'react'
import { Card, Select, Typography, Space, Divider, Button, Input, message, Table, Tag, Row, Col, Upload, Tabs, Modal } from 'antd'
import { ReloadOutlined, SearchOutlined, DownloadOutlined, EyeOutlined, InboxOutlined, CloudDownloadOutlined } from '@ant-design/icons'
import SearchELImages from './SearchELImages'
import SearchRFID from './SearchRFID'
import SearchIVCFiles from './SearchIVCFiles'
import { API_BASE_URL } from '../config/api'
import * as XLSX from 'xlsx'
import useDataStore from '../stores/dataStore'

const { Dragger } = Upload

const { Title, Text } = Typography

const SearchFiles = () => {
    // Get category from URL parameters
    const urlParams = new URLSearchParams(window.location.search)
    const categoryParam = urlParams.get('category')
    
    // Set initial category based on URL parameter or default to 'el'
    const getInitialCategory = () => {
        switch (categoryParam) {
            case 'rfid':
                return 'rfid'
            case 'ivc':
                return 'ivc'
            case 'el':
                return 'el'
            case 'all':
                return 'all'
            default:
                return 'el'
        }
    }

    const [selected, setSelected] = useState(getInitialCategory())
    const [refreshKey, setRefreshKey] = useState(0)
    const [loading, setLoading] = useState(false)
    const searches = [SearchELImages, SearchRFID, SearchIVCFiles]
    const labels = ['EL Images', 'RFID', 'IVC Files']

    // Set initial content based on URL parameter
    const getInitialContent = () => {
        switch (categoryParam) {
            case 'rfid':
                return <SearchRFID key={refreshKey} />
            case 'ivc':
                return <SearchIVCFiles key={refreshKey} />
            case 'el':
                return <SearchELImages key={refreshKey} />
            case 'all':
                return <SearchAll key={refreshKey} />
            default:
                return <SearchELImages key={refreshKey} />
        }
    }

    const [content, setContent] = useState(getInitialContent())

    // Handle URL parameter changes
    useEffect(() => {
        const newCategory = getInitialCategory()
        if (newCategory !== selected) {
            setSelected(newCategory)
            setContent(getInitialContent())
        }
    }, [categoryParam])

    function handleSearchChange (event) {
        setSelected(event);
        switch (event) {
            case 'el':
                setContent(<SearchELImages key={refreshKey} />)
                break;
            case 'rfid':
                setContent(<SearchRFID key={refreshKey} />);
                break;
            case 'ivc':
                setContent(<SearchIVCFiles key={refreshKey} />);
                break;
            case 'all':
                setContent(<SearchAll key={refreshKey} />);
                break;
            default:
                setContent(<SearchELImages key={refreshKey} />);
        }
    };

    const handleRefresh = async () => {
        setLoading(true);
        try {
            // Increment refresh key to force re-render of all components
            setRefreshKey(prev => prev + 1);
            
            // Update content with new refresh key
            switch (selected) {
                case 'el':
                    setContent(<SearchELImages key={refreshKey + 1} />)
                    break;
                case 'rfid':
                    setContent(<SearchRFID key={refreshKey + 1} />);
                    break;
                case 'ivc':
                    setContent(<SearchIVCFiles key={refreshKey + 1} />);
                    break;
                case 'all':
                    setContent(<SearchAll key={refreshKey + 1} />);
                    break;
                default:
                    setContent(<SearchELImages key={refreshKey + 1} />);
            }
            
            // Small delay to show loading state
            await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
            console.error('Error refreshing data:', error);
        } finally {
            setLoading(false);
        }
    };


    return (
      <Card bordered={false} style={{ background: '#f5f7fa' }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <Title level={2} style={{ marginBottom: 0, color: '#1f2937' }}>Search EL Images, RFID, IVC Files</Title>
            <Typography.Text type="secondary">Select a category and manage files and statuses</Typography.Text>
          </div>
          <Card
            size="small"
            headStyle={{ backgroundColor: '#e6f4ff', borderBottom: '1px solid #d0e7ff' }}
            bodyStyle={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'nowrap' }}
            title={<Typography.Text strong style={{ color: '#0958d9' }}>Search Options</Typography.Text>}
            extra={
              <Button
                type="primary"
                icon={<ReloadOutlined />}
                loading={loading}
                onClick={handleRefresh}
                style={{
                  backgroundColor: '#1890ff',
                  borderColor: '#1890ff',
                  borderRadius: '6px',
                  fontWeight: '500'
                }}
              >
                Refresh All
              </Button>
            }
          >
            <Typography.Text strong>Category</Typography.Text>
            <Select
              value={selected}
              style={{ minWidth: 160 }}
              onChange={handleSearchChange}
              options={[
                { value: 'all', label: 'All' },
                { value: 'el', label: 'EL Images' },
                { value: 'rfid', label: 'RFID' },
                { value: 'ivc', label: 'IVC Files' },
              ]}
            />
          </Card>
          <Divider style={{ margin: 0 }} />
          {content}
        </Space>
      </Card>
    )

}

// Unified Search Component for All Categories
const SearchAll = () => {
  const [serialId, setSerialId] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [searchResults, setSearchResults] = useState(null)
  const [fileList, setFileList] = useState([])
  const [extractedIds, setExtractedIds] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [batchResults, setBatchResults] = useState(null)
  const [isDownloadingZip, setIsDownloadingZip] = useState(false)
  const [isDownloadingToNetwork, setIsDownloadingToNetwork] = useState(false)
  const [viewModalVisible, setViewModalVisible] = useState(false)
  const [viewingFile, setViewingFile] = useState(null)
  const [singleSearchPageSize, setSingleSearchPageSize] = useState(10)
  const [batchSearchPageSize, setBatchSearchPageSize] = useState(10)
  
  const { trackActivity, trackDownload } = useDataStore()

  const handleSearch = async () => {
    if (!serialId.trim()) {
      message.error('Please enter an ID to search')
      return
    }

    setIsSearching(true)
    setSearchResults(null)

    try {
      // Search across all three categories in parallel
      const [elResponse, rfidResponse, ivcResponse] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/metadata/get-image/${serialId.trim()}`),
        fetch(`${API_BASE_URL}/api/metadata/get-rfid-pdf/${serialId.trim()}`),
        fetch(`${API_BASE_URL}/api/metadata/get-ivc-file/${serialId.trim()}`)
      ])

      const results = {
        el: null,
        rfid: null,
        ivc: null
      }

      // Process EL Images result
      if (elResponse.status === 'fulfilled' && elResponse.value.ok) {
        const elData = await elResponse.value.json()
        results.el = {
          available: elData.available_count > 0,
          count: elData.available_count,
          records: elData.records || []
        }
      }

      // Process RFID result
      if (rfidResponse.status === 'fulfilled' && rfidResponse.value.ok) {
        const rfidData = await rfidResponse.value.json()
        results.rfid = {
          available: rfidData.available_count > 0,
          count: rfidData.available_count,
          records: rfidData.records || []
        }
      }

      // Process IVC Files result
      if (ivcResponse.status === 'fulfilled' && ivcResponse.value.ok) {
        const ivcData = await ivcResponse.value.json()
        results.ivc = {
          available: ivcData.available_count > 0,
          count: ivcData.available_count,
          records: ivcData.records || []
        }
      }

      setSearchResults(results)

      const totalFound = (results.el?.count || 0) + (results.rfid?.count || 0) + (results.ivc?.count || 0)
      if (totalFound > 0) {
        message.success(`Found ${totalFound} file(s) across all categories for ID: ${serialId}`)
      } else {
        message.warning(`No files found for ID: ${serialId} in any category`)
      }
    } catch (error) {
      message.error('Failed to search across categories')
      console.error(error)
    } finally {
      setIsSearching(false)
    }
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
          .map(id => String(id).trim())
        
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

  const handleBatchSearch = async () => {
    if (extractedIds.length === 0) {
      message.error('No IDs extracted from file. Please upload an Excel file first.')
      return
    }

    setIsSubmitting(true)
    setBatchResults(null)

    try {
      // Search all IDs across all three categories
      const allResults = {
        el: { total: 0, found: 0, records: [] },
        rfid: { total: 0, found: 0, records: [] },
        ivc: { total: 0, found: 0, records: [] },
        summary: {
          totalIds: extractedIds.length,
          totalFound: 0,
          foundInEl: 0,
          foundInRfid: 0,
          foundInIvc: 0
        }
      }

      // Process each ID
      for (const id of extractedIds) {
        const [elResponse, rfidResponse, ivcResponse] = await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/metadata/get-image/${id}`),
          fetch(`${API_BASE_URL}/api/metadata/get-rfid-pdf/${id}`),
          fetch(`${API_BASE_URL}/api/metadata/get-ivc-file/${id}`)
        ])

        // Process EL Images
        if (elResponse.status === 'fulfilled' && elResponse.value.ok) {
          const elData = await elResponse.value.json()
          if (elData.available_count > 0) {
            allResults.el.found++
            allResults.summary.foundInEl++
            allResults.summary.totalFound++
            if (elData.records) {
              elData.records.forEach(record => {
                allResults.el.records.push({ ...record, searchId: id, category: 'EL Images' })
              })
            }
          }
        }

        // Process RFID
        if (rfidResponse.status === 'fulfilled' && rfidResponse.value.ok) {
          const rfidData = await rfidResponse.value.json()
          if (rfidData.available_count > 0) {
            allResults.rfid.found++
            allResults.summary.foundInRfid++
            allResults.summary.totalFound++
            if (rfidData.records) {
              rfidData.records.forEach(record => {
                allResults.rfid.records.push({ ...record, searchId: id, category: 'RFID' })
              })
            }
          }
        }

        // Process IVC Files
        if (ivcResponse.status === 'fulfilled' && ivcResponse.value.ok) {
          const ivcData = await ivcResponse.value.json()
          if (ivcData.available_count > 0) {
            allResults.ivc.found++
            allResults.summary.foundInIvc++
            allResults.summary.totalFound++
            if (ivcData.records) {
              ivcData.records.forEach(record => {
                allResults.ivc.records.push({ ...record, searchId: id, category: 'IVC Files' })
              })
            }
          }
        }
      }

      allResults.el.total = extractedIds.length
      allResults.rfid.total = extractedIds.length
      allResults.ivc.total = extractedIds.length

      setBatchResults(allResults)

      message.success(
        `Batch search completed: ${allResults.summary.totalFound} file(s) found across all categories from ${extractedIds.length} ID(s)`
      )
    } catch (error) {
      message.error('Failed to perform batch search')
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const uploadProps = {
    name: 'file',
    beforeUpload: handleFileUpload,
    fileList,
    onRemove: () => {
      setFileList([])
      setExtractedIds([])
      setBatchResults(null)
    },
    accept: '.xls,.xlsx',
    maxCount: 1,
  }

  const columns = [
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (category) => {
        const colors = {
          'EL Images': 'blue',
          'RFID': 'purple',
          'IVC Files': 'orange'
        }
        return <Tag color={colors[category] || 'default'}>{category}</Tag>
      }
    },
    {
      title: 'File ID',
      dataIndex: 'file_id',
      key: 'file_id',
      render: (fileId, record) => {
        const hasMinio = record.record?.minio_path && record.record.minio_path.trim() !== ''
        const hasAzure = record.record?.azure_path && record.record.azure_path.trim() !== ''
        const isLocal = hasMinio || record.record?.storage_type === 'local'
        const isAzure = !hasMinio && (hasAzure || record.record?.storage_type === 'azure')
        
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
      width: 120,
      render: (type, record) => {
        const hasMinio = record.record?.minio_path && record.record.minio_path.trim() !== ''
        const hasAzure = record.record?.azure_path && record.record.azure_path.trim() !== ''
        const isLocal = hasMinio || record.record?.storage_type === 'local'
        const isAzure = !hasMinio && (hasAzure || record.record?.storage_type === 'azure')
        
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
      width: 100,
      render: (_, record) => {
        const fileName = record.file_name || ''
        const extension = fileName.split('.').pop()?.toLowerCase()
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
      title: 'Machine',
      dataIndex: 'machine_name',
      key: 'machine_name',
      width: 150,
      render: (text) => text || 'N/A'
    },
    {
      title: 'Created At',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (date, record) => {
        const createdAt = date || record.record?.created_at
        return createdAt ? new Date(createdAt).toLocaleString() : 'N/A'
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => {
        const fileType = record.category === 'EL Images' ? 'image' : 
                        record.category === 'RFID' ? 'rfid' : 'ivc'
        const storagePath = record.record?.storage_path || record.record?.azure_path || record.record?.minio_path
        const fileId = record.file_id
        
        return (
          <Space>
            <Button
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewFile(record)}
              disabled={!record.file_name}
            >
              View
            </Button>
            <Button
              size="small"
              type="primary"
              icon={<DownloadOutlined />}
              onClick={() => {
                if (storagePath) {
                  const link = document.createElement('a')
                  link.href = storagePath
                  link.download = record.file_name
                  link.target = '_blank'
                  document.body.appendChild(link)
                  link.click()
                  document.body.removeChild(link)
                } else if (fileId) {
                  // Fallback to view-file endpoint
                  const downloadUrl = `${API_BASE_URL}/api/metadata/view-file/${fileId}?file_type=${fileType}`
                  const link = document.createElement('a')
                  link.href = downloadUrl
                  link.download = record.file_name
                  link.target = '_blank'
                  document.body.appendChild(link)
                  link.click()
                  document.body.removeChild(link)
                }
              }}
              disabled={!storagePath && !fileId}
            >
              Download
            </Button>
          </Space>
        )
      }
    }
  ]

  const tableData = []
  if (searchResults?.el?.records) {
    searchResults.el.records.forEach(record => {
      tableData.push({
        key: `el_${record.id || record.file_id || Math.random()}`,
        category: 'EL Images',
        file_name: record.file_name || record.id,
        machine_name: record.machine_name,
        file_id: record.file_id || record.id,
        storage_type: record.storage_type,
        created_at: record.created_at,
        record: record
      })
    })
  }
  if (searchResults?.rfid?.records) {
    searchResults.rfid.records.forEach(record => {
      tableData.push({
        key: `rfid_${record.id || record.file_id || Math.random()}`,
        category: 'RFID',
        file_name: record.file_name || record.id,
        machine_name: record.machine_name,
        file_id: record.file_id || record.id,
        storage_type: record.storage_type,
        created_at: record.created_at,
        record: record
      })
    })
  }
  if (searchResults?.ivc?.records) {
    searchResults.ivc.records.forEach(record => {
      tableData.push({
        key: `ivc_${record.id || record.file_id || Math.random()}`,
        category: 'IVC Files',
        file_name: record.file_name || record.id,
        machine_name: record.machine_name,
        file_id: record.file_id || record.id,
        storage_type: record.storage_type,
        created_at: record.created_at,
        record: record
      })
    })
  }

  // Prepare batch results table data
  const batchTableData = []
  if (batchResults) {
    [...batchResults.el.records, ...batchResults.rfid.records, ...batchResults.ivc.records].forEach(record => {
      batchTableData.push({
        key: `${record.category}_${record.id || record.file_id || Math.random()}_${record.searchId}`,
        category: record.category,
        search_id: record.searchId,
        file_name: record.file_name || record.id,
        machine_name: record.machine_name,
        file_id: record.file_id || record.id,
        storage_type: record.storage_type,
        created_at: record.created_at,
        record: record
      })
    })
  }

  // Get all records from search results or batch results
  const getAllRecords = () => {
    const records = []
    if (searchResults) {
      if (searchResults.el?.records) records.push(...searchResults.el.records)
      if (searchResults.rfid?.records) records.push(...searchResults.rfid.records)
      if (searchResults.ivc?.records) records.push(...searchResults.ivc.records)
    }
    if (batchResults) {
      if (batchResults.el?.records) records.push(...batchResults.el.records)
      if (batchResults.rfid?.records) records.push(...batchResults.rfid.records)
      if (batchResults.ivc?.records) records.push(...batchResults.ivc.records)
    }
    return records
  }

  // Get available and missing IDs
  const getAvailableIds = () => {
    const records = getAllRecords()
    return [...new Set(records.map(r => r.searchId || r.file_id || r.id).filter(Boolean))]
  }

  const getMissingIds = () => {
    const allIds = extractedIds.length > 0 ? extractedIds : (searchResults ? [serialId] : [])
    const availableIds = getAvailableIds()
    return allIds.filter(id => !availableIds.includes(id))
  }

  // Download Excel reports
  const downloadExcel = (type) => {
    const data = type === 'available' ? getAvailableIds() : getMissingIds()
    if (data.length === 0) {
      message.warning(`No ${type} IDs to download`)
      return
    }

    const ws = XLSX.utils.aoa_to_sheet(data.map(id => [id]))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, type === 'available' ? 'Available' : 'Missing')
    XLSX.writeFile(wb, `${type}_files.xlsx`)
    message.success(`Downloaded ${type} files list`)
  }

  // Download Zip Files
  const downloadZipFiles = async () => {
    const records = getAllRecords()
    if (records.length === 0) {
      message.error('No files to download')
      return
    }

    setIsDownloadingZip(true)
    message.loading('Downloading files...', 0)

    try {
      const JSZip = (await import('jszip')).default
      const zip = new JSZip()

      // Download all files
      const downloadPromises = records.map(async (record) => {
        try {
          // Handle both direct records and wrapped records (from tableData)
          const actualRecord = record.record || record
          const storagePath = actualRecord.storage_path || actualRecord.azure_path || actualRecord.minio_path
          const fileName = actualRecord.file_name || record.file_name
          if (!storagePath || !fileName) return
          
          const response = await fetch(storagePath)
          if (!response.ok) throw new Error(`Failed to fetch ${fileName}`)
          const blob = await response.blob()
          zip.file(fileName, blob)
        } catch (err) {
          console.error(`Failed to download ${record.file_name || record.record?.file_name}:`, err)
        }
      })

      await Promise.all(downloadPromises)

      // Generate and download zip
      const content = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(content)
      const a = document.createElement('a')
      a.href = url
      a.download = `all_categories_files_${new Date().getTime()}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      message.destroy()
      message.success('Files downloaded successfully')
      
      // Track download activity
      trackDownload({
        fileName: `all_categories_files_${new Date().getTime()}.zip`,
        fileSize: `${Math.round(content.size / 1024 / 1024 * 100) / 100} MB`,
        searchType: 'All Categories',
        extractedIds: extractedIds.length > 0 ? extractedIds : [serialId],
        downloadUrl: '/api/download/all-categories-files'
      })
    } catch (err) {
      message.destroy()
      message.error('Failed to download files')
      console.error(err)
    } finally {
      setIsDownloadingZip(false)
    }
  }

  // Download to Network Share
  const downloadToNetworkShare = async () => {
    const records = getAllRecords()
    if (records.length === 0) {
      message.error('No files to download')
      return
    }

    setIsDownloadingToNetwork(true)
    message.loading('Downloading to network share...', 0)

    try {
      // Group files by category for network share
      const fileIds = records.map(record => {
        const actualRecord = record.record || record
        return actualRecord.file_name || record.file_name
      }).filter(Boolean)

      const response = await fetch(`${API_BASE_URL}/api/network-share/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          file_ids: fileIds,
          search_type: 'all' // Use 'all' for mixed categories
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
        const folderName = result.network_folder.split(/[/\\]/).pop() || result.network_folder
        trackDownload({
          fileName: result.zip_path || 'Network Share Download',
          fileSize: `${result.downloaded_count} files`,
          searchType: 'Network Share (All Categories)',
          extractedIds: extractedIds.length > 0 ? extractedIds : [serialId],
          downloadUrl: `network_folder:${folderName}`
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

  const handleCloseViewModal = () => {
    setViewModalVisible(false)
    setViewingFile(null)
  }

  // Extract file ID from filename (similar to individual category files)
  const extractFileIdFromFileName = (fileName) => {
    if (!fileName) return null
    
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
    
    return fileId
  }

  // Handle view file with proper file ID extraction
  const handleViewFile = (record) => {
    const fileName = record.file_name || record.record?.file_name
    if (!fileName) {
      message.error('File name not available')
      return
    }

    const fileId = extractFileIdFromFileName(fileName)
    if (!fileId) {
      message.error('Unable to extract file ID from filename')
      return
    }

    const fileType = record.category === 'EL Images' ? 'image' : 
                    record.category === 'RFID' ? 'rfid' : 'ivc'
    
    const viewUrl = `${API_BASE_URL}/api/metadata/view-file/${fileId}?file_type=${fileType}`
    setViewingFile({
      name: fileName,
      url: viewUrl,
      type: fileType === 'image' ? 'image' : 'pdf'
    })
    setViewModalVisible(true)
  }

  return (
    <Card
      title="Search All Categories"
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
        padding: '16px 20px'
      }}
      bodyStyle={{ padding: '20px' }}
    >
      <Tabs
        defaultActiveKey="single"
        items={[
          {
            key: 'single',
            label: 'Single Search',
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="large">
                <Row gutter={16} align="middle">
                  <Col flex="auto">
                    <Input
                      placeholder="Enter ID to search across all categories (EL Images, RFID, IVC Files)"
                      value={serialId}
                      onChange={(e) => setSerialId(e.target.value)}
                      onPressEnter={handleSearch}
                      size="large"
                    />
                  </Col>
                  <Col>
                    <Button
                      type="primary"
                      icon={<SearchOutlined />}
                      onClick={handleSearch}
                      loading={isSearching}
                      size="large"
                    >
                      Search All
                    </Button>
                  </Col>
                </Row>

                {searchResults && (
                  <Card
                    title="Search Results"
                    size="small"
                    style={{ marginTop: '16px' }}
                  >
                    <Row gutter={16} style={{ marginBottom: '16px' }}>
                      <Col span={8}>
                        <Card size="small">
                          <Text strong>EL Images: </Text>
                          <Tag color={searchResults.el?.available ? 'success' : 'default'}>
                            {searchResults.el?.count || 0} found
                          </Tag>
                        </Card>
                      </Col>
                      <Col span={8}>
                        <Card size="small">
                          <Text strong>RFID: </Text>
                          <Tag color={searchResults.rfid?.available ? 'success' : 'default'}>
                            {searchResults.rfid?.count || 0} found
                          </Tag>
                        </Card>
                      </Col>
                      <Col span={8}>
                        <Card size="small">
                          <Text strong>IVC Files: </Text>
                          <Tag color={searchResults.ivc?.available ? 'success' : 'default'}>
                            {searchResults.ivc?.count || 0} found
                          </Tag>
                        </Card>
                      </Col>
                    </Row>

                    {tableData.length > 0 ? (
                      <>
                        <Table
                          columns={columns}
                          dataSource={tableData}
                          pagination={{
                            pageSize: singleSearchPageSize,
                            showSizeChanger: true,
                            pageSizeOptions: ['10', '20', '50', '100'],
                            showQuickJumper: true,
                            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} files`,
                            onShowSizeChange: (current, size) => {
                              setSingleSearchPageSize(size)
                            }
                          }}
                          size="small"
                          scroll={{ x: 1200 }}
                        />
                        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
                          <Col xs={24} md={12}>
                            <Card title="Excel Report (*.xls)" size="small">
                              <Space direction="vertical" style={{ width: '100%' }}>
                                <Button 
                                  block 
                                  danger 
                                  icon={<DownloadOutlined />}
                                  disabled={getMissingIds().length === 0}
                                  onClick={() => downloadExcel('missing')}
                                >
                                  Download Missing List ({getMissingIds().length})
                                </Button>
                                <Button 
                                  block 
                                  type="primary" 
                                  ghost 
                                  icon={<DownloadOutlined />}
                                  disabled={getAvailableIds().length === 0}
                                  onClick={() => downloadExcel('available')}
                                >
                                  Download Available List ({getAvailableIds().length})
                                </Button>
                              </Space>
                            </Card>
                          </Col>
                          <Col xs={24} md={12}>
                            <Card title="Fetch Files" size="small">
                              <Space direction="vertical" style={{ width: '100%' }}>
                                <Button 
                                  block
                                  type="primary"
                                  icon={<DownloadOutlined />}
                                  disabled={tableData.length === 0}
                                  loading={isDownloadingZip}
                                  onClick={downloadZipFiles}
                                >
                                  Option 1: Download Zip File ({tableData.length} files)
                                </Button>
                                <Button 
                                  block
                                  type="primary"
                                  icon={<CloudDownloadOutlined />}
                                  disabled={tableData.length === 0}
                                  loading={isDownloadingToNetwork}
                                  onClick={downloadToNetworkShare}
                                >
                                  Option 2: Download To Network Share ({tableData.length} files)
                                </Button>
                              </Space>
                            </Card>
                          </Col>
                        </Row>
                      </>
                    ) : (
                      <Text type="secondary">No files found in any category</Text>
                    )}
                  </Card>
                )}
              </Space>
            )
          },
          {
            key: 'batch',
            label: 'Batch Search (Excel Upload)',
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="large">
                <Dragger {...uploadProps}>
                  <p className="ant-upload-drag-icon">
                    <InboxOutlined />
                  </p>
                  <p className="ant-upload-text">Click or drag Excel file to upload</p>
                  <p className="ant-upload-hint">
                    Support for .xls and .xlsx files. IDs should be in the first column.
                  </p>
                </Dragger>

                {extractedIds.length > 0 && (
                  <Card size="small" style={{ backgroundColor: '#f6ffed', borderColor: '#b7eb8f' }}>
                    <Text strong>Extracted {extractedIds.length} ID(s) from Excel file</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      First few IDs: {extractedIds.slice(0, 5).join(', ')}
                      {extractedIds.length > 5 && ` ... and ${extractedIds.length - 5} more`}
                    </Text>
                  </Card>
                )}

                <Button
                  type="primary"
                  icon={<SearchOutlined />}
                  onClick={handleBatchSearch}
                  loading={isSubmitting}
                  disabled={extractedIds.length === 0}
                  size="large"
                  block
                >
                  Search All IDs Across All Categories
                </Button>

                {batchResults && (
                  <Card
                    title="Batch Search Results"
                    size="small"
                    style={{ marginTop: '16px' }}
                  >
                    <Row gutter={16} style={{ marginBottom: '16px' }}>
                      <Col span={6}>
                        <Card size="small">
                          <Text strong>Total IDs: </Text>
                          <Tag>{batchResults.summary.totalIds}</Tag>
                        </Card>
                      </Col>
                      <Col span={6}>
                        <Card size="small">
                          <Text strong>EL Images: </Text>
                          <Tag color={batchResults.el.found > 0 ? 'success' : 'default'}>
                            {batchResults.el.found}/{batchResults.el.total} found
                          </Tag>
                        </Card>
                      </Col>
                      <Col span={6}>
                        <Card size="small">
                          <Text strong>RFID: </Text>
                          <Tag color={batchResults.rfid.found > 0 ? 'success' : 'default'}>
                            {batchResults.rfid.found}/{batchResults.rfid.total} found
                          </Tag>
                        </Card>
                      </Col>
                      <Col span={6}>
                        <Card size="small">
                          <Text strong>IVC Files: </Text>
                          <Tag color={batchResults.ivc.found > 0 ? 'success' : 'default'}>
                            {batchResults.ivc.found}/{batchResults.ivc.total} found
                          </Tag>
                        </Card>
                      </Col>
                    </Row>

                    {batchTableData.length > 0 ? (
                      <>
                        <Table
                          columns={[
                            {
                              title: 'Search ID',
                              dataIndex: 'search_id',
                              key: 'search_id',
                              width: 150,
                              render: (text) => (
                                <Typography.Text code style={{ fontSize: '11px' }}>
                                  {text}
                                </Typography.Text>
                              )
                            },
                            ...columns
                          ]}
                          dataSource={batchTableData}
                          pagination={{
                            pageSize: batchSearchPageSize,
                            showSizeChanger: true,
                            pageSizeOptions: ['10', '20', '50', '100'],
                            showQuickJumper: true,
                            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} files`,
                            onShowSizeChange: (current, size) => {
                              setBatchSearchPageSize(size)
                            }
                          }}
                          size="small"
                          scroll={{ x: 1200 }}
                        />
                        <Row gutter={[16, 16]} style={{ marginTop: '16px' }}>
                          <Col xs={24} md={12}>
                            <Card title="Excel Report (*.xls)" size="small">
                              <Space direction="vertical" style={{ width: '100%' }}>
                                <Button 
                                  block 
                                  danger 
                                  icon={<DownloadOutlined />}
                                  disabled={getMissingIds().length === 0}
                                  onClick={() => downloadExcel('missing')}
                                >
                                  Download Missing List ({getMissingIds().length})
                                </Button>
                                <Button 
                                  block 
                                  type="primary" 
                                  ghost 
                                  icon={<DownloadOutlined />}
                                  disabled={getAvailableIds().length === 0}
                                  onClick={() => downloadExcel('available')}
                                >
                                  Download Available List ({getAvailableIds().length})
                                </Button>
                              </Space>
                            </Card>
                          </Col>
                          <Col xs={24} md={12}>
                            <Card title="Fetch Files" size="small">
                              <Space direction="vertical" style={{ width: '100%' }}>
                                <Button 
                                  block
                                  type="primary"
                                  icon={<DownloadOutlined />}
                                  disabled={batchTableData.length === 0}
                                  loading={isDownloadingZip}
                                  onClick={downloadZipFiles}
                                >
                                  Option 1: Download Zip File ({batchTableData.length} files)
                                </Button>
                                <Button 
                                  block
                                  type="primary"
                                  icon={<CloudDownloadOutlined />}
                                  disabled={batchTableData.length === 0}
                                  loading={isDownloadingToNetwork}
                                  onClick={downloadToNetworkShare}
                                >
                                  Option 2: Download To Network Share ({batchTableData.length} files)
                                </Button>
                              </Space>
                            </Card>
                          </Col>
                        </Row>
                      </>
                    ) : (
                      <Text type="secondary">No files found in any category</Text>
                    )}
                  </Card>
                )}
              </Space>
            )
          }
        ]}
      />
      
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
                  if (e.target.nextSibling) {
                    e.target.nextSibling.style.display = 'flex'
                  }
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
    </Card>
  )
}

export default SearchFiles;