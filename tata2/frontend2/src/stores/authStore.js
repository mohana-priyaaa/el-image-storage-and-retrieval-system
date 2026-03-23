import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";
import { jwtDecode } from "jwt-decode";

// API Base URL
const API_BASE_URL =
  import.meta.env.VITE_BACKEND_URL || "http://172.18.7.24:8989";

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      loading: false,
      error: null,

      // Login action
      login: async (credentials) => {
        set({ loading: true, error: null });
        try {
          const response = await axios.post(
            `${API_BASE_URL}/login`,
            credentials
          );
          const { access_token } = response.data;
          const decodedToken = jwtDecode(access_token);

          set({
            token: access_token,
            user: decodedToken,
            isAuthenticated: true,
            loading: false,
            error: null,
          });

          // Set axios default header
          axios.defaults.headers.common[
            "Authorization"
          ] = `Bearer ${access_token}`;

          return { success: true };
        } catch (error) {
          set({
            loading: false,
            error: error.response?.data?.detail || "Login failed",
          });
          return { success: false, error: error.response?.data?.detail };
        }
      },

      // Register action
      register: async (userData) => {
        set({ loading: true, error: null });
        try {
          await axios.post(`${API_BASE_URL}/register`, userData);
          set({ loading: false, error: null });
          return { success: true };
        } catch (error) {
          set({
            loading: false,
            error: error.response?.data?.detail || "Registration failed",
          });
          return { success: false, error: error.response?.data?.detail };
        }
      },

      // Logout action
      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          error: null,
        });
        delete axios.defaults.headers.common["Authorization"];
      },

      // Clear error
      clearError: () => set({ error: null }),

      // Check if current user has a specific role
      hasRole: (requiredRole) => {
        const { token } = get();
        if (!token) return false;

        try {
          const decoded = jwtDecode(token);
          return decoded.role === requiredRole;
        } catch (error) {
          console.error("Role check error:", error);
          return false;
        }
      },

      // Check if current user is SuperAdmin or SystemAdmin
      isSuperAdmin: () => {
        const role = get().getUserRole();
        return role === "SuperAdmin" || role === "superadmin" || role === "systemadmin";
      },

      // Check if current user is regular User
      isUser: () => {
        const role = get().getUserRole();
        return role === "User" || role === "user";
      },

      // Get current user role
      getUserRole: () => {
        const { token } = get();
        if (!token) return null;

        try {
          const decoded = jwtDecode(token);
          return decoded.role;
        } catch (error) {
          console.error("Role extraction error:", error);
          return null;
        }
      },

      // Get current user ID
      getUserId: () => {
        const { token } = get();
        if (!token) return null;

        try {
          const decoded = jwtDecode(token);
          return decoded.user_id;
        } catch (error) {
          console.error("User ID extraction error:", error);
          return null;
        }
      },

      // Initialize auth state
      initializeAuth: () => {
        const { token } = get();
        if (token) {
          try {
            const decodedToken = jwtDecode(token);
            const currentTime = Date.now() / 1000;

            if (decodedToken.exp > currentTime) {
              axios.defaults.headers.common[
                "Authorization"
              ] = `Bearer ${token}`;
              set({
                user: decodedToken,
                isAuthenticated: true,
              });
            } else {
              get().logout();
            }
          } catch (error) {
            get().logout();
          }
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

export default useAuthStore;