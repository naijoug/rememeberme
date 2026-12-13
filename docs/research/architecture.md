# 从保存到复习，15 个产品如何组织数据

[调研总览](README.md) · [官方文档索引](official-docs.md) · [首版功能进度](../plans/feature-priorities.md)

做决定前先明确一件事。用户第二次保存 *charge*，是想把它从清单里移除、修正上一次翻译，还是多记住一种用法？这个选择会决定数据如何去重、搜索返回什么、下一次考哪一句，以及导出几张卡。

下面分别列出上游实现、Remember Me 现状和可验证的下一步。产品名链接到对应源码分析。各行只比较与学习流程相关的部分，外部服务的内部实现不在核查范围内。

## 按系统边界比较

| 产品 | 入口与运行位置 | 主要记录与去重方式 | 谁负责后续学习 |
| --- | --- | --- | --- |
| [Pot](001-pot-desktop.md) | Rust 系统入口、React 翻译窗 | SQLite 按翻译结果存历史，另选收藏服务 | Anki、欧路等外部词本 |
| [简约翻译](002-kiss-translator.md) | 网页、字幕、文件分别处理，扩展后台调用服务 | 词表按词作键，切换、批量合并和字幕写入的语义不同 | 生词本检索、文件导出 |
| [沙拉查词](003-ext-saladict.md) | 网页或 PDF 浮窗，扩展后台管理同步 | IndexedDB 分查询历史和生词本，时间键识别记录 | 本地整理或生成外部挖空笔记 |
| [Read Frog](004-read-frog.md) | 扩展执行动作，连接在线笔记库 | 动作结果映射到行与列，模板再从行生成卡片 | 在线复习，扩展读取今日统计 |
| [Yomitan](005-yomitan.md) | 浏览器扫描和本地辞书查询 | 页面词形经语言转换匹配辞书，制卡另按字段查重 | Anki 模型、牌组及重复策略 |
| [Lute](006-lute-v3.md) | Flask 阅读服务、语言解析器、SQLite | 书页关联词条，父子关系与状态联动分开 | 阅读标记、书库例句和可选导出 |
| [达达](007-dadda-translate-crx.md) | Chrome 后台闹钟与系统通知 | 本地词簿存阶段，按词重设闹钟 | 处理通知推进，移除清理闹钟 |
| [ODH](008-odh.md) | 前台取词，后台调度，离屏文档提供脚本环境 | 临时编辑一条义项和句子，按目标模型填字段 | 本机 AnkiConnect 写入 |
| [asbplayer](009-asbplayer.md) | 网页播放器、扩展录制、共享制卡界面 | 采集项含轨道和时间范围，媒体可独立处理 | 片段重放、添加或更新 Anki 笔记 |
| [LinguaCafe](010-linguacafe.md) | Vue、Laravel、Python 分词、MySQL | 处理后的章文本关联词和短语，材料范围与到期条件求交集 | 自托管复习、练习或 Anki |
| [BlueSea](011-bluesea.md) | 内容脚本高亮，本地存储通知页面 | 日期和网址聚合高亮数，另存等级和下次时间 | 网页弹幕或卡片，回答认识或不认识 |
| [Dictionariez](012-dictionariez.md) | 扩展协调词典窗口、历史页和 AnkiWeb | 普通历史按词更新，Pro 有云端路径 | 历史筛选、网页制卡或配套服务 |
| [掰it](013-bai-it.md) | 本地断句，可选模型，React 管理页 | IndexedDB 分学习记录、词汇和句式，按当天记录汇总 | 断句重做和手动掌握标记 |
| [VocabSieve](014-vocabsieve.md) | Python 桌面端汇合剪贴板、阅读器与文本 | SQLite 保存行为，按词元估计熟悉度 | 筛选合适材料，批量制卡至 Anki |
| [OpenKoto](015-openkoto.md) | 桌面、Web、原生 Apple 客户端 | iOS 按词与来源识别卡片，词包成员和复习事件独立 | 会话内重练、FSRS 和跨端事件重放 |

## Remember Me 当前的数据流

基准为 `8d24a0a`。图中展示浏览器主路径和 Mac 的独立采集入口。账号同步受登录、同步设置和数据就绪状态约束。

```mermaid
flowchart TD
    W["网页选词或可读字幕"] --> Q["查词，先读缓存"]
    Q -->|缺少有效结果| API["公共查词接口"]
    W -->|用户确认保存| E["本机词条和保存事件"]
    M["Mac 框选"] --> V["本机识别、校对与确认"]
    V --> A["Apple 词库"]
    E --> H["按词回看、按句或域名搜索"]
    E --> C["选择可用原句和当时释义"]
    C --> R["单词卡或原句填空"]
    C --> X["Anki 文本预览与导出"]
    H --> P["筛选后跟写或听写"]
    R -->|明确评分| S["更新该词排期"]
    S --> D["到期队列、按站点高亮、每日提醒"]
    E -->|启用同步的账号| B["Node 与 SQLite 账号服务"]
    A -->|启用同步的账号| B
    S -->|账号作答带复习版本| B
```

### 写入与读取为何要分开

