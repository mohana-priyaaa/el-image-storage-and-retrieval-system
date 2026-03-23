import { create } from 'zustand'

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const MACHINE_TYPES = [
  { key: 'el', label: 'EL', endpoint: '/api/machinestatus/el' },
  { key: 'rfid', label: 'RFID', endpoint: '/api/machinestatus/rfid' },
  { key: 'ivc', label: 'IVC', endpoint: '/api/machinestatus/ivc' },
]

const useMachineStatusStore = create((set, get) => ({
  // State
  activeTab: 'el',
  machines: [],
  summary: null,
  connections: [],
  copyStatuses: [],
  loading: false,
  summaryLoading: false,
  refreshing: false,
  copying: {},
  copyAllState: { is_active: false, last_triggered: null, next_scheduled_time: null },
  logs: [],
  logsLoading: false,
  logsOpen: false,
  logsSearchQuery: '',
  logsDateFilter: null,
  logsMaximized: false,
  historyModalOpen: false,
  historyLogs: [],
  historyLoading: false,
  historyMachine: null,
  historyDateFilter: null,
  historyMaximized: false,
  sidebarExpanded: true,
  
  // Admin password modal for delete operations
  deleteModalOpen: false,
  adminPassword: '',
  deleteError: '',
  deleting: false,
  
  // Copy result dialog
  copyResultDialogOpen: false,
  copyResult: null,
  copyLoading: false,

  // Notification state
  notifications: [],
  unreadNotifications: 0,
  
  // Cache and optimization states
  cache: {
    machines: {},
    summary: {},
    connections: {},
    copyStatuses: {},
    copyAllState: {}
  },
  lastFetchTime: {},
  isInitialized: false,
  pendingRequests: new Set(),
  
  // Helper functions for optimization
  isDataStale: (tab, dataType, maxAge = 30000) => { // 30 seconds default
    const { lastFetchTime, cache } = get()
    const key = `${tab}_${dataType}`
    const lastFetch = lastFetchTime[key]
    if (!lastFetch) return true
    return Date.now() - lastFetch > maxAge
  },

  getCachedData: (tab, dataType) => {
    const { cache } = get()
    return cache[dataType]?.[tab] || null
  },

  setCachedData: (tab, dataType, data) => {
    const { cache, lastFetchTime } = get()
    const key = `${tab}_${dataType}`
    set({
      cache: {
        ...cache,
        [dataType]: {
          ...cache[dataType],
          [tab]: data
        }
      },
      lastFetchTime: {
        ...lastFetchTime,
        [key]: Date.now()
      }
    })
  },

  isRequestPending: (tab, dataType) => {
    const { pendingRequests } = get()
    return pendingRequests.has(`${tab}_${dataType}`)
  },

  setRequestPending: (tab, dataType, pending) => {
    const { pendingRequests } = get()
    const key = `${tab}_${dataType}`
    const newPendingRequests = new Set(pendingRequests)
    if (pending) {
      newPendingRequests.add(key)
    } else {
      newPendingRequests.delete(key)
    }
    set({ pendingRequests: newPendingRequests })
  },

  // Actions
  setActiveTab: (tab) => {
    const { activeTab } = get()
    if (activeTab === tab) return // Prevent unnecessary updates
    
    set({ activeTab: tab })
    
    // Only fetch if data is stale or not cached
    const { isDataStale, getCachedData } = get()
    const needsFetch = ['machines', 'summary', 'connections', 'copyStatuses', 'copyAllState']
      .some(dataType => isDataStale(tab, dataType) || !getCachedData(tab, dataType))
    
    if (needsFetch) {
      get().fetchAllData()
    } else {
      // Load from cache
      get().loadFromCache(tab)
    }
  },
  
  setSidebarExpanded: (expanded) => set({ sidebarExpanded: expanded }),
  
  // Load data from cache
  loadFromCache: (tab) => {
    const { getCachedData } = get()
    set({
      machines: getCachedData(tab, 'machines') || [],
      summary: getCachedData(tab, 'summary') || null,
      connections: getCachedData(tab, 'connections') || [],
      copyStatuses: getCachedData(tab, 'copyStatuses') || [],
      copyAllState: getCachedData(tab, 'copyAllState') || { is_active: false, last_triggered: null }
    })
  },
  
  // Fetch summary data
  fetchSummary: async (forceRefresh = false) => {
    const { activeTab, isDataStale, getCachedData, setCachedData, isRequestPending, setRequestPending } = get()
    
    // Check if request is already pending
    if (isRequestPending(activeTab, 'summary')) {
      return
    }
    
    // Check cache first
    if (!forceRefresh && !isDataStale(activeTab, 'summary', 30000)) {
      const cachedData = getCachedData(activeTab, 'summary')
      if (cachedData) {
        set({ summary: cachedData })
        return
      }
    }
    
    setRequestPending(activeTab, 'summary', true)
    set({ summaryLoading: true })
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/summary/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        set({ summary: data })
        setCachedData(activeTab, 'summary', data)
      }
    } catch (error) {
      console.error('Error fetching summary:', error)
    } finally {
      set({ summaryLoading: false })
      setRequestPending(activeTab, 'summary', false)
    }
  },
  
  // Fetch machines
  fetchMachines: async (forceRefresh = false) => {
    const { activeTab, isDataStale, getCachedData, setCachedData, isRequestPending, setRequestPending } = get()
    
    if (isRequestPending(activeTab, 'machines')) return
    
    if (!forceRefresh && !isDataStale(activeTab, 'machines', 30000)) { // 30 seconds cache
      const cachedData = getCachedData(activeTab, 'machines')
      if (cachedData) {
        set({ machines: cachedData })
        return
      }
    }
    
    setRequestPending(activeTab, 'machines', true)
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        set({ machines: data })
        setCachedData(activeTab, 'machines', data)
      }
    } catch (error) {
      console.error('Error fetching machines:', error)
      set({ machines: [] })
    } finally {
      setRequestPending(activeTab, 'machines', false)
    }
  },
  
  // Fetch connections
  fetchConnections: async (forceRefresh = false) => {
    const { activeTab, isDataStale, getCachedData, setCachedData, isRequestPending, setRequestPending } = get()
    
    if (isRequestPending(activeTab, 'connections')) return
    
    if (!forceRefresh && !isDataStale(activeTab, 'connections', 15000)) { // 15 seconds cache
      const cachedData = getCachedData(activeTab, 'connections')
      if (cachedData) {
        set({ connections: cachedData })
        return
      }
    }
    
    setRequestPending(activeTab, 'connections', true)
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/check-connection/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        set({ connections: data })
        setCachedData(activeTab, 'connections', data)
      }
    } catch (error) {
      console.error('Error fetching connections:', error)
      set({ connections: [] })
    } finally {
      setRequestPending(activeTab, 'connections', false)
    }
  },
  
  // Fetch copy statuses
  fetchCopyStatuses: async (forceRefresh = false) => {
    const { activeTab, isDataStale, getCachedData, setCachedData, isRequestPending, setRequestPending } = get()
    
    if (isRequestPending(activeTab, 'copyStatuses')) return
    
    if (!forceRefresh && !isDataStale(activeTab, 'copyStatuses', 30000)) { // 30 seconds cache
      const cachedData = getCachedData(activeTab, 'copyStatuses')
      if (cachedData) {
        set({ copyStatuses: cachedData })
        return
      }
    }
    
    setRequestPending(activeTab, 'copyStatuses', true)
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        // Ensure all numeric fields have default values
        const processedData = data.map(status => ({
          ...status,
          new_ids_to_copy: status.new_ids_to_copy ?? 0,
          newly_copied_ids: status.newly_copied_ids ?? 0,
          total_unique_ids: status.total_unique_ids ?? 0,
          already_copied_ids: status.already_copied_ids ?? 0,
          total_files_in_source: status.total_files_in_source ?? 0,
          valid_ids_copied: status.valid_ids_copied ?? 0,
          failed_count: status.failed_count ?? 0,
          total_ids_found: status.total_ids_found ?? 0
        }))
        set({ copyStatuses: processedData })
        setCachedData(activeTab, 'copyStatuses', processedData)
      }
    } catch (error) {
      console.error('Error fetching copy statuses:', error)
      set({ copyStatuses: [] })
    } finally {
      setRequestPending(activeTab, 'copyStatuses', false)
    }
  },
  
  // Fetch copy all state
  fetchCopyAllState: async (forceRefresh = false) => {
    const { activeTab, isDataStale, getCachedData, setCachedData, isRequestPending, setRequestPending } = get()
    
    if (isRequestPending(activeTab, 'copyAllState')) return
    
    if (!forceRefresh && !isDataStale(activeTab, 'copyAllState', 10000)) { // 10 seconds cache
      const cachedData = getCachedData(activeTab, 'copyAllState')
      if (cachedData) {
        set({ copyAllState: cachedData })
        get().calculateCountdown()
        return
      }
    }
    
    setRequestPending(activeTab, 'copyAllState', true)
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/scheduler/status/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        console.log('Scheduler status data:', data) // Debug log
        const copyAllState = { 
          is_active: data.is_active, 
          last_triggered: data.last_triggered,
          next_scheduled_time: data.job_info?.next_run_time || null
        }
        console.log('CopyAllState:', copyAllState) // Debug log
        set({ copyAllState })
        setCachedData(activeTab, 'copyAllState', copyAllState)
        get().calculateCountdown()
      }
    } catch (error) {
      console.error('Error fetching copy all state:', error)
    } finally {
      setRequestPending(activeTab, 'copyAllState', false)
    }
  },
  
  // Fetch all data
  fetchAllData: async (forceRefresh = false) => {
    const { isInitialized, activeTab, getCachedData } = get()
    
    // Never show blocking loading - always just show refreshing indicator
    // Load from cache first if available and not forcing refresh
    if (!forceRefresh && isInitialized) {
      const hasAllCachedData = ['machines', 'summary', 'connections', 'copyStatuses', 'copyAllState']
        .every(dataType => getCachedData(activeTab, dataType))
      
      if (hasAllCachedData) {
        // Load cached data immediately before fetching
        get().loadFromCache(activeTab)
      } else {
        // Load partial cached data if available
        const cachedMachines = getCachedData(activeTab, 'machines')
        const cachedSummary = getCachedData(activeTab, 'summary')
        const cachedConnections = getCachedData(activeTab, 'connections')
        const cachedCopyStatuses = getCachedData(activeTab, 'copyStatuses')
        const cachedCopyAllState = getCachedData(activeTab, 'copyAllState')
        
        if (cachedMachines || cachedSummary || cachedConnections || cachedCopyStatuses || cachedCopyAllState) {
          set({
            machines: cachedMachines || [],
            summary: cachedSummary || null,
            connections: cachedConnections || [],
            copyStatuses: cachedCopyStatuses || [],
            copyAllState: cachedCopyAllState || { is_active: false, last_triggered: null }
          })
        }
      }
    }
    
    // Set refreshing indicator (non-blocking)
    set({ refreshing: true, loading: false })
    
    try {
      
      // Fetch only what's needed
      const fetchPromises = []
      const { isDataStale } = get()
      
      if (forceRefresh || isDataStale(activeTab, 'summary', 30000) || !getCachedData(activeTab, 'summary')) {
        fetchPromises.push(get().fetchSummary(forceRefresh))
      }
      
      if (forceRefresh || isDataStale(activeTab, 'machines', 30000) || !getCachedData(activeTab, 'machines')) {
        fetchPromises.push(get().fetchMachines(forceRefresh))
      }
      
      if (forceRefresh || isDataStale(activeTab, 'connections', 15000) || !getCachedData(activeTab, 'connections')) {
        fetchPromises.push(get().fetchConnections(forceRefresh))
      }
      
      if (forceRefresh || isDataStale(activeTab, 'copyStatuses', 30000) || !getCachedData(activeTab, 'copyStatuses')) {
        fetchPromises.push(get().fetchCopyStatuses(forceRefresh))
      }
      
      if (forceRefresh || isDataStale(activeTab, 'copyAllState', 10000) || !getCachedData(activeTab, 'copyAllState')) {
        fetchPromises.push(get().fetchCopyAllState(forceRefresh))
      }
      
      // If no promises to fetch, load from cache
      if (fetchPromises.length === 0) {
        get().loadFromCache(activeTab)
      } else {
        await Promise.all(fetchPromises)
      }
      
    } catch (error) {
      console.error('Error fetching all data:', error)
    } finally {
      set({ loading: false, refreshing: false, isInitialized: true })
    }
  },
  
  // Toggle copy all
  toggleCopyAll: async () => {
    const { activeTab, copyAllState } = get()
    const newActive = !copyAllState.is_active
    
    try {
      let response
      if (newActive) {
        // Start periodic copy using scheduler endpoint
        response = await fetch(`${API_BASE_URL}/api/machinestatus/scheduler/start/${activeTab}`, {
          method: 'POST'
        })
      } else {
        // Stop periodic copy using scheduler endpoint
        response = await fetch(`${API_BASE_URL}/api/machinestatus/scheduler/stop/${activeTab}`, {
          method: 'POST'
        })
      }
      
      if (response.ok) {
        const data = await response.json()
        set({ copyAllState: { ...copyAllState, is_active: data.is_active } })
        
        // If activating, trigger immediate copy
        if (newActive) {
          get().triggerCopyAll(true)
        }
        
        // Update countdown
        get().calculateCountdown()
      }
    } catch (error) {
      console.error('Error toggling copy all:', error)
    }
  },
  
  // Trigger copy all
  triggerCopyAll: async (isPeriodic = false) => {
    const { activeTab } = get()
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-all/${activeTab}`, {
        method: 'POST'
      })
      
      if (response.ok) {
        const results = await response.json()
        
        // Check for failures in the results
        const failedMachines = results.filter(result => 
          ['connection_failed', 'copy_failed', 'error'].includes(result.status)
        )
        
        // Add notification if there are failures
        if (failedMachines.length > 0) {
          const machineNames = failedMachines.map(machine => machine.machine_name).join(', ')
          const notification = {
            id: Date.now(),
            type: 'failure',
            title: 'Copy All Operation Failed',
            message: `${failedMachines.length} machine(s) failed: ${machineNames}`,
            machineType: activeTab,
            failedMachines: failedMachines,
            timestamp: new Date(),
            read: false
          }
          get().addNotification(notification)
        }
      } else {
        // Handle HTTP errors
        const errorData = await response.json().catch(() => ({}))
        const notification = {
          id: Date.now(),
          type: 'failure',
          title: 'Copy All HTTP Error',
          message: `HTTP error during copy all: ${errorData.detail || 'Server error'}`,
          machineType: activeTab,
          timestamp: new Date(),
          read: false
        }
        get().addNotification(notification)
      }
      
      // Refresh data after copy with force refresh
      await get().fetchCopyStatuses(true)
      await get().fetchAllData(true)
      await get().fetchLogs()
      
      // Update state if periodic
      if (isPeriodic) {
        await get().fetchCopyAllState(true)
      }
    } catch (error) {
      console.error('Error triggering copy all:', error)
      
      // Add notification for network errors
      const notification = {
        id: Date.now(),
        type: 'failure',
        title: 'Copy All Network Error',
        message: `Network error during copy all: ${error.message}`,
        machineType: activeTab,
        timestamp: new Date(),
        read: false
      }
      get().addNotification(notification)
    }
  },
  
  // Trigger individual machine copy
  triggerMachineCopy: async (machineId) => {
    const { copying, machines, activeTab } = get()
    
    // Prevent multiple copies
    if (copying[machineId]) return
    
    // Check if machine is active
    const machine = machines.find(m => m.id === machineId)
    if (machine && machine.is_active === false) {
      console.warn('Cannot copy inactive machine:', machine.machine_name)
      return
    }
    
    set({ copying: { ...copying, [machineId]: true } })
    
    // Show loading state
    get().setCopyLoading(true)
    
    try {
      // Call individual machine copy endpoint
      console.log(`Triggering individual copy for machine ${machineId} (${machine.machine_name})`)
      
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${activeTab}?machine_id=${machineId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })
      
      if (response.ok) {
        const result = await response.json()
        console.log('Individual machine copy completed:', result)
        
        // Check if the copy operation was actually successful
        const isSuccess = result.status === 'copied'
        
        // Hide loading and show copy result dialog
        get().setCopyLoading(false)
        get().openCopyResultDialog({
          success: isSuccess,
          machine: machine,
          result: result,
          error: isSuccess ? null : {
            detail: result.error_message || 'Copy operation failed',
            error_message: result.error_message || 'Unknown error'
          }
        })
        
        // Add to notifications if failed
        if (!isSuccess) {
          const notification = {
            id: Date.now(),
            type: 'failure',
            title: 'Individual Copy Failed',
            message: `Copy failed for ${machine.machine_name}: ${result.error_message || 'Unknown error'}`,
            machineType: activeTab,
            machineName: machine.machine_name,
            timestamp: new Date(),
            read: false
          }
          get().addNotification(notification)
        }
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('Failed to copy individual machine:', errorData)
        
        // Hide loading and show copy result dialog with error
        get().setCopyLoading(false)
        get().openCopyResultDialog({
          success: false,
          machine: machine,
          error: errorData
        })
        
        // Add to notifications for HTTP errors
        const notification = {
          id: Date.now(),
          type: 'failure',
          title: 'HTTP Error',
          message: `HTTP error for ${machine.machine_name}: ${errorData.detail || 'Server error'}`,
          machineType: activeTab,
          machineName: machine.machine_name,
          timestamp: new Date(),
          read: false
        }
        get().addNotification(notification)
      }
      
      // Refresh copy statuses and logs to get updated data
      await get().fetchCopyStatuses(true)
      await get().fetchLogs()
      
    } catch (error) {
      console.error('Error triggering machine copy:', error)
      
      // Hide loading and show copy result dialog with network error
      get().setCopyLoading(false)
      get().openCopyResultDialog({
        success: false,
        machine: machine,
        error: {
          detail: 'Network or system error',
          error_message: error.message
        }
      })
      
      // Add to notifications for network errors
      const notification = {
        id: Date.now(),
        type: 'failure',
        title: 'Network Error',
        message: `Network error for ${machine.machine_name}: ${error.message}`,
        machineType: activeTab,
        machineName: machine.machine_name,
        timestamp: new Date(),
        read: false
      }
      get().addNotification(notification)
    } finally {
      const { copying: currentCopying } = get()
      const newCopying = { ...currentCopying }
      delete newCopying[machineId]
      set({ copying: newCopying })
    }
  },
  
  

  // Start periodic copy (handled by backend scheduler)
  startPeriodicCopy: () => {
    console.log('Periodic copy is now handled by backend scheduler')
  },

  // Stop periodic copy (handled by backend scheduler)
  stopPeriodicCopy: () => {
    console.log('Periodic copy is now handled by backend scheduler')
  },
  
  // Get connection status
  getConnectionStatus: (machineId) => {
    const { connections } = get()
    const conn = connections.find(c => c.id === machineId)
    return conn ? conn.status : 'disconnected'
  },
  
  // Get copy status
  getCopyStatus: (machineId) => {
    const { copyStatuses } = get()
    return copyStatuses.find(s => s.machine_id === machineId) || {}
  },
  
  // Logs functionality
  openLogsPanel: async () => {
    set({ logsOpen: true, logsLoading: true })
    try {
      await get().fetchLogs()
    } catch (error) {
      console.error('Error opening logs panel:', error)
    }
  },
  
  closeLogsPanel: () => set({ logsOpen: false, logsSearchQuery: '', logsDateFilter: null, logsMaximized: false }),
  
  setLogsSearchQuery: (query) => set({ logsSearchQuery: query }),
  setLogsDateFilter: (date) => set({ logsDateFilter: date }),
  setLogsMaximized: (maximized) => set({ logsMaximized: maximized }),
  
  fetchLogs: async () => {
    const { activeTab } = get()
    set({ logsLoading: true })
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        // Ensure all numeric fields have default values
        const processedData = data.map(log => ({
          ...log,
          new_ids_to_copy: log.new_ids_to_copy ?? 0,
          newly_copied_ids: log.newly_copied_ids ?? 0,
          total_unique_ids: log.total_unique_ids ?? 0,
          already_copied_ids: log.already_copied_ids ?? 0,
          total_files_in_source: log.total_files_in_source ?? 0,
          valid_ids_copied: log.valid_ids_copied ?? 0,
          failed_count: log.failed_count ?? 0,
          total_ids_found: log.total_ids_found ?? 0
        }))
        set({ logs: processedData })
      } else {
        console.error('Failed to fetch logs:', response.status, response.statusText)
      }
    } catch (error) {
      console.error('Error fetching logs:', error)
      // Set empty logs on error to prevent UI issues
      set({ logs: [] })
    } finally {
      set({ logsLoading: false })
    }
  },
  
  // Admin password modal functions
  openDeleteModal: () => set({ deleteModalOpen: true, deleteError: '', adminPassword: '' }),
  closeDeleteModal: () => set({ deleteModalOpen: false, deleteError: '', adminPassword: '' }),
  setAdminPassword: (password) => set({ adminPassword: password, deleteError: '' }),
  setDeleteError: (error) => set({ deleteError: error }),
  setDeleting: (deleting) => set({ deleting }),

  // Copy result dialog functions
  openCopyResultDialog: (result) => set({ copyResultDialogOpen: true, copyResult: result }),
  closeCopyResultDialog: () => set({ copyResultDialogOpen: false, copyResult: null }),
  setCopyLoading: (loading) => set({ copyLoading: loading }),

  // Notification functions
  requestNotificationPermission: async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission()
      return permission === 'granted'
    }
    return false
  },

  showDesktopNotification: (title, message) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body: message,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'copy-failure',
        requireInteraction: true
      })
    }
  },

  checkForCopyFailures: async (machineType) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${machineType}`)
      if (response.ok) {
        const copyStatuses = await response.json()
        const failedMachines = copyStatuses.filter(status => 
          ['connection_failed', 'copy_failed', 'error'].includes(status.status)
        )
        
        if (failedMachines.length > 0) {
          // Add to notification list
          const machineNames = failedMachines.map(machine => machine.machine_name).join(', ')
          const notification = {
            id: Date.now(),
            type: 'failure',
            title: 'Copy Operation Failed',
            message: `${failedMachines.length} machine(s) failed: ${machineNames}`,
            machineType: machineType,
            failedMachines: failedMachines,
            timestamp: new Date(),
            read: false
          }
          
          get().addNotification(notification)
          
          // Show desktop notification
          get().showDesktopNotification(
            'Copy Operation Failed',
            `${failedMachines.length} machine(s) failed to copy`
          )
        }
      }
    } catch (error) {
      console.error('Error checking for copy failures:', error)
    }
  },

  // Notification management functions
  addNotification: (notification) => {
    set(state => ({
      notifications: [notification, ...state.notifications],
      unreadNotifications: state.unreadNotifications + 1
    }))
  },

  markNotificationAsRead: (notificationId) => {
    set(state => ({
      notifications: state.notifications.map(notif => 
        notif.id === notificationId ? { ...notif, read: true } : notif
      ),
      unreadNotifications: Math.max(0, state.unreadNotifications - 1)
    }))
  },

  markAllNotificationsAsRead: () => {
    set(state => ({
      notifications: state.notifications.map(notif => ({ ...notif, read: true })),
      unreadNotifications: 0
    }))
  },

  clearNotifications: () => {
    set({
      notifications: [],
      unreadNotifications: 0
    })
  },

  confirmDeleteLogs: async (adminPassword) => {
    const { activeTab } = get()
    
    if (!adminPassword || !adminPassword.trim()) {
      set({ deleteError: 'Admin password is required' })
      throw new Error('Admin password is required')
    }
    
    set({ deleting: true, deleteError: '' })
    
    try {
      await get().deleteLogs(adminPassword)
      set({ deleteModalOpen: false })
      return { success: true }
    } catch (error) {
      const errorMessage = error.message || 'Failed to delete logs'
      set({ deleteError: errorMessage })
      throw error
    } finally {
      set({ deleting: false })
    }
  },

  deleteLogs: async (adminPassword) => {
    const { activeTab } = get()
    
    set({ logsLoading: true })
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${activeTab}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          admin_password: adminPassword
        })
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.detail || 'Failed to delete logs')
      }
      
      await get().fetchLogs()
    } catch (error) {
      console.error('Error deleting logs:', error)
      throw error
    } finally {
      set({ logsLoading: false })
    }
  },
  
  // History modal
  openHistoryModal: async (machine) => {
    const { activeTab } = get()
    set({ 
      historyModalOpen: true, 
      historyLoading: true, 
      historyMachine: machine 
    })
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/copy-status/${activeTab}?machine_id=${machine.machine_id}`)
      if (response.ok) {
        const data = await response.json()
        set({ historyLogs: data })
      }
    } catch (error) {
      console.error('Error fetching history:', error)
    } finally {
      set({ historyLoading: false })
    }
  },
  
  closeHistoryModal: () => set({ 
    historyModalOpen: false, 
    historyLogs: [], 
    historyMachine: null,
    historyDateFilter: null,
    historyMaximized: false
  }),
  setHistoryDateFilter: (date) => set({ historyDateFilter: date }),
  setHistoryMaximized: (maximized) => set({ historyMaximized: maximized }),
  
  // Get latest logs per machine
  getLatestLogsPerMachine: (logs) => {
    const { machines, logsSearchQuery } = get()
    const latest = {}
    
    // Create a set of valid machine IDs for quick lookup
    const validMachineIds = new Set()
    const validMachineNames = new Set()
    
    machines.forEach(machine => {
      if (machine.id) validMachineIds.add(machine.id)
      if (machine.machine_name) validMachineNames.add(machine.machine_name)
    })
    
    // First, process all logs to get the latest for each machine
    // BUT only include logs for machines that still exist
    logs.forEach(log => {
      const machineId = log.machine_id || log.machine_name
      const machineName = log.machine_name
      
      // Only process logs for machines that still exist
      if ((machineId && validMachineIds.has(machineId)) || 
          (machineName && validMachineNames.has(machineName))) {
        if (!latest[machineId] || 
            new Date(log.cycle_end_time || 0) > new Date(latest[machineId].cycle_end_time || 0)) {
          latest[machineId] = log
        }
      }
    })
    
    // Then, ensure all current machines are represented (even those without logs)
    machines.forEach(machine => {
      const machineId = machine.id || machine.machine_name
      if (!latest[machineId]) {
        // Create a placeholder log entry for machines without logs
        latest[machineId] = {
          id: `placeholder_${machineId}`,
          machine_id: machineId,
          machine_name: machine.machine_name,
          status: 'no_logs',
          cycle_end_time: null,
          cycle_start_time: null,
          valid_ids_copied: 0,
          failed_count: 0,
          total_ids_found: 0,
          total_files_in_source: 0,
          error_message: null
        }
      }
    })
    
    // Filter by search query if provided
    let filteredLogs = Object.values(latest)
    if (logsSearchQuery && logsSearchQuery.trim()) {
      const searchTerm = logsSearchQuery.toLowerCase().trim()
      filteredLogs = filteredLogs.filter(log => 
        log.machine_name?.toLowerCase().includes(searchTerm)
      )
    }
    
    return filteredLogs.sort((a, b) => {
      // Sort by time descending (most recent first)
      return new Date(b.cycle_end_time || 0) - new Date(a.cycle_end_time || 0)
    })
  },
  
  // Force refresh all data
  forceRefresh: () => {
    get().fetchAllData(true)
  },

  // Refresh scheduler status for real-time updates
  refreshSchedulerStatus: async () => {
    const { activeTab, copyAllState } = get()
    try {
      const response = await fetch(`${API_BASE_URL}/api/machinestatus/scheduler/status/${activeTab}`)
      if (response.ok) {
        const data = await response.json()
        const previousLastTriggered = copyAllState.last_triggered
        const newLastTriggered = data.last_triggered
        
        set({ copyAllState: { 
          is_active: data.is_active, 
          last_triggered: data.last_triggered,
          next_scheduled_time: data.job_info?.next_run_time || null
        }})
        
        // Check if a new copy operation just completed
        if (previousLastTriggered && newLastTriggered && 
            new Date(newLastTriggered) > new Date(previousLastTriggered)) {
          // Check for copy failures instead of showing success notification
          await get().checkForCopyFailures(activeTab)
        }
        
        return data
      }
    } catch (error) {
      console.error('Error refreshing scheduler status:', error)
    }
  },

  // Cache management functions
  clearCache: () => {
    set({ 
      cache: {
        machines: {},
        summary: {},
        connections: {},
        copyStatuses: {},
        copyAllState: {}
      },
      lastFetchTime: {}
    })
  },

  // Clear cache for specific tab and data type
  clearCacheForTab: (tab, dataType) => {
    const { cache, lastFetchTime } = get()
    const key = `${tab}_${dataType}`
    
    set({
      cache: {
        ...cache,
        [dataType]: {
          ...cache[dataType],
          [tab]: null
        }
      },
      lastFetchTime: {
        ...lastFetchTime,
        [key]: null
      }
    })
  },

  // Clear all cache for a specific tab
  clearCacheForTabAll: (tab) => {
    const { cache, lastFetchTime } = get()
    
    set({
      cache: {
        machines: { ...cache.machines, [tab]: null },
        summary: { ...cache.summary, [tab]: null },
        connections: { ...cache.connections, [tab]: null },
        copyStatuses: { ...cache.copyStatuses, [tab]: null },
        copyAllState: { ...cache.copyAllState, [tab]: null }
      },
      lastFetchTime: {
        ...lastFetchTime,
        [`${tab}_machines`]: null,
        [`${tab}_summary`]: null,
        [`${tab}_connections`]: null,
        [`${tab}_copyStatuses`]: null,
        [`${tab}_copyAllState`]: null
      }
    })
  },

  // Initialize
  initialize: () => {
    const { isInitialized, activeTab, getCachedData } = get()
    if (!isInitialized) {
      // Try to load from cache first to show data immediately
      const hasCachedData = ['machines', 'summary', 'connections', 'copyStatuses', 'copyAllState']
        .some(dataType => getCachedData(activeTab, dataType))
      
      if (hasCachedData) {
        // Load cached data immediately
        get().loadFromCache(activeTab)
        // Mark as initialized but don't show loading modal
        set({ isInitialized: true })
        // Fetch fresh data in background without blocking
        get().fetchAllData(false)
      } else {
        // No cache available, show data as it loads but don't block UI
        set({ loading: false, isInitialized: true })
        get().fetchAllData(false)
      }
    }
  },

  // Cleanup - call this when component unmounts
  cleanup: () => {
    // No cleanup needed since scheduler is handled by backend
  },
  
  // Constants
  MACHINE_TYPES,
}))

export default useMachineStatusStore
