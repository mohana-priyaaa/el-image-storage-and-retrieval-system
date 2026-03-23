import psycopg2
from tests.config import DATABASE_URL


def test_postgres_connection():

    conn = psycopg2.connect(DATABASE_URL)

    cur = conn.cursor()

    cur.execute("SELECT 1")

    result = cur.fetchone()

    assert result[0] == 1

    conn.close()