# 005 · Yomitan

样本排名第 5，共 **2,993 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/yomidevs/yomitan) · [仓库统计 API](https://api.github.com/repos/yomidevs/yomitan)

## 从阅读到复习

1. 导入所需词典，阅读时调出释义浮窗。词典和语言决定能展示哪些信息，例如日语材料还可查看汉字笔顺、播放读音。
2. 制卡时选择字段。默认 Anki 模板提供整句、目标词前后文、URL 等字段，学习者可以用同一条材料制作原句卡或挖空卡。
3. 连接 AnkiConnect 后从弹窗创建笔记，后续牌组管理和复习在 Anki 中完成。

## 官方文档导读

按[入门](https://yomitan.wiki/getting-started/)安装扩展后，还需[选择词典](https://yomitan.wiki/dictionaries/)。[进阶设置](https://yomitan.wiki/advanced/)覆盖扫描与音源，[Anki 指南](https://yomitan.wiki/anki/)讲牌组、笔记类型和字段，[模板参考](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/templates.md)列出可用函数。

## 一个表面词形怎样变成一道题

1. **先决定查什么。** 阅读时按设定的修饰键悬停，从光标附近的连续文字查候选词。遇到变形，用户可能同时看到页面上的写法和辞书中的基本形。PDF 另有[阅读器入口](https://yomitan.wiki/yomitan-pdf-viewer/)。
2. **再决定相信哪条解释。** 主词典给出读法和义项，词频、音调等依赖相应数据。用户可以调整启用顺序和结果分组。导入辞书可本机查询，发音仍取决于选定的本地或在线音源。
3. **最后决定考什么。** 词条、读音、释义、句子、链接和音频都可进字段。学原形时用辞书词头，考原句时保留页面实际写法。先选对笔记类型，再确认重复时要阻止、覆盖或新增。

## 技术架构与数据流

| 组件 | 接收与产出 | 关键取舍 |
| --- | --- | --- |
| [文本扫描](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/language/text-scanner.js) → [查询](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/language/translator.js#L242-L253) | 文本范围经语言变换产生候选，再在启用的词典中匹配 | 检索时还原词形，页面原文仍可单独使用 |
| [辞书数据库](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/dictionary/dictionary-database.js) → [底层存储](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/data/database.js#L390-L405) | 浏览器 IndexedDB 保存数据，查询结果可[按词头分组](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/language/translator.js#L86-L107) | 首次导入和本地空间换来后续查词速度，词频值还要看词典口径 |
| [制卡按钮](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/display/display-anki.js#L387-L423) → [笔记生成](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/data/anki-note-builder.js#L74-L117) → [AnkiConnect](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/js/comm/anki-connect.js) | 先用首字段检查重复，再根据模板需要注入媒体、渲染各字段并提交 | 首字段只放词头时，不同义项可能命中同一个旧笔记。重复策略会影响是否丢掉第二种用法 |

## 与 Remember Me 和同类的异同

两者都保留词在句子中的用法。Yomitan 把上下文拆成模板可以调用的字段，适合已有 Anki 牌组的人。Remember Me 可在词库里跟写、听写或做原句填空，也可导出双字段文本。

与 Dictionariez 同样能把浏览中遇到的词带到 Anki。Yomitan 的字段模板适合逐卡设计，Dictionariez 的历史表更适合事后批量筛选。

## 给 Remember Me 的设计建议

[双字段导出](../../frontend/browser-extension/services/anki.ts)目前以单词作正面。可以在预览里显示导出单位和可能同名的卡，再提供按保存记录拆卡的选项。拿 charged 与 charge 两种写法、两个义项验证检索能互相提示，原句填空仍遮住原写法。

## 核查依据

初次调研时的上游提交 `a169a10e0f`。[README.md](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/README.md) · [default-anki-field-templates.handlebars](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/ext/data/templates/default-anki-field-templates.handlebars)

[官方文档索引](official-docs.md#p05) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
