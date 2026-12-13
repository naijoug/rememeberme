# 001 · Pot

样本排名第 1，共 **19,291 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/pot-app/pot-desktop) · [仓库统计 API](https://api.github.com/repos/pot-app/pot-desktop)

## 从阅读到复习

1. 在桌面应用中选中文字后按快捷键。遇到图片或无法选中的界面，也可以框选截图识别文字，再比较多个服务的译文。
2. 从翻译结果选择收藏目标。Anki 接口把选中文本放在卡片正面，把翻译结果放在背面，若词典提供发音，还能附带音频。
3. 复习入口随收藏目标而定。仓库列出 Anki 和欧路词典，也列出通过插件接入的有道和扇贝。GitHub 已将该仓库标记为归档，以下比较以归档代码为准。

## 官方文档导读

[使用指南](https://pot-app.com/docs/)按系统介绍安装、快捷键和窗口设置。[外部调用](https://pot-app.com/docs/invoke.html)适合已有启动器的用户。[插件系统](https://pot-app.com/docs/plugin.html)和 [Anki 配置](https://pot-app.com/docs/api/collection/anki.html)分别说明怎样增加服务和连接本机牌组。[官网](https://pot-app.com/)已公告停止维护。

## 从截图到卡片，用户能控制哪一步

| 任务 | 用户操作与结果 | 使用条件 |
| --- | --- | --- |
| 快速理解一句话 | 划词触发、输入文本或监听剪贴板，切换语言，对照多家结果，朗读或复制 | 剪贴板可能来自别的应用。自动监听会扩大处理范围 |
| 读图片或公式 | 截图翻译直接追求译文，截图识别可先取出文字，再决定是否翻译 | 系统 OCR、在线识别和公式识别各有语言与配置限制，见[服务设置](https://pot-app.com/docs/config/service.html) |
| 稍后整理 | 到历史页找回结果，编辑原文或译文，再选收藏服务 | 关闭历史记录会失去这条回查路径。收藏到哪家就去哪家复习 |
| 迁移环境 | 选择本地、WebDAV 等备份途径 | [配置备份](https://pot-app.com/docs/config/backup.html)与第三方牌组的备份需要分别考虑 |

## 技术架构与数据流

1. **系统入口。** Tauri 的 Rust 侧接收[快捷键](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src-tauri/src/hotkey.rs)并处理[截屏](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src-tauri/src/screenshot.rs)。React [识别窗口](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/window/Recognize/index.jsx)负责交互。[系统识别适配器](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/services/recognize/system/index.jsx)把统一语言选项转成平台参数，再交给[本机实现](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src-tauri/src/system_ocr.rs)。选择在线服务会改变图片的处理位置。
2. **译文和历史。** [结果组件](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/window/Translate/components/TargetArea/index.jsx#L126-L145)把原文、源语言、目标语言、服务、结果和时间写到 SQLite 的 `history.db`。[历史页](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/window/Config/pages/History/index.jsx#L48-L80)按 ID 倒序每页取 20 条。数据以翻译结果为单位，同一选区比较多家服务时，历史条数不能直接当作记词次数。
3. **输出。** [Anki 适配器](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/services/collection/anki/index.jsx#L75-L101)请求建立 Pot 牌组和 Pot Card 2 笔记类型。文本直接作背面，结构化结果按词性展开，预留两组音标和音频。这里没有网页标题、URL 或独立例句字段。Anki 客户端和 AnkiConnect 需可用。

## 与 Remember Me 和同类的异同

两者都能在阅读时选词并留下学习材料。Pot 可以从截图提取文字，适合没有网页选区的场景。Remember Me 的 Mac 客户端也能框选识别，浏览器则能从选区取得所在句和页面地址。

同样导出 Anki 卡片时，Pot 的默认正反面围绕原文和译文。在线词典助手还让用户挑选具体义项并编辑原句，更适合用一句话考查一词多义。

## 给 Remember Me 的设计建议

[Mac 截图识别](../../frontend/apple/Packages/RememberMeUI/Sources/RememberMeUI/ScreenshotCapture.swift)已有[目标词和原句校对](../../frontend/apple/Packages/RememberMeUI/Sources/RememberMeUI/ScreenshotSheet.swift#L125-L148)。可以增加重新框选前后的文本对照。用一张把 charge 误识别成 ch arge 的图片验收，取消时无新增记录，校正后只保存一次，缺网址时仍能复习。优先验证校对体验，再评估是否增加识别服务。

## 核查依据

初次调研时的上游提交 `594d32ede9`。[README.md](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/README.md) · [index.jsx](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/src/services/collection/anki/index.jsx)

[官方文档索引](official-docs.md#p01) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
