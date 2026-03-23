import React, { useState } from 'react'
import { Card, Form, Input, Button, Upload, Select, Typography, message, Space, Divider } from 'antd'
import { UploadOutlined, SettingOutlined, SaveOutlined } from '@ant-design/icons'

const { Title, Text } = Typography
const { TextArea } = Input
const { Option } = Select

const FileMachineConfigure = () => {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  const onFinish = async (values) => {
    setLoading(true)
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      message.success('Machine configuration saved successfully!')
      console.log('Configuration values:', values)
    } catch (error) {
      message.error('Failed to save configuration')
    } finally {
      setLoading(false)
    }
  }

  const uploadProps = {
    name: 'file',
    action: '/api/upload',
    headers: {
      authorization: 'authorization-text',
    },
    onChange(info) {
      if (info.file.status === 'done') {
        message.success(`${info.file.name} file uploaded successfully`)
      } else if (info.file.status === 'error') {
        message.error(`${info.file.name} file upload failed.`)
      }
    },
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <Title level={2} className="mb-2">
          <SettingOutlined className="mr-2" />
          File Machine Configuration
        </Title>
        <Text type="secondary">
          Configure machine settings and upload configuration files
        </Text>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{
            machineType: 'production',
            status: 'active'
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <Form.Item
                name="machineId"
                label="Machine ID"
                rules={[{ required: true, message: 'Please input machine ID!' }]}
              >
                <Input placeholder="e.g., M001" />
              </Form.Item>

              <Form.Item
                name="machineName"
                label="Machine Name"
                rules={[{ required: true, message: 'Please input machine name!' }]}
              >
                <Input placeholder="Enter machine name" />
              </Form.Item>

              <Form.Item
                name="machineType"
                label="Machine Type"
                rules={[{ required: true, message: 'Please select machine type!' }]}
              >
                <Select>
                  <Option value="production">Production</Option>
                  <Option value="testing">Testing</Option>
                  <Option value="quality">Quality Control</Option>
                  <Option value="packaging">Packaging</Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="location"
                label="Location"
                rules={[{ required: true, message: 'Please input location!' }]}
              >
                <Input placeholder="Enter machine location" />
              </Form.Item>
            </div>

            <div>
              <Form.Item
                name="configFile"
                label="Configuration File"
              >
                <Upload {...uploadProps}>
                  <Button icon={<UploadOutlined />}>Upload Config File</Button>
                </Upload>
              </Form.Item>

              <Form.Item
                name="firmwareFile"
                label="Firmware File"
              >
                <Upload {...uploadProps}>
                  <Button icon={<UploadOutlined />}>Upload Firmware</Button>
                </Upload>
              </Form.Item>

              <Form.Item
                name="status"
                label="Initial Status"
              >
                <Select>
                  <Option value="active">Active</Option>
                  <Option value="inactive">Inactive</Option>
                  <Option value="maintenance">Maintenance</Option>
                </Select>
              </Form.Item>
            </div>
          </div>

          <Divider />

          <Form.Item
            name="description"
            label="Description"
          >
            <TextArea rows={4} placeholder="Enter machine description and configuration notes" />
          </Form.Item>

          <Form.Item
            name="configParameters"
            label="Configuration Parameters (JSON)"
          >
            <TextArea 
              rows={6} 
              placeholder='{"parameter1": "value1", "parameter2": "value2"}'
              className="font-mono"
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />}>
                Save Configuration
              </Button>
              <Button onClick={() => form.resetFields()}>
                Reset Form
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}

export default FileMachineConfigure
