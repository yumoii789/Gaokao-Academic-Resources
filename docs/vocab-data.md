# 静态词库（data/vocab / public/data/vocab）

由 `scripts/vocab/build-vocab.mjs` 从 [DictionaryData](https://github.com/wenmin-wu/DictionaryData)（Apache-2.0）确定性生成，可随时重跑复现。设计依据：docs/vocab-design-proposal.md §6。

## 目录布局（§6.1）

- data/vocab/ 与 public/data/vocab/ 内容逐字节一致（构建时镜像，前者供脚本/适配器，后者供静态 fetch）。
- 运行时使用 Promise.allSettled 加载各词书：单书或分片失败仅跳过该项，成功词书继续按顺序合并；清单获取失败或全部加载失败时才回退到 140 词兜底池。
- 成功加载的词库 JSON 会写入 Cache Storage；网络失败时优先读取缓存，缓存也没有时才执行上述跳过或回退，AbortError 不会被旧缓存吞掉。
- books.json — 全局清单：schemaVersion、generator、sourceStats（源数据行数指纹）、difficultyMapping、每本书的 id/kind/fillLevel/missingFields/wordCount/chunkFiles/stats。
- index.<slug>.json — 每本书的轻量索引：id/word/difficulty + count/chunkCount/chunkFiles。
- words.<slug>.NNN.json — 词条分片，≤500 词/片；首片 001。
- grammar.gk.json — 语法完形题库，36 题；原 12 题 ID 保留，联网与缓存均失败时回退 seed.ts 的 12 题。
- LICENSE（Apache-2.0 原文随数据分发）+ NOTICE.md。

书：gk-core-140（种子 140 词，1 片，147 KB）、gk688（高考历年真题核心高频688，689 唯一词 / 2 片，372 KB）、gk-outline-2528（突破高考大纲词汇，2,527 唯一词 / 6 片）。三书与 140 词运行时兜底按小写 headword 合并后为 2,768 个唯一词。

## gk688 词数口径

relation_book_word 中该书 799 行 = 核心高频688词汇 688 行 + 核心扩展110词汇 111 行，其中 110 词同时出现在两个 tag。构建按 (tagRank, bv_order) 排序去重（保留高优先级 tag 的顺序），得 689 唯一词（688 + 1 个仅扩展词）。6 词无翻译，标 needsReview: true。

## 词条 schema（§6.2，对齐 src/lib/vocab/types.ts）

公共字段：id（DictionaryData 词 id，种子书同源）、word、phoneticUk/Us、frequency、difficulty（1/2/3，映射 difficultyRaw≤3→1、4-6→2、≥7→3）、difficultyRaw、ackRate、translation（展示用）、translationRaw（CSV 原文，审计留档）、senses[{pos,zh,exampleEn?,exampleZh?,exampleSource?}]、needsReview?。

种子书（gk-core-140，fillLevel=full）额外：grammar + grammarSource: 'ai-draft-v1'、forms（WordForms 键：plural/past/pastParticiple/presentParticiple/thirdPerson/comparative/superlative）+ formsSource（'irregular-table-v1' | 'rule-morph-v1'）。介词/连词/副词类（despite 等）无可派生屈折，省略 forms。例句 provenance：exampleSource = 'seed-mock-v1'（取自 @data/mock_data.json）或 'ai-draft-v1'（AI 起草，仅种子书 140 词允许）。

当前 gk-core-140 的 140 个 headword 均位于 A–E 字母范围，其中 69 个动词带过去式字段；不规则动词表目前只需覆盖 bid，不规则名词表覆盖 crisis。不要把这一例外表视为全字母完整表，扩充种子范围时必须重新审计不规则词。

词形生成使用公开字段 past / pastParticiple / presentParticiple / thirdPerson / plural / comparative / superlative。多音节动词默认不双写，admit、commit、embarrass 等末音节重读例外显式列入 FORCE_DOUBLE；比较级采用单音节 -er/-est、双音节 y 结尾 -ier/-iest、其余双音节及以上 more/most 的保守规则，典型样例由 tests/vocab-forms.test.cjs 固化。

词典书（gk688 / gk-outline-2528，fillLevel='dictionary-only'，missingFields: ['senses.example','grammar','forms']）：额外带 unit（原书 tag）+ order（原书 bv_order）；不携带 grammar/forms/例句。

## 数据来源与质量边界

- 源表：word.csv（70,164 词）、word_translation.csv（103,855 对，121 行解析失败计入 badTranslationLines）、book.csv（583 行）、relation_book_word.zip（1,044,580 行）。行数为本次解析计数，作为 sourceStats 指纹。
- gk688 的 translation/senses 直接取自词典 CSV（translationRaw === translation），语义切分为启发式（13 词多义切分）；~6 词翻译为空（needsReview）。源数据个别行有脏字符（如 characteristic 的 //），保留原文不修饰。
- 种子书的例句/语法为 AI 起草（草稿质量），forms 由规则+不规则表生成；均带 provenance 字段，不冒充词典数据。

## 复现

\`\`\`bash
node scripts/vocab/build-vocab.mjs --dict D:/mo/dshweb/DictionaryData
node scripts/vocab/validate-vocab.mjs
node scripts/vocab/validate-grammar.mjs
\`\`\`

默认输出 --out data/vocab 并镜像到 --mirror public/data/vocab；种子词（AI 例句/语法）来自 data/vocab_seed.json 与 scripts/vocab/enrichment/seed-part{1,2,3}.json，其余全部确定性解析，无时间戳，重跑 diff 为空。默认同时生成 gk-core-140、gk688 与 gk-outline-2528；种子书扩词时更新 seed 输入后重跑即可，也可用 --book 指定逗号分隔的源书 ID。

## 许可

DictionaryData 为 Apache-2.0；LICENSE 原文随 data/vocab 与 public/data/vocab 分发，来源与变更见 NOTICE.md。

## gk-outline-2528 词数口径与质量边界

源书标称 2,528 词，构建去重后为 2,527 唯一词；62 词无翻译，64 词标记 needsReview。空释义保持为空，不伪造内容。

## 后续

- grammar.gk.json 已生成 36 题（基础 11 / 进阶 17 / 冲刺 8，18 类考点，A/B/C/D 正确答案各 9 题）；前 12 题来自 seed.ts，0013-0036 为 AI 辅助撰写并经 schema 校验。build-vocab.mjs 重建词书时保留并镜像该文件。
- dictionary-only 词的例句、语法与词形仍待精修；运行时已挂载 data/vocab 分片，闪卡与其他词汇页面共用统一词池。sourceBooks 保留跨书多重归属，词典/闪卡/练习可按任一词书完整筛选；agriculture、conservative 两组历史大小写变体以 legacyIds/legacyWords 保持队列与进度兼容。词典每次渲染 50 条，按需显示更多。
