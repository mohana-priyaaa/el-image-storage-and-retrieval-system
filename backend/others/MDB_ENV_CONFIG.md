# MDB Database Configuration

## Environment Variables Required

Create a `.env` file in the backend directory with the following variables:

### I5 Machine Database
```
I5_DB_SERVER=your_i5_server_ip_or_name
I5_DB_NAME=your_i5_database_name
I5_DB_USERNAME=cmtiadmin4
I5_DB_PASSWORD=cmti@2025
I5_DB_TRUSTED=false
I5_DB_DRIVER=ODBC Driver 17 for SQL Server
```

### I6 Machine Database
```
I6_DB_SERVER=your_i6_server_ip_or_name
I6_DB_NAME=your_i6_database_name
I6_DB_USERNAME=cmtiadmin3
I6_DB_PASSWORD=cmti@2025
I6_DB_TRUSTED=false
I6_DB_DRIVER=ODBC Driver 17 for SQL Server
```

### Default Database (Fallback)
```
DEFAULT_DB_SERVER=your_default_server
DEFAULT_DB_NAME=your_default_database
DEFAULT_DB_USERNAME=your_default_username
DEFAULT_DB_PASSWORD=your_default_password
DEFAULT_DB_TRUSTED=false
DEFAULT_DB_DRIVER=ODBC Driver 17 for SQL Server
```

## Table Mapping

- **I5** → `Galaxy_sunsimulator` table
- **I6** → `Vega_sunsimulator` table

## API Endpoints

- `GET /api/mdb/options` - Returns available machine databases for dropdown
- `GET /api/mdb/query` - Query data with date range
- `POST /api/mdb/query` - Query data with date range (POST method)
- `GET /api/mdb/test-connection/{machine_db}` - Test database connection
- `GET /api/mdb/list-tables/{machine_db}` - List all tables in database
- `GET /api/mdb/list-columns/{machine_db}` - List columns in specific table

## Usage Example

```bash
# Get dropdown options
curl http://localhost:8000/api/mdb/options

# Query I5 data
curl "http://localhost:8000/api/mdb/query?machine_db=I5&start_date=2024-01-01&end_date=2024-01-31"

# Query I6 data as CSV
curl "http://localhost:8000/api/mdb/query?machine_db=I6&start_date=2024-01-01&end_date=2024-01-31&output_format=csv"
```
