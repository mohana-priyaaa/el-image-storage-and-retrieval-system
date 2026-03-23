import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Card, Statistic, Table, Input, Button, Modal, Form, Select, Tag, Space, Tabs, Descriptions, Avatar, Divider, Typography, Alert, Switch, Drawer } from 'antd'
import { SearchOutlined, EditOutlined, DeleteOutlined, EyeOutlined, PlusOutlined, DesktopOutlined, ToolOutlined, CheckCircleOutlined, CloseCircleOutlined, FileTextOutlined, FileOutlined } from '@ant-design/icons'
import useFileMachineConfigureStore from '../stores/filemachineconfigurestore'
import useAuthStore from '../stores/authStore'

const { Title, Text } = Typography
const { Option } = Select

// Icons Components
const ViewIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3.5"/>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/>
  </svg>
)

const EditIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
)

const DeleteIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3,6 5,6 21,6"/>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>
    <line x1="10" y1="11" x2="10" y2="17"/>
    <line x1="14" y1="11" x2="14" y2="17"/>
  </svg>
)

// Form Components
const AddMachineForm = ({ activeTab, onSave, onClose }) => {
  const [form] = Form.useForm()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (values) => {
    setError('')
    setSaving(true)
    
    try {
      const result = await onSave(values)
      if (result.success) {
        onClose()
    form.resetFields()
      } else {
        setError(result.error || 'Failed to add machine')
      }
    } catch (err) {
      setError('Failed to add machine')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ 
      padding: '24px', 
      maxWidth: '600px', 
      margin: '0 auto',
      background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
      border: '1px solid rgba(255, 255, 255, 0.2)'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <Avatar 
          size={64} 
          style={{ 
            backgroundColor: '#1890ff',
            fontSize: '24px',
            marginBottom: '16px',
            boxShadow: '0 4px 12px rgba(24, 144, 255, 0.3)'
          }}
        >
          <DesktopOutlined />
        </Avatar>
        <Typography.Title level={3} style={{ margin: '8px 0', color: '#2c3e50' }}>
          Add New {activeTab.toUpperCase()} Machine
        </Typography.Title>
        <Typography.Text type="secondary" style={{ color: '#5a6c7d' }}>
          Configure a new machine below
        </Typography.Text>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        size="large"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.7)',
          padding: '24px',
          borderRadius: '8px',
          backdropFilter: 'blur(10px)'
        }}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Machine Name"
              name="machine_name"
              rules={[{ required: true, message: 'Machine name is required!' }]}
            >
              <Input placeholder="Enter machine name" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Network Path"
              name="network_path"
              rules={[{ required: true, message: 'Network path is required!' }]}
            >
              <Input placeholder="Enter network path" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="IP Address"
              name="ip_address"
              rules={[
                { required: true, message: 'IP address is required!' },
                { pattern: /^\d{1,3}(\.\d{1,3}){3}$/, message: 'Invalid IP address format!' }
              ]}
            >
              <Input placeholder="e.g., 192.168.1.100" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Login Name"
              name="login_name"
            >
              <Input placeholder="Enter login name" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Password"
              name="password"
            >
              <Input.Password placeholder="Enter password" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Configured Year"
              name="configured_year"
              rules={[
                { pattern: /^\d{4}$/, message: 'Please enter a valid year!' }
              ]}
            >
              <Input placeholder="e.g., 2024" />
            </Form.Item>
          </Col>
        </Row>

        {activeTab === 'el' && (
          <Form.Item
            label="Machine Type"
            name="machine_type"
          >
            <Select placeholder="Select machine type">
              <Option value="B">Pre / Before -- (B)</Option>
              <Option value="A">Post / After -- (A)</Option>
              <Option value="T">EL after Trim / Before frame -- (T)</Option>
              <Option value="Z">Bad Image -- (Z)</Option>
            </Select>
          </Form.Item>
        )}

        <Form.Item
          label="Status"
          name="is_active"
          valuePropName="checked"
          initialValue={true}
        >
          <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
        </Form.Item>

        {error && (
          <Alert
            message="Error"
            description={error}
            type="error"
            showIcon
            style={{ marginBottom: '16px' }}
          />
        )}

        <Form.Item style={{ textAlign: 'center', marginTop: '32px', marginBottom: '0' }}>
          <Space size="middle">
            <Button 
              type="default" 
              onClick={onClose} 
              disabled={saving}
              size="large"
            >
              Cancel
            </Button>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={saving}
              size="large"
              icon={<PlusOutlined />}
            >
              {saving ? 'Adding Machine...' : 'Add Machine'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </div>
  )
}

