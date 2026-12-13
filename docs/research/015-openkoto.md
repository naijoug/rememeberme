# 015 · OpenKoto

样本排名第 15，共 **479 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/hikariming/openkoto) · [仓库统计 API](https://api.github.com/repos/hikariming/openkoto)

## 从阅读到复习

1. 在桌面端可导入网址、PDF、EPUB 等材料并查词。iOS 端也支持阅读和字幕学习，听力材料可以单句循环。
2. 在 iOS 端把收藏词放入词汇包。复习翻面后，若来源可用，可以预览原句并跳回相应材料，找回这个词出现时的上下文。
3. iOS 复习页提供“不认识、不确定、认识”三档反馈，分别对应 Again、Hard、Good。前两档还会安排本轮重练。这里的评分流程采用 iOS 实现。

## 官方文档导读

[产品说明](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/docs/index.zh.md)介绍阅读、歌词、同步及 AI 配置。[桌面与平台说明](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/README_cn.md)、[排期规范](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/vocabulary-srs-spec.md)和[同步协议](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/sync-protocol-spec.md)应分开读。下面按平台列出可核对的功能，不据源码推断线上开放范围。

## 同一个产品的三种复习入口

| 平台 | 用户能做什么 | 核查范围 |
| --- | --- | --- |
| 桌面 | 导入材料、组织词包、查看统计、导入导出和提交复习 | [Tauri 命令注册](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/textlingo-desktop/src-tauri/src/lib.rs)同时涉及书籍、字幕、歌词、视频与 FSRS。桌面细节不从 iOS 推断 |
| Web | 阅读 EPUB/TXT、学习 LRC 歌词是官方介绍的场景。复习时可预览间隔、选四档并撤销 | [网页复习页](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/pages/ReviewPage.tsx#L8-L77)有四个评分值与撤销逻辑。根 README 将网页版列为重建中，具体可用性需另验 |
| iOS | 按词包复习、翻面看出处、预览和回跳。来源不可用时显示缺失提示 | [来源预览](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/SourcePreviewSheet.swift)按卡片解析内容。[评分按钮](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/ReviewSessionView.swift#L234-L247)只提供前三档，底层[引擎](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKSRS/FSRS.swift#L19-L32)仍定义 Easy |

## iOS 技术架构与复习状态

1. **会话内。** [重新插队](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/ReviewSessionView.swift#L372-L390)把 Again 放到随后 3 张卡之后，Hard 放到 8 张之后，队列不够长就放末尾。按规范，两者的到期日仍为今天，Good 才转入后续日期。
2. **离开页面。** [退出处理](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/ReviewSessionView.swift#L87-L100)区分尚未揭晓、已揭晓但未评分，以及跳去看来源。直接退出只有在已揭晓、仍有当前卡且并非跳转来源时才写 Again。这样能安排重练，也可能把临时中断当作遗忘。
3. **跨设备。** [本地数据表](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKPersistence/AppDatabase.swift#L60-L130)把词卡、词包成员和复习日志分开。[同词去重](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKPersistence/ContentRepository+Dedupe.swift)考虑来源文章，同词跨文可并存。[HTTP 同步](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKPersistence/HTTPSyncEngine.swift#L19-L32)包含词汇、成员、复习事件、文章和进度等，未列入媒体分片。[事件重放](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKSRS/ReviewReplay.swift#L51-L68)过滤无效或撤销事件，再按作答时间、逻辑时钟与 ID 确定顺序。两个离线设备各答一次，目标是保留两次有效作答。

**版本提示。** [iOS README](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/README.md#L5-L12)仍描述内存原型并把数据库列为后续工作。该提交已有 [GRDB 数据库](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKPersistence/AppDatabase.swift#L1-L30)、FSRS-6、[在线模型请求](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKAIClient/LiveChatTransport.swift#L8-L42)和[钥匙串存储](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKAIClient/KeychainStore.swift)。本篇用具体模块判断实现范围，保留 README 作工程历史参考。

## 与 Remember Me 和同类的异同

两者的 Apple 客户端都让用户在复习时看到原句。OpenKoto 把来源片段和跳转入口放在卡片里。Remember Me 依靠多次保存的历史挑选可用原句，浏览器端也能切换原句、填空和听写。

与 Read Frog 的四档评分相比，OpenKoto iOS 把正向回答合为一档。与 asbplayer 相比，它把复习安排在自己的词汇包里，asbplayer 则能将音频和画面一并送到 Anki。

## 给 Remember Me 的设计建议

[现有服务端](../../backend/src/store.ts#L134-L153)用复习版本拦截过期作答。可以先验证本轮错题重练，不改跨端协议。用两台设备同时打开同一卡，分别验证翻面退出不写分、旧版本提交报告冲突、重复发送不重复推进。若改成事件重放，需先决定两次独立回答是否都应生效。

## 核查依据

初次调研时的上游提交 `f6f195caad`。[README.md](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/README.md) · [ReviewSessionView.swift](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/ReviewSessionView.swift) · [SourcePreviewSheet.swift](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/SourcePreviewSheet.swift)

[官方文档索引](official-docs.md#p15) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
