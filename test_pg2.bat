@echo off
set PATH=%PATH%;C:\Program Files\PostgreSQL\19\bin
psql -U postgres -c "SELECT version();"
pause