@echo off
echo.
echo  ====================================
echo   Chitto v2.0 - Quick Commerce Nepal
echo  ====================================
echo.
echo  Installing dependencies...
cd backend
call npm install
echo.
echo  Starting server...
echo.
echo  Open: http://localhost:3000
echo  Admin: 9800000000 / admin123
echo  OTP is shown in a toast (demo mode)
echo.
node server.js
pause
