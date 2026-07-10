import os
import uuid
import time

from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import FileResponse
import requests

router = APIRouter()

# 本地音乐存储目录
CURRENT_API_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(CURRENT_API_DIR, "..", ".."))
MUSIC_UPLOADS_DIR = os.path.join(PROJECT_ROOT, "music_uploads")

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Referer": "https://music.163.com/",
}

# 本地音乐元数据（简单 JSON 文件存储）
LOCAL_META_FILE = os.path.join(MUSIC_UPLOADS_DIR, "_metadata.json")


def _load_metadata() -> dict:
    os.makedirs(MUSIC_UPLOADS_DIR, exist_ok=True)
    if os.path.exists(LOCAL_META_FILE):
        import json
        with open(LOCAL_META_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def _save_metadata(meta: dict):
    os.makedirs(MUSIC_UPLOADS_DIR, exist_ok=True)
    import json
    with open(LOCAL_META_FILE, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)


@router.get("/search/{keyword}")
def search_netease_music(keyword: str, limit: int = 10):
    """🔍 按歌名/歌手搜索网易云歌曲"""
    print(f"\n[API] 🔍 搜索网易云音乐: {keyword}")
    try:
        api_url = f"https://music.163.com/api/search/get?type=1&limit={limit}&s={keyword}"
        response = requests.get(api_url, headers=HEADERS, timeout=8)
        data = response.json()

        songs = []
        for item in data.get("result", {}).get("songs", []):
            songs.append({
                "id": str(item["id"]),
                "name": item["name"],
                "artist": ", ".join(a["name"] for a in item.get("artists", [])),
                "album": item.get("album", {}).get("name", ""),
                "cover": item.get("album", {}).get("picUrl", ""),
            })

        print(f"[API] ✅ 搜索到 {len(songs)} 首歌曲")
        return {"success": True, "data": songs}
    except Exception as e:
        print(f"[API] 💥 搜索失败: {str(e)}")
        return {"success": False, "message": f"搜索失败: {str(e)}"}


@router.get("/query/{song_id}")
def query_netease_music(song_id: str):
    """通过网易云 ID 查询歌曲详情"""
    # 如果不是纯数字，自动转为搜索
    if not song_id.isdigit():
        print(f"[API] 🔄 检测到非纯数字输入 '{song_id}'，自动转为搜索模式")
        return search_netease_music(song_id)

    print(f"\n[API] 🎵 查询网易云歌曲 ID: {song_id}")
    try:
        api_url = f"https://music.163.com/api/song/detail/?id={song_id}&ids=[{song_id}]"
        response = requests.get(api_url, headers=HEADERS, timeout=5)
        print(f"[API] 📡 网易云响应状态码: {response.status_code}")
        data = response.json()

        if data.get("songs") and len(data["songs"]) > 0:
            song = data["songs"][0]
            print(f"[API] ✅ 查询成功: {song['name']} - {song['artists'][0]['name']}")
            return {
                "success": True,
                "data": {
                    "id": song_id,
                    "name": song["name"],
                    "artist": song["artists"][0]["name"],
                    "album": song["album"]["name"],
                    "cover": song["album"]["picUrl"],
                },
            }
        print(f"[API] ❌ ID 查无此歌: {song_id}")
        return {"success": False, "message": "未找到该歌曲，可能是 VIP 歌曲或 ID 错误"}
    except Exception as e:
        print(f"[API] 💥 查询失败: {str(e)}")
        return {"success": False, "message": f"后端请求失败: {str(e)}"}


# ============================================================
# 📁 本地音乐上传与管理
# ============================================================

@router.post("/local/upload")
async def upload_local_music(
    file: UploadFile = File(...),
    title: str = Form(""),
    artist: str = Form("本地音乐"),
    lrc: UploadFile | None = None,
):
    """上传本地 MP3 文件，可选附带 LRC 歌词"""
    if not file.filename or not file.filename.lower().endswith(".mp3"):
        return {"success": False, "message": "仅支持 MP3 格式"}

    os.makedirs(MUSIC_UPLOADS_DIR, exist_ok=True)

    # 生成唯一文件名
    safe_name = str(uuid.uuid4())[:8]
    mp3_filename = f"{safe_name}.mp3"
    mp3_path = os.path.join(MUSIC_UPLOADS_DIR, mp3_filename)

    # 保存 MP3
    content = await file.read()
    if len(content) > 50 * 1024 * 1024:  # 50MB 上限
        return {"success": False, "message": "文件过大，请控制在 50MB 以内"}
    with open(mp3_path, "wb") as f:
        f.write(content)

    # 保存 LRC（如果有）
    lrc_filename = None
    if lrc and lrc.filename:
        lrc_content = await lrc.read()
        if lrc_content:
            lrc_filename = f"{safe_name}.lrc"
            lrc_path = os.path.join(MUSIC_UPLOADS_DIR, lrc_filename)
            with open(lrc_path, "wb") as f:
                f.write(lrc_content)

    # 元数据
    song_title = title.strip() or os.path.splitext(file.filename)[0]
    meta = _load_metadata()
    meta[safe_name] = {
        "id": f"local:{safe_name}",
        "name": song_title,
        "artist": artist.strip() or "本地音乐",
        "filename": mp3_filename,
        "lrc_file": lrc_filename,
        "uploaded_at": time.strftime("%Y-%m-%d %H:%M"),
    }
    _save_metadata(meta)

    print(f"[API] 📁 本地音乐已保存: {song_title} ({mp3_filename})")
    return {"success": True, "data": meta[safe_name]}


@router.get("/local/list")
def list_local_music():
    """列出所有已上传的本地音乐（包括文件暂不可用的条目）"""
    meta = _load_metadata()
    songs = []
    for key, info in meta.items():
        mp3_path = os.path.join(MUSIC_UPLOADS_DIR, info.get("filename", ""))
        # 🌟 即使文件暂时不存在也返回元数据，标记可用状态
        entry = dict(info)
        entry["file_exists"] = os.path.exists(mp3_path)
        songs.append(entry)
    return {"success": True, "data": songs}


@router.get("/local/stream/{filename}")
def stream_local_music(filename: str):
    """流式播放本地 MP3"""
    filepath = os.path.join(MUSIC_UPLOADS_DIR, filename)
    if not os.path.exists(filepath) or not filename.endswith(".mp3"):
        from fastapi.responses import JSONResponse
        return JSONResponse({"success": False, "message": "文件不存在"}, status_code=404)
    return FileResponse(filepath, media_type="audio/mpeg")


@router.get("/local/lrc/{lrc_filename}")
def get_local_lrc(lrc_filename: str):
    """获取本地歌词文件内容"""
    filepath = os.path.join(MUSIC_UPLOADS_DIR, lrc_filename)
    if not os.path.exists(filepath):
        from fastapi.responses import JSONResponse
        return JSONResponse({"success": False, "message": "歌词不存在"}, status_code=404)
    with open(filepath, "r", encoding="utf-8") as f:
        return {"success": True, "lrc": f.read()}


@router.delete("/local/delete/{song_key}")
def delete_local_music(song_key: str):
    """删除本地音乐及其歌词"""
    meta = _load_metadata()
    info = meta.get(song_key)
    if not info:
        return {"success": False, "message": "歌曲不存在"}

    # 删 MP3
    mp3_path = os.path.join(MUSIC_UPLOADS_DIR, info.get("filename", ""))
    if os.path.exists(mp3_path):
        os.remove(mp3_path)

    # 删 LRC
    lrc_file = info.get("lrc_file")
    if lrc_file:
        lrc_path = os.path.join(MUSIC_UPLOADS_DIR, lrc_file)
        if os.path.exists(lrc_path):
            os.remove(lrc_path)

    del meta[song_key]
    _save_metadata(meta)
    print(f"[API] 🗑️ 已删除本地音乐: {info.get('name', song_key)}")
    return {"success": True, "message": "已删除"}