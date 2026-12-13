# 006 · Lute v3

样本排名第 6，共 **1,663 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/LuteOrg/lute-v3) · [仓库统计 API](https://api.github.com/repos/LuteOrg/lute-v3)

## 从阅读到复习

1. 在阅读器中点击词语，为它填写翻译并标记掌握程度。继续阅读时，可以通过词语状态识别还在学习的词。
2. 用户可以为不同词形建立关联。例如把西班牙语复数 gatos 关联到单数 gato，选择同步掌握状态后，两种写法可共用学习进度。
3. 按词查看书库中包含它的句子。导出到 Anki 时，可把选定的句子映射到卡片字段，缺省时可从书库查找例句。

## 官方文档导读

[手册全本](https://luteorg.github.io/lute-manual/print.html)可全文检索。建议从[建书](https://luteorg.github.io/lute-manual/usage/books/creating-books.html)、[阅读](https://luteorg.github.io/lute-manual/usage/reading/reading.html)、[父子状态](https://luteorg.github.io/lute-manual/usage/terms/link-parent-child-statuses.html)读到[导出](https://luteorg.github.io/lute-manual/usage/ankiexport/index.html)。

## 围绕一本书积累词汇

- **准备材料。** 定义学习语言、字符规则和查词网站，再导入书。可配音频、书签和快捷键。书架的[难度图](https://luteorg.github.io/lute-manual/usage/books/stats.html)默认抽取接下来的五页，样本大小可调。长书不必每次全文重算，读者也要留意样本可能偏难。
- **读到哪里改到哪里。** 点词查看翻译、读音、标签与图片。可给跨词表达单独建条目，[重叠词组](https://luteorg.github.io/lute-manual/usage/reading/overlapping-terms.html)允许短语和组成词并存。状态着色反映用户标记。
- **决定哪些进度能共用。** 只有一个父词时可以联动状态，已联动的同族词可一起变化。一个词有多个可能的父词时，保留关系，关闭联动。例如 saw 可能对应 see 的过去式，也可能独立表示锯子。
- **读完再整理。** 词表支持批量编辑和导入，Anki 导出可按条件选择词条，决定取哪个句子。自托管时还要安排[备份与恢复](https://luteorg.github.io/lute-manual/backup/backup.html)。

## 技术架构与数据流

[Flask 应用](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/app_factory.py#L292-L310)经 SQLAlchemy 连接 SQLite。[解析器注册表](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/parse/registry.py)按语言提供切分能力，[阅读服务](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/read/service.py)组装词条弹窗及书页信息。[Term 关系](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/models/term.py#L103-L124)通过中间表表达父子关系，`sync_status` 另存。[添加第二个父词时](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/models/term.py#L258-L267)会明确关闭该标志。

导出时先[计算条件](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/ankiexport/criteria.py)，再[取例句](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/ankiexport/field_mapping.py#L32-L51)。优先使用按词 ID 指定的句子，否则查书中引用。这样即使当时没手工摘句，读完后也能补找例句。前提是系统持有可检索的书库。

## 与 Remember Me 和同类的异同

两者都能让用户回看读过的句子。Lute 可以从书库检索含有该词的文本，Remember Me 的历史则保留主动保存那一刻的释义和网址。前者便于多找例句，后者便于还原当时的查词经历。

与 LinguaCafe 一样，Lute 把复习材料放在阅读内容中理解。Lute 的词形关联适合追踪同一词的多种变形，LinguaCafe 的章节筛选适合围绕同一篇材料集中练习。

## 给 Remember Me 的设计建议

在[本机词形关联](../../frontend/browser-extension/services/study.ts)旁展示两边各自的例句和进度。用 saw、see 和锯子的例句验证解除关联后，两边的保存次数、释义、排期均不变。若增强例句检索，先只查用户明确保存的句子。

## 核查依据

初次调研时的上游提交 `933d0840ae`。[README.md](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/README.md) · [term.py](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/models/term.py) · [sync_status.feature](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/tests/acceptance/sync_status.feature) · [routes.py](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/term/routes.py) · [field_mapping.py](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/ankiexport/field_mapping.py)

[官方文档索引](official-docs.md#p06) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
