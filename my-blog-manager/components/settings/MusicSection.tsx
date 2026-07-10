import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Music } from 'lucide-react';

export default function MusicSection({ formData, handleUpdate, pushToQueue, musicDetails, queryMusic, queryLoading, queryResult, queryResultList, confirmAddMusic, removeSong }: any) {
  // 🌟 本地上传状态
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadLrc, setUploadLrc] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // 🌟 自动保存 cloudMusicIds 到后端 siteConfig.ts（上传/删除后立即持久化，无需手动操作）
  const autoSaveCloudMusicIds = async (ids: string[]) => {
    try {
      await fetch('/api/config/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates: { cloudMusicIds: ids } }),
      });
    } catch (e) {
      console.error('自动保存 cloudMusicIds 失败:', e);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    setUploading(true);

    const form = new FormData();
    form.append('file', uploadFile);
    form.append('title', uploadTitle.trim() || uploadFile.name.replace(/\.mp3$/i, ''));
    form.append('artist', uploadArtist.trim() || '本地音乐');
    if (uploadLrc) form.append('lrc', uploadLrc);

    try {
      const res = await fetch('/api/music/local/upload', { method: 'POST', body: form });
      const data = await res.json();
      if (data.success) {
        // 直接加入歌单
        const newId = data.data.id;
        const newIds = formData.cloudMusicIds.some((id: string) => String(id) === newId)
          ? formData.cloudMusicIds
          : [...formData.cloudMusicIds, newId];
        handleUpdate('cloudMusicIds', newIds);
        // 🌟 立即持久化到 siteConfig.ts，防止重启后丢失
        autoSaveCloudMusicIds(newIds);
        // 重置表单
        setUploadFile(null);
        setUploadTitle('');
        setUploadArtist('');
        setUploadLrc(null);
        alert(`✅ ${data.data.name} 已上传并加入歌单！`);
      } else {
        alert(`❌ 上传失败: ${data.message}`);
      }
    } catch {
      alert('❌ 上传通道异常');
    } finally {
      setUploading(false);
    }
  };
  return (
    <motion.section initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl border border-white/50 dark:border-slate-800/50 rounded-[40px] p-8 shadow-2xl">
      <h2 className="text-xl font-black text-slate-800 dark:text-white mb-8">🎵 歌单管理与查询</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-3">
          <p className="text-[10px] font-black text-slate-400 uppercase ml-1 mb-4">当前绑定的网易云 ID ({formData.cloudMusicIds.length})</p>
          <div className="max-h-[400px] overflow-y-auto pr-2 space-y-2 custom-scrollbar">
            {formData.cloudMusicIds.map((id: string, index: number) => {
              const detail = musicDetails[id];
              return (
                <div key={index} className="flex justify-between items-center p-3 bg-white/40 dark:bg-slate-800/40 rounded-2xl border border-white/20 group">
                  <div className="flex items-center gap-3">
                    {detail?.cover ? (
                      <img src={detail.cover} alt="cover" className="w-10 h-10 rounded-lg object-cover shadow-sm" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-700 animate-pulse flex items-center justify-center text-xs">💿</div>
                    )}
                    <div className="flex flex-col">
                      {detail ? (
                        <>
                          <span className={`text-sm font-bold line-clamp-1 ${detail.error ? 'text-red-500' : 'text-slate-800 dark:text-white'}`}>{detail.name}</span>
                          {!detail.error && <span className="text-[10px] text-slate-500 font-medium">{detail.artist}</span>}
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">正在解析...</span>
                      )}
                      <span className="text-[10px] font-mono text-pink-500 mt-0.5">#{id}</span>
                    </div>
                  </div>
                  <button onClick={() => removeSong(index)} className="w-8 h-8 shrink-0 rounded-lg bg-red-500/10 text-red-500 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500 hover:text-white flex items-center justify-center">✕</button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-3xl p-6 space-y-6">
          <p className="text-[10px] font-black text-slate-400 uppercase">搜索歌曲（支持 ID 或歌名）</p>
          <div className="flex gap-2">
            <input type="text" placeholder="输入歌曲 ID 或歌名搜索" value={formData.newMusicId} onChange={e => handleUpdate('newMusicId', e.target.value)} className="flex-1 bg-white dark:bg-slate-900 border-none rounded-2xl px-4 py-3 text-sm outline-none shadow-sm" />
            <button onClick={queryMusic} disabled={queryLoading} className="px-6 py-3 bg-pink-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-pink-500/20 disabled:opacity-50">
              {queryLoading ? "请求中..." : "🔍 搜索"}
            </button>
          </div>

          {/* 👇 🌟 搜索结果列表（按歌名搜索时返回多条） */}
          <AnimatePresence>
            {queryResultList && queryResultList.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                <p className="text-[10px] font-black text-pink-500 ml-1">搜索结果（{queryResultList.length} 首）</p>
                {queryResultList.map((song: any) => (
                  <motion.div key={song.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex justify-between items-center p-3 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-pink-500/10">
                    <div className="flex items-center gap-3 min-w-0">
                      {song.cover ? (
                        <img src={song.cover} alt="cover" className="w-10 h-10 rounded-lg object-cover shadow-sm shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs shrink-0">🎵</div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold line-clamp-1">{song.name}</p>
                        <p className="text-[10px] text-slate-500 line-clamp-1">{song.artist} · {song.album}</p>
                        <p className="text-[10px] font-mono text-pink-400 mt-0.5">ID: {song.id}</p>
                      </div>
                    </div>
                    <button onClick={() => confirmAddMusic(song)} className="px-4 py-2 bg-pink-500 text-white rounded-xl text-[10px] font-black shrink-0 hover:bg-pink-600 transition-colors ml-2">
                      ➕ 添加
                    </button>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 👇 单曲查询结果（按 ID 精准查询） */}
          <AnimatePresence>
            {queryResult && !queryResult.error && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="p-3 bg-white dark:bg-slate-900 rounded-2xl border-2 border-green-500/30 flex justify-between items-center shadow-xl">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={queryResult.cover} alt="cover" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-black text-green-600">单曲查询</p>
                    <p className="text-xs font-bold line-clamp-1">{queryResult.name}</p>
                    <p className="text-[10px] text-slate-500 line-clamp-1">{queryResult.artist}</p>
                  </div>
                </div>
                <button onClick={() => confirmAddMusic()} className="px-3 py-2 bg-green-500 text-white rounded-xl text-[10px] font-black shrink-0 hover:bg-green-600 transition-colors ml-2">存入列表</button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 🌟 本地上传区域 */}
          <div className="border-t border-slate-300/50 dark:border-slate-600/50 pt-6 space-y-4">
            <div className="flex items-center gap-2">
              <Upload size={14} className="text-emerald-500" />
              <p className="text-[10px] font-black text-slate-400 uppercase">上传本地 MP3 音乐</p>
            </div>

            {/* 文件选择 */}
            <div className="space-y-3">
              <label className="flex items-center gap-3 p-3 bg-white/60 dark:bg-slate-900/60 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-emerald-500 transition-colors cursor-pointer">
                <Music size={18} className="text-emerald-500 shrink-0" />
                <span className="text-xs text-slate-500 truncate flex-1">
                  {uploadFile ? uploadFile.name : '点击选择 MP3 文件...'}
                </span>
                <input type="file" accept=".mp3" className="hidden" onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setUploadFile(f);
                    if (!uploadTitle) setUploadTitle(f.name.replace(/\.mp3$/i, ''));
                  }
                }} />
              </label>

              {/* 歌曲信息 */}
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="歌曲名（可选）" value={uploadTitle}
                  onChange={e => setUploadTitle(e.target.value)}
                  className="bg-white dark:bg-slate-900 border-none rounded-xl px-3 py-2.5 text-xs outline-none shadow-sm" />
                <input type="text" placeholder="歌手（可选）" value={uploadArtist}
                  onChange={e => setUploadArtist(e.target.value)}
                  className="bg-white dark:bg-slate-900 border-none rounded-xl px-3 py-2.5 text-xs outline-none shadow-sm" />
              </div>

              {/* LRC 歌词 */}
              <label className="flex items-center gap-2 px-3 py-2 bg-white/40 dark:bg-slate-900/40 rounded-xl text-xs text-slate-400 cursor-pointer hover:text-emerald-500 transition-colors">
                <span>📝</span>
                <span className="flex-1">{uploadLrc ? uploadLrc.name : '附带 LRC 歌词文件（可选）'}</span>
                <input type="file" accept=".lrc" className="hidden" onChange={e => setUploadLrc(e.target.files?.[0] || null)} />
              </label>

              <button onClick={handleUpload} disabled={!uploadFile || uploading}
                className="w-full py-3 bg-emerald-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-emerald-500/20 disabled:opacity-40 active:scale-95 transition-all">
                {uploading ? '正在上传...' : '📤 上传并加入歌单'}
              </button>
            </div>
          </div>

          {/* 【核心修复】：加上了真正的更新 key (cloudMusicIds) 和新数组 */}
          <button
            onClick={() => pushToQueue('网易云歌单', 'cloudMusicIds', formData.cloudMusicIds)}
            className="w-full py-4 bg-indigo-500 text-white rounded-2xl text-sm font-black shadow-xl mt-4 active:scale-95 transition-all"
          >
            暂存音乐修改
          </button>
        </div>
      </div>
    </motion.section>
  );
}