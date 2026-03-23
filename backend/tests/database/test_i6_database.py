import pyodbc
from tests.config import I6_DB_SERVER, I6_DB_NAME, I6_DB_USERNAME, I6_DB_PASSWORD


def test_i6_database():

    conn = pyodbc.connect(
        f"DRIVER={{ODBC Driver 17 for SQL Server}};"
        f"SERVER={I6_DB_SERVER};"
        f"DATABASE={I6_DB_NAME};"
        f"UID={I6_DB_USERNAME};"
        f"PWD={I6_DB_PASSWORD}"
    )

    cursor = conn.cursor()

    cursor.execute("SELECT 1")

    result = cursor.fetchone()

    assert result[0] == 1