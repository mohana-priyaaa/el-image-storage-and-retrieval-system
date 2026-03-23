import { create } from 'zustand'

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'

// Helper function to get auth token from zustand persist storage
const getAuthToken = () => {
  try {
    const authStorage = localStorage.getItem("auth-storage")
    if (authStorage) {
      const parsed = JSON.parse(authStorage)
      return parsed?.state?.token || null
    }
  } catch (error) {
    console.error('Error reading auth storage:', error)
  }
  return null
}

const useNotificationStore = create((set, get) => ({
  // State
  notifications: [],
  loading: false,
  error: null,
  lastFetchTime: null,
  
  // Fetch notifications from backend
  fetchNotifications: async (force = false, showAll = false) => {
    const { loading, lastFetchTime } = get()
    
    // Prevent multiple simultaneous requests (unless forced)
    if (loading && !force) {
      console.log('Notification fetch already in progress, skipping...')
      return
    }
    
    // Throttle: don't fetch more than once every 5 seconds (unless forced)
    if (!force && lastFetchTime && Date.now() - lastFetchTime < 5000) {
      console.log('Notification fetch throttled, last fetch was', Date.now() - lastFetchTime, 'ms ago')
      return
    }
    
    console.log('Fetching notifications from backend...', { force, showAll, API_BASE_URL })
    set({ loading: true, error: null })
    
    try {
      const token = getAuthToken()
      if (!token) {
        console.warn('No token found, cannot fetch notifications')
        set({ loading: false, notifications: [] })
        return
      }
      
      console.log('✅ Token found, proceeding with API call')
      
      const url = `${API_BASE_URL}/api/notifications${showAll ? '?show_all=true' : ''}`
      console.log('Making API call to:', url)
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      console.log('API Response status:', response.status, response.statusText)
      
      if (!response.ok) {
        if (response.status === 401) {
          // Unauthorized - clear token and notifications
          console.warn('Unauthorized - token expired or invalid')
          localStorage.removeItem('token')
          set({ loading: false, notifications: [] })
          return
        }
        if (response.status === 403) {
          // Forbidden - user is not superadmin, return empty array
          const errorText = await response.text()
          console.log('User is not superadmin, notifications not available:', errorText)
          set({ loading: false, notifications: [], error: null })
          return
        }
        const errorText = await response.text()
        console.error('Failed to fetch notifications:', response.status, errorText)
        throw new Error(`Failed to fetch notifications: ${response.statusText} - ${errorText}`)
      }
      
      const data = await response.json()
      console.log('✅ Received notifications from API:', data)
      console.log('Number of notifications:', data.length)
      
      // Transform backend data to frontend format
      const transformedNotifications = data.map(notif => ({
        id: notif.id,
        title: 'Password Expired',
        message: notif.message,
        timestamp: new Date(notif.created_at),
        read: notif.is_read,
        type: notif.type
      }))
      
      const unreadCount = transformedNotifications.filter(n => !n.read).length
      console.log('✅ Transformed notifications:', transformedNotifications)
      console.log('✅ Unread count:', unreadCount)
      
      set({ 
        notifications: transformedNotifications,
        loading: false,
        lastFetchTime: Date.now(),
        error: null
      })
    } catch (error) {
      console.error('❌ Error fetching notifications:', error)
      // Don't set error state for 403 (forbidden) - it's expected for non-superadmin users
      if (error.message && !error.message.includes('403')) {
        set({ 
          error: error.message,
          loading: false,
          lastFetchTime: Date.now()
        })
      } else {
        set({ 
          loading: false,
          lastFetchTime: Date.now(),
          error: null
        })
      }
    }
  },
  
  // Mark notification as read
  markNotificationAsRead: async (notificationId) => {
    try {
      const token = getAuthToken()
      if (!token) {
        console.warn('No token found, cannot mark notification as read')
        return
      }
      
      const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        throw new Error(`Failed to mark notification as read: ${response.statusText}`)
      }
      
      // Update local state
      set(state => ({
        notifications: state.notifications.map(notif =>
          notif.id === notificationId
            ? { ...notif, read: true }
            : notif
        )
      }))
      
      // Refresh notifications to get updated data
      get().fetchNotifications()
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  },
  
  // Mark all notifications as read
  markAllNotificationsAsRead: async () => {
    const { notifications } = get()
    const unreadNotifications = notifications.filter(n => !n.read)
    
    // Mark all unread notifications as read
    for (const notification of unreadNotifications) {
      await get().markNotificationAsRead(notification.id)
    }
  },
  
  // Clear all notifications (local only)
  clearNotifications: () => {
    set({ notifications: [] })
  },
  
  // Delete a notification
  deleteNotification: async (notificationId) => {
    try {
      const token = getAuthToken()
      if (!token) {
        console.warn('No token found, cannot delete notification')
        return
      }
      
      const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Notification not found')
        }
        throw new Error(`Failed to delete notification: ${response.statusText}`)
      }
      
      // Remove from local state
      set(state => ({
        notifications: state.notifications.filter(notif => notif.id !== notificationId)
      }))
      
      console.log('✅ Notification deleted successfully')
    } catch (error) {
      console.error('Error deleting notification:', error)
      throw error
    }
  },
  
  // Delete all notifications
  deleteAllNotifications: async () => {
    try {
      const token = getAuthToken()
      if (!token) {
        console.warn('No token found, cannot delete all notifications')
        return
      }
      
      const response = await fetch(`${API_BASE_URL}/api/notifications`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        throw new Error(`Failed to delete all notifications: ${response.statusText}`)
      }
      
      const data = await response.json()
      
      // Clear all notifications from local state
      set({ notifications: [] })
      
      console.log('✅ All notifications deleted successfully:', data)
      return data
    } catch (error) {
      console.error('Error deleting all notifications:', error)
      throw error
    }
  },
  
  // Get unread count
  getUnreadCount: () => {
    const { notifications } = get()
    return notifications.filter(n => !n.read).length
  },
  
  // Initialize: fetch notifications on store creation
  initialize: () => {
    get().fetchNotifications()
    // Set up polling every 30 seconds
    const interval = setInterval(() => {
      get().fetchNotifications()
    }, 30000)
    
    // Return cleanup function
    return () => clearInterval(interval)
  }
}))

export default useNotificationStore

