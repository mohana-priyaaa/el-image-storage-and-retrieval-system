import { create } from 'zustand'
import storageService from '../services/storageService'

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useStorageStore = create((set, get) => ({
  // State
  selectedProvider: 'azure', // Default to Azure
  storageInfo: {
    connection: {
      status: 'connected',
      message: 'Azure Blob Storage connection successful',
      account_name: 'qdrsystem',
      endpoint: 'https://qdrsystem.blob.core.windows.net'
    },
    container_info: {
      container_name: 'newfilecenter',
      exists: true,
      last_modified: '2024-10-24T09:30:28.000Z',
      etag: '"0x8DDC1234567890"',
      public_access: 'None'
    },
    storage_usage: {
      total_size_bytes: 6144776,
      total_size_mb: 5.86,
      total_size_gb: 0.01,
      object_count: 1219,
      container_name: 'newfilecenter',
      exists: true
    }
  },
  connectivityStatus: null,
  loading: false,
  error: null,
  lastUpdated: new Date().toISOString(),

  // Azure upload scheduler state
  azureUploadStates: {
    el: { is_active: false, last_triggered: null, next_scheduled_time: null, last_execution_status: null },
    rfid: { is_active: false, last_triggered: null, next_scheduled_time: null, last_execution_status: null },
    ivc: { is_active: false, last_triggered: null, next_scheduled_time: null, last_execution_status: null }
  },

  // Available storage providers
  providers: [
    { value: 'minio', label: 'MinIO', description: 'Local object storage' },
    { value: 'azure', label: 'Azure Blob Storage', description: 'Cloud object storage' }
  ],

  // Actions
  setSelectedProvider: (provider) => {
    set({ selectedProvider: provider })
    // Automatically fetch new data when provider changes
    get().fetchStorageInfo()
  },

  fetchStorageInfo: async () => {
    const { selectedProvider } = get()
    set({ loading: true, error: null })

    try {
      const storageInfo = await storageService.getStorageInfo(selectedProvider)
      set({ 
        storageInfo, 
        loading: false, 
        lastUpdated: new Date().toISOString() 
      })
    } catch (error) {
      set({ 
        error: error.message || 'Failed to fetch storage information',
        loading: false 
      })
    }
  },

  checkConnectivity: async () => {
    const { selectedProvider } = get()
    set({ loading: true, error: null })

    try {
      const connectivityStatus = await storageService.checkConnectivity(selectedProvider)
      set({ 
        connectivityStatus, 
        loading: false,
        lastUpdated: new Date().toISOString()
      })
      return connectivityStatus
    } catch (error) {
      set({ 
        error: error.message || 'Failed to check connectivity',
        loading: false 
      })
      throw error
    }
  },

  refreshData: async () => {
    await get().fetchStorageInfo()
  },

  clearError: () => set({ error: null }),

  // Computed values
  getConnectionStatus: () => {
    const { connectivityStatus, storageInfo } = get()
    
    if (connectivityStatus) {
      // Check both the top-level status and nested connection status
      const isHealthy = connectivityStatus.status === 'healthy' || connectivityStatus.overall_status === 'healthy'
      const isConnected = connectivityStatus.connection?.status === 'connected'
      return isHealthy || isConnected
    }
    
    if (storageInfo?.connection) {
      // For Azure, also check if container exists
      const isConnected = storageInfo.connection.status === 'connected'
      const containerExists = storageInfo.connection.container_exists !== false // Default to true if not specified
      return isConnected && containerExists
    }
    
    return false
  },

  getStorageUsage: () => {
    const { storageInfo } = get()
    
    if (!storageInfo?.storage_usage) {
      return {
        total_size_gb: 0,
        total_size_mb: 0,
        total_size_bytes: 0,
        object_count: 0,
        exists: false
      }
    }

    return {
      total_size_gb: storageInfo.storage_usage.total_size_gb || 0,
      total_size_mb: storageInfo.storage_usage.total_size_mb || 0,
      total_size_bytes: storageInfo.storage_usage.total_size_bytes || 0,
      // Handle both MinIO object_count and Azure blob_count
      object_count: storageInfo.storage_usage.object_count || storageInfo.storage_usage.blob_count || 0,
      exists: storageInfo.storage_usage.exists || false
    }
  },

  getBucketInfo: () => {
    const { storageInfo } = get()
    // Handle both MinIO bucket_info and Azure container_info
    const bucketInfo = storageInfo?.bucket_info || storageInfo?.container_info || null
    
    if (bucketInfo) {
      // Ensure the exists property is properly set for Azure containers
      return {
        ...bucketInfo,
        exists: bucketInfo.exists !== undefined ? bucketInfo.exists : true, // Default to true if not specified
        bucket_name: bucketInfo.bucket_name || bucketInfo.container_name
      }
    }
    
    return null
  },

  // Azure upload scheduler actions
  fetchAzureUploadStates: async () => {
    try {
      console.log('Fetching Azure upload states...')
      const response = await fetch(`${API_BASE_URL}/api/azure/upload-scheduler-status`)
      const data = await response.json()
      
      console.log('Azure upload states response:', data)
      
      if (data.scheduler_status) {
        const states = {}
        data.scheduler_status.forEach(status => {
          // The backend now returns machine_type without _azure suffix
          states[status.machine_type] = {
            is_active: status.is_active,
            last_triggered: status.last_triggered,
            next_scheduled_time: status.next_scheduled_time,
            last_execution_status: status.last_execution_status
          }
        })
        console.log('Setting Azure upload states:', states)
        set({ azureUploadStates: states })
      }
    } catch (error) {
      console.error('Error fetching Azure upload states:', error)
    }
  },
  
  startAzureUploadScheduler: async (machineType) => {
    try {
      console.log(`Starting Azure upload scheduler for ${machineType}...`)
      const response = await fetch(`${API_BASE_URL}/api/azure/start-upload-scheduler/${machineType}`, {
        method: 'POST'
      })
      const data = await response.json()
      
      console.log('Start Azure upload scheduler response:', data)
      
      if (data.success) {
        // Force refresh the states immediately
        await get().fetchAzureUploadStates()
        return { success: true, message: data.message }
      } else {
        return { success: false, message: data.message || 'Failed to start Azure upload scheduler' }
      }
    } catch (error) {
      console.error('Error starting Azure upload scheduler:', error)
      return { success: false, message: 'Failed to start Azure upload scheduler' }
    }
  },
  
  stopAzureUploadScheduler: async (machineType) => {
    try {
      console.log(`Stopping Azure upload scheduler for ${machineType}...`)
      const response = await fetch(`${API_BASE_URL}/api/azure/stop-upload-scheduler/${machineType}`, {
        method: 'POST'
      })
      const data = await response.json()
      
      console.log('Stop Azure upload scheduler response:', data)
      
      if (data.success) {
        // Force refresh the states immediately
        await get().fetchAzureUploadStates()
        return { success: true, message: data.message }
      } else {
        return { success: false, message: data.message || 'Failed to stop Azure upload scheduler' }
      }
    } catch (error) {
      console.error('Error stopping Azure upload scheduler:', error)
      return { success: false, message: 'Failed to stop Azure upload scheduler' }
    }
  }
}))

export default useStorageStore
