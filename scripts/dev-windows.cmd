@echo off
rem Launch the AIYOUMOVIE Windows app from this working tree.
rem See scripts\dev-windows.ps1 for options.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0dev-windows.ps1" %*
exit /b %ERRORLEVEL%
