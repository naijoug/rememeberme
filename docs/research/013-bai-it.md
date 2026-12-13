# 013 · 掰it

样本排名第 13，共 **600 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/CapeAga/bai-it) · [仓库统计 API](https://api.github.com/repos/CapeAga/bai-it)

## 从阅读到复习

1. 遇到难读的长句，扩展按语块拆句，并给生词加标记。悬浮可查内置词典，配置 API 密钥后可选用模型分析句式。
2. 学习记录保存在浏览器 IndexedDB。每日回顾从当天记录的生词列表汇总出现次数，优先抽取带有句式分析的句子做断句练习。
3. 用户可在今日生词中看释义、出现次数并标记掌握。仓库作者说明公开源码已停止更新，这里描述的是可核查的 GitHub 版本。

## 官方文档导读

[官网](https://bai-it.app/)和[安装指引](https://bai-it.app/install)面向分发版本。[历史 README](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/README.md)、[需求](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/prd.md)、[交互设计](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/design.md)、[架构](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/architecture.md)和[隐私说明](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/PRIVACY.md)描述公开项目。下文的断句和统计规则采用历史源码。

## 从“哪里读不懂”到“今天重做哪一句”

- **扫读时先减少干扰。** 用户调节断句力度和颗粒度。[本地规则](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/shared/scan-rules.ts)借助词性和连词识别条件、因果、转折等边界。粗分偏向明确标点和连词，细分还考虑介词短语、引语边界。比如 “If the battery is low, charge it before you leave.” 可以在条件和动作之间停顿。
- **需要时再精读。** 自动扫描后还可以手动拆句，悬浮看[词汇信息](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/shared/vocab.ts)。若启用模型，分析结果可补充手工练习所需的句式信息。仅靠本地规则时，用户仍能阅读。
- **回顾时先看今日。** [每日练习](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/tabs/DailyReview.tsx)可看原句、尝试断句、揭晓，再看今日生词并标记掌握。用户可以认识 charge 的词义，同时仍需练习它所在的长句。

## 技术架构与抽题规则

[内容脚本](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/content/index.ts)扫描文本并将断点对应回页面，[后台](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/background/index.ts)组织批量请求与缓存。README 中“数据全本地”需要限定范围。[模型适配器](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/shared/llm-adapter.ts#L249-L284)会把待处理句子编入请求并直接发送给所配服务商。[隐私说明](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/PRIVACY.md#L9-L23)也列明了这一网络请求。

[架构文档的目录](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/architecture.md#L25-L36)仍列出 `src/content/vocab-panel.ts`，快照中没有这个独立文件。实际[浮层交互](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/content/index.ts#L50-L118)位于内容脚本内，追踪悬浮查词应从这里开始。

[IndexedDB](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/shared/db.ts#L117-L155)分别存词汇、词汇上下文、句式、例句和学习记录。词汇按 word 唯一，学习记录按创建时间、句式和来源建立索引。[复习查询](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/hooks/useReviewData.ts#L33-L82)读出记录后在内存中完成抽题和统计。

1. 当地零点划分今天，周一为周起点。优先随机抽取今天同时有句式键和句子分析的记录，否则从今天任取，再退到全部历史。没有任何记录才为空。
2. 只对今天各记录的 `new_words` 逐项转小写并计数，再与词表匹配。因此昨天的句子能作为今天的备用练习，但不会给今天的生词统计加一。

## 与 Remember Me 和同类的异同

两个界面都可能显示一个词出现了三次，计算口径却不同。掰it 汇总当天句子学习记录中的生词。Remember Me 统计用户主动保存该词的次数，清零后仍可回看历史。

与 Read Frog 都关注整句阅读。掰it 的反馈围绕长句拆解和断句重做，Read Frog 的学习反馈则来自笔记卡的难度评分。

## 给 Remember Me 的设计建议

给[今日练习](../../frontend/browser-extension/services/practice-selection.ts)增加一个可选的长句回顾入口。用今天没有新保存、昨天有一条分析的场景验收，题目应注明“来自昨天”，今天的保存数仍为零。若需要在线分析，沿用逐次授权边界。

## 核查依据

初次调研时的上游提交 `f8831af8f1`。[README.md](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/README.md) · [useReviewData.ts](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/hooks/useReviewData.ts) · [DailyReview.tsx](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/src/options/tabs/DailyReview.tsx)

[官方文档索引](official-docs.md#p13) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
