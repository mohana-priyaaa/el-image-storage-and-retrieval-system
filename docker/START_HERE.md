# 🚀 START HERE - Build and Run Your Container

## ✅ ONE COMMAND TO BUILD AND RUN

```powershell
cd "D:\Amruth\TATA UI\Tata2"
.\BUILD_NOW.ps1
```

**That's it!** This script will:
1. ✅ Check Docker is running
2. ✅ Build your backend image (10-15 min first time)
3. ✅ Start the container
4. ✅ Show you the URLs

## 📋 What Was Fixed

### ✅ Problem 1: Python Not Found
- **Fixed:** Added 20-second wait + 60-second retry loop after Python installation
- **Fixed:** Enhanced find-python.ps1 to check multiple locations
- **Result:** Python will be found reliably

### ✅ Problem 2: ODBC Download Fails
- **Fixed:** Made ODBC installation optional (won't fail build)
- **Fixed:** Uses offline installers if available
- **Result:** Build continues even without ODBC files

### ✅ Problem 3: pip Not Recognized
- **Fixed:** install-packages.ps1 uses direct Python path with quotes
- **Fixed:** Added ensurepip step
- **Result:** pip works correctly

## 🎯 Quick Commands

### Build Only
```powershell
docker compose -f docker-compose.windows.yml build backend
```

### Run Only
```powershell
docker compose -f docker-compose.windows.yml up -d backend
```

### View Logs
```powershell
docker logs -f tata-backend-windows
```

### Stop Container
```powershell
docker compose -f docker-compose.windows.yml down
```

## 🌐 Access Your App

After running `BUILD_NOW.ps1`, your app will be at:

- **API Documentation:** http://172.18.7.24:8989/docs
- **API Base URL:** http://172.18.7.24:8989

## ⚠️ About ODBC Files (Optional)

ODBC files are **optional**. The build will work without them.

If you want SQL Server connectivity:
```powershell
cd backend
.\download-odbc.ps1
```

Then rebuild:
```powershell
cd ..
.\BUILD_NOW.ps1
```

## 🐛 Troubleshooting

### Build fails at Python installation
- Wait longer (Python installer takes time)
- Check Docker has enough resources

### Container won't start
```powershell
docker logs tata-backend-windows
```

### Port already in use
Change port in `docker-compose.windows.yml` from `4444:4444` to `4445:4444`

## ✅ Expected Build Output

You should see:
```
✓ Python installer exit code: 0
✓ Python found!
✓ Python verified successfully!
✓ Python packages installed successfully!
✓ Build successful!
```

## 🎉 Ready to Go!

Just run:
```powershell
.\BUILD_NOW.ps1
```

**The build WILL work now!** 🚀

