#!/bin/bash
# usage: qa/run.sh <script.mjs>
cd "$(dirname "$0")/.."
export PATH=/workspace/.node/bin:$PATH
export PLAYWRIGHT_BROWSERS_PATH=/workspace/.headless/browsers
export LD_LIBRARY_PATH=/workspace/.headless/libs/all/usr/lib/x86_64-linux-gnu:/workspace/.headless/libs/all/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH}
PORT=${QA_PORT:-8891}
python3 -m http.server $PORT --bind 127.0.0.1 >/tmp/beetale-server.log 2>&1 &
SP=$!
sleep 0.6
QA_PORT=$PORT node "$1"
RC=$?
kill $SP 2>/dev/null
exit $RC
