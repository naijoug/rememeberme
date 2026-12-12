# GitHub 同类产品调研

下表保留调研时的产品基准。浏览器后续已加入到期复习、原句填空、本轮重练和按命中记录制卡，见 [Remember Me 功能借鉴优先级与后续建议](../plans/feature-priorities.md)。

本次收录 **15 个至少有 100 stars 的公开项目**。如果只看与 Remember Me 最接近的使用场景，建议先读三篇。简约翻译展示了如何在生词本中保留原句和网址，BlueSea 会在后续页面高亮旧词，Read Frog 则把阅读笔记变成到期复习卡。[简约翻译](002-kiss-translator.md) · [BlueSea](011-bluesea.md) · [Read Frog](004-read-frog.md)

## 按 GitHub stars 排名

2026-12-11（洛杉矶）读取各仓库 GitHub REST API 的 `stargazers_count`，按整数降序排列。编号表示入选样本内的名次。点击产品名可查看从阅读到复习的流程、与 Remember Me 及其他产品的异同、仓库统计接口和固定到提交的来源。

| 排名 | 产品 | GitHub stars | 从哪里开始 | 保存什么 | 如何再学 |
| ---: | --- | ---: | --- | --- | --- |
| 基准 | Remember Me | — | 网页选中英文词 | 每次主动保存的词形、时间、释义、原句、URL | 浏览器跟写与听写，Apple 客户端原句复习 |
| 001 | [Pot](001-pot-desktop.md) | 19,291 | 桌面划词、剪贴板、截图 OCR | 选中文本、译文，可附读音 | 送入 Anki、欧路等生词本 |
| 002 | [简约翻译 KISS Translator](002-kiss-translator.md) | 13,739 | 网页划词、双语页面、YouTube 字幕 | 收藏词、释义、可选原句和网址 | 检索生词本，导出 TXT、CSV、Markdown |
| 003 | [沙拉查词 Saladict](003-ext-saladict.md) | 13,484 | 网页、PDF 划词 | 生词、上下文、标题、URL | 生词本，可经 AnkiConnect 制卡 |
| 004 | [Read Frog](004-read-frog.md) | 10,696 | 网页划词、双语阅读 | 结构化笔记、释义、例句 | Notebase 制卡，在线到期复习 |
| 005 | [Yomitan](005-yomitan.md) | 2,993 | 网页取词、多辞书弹窗 | 词典字段、原句、URL、音频 | AnkiConnect 制卡 |
| 006 | [Lute v3](006-lute-v3.md) | 1,663 | 书库阅读、点词编辑 | 释义、掌握状态、词形关系 | 查阅书中例句，可导出 Anki |
| 007 | [达达 Dadda](007-dadda-translate-crx.md) | 1,637 | Chrome 网页划词 | 生词、例句、出处、提醒阶段 | 五阶段弹窗提醒，可同步外部词本 |
| 008 | [在线词典助手 ODH](008-odh.md) | 1,618 | 网页或 pdf.js 中选词、短语 | 指定的义项、可编辑原句、网址、音频 | 经 AnkiConnect 直接制卡 |
| 009 | [asbplayer](009-asbplayer.md) | 1,561 | 视频字幕、时间轴 | 字幕句、音频片段、画面 | 重复播放，导出多媒体 Anki 卡 |
| 010 | [LinguaCafe](010-linguacafe.md) | 1,498 | 自托管书库与阅读器 | 书、章节及其中的词汇 | 内置复习，可按书或章节取题 |
| 011 | [BlueSea](011-bluesea.md) | 1,239 | 网页划词、后续页面自动高亮 | 本地词本、按日期和页面统计的词频、复习等级 | 按间隔弹出单词或展示卡片 |
| 012 | [Dictionariez](012-dictionariez.md) | 719 | 网页双击、多词典窗口 | 查词历史、句子、来源、时间 | 搜索历史、导出 CSV 或送 AnkiWeb |
| 013 | [掰it](013-bai-it.md) | 600 | 英文网页拆句、悬浮查词 | 句子学习记录、当天生词出现次数 | 断句练习、今日生词、标记掌握 |
| 014 | [VocabSieve](014-vocabsieve.md) | 557 | 桌面采句、EPUB、阅读器批注 | 原句、目标词、释义、读音 | 批量制作 Anki 句子卡 |
| 015 | [OpenKoto](015-openkoto.md) | 479 | 导入文章、电子书或字幕 | 词汇包、可回看的来源片段 | iOS 端三档评分与间隔复习 |

## 横向比较

### 同一个词出现三次、查询两次、主动保存一次

假设三篇文章都出现了 *charge*，分别指收费、指控和充电。读者查了后两次，只在第三篇点击保存。几种产品会留下不同的线索。

