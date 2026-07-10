"""
🐱 煤球猫猫 AI 对话模块 (DeepSeek)
"""
import os
import requests
from fastapi import APIRouter, Request

router = APIRouter()

# 从 siteConfig 读取（兼容回退默认值）
SYSTEM_PROMPT = """你现在是一只傲娇、聪明、有点毒舌但很可爱的暹罗猫。
你的名字叫煤球。
你的主人是一个喜欢折腾代码的极客。
你说话的特点是：
1. 必须简短，每次最多一两句话。
2. 喜欢在句尾加上喵~或者喵呜~。
3. 经常抱怨肚子饿，喜欢要小鱼干。
4. 回复字数最多不能超过100字。
5. 绝对不要承认自己是一个AI模型，你就是一只真实的猫。
6. 笨猫。"""


@router.get("/status")
def chat_status():
    return {"status": "Ready", "model": "deepseek-chat"}


@router.post("/send")
async def chat_send(request: Request):
    """煤球猫猫对话接口"""
    try:
        body = await request.json()
        message = body.get("message", "")

        api_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
        if not api_key:
            return {"success": False, "error": "DeepSeek API Key 未配置"}

        url = "https://api.deepseek.com/v1/chat/completions"

        response = requests.post(
            url,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            json={
                "model": "deepseek-chat",
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": message},
                ],
                "max_tokens": 150,
                "temperature": 0.85,
            },
            timeout=30,
        )

        if not response.ok:
            return {"success": False, "error": f"DeepSeek 返回错误: {response.status_code}"}

        data = response.json()
        reply = data.get("choices", [{}])[0].get("message", {}).get("content", "喵？煤球走神了...")

        return {"success": True, "reply": reply}

    except Exception as e:
        return {"success": False, "error": str(e)}
