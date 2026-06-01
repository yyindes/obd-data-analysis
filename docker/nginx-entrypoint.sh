#!/bin/sh
# nginx-entrypoint.sh - 等待后端服务就绪后启动 nginx 并定期刷新 upstream

# 等待后端服务就绪
echo "⏳ Waiting for backend services..."

wait_for_service() {
    local host=$1
    local port=$2
    local retries=30
    
    while [ $retries -gt 0 ]; do
        if wget -q --spider "http://${host}:${port}/api/health" 2>/dev/null; then
            echo "✅ ${host}:${port} is ready"
            return 0
        fi
        retries=$((retries - 1))
        sleep 2
    done
    echo "⚠️ ${host}:${port} not ready, continuing anyway..."
    return 1
}

# 等待关键服务 (不包括已移除的 website 服务)
wait_for_service "admin" "3001"
wait_for_service "obd" "3001"

echo "🚀 Starting nginx..."

# 启动 nginx
nginx -g "daemon off;" &
NGINX_PID=$!

# 等待 nginx 启动
sleep 3

# 首次 reload 确保 DNS 解析正确
echo "🔄 Reloading nginx to refresh DNS..."
nginx -s reload

# 定期刷新 (每5分钟)
# while true; do
#     sleep 300
#     echo "🔄 Periodic nginx reload for DNS refresh..."
#     nginx -s reload 2>/dev/null || true
# done &

# 等待 nginx 进程
wait $NGINX_PID
