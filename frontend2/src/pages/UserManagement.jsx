import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Input,
  Button,
  Modal,
  Form,
  Select,
  Tag,
  Space,
  Tabs,
  Descriptions,
  Avatar,
  Divider,
  Typography,
  Alert,
  message,
  notification,
  Popconfirm,
  Switch,
  DatePicker,
} from "antd";
import {
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined,
  UserOutlined,
  TeamOutlined,
  SafetyOutlined,
  LockOutlined,
  ExclamationCircleOutlined,
  CrownOutlined,
  SettingOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import useUserManagementStore from "../stores/usermanagementstore";
import useAuthStore from "../stores/authStore";
import axios from "axios";
import dayjs from "dayjs";

const { Title, Paragraph } = Typography;
const { RangePicker } = DatePicker;

// API Configuration
const API_BASE_URL =
  import.meta.env.VITE_BACKEND_URL || "http://172.18.7.24:8989";

// Password validation function
const validatePassword = (_, value) => {
  if (!value) {
    return Promise.reject(new Error("Please input password!"));
  }

  // At least 8 characters long
  if (value.length < 8) {
    return Promise.reject(new Error("Password must be at least 8 characters long"));
  }

  // At least 1 digit
  if (!/\d/.test(value)) {
    return Promise.reject(new Error("Password must contain at least 1 digit (0-9)"));
  }

  // At least 1 alphabet (letter)
  if (!/[a-zA-Z]/.test(value)) {
    return Promise.reject(new Error("Password must contain at least 1 letter"));
  }

  // At least 1 special character
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value)) {
    return Promise.reject(new Error("Password must contain at least 1 special character (!@#$%^&*()_+-=[]{}|;:'\",.<>?)"));
  }

  // At least 1 lowercase letter
  if (!/[a-z]/.test(value)) {
    return Promise.reject(new Error("Password must contain at least 1 lowercase letter"));
  }

  // At least 1 uppercase letter
  if (!/[A-Z]/.test(value)) {
    return Promise.reject(new Error("Password must contain at least 1 uppercase letter"));
  }

  return Promise.resolve();
};