const EditMachineForm = ({ machine, activeTab, onSave, onClose }) => {
  const [form] = Form.useForm()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (values) => {
    setError('')
    setSaving(true)
    
    try {
      const result = await onSave(machine.id, values)
    if (result.success) {
        onClose()
    } else {
        setError(result.error || 'Failed to update machine')
      }
    } catch (err) {
      setError('Failed to update machine')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ 
      padding: '24px', 
      maxWidth: '600px', 
      margin: '0 auto',
      background: 'linear-gradient(135deg, #e8f5e8 0%, #a8e6a8 100%)',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
      border: '1px solid rgba(255, 255, 255, 0.2)'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <Avatar 
          size={64} 
          style={{ 
            backgroundColor: '#52c41a',
            fontSize: '24px',
            marginBottom: '16px',
            boxShadow: '0 4px 12px rgba(82, 196, 26, 0.3)'
          }}
        >
          <EditOutlined />
        </Avatar>
        <Typography.Title level={3} style={{ margin: '8px 0', color: '#2c3e50' }}>
          Edit Machine
        </Typography.Title>
        <Typography.Text type="secondary" style={{ color: '#5a6c7d' }}>
          Update machine information below
        </Typography.Text>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          machine_name: machine?.machine_name || '',
          network_path: machine?.network_path || '',
          ip_address: machine?.ip_address || '',
          login_name: machine?.login_name || '',
          password: machine?.password || '',
          machine_type: machine?.machine_type || '',
          is_active: machine?.is_active ?? true,
          configured_year: machine?.configured_year || '',
        }}
        size="large"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.7)',
          padding: '24px',
          borderRadius: '8px',
          backdropFilter: 'blur(10px)'
        }}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Machine Name"
              name="machine_name"
              rules={[{ required: true, message: 'Machine name is required!' }]}
            >
              <Input placeholder="Enter machine name" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Network Path"
              name="network_path"
              rules={[{ required: true, message: 'Network path is required!' }]}
            >
              <Input placeholder="Enter network path" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="IP Address"
              name="ip_address"
              rules={[
                { required: true, message: 'IP address is required!' },
                { pattern: /^\d{1,3}(\.\d{1,3}){3}$/, message: 'Invalid IP address format!' }
              ]}
            >
              <Input placeholder="e.g., 192.168.1.100" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Login Name"
              name="login_name"
            >
              <Input placeholder="Enter login name" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Password"
              name="password"
            >
              <Input.Password placeholder="Enter password" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Configured Year"
              name="configured_year"
              rules={[
                { pattern: /^\d{4}$/, message: 'Please enter a valid year!' }
              ]}
            >
              <Input placeholder="e.g., 2024" />
            </Form.Item>
          </Col>
        </Row>

        {activeTab === 'el' && (
          <Form.Item
            label="Machine Type"
            name="machine_type"
          >
            <Select placeholder="Select machine type">
              <Option value="B">Pre / Before -- (B)</Option>
              <Option value="A">Post / After -- (A)</Option>
              <Option value="T">EL after Trim / Before frame -- (T)</Option>
              <Option value="Z">Bad Image -- (Z)</Option>
            </Select>
          </Form.Item>
        )}

        <Form.Item
          label="Status"
          name="is_active"
          valuePropName="checked"
        >
          <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
        </Form.Item>

        {error && (
          <Alert
            message="Error"
            description={error}
            type="error"
            showIcon
            style={{ marginBottom: '16px' }}
          />
        )}

        <Form.Item style={{ textAlign: 'center', marginTop: '32px', marginBottom: '0' }}>
          <Space size="middle">
            <Button 
              type="default" 
              onClick={onClose} 
              disabled={saving}
              size="large"
            >
              Cancel
            </Button>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={saving}
              size="large"
              icon={<EditOutlined />}
            >
              {saving ? 'Updating Machine...' : 'Update Machine'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </div>
  )
}

