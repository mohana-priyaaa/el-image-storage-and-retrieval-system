import pyodbc
import pandas as pd
from typing import List, Dict, Any, Optional
import os
from dotenv import load_dotenv
import logging

logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

def get_available_drivers():
    """Get list of available ODBC drivers on the system."""
    try:
        drivers = pyodbc.drivers()
        return drivers
    except Exception as e:
        logger.error(f"Error getting available drivers: {e}")
        return []

def find_working_driver():
    """Find a working SQL Server driver from available drivers."""
    available_drivers = get_available_drivers()
    
    # Priority list of drivers to try
    preferred_drivers = [
        "ODBC Driver 17 for SQL Server",
        "ODBC Driver 18 for SQL Server",
        "ODBC Driver 13 for SQL Server",
        "ODBC Driver 11 for SQL Server",
        "SQL Server",
        "SQL Server Native Client 11.0",
        "SQL Server Native Client 10.0",
    ]
    
    for driver in preferred_drivers:
        if driver in available_drivers:
            logger.info(f"Found working driver: {driver}")
            return driver
    
    if available_drivers:
        logger.info(f"Using fallback driver: {available_drivers[0]}")
        return available_drivers[0]
    
    return None

class MSSQLConnection:
    def __init__(self, server: str, database: str, username: str = None, password: str = None, 
                 trusted_connection: bool = False, driver: str = None):
        """
        Initialize MSSQL database connection.
        
        Args:
            server: Server name or IP address
            database: Database name
            username: SQL Server username (optional if using Windows authentication)
            password: SQL Server password (optional if using Windows authentication)
            trusted_connection: Use Windows authentication if True
            driver: ODBC driver name (will auto-detect if not provided)
        """
        self.server = server
        self.database = database
        self.username = username
        self.password = password
        self.trusted_connection = trusted_connection
        self.driver = driver or "ODBC Driver 17 for SQL Server"
        self.connection = None
        self.cursor = None
        
    def connect(self):
        """Establish connection to the database."""
        # Try the specified driver first, then fall back to finding a working driver
        drivers_to_try = [self.driver]
        
        # If specified driver doesn't exist, try to find a working one
        if self.driver not in pyodbc.drivers():
            logger.warning(f"Specified driver '{self.driver}' not found. Trying to find alternative driver...")
            working_driver = find_working_driver()
            if working_driver:
                drivers_to_try.append(working_driver)
                self.driver = working_driver
                logger.info(f"Using alternative driver: {self.driver}")
            else:
                available_drivers = get_available_drivers()
                error_msg = f"No suitable ODBC driver found. Available drivers: {available_drivers}"
                logger.error(error_msg)
                raise Exception(error_msg)
        
        # Try each driver
        last_error = None
        for driver in drivers_to_try:
            try:
                if self.trusted_connection:
                    # Windows Authentication
                    connection_string = (
                        f"DRIVER={{{driver}}};"
                        f"SERVER={self.server};"
                        f"DATABASE={self.database};"
                        f"Trusted_Connection=yes;"
                    )
                else:
                    # SQL Server Authentication
                    connection_string = (
                        f"DRIVER={{{driver}}};"
                        f"SERVER={self.server};"
                        f"DATABASE={self.database};"
                        f"UID={self.username};"
                        f"PWD={self.password};"
                    )
                
                self.connection = pyodbc.connect(connection_string)
                self.cursor = self.connection.cursor()
                logger.info(f"Successfully connected to {self.database} on {self.server} using driver: {driver}")
                return True
                
            except pyodbc.Error as e:
                last_error = e
                logger.warning(f"Error connecting with driver '{driver}': {e}")
                continue
        
        # If all drivers failed
        logger.error(f"Failed to connect with all available drivers. Last error: {last_error}")
        return False
    
    def execute_query(self, query: str, params: tuple = None) -> List[Dict[str, Any]]:
        """
        Execute a SELECT query and return results as list of dictionaries.
        
        Args:
            query: SQL query string
            params: Optional tuple of parameters for parameterized queries
            
        Returns:
            List of dictionaries containing query results
        """
        try:
            if params:
                self.cursor.execute(query, params)
            else:
                self.cursor.execute(query)
            
            # Get column names
            columns = [column[0] for column in self.cursor.description]
            
            # Fetch all results and convert to list of dictionaries
            results = []
            for row in self.cursor.fetchall():
                results.append(dict(zip(columns, row)))
            
            logger.info(f"Query executed successfully. Returned {len(results)} rows.")
            return results
            
        except pyodbc.Error as e:
            logger.error(f"Error executing query: {e}")
            return []
    
    def execute_query_df(self, query: str, params: tuple = None) -> pd.DataFrame:
        """
        Execute a SELECT query and return results as pandas DataFrame.
        
        Args:
            query: SQL query string
            params: Optional tuple of parameters for parameterized queries
            
        Returns:
            Pandas DataFrame containing query results
        """
        try:
            if params:
                df = pd.read_sql(query, self.connection, params=params)
            else:
                df = pd.read_sql(query, self.connection)
            
            logger.info(f"Query executed successfully. Returned {len(df)} rows.")
            return df
            
        except Exception as e:
            logger.error(f"Error executing query: {e}")
            return pd.DataFrame()
    
    def execute_non_query(self, query: str, params: tuple = None) -> bool:
        """
        Execute INSERT, UPDATE, DELETE or other non-SELECT queries.
        
        Args:
            query: SQL query string
            params: Optional tuple of parameters for parameterized queries
            
        Returns:
            True if successful, False otherwise
        """
        try:
            if params:
                self.cursor.execute(query, params)
            else:
                self.cursor.execute(query)
            
            self.connection.commit()
            logger.info(f"Query executed successfully. {self.cursor.rowcount} rows affected.")
            return True
            
        except pyodbc.Error as e:
            logger.error(f"Error executing query: {e}")
            self.connection.rollback()
            return False
    
    def close(self):
        """Close database connection."""
        try:
            if self.cursor:
                self.cursor.close()
            if self.connection:
                self.connection.close()
            logger.info("Database connection closed.")
        except Exception as e:
            logger.error(f"Error closing connection: {e}")


