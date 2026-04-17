@echo off
:menu
cls
echo =========================================================
echo TICKET MANAGEMENT SYSTEM - LAN SERVER MANAGER v1.3.2
echo =========================================================
echo [1] Iniciar Servidor (Abre em nova janela)
echo [2] Parar Servidor (Encerra o processo Python)
echo [3] Checar Status do Servidor
echo [4] Sair
echo =========================================================
set /p op=Escolha uma opcao: 
if "%op%"=="1" goto start
if "%op%"=="2" goto stop
if "%op%"=="3" goto status
if "%op%"=="4" goto exit
goto menu

:start
echo Iniciando servidor web local (Backend: Python + DB)...
echo O sistema estara disponivel no IP desta maquina.
echo Acesse no navegador: http://localhost:8000
start "Ticket Server" cmd /c "python server.py"
echo Servidor inciado na porta 8000.
pause
goto menu

:stop
echo Encerrando servidor Python...
taskkill /IM python.exe /T /F
echo Servidor parado.
pause
goto menu

:status
echo Checando conexao com local: http://localhost:8000
python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/', timeout=2)" >nul 2>&1
if %errorlevel% equ 0 (
    echo [ OK ] Servidor ONLINE e acessivel.
) else (
    echo [ X ] Servidor OFFLINE ou nao operando nesta porta.
)
echo.
pause
goto menu

:exit
exit
