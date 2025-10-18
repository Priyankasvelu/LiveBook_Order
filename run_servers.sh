#!/bin/bash
# Runner for Live Order Book project (supports both local and cloud deployment)

# Set defaults that can be overridden by environment variables
SNAPSHOT_HOST=${SNAPSHOT_HOST:-0.0.0.0}
SNAPSHOT_PORT=${SNAPSHOT_PORT:-9996}
DASH_HOST=${DASH_HOST:-0.0.0.0}
DASH_PORT=${PORT:-8051}  # Use PORT for Render compatibility
SYMBOL=${SYMBOL:-BTCUSDT}
LEVELS=${LEVELS:-20}
EMIT_MS=${EMIT_MS:-200}
BUCKET_SEC=${BUCKET_SEC:-2}
HISTORY=${HISTORY:-300}

# Choose mode based on RENDER environment variable
if [ -n "$RENDER" ]; then
    # Running in Render - start only one service based on process type
    if [ "$PROCESS_TYPE" = "snapshot" ]; then
        echo "Starting snapshot server in cloud mode..."
        exec python3 live_snapshots_server.py \
            --symbol "$SYMBOL" \
            --host "$SNAPSHOT_HOST" \
            --port "$SNAPSHOT_PORT" \
            --levels "$LEVELS" \
            --emit-ms "$EMIT_MS"
    else
        echo "Starting dashboard in cloud mode..."
        exec python3 dashboard.py \
            --host "$SNAPSHOT_HOST" \
            --port "$SNAPSHOT_PORT" \
            --bucket-sec "$BUCKET_SEC" \
            --history "$HISTORY" \
            --dash-port "$DASH_PORT"
    fi
else
    # Local development mode - start both services
    echo "Starting in local development mode..."
    
    # Start the live snapshot server in background
    echo "Starting live_snapshots_server.py ..."
    python3 live_snapshots_server.py \
        --symbol "$SYMBOL" \
        --host "127.0.0.1" \
        --port "$SNAPSHOT_PORT" \
        --levels "$LEVELS" \
        --emit-ms "$EMIT_MS" &
    
    # Wait a couple seconds to ensure server is up
    sleep 3
    
    # Start the dashboard
    echo "Starting dashboard.py ..."
    python3 dashboard.py \
        --host "127.0.0.1" \
        --port "$SNAPSHOT_PORT" \
        --bucket-sec "$BUCKET_SEC" \
        --history "$HISTORY" \
        --dash-port "$DASH_PORT"
fi
