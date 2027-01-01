import asyncio
import asyncpg

async def test_password(password):
    try:
        conn = await asyncpg.connect(
            host='localhost',
            port=5432,
            user='postgres',
            password=password,
            database='postgres'
        )
        version = await conn.fetchval('SELECT version()')
        print(f"SUCCESS with password '{password}'! PostgreSQL version: {version}")
        await conn.close()
        return True
    except Exception as e:
        return False

async def main():
    passwords = ['postgres', 'admin', 'password', '123456', 'admin123', 'postgres123', 'Postgres123', 'P@ssw0rd', 'postgres123!', '']
    
    for pwd in passwords:
        print(f"Trying password: '{pwd}'...")
        try:
            conn = await asyncpg.connect(
                host='localhost',
                port=5432,
                user='postgres',
                password=pwd,
                database='postgres'
            )
            print(f"SUCCESS! Password is: '{pwd}'")
            await conn.close()
            return
        except Exception as e:
            pass
    
    print("No common password worked. Please check your PostgreSQL installation.")

asyncio.run(main())