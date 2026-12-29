import psycopg

with psycopg.connect("postgresql://postgres@127.0.0.1:55432/postgres",
                     autocommit=True, connect_timeout=5) as connection:
    exists = connection.execute(
        "SELECT 1 FROM pg_database WHERE datname = 'hometally'"
    ).fetchone()
    if not exists:
        connection.execute(
            "CREATE DATABASE hometally ENCODING 'UTF8' TEMPLATE template0 "
            "LC_COLLATE 'C' LC_CTYPE 'C'"
        )
    print("HomeTally database is available.")
