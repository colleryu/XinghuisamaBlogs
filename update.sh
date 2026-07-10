#!/usr/bin/env bash
# ============================================
# XHBlogs 无损更新脚本 (Linux/macOS)
# ============================================
set -e

# 切换到脚本所在目录
cd "$(dirname "$0")"
echo "🚀 正在运行无损更新器..."

# 查找可用的 Python（优先 python3）
PYTHON_BIN=""
for candidate in python3 python; do
    if command -v "$candidate" &>/dev/null; then
        PYTHON_BIN="$candidate"
        break
    fi
done

if [ -z "$PYTHON_BIN" ]; then
    echo "❌ 错误：未找到 Python！请确保已安装 Python 3。"
    exit 1
fi

"$PYTHON_BIN" update.py
