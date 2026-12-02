# 小墨高考

[![CI](https://github.com/yumoii789/Gaokao-Academic-Resources/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yumoii789/Gaokao-Academic-Resources/actions/workflows/ci.yml)

面向高考学习的静态网站，包含 **普通高考、春季高考、词汇工作室**。线上地址：

https://yumoii789.github.io/Gaokao-Academic-Resources/

## 当前功能

### 真题与原卷

- 收录 **1,219 份原卷、21,945 道结构化题目、12,082 张题目图片**，支持数学、物理、年份与卷名筛选。
- 支持按试卷阅读、逐题练习和全站搜题；9.46MB 搜索索引仅在首次有效检索时下载，离开时会中止旧请求。
- 题干、答案与解析支持 LaTeX/KaTeX 渲染，图片使用延迟加载。
- AI 助教支持启发式引导、逐步解析、多轮追问及随题目发送图片。
- PDF 在线阅读使用 jsDelivr、fastly、gitmirror 与 GitHub 四路并发探测，首个可用源立即返回，其余请求自动中止。

### 词汇工作室

- **2,768 个去重单词**：140 词精修种子、高考历年真题高频 688 词书、突破高考大纲 2,528 词书；跨书重复词保留全部归属。
- **36 道语法完形题**，覆盖 18 类考点，A/B/C/D 正确答案各 9 题。
- 闪卡、电子词典、英译中、中译英、拼写与语法练习，支持词书及难度筛选。
- 三池抽题权重默认为 **10/25/65**，学习记录、队列和闪卡进度保存在当前浏览器。
- 词典与练习解析可将单词、题目和用户作答带入 AI 助教；AI 链接只预填，不自动发送请求。
- 在线翻译默认 MyMemory，失败时降级到 AI 通道。
- 词汇 AI 对话历史仅保存在页面内存，刷新或离开即清空。

### 管理与平台

- 管理后台支持本机密码、OpenAI 兼容接口地址、API Key、模型列表及图片发送配置。
- 默认 AI 免费通道无需 API Key，也可在后台配置自己的服务。
- 自定义 AI 服务地址仅支持 HTTPS；仅本机开发地址允许 HTTP。地址或模型配置无效时自动回退内置免费通道，模型列表请求也会在发送前校验协议。
- AI 使用上限、访问统计、后台密码和自定义配置均为**当前浏览器本地数据**。
- GitHub Pages 为纯静态部署，不提供真实服务端 IP 限流或服务端统计。
- 支持 PWA manifest、移动端触控与键盘视口、减少动态偏好、焦点管理及主要内容跳转。

## 本地开发

推荐使用 Node.js 24：

~~~bash
npm ci
npm run dev       # http://localhost:3000
~~~

运行检查：

~~~bash
npm run check  # 单元测试 + 词库/语法校验 + TypeScript
~~~

静态导出构建需要临时移出 API 路由：

~~~bash
mv src/app/api .api_stash
trap 'mv .api_stash src/app/api' EXIT
STATIC_EXPORT=1 npm run build
~~~

构建产物输出到 out/。站点 basePath 为 /Gaokao-Academic-Resources。

## 数据目录

- data/*.questions.index.json：试卷与逐题索引。
- public/data/questions/：逐卷结构化题目 JSON。
- public/data/figures/：题目图片。
- public/data/search-index.json：按需加载的全站搜题索引。
- public/data/search-index-version.json：索引内容的 SHA-256 版本文件。前端先校验版本，再优先复用内存或 Cache Storage；版本变化才重新下载大索引，缓存不可用时自动回退网络。在线校验失败但存在有效本地缓存时显示“离线缓存”，可点击“重试在线索引”。
- 索引更新后运行 `npm run search:version` 同步版本文件；CI 会用 `--check` 防止索引与版本不一致。
- 缓存加载、损坏回源和离线行为详见 `docs/search-index-cache.md`。
- data/vocab/ 与 public/data/vocab/：词书清单、索引、分片、语法题库、LICENSE 与 NOTICE。成功加载的词库 JSON 会写入本机缓存，网络失败时优先读缓存；缓存也没有时才保留原有部分失败或 140 词兜底。
- data/mock_data.json：早期种子及离线兜底数据，**不是当前完整题库**。
- src/types.ts：题目与试卷类型定义。

词库数据由 DictionaryData（Apache-2.0）派生；来源、修改和质量边界见：

- docs/vocab-data.md
- docs/vocab-coverage-audit.md
- docs/vocab-design-proposal.md

缺少释义的词条不会被编造，互译练习和闪卡会排除这些词条，拼写练习仍可保留。

## 测试与 CI

.github/workflows/ci.yml 在 main 推送和 Pull Request 时运行：

1. 核心单元测试；
2. 词库与语法数据校验；
3. TypeScript 严格检查；
4. 静态导出构建。

CI 只有 contents: read 权限，不自动部署 gh-pages。main 保存源码，gh-pages 保存静态发布产物。

## 技术栈

Next.js 14 App Router · TypeScript · Tailwind CSS 3 · KaTeX · GitHub Pages
