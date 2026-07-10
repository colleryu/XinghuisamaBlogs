#!/usr/bin/env bash
# ============================================
# 🌟 星辉云端·控制台 Linux/macOS 启动脚本
# ============================================
set -e

# 切换到脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"
echo "[调试] 脚本所在目录：$(pwd)"
echo "[调试] 开始检测 Python 环境..."

PYTHON_BIN=""

# 优先使用项目自带的虚拟环境
# 检查当前目录和上级目录的 .venv
for venv_dir in "$SCRIPT_DIR/.venv" "$SCRIPT_DIR/../.venv"; do
    if [ -f "$venv_dir/bin/python" ]; then
        version=$("$venv_dir/bin/python" --version 2>&1 | grep -oP '\d+\.\d+' | head -1)
        if [ -n "$version" ]; then
            major=$(echo "$version" | cut -d. -f1)
            minor=$(echo "$version" | cut -d. -f2)
            if [ "$major" -eq 3 ] && [ "$minor" -ge 10 ]; then
                PYTHON_BIN="$venv_dir/bin/python"
                echo "[状态] 检测到虚拟环境: $venv_dir (Python $version)"
                break
            fi
        fi
    fi
done

# 如果没找到虚拟环境，查找系统 Python
if [ -z "$PYTHON_BIN" ]; then
    for candidate in python3.12 python3.11 python3.10 python3; do
        if command -v "$candidate" &>/dev/null; then
            version=$("$candidate" --version 2>&1 | grep -oP '\d+\.\d+' | head -1)
            if [ -n "$version" ]; then
                major=$(echo "$version" | cut -d. -f1)
                minor=$(echo "$version" | cut -d. -f2)
                if [ "$major" -eq 3 ] && [ "$minor" -ge 10 ]; then
                    PYTHON_BIN="$candidate"
                    break
                fi
            fi
        fi
    done
fi

if [ -z "$PYTHON_BIN" ]; then
    echo "❌ 错误：未找到 Python 3.10+ 环境！"
    echo "🔍 请确保已安装 Python 3.10 或更高版本。"
    echo "   Ubuntu/Debian: sudo apt install python3.12 python3.12-venv"
    echo "   Arch:          sudo pacman -S python"
    echo "   Fedora:        sudo dnf install python3.12"
    exit 1
fi

echo "[状态] 正在调用 $PYTHON_BIN ..."

# 🌟 从 .env 文件加载 API Key（如果存在）
if [ -f "$SCRIPT_DIR/.env" ]; then
    set -a
    source "$SCRIPT_DIR/.env"
    set +a
fi

"$PYTHON_BIN" run_me.py

echo "✅ 程序执行完成"
