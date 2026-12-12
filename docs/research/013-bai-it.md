# 013 · 掰it

样本排名第 13，共 **600 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/CapeAga/bai-it) · [仓库统计 API](https://api.github.com/repos/CapeAga/bai-it)

## 从阅读到复习

1. 遇到难读的长句，扩展按语块拆句，并给生词加标记；悬浮可查内置词典，配置 API 密钥后可选用模型分析句式。
2. 学习记录保存在浏览器 IndexedDB。每日回顾从当天记录的生词列表汇总出现次数，优先抽取带有句式分析的句子做断句练习。
3. 用户可在今日生词中看释义、出现次数并标记掌握。仓库作者说明公开源码已停止更新，这里描述的是可核查的 GitHub 版本。

## 与 Remember Me 和同类的异同

两个界面都可能显示一个词出现了三次，计算口径却不同。掰it 汇总当天句子学习记录中的生词；Remember Me 统计用户主动保存该词的次数，清零后仍可回看历史。

与 Read Frog 都关注整句阅读。掰it 的反馈围绕长句拆解和断句重做，Read Frog 的学习反馈则来自笔记卡的难度评分。

## 核查依据

上游默认分支快照 `f8831af8f1`。[README.md](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/README.md) · [useReviewData.ts](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/hooks/useReviewData.ts) · [DailyReview.tsx](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/tabs/DailyReview.tsx)

[返回排名与横向对比](README.md)
