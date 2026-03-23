import { create } from 'zustand'
import axios from 'axios'

// API Base URL
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useMDBStore = create((set, get) => ({
  // State
  machineOptions: [],
  loading: false,
  loadingOptions: false,
  error: null,
  downloadLoading: false,
  lastDownloadInfo: null,

  // Actions
  fetchMachineOptions: async () => {
    set({ loadingOptions: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/options`)
      set({ 
        machineOptions: response.data.machines || [],
        loadingOptions: false 
      })
      return { success: true, data: response.data.machines || [] }
    } catch (error) {
      set({ 
        loadingOptions: false,
        error: error.response?.data?.detail || 'Failed to load machine options'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  downloadMDBData: async (params) => {
    set({ downloadLoading: true, error: null })
    try {
      const queryParams = new URLSearchParams({
        machine_db: params.machine_db,
        start_date: params.start_date,
        end_date: params.end_date,
        output_format: 'csv'
      })
      
      // Add module_id if provided
      if (params.module_id) {
        queryParams.append('module_id', params.module_id)
      }

      const response = await axios.get(`${API_BASE_URL}/api/mdb/query?${queryParams}`, {
        responseType: 'blob'
      })

      // Parse CSV content to count rows
      const csvText = await response.data.text()
      const rows = csvText.split('\n').filter(row => row.trim() !== '')
      const rowCount = rows.length - 1 // Subtract 1 for header row

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${params.machine_db}_data_${params.start_date}_to_${params.end_date}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      const downloadInfo = {
        machine_db: params.machine_db,
        start_date: params.start_date,
        end_date: params.end_date,
        module_id: params.module_id || null,
        rowCount: rowCount,
        fileName: `${params.machine_db}_data_${params.start_date}_to_${params.end_date}${params.module_id ? `_module_${params.module_id}` : ''}.csv`,
        timestamp: new Date().toISOString()
      }

      set({ 
        downloadLoading: false,
        lastDownloadInfo: downloadInfo
      })
      
      return { success: true, data: downloadInfo }
    } catch (error) {
      let errorMessage = 'Failed to download data'
      
      if (error.response?.status === 404) {
        errorMessage = 'No data found for the selected date range'
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail
      }
      
      set({ 
        downloadLoading: false,
        error: errorMessage
      })
      return { success: false, error: errorMessage }
    }
  },

  testDatabaseConnection: async (machine_db) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/test-connection/${machine_db}`)
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({ 
        loading: false,
        error: error.response?.data?.detail || 'Failed to test connection'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  listTables: async (machine_db) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/list-tables/${machine_db}`)
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({ 
        loading: false,
        error: error.response?.data?.detail || 'Failed to list tables'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  listColumns: async (machine_db, table_name) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/list-columns/${machine_db}`, {
        params: { table_name }
      })
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({ 
        loading: false,
        error: error.response?.data?.detail || 'Failed to list columns'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  debugEnvironment: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/debug-env`)
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({ 
        loading: false,
        error: error.response?.data?.detail || 'Failed to debug environment'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  debugDatabaseConfig: async (machine_db) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb/debug-config/${machine_db}`)
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({ 
        loading: false,
        error: error.response?.data?.detail || 'Failed to debug database config'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Clear error
  clearError: () => set({ error: null }),

  // Initialize store
  initialize: async () => {
    await get().fetchMachineOptions()
  }
}))

export default useMDBStore
