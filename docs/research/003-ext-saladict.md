# 003 · 沙拉查词 Saladict

样本排名第 3，共 **13,484 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/crimx/ext-saladict) · [仓库统计 API](https://api.github.com/repos/crimx/ext-saladict)

## 从阅读到复习

1. 读网页或 PDF 时划词，在浮窗里查阅释义；阅读材料可以留在原处。
2. 将值得保留的词收入生词本。Anki 同步实现会读取词、上下文、页面标题和 URL，还可以把上下文中的目标词做成挖空题。
3. 配置 AnkiConnect 后，词和出处随卡片进入 Anki。学习者可以回到出题时的句子，也需要维护外部牌组。

## 与 Remember Me 和同类的异同

两者都能回答“这个词当时在哪句话里”。沙拉查词的制卡路径保留一次选定的上下文，适合把原句做成题目；Remember Me 每次明确保存都会追加一条记录，同一个词可以回看多个页面里的用法。

对照 Yomitan，两者都能从阅读浮窗制卡。沙拉查词的生词本可以作为中间站；Yomitan 更强调安装词典、选择字段和模板。

## 核查依据

上游默认分支快照 `5688d7542d`。[README.md](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/README.md) · [index.ts](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/sync-manager/services/ankiconnect/index.ts) · [index.tsx](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/notebook/index.tsx)

[返回排名与横向对比](README.md)
