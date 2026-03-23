# Frontend2 - Modern React Application

This is a modern React application built with Ant Design, Zustand state management, and Tailwind CSS. It's a complete rewrite of the original frontend using modern component libraries and best practices.

## 🚀 Tech Stack

- **React 19** - Latest React version
- **Ant Design 5** - Enterprise-class UI design language and React components
- **Zustand** - Small, fast and scalable bearbones state-management solution
- **Tailwind CSS** - Utility-first CSS framework
- **Vite** - Next generation frontend tooling
- **React Router DOM** - Declarative routing for React
- **Chart.js** - Simple yet flexible JavaScript charting
- **Lucide React** - Beautiful & consistent icon toolkit
- **Axios** - Promise based HTTP client

## 📁 Project Structure

```
frontend2/
├── public/                 # Static assets
│   ├── favicon.ico
│   └── logos/             # Application logos
├── src/
│   ├── components/        # Shared components
│   │   ├── Header.jsx     # Application header with user menu
│   │   └── Sidebar.jsx    # Navigation sidebar
│   ├── pages/            # Page components
│   │   ├── Login.jsx     # Authentication pages
│   │   ├── Register.jsx
│   │   ├── AdminDashboard.jsx    # Admin dashboard
│   │   ├── UserDashboard.jsx     # User dashboard
│   │   ├── UserManagement.jsx    # User CRUD operations
│   │   ├── MachineManagement.jsx # Machine CRUD operations
│   │   ├── MachineStatus.jsx     # Real-time machine monitoring
│   │   ├── FileMachineConfigure.jsx # Machine configuration
│   │   ├── SearchELImages.jsx    # EL image search
│   │   ├── SearchIVCFiles.jsx    # IVC file search
│   │   ├── SearchRFID.jsx        # RFID data search
│   │   ├── MBDDataManagement.jsx # Data management
│   │   ├── MDBDataDownload.jsx   # Data download
│   │   ├── ReportsAdmin.jsx      # Admin reports
│   │   ├── ReportsUser.jsx       # User reports
│   │   └── StorageMonitor.jsx    # Storage monitoring
│   ├── stores/           # Zustand stores
│   │   ├── authStore.js  # Authentication state
│   │   ├── userStore.js  # User management state
│   │   ├── machineStore.js # Machine management state
│   │   └── dataStore.js  # Data operations state
│   ├── App.jsx           # Main application component
│   ├── main.jsx          # Application entry point
│   └── index.css         # Global styles
├── package.json          # Dependencies and scripts
├── vite.config.js        # Vite configuration
├── tailwind.config.js    # Tailwind CSS configuration
└── postcss.config.js     # PostCSS configuration
```

## 🎨 Features

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (Admin/User)
- Persistent login sessions
- Protected routes

### User Management (Admin Only)
- User CRUD operations
- Role assignment
- User statistics
- Activity monitoring

### Machine Management
- Machine configuration
- Real-time status monitoring
- Performance analytics
- Maintenance tracking

### Data Operations
- EL Images search and management
- IVC Files processing
- RFID data tracking
- Bulk data operations

### Reporting & Analytics
- Interactive dashboards
- Custom report generation
- Data visualization with Chart.js
- Export capabilities

### Storage Monitoring (Admin Only)
- Real-time storage usage
- Database monitoring
- Capacity planning
- Alert system

## 🛠️ Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

3. **Build for production:**
   ```bash
   npm run build
   ```

4. **Preview production build:**
   ```bash
   npm run preview
   ```

## 🔧 Configuration

### Environment Variables
Create a `.env` file in the root directory:

```env
VITE_API_BASE_URL=http://172.18.7.24:8989
VITE_APP_NAME=Tata2 Management System
```

### API Integration
The application expects the backend API to be running on the configured base URL. Update the axios base URL in the store files if needed.

## 🎯 Key Components

### Stores (Zustand)
- **authStore**: Handles authentication, login, logout, and user session
- **userStore**: Manages user CRUD operations
- **machineStore**: Handles machine data and status
- **dataStore**: Manages search operations and data downloads

### Layout Components
- **Header**: Top navigation with user menu and notifications
- **Sidebar**: Collapsible navigation menu with role-based items

### Page Components
All pages are built using Ant Design components and follow consistent patterns:
- Form validation and error handling
- Loading states
- Responsive design
- Role-based access control

## 🎨 Styling

The application uses a combination of:
- **Ant Design** for UI components and theming
- **Tailwind CSS** for utility classes (with preflight disabled to avoid conflicts)
- **Custom CSS** for specific styling needs

## 🔐 Security Features

- JWT token management with automatic refresh
- Role-based route protection
- XSS protection through React's built-in escaping
- CSRF protection through token-based authentication

## 📱 Responsive Design

The application is fully responsive and works on:
- Desktop (1200px+)
- Tablet (768px - 1199px)
- Mobile (320px - 767px)

## 🚀 Performance

- Code splitting with React Router
- Lazy loading of components
- Optimized bundle size with Vite
- Efficient state management with Zustand

## 🧪 Development

### Code Structure
- Functional components with hooks
- Custom hooks for shared logic
- Consistent error handling
- TypeScript-ready (can be migrated easily)

### Best Practices
- Component composition over inheritance
- Separation of concerns
- Consistent naming conventions
- Error boundaries for robust error handling

## 📄 License

This project is part of the Tata2 Management System.

## 🤝 Contributing

1. Follow the existing code style
2. Use Ant Design components when possible
3. Implement proper error handling
4. Add loading states for async operations
5. Ensure responsive design
6. Test on different screen sizes

## 🆘 Support

For support and questions, please refer to the main project documentation or contact the development team.
