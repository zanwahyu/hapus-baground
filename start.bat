@echo off
cd /d "%~dp0"
echo Menjalankan FotoStudio AI di semua IP jaringan lokal (port 8000)...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
  echo Buka dari HP/Perangkat lain: http:%%a:8000
)
start "" http://127.0.0.1:8000
".venv\Scripts\python.exe" -m uvicorn app:app --host 0.0.0.0 --port 8000
