@echo off
psql -U postgres -c "SELECT version();"
pause