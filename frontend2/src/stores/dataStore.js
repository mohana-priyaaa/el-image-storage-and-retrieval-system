import { create } from 'zustand'
import axios from 'axios'

// API Base URL
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useDataStore = create((set, get) => ({
  searchResults: [],
  reports: [],
  storageInfo: null,
  loading: false,
  error: null,

  // Dashboard data
  userActivity: [],
  dashboardStats: {
    totalSearches: 0,
    totalDownloads: 0,
    totalReports: 0,
    avgResponseTime: 0,
    lastActivity: null,
    totalMachines: 0,
    onlineMachines: 0,
    offlineMachines: 0,
    storageUsed: '2.4',
    storageTotal: '10.0',
    storageAvailable: '7.6',
    storagePercent: 24,
    totalFiles: '1.2M'
  },
  recentSearches: [],
  recentDownloads: [],
  
  // User activity tracking
  currentSessionId: null,

  // Search EL Images
  searchELImages: async (searchParams) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/search/el-images`, { params: searchParams })
      set({ searchResults: response.data, loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to search EL images'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Search IVC Files
  searchIVCFiles: async (searchParams) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/search/ivc-files`, { params: searchParams })
      set({ searchResults: response.data, loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to search IVC files'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Search RFID
  searchRFID: async (searchParams) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/search/rfid`, { params: searchParams })
      set({ searchResults: response.data, loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to search RFID'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Fetch reports
  fetchReports: async (reportType) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/reports/${reportType}`)
      set({ reports: response.data, loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch reports'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Fetch storage information
  fetchStorageInfo: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/storage/info`)
      set({ storageInfo: response.data, loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch storage info'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // MBD Data Management
  manageMBDData: async (action, data) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.post(`${API_BASE_URL}/api/mbd-data/${action}`, data)
      set({ loading: false })
      return { success: true, data: response.data }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to manage MBD data'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Download MDB Data
  downloadMDBData: async (params) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/mdb-data/download`, {
        params,
        responseType: 'blob'
      })
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `mdb-data-${Date.now()}.zip`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      
      set({ loading: false })
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to download MDB data'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Clear search results
  clearSearchResults: () => set({ searchResults: [] }),

  // Clear error
  clearError: () => set({ error: null }),

  // Activity tracking methods
  addSearchActivity: (searchData) => {
    const activity = {
      id: Date.now(),
      type: 'search',
      searchType: searchData.type,
      query: searchData.query,
      results: searchData.results,
      timestamp: new Date().toISOString(),
      status: 'completed'
    }
    
    set((state) => ({
      userActivity: [activity, ...state.userActivity.slice(0, 49)], // Keep last 50 activities
      recentSearches: [activity, ...state.recentSearches.slice(0, 9)], // Keep last 10 searches
      dashboardStats: {
        ...state.dashboardStats,
        totalSearches: state.dashboardStats.totalSearches + 1,
        lastActivity: new Date().toISOString()
      }
    }))
  },

  addDownloadActivity: (downloadData) => {
    const activity = {
      id: Date.now(),
      type: 'download',
      fileName: downloadData.fileName,
      fileSize: downloadData.fileSize,
      timestamp: new Date().toISOString(),
      status: 'completed'
    }
    
    set((state) => ({
      userActivity: [activity, ...state.userActivity.slice(0, 49)],
      recentDownloads: [activity, ...state.recentDownloads.slice(0, 9)],
      dashboardStats: {
        ...state.dashboardStats,
        totalDownloads: state.dashboardStats.totalDownloads + 1,
        lastActivity: new Date().toISOString()
      }
    }))
  },

  addReportActivity: (reportData) => {
    const activity = {
      id: Date.now(),
      type: 'report',
      reportType: reportData.type,
      timestamp: new Date().toISOString(),
      status: 'completed'
    }
    
    set((state) => ({
      userActivity: [activity, ...state.userActivity.slice(0, 49)],
      dashboardStats: {
        ...state.dashboardStats,
        totalReports: state.dashboardStats.totalReports + 1,
        lastActivity: new Date().toISOString()
      }
    }))
  },

  // Fetch dashboard data
  fetchDashboardData: async () => {
    set({ loading: true, error: null })
    try {
      // Fetch sync status for all types
      const [elStatus, rfidStatus, ivcStatus] = await Promise.all([
        axios.get(`${API_BASE_URL}/machine-sync-status/el/`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE_URL}/machine-sync-status/rfid/`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE_URL}/machine-sync-status/ivc/`).catch(() => ({ data: [] }))
      ])

      const totalMachines = elStatus.data.length + rfidStatus.data.length + ivcStatus.data.length
      const onlineMachines = [...elStatus.data, ...rfidStatus.data, ...ivcStatus.data]
        .filter(machine => {
          if (!machine.cycle_end_time) return false
          const lastSync = new Date(machine.cycle_end_time)
          const now = new Date()
          const diffHours = (now - lastSync) / (1000 * 60 * 60)
          return diffHours < 24 // Consider online if synced within 24 hours
        }).length

      // Fetch storage information (mock data for now - can be replaced with actual API)
      const storageData = {
        storageUsed: '2.4',
        storageTotal: '10.0',
        storageAvailable: '7.6',
        storagePercent: 24,
        totalFiles: '1.2M'
      }

      set({
        dashboardStats: {
          ...get().dashboardStats,
          totalMachines,
          onlineMachines,
          offlineMachines: totalMachines - onlineMachines,
          ...storageData
        },
        loading: false
      })
      
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch dashboard data'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Get activity chart data
  getActivityChartData: () => {
    const { userActivity } = get()
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() - i)
      return date.toISOString().split('T')[0]
    }).reverse()

    const searchesByDay = last7Days.map(date => {
      const dayStart = new Date(date + 'T00:00:00')
      const dayEnd = new Date(date + 'T23:59:59')
      
      return userActivity.filter(activity => {
        const activityDate = new Date(activity.timestamp)
        return activity.type === 'search' && activityDate >= dayStart && activityDate <= dayEnd
      }).length
    })

    const downloadsByDay = last7Days.map(date => {
      const dayStart = new Date(date + 'T00:00:00')
      const dayEnd = new Date(date + 'T23:59:59')
      
      return userActivity.filter(activity => {
        const activityDate = new Date(activity.timestamp)
        return activity.type === 'download' && activityDate >= dayStart && activityDate <= dayEnd
      }).length
    })

    return {
      labels: last7Days.map(date => new Date(date).toLocaleDateString('en-US', { weekday: 'short' })),
      searches: searchesByDay,
      downloads: downloadsByDay
    }
  },

  // Initialize session for activity tracking
  initializeSession: async () => {
    try {
      console.log('initializeSession called')
      
      // Check if user is authenticated by checking for auth token
      const token = localStorage.getItem('auth-storage')
      console.log('Auth token found:', !!token)
      
      if (!token) {
        console.log('No auth token found, skipping session initialization')
        return null
      }

      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      console.log('Generated session ID:', sessionId)
      set({ currentSessionId: sessionId })
      
      // Create session in backend
      console.log('Creating session in backend...')
      await axios.post(`${API_BASE_URL}/api/user-activity/create-session`, {
        session_id: sessionId
      })
      
      console.log('Session created successfully:', sessionId)
      return sessionId
    } catch (error) {
      console.error('Failed to initialize session:', error)
      // Don't throw error, just return null to allow app to continue
      return null
    }
  },

  // Track user activity with backend
  trackActivity: async (activityData) => {
    try {
      const { currentSessionId } = get()
      
      console.log('trackActivity called with:', activityData)
      console.log('currentSessionId:', currentSessionId)
      
      // Skip tracking if no session ID (user not authenticated)
      if (!currentSessionId) {
        console.log('No session ID, attempting to initialize session...')
        // Try to initialize session
        const newSessionId = await get().initializeSession()
        if (!newSessionId) {
          console.log('Failed to initialize session, skipping activity tracking')
          return { success: true }
        }
        console.log('Session initialized, proceeding with tracking')
      }
      
      const startTime = Date.now()
      
      // Track in backend
      await axios.post(`${API_BASE_URL}/api/user-activity/track-activity`, {
        activity_type: activityData.type,
        search_type: activityData.searchType,
        query: activityData.query,
        extracted_ids: activityData.extractedIds,
        results_count: activityData.results,
        response_time: (Date.now() - startTime) / 1000,
        session_id: currentSessionId
      })
      
      // Update local state
      const activity = {
        id: Date.now(),
        type: activityData.type,
        searchType: activityData.searchType,
        query: activityData.query,
        extractedIds: activityData.extractedIds,
        results: activityData.results,
        timestamp: new Date().toISOString(),
        status: 'completed'
      }
      
      set((state) => ({
        userActivity: [activity, ...state.userActivity.slice(0, 49)],
        recentSearches: activityData.type === 'search' ? [activity, ...state.recentSearches.slice(0, 9)] : state.recentSearches,
        dashboardStats: {
          ...state.dashboardStats,
          totalSearches: activityData.type === 'search' ? state.dashboardStats.totalSearches + 1 : state.dashboardStats.totalSearches,
          totalDownloads: activityData.type === 'download' ? state.dashboardStats.totalDownloads + 1 : state.dashboardStats.totalDownloads,
          lastActivity: new Date().toISOString()
        }
      }))
      
      return { success: true }
    } catch (error) {
      console.error('Failed to track activity:', error)
      return { success: false, error: error.message }
    }
  },

  // Track downloads with backend
  trackDownload: async (downloadData) => {
    try {
      const { currentSessionId } = get()
      
      console.log('trackDownload called with:', downloadData)
      console.log('currentSessionId:', currentSessionId)
      
      // Skip tracking if no session ID (user not authenticated)
      if (!currentSessionId) {
        console.log('No session ID, attempting to initialize session...')
        // Try to initialize session
        const newSessionId = await get().initializeSession()
        if (!newSessionId) {
          console.log('Failed to initialize session, skipping download tracking')
          return { success: true }
        }
        console.log('Session initialized, proceeding with tracking')
      }
      
      const startTime = Date.now()
      
      // Track in backend
      await axios.post(`${API_BASE_URL}/api/user-activity/track-download`, {
        file_name: downloadData.fileName,
        file_size: downloadData.fileSize,
        search_type: downloadData.searchType,
        extracted_ids: downloadData.extractedIds,
        download_url: downloadData.downloadUrl,
        download_duration: (Date.now() - startTime) / 1000,
        session_id: currentSessionId
      })
      
      // Update local state
      const activity = {
        id: Date.now(),
        type: 'download',
        fileName: downloadData.fileName,
        fileSize: downloadData.fileSize,
        searchType: downloadData.searchType,
        extractedIds: downloadData.extractedIds,
        downloadUrl: downloadData.downloadUrl,
        timestamp: new Date().toISOString(),
        status: 'completed'
      }
      
      set((state) => ({
        userActivity: [activity, ...state.userActivity.slice(0, 49)],
        recentDownloads: [activity, ...state.recentDownloads.slice(0, 9)],
        dashboardStats: {
          ...state.dashboardStats,
          totalDownloads: state.dashboardStats.totalDownloads + 1,
          lastActivity: new Date().toISOString()
        }
      }))
      
      return { success: true }
    } catch (error) {
      console.error('Failed to track download:', error)
      return { success: false, error: error.message }
    }
  },

  // Fetch user reports
  fetchUserReport: async (userId, days = 30) => {
    try {
      // Ensure we have a valid user ID
      if (!userId) {
        console.error('No user ID provided for fetchUserReport')
        return { success: false, error: 'No user ID provided' }
      }

      // Check if axios headers are set
      const authHeader = axios.defaults.headers.common['Authorization']
      if (!authHeader) {
        console.error('No authorization header found')
        return { success: false, error: 'No authorization header' }
      }

      console.log(`Fetching user report for user ${userId} with auth header: ${authHeader ? 'Present' : 'Missing'}`)
      
      const response = await axios.get(`${API_BASE_URL}/api/user-activity/user-report/${userId}?days=${days}`)
      return { success: true, data: response.data }
    } catch (error) {
      console.error('Failed to fetch user report:', error)
      return { success: false, error: error.response?.data?.detail || error.message }
    }
  },

  // Fetch system analytics (admin only)
  fetchSystemAnalytics: async (days = 30) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/user-activity/system-analytics?days=${days}`)
      return { success: true, data: response.data }
    } catch (error) {
      console.error('Failed to fetch system analytics:', error)
      return { success: false, error: error.response?.data?.detail || error.message }
    }
  }
}))

export default useDataStore
