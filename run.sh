#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "🌾 Starting Kheti Sathi (खेती साथी) Unified Full-Stack Application..."
export PYTHONPATH="$DIR:$PYTHONPATH"

# Check if frontend needs to be built
if [ ! -d "$DIR/frontend/kheti-sathi-frontend/dist" ]; then
    echo "📦 Building React frontend distribution..."
    cd "$DIR/frontend/kheti-sathi-frontend"
    npm install
    npm run build
    cd "$DIR"
fi

echo "🚀 Serving Frontend & Backend on http://localhost:8080 (API at /api/v1)"
exec "$DIR/.venv/bin/python" -m uvicorn kheti_sathi.server:app --host 0.0.0.0 --port 8080
