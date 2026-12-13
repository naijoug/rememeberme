# 010 · LinguaCafe

样本排名第 10，共 **1,498 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/simjanos-dev/LinguaCafe) · [仓库统计 API](https://api.github.com/repos/simjanos-dev/LinguaCafe)

## 从阅读到复习

1. 把电子书、纯文本、网页正文或字幕导入自己的服务，按书和章节组织，再在阅读器里阅读、查询陌生词。
2. 书库保留整份材料。读完一章，用户仍可以从原来的书目范围找词，而不必回忆词条来自哪个网页。
3. 复习接口接收语言、书、章节和练习模式。需要准备某一章时，可以把题目范围限定到这一章。

## 官方文档导读

[产品概览](https://simjanos-dev.github.io/LinguaCafeHome/)配合[安装与升级](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Setup.md)、[阅读与复习手册](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Usage%20and%20features.md)、[常见问题](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/FAQ.md)阅读。另有[在线 Wiki](https://github.com/simjanos-dev/LinguaCafe/wiki/1.-Home)。

## 为什么“练这一章”不等于“复习今天到期的词”

- **建库。** 将网页、电子书、文本、YouTube 或 Jellyfin 字幕作为新书或已有书的一章。简单处理和详细处理提供不同的词元信息。手册提醒章节过长影响渲染，新增短语还可能需要重建多篇材料中的索引。
- **阅读。** 书架按书和章节展示不同状态的词量，帮助选材料。阅读器支持词典弹窗、短语、朗读和部分语言的读音提示。用户可在词汇页检索、编辑和导出。
- **选题。** 章节决定候选范围，模式决定是否只看需复习的内容。比如该章有两个已标记词，其中只有一个到期且另一个无需重学。常规复习返回一个，自由练习可返回两个。
- **跟踪。** 首页和日历分别观察阅读、标记和复习目标。内置分阶段复习可配置，也可用 [Anki 服务](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/app/Services/AnkiApiService.php)新增笔记，按设置处理已有卡片。

## 技术架构与查询规则

[部署定义](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/docker-compose.yml)分为 Web、MySQL、Redis 和 Python 分词服务。PHP/Laravel [导入服务](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/app/Services/ImportService.php)与章节处理把来源材料转成可检索的词和短语，Vue 阅读与复习界面共用这份材料。

[ReviewService](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/app/Services/ReviewService.php#L43-L115)先按用户、语言和负阶段选择词与短语。常规模式再限定到今天或以前到期、或处于重学中的项目。指定材料时，遍历章节处理结果，收集去重的小写词和短语 ID，分别求交集。只要词在这一章出现，就可能入选，不要求当初在这一章收藏。

[作答组件](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/resources/js/components/Review/Review.vue#L570-L651)把单词与短语发往不同更新接口。常规答对可推进阶段或清掉重学标志，答错按阶段回退。练习模式跳过这些进度写入。做一道练习与完成一次计划复习在数据上可以分开。

## 与 Remember Me 和同类的异同

共同点是把阅读材料与之后的复习关联起来。LinguaCafe 先整理材料，适合连续读完一本书。Remember Me 从正在浏览的网页开始，即使同一天读的是互不相关的站点，也能按词聚合。

与 VocabSieve 都适合长篇阅读。LinguaCafe 把书库、阅读器和复习放到同一自托管服务。VocabSieve 允许先在 Kindle 或 KOReader 阅读，之后再批量制卡。

## 给 Remember Me 的设计建议

[站点分组](../../frontend/browser-extension/services/practice-selection.ts)只知道哪条保存历史来自哪个主机。可以在选题前同时显示“本站保存过 12 词，其中 4 词到期”。同一词在本站保存三次只出一道题，切换为自由练习不更改下次日期。文字应明确范围，避免让用户误以为已经索引整站。

## 核查依据

初次调研时的上游提交 `c1ea298ce4`。[README.md](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/README.md) · [ImportController.php](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/app/Http/Controllers/ImportController.php) · [ReviewController.php](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/app/Http/Controllers/ReviewController.php)

[官方文档索引](official-docs.md#p10) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
