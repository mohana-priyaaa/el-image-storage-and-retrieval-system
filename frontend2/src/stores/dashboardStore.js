import { create } from 'zustand'
import axios from 'axios'

// API Base URL
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useDashboardStore = create((set, get) => ({
  dashboardData: null,
  machineStatus: [],
  connectivityTrends: null,
  loading: false,
  error: null,

  // Fetch dashboard summary data
  fetchDashboardSummary: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/dashboard/summary`)
      set({ dashboardData: response.data, loading: false })
      return response.data
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch dashboard data'
      })
      throw error
    }
  },

  // Fetch machine status for charts
  fetchMachineStatus: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/dashboard/machine-status`)
      set({ machineStatus: response.data, loading: false })
      return response.data
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch machine status'
      })
      throw error
    }
  },

  // Fetch connectivity trends for line chart
  fetchConnectivityTrends: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/dashboard/connectivity-trends`)
      set({ connectivityTrends: response.data, loading: false })
      return response.data
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch connectivity trends'
      })
      throw error
    }
  },

  // Refresh all dashboard data
  refreshDashboard: async () => {
    try {
      const [summaryData, statusData, trendsData] = await Promise.all([
        get().fetchDashboardSummary(),
        get().fetchMachineStatus(),
        get().fetchConnectivityTrends()
      ])
      return { summary: summaryData, status: statusData, trends: trendsData }
    } catch (error) {
      console.error('Error refreshing dashboard:', error)
      throw error
    }
  },

  // Clear dashboard cache
  clearCache: async () => {
    set({ loading: true, error: null })
    try {
      await axios.post(`${API_BASE_URL}/api/dashboard/clear-cache`)
      set({ loading: false })
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to clear cache'
      })
      throw error
    }
  },

  // Clear error
  clearError: () => set({ error: null })
}))

export default useDashboardStore
