@echo off
cd /d "%~dp0"
where php >nul 2>&1
if errorlevel 1 (
  echo PHP is not in PATH. Configure PHP in phpStudy or add it to PATH.
  pause
  exit /b 1
)
php -S 127.0.0.1:8000 -t public public/router.php
