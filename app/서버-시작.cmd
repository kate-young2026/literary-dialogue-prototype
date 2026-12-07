@echo off
cd /d "%~dp0"
echo Starting the local classroom app at http://127.0.0.1:4173/
node --env-file-if-exists=.env server.mjs
pause
