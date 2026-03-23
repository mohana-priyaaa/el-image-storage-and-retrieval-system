import React, { useEffect, useState } from 'react'
import { 
  Row, 
  Col, 
  Card, 
  Statistic, 
  Typography, 
  Table, 
  Tag, 
  List,
  Avatar,
  Space,
  Button,
  Alert,
  Progress,
  Badge,
  Tooltip
} from 'antd'
import { 
  FileSearchOutlined, 
  DownloadOutlined, 
  BarChartOutlined, 
  ClockCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  DatabaseOutlined,
  CloudServerOutlined,
  EyeOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileOutlined,
  FileTextOutlined
} from '@ant-design/icons'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title as ChartTitle,
  Tooltip as ChartTooltip,
  Legend,
  Filler,
} from 'chart.js'
import useAuthStore from '../stores/authStore'
import useDataStore from '../stores/dataStore'
import useDashboardStore from '../stores/dashboardStore'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ChartTitle,
  ChartTooltip,
  Legend,
  Filler
)

const { Title, Text } = Typography

const UserDashboard = () => {
  const { user, isAuthenticated, loading: authLoading } = useAuthStore()
  const { 
    dashboardStats, 
    recentSearches, 
    recentDownloads, 
    fetchDashboardData,
    getActivityChartData,
    initializeSession,
    fetchUserReport,
    fetchSystemAnalytics,
    loading 
  } = useDataStore()
  const { 
    dashboardData, 
    fetchDashboardSummary, 
    loading: dashboardLoading 
  } = useDashboardStore()
  const [refreshLoading, setRefreshLoading] = useState(false)
  
  // State for user reports data (similar to UserReports)
  const [reportData, setReportData] = useState(null)
  const [systemAnalytics, setSystemAnalytics] = useState(null)
  const [allUserActivities, setAllUserActivities] = useState([])
  
  // State for downloads pagination
  const [downloadPage, setDownloadPage] = useState(1)
  const [downloadPageSize] = useState(3)
  const [downloadingFiles, setDownloadingFiles] = useState(new Set())
  
  const isAdmin = user?.role === 'superadmin' || user?.role === 'SuperAdmin' || user?.role === 'systemadmin'

  // Function to handle download again functionality
  const handleDownloadAgain = async (item) => {
    const apiBase = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'
    const token = localStorage.getItem('auth-storage') ? JSON.parse(localStorage.getItem('auth-storage')).state?.token : ''

    const searchType = item.searchType || item.search_type || ''
    const ids = item.extractedIds || item.extracted_ids

    // Handle zip downloads for EL Images, RFID, and IVC Files
    if ((searchType === 'EL Images' || searchType === 'RFID' || searchType === 'IVC Files') && ids && Array.isArray(ids) && ids.length > 0) {
      const key = `${searchType.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`
      setDownloadingFiles(prev => new Set([...prev, key]))

      try {
        // Determine API endpoint based on file type
        let apiEndpoint = ''
        let defaultFileName = ''
        
        if (searchType === 'EL Images') {
          apiEndpoint = '/api/metadata/check-images'
          defaultFileName = `el_images_${Date.now()}.zip`
        } else if (searchType === 'RFID') {
          apiEndpoint = '/api/metadata/check-rfid-pdfs'
          defaultFileName = `rfid_files_${Date.now()}.zip`
        } else if (searchType === 'IVC Files') {
          apiEndpoint = '/api/metadata/check-ivc-files'
          defaultFileName = `ivc_files_${Date.now()}.zip`
        }

        // 1) Fetch file records with storage paths for given IDs
        const res = await fetch(`${apiBase}${apiEndpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(ids)
        })

        if (!res.ok) {
          console.error(`Failed to fetch ${searchType} records:`, await res.text())
          return
        }
        const data = await res.json()
        const records = data?.records || []
        if (records.length === 0) {
          console.error('No records returned for provided IDs')
          return
        }

        // 2) Download each file and zip locally
        const JSZip = (await import('jszip')).default
        const zip = new JSZip()

        await Promise.all(records.map(async (rec) => {
          try {
            // RFID returns records with storage_path directly, others use build_file_record format
            const storagePath = rec.storage_path || (rec.minio_path || rec.azure_path)
            if (!storagePath) {
              console.warn(`No storage path for ${rec.file_name}`)
              return
            }
            
            const fileResponse = await fetch(storagePath)
            if (!fileResponse.ok) throw new Error(`Failed ${rec.file_name}`)
            const blob = await fileResponse.blob()
            zip.file(rec.file_name, blob)
          } catch (e) {
            console.error('File fetch failed:', rec.file_name, e)
          }
        }))

        const content = await zip.generateAsync({ type: 'blob' })
        const url = window.URL.createObjectURL(content)
        const link = document.createElement('a')
        link.href = url
        link.download = item.fileName || item.file_name || defaultFileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
      } catch (error) {
        console.error(`Error rebuilding ${searchType} zip:`, error)
      } finally {
        setDownloadingFiles(prev => {
          const n = new Set(prev)
          n.delete(key)
          return n
        })
      }
      return
    }

    // Default fallback: try serving a single file (rfid/pdf, ivc, or image)
    const rawName = item.fileName || item.file_name || ''
    const match = rawName.match(/^(.*)\.([^.]*)$/)
    const baseId = match ? match[1] : rawName
    const ext = (match ? match[2] : '').toLowerCase()
    const fileType = ext === 'pdf' ? 'rfid' : ext === 'ivc' ? 'ivc' : 'image'

    setDownloadingFiles(prev => new Set([...prev, baseId]))
    try {
      const url = `${apiBase}/api/metadata/view-file/${encodeURIComponent(baseId)}?file_type=${encodeURIComponent(fileType)}`
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (!response.ok) {
        console.error('Download failed:', response.status, await response.text())
        return
      }
      const blob = await response.blob()
      const objUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objUrl
      link.download = rawName || `file_${Date.now()}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(objUrl)
    } catch (error) {
      console.error('Error downloading file:', error)
    } finally {
      setDownloadingFiles(prev => {
        const newSet = new Set(prev)
        newSet.delete(baseId)
        return newSet
      })
    }
  }

  // Function to get paginated downloads
  const getPaginatedDownloads = () => {
    const downloads = reportData?.recent_downloads || recentDownloads || []
    const startIndex = (downloadPage - 1) * downloadPageSize
    const endIndex = startIndex + downloadPageSize
    return {
      data: downloads.slice(startIndex, endIndex),
      total: downloads.length,
      current: downloadPage,
      pageSize: downloadPageSize
    }
  }

  // Function to fetch all user activities (admin only) - similar to UserReports
  const fetchAllUserActivities = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'}/api/user-activity/recent-activity?limit=50`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth-storage') ? JSON.parse(localStorage.getItem('auth-storage')).state?.token : ''}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setAllUserActivities(data)
      } else {
        console.error('Failed to fetch all user activities')
      }
    } catch (error) {
      console.error('Error fetching all user activities:', error)
    }
  }

  useEffect(() => {
    const loadData = async () => {
      // Don't fetch if auth is still loading or user is not authenticated
      if (authLoading || !isAuthenticated || !user?.user_id) {
        console.log('Auth not ready yet, skipping fetch', { authLoading, isAuthenticated, userId: user?.user_id })
        return
      }

      // Initialize session for activity tracking (optional)
      try {
        await initializeSession()
      } catch (error) {
        console.log('Session initialization failed, continuing without session tracking')
      }
      
      try {
        // Fetch user report for current user
        const userReportResult = await fetchUserReport(user.user_id, 30)
        if (userReportResult.success) {
          setReportData(userReportResult.data)
        } else {
          console.error('Failed to fetch user report:', userReportResult.error)
        }

        // Fetch system analytics and all user activities if admin
        if (isAdmin) {
          const systemAnalyticsResult = await fetchSystemAnalytics(30)
          if (systemAnalyticsResult.success) {
            setSystemAnalytics(systemAnalyticsResult.data)
          } else {
            console.error('Failed to fetch system analytics:', systemAnalyticsResult.error)
          }
          
          // Fetch all user activities for admin
          await fetchAllUserActivities()
        }
      } catch (error) {
        console.error('Error fetching reports data:', error)
      }
      
      await Promise.all([
        fetchDashboardData(),
        fetchDashboardSummary()
      ])
    }
    loadData()
  }, [authLoading, isAuthenticated, user?.user_id, isAdmin])

  const handleRefresh = async () => {
    // Don't refresh if auth is not ready
    if (authLoading || !isAuthenticated || !user?.user_id) {
      return
    }

    setRefreshLoading(true)
    try {
      // Fetch user report for current user
      const userReportResult = await fetchUserReport(user.user_id, 30)
      if (userReportResult.success) {
        setReportData(userReportResult.data)
      }

      // Fetch system analytics and all user activities if admin
      if (isAdmin) {
        const systemAnalyticsResult = await fetchSystemAnalytics(30)
        if (systemAnalyticsResult.success) {
          setSystemAnalytics(systemAnalyticsResult.data)
        }
        
        // Fetch all user activities for admin
        await fetchAllUserActivities()
      }
    } catch (error) {
      console.error('Error refreshing reports data:', error)
    }
    
    await Promise.all([
      fetchDashboardData(),
      fetchDashboardSummary()
    ])
    setRefreshLoading(false)
  }

  const getRelativeTime = (timestamp) => {
    if (!timestamp) return 'Unknown'
    
    try {
      let date
      
      // Handle different timestamp formats
      if (typeof timestamp === 'string') {
        // If it's a string, try to parse it
        // Handle both ISO strings and other formats
        if (timestamp.includes('T') || timestamp.includes('Z')) {
          // ISO string format
          date = new Date(timestamp)
        } else {
          // Try parsing as regular date string
          date = new Date(timestamp)
        }
      } else if (timestamp instanceof Date) {
        // If it's already a Date object
        date = timestamp
      } else if (typeof timestamp === 'number') {
        // If it's a Unix timestamp (seconds or milliseconds)
        date = new Date(timestamp > 1000000000000 ? timestamp : timestamp * 1000)
      } else {
        // Try to convert to string first, then parse
        date = new Date(String(timestamp))
      }
      
      if (isNaN(date.getTime())) {
        return 'Invalid Date'
      }
      
      const now = new Date()
      const diffMs = now - date
      const diffSeconds = Math.floor(diffMs / 1000)
      const diffMinutes = Math.floor(diffSeconds / 60)
      const diffHours = Math.floor(diffMinutes / 60)
      const diffDays = Math.floor(diffHours / 24)
      
      // Handle negative time differences (future dates)
      if (diffMs < 0) {
        return 'Just now'
      }
      
      if (diffSeconds < 60) return 'Just now'
      if (diffMinutes < 60) return `${diffMinutes}m ago`
      if (diffHours < 24) return `${diffHours}h ago`
      if (diffDays < 7) return `${diffDays}d ago`
      
      // For older dates, show actual date
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
    } catch (error) {
      console.error('Error parsing timestamp:', timestamp, error)
      return 'Invalid Date'
    }
  }

  // Create weekly activity data from real data sources
  const getWeeklyActivityData = () => {
    const last7Days = []
    const today = new Date()
    
    // Generate last 7 days labels
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today)
      date.setDate(date.getDate() - i)
      last7Days.push(date.toLocaleDateString('en-US', { weekday: 'short' }))
    }
    
    // Count activities by day from real data
    const searchCounts = last7Days.map((_, index) => {
      const targetDate = new Date(today)
      targetDate.setDate(targetDate.getDate() - (6 - index))
      
      const dayStart = new Date(targetDate)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(targetDate)
      dayEnd.setHours(23, 59, 59, 999)
      
      // Count searches from reportData or allUserActivities
      const activities = isAdmin ? allUserActivities : (reportData?.recent_activities || [])
      const daySearches = activities.filter(activity => {
        const activityDate = new Date(activity.timestamp)
        return activityDate >= dayStart && activityDate <= dayEnd && activity.activity_type === 'search'
      })
      
      return daySearches.length
    })
    
    const downloadCounts = last7Days.map((_, index) => {
      const targetDate = new Date(today)
      targetDate.setDate(targetDate.getDate() - (6 - index))
      
      const dayStart = new Date(targetDate)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(targetDate)
      dayEnd.setHours(23, 59, 59, 999)
      
      // Count downloads from reportData
      const downloads = reportData?.recent_downloads || []
      const dayDownloads = downloads.filter(download => {
        const downloadDate = new Date(download.timestamp)
        return downloadDate >= dayStart && downloadDate <= dayEnd
      })
      
      return dayDownloads.length
    })
    
    return {
      labels: last7Days,
      searches: searchCounts,
      downloads: downloadCounts
    }
  }

  const weeklyData = getWeeklyActivityData()

  const chartData = {
    labels: weeklyData.labels,
    datasets: [
      {
        label: 'Searches',
        data: weeklyData.searches,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true,
        pointBackgroundColor: 'rgb(59, 130, 246)',
        pointBorderColor: 'rgb(59, 130, 246)',
        pointRadius: 4,
        pointHoverRadius: 6
      },
      {
        label: 'Downloads',
        data: weeklyData.downloads,
        borderColor: 'rgb(16, 185, 129)',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.4,
        fill: true,
        pointBackgroundColor: 'rgb(16, 185, 129)',
        pointBorderColor: 'rgb(16, 185, 129)',
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 20,
          font: {
            size: 12
          }
        }
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: 'white',
        bodyColor: 'white',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        callbacks: {
          title: function(context) {
            return context[0].label
          },
          label: function(context) {
            return `${context.dataset.label}: ${context.parsed.y}`
          }
        }
      }
    },
    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          color: '#6b7280',
          font: {
            size: 11
          }
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        },
        ticks: {
          color: '#6b7280',
          font: {
            size: 11
          },
          stepSize: 1,
          callback: function(value) {
            return Number.isInteger(value) ? value : null
          }
        }
      }
    },
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false
    },
    elements: {
      point: {
        hoverBackgroundColor: '#fff',
        hoverBorderWidth: 2
      }
    }
  }

  const searchColumns = [
    {
      title: 'Type',
      dataIndex: 'search_type',
      key: 'search_type',
      width: 120,
      render: (type) => {
        const colors = {
          'EL Images': 'blue',
          'IVC Files': 'orange', 
          'RFID': 'purple'
        }
        const icons = {
          'EL Images': <FileImageOutlined />,
          'IVC Files': <FileOutlined />,
          'RFID': <FilePdfOutlined />
        }
        return type ? (
          <Tag color={colors[type] || 'default'} icon={icons[type]}>
            {type}
          </Tag>
        ) : '-'
      }
    },
    {
      title: 'Query',
      dataIndex: 'query',
      key: 'query',
      ellipsis: true,
      render: (query) => query || 'Search Activity'
    },
    {
      title: 'Results',
      dataIndex: 'results_count',
      key: 'results_count',
      width: 80,
      render: (results) => {
        const count = results || 0
        if (count === 0) {
          return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: '16px' }} />
            </div>
          )
        } else if (count > 0) {
          return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircleOutlined style={{ color: '#52c41a', fontSize: '16px' }} />
            </div>
          )
        } else {
          return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ExclamationCircleOutlined style={{ color: '#faad14', fontSize: '16px' }} />
            </div>
          )
        }
      }
    },
    {
      title: 'User',
      dataIndex: 'user_name',
      key: 'user_name',
      width: 100,
      render: (name) => {
        if (!name) return '-'
        return (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px',
            fontSize: '12px'
          }}>
            <div style={{
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              backgroundColor: '#1890ff',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 'bold'
            }}>
              {name ? name.charAt(0).toUpperCase() : 'U'}
            </div>
            <span style={{ 
              fontSize: '11px',
              fontWeight: '500',
              color: '#495057'
            }}>
              {name || 'Unknown'}
            </span>
          </div>
        )
      }
    }
  ]


  if (authLoading || !isAuthenticated || !user?.user_id) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '18px', marginBottom: '8px' }}>
            {authLoading ? "Initializing authentication..." : 
             !isAuthenticated ? "Please log in..." :
             !user?.user_id ? "Loading user data..." : 
             "Loading dashboard..."}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ 
          backgroundColor: '#ffffff', 
          padding: '16px 20px', 
          borderRadius: '8px',
          border: '1px solid #e8e8e8',
          marginBottom: '16px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={2} style={{ margin: 0, color: '#000000' }}>
              Dashboard
            </Title>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={handleRefresh}
              loading={refreshLoading}
              style={{
                backgroundColor: '#3b82f6',
                borderColor: '#3b82f6',
                color: 'white'
              }}
            >
              Refresh
            </Button>
          </div>
          <Text type="secondary" style={{ fontSize: '16px', color: '#666666' }}>
            {isAdmin ? 'System-wide dashboard with all user activities and analytics.' : `Welcome back, ${user?.username}! Here's your activity overview and system status.`}
          </Text>
        </div>
      </div>

      {/* Quick Actions */}
      <Alert
        message="Quick Actions"
        description={
          <Space wrap>
            <Button 
              type="primary" 
              icon={<FileImageOutlined />} 
              href="/search-files?category=el"
              style={{ backgroundColor: '#3b82f6', borderColor: '#3b82f6' }}
            >
              Search EL Images
            </Button>
            <Button 
              icon={<FilePdfOutlined />} 
              href="/search-files?category=rfid"
              style={{ color: '#8b5cf6', borderColor: '#8b5cf6' }}
            >
              Search RFID
            </Button>
            <Button 
              icon={<FileOutlined />} 
              href="/search-files?category=ivc"
              style={{ color: '#f59e0b', borderColor: '#f59e0b' }}
            >
              Search IVC Files
            </Button>
            <Button 
              icon={<DownloadOutlined />} 
              href="/mdb-data-download"
              style={{ color: '#10b981', borderColor: '#10b981' }}
            >
              Download Data
            </Button>
            <Button 
              icon={<FileTextOutlined />} 
              href="/user-reports"
              style={{ color: '#10b981', borderColor: '#10b981' }}
            >
              User Reports
            </Button>
          </Space>
        }
        type="info"
        showIcon
        style={{ marginBottom: '24px', borderRadius: '8px' }}
      />

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8} lg={8}>
          <Card 
            style={{ 
              backgroundColor: '#f5d0cb',
              border: '1px solid #f5d0cb',
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
            }}
          >
            <Statistic
              title="Total Activities"
              value={reportData?.total_searches || dashboardStats.totalSearches}
              prefix={<FileSearchOutlined style={{ color: '#555555' }} />}
              valueStyle={{ color: '#555555', fontSize: '24px' }}
              titleStyle={{ color: '#555555' }}
              suffix="this month"
            />
          </Card>
        </Col>
        <Col xs={24} sm={8} lg={8}>
          <Card 
            style={{ 
              backgroundColor: '#FBF3D5',
              border: '1px solid #FBF3D5',
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
            }}
          >
            <Statistic
              title="Downloads"
              value={reportData?.total_downloads || dashboardStats.totalDownloads}
              prefix={<DownloadOutlined style={{ color: '#555555' }} />}
              valueStyle={{ color: '#555555', fontSize: '24px' }}
              titleStyle={{ color: '#555555' }}
              suffix="completed"
            />
          </Card>
        </Col>
        <Col xs={24} sm={8} lg={8}>
          <Card 
            style={{ 
              backgroundColor: '#D6DAC8',
              border: '1px solid #D6DAC8',
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
            }}
          >
            <Statistic
              title="Avg Response Time"
              value={reportData?.avg_response_time || dashboardStats.avgResponseTime || 2.4}
              prefix={<ClockCircleOutlined style={{ color: '#555555' }} />}
              suffix="seconds"
              valueStyle={{ color: '#555555', fontSize: '24px' }}
              titleStyle={{ color: '#555555' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Weekly Activity Overview */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col span={24}>
          <Card 
            title="Weekly Activity Overview" 
            extra={
              <Tooltip title="Last 7 days activity">
                <EyeOutlined style={{ color: '#6b7280' }} />
              </Tooltip>
            }
            style={{ 
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
              border: '1px solid #e2e8f0'
            }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
          >
            <div style={{ height: '300px' }}>
              <Line data={chartData} options={chartOptions} />
            </div>
          </Card>
        </Col>
      </Row>

      {/* Recent Activity */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} lg={12}>
          <Card 
            title="Recent Searches" 
            loading={loading}
            style={{ 
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
              border: '1px solid #e2e8f0',
              height: '100%'
            }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            bodyStyle={{ padding: '20px' }}
          >
            <Table
              dataSource={isAdmin ? allUserActivities.slice(0, 5) : (reportData?.recent_activities || recentSearches).slice(0, 5)}
              columns={searchColumns}
              pagination={{ pageSize: 5, size: 'small' }}
              size="small"
              rowKey={(record) => `search_${record.id}`}
              locale={{
                emptyText: (
                  <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                    <FileSearchOutlined style={{ fontSize: '24px', marginBottom: '8px' }} />
                    <div>No recent searches</div>
                  </div>
                )
              }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card 
            title="Recent Downloads"
            style={{ 
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
              border: '1px solid #e2e8f0',
              height: '100%'
            }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            bodyStyle={{ padding: '20px' }}
          >
            <List
              itemLayout="horizontal"
              dataSource={getPaginatedDownloads().data}
              renderItem={item => {
                const fileId = item.id || item.fileId || item.file_id
                const isDownloading = downloadingFiles.has(fileId)
                const isNetwork = (item.searchType || item.search_type) === 'Network Share' || (item.downloadUrl || item.download_url) === '/api/network-share/download'
                
                return (
                  <List.Item
                    actions={[
                      <Button 
                        type="link" 
                        icon={<DownloadOutlined />}
                        onClick={() => handleDownloadAgain(item)}
                        loading={isDownloading}
                        disabled={isDownloading || isNetwork}
                        style={{ 
                          color: (isDownloading || isNetwork) ? '#999' : '#3b82f6',
                          fontSize: '12px'
                        }}
                      >
                        {isNetwork ? 'Not Available' : (isDownloading ? 'Downloading...' : 'Download Again')}
                      </Button>
                    ]}
                  >
                    <List.Item.Meta
                      avatar={
                        <Avatar 
                          icon={<DownloadOutlined />} 
                          style={{ 
                            backgroundColor: isDownloading ? '#999' : '#10b981',
                            opacity: isDownloading ? 0.6 : 1
                          }}
                        />
                      }
                      title={
                        <Text ellipsis style={{ maxWidth: '200px' }}>
                          {item.fileName || item.file_name || 'Unknown File'}
                        </Text>
                      }
                      description={
                        <Space direction="vertical" size={0}>
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            Size: {item.fileSize || item.file_size || 'Unknown'}
                          </Text>
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            {item.timestamp ? new Date(item.timestamp).toLocaleString() : 'Unknown Date'}
                          </Text>
                        </Space>
                      }
                    />
                    <Tag 
                      color={isDownloading ? 'default' : 'green'}
                      icon={isDownloading ? <ClockCircleOutlined /> : <CheckCircleOutlined />}
                      style={{ marginLeft: '8px' }}
                    >
                      {isDownloading ? 'DOWNLOADING' : (item.status || 'completed').toUpperCase()}
                    </Tag>
                  </List.Item>
                )
              }}
              pagination={{
                current: downloadPage,
                pageSize: downloadPageSize,
                total: getPaginatedDownloads().total,
                showSizeChanger: false,
                showQuickJumper: false,
                showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} downloads`,
                onChange: (page) => setDownloadPage(page),
                size: 'small',
                style: { marginTop: '16px', textAlign: 'center' }
              }}
              locale={{
                emptyText: (
                  <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                    <DownloadOutlined style={{ fontSize: '24px', marginBottom: '8px' }} />
                    <div>No recent downloads</div>
                  </div>
                )
              }}
            />
          </Card>
        </Col>
      </Row>

      {/* Machines Summary & Storage */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CloudServerOutlined style={{ color: '#3b82f6' }} />
                <span>Machines Summary</span>
              </div>
            }
            loading={dashboardLoading}
            style={{ 
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
              border: '1px solid #e2e8f0',
              height: '100%'
            }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            bodyStyle={{ padding: '20px' }}
          >
            <Row gutter={[12, 12]}>
              <Col xs={12} sm={6}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc'
                  }}
                  bodyStyle={{ padding: '12px' }}
                >
                  <div style={{ 
                    fontSize: '24px', 
                    fontWeight: 'bold', 
                    color: '#3b82f6',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.machines?.total || 0}
                  </div>
                  <Text type="secondary" style={{ fontSize: '12px' }}>Total Machines</Text>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f0f9ff'
                  }}
                  bodyStyle={{ padding: '12px' }}
                >
                  <div style={{ 
                    fontSize: '24px', 
                    fontWeight: 'bold', 
                    color: '#1890ff',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.machines?.by_type?.el || 0}
                  </div>
                  <Text type="secondary" style={{ fontSize: '12px' }}>EL Machines</Text>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#faf5ff'
                  }}
                  bodyStyle={{ padding: '12px' }}
                >
                  <div style={{ 
                    fontSize: '24px', 
                    fontWeight: 'bold', 
                    color: '#722ed1',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.machines?.by_type?.rfid || 0}
                  </div>
                  <Text type="secondary" style={{ fontSize: '12px' }}>RFID Machines</Text>
                </Card>
              </Col>
              <Col xs={12} sm={6}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#fffbeb'
                  }}
                  bodyStyle={{ padding: '12px' }}
                >
                  <div style={{ 
                    fontSize: '24px', 
                    fontWeight: 'bold', 
                    color: '#faad14',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.machines?.by_type?.ivc || 0}
                  </div>
                  <Text type="secondary" style={{ fontSize: '12px' }}>IVC Machines</Text>
                </Card>
              </Col>
            </Row>
            <div style={{ marginTop: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <Text>Connected Machines</Text>
                <Text strong>
                  {dashboardData?.machines?.connected || 0}/{dashboardData?.machines?.total || 0}
                </Text>
              </div>
              <Progress 
                percent={dashboardData?.machines?.total ? Math.round((dashboardData.machines.connected / dashboardData.machines.total) * 100) : 0}
                strokeColor="#10b981"
                showInfo={false}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DatabaseOutlined style={{ color: '#8b5cf6' }} />
                <span>Storage Overview</span>
              </div>
            }
            loading={dashboardLoading}
            style={{ 
              borderRadius: '12px',
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
              border: '1px solid #e2e8f0',
              height: '100%'
            }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            bodyStyle={{ padding: '20px' }}
          >
            <Row gutter={[12, 12]}>
              <Col xs={12} sm={12}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#faf5ff'
                  }}
                  bodyStyle={{ padding: '16px' }}
                >
                  <div style={{ 
                    fontSize: '28px', 
                    fontWeight: 'bold', 
                    color: '#8b5cf6',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.storage?.total_gb || 0}
                  </div>
                  <Text type="secondary" style={{ fontSize: '14px' }}>GB Used</Text>
                </Card>
              </Col>
              <Col xs={12} sm={12}>
                <Card 
                  size="small"
                  style={{ 
                    textAlign: 'center',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: dashboardData?.storage?.total_gb && dashboardData.storage.total_gb > 800 ? '#fef2f2' : '#f0fdf4'
                  }}
                  bodyStyle={{ padding: '16px' }}
                >
                  <div style={{ 
                    fontSize: '28px', 
                    fontWeight: 'bold', 
                    color: dashboardData?.storage?.total_gb && dashboardData.storage.total_gb > 800 ? '#ef4444' : '#10b981',
                    marginBottom: '4px'
                  }}>
                    {dashboardData?.storage?.total_gb && dashboardData.storage.total_gb > 800 ? 'High' : 'Normal'}
                  </div>
                  <Text type="secondary" style={{ fontSize: '14px' }}>Status</Text>
                </Card>
              </Col>
            </Row>
            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <Text type="secondary" style={{ fontSize: '14px' }}>
                Storage Capacity: {dashboardData?.storage?.total_gb ? Math.min((dashboardData.storage.total_gb / 1000) * 100, 100).toFixed(1) : 0}% utilized
              </Text>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default UserDashboard
