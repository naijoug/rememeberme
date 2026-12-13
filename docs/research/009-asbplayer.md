# 009 · asbplayer

样本排名第 9，共 **1,561 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/asbplayer/asbplayer) · [仓库统计 API](https://api.github.com/repos/asbplayer/asbplayer)

## 从阅读到复习

1. 在浏览器播放器或流媒体页面加载字幕。可从字幕列表跳到对应位置，也可设置每句结束暂停或重复播放。
2. 选中想保留的台词，在制卡窗口处理句子、截取的音频和画面。对听不清的表达，语速和说话情境也能随卡保留。
3. 用重复播放在当前视频内练习，或把素材送入 Anki。项目还支持结合词汇状态给字幕加标记。README 将部分自动制卡功能列为后续计划。

## 官方文档导读

[用户手册](https://docs.asbplayer.dev/docs/intro/)和[兼容性表](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/compatibility.md)帮助选择播放器。实际采句前读[字幕对时](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/subtitle-timing.md)、[精调卡片](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/mining-in-depth.md)、[一键制卡](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/one-click-mining.md)和[字幕标注](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/annotation.md)。

## 同一段台词的三种用法

| 目的 | 操作 | 成功条件 |
| --- | --- | --- |
| 听清一句话 | 加载本地媒体和字幕，或在支持的流媒体页绑定字幕。校正整体偏移，从列表跳转，逐句停顿或重复 | 字幕版本要和片源一致。整体偏移修不好中间删减造成的逐段错位 |
| 理解词汇 | 按字幕轨配置 Yomitan，按需显示读音、词频等，并从 Anki 或 WaniKani 获取状态 | 各轨所用语言和数据源要对应，双语字幕未必共用一套词典 |
| 保留声音和表情 | 从列表、覆盖层或快捷键打开制卡框，向前后扩展时间范围，改句子、音频和截图 | 手册说明手改过的句子不再随范围自动变化。本地文件能重取音频，流媒体录制有权限和片源限制 |

## 技术架构与导出路径

[扩展录音服务](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/extension/src/services/audio-recorder-service.ts)识别标签页、来源和录制状态，区分无权限、受保护媒体与录制冲突。[共享历史库](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/common/copy-history/copy-history-repository.ts)用 Dexie 保存采集项，字幕对象区分轨道、原始起止与调整后起止。录制、历史和[导出对话框](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/common/ui/components/AnkiDialog.tsx)因此可以分开处理。

[Anki 集成](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/common/integrations/anki/anki.ts#L506-L646)提供新增和更新路径。可让 Yomitan 先生成含词义的笔记，再给最近笔记补台词和媒体。要自动接续这两步，需要配套 Anki 插件和 [WebSocket 连接](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/web-socket-server.md)。两次操作之间若又建立了别的笔记，务必确认更新对象。README 仍把按陌生词状态主动采集列入计划，不能与用户触发的一键制卡混为一谈。

## 与 Remember Me 和同类的异同

两者都尽量保留当时理解一个词所需的材料。Remember Me 可以保存可读视频轨道的字幕与时间点，并尝试回跳。asbplayer 的最小单位是一段有时间边界的台词，复习时可重听原声。

与 VocabSieve 都可从视频学习并制卡。asbplayer 强在截取和重播具体片段，VocabSieve 则能把电子书批注和文本也汇入同一个牌组。

## 给 Remember Me 的设计建议

[现有链接](../../frontend/browser-extension/services/video-cues.ts)保存页面、视频序号和秒数。下一步可先增加结束时间和字幕轨信息，让用户预览前后各一句再确认。验收要覆盖同页两段视频、时间轴变化和播放器拒绝跳转，回放失败时仍能读到原句。

## 核查依据

初次调研时的上游提交 `b080d40614`。[README.md](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/README.md) · [AnkiDialog.tsx](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/common/ui/components/AnkiDialog.tsx)

[官方文档索引](official-docs.md#p09) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
