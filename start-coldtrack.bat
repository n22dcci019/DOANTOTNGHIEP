@echo off
chcp 65001 >nul
echo ==========================================
echo   KHOI DONG HE THONG COLDTRACK (LOCAL)
echo ==========================================

echo [1/5] Kiem tra va khoi dong Supabase local...
cd /d d:\DoAnTotNghiep\coldtrack-be
call npm run db:start

echo [2/5] Dong container api-1 cu (tranh trung cong 3000) va bat ingest + publisher (EMQX Cloud)...
docker stop coldtrack-be-api-1 >nul 2>&1
docker start coldtrack-be-ingest-1 coldtrack-be-publisher-1 >nul 2>&1

echo [3/5] Build va khoi dong Backend API (coldtrack-be)...
start "ColdTrack Backend API" cmd /k "cd /d d:\DoAnTotNghiep\coldtrack-be && set CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://enchilada-sleek-undefined.ngrok-free.dev&& npm run build && npm run start:api"

echo [4/5] Khoi dong Web Dashboard (coldtrack-web)...
start "ColdTrack Web Dashboard" cmd /k "cd /d d:\DoAnTotNghiep\coldtrack-web && npm run dev"

echo [5/5] Khoi dong Ngrok tunnel...
start "ColdTrack Ngrok" cmd /k "ngrok http --url=enchilada-sleek-undefined.ngrok-free.dev 5173"

timeout /t 6 /nobreak >nul
start https://enchilada-sleek-undefined.ngrok-free.dev

echo.
echo Da khoi dong xong tat ca dich vu!
echo LUU Y: Giu mo 3 cua so (Backend API, Web Dashboard, Ngrok) trong suot luc su dung.
pause
