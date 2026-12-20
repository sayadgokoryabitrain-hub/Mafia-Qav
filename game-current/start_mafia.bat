@echo off
chcp 65001 >nul
title Mafia QAV
cd /d "%~dp0"
python mafia_qav_bot.py
echo.
echo Bot stopped. Press any key to close.
pause >nul