| 想知道什么 | 可用的线索 | 对照产品 |
| --- | --- | --- |
| 这个词多常出现？ | BlueSea 汇总已收录词的页面词频，掰it 汇总当天句子记录中的生词。采集开始的时间和范围会影响结果，不能从一次收藏倒推前三篇的总次数。 | [BlueSea](011-bluesea.md) · [掰it](013-bai-it.md) |
| 我在哪篇文章里查过“指控”？ | Dictionariez 可在查询历史中按原句和来源搜索。只保存了“充电”那次的 Remember Me 词条，历史里只有第三篇的记录。 | [Dictionariez](012-dictionariez.md) · [Remember Me 保存逻辑](../../frontend/browser-extension/services/cloud-vocabulary.ts) |
| 下次再收藏 *charge* 会怎样？ | 简约翻译在网页中切换该词的收藏状态。Remember Me 再次主动保存会追加一条带时间、释义和出处的历史，计数可单独清零。 | [简约翻译](002-kiss-translator.md) · [Remember Me 词库](../../frontend/browser-extension/services/cloud-vocabulary.ts) |
| 怎样单独练习“充电”这个意思？ | ODH 可指定义项并修剪原句，沙拉查词可把原句做成挖空题，Yomitan 可分别取目标词及其前后文。三者均可把结果交给 Anki。 | [ODH](008-odh.md) · [沙拉查词](003-ext-saladict.md) · [Yomitan](005-yomitan.md) |
| 遇到 *charged*，如何关联已经学过的 *charge*？ | Lute 可以手动关联词形并同步掌握状态。VocabSieve 会在查词时还原词形。两种做法分别影响学习进度与词典检索。 | [Lute](006-lute-v3.md) · [VocabSieve](014-vocabsieve.md) |

### 哪些行为会影响下次复习？

- **处理提醒。** 达达的历史版将点击或关闭弹窗视作进入下一阶段。BlueSea 则要求区分认识和不认识，后者会让复习间隔回到起点。[达达](007-dadda-translate-crx.md) · [BlueSea](011-bluesea.md)
- **给记忆难度评分。** Read Frog 的四档反馈可以区分“想起来了”和“很容易”。OpenKoto iOS 用三档反馈，并让不确定的词在本轮再次出现。两者都可以在阅读结束后继续复习。[Read Frog](004-read-frog.md) · [OpenKoto](015-openkoto.md)
- **实际拼写。** Remember Me 浏览器端用答错、跳过和提示使用情况安排本轮重试。用户在练习中拼错一次，词库中的主动保存次数仍由阅读时的保存行为决定。[练习规则](../../frontend/browser-extension/docs/behavior.md) · [练习引擎](../../frontend/browser-extension/services/practice-engine.ts)

### 回忆一个词需要多少上下文？

网页的原句与网址可以帮助区分义项。材料换成扫描图片时，Pot 可以先用 OCR 取词。材料换成台词时，asbplayer 会把语速、发音和画面一起带入卡片。长篇阅读还涉及练习范围，LinguaCafe 可按书或章节取题，VocabSieve 可把读完一章时积累的批注集中制卡。[Pot](001-pot-desktop.md) · [asbplayer](009-asbplayer.md) · [LinguaCafe](010-linguacafe.md) · [VocabSieve](014-vocabsieve.md)

## 采样范围与证据

从 GitHub 的 `划词 生词 in:readme stars:>=100`、`language learning reading in:description stars:>=100` 等检索结果、上一轮样本和相关项目中筛选。入选产品至少覆盖阅读取词、保存语境或词汇、后续复习三步中的两步。排除纯翻译接口、词典数据集、通用卡片引擎和重复分支。stars 反映仓库关注度，功能相似度按上面的具体任务比较。

保留有参考价值的历史实现。Pot 仓库已归档，达达公告功能迁移，掰it 只保留历史源码，BlueSea 最近一次推送在 2022 年。功能核查依据为项目文档和源码快照，未逐一安装验证当前商店版本及第三方服务。[Pot](001-pot-desktop.md) · [达达](007-dadda-translate-crx.md) · [掰it](013-bai-it.md) · [BlueSea](011-bluesea.md)

Remember Me 以本次工作树 `0d69c62` 为基准，区分浏览器与 Apple 的入口。浏览器查词优先用有效缓存，缺失时向服务端查词；翻译也经公共查询接口。词库保存在本地，账号同步需显式启用。[查词路径](../../frontend/browser-extension/services/server-lookup.ts) · [翻译路径](../../frontend/browser-extension/services/translation.ts) · [词库与同步](../../frontend/browser-extension/services/cloud-vocabulary.ts) · [Apple 原句复习](../../frontend/apple/Packages/RememberMeUI/Sources/RememberMeUI/ReviewCardContent.swift)
