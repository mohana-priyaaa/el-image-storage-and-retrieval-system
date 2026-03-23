import React, { useEffect, useState } from 'react'
import { 
  Row, 
  Col, 
  Card, 
  Table, 
  Typography, 
  Tag, 
  Statistic,
  Button,
  Spin,
  App
} from 'antd'
import { 
  UserOutlined,
  SearchOutlined,
  DownloadOutlined,
  ReloadOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileOutlined,
  InfoCircleOutlined,
  DeleteOutlined
} from '@ant-design/icons'
import { Doughnut, Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title as ChartTitle,
  Tooltip as ChartTooltip,
  Legend,
  ArcElement,
  BarElement,
  Filler,
} from 'chart.js'
import useAuthStore from '../stores/authStore'
import useDataStore from '../stores/dataStore'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ChartTitle,
  ChartTooltip,
  Legend,
  ArcElement,
  BarElement,
  Filler
)

const { Title, Text } = Typography

const UserReports = () => {
  const { user, isAuthenticated, loading: authLoading } = useAuthStore()
  const { 
    fetchUserReport, 
    fetchSystemAnalytics, 
    loading: dataStoreLoading 
  } = useDataStore()
  
  // Get notification from App hooks (Ant Design v5) - displays in top-right corner
  const { notification: notificationApi } = App.useApp()
  
  // State for all user activities (admin only)
  const [allUserActivities, setAllUserActivities] = useState([])
  const [reportData, setReportData] = useState(null)
  const [systemAnalytics, setSystemAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [deletingIds, setDeletingIds] = useState(new Set())

  const isAdmin = user?.role === 'superadmin' || user?.role === 'SuperAdmin' || user?.role === 'systemadmin'
  
  // Debug logging
  console.log('User role check:', { 
    userRole: user?.role, 
    isAdmin, 
    user: user
  })

  // Function to fetch all user activities and downloads (admin only)
  const fetchAllUserActivities = async () => {
    try {
      const [activitiesResponse, downloadsResponse] = await Promise.all([
        fetch(`${import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'}/api/user-activity/recent-activity?limit=100`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth-storage') ? JSON.parse(localStorage.getItem('auth-storage')).state?.token : ''}`
          }
        }),
        fetch(`${import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'}/api/user-activity/recent-downloads?limit=100`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth-storage') ? JSON.parse(localStorage.getItem('auth-storage')).state?.token : ''}`
          }
        })
      ])
      
      const activities = activitiesResponse.ok ? await activitiesResponse.json() : []
      const downloads = downloadsResponse.ok ? await downloadsResponse.json() : []
      
      // Combine activities and downloads
      setAllUserActivities([...activities, ...downloads.map(d => ({ ...d, type: 'download' }))])
    } catch (error) {
      console.error('Error fetching all user activities:', error)
    }
  }

  useEffect(() => {
    const fetchReports = async () => {
      console.log('UserReports useEffect triggered', { authLoading, isAuthenticated, userId: user?.user_id, isAdmin })
      
      // Don't fetch if auth is still loading or user is not authenticated
      if (authLoading || !isAuthenticated || !user?.user_id) {
        console.log('Auth not ready yet, skipping fetch', { authLoading, isAuthenticated, userId: user?.user_id })
        return
      }

      console.log('Starting to fetch reports for user:', user.user_id)
      setLoading(true)
      try {
        // Fetch user report for current user
        const userReportResult = await fetchUserReport(user.user_id, 30)
        if (userReportResult.success) {
          setReportData(userReportResult.data)
        } else {
          message.error({
            content: userReportResult.error || 'Failed to fetch user report.',
            duration: 4,
          })
        }

        // Fetch system analytics and all user activities if admin
        if (isAdmin) {
          const systemAnalyticsResult = await fetchSystemAnalytics(30)
          if (systemAnalyticsResult.success) {
            setSystemAnalytics(systemAnalyticsResult.data)
          } else {
            message.error({
              content: systemAnalyticsResult.error || 'Failed to fetch system analytics.',
              duration: 4,
            })
          }
          
          // Fetch all user activities for admin
          await fetchAllUserActivities()
        }
      } catch (error) {
        message.error({
          content: 'Failed to fetch reports.',
          duration: 4,
        })
        console.error('Error fetching reports:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchReports()
  }, [authLoading, isAuthenticated, user?.user_id, isAdmin])

  const handleRefresh = () => {
    // Don't refresh if auth is not ready
    if (authLoading || !isAuthenticated || !user?.user_id) {
      message.warning({
        content: 'Authentication not ready yet. Please wait.',
        duration: 3,
      })
      return
    }

    setLoading(true)
    // Re-fetch data
    const fetchReports = async () => {
      try {
        const userReportResult = await fetchUserReport(user.user_id, 30)
        if (userReportResult.success) {
          setReportData(userReportResult.data)
        }

        if (isAdmin) {
          const systemAnalyticsResult = await fetchSystemAnalytics(30)
          if (systemAnalyticsResult.success) {
            setSystemAnalytics(systemAnalyticsResult.data)
          }
          
          // Fetch all user activities for admin
          await fetchAllUserActivities()
        }
      } catch (error) {
        message.error({
          content: 'Failed to refresh reports.',
          duration: 4,
        })
        console.error('Error refreshing reports:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchReports()
  }

  const getRelativeTime = (timestamp) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now - date
    const diffSeconds = Math.floor(diffMs / 1000)
    const diffMinutes = Math.floor(diffSeconds / 60)
    const diffHours = Math.floor(diffMinutes / 60)
    const diffDays = Math.floor(diffHours / 24)
    
    if (diffSeconds < 60) return 'Just now'
    if (diffMinutes < 60) return `${diffMinutes}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    
    // For older dates, show actual date
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
  }

  // Function to handle delete network share download
  const handleDeleteNetworkShare = async (downloadId) => {
    try {
      setDeletingIds(prev => new Set(prev).add(downloadId))
      
      const token = localStorage.getItem('auth-storage') ? JSON.parse(localStorage.getItem('auth-storage')).state?.token : ''
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'}/api/network-share/delete`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ download_id: downloadId })
      })
      
      // Check if response is ok first
      if (!response.ok) {
        let errorMessage = 'Failed to delete network share folder'
        try {
          const errorData = await response.json()
          errorMessage = errorData.detail || errorData.message || errorMessage
        } catch (e) {
          errorMessage = response.statusText || errorMessage
        }
        // Display notification in top-right corner
        notificationApi.error({
          message: 'Delete Failed',
          description: errorMessage,
          placement: 'topRight',
          duration: 6,
        })
        return
      }
      
      // Parse success response
      let data
      try {
        data = await response.json()
      } catch (e) {
        data = { message: 'Network share folder deleted successfully' }
      }
      
      // Success case - display notification in top-right corner
      const successMsg = data.message || 'Network share folder deleted successfully from network share'
      notificationApi.success({
        message: 'Delete Successful',
        description: successMsg,
        placement: 'topRight',
        duration: 4,
      })
      
      // Note: We don't refresh the data to keep the entry visible in the table for audit purposes
    } catch (error) {
      // Display error message for network errors or other exceptions
      const errorMessage = error.message || 'Failed to delete network share folder. Please try again.'
      notificationApi.error({
        message: 'Delete Failed',
        description: errorMessage,
        placement: 'topRight',
        duration: 6,
      })
      console.error('Delete error:', error)
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev)
        newSet.delete(downloadId)
        return newSet
      })
    }
  }

  // Combined activities and downloads for the main table
  const combinedActivities = isAdmin ? [
    // For admins, show all user activities
    ...(allUserActivities || []).map(activity => ({
      ...activity,
      type: 'activity',
      display_name: activity.query || 'Search Activity',
      display_size: activity.results_count || '-'
    }))
  ] : [
    // For regular users, show only their own activities
    ...(reportData?.recent_activities || []).map(activity => ({
      ...activity,
      type: 'activity',
      display_name: activity.query || 'Search Activity',
      display_size: activity.results_count || '-'
    })),
    ...(reportData?.recent_downloads || []).map(download => ({
      ...download,
      type: 'download',
      display_name: download.file_name,
      display_size: download.file_size || '-'
    }))
  ]
  
  // Sort by timestamp (newest first)
  combinedActivities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  const activityColumns = [
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type) => {
        const colors = {
          'activity': 'blue',
          'download': 'green'
        }
        const icons = {
          'activity': <SearchOutlined />,
          'download': <DownloadOutlined />
        }
        return (
          <Tag color={colors[type] || 'default'} icon={icons[type]}>
            {type.toUpperCase()}
          </Tag>
        )
      }
    },
    {
      title: 'Search Type',
      dataIndex: 'search_type',
      key: 'search_type',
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
      title: 'Description',
      dataIndex: 'display_name',
      key: 'display_name',
      ellipsis: true
    },
    {
      title: 'Results/Size',
      dataIndex: 'display_size',
      key: 'display_size',
      render: (size) => size || '-'
    },
    {
      title: 'User',
      dataIndex: 'user_name',
      key: 'user_name',
      render: (name) => {
        if (!name) return '-'
        
        // Get first letter for avatar
        const firstLetter = name.charAt(0).toUpperCase()
        
        // Generate a consistent color based on username
        const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16']
        const colorIndex = name.length % colors.length
        const avatarColor = colors[colorIndex]
        
        return (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            padding: '4px 8px',
            borderRadius: '6px',
            backgroundColor: '#f8f9fa',
            border: '1px solid #e9ecef'
          }}>
            <div style={{
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              backgroundColor: avatarColor,
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 'bold',
              flexShrink: 0
            }}>
              {firstLetter}
            </div>
            <span style={{ 
              fontSize: '13px',
              fontWeight: '500',
              color: '#495057',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {name}
            </span>
          </div>
        )
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => {
        // Show delete button only for Network Share downloads
        if (record.type === 'download' && record.search_type === 'Network Share' && record.id) {
          return (
            <Button
              type="primary"
              danger
              size="small"
              icon={<DeleteOutlined />}
              loading={deletingIds.has(record.id)}
              onClick={() => handleDeleteNetworkShare(record.id)}
              title="Delete from network share"
            >
              Delete
            </Button>
          )
        }
        return '-'
      }
    }
  ]

  // Chart data for search breakdown
  const searchBreakdownChartData = {
    labels: Object.keys(reportData?.search_breakdown || {}),
    datasets: [
      {
        data: Object.values(reportData?.search_breakdown || {}),
        backgroundColor: [
          '#EC6B56', // Burnt Sienna for EL Images
          '#FFC154', // Crayola's Maize for IVC Files  
          '#47B39C'  // Keppel for RFID
        ],
        hoverBackgroundColor: [
          '#E55A47', // Darker Burnt Sienna on hover
          '#FFB840', // Darker Crayola's Maize on hover
          '#3FA68F'  // Darker Keppel on hover
        ],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverBorderWidth: 3
      }
    ]
  }

  // Chart data for system analytics searches by type
  const systemSearchBreakdownChartData = {
    labels: Object.keys(systemAnalytics?.searches_by_type || {}),
    datasets: [
      {
        data: Object.values(systemAnalytics?.searches_by_type || {}),
        backgroundColor: [
          '#EC6B56', // Burnt Sienna for EL Images
          '#FFC154', // Crayola's Maize for IVC Files  
          '#47B39C'  // Keppel for RFID
        ],
        hoverBackgroundColor: [
          '#E55A47', // Darker Burnt Sienna on hover
          '#FFB840', // Darker Crayola's Maize on hover
          '#3FA68F'  // Darker Keppel on hover
        ],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverBorderWidth: 3
      }
    ]
  }

  // Activity trends over time (last 7 days)
  const getActivityTrends = () => {
    const last7Days = []
    const today = new Date()
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today)
      date.setDate(date.getDate() - i)
      last7Days.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    
    // Count activities by day from actual data
    const activityCounts = last7Days.map((_, index) => {
      // Count activities from the last 7 days
      const targetDate = new Date(today)
      targetDate.setDate(targetDate.getDate() - (6 - index))
      
      const dayStart = new Date(targetDate)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(targetDate)
      dayEnd.setHours(23, 59, 59, 999)
      
      const dayActivities = combinedActivities.filter(activity => {
        const activityDate = new Date(activity.timestamp)
        return activityDate >= dayStart && activityDate <= dayEnd
      })
      
      return dayActivities.length
    })
    
    return {
      labels: last7Days,
      datasets: [
        {
          label: 'Daily Activities',
          data: activityCounts,
          backgroundColor: 'rgba(59, 130, 246, 0.8)',
          borderColor: '#3b82f6',
          borderWidth: 1,
          borderRadius: 4,
          borderSkipped: false,
        }
      ]
    }
  }

  if (authLoading || !isAuthenticated || loading || !user?.user_id) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
        <Spin size="large" tip={
          authLoading ? "Initializing authentication..." : 
          !isAuthenticated ? "Please log in..." :
          !user?.user_id ? "Loading user data..." : 
          "Loading reports..."
        } />
      </div>
    )
  }

  return (
    <div style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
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
              User Reports
            </Title>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={handleRefresh}
              loading={loading}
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
            {isAdmin ? 'System-wide analytics and all user activities overview.' : `Analytics and activity overview for ${reportData?.user_name || user?.username || 'current user'}.`}
          </Text>
        </div>
      </div>

      {/* Analytics Section */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} lg={8}>
          <Card 
            title="User Statistics"
            style={{ borderRadius: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #e2e8f0', height: '100%' }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            loading={loading}
          >
            <Statistic title="Total Activities" value={reportData?.total_searches || 0} prefix={<SearchOutlined style={{ color: '#3b82f6' }} />} />
            <Statistic title="Total Downloads" value={reportData?.total_downloads || 0} prefix={<DownloadOutlined style={{ color: '#10b981' }} />} style={{ marginTop: '16px' }} />
            <Statistic title="User Name" value={reportData?.user_name || reportData?.username || 'N/A'} prefix={<UserOutlined style={{ color: '#8b5cf6' }} />} style={{ marginTop: '16px' }} />
          </Card>
        </Col>
         <Col xs={24} lg={8}>
           <Card 
             title="Search Breakdown by Type"
             style={{ borderRadius: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #e2e8f0', height: '100%' }}
             headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
             loading={loading}
           >
             <div style={{ height: '250px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
               {Object.keys(searchBreakdownChartData.labels).length > 0 ? (
                 <Doughnut data={searchBreakdownChartData} options={{ responsive: true, maintainAspectRatio: false }} />
               ) : (
                 <Text type="secondary">No search data available.</Text>
               )}
             </div>
           </Card>
         </Col>
         <Col xs={24} lg={8}>
           <Card 
             title="Activity Trends (Last 7 Days)"
             style={{ borderRadius: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #e2e8f0', height: '100%' }}
             headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
             loading={loading}
           >
             <div style={{ height: '250px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
               <Bar 
                 data={getActivityTrends()} 
                 options={{ 
                   responsive: true, 
                   maintainAspectRatio: false,
                   plugins: {
                     legend: {
                       display: false
                     }
                   },
                   scales: {
                     y: {
                       beginAtZero: true,
                       ticks: {
                         stepSize: 1
                       }
                     }
                   }
                 }} 
               />
             </div>
           </Card>
         </Col>
        {isAdmin && systemAnalytics && (
          <Col xs={24} lg={8}>
            <Card 
              title="System-wide Search Types"
              style={{ borderRadius: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #e2e8f0', height: '100%' }}
              headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
              loading={loading}
            >
              <div style={{ height: '250px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                {Object.keys(systemSearchBreakdownChartData.labels).length > 0 ? (
                  <Doughnut data={systemSearchBreakdownChartData} options={{ responsive: true, maintainAspectRatio: false }} />
                ) : (
                  <Text type="secondary">No system-wide search data available.</Text>
                )}
              </div>
            </Card>
          </Col>
        )}
       </Row>


       {/* All Activities Table */}
      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card 
            title={isAdmin ? "All User Activities & Downloads" : "My Activities & Downloads"}
            style={{ borderRadius: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #e2e8f0', height: '100%' }}
            headStyle={{ backgroundColor: '#E6F7FF', borderBottom: '1px solid #C5D5D8', color: '#000000' }}
            loading={loading}
          >
            <Table
              dataSource={combinedActivities}
              columns={activityColumns}
              pagination={{ pageSize: 10 }}
              rowKey={(record) => `${record.type}_${record.id}`}
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: (
                  <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                    <InfoCircleOutlined style={{ fontSize: '24px', marginBottom: '8px' }} />
                    <div>No activities found.</div>
                  </div>
                )
              }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default UserReports