// Password requirements checker component
const PasswordRequirements = ({ password = "" }) => {
  const checks = [
    {
      label: "At least 8 characters",
      met: password.length >= 8,
    },
    {
      label: "At least 1 digit (0-9)",
      met: /\d/.test(password),
    },
    {
      label: "At least 1 lowercase letter",
      met: /[a-z]/.test(password),
    },
    {
      label: "At least 1 uppercase letter",
      met: /[A-Z]/.test(password),
    },
    {
      label: "At least 1 special character",
      met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    },
  ];

  if (!password) {
    return (
      <div style={{ fontSize: "12px", color: "#666", marginTop: "4px" }}>
        <div style={{ fontWeight: "600", marginBottom: "8px", color: "#333" }}>
          Password Requirements:
        </div>
        <ul style={{ margin: "0", paddingLeft: "20px", listStyle: "none" }}>
          {checks.map((check, index) => (
            <li key={index} style={{ marginBottom: "4px", color: "#999" }}>
              {check.label}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div style={{ fontSize: "12px", marginTop: "8px" }}>
      <div style={{ fontWeight: "600", marginBottom: "8px", color: "#333" }}>
        Password Requirements:
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {checks.map((check, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              transition: "all 0.2s ease",
            }}
          >
            {check.met ? (
              <CheckCircleOutlined
                style={{
                  color: "#52c41a",
                  fontSize: "16px",
                  fontWeight: "bold",
                }}
              />
            ) : (
              <CloseCircleOutlined
                style={{
                  color: "#ff4d4f",
                  fontSize: "16px",
                  fontWeight: "bold",
                }}
              />
            )}
            <span
              style={{
                color: check.met ? "#52c41a" : "#ff4d4f",
                textDecoration: check.met ? "none" : "none",
                fontWeight: check.met ? "500" : "400",
              }}
            >
              {check.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Inline styles object
const styles = {
  container: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100vh",
    backgroundColor: "#f9fafb",
    width: "100%",
    overflow: "hidden",
  },

  content: {
    width: "100%",
    maxWidth: "calc(100vw - 280px)",
    marginLeft: "0",
    marginTop: "100px",
    transition: "margin-left 0.2s cubic-bezier(0.4,0,0.2,1)",
    boxSizing: "border-box",
    padding: "0 1rem",
    overflow: "hidden",
  },

  contentExpanded: {
    marginLeft: "240px",
    maxWidth: "calc(100vw - 240px)",
  },

  contentCollapsed: {
    marginLeft: "60px",
    maxWidth: "calc(100vw - 60px)",
  },
};

// Role Card Component
const RoleCard = ({ role, onClick, isClickable = false }) => {
  const { Title, Paragraph } = Typography;
  const [capabilitiesModalVisible, setCapabilitiesModalVisible] = useState(false);

  const getIconByType = (iconType) => {
    const primaryColor = "#D9E6E8";
    const secondaryColor = "#3f698e";
    
    switch (iconType) {
      case "crown":
        return (
          <img 
            src="/images/admin.png" 
            alt="Admin" 
            style={{ 
              width: "64px", 
              height: "64px", 
              objectFit: "contain",
              filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.15))"
            }} 
          />
        );
      case "user":
      default:
        return (
          <img 
            src="/images/user.png" 
            alt="User" 
            style={{ 
              width: "64px", 
              height: "64px", 
              objectFit: "contain",
              filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.15))"
            }} 
          />
        );
    }
  };

  const primaryColor = "#D9E6E8";
  const secondaryColor = "#3f698e";
  
  return (
    <Card
      hoverable={isClickable}
      style={{
        height: "320px",
        borderRadius: "16px",
        border: `2px solid ${primaryColor}40`,
        cursor: "default",
        transition: "all 0.3s ease",
        background: `linear-gradient(135deg, ${primaryColor}15 0%, ${secondaryColor}08 100%)`,
        boxShadow: "0 6px 20px rgba(0,0,0,0.12)",
      }}
      bodyStyle={{ 
        padding: "32px",
        height: "100%",
        display: "flex",
        flexDirection: "column"
      }}
    >
      <div style={{ 
        display: "flex", 
        alignItems: "flex-start", 
        gap: "32px",
        flex: 1
      }}>
        {/* Icon and Title Section */}
        <div style={{ 
          display: "flex", 
          flexDirection: "column", 
          alignItems: "center", 
          minWidth: "140px",
          flexShrink: 0
        }}>
          {getIconByType(role.icon)}
          <Title level={3} style={{ 
            margin: "16px 0 12px 0", 
            color: "#000000",
            textAlign: "center",
            fontSize: "24px",
            fontWeight: "700"
          }}>
            {role.name}
          </Title>
        </div>

        {/* Divider */}
        <div style={{
          width: "1px",
          height: "120px",
          backgroundColor: `${primaryColor}40`,
          flexShrink: 0
        }} />

        {/* Description and Capabilities Section */}
        <div style={{ 
          flex: 1, 
          display: "flex", 
          flexDirection: "column",
          justifyContent: "flex-start",
          alignItems: "flex-start",
          height: "100%"
        }}>
          {/* Description at top */}
          <Paragraph style={{ 
            color: "#666", 
            fontSize: "14px", 
            margin: "0 0 20px 0",
            lineHeight: "1.4",
            maxWidth: "300px"
          }}>
            {role.description}
          </Paragraph>

          {/* View Capabilities section */}
          <div style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: "12px",
            marginBottom: "16px"
          }}>
            <Title level={4} style={{ 
              margin: 0,
              color: "#333",
              fontSize: "18px",
              fontWeight: "600"
            }}>
              View Capabilities
            </Title>
            <InfoCircleOutlined 
              style={{ 
                color: "#1890ff", 
                cursor: "pointer",
                fontSize: "24px",
                padding: "8px",
                borderRadius: "50%",
                backgroundColor: "rgba(24, 144, 255, 0.1)",
                transition: "all 0.2s ease",
                border: "2px solid rgba(24, 144, 255, 0.2)"
              }}
              onClick={(e) => {
                e.stopPropagation();
                setCapabilitiesModalVisible(true);
              }}
            />
          </div>
          <Paragraph style={{
            color: "#666",
            fontSize: "14px",
            margin: 0,
            lineHeight: "1.5",
            maxWidth: "300px"
          }}>
            Click the info icon to view detailed capabilities and permissions for this role.
          </Paragraph>

        </div>
      </div>

      {/* Manage Users Button - Only for clickable roles */}
      {isClickable && (
        <div style={{
          width: "100%",
          paddingTop: "20px",
          display: "flex",
          justifyContent: "center",
          marginTop: "auto"
        }}>
          <div
            onClick={onClick}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              maxWidth: "200px",
              padding: "16px 20px",
              backgroundColor: `${primaryColor}20`,
              borderRadius: "12px",
              border: `2px solid ${primaryColor}50`,
              cursor: "pointer",
              transition: "all 0.3s ease",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = `${primaryColor}30`;
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = `${primaryColor}20`;
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
            }}
          >
            <div style={{ textAlign: "center" }}>
              <Paragraph
                style={{
                  margin: 0,
                  fontSize: "16px",
                  color: "#000000",
                  fontWeight: "700",
                  marginBottom: "4px"
                }}
              >
                Manage Users
              </Paragraph>
              <Paragraph
                style={{
                  margin: 0,
                  fontSize: "12px",
                  color: "#000000",
                  fontWeight: "500",
                  opacity: 0.8
                }}
              >
                Click to access →
              </Paragraph>
            </div>
          </div>
        </div>
      )}

      {/* Capabilities Info Modal */}
      <Modal
        title={`${role.name} - Capabilities`}
        open={capabilitiesModalVisible}
        onCancel={() => setCapabilitiesModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setCapabilitiesModalVisible(false)}>
            Close
          </Button>
        ]}
        width={500}
        centered
      >
        <div style={{ marginTop: "16px" }}>
          <Paragraph style={{ marginBottom: "16px", color: "#666" }}>
            {role.description}
          </Paragraph>
          <div style={{ 
            display: "flex", 
            flexDirection: "column", 
            gap: "8px" 
          }}>
            {role.capabilities.map((capability, index) => (
              <div
                key={index}
                style={{
                  padding: "12px 16px",
                  backgroundColor: "#f8f9fa",
                  borderRadius: "6px",
                  border: "1px solid #e9ecef",
                  fontSize: "14px",
                  color: "#495057"
                }}
              >
                • {capability}
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </Card>
  );
};

// User Management Table Component for Roles Tab
const UserManagementTable = ({
  users,
  onToggleStatus,
  onViewUser,
  loading,
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const getAvatarColor = (username) => {
    if (!username) return "#E5E7EB";
    const hash = username.split("").reduce((acc, char) => {
      return char.charCodeAt(0) + ((acc << 5) - acc);
    }, 0);
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 70%, 75%)`;
  };

  const columns = [
    {
      title: "User",
      dataIndex: "username",
      key: "username",
      render: (text, record) => (
        <Space>
          <Avatar
            style={{
              backgroundColor: getAvatarColor(record.username),
              color: "white",
            }}
            size="small"
          >
            {record.username.charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <div style={{ fontWeight: "500" }}>{record.username}</div>
            <div style={{ fontSize: "12px", color: "#666" }}>
              {record.email}
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: "Role",
      dataIndex: "role_id",
      key: "role_id",
      render: (roleId) => (
        <Tag color={roleId === 1 ? "blue" : "default"}>
          {roleId === 1 ? "SuperAdmin" : "User"}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive, record) => (
        <Switch
          checked={isActive}
          onChange={() => onToggleStatus(record)}
          size="small"
          checkedChildren="Active"
          unCheckedChildren="Inactive"
        />
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => onViewUser(record)}
            size="small"
            title="View Details"
          />
        </Space>
      ),
    },
  ];

  return (
    <Table
      className="user-management-table"
      columns={columns}
      dataSource={users}
      rowKey="id"
      pagination={{
        current: page,
        pageSize: pageSize,
        total: users?.length || 0,
        showSizeChanger: true,
        showQuickJumper: true,
        showTotal: (total, range) =>
          `${range[0]}-${range[1]} of ${total} users`,
        pageSizeOptions: ['5', '10', '20', '50'],
        defaultPageSize: 10,
        onChange: (page, pageSize) => {
          setPage(page);
        },
        onShowSizeChange: (current, size) => {
          setPageSize(size);
        },
      }}
      loading={loading}
      size="middle"
      style={{ 
        backgroundColor: 'transparent'
      }}
    />
  );
};

// Main UserManagement Component
const UserManagement = () => {
  const navigate = useNavigate();
  const { isSuperAdmin, getUserRole } = useAuthStore();

  const {
    // State
    users,
    roles,
    auditLogs,
    loginAttempts,
    stats,
    loading,
    modal,
    viewUser,
    editUser,
    addUserModal,
    activeTab,
    usersSearchQuery,
    searchQuery,
    loginAttemptsSearchQuery,
    userPage,
    auditLogPage,
    loginAttemptsPage,
    userPageSize,
    auditLogPageSize,
    loginAttemptsPageSize,
    isMobileTabs,

    // Actions
    setActiveTab,
    setUsersSearchQuery,
    setSearchQuery,
    setLoginAttemptsSearchQuery,
    setUserPage,
    setUserPageSize,
    setAuditLogPage,
    setAuditLogPageSize,
    setLoginAttemptsPage,
    setLoginAttemptsPageSize,
    fetchLoginAttempts,
    deleteLoginAttemptsByDateRange,
    getFilteredLoginAttempts,
    getPaginatedLoginAttempts,
    openModal,
    closeModal,
    setViewUser,
    setEditUser,
    setAddUserModal,
    setIsMobileTabs,

    // API calls
    initialize,
    fetchUserById,
    addUser,
    updateUser,
    deleteUser,
    changePassword,
    deleteAuditLogsByDateRange,

    // Utility functions
    getFilteredUsers,
    getPaginatedUsers,
    getPaginatedAuditLogs,
    getAvatarColor,
    getActionBadgeClass,
    TABS,
  } = useUserManagementStore();

  // Additional state for roles tab
  const [roleCapabilities, setRoleCapabilities] = useState({});
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [rolesTabUsers, setRolesTabUsers] = useState([]);
  const [rolesTabLoading, setRolesTabLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [addUserError, setAddUserError] = useState("");
  
  // Date filter state for audit logs
  const [auditLogDateRange, setAuditLogDateRange] = useState(null);
  
  // Delete audit logs modal state
  const [deleteLogsModalVisible, setDeleteLogsModalVisible] = useState(false);
  const [deleteLogsPassword, setDeleteLogsPassword] = useState('');
  const [deleteLogsError, setDeleteLogsError] = useState('');
  const [deletingLogs, setDeletingLogs] = useState(false);

  // Login attempts state
  const [showLoginAttempts, setShowLoginAttempts] = useState(false);
  const [loginAttemptsDateRange, setLoginAttemptsDateRange] = useState(null);
  const [deleteLoginAttemptsModalVisible, setDeleteLoginAttemptsModalVisible] = useState(false);
  const [deleteLoginAttemptsPassword, setDeleteLoginAttemptsPassword] = useState('');
  const [deleteLoginAttemptsError, setDeleteLoginAttemptsError] = useState('');
  const [deletingLoginAttempts, setDeletingLoginAttempts] = useState(false);

  // Form instance for change password modal
  const [changePasswordForm] = Form.useForm();
  // Form instance for edit user modal
  const [editUserForm] = Form.useForm();
  // Form instance for delete user modal
  const [deleteUserForm] = Form.useForm();

  useEffect(() => {
    initialize();
    fetchRoleCapabilities();
  }, [initialize]);

  useEffect(() => {
    const handleResize = () => setIsMobileTabs(window.innerWidth < 700);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [setIsMobileTabs]);

  const fetchRoleCapabilities = async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/usermanagement/role-capabilities/`
      );
      setRoleCapabilities(response.data);
    } catch (error) {
      console.error("Error fetching role capabilities:", error);
      message.error("Failed to load role information");
    }
  };

  const fetchUsersForRolesTab = async () => {
    if (!isSuperAdmin()) {
      message.warning("Only SuperAdmins can view user list");
      return;
    }

    setRolesTabLoading(true);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/usermanagement/users/status-management/`
      );
      setRolesTabUsers(response.data);
    } catch (error) {
      console.error("Error fetching users:", error);
      message.error("Failed to load users");
    } finally {
      setRolesTabLoading(false);
    }
  };

  const handleUserCardClick = () => {
    if (isSuperAdmin()) {
      setShowUserManagement(true);
      fetchUsersForRolesTab();
    } else {
      message.info("Only SuperAdmins can manage users");
    }
  };

  const handleToggleUserStatus = async (user) => {
    try {
      await axios.patch(
        `${API_BASE_URL}/api/usermanagement/users/${user.id}/status`
      );
      message.success(
        `✅ User ${user.is_active ? "deactivated" : "activated"} successfully`
      );
      fetchUsersForRolesTab(); // Refresh the list
    } catch (error) {
      console.error("Error toggling user status:", error);
      
      // Handle specific error cases with user-friendly messages
      if (error.message.includes("User not found")) {
        message.error("❌ User not found. The user may have been deleted by another admin.");
      } else if (error.message.includes("Cannot deactivate yourself") || error.message.includes("self-deactivate")) {
        message.error("❌ Cannot deactivate your own account. Please ask another admin to manage your account.");
      } else if (error.message.includes("Cannot deactivate last admin") || error.message.includes("last admin")) {
        message.error("❌ Cannot deactivate the last admin account. At least one admin must remain active.");
      } else if (error.message.includes("Permission denied") || error.message.includes("403")) {
        message.error("❌ Permission denied. You don't have sufficient privileges to change user status.");
      } else if (error.message.includes("Network") || error.message.includes("timeout")) {
        message.error("❌ Network error. Please check your connection and try again.");
      } else if (error.message.includes("Server error") || error.message.includes("500")) {
        message.error("❌ Server error occurred. Please try again later or contact support.");
      } else {
        message.error(`❌ Failed to update user status: ${error.message || "Unknown error occurred"}`);
      }
    }
  };

  const handleViewUserInRoles = (user) => {
    setSelectedUser(user);
    setModalVisible(true);
  };

  // Event handlers for original tabs
  const handleView = async (user) => {
    const data = await fetchUserById(user.id);
    if (data) {
      setViewUser(data);
      openModal("view", data);
    }
  };

  const handleEdit = (user) => {
    setEditUser(user);
    openModal("edit", user);
  };

  const handleDelete = (user) => {
    openModal("delete", user);
  };

  const handleDeleteConfirm = async (user, adminPassword) => {
    try {
      await deleteUser(user.id, adminPassword);
      message.success(`✅ User "${user.username}" deleted successfully`);
      deleteUserForm.resetFields();
      closeModal();
      // Refresh the users list
      initialize();
    } catch (error) {
      console.error("Error deleting user:", error);
      
      // Handle specific error cases with user-friendly messages
      if (error.message.includes("Authentication failed") || error.message.includes("Invalid admin password") || error.message.includes("admin credentials")) {
        // Set error on admin password field
        deleteUserForm.setFields([
          {
            name: 'adminPassword',
            errors: ['Incorrect admin password. Please verify and try again.'],
          },
        ]);
        message.error("❌ Incorrect admin password. Please verify and try again.");
      } else if (error.message.includes("User not found")) {
        message.error("❌ User not found. The user may have already been deleted by another admin.");
      } else if (error.message.includes("Cannot delete yourself") || error.message.includes("self-delete")) {
        message.error("❌ Cannot delete your own account. Please ask another admin to delete your account.");
      } else if (error.message.includes("Cannot delete last admin") || error.message.includes("last admin")) {
        message.error("❌ Cannot delete the last admin account. At least one admin must remain in the system.");
      } else if (error.message.includes("User has active sessions") || error.message.includes("active sessions")) {
        message.error("❌ Cannot delete user with active sessions. Please ask the user to log out first.");
      } else if (error.message.includes("Permission denied") || error.message.includes("403")) {
        message.error("❌ Permission denied. You don't have sufficient privileges to delete users.");
      } else if (error.message.includes("Network") || error.message.includes("timeout")) {
        message.error("❌ Network error. Please check your connection and try again.");
      } else if (error.message.includes("Server error") || error.message.includes("500")) {
        message.error("❌ Server error occurred. Please try again later or contact support.");
      } else {
        message.error(`❌ Failed to delete user: ${error.message || "Unknown error occurred"}`);
      }
    }
  };

  const handleDeleteLogsByDateRange = () => {
    if (!auditLogDateRange || !auditLogDateRange[0] || !auditLogDateRange[1]) {
      message.warning("Please select a date range first");
      return;
    }
    setDeleteLogsModalVisible(true);
    setDeleteLogsPassword('');
    setDeleteLogsError('');
  };

  // Refresh handlers for each tab
  const handleRefreshUsers = async () => {
    try {
      await initialize();
      message.success("✅ Users list refreshed successfully!");
    } catch (error) {
      message.error("❌ Failed to refresh users list");
      console.error("Refresh error:", error);
    }
  };

  const handleRefreshRoles = async () => {
    try {
      await fetchRoleCapabilities();
      if (showUserManagement) {
        await fetchUsersForRolesTab();
      }
      message.success("✅ Roles data refreshed successfully!");
    } catch (error) {
      message.error("❌ Failed to refresh roles data");
      console.error("Refresh error:", error);
    }
  };

  const handleRefreshAuditLogs = () => {
    try {
      const { fetchAuditLogs } = useUserManagementStore.getState();
      if (auditLogDateRange && auditLogDateRange[0] && auditLogDateRange[1]) {
        const startDate = auditLogDateRange[0].format('YYYY-MM-DD');
        const endDate = auditLogDateRange[1].format('YYYY-MM-DD');
        fetchAuditLogs(startDate, endDate);
      } else {
        fetchAuditLogs(null, null);
      }
      message.success("✅ Audit logs refreshed successfully!");
    } catch (error) {
      message.error("❌ Failed to refresh audit logs");
      console.error("Refresh error:", error);
    }
  };

  const handleRefreshLoginAttempts = () => {
    try {
      if (loginAttemptsDateRange && loginAttemptsDateRange[0] && loginAttemptsDateRange[1]) {
        const startDate = loginAttemptsDateRange[0].format('YYYY-MM-DD');
        const endDate = loginAttemptsDateRange[1].format('YYYY-MM-DD');
        fetchLoginAttempts(startDate, endDate, loginAttemptsSearchQuery || null);
      } else {
        fetchLoginAttempts(null, null, loginAttemptsSearchQuery || null);
      }
      message.success("✅ Login attempts refreshed successfully!");
    } catch (error) {
      message.error("❌ Failed to refresh login attempts");
      console.error("Refresh error:", error);
    }
  };

  const handleLoginAttemptsDateRangeChange = (dates) => {
    setLoginAttemptsDateRange(dates);
    if (dates && dates[0] && dates[1]) {
      const startDate = dates[0].format('YYYY-MM-DD');
      const endDate = dates[1].format('YYYY-MM-DD');
      fetchLoginAttempts(startDate, endDate, loginAttemptsSearchQuery || null);
    } else {
      fetchLoginAttempts(null, null, loginAttemptsSearchQuery || null);
    }
  };

  const handleClearLoginAttemptsDateFilter = () => {
    setLoginAttemptsDateRange(null);
    fetchLoginAttempts(null, null, loginAttemptsSearchQuery || null);
  };

  const handleDeleteLoginAttemptsByDateRange = () => {
    if (!loginAttemptsDateRange || !loginAttemptsDateRange[0] || !loginAttemptsDateRange[1]) {
      message.warning('Please select a date range first');
      return;
    }
    setDeleteLoginAttemptsModalVisible(true);
  };

  const confirmDeleteLoginAttempts = async () => {
    if (!loginAttemptsDateRange || !loginAttemptsDateRange[0] || !loginAttemptsDateRange[1]) {
      setDeleteLoginAttemptsError('Date range is required');
      return;
    }

    if (!deleteLoginAttemptsPassword.trim()) {
      setDeleteLoginAttemptsError('Admin password is required');
      return;
    }

    setDeleteLoginAttemptsError('');
    setDeletingLoginAttempts(true);
    try {
      const startDate = loginAttemptsDateRange[0].format('YYYY-MM-DD');
      const endDate = loginAttemptsDateRange[1].format('YYYY-MM-DD');
      const result = await deleteLoginAttemptsByDateRange(startDate, endDate, deleteLoginAttemptsPassword);
      if (result.success) {
        message.success(`✅ Successfully deleted ${result.data.deleted_count} login attempt(s)`);
        setDeleteLoginAttemptsModalVisible(false);
        setDeleteLoginAttemptsPassword('');
        // Refresh the login attempts
        fetchLoginAttempts(startDate, endDate, loginAttemptsSearchQuery || null);
      } else {
        setDeleteLoginAttemptsError(result.error || 'Failed to delete login attempts');
      }
    } catch (error) {
      setDeleteLoginAttemptsError(error.message || 'Failed to delete login attempts');
    } finally {
      setDeletingLoginAttempts(false);
    }
  };

  const confirmDeleteLogs = async () => {
    if (!auditLogDateRange || !auditLogDateRange[0] || !auditLogDateRange[1]) {
      setDeleteLogsError('Date range is required');
      return;
    }

    if (!deleteLogsPassword.trim()) {
      setDeleteLogsError('Admin password is required');
      return;
    }

    setDeleteLogsError('');
    setDeletingLogs(true);

    try {
      const startDate = auditLogDateRange[0].format('YYYY-MM-DD');
      const endDate = auditLogDateRange[1].format('YYYY-MM-DD');
      
      const result = await deleteAuditLogsByDateRange(startDate, endDate, deleteLogsPassword);
      
      if (result.success) {
        message.success(`✅ Successfully deleted ${result.data.deleted_count} audit log(s)`);
        setDeleteLogsModalVisible(false);
        setDeleteLogsPassword('');
        setDeleteLogsError('');
        // Refresh the audit logs
        const { fetchAuditLogs } = useUserManagementStore.getState();
        fetchAuditLogs(startDate, endDate);
      } else {
        setDeleteLogsError(result.error || 'Failed to delete audit logs');
      }
    } catch (error) {
      console.error('Delete logs error:', error);
      setDeleteLogsError(error.message || 'An unexpected error occurred');
    } finally {
      setDeletingLogs(false);
    }
  };

  const handleEditSave = async (updatedUser) => {
    try {
      const { adminPassword, ...userDataToUpdate } = updatedUser;
      await updateUser(updatedUser.id, userDataToUpdate, adminPassword);
      message.success("✅ User updated successfully!");
      editUserForm.resetFields();
      closeModal();
      // Refresh the users list
      initialize();
    } catch (error) {
      console.error("Error updating user:", error);
      
      // Handle specific error cases with user-friendly messages
      if (error.message.includes("Authentication failed") || error.message.includes("Invalid admin password") || error.message.includes("admin credentials")) {
        // Set error on admin password field
        editUserForm.setFields([
          {
            name: 'adminPassword',
            errors: ['Incorrect admin password. Please verify and try again.'],
          },
        ]);
        message.error("❌ Incorrect admin password. Please verify and try again.");
      } else if (error.message.includes("Username already exists") || error.message.includes("duplicate key") || error.message.includes("Username or email already exists")) {
        message.error("❌ Username already exists. Please choose a different username.");
      } else if (error.message.includes("Email already exists") || error.message.includes("email")) {
        message.error("❌ Email address is already in use. Please use a different email.");
      } else if (error.message.includes("Phone already exists") || error.message.includes("phone")) {
        message.error("❌ Phone number is already registered. Please use a different phone number.");
      } else if (error.message.includes("User not found")) {
        message.error("❌ User not found. The user may have been deleted by another admin.");
      } else if (error.message.includes("Permission denied") || error.message.includes("403") || error.message.includes("Cannot assign systemadmin role")) {
        message.error("❌ Permission denied. You don't have sufficient privileges to update this user.");
      } else if (error.message.includes("Network") || error.message.includes("timeout")) {
        message.error("❌ Network error. Please check your connection and try again.");
      } else if (error.message.includes("Server error") || error.message.includes("500")) {
        message.error("❌ Server error occurred. Please try again later or contact support.");
      } else {
        message.error(`❌ Failed to update user: ${error.message || "Unknown error occurred"}`);
      }
    }
  };

  const handleAddUser = () => {
    setAddUserError(""); // Clear any previous errors
    setAddUserModal(true);
  };
  const handleAddUserClose = () => {
    setAddUserError(""); // Clear any errors when closing
    setAddUserModal(false);
  };
  const handleAddUserSave = async (form) => {
    try {
      await addUser(form);
      message.success("✅ User created successfully!");
      setAddUserModal(false);
      // Refresh the users list
      initialize();
    } catch (error) {
      console.error("Error adding user:", error);
      console.error("Error message:", error.message);
      
      // Handle specific error cases with user-friendly messages
      let errorMessage = "";
      if (error.message.includes("Username or email already exists") || error.message.includes("Username already exists") || error.message.includes("duplicate key")) {
        errorMessage = "Username or email already exists. Please choose different values.";
      } else if (error.message.includes("Email already exists") || error.message.includes("email")) {
        errorMessage = "Email address is already in use. Please use a different email.";
      } else if (error.message.includes("Phone already exists") || error.message.includes("phone")) {
        errorMessage = "Phone number is already registered. Please use a different phone number.";
      } else if (error.message.includes("Invalid email format") || error.message.includes("email format")) {
        errorMessage = "Invalid email format. Please enter a valid email address.";
      } else if (error.message.includes("Password too weak") || error.message.includes("password") || error.message.includes("Password requirements")) {
        errorMessage = "Password does not meet requirements. Password must be at least 8 characters with uppercase, lowercase, digit, and special character.";
      } else if (error.message.includes("Permission denied") || error.message.includes("403")) {
        errorMessage = "Permission denied. You don't have sufficient privileges to create users.";
      } else if (error.message.includes("Network") || error.message.includes("timeout")) {
        errorMessage = "Network error. Please check your connection and try again.";
      } else if (error.message.includes("Server error") || error.message.includes("500")) {
        errorMessage = "Server error occurred. Please try again later or contact support.";
      } else {
        errorMessage = `Failed to create user: ${error.message || "Unknown error occurred"}`;
      }
      
      // Try multiple methods to display the error
      console.log("Attempting to show error message:", errorMessage);
      
      // Set error state
      setAddUserError(errorMessage);
      
      // Try message first
      message.error(errorMessage);
      
      // Also try notification as fallback
      notification.error({
        message: 'User Creation Failed',
        description: errorMessage,
        duration: 5,
        placement: 'topRight'
      });
      
      // Also try with a delay to ensure it shows
      setTimeout(() => {
        message.error(errorMessage);
      }, 100);
      // Don't re-throw the error to prevent form submission issues
    }
  };

  // Get paginated data
  const {
    users: pagedUsers,
    total: userTotal,
    start: userStart,
    end: userEnd,
  } = getPaginatedUsers();
  const {
    logs: pagedAuditLogs,
    total: auditLogTotal,
    start: auditLogStart,
    end: auditLogEnd,
  } = getPaginatedAuditLogs();

  // Render table functions
  const renderUsersTable = () => {
    const columns = [
      {
        title: "Name",
        dataIndex: "username",
        key: "username",
        width: 200,
        fixed: "left",
        render: (text, record) => (
          <Space>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                backgroundColor: getAvatarColor(record.username),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontWeight: "bold",
                fontSize: "14px",
              }}
            >
              {record.username.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: "500" }}>{record.username}</div>
              <div style={{ fontSize: "12px", color: "#6B7280" }}>
                {record.phone || "No phone"}
              </div>
            </div>
          </Space>
        ),
      },
      {
        title: "Email",
        dataIndex: "email",
        key: "email",
        width: 200,
        ellipsis: true,
      },
      {
        title: "Role",
        dataIndex: "role_id",
        key: "role_id",
        width: 100,
        render: (roleId) => (
          <Tag color={roleId === 1 ? "blue" : "default"}>
            {roles.find((r) => r.id === roleId)?.name || roleId}
          </Tag>
        ),
      },
      {
        title: "Status",
        dataIndex: "is_active",
        key: "is_active",
        width: 100,
        render: (isActive) => (
          <Tag color={isActive ? "green" : "red"}>
            {isActive ? "Active" : "Inactive"}
          </Tag>
        ),
      },
      {
        title: "Last Active",
        dataIndex: "last_login",
        key: "last_login",
        width: 120,
        render: (lastLogin) =>
          lastLogin ? new Date(lastLogin).toLocaleDateString() : "Never",
      },
      {
        title: "Actions",
        key: "actions",
        width: 150,
        fixed: "right",
        render: (_, record) => (
          <Space size="small">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
              size="small"
              title="View"
              style={{ color: "#1890ff" }}
            />
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
              size="small"
              title="Edit"
              style={{ color: "#1890ff" }}
            />
            <Button
              type="text"
              icon={<LockOutlined />}
              onClick={() => openModal("password", record)}
              size="small"
              title="Change Password"
              style={{ color: "#1890ff" }}
            />
            <Button
              type="text"
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record)}
              size="small"
              title="Delete"
              style={{ color: "#ff4d4f" }}
            />
          </Space>
        ),
      },
    ];

    return (
      <div>
        <div style={{ 
          backgroundColor: '#f0f0f0', 
          padding: '20px', 
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e0e0e0'
        }}>
          <div
            style={{
              marginBottom: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "16px",
            }}
          >
            <Input
              placeholder="Search users by name, email, or role..."
              prefix={<SearchOutlined />}
              value={usersSearchQuery}
              onChange={(e) => setUsersSearchQuery(e.target.value)}
              style={{ maxWidth: "400px" }}
              allowClear
            />
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleRefreshUsers}
                loading={loading}
                title="Refresh users list"
              >
                Refresh
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddUser}
              >
                Add New User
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
              className="user-table"
              columns={columns}
              dataSource={pagedUsers}
              rowKey="id"
              scroll={{ x: 800, y: 400 }}
              pagination={{
                current: userPage,
                pageSize: userPageSize,
                total: userTotal,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} of ${total} items`,
                pageSizeOptions: ['5', '10', '20', '50'],
                defaultPageSize: 10,
                onChange: (page, pageSize) => {
                  setUserPage(page);
                },
                onShowSizeChange: (current, size) => {
                  setUserPageSize(size);
                },
              }}
              size="middle"
              loading={loading}
              style={{ 
                backgroundColor: 'transparent'
              }}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderRolesTable = () => {
    if (!showUserManagement) {
      // Show role cards
      return (
        <div>
          <div style={{ marginBottom: "2rem", textAlign: "center" }}>
            <div style={{ 
              display: "flex", 
              justifyContent: "center", 
              alignItems: "center",
              gap: "16px",
              marginBottom: "0.5rem"
            }}>
              <Typography.Title
                level={4}
                style={{ margin: 0, color: "#1f2937" }}
              >
                System Roles & User Management
              </Typography.Title>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleRefreshRoles}
                size="small"
                title="Refresh roles data"
              >
                Refresh
              </Button>
            </div>
            <Typography.Paragraph
              style={{ color: "#6b7280", fontSize: "14px" }}
            >
              View role capabilities and manage user access
            </Typography.Paragraph>
          </div>

          <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
            {roleCapabilities.superadmin && (
              <div style={{ flex: "1", minWidth: "400px" }}>
                <RoleCard
                  role={roleCapabilities.superadmin}
                  isClickable={false}
                />
              </div>
            )}
            {roleCapabilities.user && (
              <div style={{ flex: "1", minWidth: "400px" }}>
                <RoleCard
                  role={roleCapabilities.user}
                  onClick={handleUserCardClick}
                  isClickable={isSuperAdmin()}
                />
              </div>
            )}
          </div>
        </div>
      );
    } else {
      // Show user management table
      return (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "24px",
            }}
          >
            <Typography.Title level={4} style={{ margin: 0 }}>
              User Status Management
            </Typography.Title>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleRefreshRoles}
                loading={rolesTabLoading}
                size="small"
                title="Refresh users list"
              >
                Refresh
              </Button>
              <Button
                icon={<SettingOutlined />}
                onClick={() => setShowUserManagement(false)}
              >
                Back to Roles
              </Button>
            </Space>
          </div>

          <div style={{ 
            backgroundColor: '#f0f0f0', 
            padding: '20px', 
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e0e0e0'
          }}>
            <div style={{ 
              backgroundColor: '#f5f5f5', 
              borderRadius: '8px',
              border: '1px solid #e0e0e0',
              overflow: 'hidden'
            }}>
              <UserManagementTable
                users={rolesTabUsers}
                onToggleStatus={handleToggleUserStatus}
                onViewUser={handleViewUserInRoles}
                loading={rolesTabLoading}
              />
            </div>
          </div>
        </div>
      );
    }
  };

  const renderAuditLogTable = () => {
    const columns = [
      {
        title: "User",
        dataIndex: "user_id",
        key: "user_id",
        render: (userId) => {
          const user = users.find((u) => u.id === userId);
          return user ? (
            <Space>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: getAvatarColor(user.username),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontWeight: "bold",
                  fontSize: "12px",
                }}
              >
                {user.username.charAt(0).toUpperCase()}
              </div>
              <span style={{ fontWeight: "500" }}>{user.username}</span>
            </Space>
          ) : (
            <Space>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#FFD700",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontWeight: "bold",
                  fontSize: "12px",
                }}
              >
                S
              </div>
              <span style={{ fontWeight: "500" }}>systemadmin</span>
            </Space>
          );
        },
      },
      {
        title: "Action",
        dataIndex: "action",
        key: "action",
        render: (action) => {
          const badgeClass = getActionBadgeClass(action);
          const color =
            badgeClass === "success"
              ? "green"
              : badgeClass === "danger"
              ? "red"
              : badgeClass === "info"
              ? "blue"
              : "default";
          return <Tag color={color}>{action}</Tag>;
        },
      },
      {
        title: "IP Address",
        dataIndex: "ip_address",
        key: "ip_address",
        render: (ip) => (
          <span style={{ fontFamily: "monospace", fontSize: "14px" }}>
            {ip || "N/A"}
          </span>
        ),
      },
       {
         title: "Timestamp",
         dataIndex: "timestamp",
         key: "timestamp",
         width: 180,
         render: (timestamp) => {
           if (!timestamp) return <span style={{ color: "#999" }}>N/A</span>;
           
           try {
             const date = new Date(timestamp);
             if (isNaN(date.getTime())) {
               return <span style={{ color: "#999" }}>Invalid Date</span>;
             }
             
             // Calculate relative time
             const now = new Date();
             const diffMs = now - date;
             const diffMinutes = Math.floor(diffMs / (1000 * 60));
             const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
             const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
             
             let relativeTime = "";
             let relativeColor = "#6b7280";
             
             if (diffMinutes < 1) {
               relativeTime = "Just now";
               relativeColor = "#10b981"; // green
             } else if (diffMinutes < 60) {
               relativeTime = `${diffMinutes}m ago`;
               relativeColor = "#3b82f6"; // blue
             } else if (diffHours < 24) {
               relativeTime = `${diffHours}h ago`;
               relativeColor = "#8b5cf6"; // purple
             } else if (diffDays < 7) {
               relativeTime = `${diffDays}d ago`;
               relativeColor = "#f59e0b"; // orange
             } else if (diffDays < 30) {
               const weeks = Math.floor(diffDays / 7);
               relativeTime = `${weeks}w ago`;
               relativeColor = "#ef4444"; // red
             } else {
               const months = Math.floor(diffDays / 30);
               relativeTime = `${months}mo ago`;
               relativeColor = "#6b7280"; // gray
             }
             
             return (
               <div style={{ minWidth: "160px" }}>
                 <div style={{ 
                   fontSize: "13x", 
                   fontWeight: "600", 
                   color: "#1f2937",
                   marginBottom: "4px",
                   lineHeight: "1.3"
                 }}>
                   {date.toLocaleDateString('en-US', { 
                     month: 'short', 
                     day: 'numeric',
                     year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
                   })} {date.toLocaleTimeString('en-US', { 
                     hour: '2-digit', 
                     minute: '2-digit',
                     hour12: true 
                   })}
                 </div>
                 <div style={{ 
                   fontSize: "10px", 
                   color: relativeColor, 
                   fontWeight: "600",
                   backgroundColor: `${relativeColor}15`,
                   padding: "2px 6px",
                   borderRadius: "12px",
                   textAlign: "center",
                   border: `1px solid ${relativeColor}30`,
                   display: "inline-block",
                   minWidth: "60px"
                 }}>
                   {relativeTime}
                 </div>
               </div>
             );
           } catch (error) {
             console.error("Error parsing timestamp:", timestamp, error);
             return <span style={{ color: "#999" }}>Error</span>;
           }
         },
       },
    ];

    const handleDateRangeChange = (dates) => {
      setAuditLogDateRange(dates);
      if (dates && dates[0] && dates[1]) {
        // Format dates as YYYY-MM-DD for API
        const startDate = dates[0].format('YYYY-MM-DD');
        const endDate = dates[1].format('YYYY-MM-DD');
        const { fetchAuditLogs } = useUserManagementStore.getState();
        fetchAuditLogs(startDate, endDate);
      } else {
        // Clear filter - fetch all logs
        const { fetchAuditLogs } = useUserManagementStore.getState();
        fetchAuditLogs(null, null);
      }
    };

    const handleClearDateFilter = () => {
      setAuditLogDateRange(null);
      const { fetchAuditLogs } = useUserManagementStore.getState();
      fetchAuditLogs(null, null);
    };

    return (
      <div>
        <div style={{ 
          backgroundColor: '#f0f0f0', 
          padding: '20px', 
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e0e0e0'
        }}>
          <div style={{ 
            marginBottom: "16px", 
            display: "flex", 
            justifyContent: "space-between", 
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <Space style={{ flex: 1, minWidth: "400px" }}>
              <Input
                placeholder={showLoginAttempts ? "Search by username, IP address, or failure reason..." : "Search logs by user, action, or details..."}
                prefix={<SearchOutlined />}
                value={showLoginAttempts ? loginAttemptsSearchQuery : searchQuery}
                onChange={(e) => {
                  if (showLoginAttempts) {
                    setLoginAttemptsSearchQuery(e.target.value);
                    if (loginAttemptsDateRange && loginAttemptsDateRange[0] && loginAttemptsDateRange[1]) {
                      const startDate = loginAttemptsDateRange[0].format('YYYY-MM-DD');
                      const endDate = loginAttemptsDateRange[1].format('YYYY-MM-DD');
                      fetchLoginAttempts(startDate, endDate, e.target.value || null);
                    } else {
                      fetchLoginAttempts(null, null, e.target.value || null);
                    }
                  } else {
                    setSearchQuery(e.target.value);
                  }
                }}
                style={{ maxWidth: "400px" }}
                allowClear
              />
              <Button
                type={showLoginAttempts ? "default" : "primary"}
                icon={<SafetyOutlined />}
                onClick={() => {
                  if (!showLoginAttempts) {
                    setShowLoginAttempts(true);
                    fetchLoginAttempts();
                  } else {
                    setShowLoginAttempts(false);
                  }
                }}
                size="small"
              >
                {showLoginAttempts ? "View Audit Logs" : "View Login Attempts"}
              </Button>
            </Space>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={showLoginAttempts ? handleRefreshLoginAttempts : handleRefreshAuditLogs}
                loading={loading}
                size="small"
                title={showLoginAttempts ? "Refresh login attempts" : "Refresh audit logs"}
              >
                Refresh
              </Button>
              <RangePicker
                value={showLoginAttempts ? loginAttemptsDateRange : auditLogDateRange}
                onChange={showLoginAttempts ? handleLoginAttemptsDateRangeChange : handleDateRangeChange}
                format="YYYY-MM-DD"
                placeholder={["Start Date", "End Date"]}
                style={{ width: "300px" }}
              />
              {(showLoginAttempts ? loginAttemptsDateRange : auditLogDateRange) && (
                <>
                  <Button 
                    onClick={showLoginAttempts ? handleClearLoginAttemptsDateFilter : handleClearDateFilter} 
                    size="small"
                  >
                    Clear Date Filter
                  </Button>
                  <Button 
                    type="primary" 
                    danger 
                    onClick={showLoginAttempts ? handleDeleteLoginAttemptsByDateRange : handleDeleteLogsByDateRange}
                    size="small"
                    icon={<DeleteOutlined />}
                  >
                    Delete {showLoginAttempts ? "Attempts" : "Logs"} in Range
                  </Button>
                </>
              )}
            </Space>
          </div>

          <div style={{ 
            backgroundColor: '#f5f5f5', 
            borderRadius: '8px',
            border: '1px solid #e0e0e0',
            overflow: 'hidden'
          }}>
            {showLoginAttempts ? (
              <Table
                className="audit-table"
                columns={[
                  {
                    title: "Username",
                    dataIndex: "username",
                    key: "username",
                    render: (username) => (
                      <Space>
                        <div
                          style={{
                            width: "28px",
                            height: "28px",
                            borderRadius: "50%",
                            backgroundColor: getAvatarColor(username),
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "white",
                            fontWeight: "bold",
                            fontSize: "12px",
                          }}
                        >
                          {username?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <span style={{ fontWeight: "500" }}>{username || 'N/A'}</span>
                      </Space>
                    ),
                  },
                  {
                    title: "Status",
                    dataIndex: "success",
                    key: "success",
                    render: (success) => (
                      <Tag color={success ? "green" : "red"}>
                        {success ? "Success" : "Failed"}
                      </Tag>
                    ),
                  },
                  {
                    title: "Failure Reason",
                    dataIndex: "failure_reason",
                    key: "failure_reason",
                    render: (reason) => reason ? (
                      <Tag color="orange">{reason.replace(/_/g, ' ')}</Tag>
                    ) : <span style={{ color: "#999" }}>N/A</span>,
                  },
                  {
                    title: "IP Address",
                    dataIndex: "ip_address",
                    key: "ip_address",
                    render: (ip) => (
                      <span style={{ fontFamily: "monospace", fontSize: "14px" }}>
                        {ip || "N/A"}
                      </span>
                    ),
                  },
                  {
                    title: "Timestamp",
                    dataIndex: "attempted_at",
                    key: "attempted_at",
                    width: 180,
                    render: (timestamp) => {
                      if (!timestamp) return <span style={{ color: "#999" }}>N/A</span>;
                      try {
                        const date = new Date(timestamp);
                        if (isNaN(date.getTime())) {
                          return <span style={{ color: "#999" }}>Invalid Date</span>;
                        }
                        const now = new Date();
                        const diffMs = now - date;
                        const diffMinutes = Math.floor(diffMs / (1000 * 60));
                        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                        let relativeTime = "";
                        let relativeColor = "#6b7280";
                        if (diffMinutes < 1) {
                          relativeTime = "Just now";
                          relativeColor = "#10b981";
                        } else if (diffMinutes < 60) {
                          relativeTime = `${diffMinutes}m ago`;
                          relativeColor = "#3b82f6";
                        } else if (diffHours < 24) {
                          relativeTime = `${diffHours}h ago`;
                          relativeColor = "#8b5cf6";
                        } else if (diffDays < 7) {
                          relativeTime = `${diffDays}d ago`;
                          relativeColor = "#f59e0b";
                        } else if (diffDays < 30) {
                          const weeks = Math.floor(diffDays / 7);
                          relativeTime = `${weeks}w ago`;
                          relativeColor = "#ef4444";
                        } else {
                          const months = Math.floor(diffDays / 30);
                          relativeTime = `${months}mo ago`;
                          relativeColor = "#6b7280";
                        }
                        return (
                          <div style={{ minWidth: "160px" }}>
                            <div style={{ fontSize: "13px", fontWeight: "600", color: "#1f2937", marginBottom: "4px", lineHeight: "1.3" }}>
                              {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined })} {date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                            </div>
                            <div style={{ fontSize: "10px", color: relativeColor, fontWeight: "600", backgroundColor: `${relativeColor}15`, padding: "2px 6px", borderRadius: "12px", textAlign: "center", border: `1px solid ${relativeColor}30`, display: "inline-block", minWidth: "60px" }}>
                              {relativeTime}
                            </div>
                          </div>
                        );
                      } catch (error) {
                        return <span style={{ color: "#999" }}>Error</span>;
                      }
                    },
                  },
                ]}
                dataSource={getPaginatedLoginAttempts().attempts}
                rowKey="id"
                scroll={{ x: 1000, y: 400 }}
                pagination={{
                  current: loginAttemptsPage,
                  pageSize: loginAttemptsPageSize,
                  total: getPaginatedLoginAttempts().total,
                  showSizeChanger: true,
                  showQuickJumper: true,
                  showTotal: (total, range) =>
                    `${range[0]}-${range[1]} of ${total} login attempts`,
                  pageSizeOptions: ['5', '10', '20', '50'],
                  defaultPageSize: 10,
                  onChange: (page, pageSize) => {
                    setLoginAttemptsPage(page);
                  },
                  onShowSizeChange: (current, size) => {
                    setLoginAttemptsPageSize(size);
                  },
                }}
                size="middle"
                loading={loading}
                style={{ 
                  backgroundColor: 'transparent'
                }}
              />
            ) : (
              <Table
                className="audit-table"
                columns={columns}
                dataSource={pagedAuditLogs}
                rowKey="id"
                scroll={{ x: 1000, y: 400 }}
                pagination={{
                  current: auditLogPage,
                  pageSize: auditLogPageSize,
                  total: auditLogTotal,
                  showSizeChanger: true,
                  showQuickJumper: true,
                  showTotal: (total, range) =>
                    `${range[0]}-${range[1]} of ${total} logs`,
                  pageSizeOptions: ['5', '10', '20', '50'],
                  defaultPageSize: 10,
                  onChange: (page, pageSize) => {
                    setAuditLogPage(page);
                  },
                  onShowSizeChange: (current, size) => {
                    setAuditLogPageSize(size);
                  },
                }}
                size="middle"
                loading={loading}
                style={{ 
                  backgroundColor: 'transparent'
                }}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '24px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
      <style>
        {`
          .user-table .ant-table-tbody > tr > td {
            background-color: #f8f9fa !important;
          }
          .user-table .ant-table-tbody > tr:nth-child(even) > td {
            background-color: #f0f0f0 !important;
          }
          .user-table .ant-table-tbody > tr:hover > td {
            background-color: #e9ecef !important;
          }
          .user-table .ant-table-thead > tr > th {
            background-color: #e9ecef !important;
            border-bottom: 2px solid #dee2e6 !important;
          }
          .user-table .ant-table {
            background-color: transparent !important;
          }
          .user-table .ant-table-container {
            background-color: transparent !important;
          }
          .audit-table .ant-table-tbody > tr > td {
            background-color: #f8f9fa !important;
          }
          .audit-table .ant-table-tbody > tr:nth-child(even) > td {
            background-color: #f0f0f0 !important;
          }
          .audit-table .ant-table-tbody > tr:hover > td {
            background-color: #e9ecef !important;
          }
          .audit-table .ant-table-thead > tr > th {
            background-color: #e9ecef !important;
            border-bottom: 2px solid #dee2e6 !important;
          }
          .audit-table .ant-table {
            background-color: transparent !important;
          }
          .audit-table .ant-table-container {
            background-color: transparent !important;
          }
          .user-management-table .ant-table-tbody > tr > td {
            background-color: #f8f9fa !important;
          }
          .user-management-table .ant-table-tbody > tr:nth-child(even) > td {
            background-color: #f0f0f0 !important;
          }
          .user-management-table .ant-table-tbody > tr:hover > td {
            background-color: #e9ecef !important;
          }
          .user-management-table .ant-table-thead > tr > th {
            background-color: #e9ecef !important;
            border-bottom: 2px solid #dee2e6 !important;
          }
          .user-management-table .ant-table {
            background-color: transparent !important;
          }
          .user-management-table .ant-table-container {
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
        {/* Horizontal KPI Cards */}
        <Row gutter={[16, 16]} style={{ marginBottom: "16px" }}>
          <Col xs={24} sm={12} md={6}>
            <Card
              className="kpi-card"
              style={{
                background: "#D9E6E8",
                border: "none",
                borderRadius: "12px",
                boxShadow: "0 4px 15px 0 rgba(217, 230, 232, 0.3)",
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                cursor: "pointer",
                overflow: "hidden",
                position: "relative"
              }}
            >
              <Statistic
                title={
                  <span
                    style={{
                      color: "#2d3748",
                      fontWeight: "600",
                      fontSize: "14px",
                    }}
                  >
                    TOTAL USERS
                  </span>
                }
                value={stats.total}
                prefix={<UserOutlined style={{ color: "#2d3748" }} />}
                valueStyle={{
                  color: "#2d3748",
                  fontWeight: "bold",
                  fontSize: "32px",
                }}
                suffix={
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#4a5568",
                      marginTop: "4px",
                    }}
                  >
                    {/* ↑ 12% from last month */}
                  </div>
                }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card
              className="kpi-card"
              style={{
                background: "#D9E6E8",
                border: "none",
                borderRadius: "12px",
                boxShadow: "0 4px 15px 0 rgba(217, 230, 232, 0.3)",
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                cursor: "pointer",
                overflow: "hidden",
                position: "relative"
              }}
            >
              <Statistic
                title={
                  <span
                    style={{
                      color: "#2d3748",
                      fontWeight: "600",
                      fontSize: "14px",
                    }}
                  >
                    ACTIVE USERS
                  </span>
                }
                value={stats.active}
                prefix={<UserOutlined style={{ color: "#2d3748" }} />}
                valueStyle={{
                  color: "#2d3748",
                  fontWeight: "bold",
                  fontSize: "32px",
                }}
                suffix={
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#4a5568",
                      marginTop: "4px",
                    }}
                  >
                    {/* ↑ 5% from last week */}
                  </div>
                }
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card
              className="kpi-card"
              style={{
                background: "#D9E6E8",
                border: "none",
                borderRadius: "12px",
                boxShadow: "0 4px 15px 0 rgba(217, 230, 232, 0.3)",
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                cursor: "pointer",
                overflow: "hidden",
                position: "relative"
              }}
            >
              <Statistic
                title={
                  <span
                    style={{
                      color: "#2d3748",
                      fontWeight: "600",
                      fontSize: "14px",
                    }}
                  >
                    ADMINS
                  </span>
                }
                value={stats.superadmins}
                prefix={<SafetyOutlined style={{ color: "#2d3748" }} />}
                valueStyle={{
                  color: "#2d3748",
                  fontWeight: "bold",
                  fontSize: "32px",
                }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card
              className="kpi-card"
              style={{
                background: "#D9E6E8",
                border: "none",
                borderRadius: "12px",
                boxShadow: "0 4px 15px 0 rgba(217, 230, 232, 0.3)",
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                cursor: "pointer",
                overflow: "hidden",
                position: "relative"
              }}
            >
              <Statistic
                title={
                  <span
                    style={{
                      color: "#2d3748",
                      fontWeight: "600",
                      fontSize: "14px",
                    }}
                  >
                    REGULAR USERS
                  </span>
                }
                value={stats.users}
                prefix={<TeamOutlined style={{ color: "#2d3748" }} />}
                valueStyle={{
                  color: "#2d3748",
                  fontWeight: "bold",
                  fontSize: "32px",
                }}
              />
            </Card>
          </Col>
        </Row>

        {/* Main Content */}
        <Card style={{ borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: "Users",
                label: "Users",
                children: renderUsersTable(),
              },
              {
                key: "Roles & Permissions",
                label: "Roles & Permissions",
                children: renderRolesTable(),
              },
              {
                key: "Audit Log",
                label: "Audit Log",
                children: renderAuditLogTable(),
              },
            ]}
            size="large"
            style={{ minHeight: '500px' }}
          />
        </Card>

        {/* User Details Modal for Roles Tab */}
        <Modal
          title="User Details"
          open={modalVisible}
          onCancel={() => setModalVisible(false)}
          footer={null}
        >
          {selectedUser && (
            <div>
              <Space
                direction="vertical"
                size="middle"
                style={{ width: "100%" }}
              >
                <div style={{ display: "flex", alignItems: "center" }}>
                  <Avatar
                    size={64}
                    style={{
                      backgroundColor: selectedUser.username
                        ? `hsl(${
                            selectedUser.username
                              .split("")
                              .reduce(
                                (acc, char) =>
                                  char.charCodeAt(0) + ((acc << 5) - acc),
                                0
                              ) % 360
                          }, 70%, 75%)`
                        : "#E5E7EB",
                      marginRight: "16px",
                    }}
                  >
                    {selectedUser.username?.charAt(0).toUpperCase()}
                  </Avatar>
                  <div>
                    <Typography.Title level={4} style={{ margin: 0 }}>
                      {selectedUser.username}
                    </Typography.Title>
                    <Tag color={selectedUser.is_active ? "green" : "red"}>
                      {selectedUser.is_active ? "Active" : "Inactive"}
                    </Tag>
                  </div>
                </div>

                <div>
                  <p>
                    <strong>Email:</strong> {selectedUser.email}
                  </p>
                  <p>
                    <strong>Phone:</strong>{" "}
                    {selectedUser.phone || "Not provided"}
                  </p>
                  <p>
                    <strong>Role:</strong>{" "}
                    {selectedUser.role_id === 1 ? "SuperAdmin" : "User"}
                  </p>
                  <p>
                    <strong>Last Login:</strong>{" "}
                    {selectedUser.last_login
                      ? new Date(selectedUser.last_login).toLocaleString()
                      : "Never"}
                  </p>
                </div>
              </Space>
            </div>
          )}
        </Modal>

        {/* Original Modals for Users Tab */}
        <Modal
          title="User Details"
          open={modal.open && modal.type === "view"}
          onCancel={closeModal}
          footer={[
            <Button
              key="edit"
              icon={<EditOutlined />}
              onClick={() => {
                closeModal();
                // Use setTimeout to ensure the view modal closes before opening edit modal
                setTimeout(() => {
                  handleEdit(viewUser);
                }, 100);
              }}
            >
              Edit
            </Button>,
            <Button
              key="password"
              type="primary"
              icon={<LockOutlined />}
              onClick={() => {
                openModal("password", viewUser);
              }}
            >
              Change Password
            </Button>,
          ]}
          width="90%"
          style={{ maxWidth: "600px" }}
          centered
        >
          {viewUser && (
            <div style={{ padding: "8px 0" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: "20px",
                }}
              >
                <Avatar
                  size={64}
                  style={{
                    backgroundColor: getAvatarColor(viewUser.username),
                    fontSize: "24px",
                    marginRight: "16px",
                  }}
                >
                  {viewUser.username.charAt(0).toUpperCase()}
                </Avatar>
                <div>
                  <Typography.Title
                    level={4}
                    style={{ margin: 0, marginBottom: "4px" }}
                  >
                    {viewUser.username}
                  </Typography.Title>
                  <Tag color={viewUser.is_active ? "green" : "red"}>
                    {viewUser.is_active ? "Active" : "Inactive"}
                  </Tag>
                </div>
              </div>

              <Table
                dataSource={[
                  {
                    key: "username",
                    label: "Username",
                    value: viewUser.username,
                  },
                  { key: "email", label: "Email", value: viewUser.email },
                  {
                    key: "phone",
                    label: "Phone",
                    value: viewUser.phone || "Not provided",
                  },
                  {
                    key: "role",
                    label: "Role",
                    value: (
                      <Tag color={viewUser.role_id === 1 ? "blue" : "default"}>
                        {roles.find((r) => r.id === viewUser.role_id)?.name ||
                          viewUser.role_id}
                      </Tag>
                    ),
                  },
                  {
                    key: "status",
                    label: "Status",
                    value: (
                      <Tag color={viewUser.is_active ? "green" : "red"}>
                        {viewUser.is_active ? "Active" : "Inactive"}
                      </Tag>
                    ),
                  },
                  {
                    key: "lastLogin",
                    label: "Last Login",
                    value: viewUser.last_login ? (
                      new Date(viewUser.last_login).toLocaleString()
                    ) : (
                      <span style={{ color: "#999" }}>Never logged in</span>
                    ),
                  },
                ]}
                columns={[
                  {
                    title: "Field",
                    dataIndex: "label",
                    key: "label",
                    width: "30%",
                    render: (text) => <strong>{text}</strong>,
                  },
                  {
                    title: "Value",
                    dataIndex: "value",
                    key: "value",
                    width: "70%",
                  },
                ]}
                pagination={false}
                size="middle"
                showHeader={false}
                bordered
              />
            </div>
          )}
        </Modal>

        {/* Edit User Modal */}
        <Modal
          title="Edit User"
          open={modal.open && modal.type === "edit"}
          onCancel={() => {
            editUserForm.resetFields();
            closeModal();
          }}
          footer={null}
          width="90%"
          style={{ maxWidth: "500px" }}
          centered
        >
          {editUser && (
            <Form
              layout="vertical"
              form={editUserForm}
              initialValues={{
                username: editUser.username,
                email: editUser.email,
                phone: editUser.phone,
                role_id: editUser.role_id,
              }}
              onFinish={async (values) => {
                await handleEditSave({ ...editUser, ...values });
              }}
            >
              <Form.Item
                label="Username"
                name="username"
                rules={[
                  { required: true, message: "Please input username!" },
                  { min: 3, message: "Username must be at least 3 characters" },
                ]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: "Please input email!" },
                  { type: "email", message: "Please enter a valid email!" },
                ]}
              >
                <Input />
              </Form.Item>
              <Form.Item label="Phone" name="phone">
                <Input />
              </Form.Item>
              <Form.Item
                label="Role"
                name="role_id"
                rules={[{ required: true, message: "Please select a role!" }]}
              >
                <Select>
                  {roles.map((role) => (
                    <Select.Option key={role.id} value={role.id}>
                      {role.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item
                label="Admin Password"
                name="adminPassword"
                rules={[
                  { required: true, message: "Please input admin password!" },
                ]}
              >
                <Input.Password 
                  placeholder="Enter your admin password to confirm changes"
                  onChange={() => {
                    // Clear error when user starts typing
                    editUserForm.setFields([
                      {
                        name: 'adminPassword',
                        errors: undefined,
                      },
                    ]);
                  }}
                />
              </Form.Item>
              <Form.Item>
                <Space>
                  <Button type="primary" htmlType="submit" loading={loading}>
                    Update User
                  </Button>
                  <Button onClick={() => {
                    editUserForm.resetFields();
                    closeModal();
                  }}>Cancel</Button>
                </Space>
              </Form.Item>
            </Form>
          )}
        </Modal>

        {/* Add User Modal */}
        <Modal
          title="Add New User"
          open={addUserModal}
          onCancel={handleAddUserClose}
          footer={null}
          width="90%"
          style={{ maxWidth: "500px" }}
          centered
        >
          {addUserError && (
            <Alert
              message="Error"
              description={addUserError}
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
              closable
              onClose={() => setAddUserError("")}
            />
          )}
          <Form
            layout="vertical"
            onFinish={async (values) => {
              await handleAddUserSave(values);
            }}
          >
            <Form.Item
              label="Username"
              name="username"
              rules={[
                { required: true, message: "Please input username!" },
                { min: 3, message: "Username must be at least 3 characters" },
              ]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              label="Email"
              name="email"
              rules={[
                { required: true, message: "Please input email!" },
                { type: "email", message: "Please enter a valid email!" },
              ]}
            >
              <Input />
            </Form.Item>
            <Form.Item label="Phone" name="phone">
              <Input />
            </Form.Item>
            <Form.Item
              label="Password"
              name="password"
              rules={[
                { validator: validatePassword },
              ]}
              help={
                <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.password !== currentValues.password}>
                  {({ getFieldValue }) => (
                    <PasswordRequirements password={getFieldValue("password") || ""} />
                  )}
                </Form.Item>
              }
            >
              <Input.Password />
            </Form.Item>
            <Form.Item
              label="Role"
              name="role_id"
              rules={[{ required: true, message: "Please select a role!" }]}
            >
              <Select>
                {roles.map((role) => (
                  <Select.Option key={role.id} value={role.id}>
                    {role.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item>
              <Space>
                <Button type="primary" htmlType="submit" loading={loading}>
                  Create User
                </Button>
                <Button onClick={handleAddUserClose}>Cancel</Button>
              </Space>
            </Form.Item>
          </Form>
        </Modal>

        {/* Change Password Modal */}
        <Modal
          title="Change Password"
          open={modal.open && modal.type === "password"}
          onCancel={() => {
            changePasswordForm.resetFields();
            closeModal();
          }}
          footer={null}
          width="90%"
          style={{ maxWidth: "400px" }}
          centered
        >
          {modal.user && (
            <Form
              layout="vertical"
              form={changePasswordForm}
              onFinish={async (values) => {
                try {
                  await changePassword(modal.user.id, values.password, values.adminPassword);
                  message.success("✅ Password changed successfully!");
                  changePasswordForm.resetFields();
                  closeModal();
                } catch (error) {
                  console.error("Error changing password:", error);
                  
                  // Handle specific error cases with user-friendly messages
                  if (error.message.includes("Authentication failed") || error.message.includes("Invalid admin password") || error.message.includes("admin credentials")) {
                    // Set error on admin password field
                    changePasswordForm.setFields([
                      {
                        name: 'adminPassword',
                        errors: ['Incorrect admin password. Please verify and try again.'],
                      },
                    ]);
                    message.error("❌ Incorrect admin password. Please verify and try again.");
                  } else if (error.message.includes("User not found")) {
                    message.error("❌ User not found. The user may have been deleted by another admin.");
                  } else if (error.message.includes("Password too weak") || error.message.includes("Password requirements")) {
                    message.error("❌ Password does not meet requirements. Password must be at least 8 characters with uppercase, lowercase, digit, and special character.");
                  } else if (error.message.includes("Same password") || error.message.includes("current password")) {
                    message.error("❌ New password must be different from the current password.");
                  } else if (error.message.includes("Permission denied") || error.message.includes("403")) {
                    message.error("❌ Permission denied. You don't have sufficient privileges to change passwords.");
                  } else if (error.message.includes("Network") || error.message.includes("timeout")) {
                    message.error("❌ Network error. Please check your connection and try again.");
                  } else if (error.message.includes("Server error") || error.message.includes("500")) {
                    message.error("❌ Server error occurred. Please try again later or contact support.");
                  } else {
                    message.error(`❌ Failed to change password: ${error.message || "Unknown error occurred"}`);
                  }
                }
              }}
            >
              <Alert
                message={`Changing password for: ${modal.user.username}`}
                type="info"
                style={{ marginBottom: "16px" }}
              />
              <Form.Item
                label="New Password"
                name="password"
                rules={[
                  { validator: validatePassword },
                ]}
                help={
                  <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.password !== currentValues.password}>
                    {({ getFieldValue }) => (
                      <PasswordRequirements password={getFieldValue("password") || ""} />
                    )}
                  </Form.Item>
                }
              >
                <Input.Password />
              </Form.Item>
              <Form.Item
                label="Confirm New Password"
                name="confirmPassword"
                dependencies={["password"]}
                rules={[
                  { required: true, message: "Please confirm the password!" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue("password") === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject("The two passwords do not match!");
                    },
                  }),
                ]}
              >
                <Input.Password />
              </Form.Item>
              <Form.Item
                label="Admin Password"
                name="adminPassword"
                rules={[
                  { required: true, message: "Please input admin password!" },
                ]}
              >
                <Input.Password 
                  placeholder="Enter your admin password to confirm"
                  onChange={() => {
                    // Clear error when user starts typing
                    changePasswordForm.setFields([
                      {
                        name: 'adminPassword',
                        errors: undefined,
                      },
                    ]);
                  }}
                />
              </Form.Item>
              <Form.Item>
                <Space>
                  <Button type="primary" htmlType="submit" loading={loading}>
                    Change Password
                  </Button>
                  <Button onClick={() => {
                    changePasswordForm.resetFields();
                    closeModal();
                  }}>Cancel</Button>
                </Space>
              </Form.Item>
            </Form>
          )}
        </Modal>

        {/* Delete User Modal */}
        <Modal
          title="Delete User"
          open={modal.open && modal.type === "delete"}
          onCancel={() => {
            deleteUserForm.resetFields();
            closeModal();
          }}
          footer={null}
          width="90%"
          style={{ maxWidth: "400px" }}
          centered
        >
          {modal.user && (
            <div>
              <Alert
                message="Warning"
                description={`Are you sure you want to delete user "${modal.user.username}"? This action cannot be undone.`}
                type="warning"
                showIcon
                style={{ marginBottom: "16px" }}
              />
              <Form
                layout="vertical"
                form={deleteUserForm}
                onFinish={async (values) => {
                  await handleDeleteConfirm(modal.user, values.adminPassword);
                }}
              >
                <Form.Item
                  label="Admin Password"
                  name="adminPassword"
                  rules={[
                    { required: true, message: "Please input admin password!" },
                  ]}
                >
                  <Input.Password 
                    placeholder="Enter your admin password to confirm deletion"
                    onChange={() => {
                      // Clear error when user starts typing
                      deleteUserForm.setFields([
                        {
                          name: 'adminPassword',
                          errors: undefined,
                        },
                      ]);
                    }}
                  />
                </Form.Item>
                <Form.Item>
                  <Space>
                    <Button 
                      type="primary" 
                      danger 
                      htmlType="submit" 
                      loading={loading}
                      icon={<DeleteOutlined />}
                    >
                      Delete User
                    </Button>
                    <Button onClick={() => {
                      deleteUserForm.resetFields();
                      closeModal();
                    }}>Cancel</Button>
                  </Space>
                </Form.Item>
              </Form>
            </div>
          )}
        </Modal>

        {/* Delete Audit Logs by Date Range Modal */}
        <Modal
          title="Delete Audit Logs - Security Confirmation Required"
          open={deleteLogsModalVisible}
          onCancel={() => {
            setDeleteLogsModalVisible(false);
            setDeleteLogsPassword('');
            setDeleteLogsError('');
          }}
          footer={[
            <Button 
              key="cancel" 
              onClick={() => {
                setDeleteLogsModalVisible(false);
                setDeleteLogsPassword('');
                setDeleteLogsError('');
              }} 
              disabled={deletingLogs}
            >
              Cancel
            </Button>,
            <Button 
              key="delete" 
              type="primary" 
              danger 
              onClick={confirmDeleteLogs}
              loading={deletingLogs}
              icon={<DeleteOutlined />}
            >
              {deletingLogs ? 'Deleting...' : 'Yes, Delete Logs'}
            </Button>
          ]}
          width={600}
          closable={!deletingLogs}
          maskClosable={!deletingLogs}
        >
          {auditLogDateRange && auditLogDateRange[0] && auditLogDateRange[1] && (
            <div>
              <Alert
                message="Security Confirmation Required"
                description="As a security measure, please confirm your admin password to authorize this deletion."
                type="warning"
                showIcon
                style={{ marginBottom: '20px' }}
              />
              
              <p><strong>Are you sure you want to delete all audit logs in this date range?</strong></p>
              <div style={{ 
                backgroundColor: '#f5f5f5', 
                padding: '12px', 
                borderRadius: '6px',
                marginTop: '12px',
                marginBottom: '20px'
              }}>
                <strong>Date Range:</strong><br/>
                From: {auditLogDateRange[0].format('YYYY-MM-DD')}<br/>
                To: {auditLogDateRange[1].format('YYYY-MM-DD')}
              </div>

              <Form.Item
                label="Your Admin Password (Confirmation)"
                required
                help="Enter your current admin password to confirm this deletion"
              >
                <Input.Password
                  placeholder="Enter your admin password"
                  value={deleteLogsPassword}
                  onChange={(e) => setDeleteLogsPassword(e.target.value)}
                  size="large"
                  disabled={deletingLogs}
                  onPressEnter={confirmDeleteLogs}
                />
              </Form.Item>

              {deleteLogsError && (
                <Alert
                  message="Delete Failed"
                  description={deleteLogsError}
                  type="error"
                  showIcon
                  style={{ marginTop: '12px' }}
                />
              )}
              
              <p style={{ color: '#ff4d4f', marginTop: '16px', marginBottom: 0 }}>
                ⚠️ <strong>Warning:</strong> This action cannot be undone. All audit logs within the specified date range will be permanently removed.
              </p>
            </div>
          )}
        </Modal>

        {/* Delete Login Attempts by Date Range Modal */}
        <Modal
          title="Delete Login Attempts - Security Confirmation Required"
          open={deleteLoginAttemptsModalVisible}
          onCancel={() => {
            setDeleteLoginAttemptsModalVisible(false);
            setDeleteLoginAttemptsPassword('');
            setDeleteLoginAttemptsError('');
          }}
          footer={[
            <Button 
              key="cancel" 
              onClick={() => {
                setDeleteLoginAttemptsModalVisible(false);
                setDeleteLoginAttemptsPassword('');
                setDeleteLoginAttemptsError('');
              }} 
              disabled={deletingLoginAttempts}
            >
              Cancel
            </Button>,
            <Button 
              key="delete" 
              type="primary" 
              danger 
              onClick={confirmDeleteLoginAttempts}
              loading={deletingLoginAttempts}
              icon={<DeleteOutlined />}
            >
              {deletingLoginAttempts ? 'Deleting...' : 'Yes, Delete Attempts'}
            </Button>
          ]}
          width={600}
          closable={!deletingLoginAttempts}
          maskClosable={!deletingLoginAttempts}
        >
          {loginAttemptsDateRange && loginAttemptsDateRange[0] && loginAttemptsDateRange[1] && (
            <div>
              <Alert
                message="Security Confirmation Required"
                description="As a security measure, please confirm your admin password to authorize this deletion."
                type="warning"
                showIcon
                style={{ marginBottom: '20px' }}
              />
              <p><strong>Are you sure you want to delete all login attempts in this date range?</strong></p>
              <div style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '6px', marginTop: '12px', marginBottom: '20px' }}>
                <strong>Date Range:</strong><br/>
                From: {loginAttemptsDateRange[0].format('YYYY-MM-DD')}<br/>
                To: {loginAttemptsDateRange[1].format('YYYY-MM-DD')}
              </div>
              <Form.Item
                label="Your Admin Password (Confirmation)"
                required
                help="Enter your current admin password to confirm this deletion"
              >
                <Input.Password
                  value={deleteLoginAttemptsPassword}
                  onChange={(e) => {
                    setDeleteLoginAttemptsPassword(e.target.value);
                    setDeleteLoginAttemptsError('');
                  }}
                  placeholder="Enter your admin password to confirm deletion"
                />
              </Form.Item>
              {deleteLoginAttemptsError && (
                <Alert
                  message={deleteLoginAttemptsError}
                  type="error"
                  showIcon
                  style={{ marginTop: '12px' }}
                />
              )}
              <Alert
                message="⚠️ Warning"
                description="This action cannot be undone. All login attempts within the specified date range will be permanently removed."
                type="error"
                showIcon
                style={{ marginTop: '20px' }}
              />
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
};

export default UserManagement;