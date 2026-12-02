# 全站搜题索引缓存

## 文件与职责

- `public/data/search-index.json`：完整搜题索引，约 9.46MB，按需加载。
- `public/data/search-index-version.json`：`schemaVersion`、索引 SHA-256 和字节数。
- `src/lib/search-index-cache.ts`：版本校验、内存缓存、Cache Storage 和离线读取。
- `QuestionBrowser`：只在进入全文搜题且关键词至少两个字时加载索引。

## 加载顺序

1. 以 `no-store` 读取版本文件，避免浏览器长期缓存旧版本。
2. 版本相同且内存有数据时直接复用。
3. 检查 Cache Storage 中的 `x-search-index-version`；匹配则读取缓存。
4. 版本变化或缓存缺失时下载大索引，并写入带版本头的缓存。
5. Cache API 不可用、读取失败或写入失败均不阻断网络加载。

缓存内容进入组件前由 `isSearchIndexPayload` 校验：试卷字段和题目四元组必须完整。损坏缓存会删除并回源；网络结构错误不会写入缓存。

## 离线行为

在线版本校验失败时，组件尝试读取上次有效缓存：

- 有有效缓存：继续搜题，并显示「离线缓存」和「重试在线索引」。
- 无有效缓存：显示错误提示和重试入口。

本页只描述搜题索引；词库 JSON 的离线回退由 `src/lib/vocab/json-cache.ts` 单独处理。上述机制不代表整站 HTML、图片或 PDF 都已离线可用。

## 更新与验收

索引更新后运行：

```bash
npm run search:version
```

本地完整检查：

```bash
npm run check
```

单独校验版本：

```bash
npm run search:version -- --check
```

CI 同样执行 `--check`，索引内容或字节数变化但版本文件未同步时失败。相关测试位于 `tests/search-index-cache.test.cjs` 和 `tests/search-version.test.cjs`。
