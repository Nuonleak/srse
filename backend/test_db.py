import asyncio
import asyncpg

async def test_connection():
    try:
        conn = await asyncpg.connect(
            host='localhost',
            port=5432,
            user='postgres',
            password='postgres',
            database='csl_dictionary'
        )
        version = await conn.fetchval('SELECT version()')
        print(f"Connected successfully! PostgreSQL version: {version}")
        await conn.close()
        return True
    except Exception as e:
        print(f"Connection failed: {e}")
        return False

asyncio.run(test_connection())