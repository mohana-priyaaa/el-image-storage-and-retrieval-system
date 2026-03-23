# Machine Database Router Documentation

## Overview
The Machine Database Router (`mdb.py`) provides endpoints to query SQL Server databases for different machines using date range filters. It supports returning data as JSON or downloadable CSV files.

## Installation
Install the required dependencies:
```bash
pip install -r requirements.txt
```

This will install `pyodbc` which is required for SQL Server connections.

## Environment Variables Setup

Set up environment variables in your `.env` file for each machine database. The system uses a naming convention based on the machine identifier.

### Environment Variable Naming Convention
For a machine identifier like `I6`, set the following environment variables:

```env
# Example for I6 machine
I6_DB_SERVER=172.18.7.74\SQLEXPRESS,1433
I6_DB_NAME=I6
I6_DB_USERNAME=cmtiadmin3
I6_DB_PASSWORD=cmti@2025
I6_DB_DRIVER=ODBC Driver 17 for SQL Server
I6_DB_TRUSTED=false

# Example for VEGA machine
VEGA_DB_SERVER=172.18.7.74\SQLEXPRESS,1433
VEGA_DB_NAME=VEGA
VEGA_DB_USERNAME=cmtiadmin3
VEGA_DB_PASSWORD=cmti@2025
VEGA_DB_DRIVER=ODBC Driver 17 for SQL Server
VEGA_DB_TRUSTED=false

# Example for GALAXY machine
GALAXY_DB_SERVER=172.18.7.74\SQLEXPRESS,1433
GALAXY_DB_NAME=GALAXY
GALAXY_DB_USERNAME=cmtiadmin3
GALAXY_DB_PASSWORD=cmti@2025
GALAXY_DB_DRIVER=ODBC Driver 17 for SQL Server
GALAXY_DB_TRUSTED=false

# Optional: Default values (used if machine-specific values are not set)
DEFAULT_DB_SERVER=172.18.7.74\SQLEXPRESS,1433
DEFAULT_DB_NAME=database_name
DEFAULT_DB_USERNAME=username
DEFAULT_DB_PASSWORD=password
```

### Windows Authentication
If you want to use Windows Authentication, set `TRUSTED=true`:
```env
I6_DB_TRUSTED=true
# When using Windows Authentication, you can omit USERNAME and PASSWORD
```

## API Endpoints

### 1. Query Machine Database (GET)
**Endpoint:** `GET /api/mdb/query`

Query a machine database for data within a date range.

**Query Parameters:**
- `start_date` (required): Start date in YYYY-MM-DD format
- `end_date` (required): End date in YYYY-MM-DD format
- `machine_db` (required): Machine identifier (e.g., "I6", "VEGA", "GALAXY")
- `table_name` (optional): Name of the table to query (default: "{machine_db}_sunsimulator")
- `date_column` (optional): Column name for date filtering (default: "timestamp")
- `output_format` (optional): Output format - "json" or "csv" (default: "json")

**Example GET Request:**
```bash
curl -X GET "http://localhost:8000/api/mdb/query?start_date=2024-01-01&end_date=2024-01-31&machine_db=I6&output_format=json"
```

**Example GET Request for CSV download:**
```bash
curl -X GET "http://localhost:8000/api/mdb/query?start_date=2024-01-01&end_date=2024-01-31&machine_db=I6&output_format=csv" -o output.csv
```

### 2. Query Machine Database (POST)
**Endpoint:** `POST /api/mdb/query`

Same as GET but accepts a JSON body with query parameters.

**Request Body:**
```json
{
  "start_date": "2024-01-01",
  "end_date": "2024-01-31",
  "machine_db": "I6",
  "table_name": "Vega_sunsimulator",
  "date_column": "timestamp",
  "format": "json"
}
```

**Example POST Request:**
```bash
curl -X POST "http://localhost:8000/api/mdb/query" \
  -H "Content-Type: application/json" \
  -d '{
    "start_date": "2024-01-01",
    "end_date": "2024-01-31",
    "machine_db": "I6",
    "format": "csv"
  }'
```

### 3. Test Database Connection
**Endpoint:** `GET /api/mdb/test-connection/{machine_db}`

Test if the database connection is working for a specific machine.

**Example:**
```bash
curl -X GET "http://localhost:8000/api/mdb/test-connection/I6"
```

