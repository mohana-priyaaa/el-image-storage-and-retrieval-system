import api from '../config/api'

class StorageService {
  // MinIO endpoints
  async checkMinioHealth() {
    try {
      const response = await api.get('/api/minio/health')
      return response.data
    } catch (error) {
      console.error('MinIO health check failed:', error)
      throw error
    }
  }

  async getMinioBucketInfo() {
    try {
      const response = await api.get('/api/minio/bucket-info')
      return response.data
    } catch (error) {
      console.error('MinIO bucket info failed:', error)
      throw error
    }
  }

  async getMinioStorageUsage() {
    try {
      const response = await api.get('/api/minio/storage-usage')
      return response.data
    } catch (error) {
      console.error('MinIO storage usage failed:', error)
      throw error
    }
  }

  async getMinioStatus() {
    try {
      const response = await api.get('/api/minio/status')
      return response.data
    } catch (error) {
      console.error('MinIO status failed:', error)
      throw error
    }
  }

  // Azure endpoints
  async checkAzureHealth() {
    try {
      const response = await api.get('/api/azure/health')
      return response.data
    } catch (error) {
      console.error('Azure health check failed:', error)
      throw error
    }
  }

  async getAzureContainerInfo() {
    try {
      const response = await api.get('/api/azure/container-info')
      return response.data
    } catch (error) {
      console.error('Azure container info failed:', error)
      throw error
    }
  }

  async getAzureStorageUsage() {
    try {
      const response = await api.get('/api/azure/storage-usage')
      return response.data
    } catch (error) {
      console.error('Azure storage usage failed:', error)
      throw error
    }
  }

  async getAzureStatus() {
    try {
      const response = await api.get('/api/azure/status')
      return response.data
    } catch (error) {
      console.error('Azure status failed:', error)
      throw error
    }
  }

  // Generic method to get storage info based on provider
  async getStorageInfo(provider) {
    switch (provider) {
      case 'minio':
        return await this.getMinioStatus()
      case 'azure':
        return await this.getAzureStatus()
      default:
        throw new Error(`Unsupported storage provider: ${provider}`)
    }
  }

  // Check connectivity for a specific provider
  async checkConnectivity(provider) {
    switch (provider) {
      case 'minio':
        return await this.checkMinioHealth()
      case 'azure':
        return await this.checkAzureHealth()
      default:
        throw new Error(`Unsupported storage provider: ${provider}`)
    }
  }
}

export default new StorageService()
