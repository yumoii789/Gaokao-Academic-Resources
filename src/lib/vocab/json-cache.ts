const VOCAB_CACHE_NAME = 'gaokao-vocab-json-v1';

async function openCache(storage?: CacheStorage): Promise<Cache | null> {
  const target = storage ?? (typeof caches !== 'undefined' ? caches : null);
  if (!target) return null;
  try {
    return await target.open(VOCAB_CACHE_NAME);
  } catch {
    return null;
  }
}

export async function fetchVocabJson<T>(url: string, signal?: AbortSignal, storage?: CacheStorage): Promise<T> {
  const cache = await openCache(storage);
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + url);
    const data = await response.json() as T;
    if (cache) {
      try {
        await cache.put(url, new Response(JSON.stringify(data), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }));
      } catch {
        // 存储失败不影响本次成功加载。
      }
    }
    return data;
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    if (cache) {
      try {
        const cached = await cache.match(url);
        if (cached) return await cached.json() as T;
      } catch {
        // 缓存不可用时继续抛出原始网络错误。
      }
    }
    throw error;
  }
}
