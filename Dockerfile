# 多阶段构建

ARG NODE_BASE_IMAGE=node:18-alpine

# ===== 阶段1: 构建前端 =====
FROM ${NODE_BASE_IMAGE} AS frontend-builder

WORKDIR /app/client

# 复制前端依赖文件
COPY client/package*.json ./

# 安装依赖
RUN npm config set registry https://registry.npmmirror.com && \
    npm ci --only=production=false

# 复制前端源码
COPY client/ ./

# 构建前端
ARG VITE_PUBLIC_BASE_PATH="/"
ARG VITE_API_BASE_URL="/api"
ARG VITE_USE_X_PROJECT_LOGIN="false"
ARG VITE_X_PROJECT_LOGIN_PATH="/"
ARG NODE_OPTIONS="--max-old-space-size=4096"
ENV VITE_PUBLIC_BASE_PATH=${VITE_PUBLIC_BASE_PATH}
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_USE_X_PROJECT_LOGIN=${VITE_USE_X_PROJECT_LOGIN}
ENV VITE_X_PROJECT_LOGIN_PATH=${VITE_X_PROJECT_LOGIN_PATH}
RUN npm run build

# ===== 阶段2: 后端运行时 =====
FROM ${NODE_BASE_IMAGE} AS runtime

# 安装必要的系统依赖
# - tesseract-ocr: OCR识别引擎 + 中英文语言包
# - poppler-utils: PDF转图片工具 (pdftoppm)
# - libreoffice: 办公文档完整转换能力
# - cairo/pango: 图像处理支持
# 安装运行时依赖 (保持 sed 以使用阿里云源)
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories && \
    apk add --no-cache \
    python3 \
    make \
    g++ \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-data-chi_sim \
    tesseract-ocr-data-chi_tra \
    tesseract-ocr-data-eng \
    cairo-dev \
    pango-dev \
    jpeg-dev \
    giflib-dev \
    librsvg-dev \
    pixman-dev \
    pixman-dev \
    pkgconfig \
    docker-cli \
    # LibreOffice 完整功能
    libreoffice-common \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    # 字体支持
    ttf-dejavu \
    ttf-liberation \
    ttf-droid \
    font-noto-cjk \
    fontconfig \
    && fc-cache -fv

WORKDIR /app

# 复制后端依赖文件
COPY server/package*.json ./

# 安装后端依赖（必须成功）
# 安装后端依赖（必须成功）
RUN npm config set registry https://registry.npmmirror.com && \
    npm install --legacy-peer-deps && \
    ls -la node_modules

# 可选：安装 LanceDB 二进制
RUN npm install @lancedb/vectordb-linux-x64-musl 2>/dev/null || echo 'LanceDB binary not available, skipping'

# 复制后端源码
COPY server/ ./

# 从前端构建阶段复制构建产物
COPY --from=frontend-builder /app/client/dist ./public

# 创建数据目录
RUN mkdir -p /app/data /app/uploads /app/vector_db

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=3001

# 暴露端口
EXPOSE 3001

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3001/api/health || exit 1

# 启动命令
CMD ["node", "index.js"]