**Response:**
```json
{
  "machine_db": "I6",
  "connection_status": "success",
  "server": "172.18.7.74\\SQLEXPRESS,1433",
  "database": "I6",
  "details": {
    "connected": true,
    "query_working": true,
    "error": null
  }
}
```

### 4. List Tables
**Endpoint:** `GET /api/mdb/list-tables/{machine_db}`

List all tables in the specified machine database.

**Example:**
```bash
curl -X GET "http://localhost:8000/api/mdb/list-tables/I6"
```

**Response:**
```json
{
  "machine_db": "I6",
  "database": "I6",
  "total_tables": 5,
  "tables": [
    "Vega_sunsimulator",
    "another_table",
    "..."
  ]
}
```

## Response Formats

### JSON Format
When `output_format=json`, the response includes:
```json
{
  "machine_db": "I6",
  "start_date": "2024-01-01",
  "end_date": "2024-01-31",
  "total_records": 150,
  "data": [
    {
      "column1": "value1",
      "column2": "value2",
      "timestamp": "2024-01-01T10:00:00"
    },
    ...
  ]
}
```

### CSV Format
When `output_format=csv`, the response is a downloadable CSV file with headers:
```
column1,column2,timestamp
value1,value2,2024-01-01 10:00:00
...
```

## Error Handling

### Common Errors

1. **Database Configuration Not Found**
```json
{
  "detail": "Database configuration not found for machine 'XYZ'. Please set environment variables like XYZ_DB_SERVER, XYZ_DB_NAME, etc."
}
```

2. **Connection Failed**
```json
{
  "detail": "Failed to connect to I6 database"
}
```

3. **No Data Found**
```json
{
  "detail": "No data found in table_name for the specified date range"
}
```

4. **Invalid Date Range**
```json
{
  "detail": "Start date must be before end date"
}
```

## Usage Examples

### Python Example
```python
import requests

# Query data as JSON
response = requests.get(
    "http://localhost:8000/api/mdb/query",
    params={
        "start_date": "2024-01-01",
        "end_date": "2024-01-31",
        "machine_db": "I6",
        "output_format": "json"
    }
)
data = response.json()
print(f"Found {data['total_records']} records")

# Download data as CSV
response = requests.get(
    "http://localhost:8000/api/mdb/query",
    params={
        "start_date": "2024-01-01",
        "end_date": "2024-01-31",
        "machine_db": "I6",
        "output_format": "csv"
    }
)
with open('data.csv', 'wb') as f:
    f.write(response.content)
```

### JavaScript/TypeScript Example
```javascript
// Query data as JSON
const response = await fetch(
  'http://localhost:8000/api/mdb/query?' + 
  new URLSearchParams({
    start_date: '2024-01-01',
    end_date: '2024-01-31',
    machine_db: 'I6',
    output_format: 'json'
  })
);
const data = await response.json();
console.log(`Found ${data.total_records} records`);

// Download data as CSV
window.open(
  'http://localhost:8000/api/mdb/query?' +
  new URLSearchParams({
    start_date: '2024-01-01',
    end_date: '2024-01-31',
    machine_db: 'I6',
    output_format: 'csv'
  })
);
```

## ODBC Driver Setup

Make sure you have an ODBC driver installed on your system. Common drivers:

- **ODBC Driver 17 for SQL Server** (Recommended)
- **ODBC Driver 13 for SQL Server**
- **ODBC Driver 11 for SQL Server**

### Windows
Download from Microsoft's official website or install via Windows Update.

### Linux
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install curl apt-transport-https

# Download and install Microsoft's package repository
curl https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add -
curl https://packages.microsoft.com/config/ubuntu/20.04/prod.list | sudo tee /etc/apt/sources.list.d/mssql-release.list

# Install ODBC Driver
sudo apt-get update
sudo ACCEPT_EULA=Y apt-get install -y msodbcsql17
```

## Security Considerations

1. **Never commit `.env` files** containing passwords to version control
2. **Use Windows Authentication** when possible for better security
3. **Restrict database user permissions** to read-only for query operations
4. **Use HTTPS** in production environments
5. **Implement authentication/authorization** at the API level if needed

## Notes

- The router automatically determines the table name based on the machine identifier if not specified
- Default table naming convention: `{machine_db}_sunsimulator`
- The system is case-insensitive for machine identifiers (I6, i6, etc.)
- Connection pooling is not implemented; each request creates a new connection
- For better performance with large datasets, consider implementing pagination

