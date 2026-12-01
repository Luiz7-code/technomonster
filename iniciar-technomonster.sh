#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PYTHON=${PYTHON:-python3}

if ! command -v "$PYTHON" >/dev/null 2>&1; then
  echo "Erro: Python 3 não encontrado. Instale-o ou defina PYTHON para o executável Python 3." >&2
  exit 1
fi

if ! "$PYTHON" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)'; then
  echo "Erro: é necessário Python 3.8 ou superior." >&2
  exit 1
fi

PROJECT_ID=$("$PYTHON" -c 'import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode("utf-8")).hexdigest()[:16])' "$ROOT")
GAME_URL=http://127.0.0.1:8765/index.html
LOG_DIR=${XDG_CACHE_HOME:-"$HOME/.cache"}/technomonster
LOG_FILE=$LOG_DIR/local-save.log
mkdir -p "$LOG_DIR"

health_project() {
  "$PYTHON" -c 'import json,sys,urllib.request; data=json.load(urllib.request.urlopen("http://127.0.0.1:8765/arcade/health",timeout=0.4)); print(data.get("project",""))' 2>/dev/null || true
}

RUNNING_PROJECT=$(health_project)
if [ "$RUNNING_PROJECT" != "$PROJECT_ID" ]; then
  if [ -n "$RUNNING_PROJECT" ]; then
    echo "Erro: a porta 8765 está servindo outra cópia do TechnoMonster. Feche-a antes de iniciar esta pasta." >&2
    exit 1
  fi

  nohup "$PYTHON" "$ROOT/arcade/local-save.py" >>"$LOG_FILE" 2>&1 </dev/null &
  SERVER_PID=$!
  attempt=0
  while [ "$attempt" -lt 24 ]; do
    RUNNING_PROJECT=$(health_project)
    if [ "$RUNNING_PROJECT" = "$PROJECT_ID" ]; then break; fi
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "Erro: o auxiliar local não iniciou. Consulte $LOG_FILE" >&2
      exit 1
    fi
    attempt=$((attempt + 1))
    sleep 0.25
  done
  if [ "$RUNNING_PROJECT" != "$PROJECT_ID" ]; then
    echo "Erro: o auxiliar não respondeu em 127.0.0.1:8765. Consulte $LOG_FILE" >&2
    exit 1
  fi
fi

if [ -n "${TECHNOMONSTER_BROWSER:-}" ]; then
  if ! command -v "$TECHNOMONSTER_BROWSER" >/dev/null 2>&1; then
    echo "Erro: o navegador definido em TECHNOMONSTER_BROWSER não foi encontrado." >&2
    exit 1
  fi
  "$TECHNOMONSTER_BROWSER" "$GAME_URL" >/dev/null 2>&1 &
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$GAME_URL" >/dev/null 2>&1 &
else
  echo "Auxiliar pronto. Abra este endereço no navegador: $GAME_URL"
  exit 0
fi

echo "TechnoMonster iniciado: $GAME_URL"
