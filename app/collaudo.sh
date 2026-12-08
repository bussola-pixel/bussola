#!/usr/bin/env bash
# Installa l'app su un telefono virtuale, la apre e controlla che funzioni.
set -u
ID=io.github.bussolapixel.bussola
adb install -r apk/app-debug.apk || { echo "::error::installazione non riuscita"; exit 1; }
adb shell pm grant $ID android.permission.ACCESS_COARSE_LOCATION
adb shell pm grant $ID android.permission.ACCESS_FINE_LOCATION
adb shell settings put secure location_mode 3
adb emu geo fix 9.1900 45.4642
adb logcat -c
adb shell am start -W -n $ID/.MainActivity
sleep 20
PID=$(adb shell pidof $ID | tr -d '\r')
if [ -z "$PID" ]; then
  echo "::error title=App chiusa::$(adb logcat -d -s AndroidRuntime:E | tail -25 | sed ':a;N;$!ba;s/\n/%0A/g')"; exit 1
fi
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
( for i in $(seq 1 20); do adb emu geo fix 9.1900 45.4642 >/dev/null; sleep 2; done ) &
echo "::notice title=Registro della pagina::$(adb logcat -d | grep -E 'Capacitor/Console|chromium' | tail -20 | cut -c1-300 | sed 's/%/%25/g' | sed ':a;N;$!ba;s/
/%0A/g')"
echo "::notice title=Barre::$(adb shell wm size | tr -d '') $(adb shell wm density | tr -d '')%0A$(adb shell dumpsys window | grep -E 'type=(statusBars|navigationBars) frame' | head -4 | tr -d '' | sed ':a;N;$!ba;s/
/%0A/g')"
node app/collaudo.mjs; ESITO=$?
adb exec-out screencap -p > schermata.png
exit $ESITO
