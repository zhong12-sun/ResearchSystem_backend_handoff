@echo off
cd /d "%~dp0"
where php >nul 2>&1
if errorlevel 1 (
  echo PHP is not in PATH. > environment_report.txt
  where php >> environment_report.txt 2>&1
) else (
  php scripts/check_env.php > environment_report.txt 2>&1
)
where mysql >> environment_report.txt 2>&1
where httpd >> environment_report.txt 2>&1
where nginx >> environment_report.txt 2>&1
type environment_report.txt
pause
