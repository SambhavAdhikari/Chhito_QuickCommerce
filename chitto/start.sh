#!/bin/bash
echo ""
echo "===================================="
echo "   Chitto v2.0 – Quick Commerce"
echo "===================================="
echo ""
echo "Installing dependencies..."
cd backend
npm install
echo ""
echo "Starting server..."
echo ""
echo "  ➡️  Open: http://localhost:3000"
echo "  👤 Admin: 9800000000 / admin123"
echo "  📱 Login uses OTP (shown in toast for demo)"
echo ""
node server.js
