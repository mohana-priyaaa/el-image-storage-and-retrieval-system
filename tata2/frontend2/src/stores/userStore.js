import { create } from 'zustand'
import axios from 'axios'

// API Base URL
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

const useUserStore = create((set, get) => ({
  users: [],
  selectedUser: null,
  loading: false,
  error: null,

  // Fetch all users
  fetchUsers: async () => {
    set({ loading: true, error: null })
    try {
      const response = await axios.get(`${API_BASE_URL}/api/usermanagement/users/`)
      set({ users: response.data, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to fetch users'
      })
    }
  },

  // Add new user
  addUser: async (userData) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.post(`${API_BASE_URL}/api/usermanagement/users/`, userData)
      const newUser = response.data
      set(state => ({
        users: [...state.users, newUser],
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to add user'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Update user
  updateUser: async (id, userData) => {
    set({ loading: true, error: null })
    try {
      const response = await axios.put(`${API_BASE_URL}/api/usermanagement/users/${id}`, userData)
      const updatedUser = response.data
      set(state => ({
        users: state.users.map(user => 
          user.id === id ? updatedUser : user
        ),
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to update user'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Delete user
  deleteUser: async (id) => {
    set({ loading: true, error: null })
    try {
      await axios.delete(`${API_BASE_URL}/api/usermanagement/users/${id}`)
      set(state => ({
        users: state.users.filter(user => user.id !== id),
        loading: false
      }))
      return { success: true }
    } catch (error) {
      set({
        loading: false,
        error: error.response?.data?.detail || 'Failed to delete user'
      })
      return { success: false, error: error.response?.data?.detail }
    }
  },

  // Set selected user
  setSelectedUser: (user) => set({ selectedUser: user }),

  // Clear error
  clearError: () => set({ error: null })
}))

export default useUserStore
