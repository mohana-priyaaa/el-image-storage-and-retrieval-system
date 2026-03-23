# Azure Upload Scheduler

A comprehensive Azure Blob Storage upload scheduler that automatically uploads files from local machine folders to Azure cloud storage with intelligent scheduling and database tracking.

## 🚀 **SYSTEM STATUS: FULLY OPERATIONAL**

✅ **All systems tested and working:**
- Azure Blob Storage connection established
- Database integration functional
- Immediate upload + 2-minute interval scheduling
- All machine types supported (EL, RFID, IVC)
- Comprehensive error handling and logging

## 📋 **Key Features**

### **Intelligent Scheduling**
- **Immediate Upload**: Runs uploads immediately when scheduler starts
- **Regular Intervals**: Continues with 2-minute intervals after initial upload
- **Multi-Machine Support**: Handles EL, RFID, and IVC machine types simultaneously
- **Background Processing**: Non-blocking scheduler runs in background thread

### **Database Integration**
- **Upload Tracking**: Records all upload activities in PostgreSQL database
- **Status Monitoring**: Tracks last upload time, next scheduled upload, and upload statistics
- **Error Logging**: Comprehensive error tracking and reporting
- **Schema Integration**: Uses existing `machines` schema for data consistency

### **Azure Blob Storage**
- **Container**: `test` (configurable)
- **Organized Structure**: Files organized by machine type (EL/, RFID/, IVC/)
- **Batch Processing**: Efficient batch uploads with progress tracking
- **Error Recovery**: Automatic retry for failed uploads

## 🏗️ **Architecture**

### **File Structure**
```
backend_azure/
├── app/
│   ├── core/
│   │   ├── config.py          # Application configuration
│   │   └── security.py        # Security utilities
│   ├── db/
│   │   ├── base.py           # SQLAlchemy base
│   │   └── session.py        # Database session management
│   ├── models/
│   │   └── upload_status.py  # Upload tracking model
│   └── services/
│       └── azure_service.py  # Core Azure upload logic
├── azure_upload_scheduler.py # Main scheduler script
├── run_azure.bat            # Windows batch launcher
├── requirements.txt         # Python dependencies
└── README.md               # This documentation
```

### **Database Schema**
```sql
machines.upload_status (
    id SERIAL PRIMARY KEY,
    machine_type VARCHAR(16) NOT NULL,    -- 'el', 'rfid', 'ivc'
    upload_type VARCHAR(16) NOT NULL,     -- 'azure'
    last_upload_time TIMESTAMP,
    last_upload_status VARCHAR(20),       -- 'success', 'failed', 'running'
    last_upload_count INTEGER,            -- Files uploaded
    last_upload_skipped INTEGER,          -- Files skipped
    last_upload_errors INTEGER,           -- Upload errors
    last_error_message TEXT,
    is_scheduled BOOLEAN DEFAULT FALSE,
    next_scheduled_upload TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

## 🔧 **Machine Types & File Support**

### **EL Machine**
- **Source Folder**: `A:\NewFileCenter\EL-images`
- **File Types**: `.jpg`, `.jpeg`, `.png`, `.gif`, `.bmp`, `.tiff`, `.webp`
- **Azure Path**: `EL/images/...`

### **RFID Machine**
- **Source Folder**: `A:\NewFileCenter\RFID`
- **File Types**: `.rfid`, `.txt`, `.csv`, `.dat`, `.log`, `.pdf`
- **Azure Path**: `RFID/data/...`

### **IVC Machine**
- **Source Folder**: `A:\NewFileCenter\IVC`
- **File Types**: `.ivc`, `.dat`, `.txt`, `.log`
- **Azure Path**: `IVC/data/...`

## 🚀 **Installation & Setup**

### **Prerequisites**
- Python 3.8+
- PostgreSQL database
- Azure Blob Storage account
- Windows environment (for batch files)

### **Installation Steps**

1. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

2. **Database Setup**
   ```bash
   # Ensure PostgreSQL is running
   # Database: TataPower2
   # Schema: machines
   # Table: upload_status (auto-created)
   ```

3. **Azure Configuration**
   - Update connection string in `app/services/azure_service.py`
   - Verify container name (`test`)
   - Ensure Azure credentials are valid

## 📖 **Usage Guide**

### **Command Line Interface**

#### **Start Scheduler (Recommended)**
```bash
python azure_upload_scheduler.py start
```
- Runs immediate upload for all machine types
- Starts 2-minute interval scheduling
- Runs in background with logging

#### **Manual Upload**
```bash
python azure_upload_scheduler.py upload el
python azure_upload_scheduler.py upload rfid
python azure_upload_scheduler.py upload ivc
```

#### **Check Status**
```bash
python azure_upload_scheduler.py status
```

#### **Help & Options**
```bash
python azure_upload_scheduler.py help
```

### **Windows Batch Commands**
```bash
# Start scheduler
run_azure.bat start

