# 014 · VocabSieve

样本排名第 14，共 **557 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/FreeLanguageTools/vocabsieve) · [仓库统计 API](https://api.github.com/repos/FreeLanguageTools/vocabsieve)

## 从阅读到复习

1. 阅读时可即时查词，也可先在 Kindle 或 KOReader 标注，结束后一次导入。内置网页阅读器也支持阅读 EPUB。
2. 查词可还原词形、参考词频，并把词、原句、定义和发音组成笔记。下载词典等资源后可在本地工作。
3. 将句子卡加入指定 Anki 牌组。积累词汇状态后，还可扫描一本书，估计其中有多少词已掌握，用来选择下一份材料。

## 官方文档导读

[完整手册](https://docs.freelanguagetools.org/)从[工作流](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/workflows.md)进入，按[配置](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/configuration/index.md)准备牌组与数据源。再分别查 [Kindle](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/Kindle.md)、[KOReader](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/KOReader.md)、[自动采句](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/Autotext.md)和[词汇追踪](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/tracking.md)。

## 四种输入如何进入制卡预览

| 材料 | 采集方式 | 需要用户判断的地方 |
| --- | --- | --- |
| 桌面文本、网页、EPUB、视频 | 剪贴板接句子，双击目标词，浏览器联动可一起传词和句子。视频可配合 mpv 或 asbplayer | 自动剪贴板监听受系统限制，可手动读取。词形还原错了要改回目标词 |
| Kindle | [导入器](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/importer/KindleVocabImporter.py#L47-L87)读取 vocab.db 的书目与查词记录，用 My Clippings.txt 辅助只选高亮词 | 阅读器会记下随手查的词，统计历史和想做的卡要分开 |
| KOReader | [导入器](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/importer/KoreaderVocabImporter.py#L52-L89)读取词汇库、书名、前后文，再按书和日期挑选 | 要先把目标词加入设备词汇库，设备时间会影响筛选 |
| 已有全文 | [实验性自动导入](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/importer/AutoTextImporter.py#L32-L65)按词元排除已知词、已采目标及部分大写词，挑剩一个未知项的句子 | 专名、漏收词和错误词形都会改变筛选结果，仍需人工预览 |

## 技术架构与熟悉度估计

Python / PyQt 桌面程序将各类输入整理为阅读笔记，经[词形处理](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/lemmatizer.py)、词典和发音来源补全，再进入[批量预览](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/importer/BatchNotePreviewer.py)。本地数据源需要提前准备，外部词典、音源和 AnkiConnect 各有依赖。

[记录层](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/record.py#L17-L48)用 SQLite 的 records.db 跟踪行为。[查词统计](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/record.py#L261-L283)可按词元统计有查词的不同日期。[追踪逻辑](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/record.py#L393-L445)还能读 Anki 的不同成熟度笔记。手册为见过、查询、作为目标词或出现在上下文等信号分配不同权重，并允许手动纠正。例如，同一天查十次只覆盖一个查询日，分十天查则覆盖十个查询日。

[书籍分析](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/vocabsieve/analyzer/BookAnalyzer.py#L94-L137)同时看未知词元出现次数、去重数量和不同难度的句子。一章中反复出现一个陌生人名，和出现十个各不相同的生词，适合的学习策略不同。估计的覆盖率也不能代替回忆测试。

## 与 Remember Me 和同类的异同

两者都从读过的原句提取学习材料。VocabSieve 将采集与整理分开，适合读完一章后集中制卡。Remember Me 更适合在不同页面反复遇到某个词时，立即补记一次带出处的经历。

与 Yomitan 相比，优势在于能接收离开浏览器后留下的批注。与 asbplayer 相比，其材料选择还可以利用已掌握词汇预测书籍难度。

## 给 Remember Me 的设计建议

先对[已有例句](../../frontend/browser-extension/services/review-examples.ts)试验排序。优先让目标词以外的难点少一些，保留手选例句和换句入口。对比同一个词的长短两句，若无法判断其余词是否认识，就沿用现有顺序。把自动建议与掌握标记分开。

## 核查依据

初次调研时的上游提交 `9e1e3295f0`。[README.md](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/README.md) · [Kindle.md](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/Kindle.md)

[官方文档索引](official-docs.md#p14) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