def get_database_config(machine_name: str) -> Dict[str, Any]:
    """
    Get database configuration for a specific machine from environment variables.
    
    Args:
        machine_name: Name of the machine (e.g., 'I6', 'VEGA', 'GALAXY')
        
    Returns:
        Dictionary with database connection details
    """
    # Look for environment variables like:
    # I6_DB_SERVER, I6_DB_NAME, I6_DB_USERNAME, I6_DB_PASSWORD
    # Use uppercase machine name
    machine_upper = machine_name.upper()
    
    # Debug: Log what environment variables we're looking for
    logger.info(f"Looking for environment variables for machine: {machine_upper}")
    
    server = os.getenv(f"{machine_upper}_DB_SERVER") or os.getenv("DEFAULT_DB_SERVER")
    database = os.getenv(f"{machine_upper}_DB_NAME") or os.getenv("DEFAULT_DB_NAME")
    username = os.getenv(f"{machine_upper}_DB_USERNAME") or os.getenv("DEFAULT_DB_USERNAME")
    password = os.getenv(f"{machine_upper}_DB_PASSWORD") or os.getenv("DEFAULT_DB_PASSWORD")
    trusted = os.getenv(f"{machine_upper}_DB_TRUSTED", "false").lower() == "true"
    
    # Debug: Log what we found
    logger.info(f"Config for {machine_upper}: server={server}, database={database}, username={username}, password={'***' if password else None}")
    
    # Try to get driver from env, or find a working one
    driver = os.getenv(f"{machine_upper}_DB_DRIVER")
    if not driver:
        working_driver = find_working_driver()
        driver = working_driver or "ODBC Driver 17 for SQL Server"
    
    return {
        "server": server,
        "database": database,
        "username": username,
        "password": password,
        "trusted_connection": trusted,
        "driver": driver
    }

