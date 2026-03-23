
import { create } from "zustand";

// API Base URL
const API_BASE_URL =
  import.meta.env.VITE_BACKEND_URL || "http://172.18.7.24:8989";

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem("auth-storage")
    ? JSON.parse(localStorage.getItem("auth-storage")).state.token
    : null;
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
};

const useUserManagementStore = create((set, get) => ({
  // State
  users: [],
  roles: [],
  auditLogs: [],
  loginAttempts: [],
  stats: { total: 0, active: 0, superadmins: 0, users: 0 },
  loading: false,
  error: null,

  // Modal states
  modal: { open: false, type: "", user: null },
  viewUser: null,
  editUser: null,
  addUserModal: false,
  deleteUserId: null,

  // Search and pagination
  searchQuery: "",
  usersSearchQuery: "",
  loginAttemptsSearchQuery: "",
  userPage: 1,
  userPageSize: 10,
  auditLogPage: 1,
  auditLogPageSize: 10,
  loginAttemptsPage: 1,
  loginAttemptsPageSize: 10,

  // Tabs
  activeTab: "Users",

  // UI States
  sidebarExpanded: true,
  isMobileTabs: false,

  // Actions
  setSidebarExpanded: (expanded) => set({ sidebarExpanded: expanded }),
  setIsMobileTabs: (isMobile) => set({ isMobileTabs: isMobile }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setUsersSearchQuery: (query) => set({ usersSearchQuery: query }),
  setUserPage: (page) => set({ userPage: page }),
  setUserPageSize: (size) => set({ userPageSize: size }),
  setAuditLogPage: (page) => set({ auditLogPage: page }),
  setAuditLogPageSize: (size) => set({ auditLogPageSize: size }),
  setLoginAttemptsPage: (page) => set({ loginAttemptsPage: page }),
  setLoginAttemptsPageSize: (size) => set({ loginAttemptsPageSize: size }),
  setLoginAttemptsSearchQuery: (query) => set({ loginAttemptsSearchQuery: query }),

  // Modal actions
  openModal: (type, user = null) => set({ modal: { open: true, type, user } }),
  closeModal: () =>
    set({
      modal: { open: false, type: "", user: null },
      viewUser: null,
      editUser: null,
    }),
  setViewUser: (user) => set({ viewUser: user }),
  setEditUser: (user) => set({ editUser: user }),
  setAddUserModal: (open) => set({ addUserModal: open }),
  setDeleteUserId: (id) => set({ deleteUserId: id }),

  // API calls
  fetchUsers: async () => {
    set({ loading: true, error: null });
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/`,
        { headers }
      );
      if (!response.ok) throw new Error("Failed to fetch users");
      const data = await response.json();

      set({
        users: data,
        loading: false,
        stats: {
          total: data.length,
          active: data.filter((u) => u.is_active).length,
          superadmins: data.filter((u) => u.role_id === 1).length,
          users: data.filter((u) => u.role_id !== 1).length,
        },
      });
    } catch (error) {
      set({ loading: false, error: error.message });
    }
  },

  fetchRoles: async () => {
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/roles/`,
        { headers }
      );
      if (!response.ok) throw new Error("Failed to fetch roles");
      const data = await response.json();
      set({ roles: data });
    } catch (error) {
      set({ error: error.message });
    }
  },

  fetchAuditLogs: async (startDate = null, endDate = null) => {
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      // Build query parameters
      const params = new URLSearchParams();
      if (startDate) {
        params.append('start_date', startDate);
      }
      if (endDate) {
        params.append('end_date', endDate);
      }

      const url = `${API_BASE_URL}/api/usermanagement/audit-logs/${params.toString() ? '?' + params.toString() : ''}`;
      console.log('Fetching audit logs from URL:', url);
      console.log('Date params:', { startDate, endDate });
      const response = await fetch(url, { headers });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to fetch audit logs:', errorText);
        throw new Error("Failed to fetch audit logs");
      }
      const data = await response.json();
      console.log('Received audit logs:', data.length, 'items');
      set({ auditLogs: data });
    } catch (error) {
      set({ error: error.message });
    }
  },

  fetchLoginAttempts: async (startDate = null, endDate = null, username = null) => {
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      // Build query parameters
      const params = new URLSearchParams();
      if (startDate) {
        params.append('start_date', startDate);
      }
      if (endDate) {
        params.append('end_date', endDate);
      }
      if (username) {
        params.append('username', username);
      }

      const url = `${API_BASE_URL}/api/usermanagement/login-attempts/${params.toString() ? '?' + params.toString() : ''}`;
      const response = await fetch(url, { headers });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to fetch login attempts:', errorText);
        throw new Error("Failed to fetch login attempts");
      }
      const data = await response.json();
      set({ loginAttempts: data });
    } catch (error) {
      set({ error: error.message });
    }
  },

  deleteLoginAttemptsByDateRange: async (startDate, endDate, adminPassword) => {
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const response = await fetch(`${API_BASE_URL}/api/usermanagement/login-attempts/`, {
        method: 'DELETE',
        headers: headers,
        body: JSON.stringify({
          start_date: startDate,
          end_date: endDate,
          adminPassword: adminPassword,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to delete login attempts");
      }

      const result = await response.json();
      return { success: true, data: result };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  deleteAuditLogsByDateRange: async (startDate, endDate, adminPassword) => {
    try {
      const token = localStorage.getItem("auth-storage")
        ? JSON.parse(localStorage.getItem("auth-storage")).state.token
        : null;
      const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const response = await fetch(`${API_BASE_URL}/api/usermanagement/audit-logs/`, {
        method: 'DELETE',
        headers: headers,
        body: JSON.stringify({
          adminPassword: adminPassword,
          start_date: startDate,
          end_date: endDate
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || "Failed to delete audit logs");
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      set({ error: error.message });
      return { success: false, error: error.message };
    }
  },

  fetchUserById: async (id) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/${id}`,
        {
          headers: getAuthHeaders(),
        }
      );
      if (!response.ok) throw new Error("Failed to fetch user");
      const data = await response.json();
      return data;
    } catch (error) {
      set({ error: error.message });
      return null;
    }
  },

  addUser: async (userData) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
            "X-User-Id": 1,
          },
          body: JSON.stringify(userData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.log("Add user error response:", response.status, errorData);
        throw new Error(errorData.detail || "Failed to add user");
      }

      const newUser = await response.json();
      set((state) => ({
        users: [...state.users, newUser],
        loading: false,
      }));

      get().updateStats();
      return { success: true };
    } catch (error) {
      set({ loading: false, error: error.message });
      throw error;
    }
  },

  updateUser: async (id, userData, adminPassword) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/${id}`,
        {
          method: "PUT",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
            "X-User-Id": 1,
          },
          body: JSON.stringify({
            username: userData.username,
            email: userData.email,
            phone: userData.phone,
            role_id: userData.role_id,
            adminPassword: adminPassword,
          }),
        }
      );

      if (!response.ok) {
        let errorMessage = "Failed to update user.";
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch (e) {
          // If response is not JSON, use status text
          errorMessage = response.statusText || errorMessage;
        }
        throw new Error(errorMessage);
      }

      const updatedUser = await response.json();
      set((state) => ({
        users: state.users.map((u) =>
          u.id === updatedUser.id ? updatedUser : u
        ),
        loading: false,
      }));

      get().updateStats();
      return { success: true };
    } catch (error) {
      set({ loading: false, error: error.message });
      throw error;
    }
  },

  deleteUser: async (id, adminPassword) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/${id}`,
        {
          method: "DELETE",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
            "X-User-Id": 1,
          },
          body: JSON.stringify({
            adminPassword: adminPassword,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log("Delete user error response:", response.status, errorData);
        throw new Error(
          errorData.detail || errorData.message || "Failed to delete user."
        );
      }

      set((state) => ({
        users: state.users.filter((u) => u.id !== id),
        loading: false,
      }));

      get().updateStats();
      return { success: true };
    } catch (error) {
      set({ loading: false, error: error.message });
      throw error;
    }
  },

  changePassword: async (userId, newPassword, adminPassword) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usermanagement/users/${userId}/password`,
        {
          method: "PATCH",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
            "X-User-Id": 1,
          },
          body: JSON.stringify({
            password: newPassword,
            adminPassword: adminPassword,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log(
          "Password change error response:",
          response.status,
          errorData
        );
        throw new Error(
          errorData.detail || errorData.message || "Failed to change password."
        );
      }

      set({ loading: false });
      return { success: true };
    } catch (error) {
      set({ loading: false, error: error.message });
      throw error;
    }
  },

  // Utility functions
  updateStats: () => {
    const { users } = get();
    set({
      stats: {
        total: users.length,
        active: users.filter((u) => u.is_active).length,
        superadmins: users.filter((u) => u.role_id === 1).length,
        users: users.filter((u) => u.role_id !== 1).length,
      },
    });
  },

  getFilteredUsers: () => {
    const { users, usersSearchQuery, roles } = get();
    if (!usersSearchQuery.trim()) return users;

    const q = usersSearchQuery.toLowerCase();
    return users.filter((user) => {
      const roleName = roles.find((r) => r.id === user.role_id)?.name || "";
      return (
        user.username.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        roleName.toLowerCase().includes(q)
      );
    });
  },

  getFilteredAuditLogs: () => {
    const { auditLogs, searchQuery, users } = get();
    
    // Sort audit logs by timestamp in descending order (newest first)
    const sortedLogs = [...auditLogs].sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    );
    
    if (!searchQuery.trim()) return sortedLogs;

    const q = searchQuery.toLowerCase();
    return sortedLogs.filter((log) => {
      const user = users.find((u) => u.id === log.user_id);
      return (
        (user?.username?.toLowerCase() || "").includes(q) ||
        (log.action?.toLowerCase() || "").includes(q) ||
        (log.details?.toLowerCase() || "").includes(q)
      );
    });
  },

  getPaginatedUsers: () => {
    const { userPage, userPageSize } = get();
    const filteredUsers = get().getFilteredUsers();
    const start = (userPage - 1) * userPageSize;
    const end = start + userPageSize;
    return {
      users: filteredUsers.slice(start, end),
      total: filteredUsers.length,
      start: start + 1,
      end: Math.min(end, filteredUsers.length),
    };
  },

  getPaginatedAuditLogs: () => {
    const { auditLogPage, auditLogPageSize } = get();
    const filteredLogs = get().getFilteredAuditLogs();
    const start = (auditLogPage - 1) * auditLogPageSize;
    const end = start + auditLogPageSize;
    return {
      logs: filteredLogs.slice(start, end),
      total: filteredLogs.length,
      start: start + 1,
      end: Math.min(end, filteredLogs.length),
    };
  },

  getFilteredLoginAttempts: () => {
    const { loginAttempts, loginAttemptsSearchQuery } = get();
    
    // Sort login attempts by timestamp in descending order (newest first)
    const sortedAttempts = [...loginAttempts].sort((a, b) => 
      new Date(b.attempted_at) - new Date(a.attempted_at)
    );
    
    if (!loginAttemptsSearchQuery.trim()) return sortedAttempts;

    const q = loginAttemptsSearchQuery.toLowerCase();
    return sortedAttempts.filter((attempt) => {
      return (
        (attempt.username?.toLowerCase() || "").includes(q) ||
        (attempt.ip_address?.toLowerCase() || "").includes(q) ||
        (attempt.failure_reason?.toLowerCase() || "").includes(q)
      );
    });
  },

  getPaginatedLoginAttempts: () => {
    const { loginAttemptsPage, loginAttemptsPageSize } = get();
    const filteredAttempts = get().getFilteredLoginAttempts();
    const start = (loginAttemptsPage - 1) * loginAttemptsPageSize;
    const end = start + loginAttemptsPageSize;
    return {
      attempts: filteredAttempts.slice(start, end),
      total: filteredAttempts.length,
      start: start + 1,
      end: Math.min(end, filteredAttempts.length),
    };
  },

  // Initialize data
  initialize: async () => {
    await Promise.all([
      get().fetchUsers(),
      get().fetchRoles(),
      get().fetchAuditLogs(),
    ]);
  },

  // Clear error
  clearError: () => set({ error: null }),

  // Utility functions for UI
  getAvatarColor: (username) => {
    if (!username) return "#E5E7EB";

    const hash = username.split("").reduce((acc, char) => {
      return char.charCodeAt(0) + ((acc << 5) - acc);
    }, 0);

    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 70%, 75%)`;
  },

  getActionBadgeClass: (action) => {
    const actionMap = {
      create: "success",
      update: "info",
      delete: "danger",
      login: "success",
      logout: "secondary",
      failed_login: "danger",
    };

    const normalizedAction = action.toLowerCase();
    return actionMap[normalizedAction] || "secondary";
  },

  // Tab constants
  TABS: ["Users", "Roles & Permissions", "Audit Log"],
}));

export default useUserManagementStore;
