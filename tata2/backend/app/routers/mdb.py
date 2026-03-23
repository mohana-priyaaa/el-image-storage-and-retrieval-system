from fastapi import APIRouter, HTTPException, Query, Depends
from fastapi.responses import StreamingResponse, JSONResponse
from typing import Optional, Dict, Any
from datetime import datetime, date
from pydantic import BaseModel
import io
import logging
import json
from ..services.db_service import MSSQLConnection, get_database_config

logger = logging.getLogger(__name__)

def serialize_datetime(obj):
    """Custom JSON serializer for datetime objects."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    elif isinstance(obj, date):
        return obj.isoformat()
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")

router = APIRouter(
    prefix="/api/mdb",
    tags=["Machine Database"],
    responses={404: {"description": "Not found"}},
)

class DateRangeQuery(BaseModel):
    start_date: date
    end_date: date
    machine_db: str  # e.g., "I6", "VEGA", "GALAXY"
    table_name: Optional[str] = None  # Optional table name
    date_column: Optional[str] = "Date"  # Column name for date filtering
    format: Optional[str] = "json"  # "json" or "csv"
    module_id: Optional[str] = None  # Optional module ID for filtering


@router.get("/options")
async def get_mdb_options() -> Dict[str, Any]:
    """
    Options for MDB dropdowns: available machine databases and default table names.
    """
    try:
        machines = [
            {"value": "I5", "label": "I5", "default_table": "Galaxy_sunsimulator"},
            {"value": "I6", "label": "I6", "default_table": "Vega_sunsimulator"},
            {"value": "I7", "label": "I7", "default_table": "Mercury_sunsimulator"},
        ]
        return {"machines": machines}
    except Exception as e:
        logger.error(f"Error building MDB options: {e}")
        raise HTTPException(status_code=500, detail="Failed to load MDB options")


@router.get("/debug-env")
async def debug_environment() -> Dict[str, Any]:
    """
    Debug endpoint to check what environment variables are available.
    """
    import os
    from dotenv import load_dotenv
    
    # Try to load .env file
    env_path = os.path.join(os.path.dirname(__file__), "..", "..", ".env")
    load_result = load_dotenv(env_path)
    
    # Get all environment variables that start with I5_ or I6_
    env_vars = {}
    for key, value in os.environ.items():
        if key.startswith(("I5_", "I6_", "DEFAULT_")):
            env_vars[key] = value
    
    return {
        "env_file_loaded": load_result,
        "env_file_path": env_path,
        "env_file_exists": os.path.exists(env_path),
        "relevant_env_vars": env_vars,
        "all_env_vars": dict(os.environ)  # Be careful with this in production!
    }


@router.get("/debug-config/{machine_db}")
async def debug_database_config(machine_db: str) -> Dict[str, Any]:
    """
    Debug endpoint to see what get_database_config returns for a specific machine.
    """
    try:
        db_config = get_database_config(machine_db)
        return {
            "machine_db": machine_db,
            "config": db_config,
            "server_exists": bool(db_config.get("server")),
            "database_exists": bool(db_config.get("database")),
            "username_exists": bool(db_config.get("username")),
            "password_exists": bool(db_config.get("password")),
        }
    except Exception as e:
        return {
            "machine_db": machine_db,
            "error": str(e),
            "config": None
        }


@router.get("/query")
async def query_machine_database(
    start_date: date = Query(..., description="Start date for the query range"),
    end_date: date = Query(..., description="End date for the query range"),
    machine_db: str = Query(..., description="Machine database identifier (e.g., I6, VEGA, GALAXY)"),
    table_name: Optional[str] = Query(None, description="Table name to query (default: auto-detect)"),
    date_column: str = Query("Date", description="Column name for date filtering"),
    output_format: str = Query("json", description="Output format: 'json' or 'csv'"),
    module_id: Optional[str] = Query(None, description="Optional module ID to filter by")
) -> Any:
    """
    Query machine database for data within a date range.
    
    Returns data in JSON format or as downloadable CSV.
    """
    try:
        # Validate date range
        if start_date > end_date:
            raise HTTPException(
                status_code=400,
                detail="Start date must be before end date"
            )
        
        # Get database configuration from environment
        db_config = get_database_config(machine_db)
        
        if not db_config["server"] or not db_config["database"]:
            raise HTTPException(
                status_code=400,
                detail=f"Database configuration not found for machine '{machine_db}'. "
                       f"Please set environment variables like {machine_db.upper()}_DB_SERVER, "
                       f"{machine_db.upper()}_DB_NAME, etc."
            )
        
        # Import here to avoid circular imports
        from ..services.db_service import get_available_drivers
        available_drivers = get_available_drivers()
        
        # Create database connection
        db = MSSQLConnection(
            server=db_config["server"],
            database=db_config["database"],
            username=db_config["username"],
            password=db_config["password"],
            trusted_connection=db_config["trusted_connection"],
            driver=db_config["driver"]
        )
        
        try:
            if not db.connect():
                error_detail = (
                    f"Failed to connect to {machine_db} database. "
                    f"Available drivers: {available_drivers}. "
                    f"Please install an ODBC driver for SQL Server."
                )
                raise HTTPException(
                    status_code=500,
                    detail=error_detail
                )
        except Exception as e:
            error_detail = (
                f"Failed to connect to {machine_db} database: {str(e)}. "
                f"Available drivers: {available_drivers}. "
                f"Please install an ODBC driver for SQL Server if none are installed."
            )
            raise HTTPException(
                status_code=500,
                detail=error_detail
            )
        
        try:
            # Determine table name if not provided
            if not table_name:
                # Map explicit table names for known machines
                table_mapping = {
                    "I5": "Galaxy_sunsimulator",
                    "I6": "Vega_sunsimulator",
                    "I7": "Mercury_sunsimulator",
                }
                table_name = table_mapping.get(machine_db.upper(), f"{machine_db}_sunsimulator")
            
            # Use only the 'Date' column for filtering
            date_column = "Date"
            
            # Build the query with optional module_id filter
            # Need to find ID column and module ID column, then lookup ID from module_id value
            id_column = None
            module_id_column = None
            actual_id_value = None
            
            if module_id:
                try:
                    # First, find the ID column (primary key or ID column)
                    id_column_query = """
                        SELECT COLUMN_NAME 
                        FROM INFORMATION_SCHEMA.COLUMNS 
                        WHERE TABLE_NAME = ? 
                        AND (COLUMN_NAME = 'ID' OR COLUMN_NAME = 'Id' OR COLUMN_NAME = 'id' OR COLUMN_NAME LIKE '%ID' OR COLUMN_NAME LIKE '%Id')
                        ORDER BY CASE 
                            WHEN COLUMN_NAME = 'ID' THEN 1
                            WHEN COLUMN_NAME = 'Id' THEN 2
                            WHEN COLUMN_NAME = 'id' THEN 3
                            ELSE 4
                        END
                    """
                    id_column_results = db.execute_query(id_column_query, (table_name,))
                    if id_column_results:
                        id_column = id_column_results[0]["COLUMN_NAME"]
                    
                    # Find the module ID column (the column that stores module ID values)
                    module_id_column_query = """
                        SELECT COLUMN_NAME 
                        FROM INFORMATION_SCHEMA.COLUMNS 
                        WHERE TABLE_NAME = ? 
                        AND (COLUMN_NAME LIKE '%Module%ID%' OR COLUMN_NAME LIKE '%module%id%' OR COLUMN_NAME = 'ModuleID' OR COLUMN_NAME = 'Module_ID' OR COLUMN_NAME = 'module_id')
                    """
                    module_id_column_results = db.execute_query(module_id_column_query, (table_name,))
                    if module_id_column_results:
                        module_id_column = module_id_column_results[0]["COLUMN_NAME"]
                    else:
                        # Try to find by sampling
                        check_query = f"SELECT TOP 1 * FROM {table_name}"
                        sample = db.execute_query(check_query)
                        if sample:
                            for col in sample[0].keys():
                                if 'module' in col.lower() and 'id' in col.lower() and col != id_column:
                                    module_id_column = col
                                    break
                    
                    # If we have both ID column and module ID column, lookup the ID from module_id value
                    if id_column and module_id_column:
                        safe_id_col = f"[{id_column}]" if not id_column.startswith('[') else id_column
                        safe_module_id_col = f"[{module_id_column}]" if not module_id_column.startswith('[') else module_id_column
                        
                        lookup_query = f"""
                            SELECT TOP 1 {safe_id_col}
                            FROM {table_name}
                            WHERE {safe_module_id_col} = ?
                        """
                        lookup_results = db.execute_query(lookup_query, (module_id,))
                        if lookup_results:
                            actual_id_value = lookup_results[0][id_column]
                        else:
                            logger.warning(f"No ID found for module_id '{module_id}' in column '{module_id_column}'")
                    elif module_id_column:
                        # If only module_id_column exists, use it directly
                        actual_id_value = module_id
                    elif id_column:
                        # If only ID column exists, try to use module_id as ID directly
                        actual_id_value = module_id
                        # Try to convert to integer if possible
                        try:
                            actual_id_value = int(module_id)
                        except ValueError:
                            pass
                    
                    # Validate column names
                    if id_column and not all(c.isalnum() or c in ['_', '[', ']'] for c in id_column):
                        logger.warning(f"Invalid ID column name detected: {id_column}, skipping ID filter")
                        id_column = None
                    if module_id_column and not all(c.isalnum() or c in ['_', '[', ']'] for c in module_id_column):
                        logger.warning(f"Invalid module ID column name detected: {module_id_column}, skipping module ID filter")
                        module_id_column = None
                        
                except Exception as e:
                    logger.warning(f"Could not determine ID or module ID column: {e}")
                    id_column = None
                    module_id_column = None
            
            # Build WHERE clause
            where_conditions = [f"{date_column} >= ?", f"{date_column} <= ?"]
            params = [start_date, end_date]
            
            if actual_id_value is not None and id_column:
                # Filter by ID column using the looked-up ID value
                safe_id_col = f"[{id_column}]" if not id_column.startswith('[') else id_column
                where_conditions.append(f"{safe_id_col} = ?")
                params.append(actual_id_value)
            elif module_id and module_id_column and actual_id_value is None:
                # Fallback: use module_id_column directly if lookup failed
                safe_module_id_col = f"[{module_id_column}]" if not module_id_column.startswith('[') else module_id_column
                where_conditions.append(f"{safe_module_id_col} = ?")
                params.append(module_id)
            
            where_clause = " AND ".join(where_conditions)
            
            # Build the query
            query = f"""
                SELECT * 
                FROM {table_name}
                WHERE {where_clause}
                ORDER BY {date_column}
            """
            
            params = tuple(params)
            
            # Execute query based on output format
            if output_format.lower() == "csv":
                # Return as CSV
                df = db.execute_query_df(query, params)
                
                if df.empty:
                    raise HTTPException(
                        status_code=404,
                        detail=f"No data found in {table_name} for the specified date range"
                    )
                
                # Convert to CSV
                csv_buffer = io.StringIO()
                df.to_csv(csv_buffer, index=False)
                csv_content = csv_buffer.getvalue()
                
                # Create streaming response
                def generate():
                    yield csv_content
                
                return StreamingResponse(
                    generate(),
                    media_type="text/csv",
                    headers={
                        "Content-Disposition": f"attachment; filename={machine_db}_{start_date}_{end_date}.csv"
                    }
                )
            else:
                # Return as JSON
                results = db.execute_query(query, params)
                
                if not results:
                    raise HTTPException(
                        status_code=404,
                        detail=f"No data found in {table_name} for the specified date range"
                    )
                
                # Serialize datetime objects in results
                serialized_results = []
                for row in results:
                    serialized_row = {}
                    for key, value in row.items():
                        if isinstance(value, (datetime, date)):
                            serialized_row[key] = value.isoformat()
                        else:
                            serialized_row[key] = value
                    serialized_results.append(serialized_row)
                
                response_data = {
                    "machine_db": machine_db,
                    "start_date": str(start_date),
                    "end_date": str(end_date),
                    "total_records": len(results),
                    "data": serialized_results
                }
                if module_id:
                    response_data["module_id"] = module_id
                
                return JSONResponse(content=response_data)
                
        finally:
            db.close()
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error querying database: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error querying database: {str(e)}"
        )


@router.post("/query")
async def query_machine_database_post(
    date_range: DateRangeQuery
) -> Any:
    """
    Query machine database for data within a date range using POST method.
    
    Returns data in JSON format or as downloadable CSV.
    """
    return await query_machine_database(
        start_date=date_range.start_date,
        end_date=date_range.end_date,
        machine_db=date_range.machine_db,
        table_name=date_range.table_name,
        date_column=date_range.date_column,
        output_format=date_range.format,
        module_id=date_range.module_id
    )


@router.get("/test-connection/{machine_db}")
async def test_database_connection(machine_db: str) -> Dict[str, Any]:
    """
    Test database connection for a specific machine.
    """
    try:
        # Get database configuration
        db_config = get_database_config(machine_db)
        
        if not db_config["server"] or not db_config["database"]:
            raise HTTPException(
                status_code=400,
                detail=f"Database configuration not found for machine '{machine_db}'"
            )
        
        # Get available drivers
        from ..services.db_service import get_available_drivers
        available_drivers = get_available_drivers()
        
        # Attempt to connect
        try:
            db = MSSQLConnection(
                server=db_config["server"],
                database=db_config["database"],
                username=db_config["username"],
                password=db_config["password"],
                trusted_connection=db_config["trusted_connection"],
                driver=db_config["driver"]
            )
            
            connection_success = db.connect()
            
            if connection_success:
                # Try a simple query
                try:
                    result = db.execute_query("SELECT 1 as test")
                    query_success = len(result) > 0
                except Exception as e:
                    query_success = False
                    query_error = str(e)
                
                db.close()
                
                return {
                    "machine_db": machine_db,
                    "connection_status": "success" if connection_success and query_success else "partial",
                    "server": db_config["server"],
                    "database": db_config["database"],
                    "driver_used": db.driver,
                    "available_drivers": available_drivers,
                    "details": {
                        "connected": connection_success,
                        "query_working": query_success if connection_success else False,
                        "error": query_error if not query_success else None
                    }
                }
            else:
                db.close()
                return {
                    "machine_db": machine_db,
                    "connection_status": "failed",
                    "server": db_config["server"],
                    "database": db_config["database"],
                    "driver_tried": db_config["driver"],
                    "available_drivers": available_drivers,
                    "details": {
                        "connected": False,
                        "error": "Failed to establish connection"
                    }
                }
        except Exception as conn_error:
            return {
                "machine_db": machine_db,
                "connection_status": "failed",
                "server": db_config["server"],
                "database": db_config["database"],
                "available_drivers": available_drivers,
                "details": {
                    "connected": False,
                    "error": str(conn_error)
                }
            }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error testing connection: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error testing database connection: {str(e)}"
        )


@router.get("/drivers")
async def list_available_drivers() -> Dict[str, Any]:
    """
    List all available ODBC drivers on the system.
    """
    try:
        from ..services.db_service import get_available_drivers, find_working_driver
        available_drivers = get_available_drivers()
        
        return {
            "total_drivers": len(available_drivers),
            "drivers": available_drivers,
            "recommended_driver": find_working_driver() if available_drivers else None
        }
    except Exception as e:
        logger.error(f"Error listing drivers: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error listing ODBC drivers: {str(e)}"
        )


@router.get("/list-tables/{machine_db}")
async def list_tables(machine_db: str) -> Dict[str, Any]:
    """
    List all tables in the specified machine database.
    """
    try:
        # Get database configuration
        db_config = get_database_config(machine_db)
        
        if not db_config["server"] or not db_config["database"]:
            raise HTTPException(
                status_code=400,
                detail=f"Database configuration not found for machine '{machine_db}'"
            )
        
        # Connect to database
        db = MSSQLConnection(
            server=db_config["server"],
            database=db_config["database"],
            username=db_config["username"],
            password=db_config["password"],
            trusted_connection=db_config["trusted_connection"],
            driver=db_config["driver"]
        )
        
        if not db.connect():
            raise HTTPException(
                status_code=500,
                detail=f"Failed to connect to {machine_db} database"
            )
        
        try:
            # Query to get all tables
            query = """
                SELECT TABLE_NAME 
                FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_TYPE = 'BASE TABLE'
                ORDER BY TABLE_NAME
            """
            
            results = db.execute_query(query)
            tables = [row["TABLE_NAME"] for row in results]
            
            return {
                "machine_db": machine_db,
                "database": db_config["database"],
                "total_tables": len(tables),
                "tables": tables
            }
            
        finally:
            db.close()
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error listing tables: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error listing tables: {str(e)}"
        )


@router.get("/list-columns/{machine_db}")
async def list_columns(
    machine_db: str,
    table_name: str = Query(..., description="Name of the table to inspect")
) -> Dict[str, Any]:
    """
    List all columns in a specified table, with special focus on datetime columns.
    """
    try:
        # Get database configuration
        db_config = get_database_config(machine_db)
        
        if not db_config["server"] or not db_config["database"]:
            raise HTTPException(
                status_code=400,
                detail=f"Database configuration not found for machine '{machine_db}'"
            )
        
        # Connect to database
        db = MSSQLConnection(
            server=db_config["server"],
            database=db_config["database"],
            username=db_config["username"],
            password=db_config["password"],
            trusted_connection=db_config["trusted_connection"],
            driver=db_config["driver"]
        )
        
        if not db.connect():
            raise HTTPException(
                status_code=500,
                detail=f"Failed to connect to {machine_db} database"
            )
        
        try:
            # Query to get all columns
            query = """
                SELECT 
                    COLUMN_NAME,
                    DATA_TYPE,
                    IS_NULLABLE,
                    CHARACTER_MAXIMUM_LENGTH,
                    NUMERIC_PRECISION,
                    NUMERIC_SCALE
                FROM INFORMATION_SCHEMA.COLUMNS 
                WHERE TABLE_NAME = ?
                ORDER BY ORDINAL_POSITION
            """
            
            results = db.execute_query(query, (table_name,))
            
            # Separate datetime columns for easy reference
            datetime_columns = [
                col["COLUMN_NAME"] for col in results 
                if col["DATA_TYPE"].lower() in ['datetime', 'datetime2', 'date', 'smalldatetime', 'timestamp']
            ]
            
            return {
                "machine_db": machine_db,
                "table_name": table_name,
                "total_columns": len(results),
                "datetime_columns": datetime_columns,
                "recommended_date_column": datetime_columns[0] if datetime_columns else None,
                "columns": results
            }
            
        finally:
            db.close()
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error listing columns: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error listing columns: {str(e)}"
        )

