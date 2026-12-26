@echo off
setlocal
cd /d "%~dp0"
set PYTHONDONTWRITEBYTECODE=1
python -c "import bs4, pypdf" >nul 2>&1
if errorlevel 1 (
  echo Python 3.10+ with beautifulsoup4 and pypdf is required.
  echo See README.md or run: python -m pip install -r requirements.txt
  pause
  exit /b 2
)
python watch.py
if errorlevel 2 (
  pause
  exit /b 2
)
if exist "index.html" start "" "%~dp0index.html"
