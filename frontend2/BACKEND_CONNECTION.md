# Backend Connection Configuration

## 🔗 **Backend Connection Status: ✅ CONNECTED**

The **frontend2** application is now fully connected to your existing backend API running on `http://localhost:8000`.

## 📁 **Connection Setup**

### **Environment Configuration**
```bash
# .env file
VITE_BACKEND_URL=http://localhost:8000
```

### **API Base URL Configuration**
Each store includes the API base URL:
```javascript
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'
```

## 🔌 **API Endpoints Mapped**

### **Authentication (`authStore.js`)**
- **Login:** `POST ${API_BASE_URL}/login`
- **Register:** `POST ${API_BASE_URL}/register`

### **User Management (`userStore.js`)**
- **Fetch Users:** `GET ${API_BASE_URL}/api/usermanagement/users/`
- **Add User:** `POST ${API_BASE_URL}/api/usermanagement/users/`
- **Update User:** `PUT ${API_BASE_URL}/api/usermanagement/users/{id}`
- **Delete User:** `DELETE ${API_BASE_URL}/api/usermanagement/users/{id}`

### **Machine Management (`machineStore.js`)**
- **Fetch Machines:** `GET ${API_BASE_URL}/api/machineconfigure/el`
- **Machine Status:** `GET ${API_BASE_URL}/api/machinestatus/el`
- **Add Machine:** `POST ${API_BASE_URL}/api/machineconfigure/el`
- **Update Machine:** `PUT ${API_BASE_URL}/api/machineconfigure/el/{id}`
- **Delete Machine:** `DELETE ${API_BASE_URL}/api/machineconfigure/el/{id}`

### **Data Operations (`dataStore.js`)**
- **Search EL Images:** `GET ${API_BASE_URL}/api/search/el-images`
- **Search IVC Files:** `GET ${API_BASE_URL}/api/search/ivc-files`
- **Search RFID:** `GET ${API_BASE_URL}/api/search/rfid`
- **Fetch Reports:** `GET ${API_BASE_URL}/api/reports/{reportType}`
- **Storage Info:** `GET ${API_BASE_URL}/api/storage/info`
- **MBD Data Management:** `POST ${API_BASE_URL}/api/mbd-data/{action}`
- **Download MDB Data:** `GET ${API_BASE_URL}/api/mbd-data/download`

## 🔐 **Authentication Flow**

1. **Login Process:**
   - User submits credentials via Login page
   - `authStore.login()` sends `POST /login`
   - Backend returns JWT `access_token`
   - Token stored in Zustand persistent storage
   - User redirected based on role (admin/user)

2. **Token Management:**
   - JWT token automatically included in all API requests
   - Token stored in `localStorage` via Zustand persistence
   - Automatic logout on token expiration (401 responses)

3. **Role-Based Access:**
   - Admin routes: `/admin-dashboard`, `/user-management`, etc.
   - User routes: `/user-dashboard`, `/search-*`, etc.
   - Protected route component handles authorization

## 🚀 **How to Start Both Applications**

### **Backend (Terminal 1):**
```bash
cd "D:\Amruth\Tata2\Tata2\backend"
# Activate virtual environment if needed
.\venv\Scripts\activate
# Start FastAPI server
uvicorn app.main:app --reload --port 8000
```

### **Frontend2 (Terminal 2):**
```bash
cd "D:\Amruth\Tata2\Tata2\frontend2"
# Install dependencies (first time only)
npm install
# Start development server
npm run dev
```

## 🔧 **API Configuration Details**

### **Request Headers:**
- `Content-Type: application/json`
- `Authorization: Bearer {jwt_token}` (auto-added for authenticated requests)

### **Error Handling:**
- **401 Unauthorized:** Automatic logout and redirect to login
- **403 Forbidden:** Role-based access denied
- **500 Server Error:** User-friendly error messages
- **Network Errors:** Retry logic and user notifications

### **Response Format:**
The frontend expects responses in the format your backend already provides:
```javascript
// Success Response
{
  "data": [...],
  "message": "Success"
}

// Error Response
{
  "detail": "Error message"
}
```

## 📊 **Real-time Features**

The application includes real-time features that connect to your backend:

1. **Machine Status Monitoring:** Polls `/api/machinestatus/el` every 30 seconds
2. **Live Data Updates:** Automatic refresh on user actions
3. **Connection Health Checks:** Monitors backend connectivity

## 🔄 **Data Flow Example**

1. User clicks "Fetch Users" in User Management
2. `UserManagement.jsx` calls `fetchUsers()` from `userStore`
3. `userStore.fetchUsers()` makes `GET /api/usermanagement/users/`
4. Backend returns user list
5. Zustand store updates state
6. React components re-render with new data
7. Ant Design Table displays updated user list

## ⚙️ **Environment Variables**

You can customize the backend URL by modifying `.env`:

```bash
# For local development
VITE_BACKEND_URL=http://localhost:8000

# For production
VITE_BACKEND_URL=https://your-production-api.com

# For different port
VITE_BACKEND_URL=http://localhost:3000
```

## 🛠️ **Troubleshooting**

### **Common Issues:**

1. **CORS Errors:**
   - Ensure your FastAPI backend includes CORS middleware
   - Add `http://localhost:3001` to allowed origins

2. **Connection Refused:**
   - Verify backend is running on port 8000
   - Check `.env` file has correct `VITE_BACKEND_URL`

3. **401 Errors:**
   - Check JWT token format in backend
   - Verify token expiration handling

4. **API Endpoint Not Found:**
   - Confirm backend routes match the endpoints in stores
   - Check FastAPI route definitions

## ✅ **Connection Verification**

To verify the connection is working:

1. Start the backend server
2. Start frontend2: `npm run dev`
3. Open `http://localhost:3001`
4. Try to login with existing credentials
5. Check browser Network tab for API calls to `localhost:8000`

The frontend2 is now **fully connected** to your existing backend and ready for development! 🎉
