# 003 · 沙拉查词 Saladict

样本排名第 3，共 **13,484 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/crimx/ext-saladict) · [仓库统计 API](https://api.github.com/repos/crimx/ext-saladict)

## 从阅读到复习

1. 读网页或 PDF 时划词，在浮窗里查阅释义。阅读材料可以留在原处。
2. 将值得保留的词收入生词本。Anki 同步实现会读取词、上下文、页面标题和 URL，还可以把上下文中的目标词做成挖空题。
3. 配置 AnkiConnect 后，词和出处随卡片进入 Anki。学习者可以回到出题时的句子，也需要维护外部牌组。

## 官方文档导读

[完整教程](https://saladict.crimx.com/manual.html)介绍查词面板、词典和情景模式。[浏览器外取词](https://saladict.crimx.com/native.html)、[图片识别](https://saladict.crimx.com/ocr.html)和 [YouTube 技巧](https://saladict.crimx.com/tips.html)涉及快捷键、外部工具或脚本。[Anki 指南](https://saladict.crimx.com/anki.html)说明牌组配置。

## 从临时查询到长期笔记

- **读的时候少切窗口。** 面板可固定，按场景配置词典组合、顺序和触发方式。网页和 PDF 的取词入口不同，PDF 路径还涉及[文件识别与打开](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/pdf-sniffer.ts)。扫描页要另行处理图像。
- **查完再筛选。** 查词历史和生词本是分开的清单。用户可先回看查询，再决定保留哪些上下文和备注。[私隐政策](https://saladict.crimx.com/privacy-policy.html)也区分扩展设置同步与生词本的保存范围。
- **决定外发目的地。** [同步选项](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/options/components/Entries/Notebook/index.tsx)提供不同服务的配置。选择 Anki 时，外部笔记类型及其字段顺序会影响能否正确显示题目。

## 技术架构与记录身份

1. [Dexie 数据库](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/database/core.ts#L4-L24)在 IndexedDB 中把 history、notebook 分表，均用 date 作主键，按 text、context、url 建索引。[写入实现](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/database/write.ts)的合并导入按日期键跳过已有项，替换则在事务中先清表。同一拼写可对应不同时间的记录。
2. [数据库入口](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/database/index.ts)区分写入区域和需要通知的同步服务。Anki 端能按[牌组和首字段日期](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/sync-manager/services/ankiconnect/index.ts#L85-L98)查询既有笔记，另有新增和更新路径。这个关联方式依赖两端保留同一个标识。
3. [字段转换](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/sync-manager/services/ankiconnect/index.ts#L275-L309)同时输出原上下文和挖空上下文，并附译文、备注、标题、链接。挖空使用区分大小写的字符串切分，空上下文退到只挖目标词。音频字段在这条路径写空值。若词为 charge，句中 recharge 的后半段也可能被挖掉。

## 与 Remember Me 和同类的异同

两者都能回答“这个词当时在哪句话里”。沙拉查词把选定记录映射到外部笔记。Remember Me 在词条里保留多次保存，复习时可以切换例句。

对照 Yomitan，两者都能从阅读浮窗制卡。沙拉查词的生词本可以作为中间站。Yomitan 更强调安装词典、选择字段和模板。

## 给 Remember Me 的设计建议

沿用[整词匹配](../../frontend/browser-extension/services/review-examples.ts)，用 “Charge the phone, then recharge it.” 验证大小写和词界。若以后支持更新外部卡片，用稳定的保存事件 ID 对应外部笔记，预览时区分新增和覆盖，默认保留用户在外部笔记里另加的备注。

## 核查依据

初次调研时的上游提交 `5688d7542d`。[README.md](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/README.md) · [index.ts](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/background/sync-manager/services/ankiconnect/index.ts) · [index.tsx](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/src/notebook/index.tsx)

[官方文档索引](official-docs.md#p03) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
