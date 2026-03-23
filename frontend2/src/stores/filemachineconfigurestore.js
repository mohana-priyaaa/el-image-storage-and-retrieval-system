import { create } from 'zustand'

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem("auth-storage")
    ? JSON.parse(localStorage.getItem("auth-storage")).state.token
    : null;
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

const MACHINE_TYPES = [
  { key: 'el', label: 'EL Machines', endpoint: '/api/machineconfigure/el' },
  { key: 'rfid', label: 'RFID Machines', endpoint: '/api/machineconfigure/rfid' },
  { key: 'ivc', label: 'IVC Machines', endpoint: '/api/machineconfigure/ivc' },
]

const TABS = {
  EL: 'el',
  RFID: 'rfid', 
  IVC: 'ivc'
}

const useFileMachineConfigureStore = create((set, get) => ({
  // State
  machines: [],
  loading: false,
  error: null,
  activeTab: 'el',
  counts: { el: 0, rfid: 0, ivc: 0 },
  
  // Modal states
  modal: { open: false, type: '', machine: null },
  editMachine: null,
  viewMachine: null,
  
  // Filter states
  search: '',
  statusFilter: 'all',
  typeFilter: 'all',
  
  // Pagination states
  currentPage: 1,
  pageSize: 10,
  
  // UI states
  sidebarExpanded: true,
  
  // Actions
  setActiveTab: (tab) => {
    set({ activeTab: tab, currentPage: 1 }) // Reset to first page when switching tabs
    get().fetchMachines()
  },
  
  setSearch: (search) => set({ search }),
  setStatusFilter: (filter) => set({ statusFilter: filter }),
  setTypeFilter: (filter) => set({ typeFilter: filter }),
  setSidebarExpanded: (expanded) => set({ sidebarExpanded: expanded }),
  setCurrentPage: (page) => set({ currentPage: page }),
  setPageSize: (size) => set({ pageSize: size }),
  
  clearFilters: () => set({ 
    search: '', 
    statusFilter: 'all', 
    typeFilter: 'all',
    currentPage: 1 // Reset to first page when clearing filters
  }),
  
  openModal: (type, machine = null) => set({ 
    modal: { open: true, type, machine },
    editMachine: type === 'edit' ? machine : null,
    viewMachine: type === 'view' ? machine : null
  }),
  
  closeModal: () => set({ 
    modal: { open: false, type: '', machine: null },
    editMachine: null,
    viewMachine: null
  }),
  
  // API Actions
  fetchCounts: async () => {
    try {
      console.log('Fetching machine counts...')
      
      const results = await Promise.all(MACHINE_TYPES.map(async t => {
        try {
          const res = await fetch(`${API_BASE_URL}${t.endpoint}`)
          if (!res.ok) {
            console.error(`Failed to fetch ${t.key} machines:`, res.status)
            return []
          }
          const data = await res.json()
          console.log(`${t.key} machines:`, data.length)
          return data
        } catch (error) {
          console.error(`Error fetching ${t.key} machines:`, error)
          return []
        }
      }))
      
      const counts = {
        el: results[0].length,
        rfid: results[1].length,
        ivc: results[2].length,
      }
      
      console.log('Machine counts:', counts)
      set({ counts })
    } catch (error) {
      console.error('Error fetching counts:', error)
      set({ error: error.message })
    }
  },
  
  fetchMachines: async () => {
    set({ loading: true, error: null })
    const { activeTab } = get()
    const endpoint = MACHINE_TYPES.find(t => t.key === activeTab).endpoint
    
    try {
      console.log('Fetching machines from:', `${API_BASE_URL}${endpoint}`)
      
      const response = await fetch(`${API_BASE_URL}${endpoint}`)
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Backend error:', errorData)
        throw new Error(errorData.detail || errorData.message || 'Failed to fetch machines')
      }
      
      const data = await response.json()
      console.log('Fetched machines:', data)
      set({ machines: data, loading: false })
    } catch (error) {
      console.error('Fetch machines error:', error)
      set({ error: error.message || 'Could not load machines.', loading: false })
    }
  },
  
  addMachine: async (machineData) => {
    set({ loading: true, error: null })
    const { activeTab } = get()
    const endpoint = MACHINE_TYPES.find(t => t.key === activeTab).endpoint
    
    try {
      // Format data for backend
      const body = { ...machineData }
      delete body.id
      if (!body.last_copied_on) delete body.last_copied_on
      if (activeTab !== 'el') delete body.machine_type
      
      // Convert empty strings to null for optional fields
      if (body.login_name === '') body.login_name = null
      if (body.password === '') body.password = null
      if (body.configured_year === '' || body.configured_year === null) {
        body.configured_year = null
      } else if (body.configured_year) {
        body.configured_year = parseInt(body.configured_year, 10)
      }
      if (activeTab === 'el' && body.machine_type === '') {
        body.machine_type = null
      }
      
      // Ensure boolean values are properly set
      body.is_active = Boolean(body.is_active)
      
      console.log('Sending machine data:', body)
      
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Backend error:', errorData)
        throw new Error(errorData.detail || errorData.message || 'Failed to add machine')
      }
      
      await get().fetchMachines()
      await get().fetchCounts()
      set({ loading: false })
      
      return { success: true }
    } catch (error) {
      console.error('Add machine error:', error)
      set({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }
  },
  
  updateMachine: async (id, machineData) => {
    set({ loading: true, error: null })
    const { activeTab } = get()
    const endpoint = MACHINE_TYPES.find(t => t.key === activeTab).endpoint
    
    try {
      // Format data for backend
      const body = { ...machineData }
      if (activeTab !== 'el') delete body.machine_type
      
      // Convert empty strings to null for optional fields
      if (body.login_name === '') body.login_name = null
      if (body.password === '') body.password = null
      if (body.configured_year === '' || body.configured_year === null) {
        body.configured_year = null
      } else if (body.configured_year) {
        body.configured_year = parseInt(body.configured_year, 10)
      }
      if (activeTab === 'el' && body.machine_type === '') {
        body.machine_type = null
      }
      
      // Ensure boolean values are properly set
      body.is_active = Boolean(body.is_active)
      
      console.log('Updating machine data:', body)
      
      const response = await fetch(`${API_BASE_URL}${endpoint}/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Backend error:', errorData)
        throw new Error(errorData.detail || errorData.message || 'Failed to update machine')
      }
      
      await get().fetchMachines()
      await get().fetchCounts()
      set({ loading: false })
      
      return { success: true }
    } catch (error) {
      console.error('Update machine error:', error)
      set({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }
  },
  
  deleteMachine: async (id, adminPassword) => {
    set({ loading: true, error: null })
    const { activeTab } = get()
    const endpoint = MACHINE_TYPES.find(t => t.key === activeTab).endpoint
    
    try {
      console.log('Deleting machine:', id, 'from tab:', activeTab)
      console.log('Using endpoint:', `${API_BASE_URL}${endpoint}/${id}`)
      
      const response = await fetch(`${API_BASE_URL}${endpoint}/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          adminPassword: adminPassword
        })
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Backend error:', errorData)
        throw new Error(errorData.detail || errorData.message || 'Failed to delete machine')
      }
      
      await get().fetchMachines()
      await get().fetchCounts()
      set({ loading: false })
      
      return { success: true }
    } catch (error) {
      console.error('Delete machine error:', error)
      set({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }
  },
  
  // Utility functions
  getFilteredMachines: () => {
    const { machines, search, statusFilter, typeFilter, activeTab } = get()
    
    return machines.filter(machine => {
      const matchesSearch = machine.machine_name?.toLowerCase().includes(search.toLowerCase())
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'active' && machine.is_active)
        || (statusFilter === 'inactive' && !machine.is_active)
      const matchesType = typeFilter === 'all'
        || (activeTab !== 'el')
        || (machine.machine_type === typeFilter)
      
      return matchesSearch && matchesStatus && matchesType
    }).sort((a, b) => (a.id || 0) - (b.id || 0))
  },
  
  getPaginatedMachines: () => {
    const { currentPage, pageSize } = get()
    const filteredMachines = get().getFilteredMachines()
    const startIndex = (currentPage - 1) * pageSize
    const endIndex = startIndex + pageSize
    
    return {
      data: filteredMachines.slice(startIndex, endIndex),
      total: filteredMachines.length,
      current: currentPage,
      pageSize
    }
  },
  
  getMachineTypesForFilter: () => {
    const { machines, activeTab } = get()
    return activeTab === 'el'
      ? Array.from(new Set(machines.map(m => m.machine_type).filter(Boolean)))
      : []
  },
  
  getStatusBadgeProps: (isActive) => {
    return isActive 
      ? { color: 'green', text: 'Active' }
      : { color: 'red', text: 'Inactive' }
  },
  
  // Cache management functions
  clearCache: () => {
    // This store doesn't have explicit caching, but we can force refresh
    get().fetchCounts()
    get().fetchMachines()
  },

  // Force refresh all data
  forceRefresh: async () => {
    set({ loading: true, error: null })
    await get().fetchCounts()
    await get().fetchMachines()
    set({ loading: false })
  },

  // Initialize store
  initialize: async () => {
    await get().fetchCounts()
    await get().fetchMachines()
  },
  
  // Constants
  MACHINE_TYPES,
  TABS
}))

export default useFileMachineConfigureStore