| 处理位置 | 当前行为 | 设计后果 |
| --- | --- | --- |
| [查询](../../frontend/browser-extension/services/server-lookup.ts)与[保存](../../frontend/browser-extension/services/cloud-vocabulary.ts#L338-L354) | 查询可使用缓存。主动保存追加事件和历史并增加计数。常规同步的 record 事件带 ID、时间和释义，本机历史还带原句、URL | 同一设备可以追溯多次语境。同步到另一端时应容许只有词义。清零次数后仍能检索历史 |
| [截图](../../frontend/apple/Packages/RememberMeUI/Sources/RememberMeUI/ScreenshotSheet.swift)与[字幕](../../frontend/browser-extension/services/video-handler.ts) | Mac 先校对文字，浏览器把字幕起点写入页面链接 | 截图可无网页，字幕可有链接但无法定位。两种情况均需独立展示原句 |
| [搜索](../../frontend/browser-extension/components/vocabulary-search.ts)与[分组](../../frontend/browser-extension/services/practice-selection.ts) | 搜索从较新记录开始，返回匹配位置。今天和站点分组检查历史，同一词在同一组只出现一次 | 在域名 A 命中某个词，不能据此断定它的所有句子都来自 A |
| [偏好](../../frontend/browser-extension/services/study.ts#L73-L102)与[例句选择](../../frontend/browser-extension/services/review-examples.ts) | 义项按保存事件选择，首选例句优先。其余候选来自最近 20 条历史，去重并检查整词匹配。关联词形保留各自记录 | 用户编辑偏好时保留原始释义。没有合适原句仍可看词卡。只允许 HTTP(S) 来源跳转 |
| [出题](../../frontend/browser-extension/services/review-queue.ts)与[作答](../../contracts/api-v1.ts#L141-L146) | 到期优先，每日最多引入 20 个新词。未指定首选时按复习版本轮换例句。忘了回首档、模糊维持、记得前进，使用 1、3、7、14、30 天 | 第一次三种答案都从 1 天开始。两种题面共用同一排期。自由练习里的拼错走[本轮重试](../../frontend/browser-extension/services/practice-engine.ts) |
| [复习版本](../../backend/src/store.ts#L134-L153)与[提醒](../../frontend/browser-extension/services/review-reminder.ts) | 服务端拒绝基于旧复习版本的作答。浏览器提醒检查本地时间和当天发送记录，点击打开复习 | 到期通知既不等于已答，也不代表掌握。与 OpenKoto 的多次作答重放有不同的产品含义 |
| [导出选择](../../frontend/browser-extension/components/AnkiExport.vue)与[文件生成](../../frontend/browser-extension/services/anki.ts) | 默认选中当前结果，预览第一张。每词一条记录，Front 是词，Back 使用首个可用例句的释义或回退释义。原句和 URL 分别勾选 | 搜索命中的历史位置没有传给导出函数。Anki 文件不具备 JSON 备份的完整历史 |

## 建议先验证的三个场景

### 1. 搜到的语境能否原样带到导出

用两个虚构页面保存同一个词。先在 a.example 保存 “They charge a fee.” 并指定“收费”，再在 b.example 保存 “Please charge the battery.” 并指定“充电”。先不设首选句。

| 操作 | 按当前代码推演 | 可试验的变化 |
| --- | --- | --- |
| 搜索 fee | 能定位第一条历史 | 在结果里保留这条记录的选择状态 |
| 保持筛选并导出，勾选原句和来源 | 词条命中搜索，但生成器按首个可用例句取值，可能导出第二句和 b.example | 预览标明将使用的句子，允许这次改用命中记录 |
| 改为第一句，并关闭网址选项 | 目前可以先设置首选例句，但会改变以后复习的展示顺序 | 本次选择只影响导出，释义与句子来自同一事件，网址不写入文件 |

这条差异可以从组件之间传递的参数核对。[词库面板](../../frontend/browser-extension/components/VocabularyPanel.vue#L190-L200)把命中位置传给列表，把筛出的词条传给工具栏。[弹窗入口](../../frontend/browser-extension/entrypoints/popup/App.vue#L129-L133)只把这些词条交给导出组件。[导出函数](../../frontend/browser-extension/services/anki.ts#L6-L13)随后取第一个可用例句。

可借鉴 [ODH](008-odh.md)的保存前编辑和 [Yomitan](005-yomitan.md)的字段选择。先验证一种轻量改动，让用户在导出时确认取哪条历史，无需先增加新卡类型。重点看选错义项的次数，以及用户为了导出临时调整首选句的次数。

### 2. 认得单词却填不出句子

[Read Frog](004-read-frog.md)允许按模板出不同的卡，[OpenKoto](015-openkoto.md)把本轮重练与长期状态分开。可先在不改长期排期的前提下试验“稍后再练这句”。首次明确评分照常写入，重复练习只改变本轮列表。用单卡队列、换句、翻面退出和队列中途切换账号验收，避免在只有一张错卡时无限重出。

若同一词不同义项的表现持续分化，再决定是否按义项建独立排期。届时要同时明确无义项旧记录如何归属、卡片数和单词数分别如何显示、解除关联是否保留学习历史。

### 3. 同一个词在两台设备上同时答题

[OpenKoto](015-openkoto.md)会把不同的有效复习事件排序重放。Remember Me 的现行协议要求版本一致。用同一版本的卡在 A 端点“记得”，B 端点“忘了”，应分别检查重复发送同一操作、提交另一个旧版本操作、收到冲突后刷新这三步。既要避免网络重试被当成第二次学习，也要让用户知道哪一次回答生效。

在决定是否接受两次离线作答前，先保留版本检查。真实设备互通、离线恢复、不同账号时区切日仍需单独测试。这一页记录的是静态分析和验收建议。
