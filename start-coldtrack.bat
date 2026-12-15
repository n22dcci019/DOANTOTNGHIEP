@echo off
chcp 65001 >nul
echo ==========================================
echo   KHOI DONG HE THONG COLDTRACK (LOCAL)
echo ==========================================

echo [1/5] Kiem tra va khoi dong Supabase local...
cd /d d:\DoAnTotNghiep\coldtrack-be
call npm run db:start

echo [2/5] Xoa container api-1 cu (tranh trung cong 3000) va cap nhat ingest + publisher (EMQX Cloud)...
docker rm -f coldtrack-be-api-1 >nul 2>&1
call docker compose -f compose.yaml -f compose.cloud.yaml --env-file .env.cloud up -d --build ingest publisher

echo [3/5] Build va khoi dong Backend API (coldtrack-be)...
start "ColdTrack Backend API" cmd /k "cd /d d:\DoAnTotNghiep\coldtrack-be && set CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://observer-sandstone-commute.ngrok-free.dev&& npm run build && npm run start:api"

echo [4/5] Khoi dong Web Dashboard (coldtrack-web)...
start "ColdTrack Web Dashboard" cmd /k "cd /d d:\DoAnTotNghiep\coldtrack-web && npm run dev"

echo [5/5] Khoi dong Ngrok tunnel...
start "ColdTrack Ngrok" cmd /k "ngrok http --url=observer-sandstone-commute.ngrok-free.dev 5173"

timeout /t 6 /nobreak >nul
start https://observer-sandstone-commute.ngrok-free.dev

echo.
echo Da khoi dong xong tat ca dich vu!
echo LUU Y: Giu mo 3 cua so (Backend API, Web Dashboard, Ngrok) trong suot luc su dung.
pause
