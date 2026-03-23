import { create } from 'zustand'
import axios from 'axios'

// API Base URL
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useMachineStore = create((set, get) => ({
  machines: [],
  machineStatus: [],
  selectedMachine: null,
  loading: false,
  error: null,

  // Fetch all machines
  fetchMachines: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/machineconfigure/el`)
      set({ machines: response.data, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch machines'
      })
    }
  },

  // Fetch machine status
  fetchMachineStatus: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/machinestatus/el`)
      set({ machineStatus: response.data, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch machine status'
      })
    }
  },

  // Add new machine
  addMachine: async (machineData) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.post(`${API_BASE_URL}/api/machineconfigure/el`, machineData)
      const newMachine = response.data
      set(state => ({
        machines: [...state.machines, newMachine],
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to add machine'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Update machine
  updateMachine: async (id, machineData) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.put(`${API_BASE_URL}/api/machineconfigure/el/${id}`, machineData)
      const updatedMachine = response.data
      set(state => ({
        machines: state.machines.map(machine => 
          machine.id === id ? updatedMachine : machine
        ),
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to update machine'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Delete machine
  deleteMachine: async (id) => {
    set({ loading: true, error: null })
    try {
      await axios.delete(`${API_BASE_URL}/api/machineconfigure/el/${id}`)
      set(state => ({
        machines: state.machines.filter(machine => machine.id !== id),
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to delete machine'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Set selected machine
  setSelectedMachine: (machine) => set({ selectedMachine: machine }),

  // Clear error
  clearError: () => set({ error: null })
}))

export default useMachineStore
