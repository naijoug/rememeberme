# 002 · 简约翻译 KISS Translator

样本排名第 2，共 **13,739 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/fishjar/kiss-translator) · [仓库统计 API](https://api.github.com/repos/fishjar/kiss-translator)

## 从阅读到复习

1. 在双语网页中选词、悬停查词，或在 YouTube 字幕上查词并收藏。对比窗口可同时查看多家服务的结果。
2. 网页生词本按词保存收藏状态，记录可包含音标、释义、例句和来源。点击已收藏词的收藏开关会取消收藏，批量合并则保留已有词的资料。
3. 在生词本里检索词条，查看保存的句子和页面链接。整理词汇时可导出为纯文本、CSV 或 Markdown。

## 官方文档导读

先看 [README 的版本范围](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/README.md)和[文档目录](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/README.md)。[系统架构](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/architecture.md)解释扩展与用户脚本的差别，[开发指南](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/DEVELOPER.md)覆盖外部触发，[插件指南](https://github.com/fishjar/kiss-translator-plugins/blob/main/docs/plugin-development-guide.md)解释服务接入。

## 阅读入口如何影响保存结果

| 场景 | 用户得到什么 | 需要留意 |
| --- | --- | --- |
| 连续阅读 | 按站点设置双语显示、鼠标悬停或划词对照，按需翻译页面区域 | 个人规则优先于订阅规则，最后才用全局规则 |
| 视频 | YouTube 字幕叠加、列表、合并断句、悬停查词，也可选择语音转写 | 取得原字幕、重分句、转写是不同步骤。字幕能播放并不保证收藏带时间点 |
| 文档 | TXT、Markdown、PDF、EPUB 和图片走文件页。PDF 可以分开做版面识别与翻译，EPUB 可选章节 | 主仓库将文件翻译、本地 AI、剪贴板自动翻译和接口插件列为扩展端能力 |
| 词表整理 | 在[选项页](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/views/Options/FavWords.js)搜索和导出。TXT 也能带音标、释义和例句。导入 CSV 时[只解析第一列](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/views/Options/FavWords.js#L301-L321)，不能还原全部字段 | 导出前先看该入口实际写了哪些元数据 |

## 技术架构与三个写入分支

页面端的[翻译器](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/libs/translator.js)与[字幕管理器](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/subtitle/BilingualSubtitleManager.js)各自组织内容。按官方架构，文件页通过消息提交任务，后台按场景选服务，插件和端侧模型有各自的执行环境。结构化识别结果可声明已有译文或版面，避免重做步骤，详见[图片协议](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/contracts/image-parse-results.md)。

| 写入路径 | 同一个词已存在时 | 新增时保留什么 |
| --- | --- | --- |
| [网页 toggleFav](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/hooks/FavWords.js#L33-L74) | 删除这个键 | 创建时间、可选音标、释义、例句、时间戳和来源。来源句去空白后最多取 1,000 个代码单元 |
| [批量 mergeWords](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/hooks/FavWords.js#L75-L92) | 已有对象覆盖新传入的同名对象 | 新键可共享此次导入的来源，适合一次收集多词 |
| [字幕助手](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/subtitle/favoriteWords.js#L4-L58) | 仅缺失时添加，或由切换操作删除 | 构造器只接收音标、释义、例句，另写创建时间。这里没有写入视频 URL、原字幕时间或网页来源对象 |

**显示与导出也有差别。** [词卡](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/views/Options/FavWords.js#L142-L172)可显示来源句和网页，但[CSV 行](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/views/Options/FavWords.js#L407-L435)主要输出词、音标、释义、两条例句和视频链接，未单列来源句与原网址。即使有时间戳，这段链接拼接也只有时间参数，缺少具体视频 ID。

三条路径共用词表键。网页收藏后再从字幕走“仅缺失时添加”，原词仍在，用户不会多得到一条字幕经历。[存储实现](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/libs/storage.js)负责实际读写，配置同步选项也不能补回从未采集的上下文。

## 与 Remember Me 和同类的异同

两者都可以保留原句与网址。区别在第二次遇到同一个词时最明显。简约翻译的收藏开关适合维护一份去重清单。Remember Me 再次主动保存会增加计数并保留第二个上下文。

和 Read Frog 一样，简约翻译把查词放在整页双语阅读中。简约翻译的生词本可直接导出多种格式，Read Frog 则把笔记字段映射成到期复习卡。

## 给 Remember Me 的设计建议

在网页和视频都保存一次 charge，检查[字幕记录](../../frontend/browser-extension/services/video-cues.ts)和[词库](../../frontend/browser-extension/services/cloud-vocabulary.ts)是否都能找回。给按钮显示“再记一次”和当前次数，把删除留在有确认的入口。批量导入重复文件另做预览，明确会新增多少条记录。

## 核查依据

初次调研时的上游提交 `435e152af1`。[README.md](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/README.md) · [FavWords.js](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/hooks/FavWords.js) · [FavWords.js](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/views/Options/FavWords.js) · [favoriteWords.js](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/src/subtitle/favoriteWords.js)

[官方文档索引](official-docs.md#p02) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
