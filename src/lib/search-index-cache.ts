export const SEARCH_INDEX_URL = '/Gaokao-Academic-Resources/data/search-index.json';
export const SEARCH_INDEX_VERSION_URL = '/Gaokao-Academic-Resources/data/search-index-version.json';
export const SEARCH_INDEX_CACHE_NAME = 'gaokao-search-index-v1';
const VERSION_HEADER = 'x-search-index-version';

export type SearchIndexPayload = {
  papers: { id: string; name: string; year: number; subject: string; track: string }[];
  items: [number, string, number, string][];
};

export function isSearchIndexPayload(value: unknown): value is SearchIndexPayload {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<SearchIndexPayload>;
  return Array.isArray(data.papers) && data.papers.every((paper) =>
    !!paper && typeof paper === 'object' &&
    typeof paper.id === 'string' && typeof paper.name === 'string' &&
    typeof paper.year === 'number' && Number.isFinite(paper.year) &&
    typeof paper.subject === 'string' && typeof paper.track === 'string'
  ) && Array.isArray(data.items) && data.items.every((item) =>
    Array.isArray(item) && item.length === 4 &&
    typeof item[0] === 'number' && Number.isFinite(item[0]) &&
    typeof item[1] === 'string' && typeof item[2] === 'number' &&
    Number.isFinite(item[2]) && typeof item[3] === 'string'
  );
}

type VersionManifest = { schemaVersion: number; sha256: string; bytes: number };
let memoryVersion: string | null = null;
let memoryData: unknown = null;

export function clearSearchIndexMemoryCache(): void {
  memoryVersion = null;
  memoryData = null;
}

async function fetchJson<T>(url: string, signal?: AbortSignal, cache?: RequestCache): Promise<T> {
  const response = await fetch(url, { signal, cache });
  if (!response.ok) throw new Error('索引请求失败（HTTP ' + response.status + '）');
  return response.json() as Promise<T>;
}

async function readVersion(signal?: AbortSignal): Promise<string> {
  const data = await fetchJson<Partial<VersionManifest>>(SEARCH_INDEX_VERSION_URL, signal, 'no-store');
  if (data.schemaVersion !== 1 || typeof data.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(data.sha256)) {
    throw new Error('索引版本文件格式无效');
  }
  return data.sha256;
}

async function openCache(storage?: CacheStorage): Promise<Cache | null> {
  const target = storage ?? (typeof caches !== 'undefined' ? caches : null);
  if (!target) return null;
  try {
    return await target.open(SEARCH_INDEX_CACHE_NAME);
  } catch {
    return null;
  }
}

export async function readCachedSearchIndex<T>(storage?: CacheStorage): Promise<T | null> {
  const cache = await openCache(storage);
  if (!cache) return null;
  try {
    const cached = await cache.match(SEARCH_INDEX_URL);
    return cached ? await cached.json() as T : null;
  } catch {
    return null;
  }
}

export async function loadSearchIndexWithCache<T>(signal?: AbortSignal, storage?: CacheStorage, validate?: (data: unknown) => boolean): Promise<T> {
  const version = await readVersion(signal);
  if (memoryVersion === version && memoryData !== null) return memoryData as T;
  const cache = await openCache(storage);
  if (cache) {
    try {
      const cached = await cache.match(SEARCH_INDEX_URL);
      if (cached && cached.headers.get(VERSION_HEADER) === version) {
        const data = await cached.json() as T;
        if (!validate || validate(data)) {
          memoryVersion = version;
          memoryData = data;
          return data;
        }
        await cache.delete(SEARCH_INDEX_URL);
      } else if (cached) {
        await cache.delete(SEARCH_INDEX_URL);
      }
    } catch {
      // Cache API 失败时继续走网络，不能阻断搜题。
    }
  }
  const data = await fetchJson<T>(SEARCH_INDEX_URL, signal);
  if (validate && !validate(data)) throw new Error('索引内容格式无效');
  memoryVersion = version;
  memoryData = data;
  if (cache) {
    try {
      await cache.put(SEARCH_INDEX_URL, new Response(JSON.stringify(data), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Search-Index-Version': version },
      }));
    } catch {
      // 存储空间不足等错误不影响本次搜索结果。
    }
  }
  return data;
}