const MachineManagement = () => {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  
  const {
    machines, loading, error, activeTab, counts, modal, editMachine, viewMachine,
    search, statusFilter, typeFilter, currentPage, pageSize,
    
    // Actions
    setActiveTab, setSearch, setStatusFilter, setTypeFilter,
    setCurrentPage, setPageSize, clearFilters, openModal, closeModal,
    fetchMachines, fetchCounts, addMachine, updateMachine, deleteMachine,
    
    // Utilities
    getFilteredMachines, getMachineTypesForFilter, getStatusBadgeProps, initialize,
    MACHINE_TYPES, TABS
  } = useFileMachineConfigureStore()

  useEffect(() => {
    initialize()
  }, [])

  const handleAdd = () => openModal('add')
  const handleView = (machine) => openModal('view', machine)
  const handleEdit = (machine) => openModal('edit', machine)
  
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [machineToDelete, setMachineToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteMachineForm] = Form.useForm()

  const handleDelete = async (machine) => {
    console.log('Delete button clicked for machine:', machine)
    console.log('Current activeTab:', activeTab)
    
    setMachineToDelete(machine)
    setDeleteModalVisible(true)
    deleteMachineForm.resetFields()
    setDeleteError('')
  }

  const confirmDelete = async (adminPassword) => {
    if (!machineToDelete) return
    
    setDeleteError('')
    setDeleting(true)
    
    try {
      console.log('Calling deleteMachine with ID:', machineToDelete.id)
      
      // Pass admin password to the delete function
      const result = await deleteMachine(machineToDelete.id, adminPassword)
      console.log('Delete result:', result)
      
      if (result.success) {
        Modal.success({
          title: 'Machine Deleted',
          content: `Machine "${machineToDelete.machine_name}" has been successfully deleted.`,
        })
        // Close modal and reset state
        deleteMachineForm.resetFields()
        setDeleteModalVisible(false)
        setMachineToDelete(null)
        setDeleteError('')
      } else {
        console.error('Delete failed:', result.error)
        // Set error on admin password field
        if (result.error && (result.error.includes("Authentication failed") || result.error.includes("Invalid admin password") || result.error.includes("admin credentials"))) {
          deleteMachineForm.setFields([
            {
              name: 'adminPassword',
              errors: ['Incorrect admin password. Please verify and try again.'],
            },
          ]);
        }
        setDeleteError(result.error || 'Failed to delete machine. Please check your admin password.')
      }
    } catch (error) {
      console.error('Delete exception:', error)
      // Set error on admin password field
      if (error.message && (error.message.includes("Authentication failed") || error.message.includes("Invalid admin password") || error.message.includes("admin credentials"))) {
        deleteMachineForm.setFields([
          {
            name: 'adminPassword',
            errors: ['Incorrect admin password. Please verify and try again.'],
          },
        ]);
      }
      setDeleteError(error.message || 'An unexpected error occurred. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  const handleAddSave = async (formData) => {
    return await addMachine(formData)
  }

  const handleEditSave = async (id, formData) => {
    return await updateMachine(id, formData)
  }

  const filteredMachines = getFilteredMachines()
  const machineTypesForFilter = getMachineTypesForFilter()

  const renderMachinesTable = () => {
  const columns = [
    {
        title: 'S.No',
        dataIndex: 'id',
        key: 'serial_number',
        width: 80,
        fixed: 'left',
        render: (text, record, index) => {
          // Calculate proper serial number based on current page and index
          // This ensures sequential numbering even after deletions
          return (currentPage - 1) * pageSize + index + 1;
        }
      },
      {
        title: 'Machine Name',
        dataIndex: 'machine_name',
        key: 'machine_name',
        width: 200,
        render: (text, record) => (
        <Space>
            <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>
          <DesktopOutlined />
            </Avatar>
            <span style={{ fontWeight: 500 }}>{text}</span>
        </Space>
        )
      },
      {
        title: 'IP Address',
        dataIndex: 'ip_address',
        key: 'ip_address',
        width: 150
      },
      ...(activeTab === 'el' ? [{
        title: 'Machine Type',
        dataIndex: 'machine_type',
        key: 'machine_type',
        width: 120,
        render: (type) => type ? <Tag color="blue">{type}</Tag> : '-'
      }] : []),
      {
        title: 'Configured Year',
        dataIndex: 'configured_year',
        key: 'configured_year',
        width: 130
    },
    {
      title: 'Status',
        dataIndex: 'is_active',
        key: 'is_active',
        width: 100,
        render: (isActive) => {
          const { color, text } = getStatusBadgeProps(isActive)
          return <Tag color={color}>{text}</Tag>
        }
    },
    {
      title: 'Actions',
      key: 'actions',
        width: 150,
        fixed: 'right',
      render: (_, record) => (
          <Space size="small">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
              style={{ color: '#1890ff' }}
              title="View Details"
            />
          <Button
              type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
              style={{ color: '#1890ff' }}
              title="Edit Machine"
            />
            <Button
              type="text"
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record)}
              style={{ color: '#1890ff' }}
              title="Delete Machine"
            />
        </Space>
        )
      }
  ]

  return (
      <div style={{ 
        backgroundColor: '#f0f0f0', 
        padding: '20px', 
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
        border: '1px solid #e0e0e0'
      }}>
        <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <Input
            placeholder="Search machines..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 300 }}
            allowClear
          />
          
          <Space>
            <Select
              placeholder="Filter by status"
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 150 }}
            >
              <Option value="all">All Status</Option>
              <Option value="active">Active</Option>
              <Option value="inactive">Inactive</Option>
            </Select>
            
            {activeTab === 'el' && machineTypesForFilter.length > 0 && (
              <Select
                placeholder="Filter by type"
                value={typeFilter}
                onChange={setTypeFilter}
                style={{ width: 150 }}
              >
                <Option value="all">All Types</Option>
                {machineTypesForFilter.map(type => (
                  <Option key={type} value={type}>{type}</Option>
                ))}
              </Select>
            )}
            
            <Button onClick={clearFilters}>Clear Filters</Button>
            
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAdd}
            >
              Add Machine
            </Button>
        </Space>
      </div>

        <div style={{ 
          backgroundColor: '#f5f5f5', 
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          overflow: 'hidden'
        }}>
          <Table
            className="machine-table"
            columns={columns}
            dataSource={filteredMachines}
            rowKey="id"
            loading={loading}
            scroll={{ x: 800, y: 400 }}
            pagination={{
              current: currentPage,
              pageSize: pageSize,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} machines`,
              onChange: (page, size) => {
                setCurrentPage(page);
                if (size !== pageSize) {
                  setPageSize(size);
                }
              },
              onShowSizeChange: (current, size) => {
                setPageSize(size);
                setCurrentPage(1); // Reset to first page when page size changes
              },
            }}
            style={{ 
              backgroundColor: 'transparent'
            }}
          />
        </div>
      </div>
    )
  }

  const tabItems = [
    {
      key: 'el',
      label: 'EL Machines',
      children: renderMachinesTable()
    },
    {
      key: 'rfid', 
      label: 'RFID Machines',
      children: renderMachinesTable()
    },
    {
      key: 'ivc',
      label: 'IVC Machines', 
      children: renderMachinesTable()
    }
  ]

  return (
    <div style={{ padding: '24px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
      <style>
        {`
          .machine-table .ant-table-tbody > tr > td {
            background-color: #f8f9fa !important;
          }
          .machine-table .ant-table-tbody > tr:nth-child(even) > td {
            background-color: #f0f0f0 !important;
          }
          .machine-table .ant-table-tbody > tr:hover > td {
            background-color: #e9ecef !important;
          }
          .machine-table .ant-table-thead > tr > th {
            background-color: #e9ecef !important;
            border-bottom: 2px solid #dee2e6 !important;
          }
          .machine-table .ant-table {
            background-color: transparent !important;
          }
          .machine-table .ant-table-container {
            background-color: transparent !important;
          }
          
          /* KPI Card Hover Effects */
          .kpi-card {
            position: relative;
            overflow: hidden;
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

        {/* KPI Cards */}
        <Row gutter={[24, 24]} style={{ marginBottom: '32px' }}>
          <Col xs={24} sm={12} md={8}>
            <Card 
              className="kpi-card"
              style={{ 
                background: '#D9E6E8',
                border: 'none',
                borderRadius: '12px',
                boxShadow: '0 4px 15px 0 rgba(217, 230, 232, 0.3)',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                cursor: 'pointer',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              <Statistic
                title={<span style={{ color: '#232E3C', fontWeight: '600', fontSize: '14px' }}>EL MACHINES</span>}
                value={counts.el}
                prefix={<DesktopOutlined style={{ color: '#232E3C' }} />}
                valueStyle={{ color: '#232E3C', fontWeight: 'bold', fontSize: '32px' }}
                suffix={
                  <div style={{ fontSize: '12px', color: '#374659', marginTop: '4px' }}>
                    {/* Active systems */}
                  </div>
                }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Card 
              className="kpi-card"
              style={{ 
                background: '#D9E6E8',
                border: 'none',
                borderRadius: '12px',
                boxShadow: '0 4px 15px 0 rgba(217, 230, 232, 0.3)',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                cursor: 'pointer',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              <Statistic
                title={<span style={{ color: '#232E3C', fontWeight: '600', fontSize: '14px' }}>RFID MACHINES</span>}
                value={counts.rfid}
                prefix={<FileTextOutlined style={{ color: '#232E3C' }} />}
                valueStyle={{ color: '#232E3C', fontWeight: 'bold', fontSize: '32px' }}
                suffix={
                  <div style={{ fontSize: '12px', color: '#374659', marginTop: '4px' }}>
                    {/* PDF Systems */}
                  </div>
                }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Card 
              className="kpi-card"
              style={{ 
                background: '#D9E6E8',
                border: 'none',
                borderRadius: '12px',
                boxShadow: '0 4px 15px 0 rgba(217, 230, 232, 0.3)',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                cursor: 'pointer',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              <Statistic
                title={<span style={{ color: '#000000', fontWeight: '600', fontSize: '14px' }}>IVC MACHINES</span>}
                value={counts.ivc}
                prefix={<FileOutlined style={{ color: '#000000' }} />}
                valueStyle={{ color: '#000000', fontWeight: 'bold', fontSize: '32px' }}
                suffix={
                  <div style={{ fontSize: '12px', color: '#000000', marginTop: '4px' }}>
                    {/* File Systems */}
                  </div>
                }
              />
            </Card>
          </Col>
        </Row>

        {/* Main Content */}
        <Card style={{ borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={tabItems}
            size="large"
            style={{ minHeight: '500px' }}
        />
      </Card>

        {/* Drawers */}
        <Drawer
          title={null}
          placement="right"
          open={modal.open}
          onClose={closeModal}
          width={700}
          destroyOnClose
          maskStyle={{
            backgroundColor: 'rgba(0, 0, 0, 0.3)'
          }}
          bodyStyle={{
            padding: 0
          }}
        >
          {modal.type === 'view' && viewMachine && (
            <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto' }}>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <Avatar 
                  size={80} 
                  style={{ 
                    backgroundColor: '#1890ff',
                    fontSize: '32px',
                    marginBottom: '16px'
                  }}
                >
                  <DesktopOutlined />
                </Avatar>
                <Typography.Title level={3} style={{ margin: '8px 0' }}>
                  {viewMachine.machine_name}
                </Typography.Title>
                <Tag color={viewMachine.is_active ? 'green' : 'red'} style={{ fontSize: '14px', padding: '4px 12px' }}>
                  {viewMachine.is_active ? 'Active' : 'Inactive'}
                </Tag>
              </div>
              
              <Descriptions 
                title="Machine Information" 
                bordered 
                column={1}
                size="middle"
                labelStyle={{ fontWeight: '600', backgroundColor: '#fafafa' }}
                contentStyle={{ backgroundColor: '#ffffff' }}
              >
                <Descriptions.Item label="Machine Name">
                  {viewMachine.machine_name}
                </Descriptions.Item>
                <Descriptions.Item label="Network Path">
                  {viewMachine.network_path || <span style={{ color: '#999' }}>Not provided</span>}
                </Descriptions.Item>
                <Descriptions.Item label="IP Address">
                  {viewMachine.ip_address}
                </Descriptions.Item>
                <Descriptions.Item label="Login Name">
                  {viewMachine.login_name || <span style={{ color: '#999' }}>Not provided</span>}
                </Descriptions.Item>
                {activeTab === 'el' && (
                  <Descriptions.Item label="Machine Type">
                    <Tag color="blue">
                      {viewMachine.machine_type || 'Not specified'}
                    </Tag>
                  </Descriptions.Item>
                )}
                <Descriptions.Item label="Configured Year">
                  {viewMachine.configured_year || <span style={{ color: '#999' }}>Not specified</span>}
                </Descriptions.Item>
                <Descriptions.Item label="Status">
                  <Tag color={viewMachine.is_active ? 'green' : 'red'}>
                    {viewMachine.is_active ? 'Active' : 'Inactive'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Last Copied">
                  {viewMachine.last_copied_on ? new Date(viewMachine.last_copied_on).toLocaleString() : 
                   <span style={{ color: '#999' }}>Never</span>}
                </Descriptions.Item>
              </Descriptions>
              
              <Divider />
              
              <div style={{ textAlign: 'center', marginTop: '24px' }}>
                <Space size="middle">
                  <Button 
                    type="default" 
                    icon={<EditOutlined />}
                    onClick={() => handleEdit(viewMachine)}
                    size="large"
                  >
                    Edit Machine
                  </Button>
                </Space>
              </div>
            </div>
          )}

          {modal.type === 'add' && (
            <AddMachineForm 
              activeTab={activeTab}
              onSave={handleAddSave} 
              onClose={closeModal} 
            />
          )}

          {modal.type === 'edit' && editMachine && (
            <EditMachineForm 
              machine={editMachine}
              activeTab={activeTab}
              onSave={handleEditSave} 
              onClose={closeModal} 
            />
          )}
        </Drawer>

        {/* Delete Confirmation Modal */}
        <Modal
          title="Delete Machine - Security Confirmation Required"
          open={deleteModalVisible}
          onCancel={() => {
            deleteMachineForm.resetFields()
            setDeleteModalVisible(false)
            setMachineToDelete(null)
            setDeleteError('')
          }}
          footer={null}
          width={600}
          closable={!deleting}
          maskClosable={!deleting}
        >
          {machineToDelete && (
            <div>
              <Alert
                message="Security Confirmation Required"
                description="As a security measure, please confirm your admin password to authorize this deletion."
                type="warning"
                showIcon
                style={{ marginBottom: '20px' }}
              />
              
              <p><strong>Are you sure you want to delete this machine?</strong></p>
              <div style={{ 
                backgroundColor: '#f5f5f5', 
                padding: '12px', 
                borderRadius: '6px',
                marginTop: '12px',
                marginBottom: '20px'
              }}>
                <strong>Machine Name:</strong> {machineToDelete.machine_name}<br/>
                <strong>IP Address:</strong> {machineToDelete.ip_address}<br/>
                <strong>Type:</strong> {activeTab.toUpperCase()}
              </div>

              <Form
                layout="vertical"
                form={deleteMachineForm}
                onFinish={async (values) => {
                  await confirmDelete(values.adminPassword)
                }}
              >
                <Form.Item
                  label="Your Admin Password (Confirmation)"
                  name="adminPassword"
                  rules={[
                    { required: true, message: "Please input admin password!" },
                  ]}
                  help="Enter your current admin password to confirm this deletion"
                >
                  <Input.Password
                    placeholder="Enter your admin password"
                    size="large"
                    disabled={deleting}
                    onChange={() => {
                      // Clear error when user starts typing
                      deleteMachineForm.setFields([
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
                    style={{ marginTop: '12px', marginBottom: '16px' }}
                  />
                )}
                
                <p style={{ color: '#ff4d4f', marginTop: '16px', marginBottom: '20px' }}>
                  ⚠️ <strong>Warning:</strong> This action cannot be undone. The machine configuration will be permanently removed.
                </p>

                <Form.Item style={{ marginBottom: 0 }}>
                  <Space>
                    <Button 
                      type="primary" 
                      danger 
                      htmlType="submit"
                      loading={deleting}
                      disabled={deleting}
                    >
                      {deleting ? 'Deleting...' : 'Yes, Delete'}
                    </Button>
                    <Button 
                      onClick={() => {
                        deleteMachineForm.resetFields()
                        setDeleteModalVisible(false)
                        setMachineToDelete(null)
                        setDeleteError('')
                      }}
                      disabled={deleting}
                    >
                      Cancel
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </div>
          )}
      </Modal>
      </div>
    </div>
  )
}

export default MachineManagement