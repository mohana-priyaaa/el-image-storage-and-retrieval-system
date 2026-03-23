import api from '../config/api'

export const reportService = {
  // Get production summary for date range
  getProductionSummary: async (params) => {
    try {
      const response = await api.get('/api/reports/production-summary', { params })
      return response.data
    } catch (error) {
      console.error('Error fetching production summary:', error)
      throw error
    }
  },

  // Get production chart data
  getProductionChartData: async (params) => {
    try {
      const response = await api.get('/api/reports/production-chart', { params })
      return response.data
    } catch (error) {
      console.error('Error fetching production chart data:', error)
      throw error
    }
  },

  // Get available machine types
  getMachineTypes: async () => {
    try {
      const response = await api.get('/api/reports/machine-types')
      return response.data
    } catch (error) {
      console.error('Error fetching machine types:', error)
      throw error
    }
  },

  // Get available production lines
  getProductionLines: async (machineType = null) => {
    try {
      const params = machineType ? { machine_type: machineType } : {}
      const response = await api.get('/api/reports/production-lines', { params })
      return response.data
    } catch (error) {
      console.error('Error fetching production lines:', error)
      throw error
    }
  },

  // Get daily summary
  getDailySummary: async (reportDate) => {
    try {
      const response = await api.get('/api/reports/daily-summary', { 
        params: { report_date: reportDate } 
      })
      return response.data
    } catch (error) {
      console.error('Error fetching daily summary:', error)
      throw error
    }
  },

  // Get latest logs per machine
  getLatestLogsPerMachine: async (machineType = null, startDate = null, endDate = null) => {
    try {
      const params = {}
      if (machineType) params.machine_type = machineType
      if (startDate) params.start_date = startDate
      if (endDate) params.end_date = endDate
      
      const response = await api.get('/api/reports/latest-logs-per-machine', { params })
      return response.data
    } catch (error) {
      console.error('Error fetching latest logs per machine:', error)
      throw error
    }
  }
}