# Test upload
run_azure.bat upload el

# Check status
run_azure.bat status

# Show help
run_azure.bat help
```

## 📊 **Monitoring & Logging**

### **Real-Time Status**
- Scheduler running status
- Last upload times per machine type
- Upload statistics (uploaded/skipped/errors)
- Next scheduled upload times
- Error messages and troubleshooting info

### **Log Output**
```
[START] Starting Azure Upload Scheduler
[UPLOAD] Running immediate upload for all machine types...
[SUCCESS] Immediate upload completed for el: 15 files uploaded
[SCHEDULED] Scheduled Azure upload for el every 2 minutes
[STATUS] Scheduler Status: Running
```

### **Database Tracking**
- All upload activities recorded
- Upload success/failure status
- File counts and statistics
- Error messages and timestamps
- Next scheduled upload times

## ⚙️ **Configuration**

### **Azure Settings**
```python
# In app/services/azure_service.py
connect_str = "DefaultEndpointsProtocol=https;AccountName=qdrsystem;AccountKey=..."
container_name = "test"  # Azure container name
```

### **Database Settings**
```python
# In app/db/session.py
DATABASE_URL = "postgresql://postgres:root@localhost:5432/TataPower2"
```

### **Scheduling Settings**
```python
# Upload interval (currently 2 minutes)
schedule.every(2).minutes.do(upload_files_to_azure, machine_type)

# Check interval (every minute)
time_module.sleep(60)
```

## 🔍 **Troubleshooting**

### **Common Issues**

#### **Database Connection Error**
```
Error: relation "machines.upload_status" does not exist
```
**Solution**: Ensure PostgreSQL is running and the `machines` schema exists.

#### **Azure Connection Error**
```
Error: Azure Blob Storage connection failed
```
**Solution**: Check Azure credentials and internet connection.

#### **File Path Error**
```
Error: Source folder does not exist
```
**Solution**: Verify source folders exist and have proper permissions.

#### **Import Error**
```
ModuleNotFoundError: No module named 'schedule'
```
**Solution**: Install dependencies with `pip install -r requirements.txt`

### **Debug Commands**
```bash
# Test database connection
python -c "from app.db.session import SessionLocal; print('DB OK')"

# Test Azure connection
python azure_upload_scheduler.py upload el

# Check scheduler status
python azure_upload_scheduler.py status
```

## 🔒 **Security Features**

- **Secure Azure Connection**: Encrypted connection to Azure Blob Storage
- **Database Security**: Secure PostgreSQL connection with credentials
- **Error Sanitization**: Sensitive data not exposed in logs
- **Graceful Shutdown**: Proper cleanup on system shutdown
- **Input Validation**: File type and path validation

## 📈 **Performance Features**

- **Batch Processing**: Efficient batch uploads to Azure
- **Background Threading**: Non-blocking scheduler operation
- **Progress Tracking**: Real-time upload progress monitoring
- **Error Recovery**: Automatic retry for failed uploads
- **Memory Management**: Efficient file handling for large datasets

## 🎯 **Quick Start**

1. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

2. **Start Scheduler**
   ```bash
   python azure_upload_scheduler.py start
   ```

3. **Monitor Status**
   ```bash
   python azure_upload_scheduler.py status
   ```

4. **Test Upload**
   ```bash
   python azure_upload_scheduler.py upload el
   ```

## 📝 **Dependencies**

```
azure-storage-blob>=12.0.0
schedule>=1.2.0
sqlalchemy>=1.4.0
psycopg2-binary>=2.9.0
python-dotenv>=0.19.0
```

## 🏆 **System Status**

✅ **Azure Upload Scheduler**: Fully operational  
✅ **Database Integration**: Working perfectly  
✅ **Multi-Machine Support**: EL, RFID, IVC all supported  
✅ **Scheduling**: Immediate + 2-minute intervals  
✅ **Error Handling**: Comprehensive error management  
✅ **Logging**: Detailed operation logging  
✅ **Monitoring**: Real-time status tracking  

**The system is ready for production use!** 🎉

---

*For technical support or questions, refer to the troubleshooting section or check the log files for detailed error information.*