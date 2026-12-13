# 012 · Dictionariez

样本排名第 12，共 **719 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/pnlpal/dictionariez) · [仓库统计 API](https://api.github.com/repos/pnlpal/dictionariez)

## 从阅读到复习

1. 双击网页词语可看释义。希望查得更深时可打开词典窗口，切换词典、听发音或用自动补全继续搜索。
2. 历史表把词、评分、句子、来源和时间放在一起，可以按词、原句或来源筛选，并将选中行导出 CSV。
3. 需要做卡时，扩展可打开 AnkiWeb 添加笔记页面，并从历史中继续处理尚未保存到 Anki 的词。

## 官方文档导读

[产品页](https://dictionariez.pnl.dev/)连接词典社区、PDF 阅读器、Puffins 和 Flashcards。[添加词典](https://pnl.dev/topic/52/how-to-add-a-new-dictionary-to-the-trove/)解释如何扩展词源，[隐私说明](https://dictionariez.pnl.dev/privacy.html)区分浏览器同步、Pro 服务和云端卡片。

## 查完以后还能找回什么

| 操作 | 产品反馈 | 数据边界 |
| --- | --- | --- |
| 双击速查，或打开独立窗口继续查 | 切词典、自动补全、发音，再查另一个词 | 词典网站与扩展历史是两个保存位置，历史可关闭 |
| 在历史中搜词、句子或来源 | 可排序、评分、勾选并导出 CSV | [表格](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/option/sections/HistoryTable.jsx#L35-L64)导出词、评分、句子、来源和时间。评分与复习排期不能互换 |
| 继续制卡 | 从未处理的词跳到 AnkiWeb 添加页 | 依赖网页会话。浏览器内记录的处理标记不能证明 Anki 已安排复习 |
| 用产品生态中的卡片 | 官网另列 [Flashcards](https://pnl.dev/flashcards) 与移动端 Puffins | 官方隐私页介绍云端牌组、模板、评分和 FSRS。此处未验证其服务端算法 |

## 技术架构与同名覆盖

[词典窗口](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/dictwindow.js)和[Anki 窗口](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/ankiwindow.js)由后台管理。后者把窗口、标签页和正在处理的词暂存于本地，再由[网页脚本](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/content/anki-inject.js)协助填表。与通过本机 AnkiConnect 发送结构化笔记相比，网页布局和登录态也会影响这条路径。

普通历史的[存储键](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/storage.js#L5-L45)是 `w-词`，使用浏览器 sync 存储。[写入](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/storage.js#L265-L288)找到同名记录就用有值的新字段更新，未命中才追加。普通分支[上限设为 300](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/storage.js#L82-L105)，满时从数组头移除一项。另有[云端分支](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/storage-on-cloud.js)，不能把普通分支的容量和覆盖规则直接套给它。

因此，先查 “face a charge”，再查 “charge a battery”，若两次使用同一个词键且第二次附了新句，第一句会被替换。此时搜索 face 可能已经找不到它。

## 与 Remember Me 和同类的异同

与 Remember Me 的相似点尤其在查词之后，两者都保留句子与出处。Dictionariez 的历史表支持事后从一批查词中挑选。Remember Me 由用户明确保存来触发计数，适合区分“查过”与“想记住这一次”。

与沙拉查词同样覆盖多词典和 Anki。这里核到的是 AnkiWeb 添加页，沙拉查词核到的是 AnkiConnect。配套工具和操作步骤不同。

## 给 Remember Me 的设计建议

[词库界面](../../frontend/browser-extension/components/VocabularyPanel.vue)可继续按词聚合，搜索结果直接显示匹配句和本词另有几条记录。用同词、同域名、不同日期的两次保存验证，搜旧句也应定位到旧记录，导出时标明选中的是整个词还是命中句。

## 核查依据

初次调研时的上游提交 `2b3ffb338f`。[README.md](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/README.md) · [HistoryTable.jsx](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/option/sections/HistoryTable.jsx) · [ankiwindow.js](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/src/background/ankiwindow.js)

[官方文档索引](official-docs.md#p12) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
