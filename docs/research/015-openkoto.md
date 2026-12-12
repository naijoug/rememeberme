# 015 · OpenKoto

样本排名第 15，共 **479 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/hikariming/openkoto) · [仓库统计 API](https://api.github.com/repos/hikariming/openkoto)

## 从阅读到复习

1. 在桌面端可导入网址、PDF、EPUB 等材料并查词。iOS 端也支持阅读和字幕学习，听力材料可以单句循环。
2. 在 iOS 端把收藏词放入词汇包。复习翻面后，若来源可用，可以预览原句并跳回相应材料，找回这个词出现时的上下文。
3. iOS 复习页提供“不认识、不确定、认识”三档反馈，分别对应 Again、Hard、Good。前两档还会安排本轮重练。这里的评分流程采用 iOS 实现。

## 与 Remember Me 和同类的异同

两者的 Apple 客户端都让用户在复习时看到原句。OpenKoto 把来源片段和跳转入口放在卡片里；Remember Me 依靠多次保存的历史挑选可用原句，浏览器端另有听写练习。

与 Read Frog 的四档评分相比，OpenKoto iOS 把正向回答合为一档。与 asbplayer 相比，它把复习安排在自己的词汇包里，asbplayer 则能将音频和画面一并送到 Anki。

## 核查依据

上游默认分支快照 `f6f195caad`。[README.md](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/README.md) · [ReviewSessionView.swift](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/ReviewSessionView.swift) · [SourcePreviewSheet.swift](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/Packages/OpenKotoKit/Sources/OKFeatures/SourcePreviewSheet.swift)

[返回排名与横向对比](README.md)
