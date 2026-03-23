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
  Button
} from 'antd'
import { 
  UserOutlined, 
  DesktopOutlined, 
  DatabaseOutlined, 
  CloudServerOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  SettingOutlined,
  UserAddOutlined,
  LockOutlined,
  UserDeleteOutlined,
  ToolOutlined
} from '@ant-design/icons'
import { Line, Doughnut } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title as ChartTitle,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
} from 'chart.js'
import useAuthStore from '../stores/authStore'
import useMachineStore from '../stores/machineStore'
import useUserStore from '../stores/userStore'
import useDashboardStore from '../stores/dashboardStore'
import useMDBStore from '../stores/mdbStore'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ChartTitle,
  Tooltip,
  Legend,
  ArcElement,
  Filler
)

const { Title, Text } = Typography

const AdminDashboard = () => {
  const { user } = useAuthStore()
  const { machines, machineStatus, fetchMachines, fetchMachineStatus } = useMachineStore()
  const { users, fetchUsers } = useUserStore()
  const { dashboardData, machineStatus: dashboardMachineStatus, connectivityTrends, fetchDashboardSummary, fetchMachineStatus: fetchDashboardMachineStatus, fetchConnectivityTrends, clearCache, loading: dashboardLoading } = useDashboardStore()
  const { machineOptions, fetchMachineOptions } = useMDBStore()
  const [loading, setLoading] = useState(true)

  // Add CSS styles for interactive effects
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
    
    
    .chart-card {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
      cursor: pointer;
    }
    
    .chart-card:hover {
      transform: translateY(-2px) !important;
      box-shadow: 0 8px 25px rgba(0,0,0,0.12) !important;
    }
    
    .data-card {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    
    .data-card:hover {
      transform: translateY(-2px) !important;
      box-shadow: 0 8px 25px rgba(0,0,0,0.12) !important;
    }
    
    .interactive-button {
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    
    .interactive-button:hover {
      transform: translateY(-1px) !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
    }
    
    .interactive-button:active {
      transform: translateY(0) !important;
    }
    
    .metric-container {
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
      cursor: pointer;
    }
    
    .metric-container:hover {
      transform: translateY(-2px) !important;
      box-shadow: 0 6px 20px rgba(0,0,0,0.1) !important;
    }
    
    .activity-item {
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
      cursor: pointer;
    }
    
    .activity-item:hover {
      background-color: #f8f9fa !important;
      transform: translateX(4px) !important;
    }
    
    .table-row:hover {
      background-color: #f8f9fa !important;
    }
    
    .kpi-card .ant-statistic-title {
      font-weight: 700 !important;
      opacity: 1 !important;
      font-size: 14px !important;
    }
  `

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true)
      try {
        await Promise.all([
          fetchDashboardSummary(),
          fetchDashboardMachineStatus(),
          fetchConnectivityTrends(),
          fetchUsers(), // Keep for backward compatibility
          fetchMachineOptions() // Fetch MDB machine options
        ])
      } catch (error) {
        console.error('Error loading dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [fetchDashboardSummary, fetchDashboardMachineStatus, fetchConnectivityTrends, fetchUsers, fetchMachineOptions])


  const doughnutChartData = {
    labels: ['Connected', 'Failed', 'EL Machines', 'RFID Machines', 'IVC Machines'],
    datasets: [
      {
        data: [
          dashboardData?.machines?.connected || 0,
          dashboardData?.machines?.failed || 0,
          dashboardData?.machines?.by_type?.el || 0,
          dashboardData?.machines?.by_type?.rfid || 0,
          dashboardData?.machines?.by_type?.ivc || 0
        ],
        backgroundColor: [
          '#D8F2E9', // Azureish White for Connected
          '#FFBABA', // Melon for Failed
          '#AFCAE6', // Light Steel Blue for EL Machines
          '#9592AD', // Manatee for RFID Machines
          '#FFE6C2'  // Bisque for IVC Machines
        ],
        hoverBackgroundColor: [
          '#C8E8D9', // Darker Azureish White on hover
          '#FFA8A8', // Darker Melon on hover
          '#9FC0D6', // Darker Light Steel Blue on hover
          '#85829D', // Darker Manatee on hover
          '#FFD6A2'  // Darker Bisque on hover
        ],
        borderWidth: 2,
        borderColor: '#ffffff',
        hoverBorderWidth: 3
      }
    ]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top'
      }
    }
  }

  // Helper function to format relative time
  const getRelativeTime = (timestamp) => {
    const now = new Date()
    const time = new Date(timestamp)
    const diffInMs = now - time
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60))
    const diffInHours = Math.floor(diffInMinutes / 60)
    const diffInDays = Math.floor(diffInHours / 24)

    if (diffInMinutes < 60) {
      return `${diffInMinutes} minute${diffInMinutes !== 1 ? 's' : ''} ago`
    } else if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`
    } else {
      return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`
    }
  }

  // Get recent activities from dashboard data
  const recentActivities = dashboardData?.recent_activities?.map(activity => ({
    id: activity.id,
    user: activity.user,
    action: activity.action,
    time: getRelativeTime(activity.timestamp),
    type: activity.action.toLowerCase().includes('delete') ? 'delete' :
          activity.action.toLowerCase().includes('create') || activity.action.toLowerCase().includes('add') ? 'create' :
          activity.action.toLowerCase().includes('update') || activity.action.toLowerCase().includes('edit') ? 'update' :
          'other'
  })) || []



  return (
    <div className="p-6 min-h-screen" style={{ backgroundColor: '#f5f5f5' }}>
      <style>{cardStyles}</style>
      <div style={{ marginBottom: '24px' }}>
        <div style={{ 
          backgroundColor: '#ffffff', 
          padding: '16px 20px', 
          borderRadius: '8px',
          border: '1px solid #e8e8e8',
          marginBottom: '16px'
        }}>
          <Title level={2} style={{ margin: 0, color: '#000000' }}>
            Admin Dashboard
          </Title>
          <Text type="secondary" style={{ fontSize: '16px', color: '#666666' }}>
            Welcome back, {user?.username}! Here's what's happening with your system.
          </Text>
        </div>
      </div>

        {/* Statistics Cards */}
      <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} sm={12} lg={6}>
            <Card
            className="kpi-card"
              style={{
              backgroundColor: '#8A9BB8', 
              border: '1px solid #8A9BB8', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic
              title="Total Users"
              value={dashboardData?.users?.total || 0}
              prefix={<UserOutlined style={{ color: '#ffffff', fontSize: '20px' }} />}
              valueStyle={{ color: '#ffffff', fontSize: '24px', fontWeight: '600' }}
              titleStyle={{ color: '#ffffff', fontSize: '14px', fontWeight: '700', opacity: 1 }}
              suffix={
                <span style={{ fontSize: '12px', color: '#ffffff', marginLeft: '8px', opacity: 0.8 }}>
                  Active: {dashboardData?.users?.active || 0}
                </span>
              }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
            className="kpi-card"
              style={{
              backgroundColor: '#DC9898', 
              border: '1px solid #DC9898', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic
              title="Total Machines"
              value={dashboardData?.machines?.total || 0}
              prefix={<DesktopOutlined style={{ color: '#000000' }} />}
              valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
              titleStyle={{ color: '#000000', fontSize: '14px', fontWeight: '700', opacity: 1 }}
              suffix={
                <span style={{ fontSize: '12px', color: '#000000', marginLeft: '8px', opacity: 0.8 }}>
                  Connected: {dashboardData?.machines?.connected || 0}
                </span>
              }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
            className="kpi-card"
              style={{
              backgroundColor: '#EEDCA2', 
              border: '1px solid #EEDCA2', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic
              title="Data Storage"
              value={dashboardData?.storage?.total_gb || 0}
              prefix={<DatabaseOutlined style={{ color: '#000000' }} />}
              suffix="GB"
              valueStyle={{ color: '#000000', fontSize: '24px', fontWeight: '600' }}
              titleStyle={{ color: '#000000', fontSize: '14px', fontWeight: '700', opacity: 1 }}
              precision={2}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
            className="kpi-card"
              style={{
              backgroundColor: '#BEDDAA', 
              border: '1px solid #BEDDAA', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Statistic
              title="MDB Machines"
              value={machineOptions?.length || 0}
              prefix={<CloudServerOutlined style={{ color: '#000000' }} />}
              valueStyle={{ 
                color: '#000000',
                fontSize: '24px', 
                fontWeight: '600'
              }}
              titleStyle={{ color: '#000000', fontSize: '14px', fontWeight: '700', opacity: 1 }}
              suffix={
                <span style={{ fontSize: '12px', color: '#000000', marginLeft: '8px', opacity: 0.8 }}>
                  {machineOptions?.map(m => m.label).join(', ') || 'I5, I6, I7'}
                </span>
              }
              />
            </Card>
          </Col>
        </Row>

        {/* Charts Row */}
      <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} lg={12}>
             <Card 
             className="chart-card"
             title="Machine Status Distribution"
               style={{
               backgroundColor: '#ffffff', 
               border: '1px solid #e8e8e8', 
               borderRadius: '8px',
               boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
             }}
             headStyle={{ 
               backgroundColor: '#E6F7FF', 
               borderBottom: '1px solid #C5D5D8',
               borderRadius: '8px 8px 0 0',
               padding: '16px 20px',
               color: '#000000'
             }}
             bodyStyle={{ padding: '20px' }}
              extra={
                <Space>
                    <Button 
                  className="interactive-button"
                      icon={<ReloadOutlined />} 
                      loading={dashboardLoading}
                      style={{ 
                    backgroundColor: '#f0f0f0', 
                    border: '1px solid #d9d9d9',
                    color: '#595959'
                      }}
                      onClick={async () => {
                        try {
                          await fetchDashboardSummary()
                          await fetchDashboardMachineStatus()
                          await fetchConnectivityTrends()
                        } catch (error) {
                          console.error('Error refreshing dashboard:', error)
                        }
                      }}
                >
                  Refresh
                </Button>
                    <Button 
                  className="interactive-button"
                  type="dashed"
                      size="small"
                      loading={dashboardLoading}
                      style={{ 
                    backgroundColor: '#f0f0f0', 
                    border: '1px solid #d9d9d9',
                    color: '#595959'
                      }}
                      onClick={async () => {
                        try {
                          await clearCache()
                          await fetchDashboardSummary()
                          await fetchDashboardMachineStatus()
                          await fetchConnectivityTrends()
                        } catch (error) {
                          console.error('Error clearing cache:', error)
                        }
                      }}
                    >
                      Clear Cache
                    </Button>
                </Space>
              }
          >
            <div style={{ height: '300px' }}>
              <Doughnut data={doughnutChartData} options={chartOptions} />
              </div>
            </Card>
          </Col>
          <Col xs={24} lg={12}>
             <Card 
             className="chart-card"
             title="Connectivity Trends (7 Days)"
             loading={dashboardLoading}
               style={{
               backgroundColor: '#ffffff', 
               border: '1px solid #e8e8e8', 
               borderRadius: '8px',
               boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
             }}
             headStyle={{ 
               backgroundColor: '#E6F7FF', 
               borderBottom: '1px solid #C5D5D8',
               borderRadius: '8px 8px 0 0',
               padding: '16px 20px',
               color: '#000000'
             }}
             bodyStyle={{ padding: '20px' }}
          >
            <div style={{ height: '300px' }}>
                {connectivityTrends ? (
                  <Line 
                    data={{
                      labels: connectivityTrends.labels || [],
                      datasets: connectivityTrends.datasets || []
                    }} 
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                        position: 'top'
                        }
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          max: 100,
                          ticks: {
                            callback: function(value) {
                              return value + '%'
                          }
                        }
                        }
                      }
                    }} 
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                  <Text type="secondary">Loading connectivity trends...</Text>
                  </div>
                )}
              </div>
            </Card>
          </Col>
        </Row>

        {/* Machine Status Overview and Recent Activities Row */}
      <Row gutter={[16, 16]}>
          <Col xs={24} lg={16}>
            <Card 
            className="data-card"
            title="Machine Status Overview" 
            loading={loading || dashboardLoading}
              style={{
              backgroundColor: '#ffffff', 
              border: '1px solid #e8e8e8', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            headStyle={{ 
              backgroundColor: '#E6F7FF', 
              borderBottom: '1px solid #C5D5D8',
              borderRadius: '8px 8px 0 0',
              padding: '16px 20px',
              color: '#000000'
            }}
            bodyStyle={{ padding: '20px' }}
            >
              <Table
                dataSource={dashboardMachineStatus?.map(machine => ({
                  key: machine.id,
                  name: machine.name,
                  type: machine.type,
                  ip_address: machine.ip_address,
                  status: machine.status,
                  lastUpdated: machine.last_checked ? new Date(machine.last_checked).toLocaleString() : 'Never'
                })) || []}
                columns={[
                  {
                  title: 'Name',
                    dataIndex: 'name',
                    key: 'name',
                  },
                  {
                    title: 'Type',
                    dataIndex: 'type',
                    key: 'type',
                    render: (type) => (
                    <Tag color={type === 'EL' ? 'blue' : type === 'RFID' ? 'purple' : 'orange'}>
                        {type}
                      </Tag>
                    ),
                  },
                  {
                    title: 'IP Address',
                    dataIndex: 'ip_address',
                    key: 'ip_address',
                  },
                  {
                    title: 'Status',
                    dataIndex: 'status',
                    key: 'status',
                    render: (status) => (
                    <Tag color={status === 'active' ? 'green' : 'red'}>
                        {status?.toUpperCase()}
                      </Tag>
                    ),
                  },
                  {
                    title: 'Last Checked',
                    dataIndex: 'lastUpdated',
                    key: 'lastUpdated',
                },
              ]}
              pagination={{ pageSize: 8 }}
                size="small"
                scroll={{ x: 600 }}
              style={{ backgroundColor: '#ffffff' }}
              />
            </Card>
          </Col>
          <Col xs={24} lg={8}>
            <Card 
            className="data-card"
            title="Recent Activities" 
            loading={loading || dashboardLoading}
              style={{
              backgroundColor: '#ffffff', 
              border: '1px solid #e8e8e8', 
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            headStyle={{ 
              backgroundColor: '#E6F7FF', 
              borderBottom: '1px solid #C5D5D8',
              borderRadius: '8px 8px 0 0',
              padding: '16px 20px',
              color: '#000000'
            }}
            bodyStyle={{ padding: '20px' }}
            >
              {recentActivities.length > 0 ? (
                <List
                  itemLayout="horizontal"
                  dataSource={recentActivities}
                  renderItem={item => {
                    const getActivityIcon = (type, action) => {
                      const iconStyle = { 
                        fontSize: '18px',
                        fontWeight: 'bold'
                      }
                      
                      // Check for specific user-related actions
                      if (action?.toLowerCase().includes('password')) {
                        return <LockOutlined style={{ color: '#faad14', ...iconStyle }} />
                      }
                      if (action?.toLowerCase().includes('user') && type === 'create') {
                        return <UserAddOutlined style={{ color: '#52c41a', ...iconStyle }} />
                      }
                      if (action?.toLowerCase().includes('user') && type === 'delete') {
                        return <UserDeleteOutlined style={{ color: '#f5222d', ...iconStyle }} />
                      }
                      if (action?.toLowerCase().includes('machine') || action?.toLowerCase().includes('configuration')) {
                        return <ToolOutlined style={{ color: '#1890ff', ...iconStyle }} />
                      }
                      if (action?.toLowerCase().includes('status') || action?.toLowerCase().includes('toggle')) {
                        return <SettingOutlined style={{ color: '#722ed1', ...iconStyle }} />
                      }
                      
                      // Default icons by type
                      switch (type) {
                        case 'create': return <UserAddOutlined style={{ color: '#52c41a', ...iconStyle }} />
                        case 'update': return <EditOutlined style={{ color: '#1890ff', ...iconStyle }} />
                        case 'delete': return <UserDeleteOutlined style={{ color: '#f5222d', ...iconStyle }} />
                        default: return <SettingOutlined style={{ color: '#722ed1', ...iconStyle }} />
                      }
                    }
                    
                    return (
                       <List.Item className="activity-item" style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <List.Item.Meta
                           avatar={
                             <div style={{ 
                               display: 'flex', 
                               alignItems: 'center', 
                               justifyContent: 'center',
                               width: '40px',
                               height: '40px'
                             }}>
                               {getActivityIcon(item.type, item.action)}
                             </div>
                           }
                        title={<span style={{ color: '#262626', fontWeight: '500' }}>{item.user}</span>}
                          description={
                          <Space direction="vertical" size={0}>
                            <Text style={{ color: '#595959' }}>{item.action}</Text>
                              <Text type="secondary" style={{ fontSize: '12px' }}>
                                {item.time}
                              </Text>
                            </Space>
                          }
                        />
                      </List.Item>
                    )
                  }}
                />
              ) : (
              <div className="text-center py-4">
                <Text type="secondary">No recent activities</Text>
                </div>
              )}
            </Card>
          </Col>
        </Row>

    </div>
  )
}

export default AdminDashboard
