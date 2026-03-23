import React, { useState } from 'react'
import { Card, Form, DatePicker, Select, Button, Table, Typography, Space, Row, Col } from 'antd'
import { BarChartOutlined, FileTextOutlined, DownloadOutlined, EyeOutlined } from '@ant-design/icons'
import { Line } from 'react-chartjs-2'

const { Title, Text } = Typography
const { RangePicker } = DatePicker
const { Option } = Select

const ReportsUser = () => {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  // Mock user reports data
  const mockReports = [
    { id: 1, name: 'My Search Activity', type: 'Activity', date: '2024-01-09', status: 'completed', size: '0.5 MB' },
    { id: 2, name: 'Download History', type: 'Activity', date: '2024-01-08', status: 'completed', size: '0.3 MB' },
    { id: 3, name: 'Weekly Summary', type: 'Summary', date: '2024-01-07', status: 'completed', size: '1.2 MB' },
  ]

  // Chart data for user activity
  const activityData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Searches',
        data: [12, 19, 8, 15, 22, 5, 3],
        borderColor: 'rgb(75, 192, 192)',
        backgroundColor: 'rgba(75, 192, 192, 0.2)',
        tension: 0.1
      },
      {
        label: 'Downloads',
        data: [8, 12, 6, 9, 15, 3, 2],
        borderColor: 'rgb(255, 99, 132)',
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        tension: 0.1
      }
    ]
  }

  const columns = [
    { title: 'Report Name', dataIndex: 'name', key: 'name' },
    { title: 'Type', dataIndex: 'type', key: 'type' },
    { title: 'Generated', dataIndex: 'date', key: 'date' },
    { title: 'Size', dataIndex: 'size', key: 'size' },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EyeOutlined />}>View</Button>
          <Button type="link" icon={<DownloadOutlined />}>Download</Button>
        </Space>
      ),
    },
  ]

  const generateReport = async (values) => {
    setLoading(true)
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000))
      console.log('Generating report:', values)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6">
      <Title level={2} className="mb-6">
        <BarChartOutlined className="mr-2" />
        User Reports
      </Title>
      
      {/* Content commented out - to be implemented later */}
      {/*
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Generate Personal Report">
            <Form form={form} layout="vertical" onFinish={generateReport}>
              <Form.Item name="reportType" label="Report Type">
                <Select placeholder="Select report type">
                  <Option value="activity">My Activity Summary</Option>
                  <Option value="searches">Search History</Option>
                  <Option value="downloads">Download History</Option>
                  <Option value="weekly">Weekly Summary</Option>
                </Select>
              </Form.Item>
              
              <Form.Item name="dateRange" label="Date Range">
                <RangePicker style={{ width: '100%' }} />
              </Form.Item>
              
              <Form.Item name="format" label="Export Format">
                <Select defaultValue="pdf">
                  <Option value="pdf">PDF</Option>
                  <Option value="excel">Excel</Option>
                  <Option value="csv">CSV</Option>
                </Select>
              </Form.Item>
              
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={loading} block>
                  Generate Report
                </Button>
              </Form.Item>
            </Form>
          </Card>

          <Card title="Quick Actions" className="mt-4">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button block>Export Search History</Button>
              <Button block>Export Download History</Button>
              <Button block>Generate Weekly Summary</Button>
            </Space>
          </Card>
        </Col>
        
        <Col xs={24} lg={16}>
          <Card title="My Activity Overview">
            <div style={{ height: '300px' }}>
              <Line 
                data={activityData} 
                options={{ 
                  maintainAspectRatio: false,
                  responsive: true,
                  plugins: {
                    legend: {
                      position: 'top'
                    }
                  }
                }} 
              />
            </div>
          </Card>

          <Card title="My Reports" className="mt-4">
            <Table
              columns={columns}
              dataSource={mockReports}
              rowKey="id"
              pagination={{ pageSize: 5 }}
              size="small"
            />
          </Card>
        </Col>
      </Row>
      */}
    </div>
  )
}

export default ReportsUser
