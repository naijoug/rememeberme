# 004 · Read Frog

样本排名第 4，共 **10,696 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/mengxi-ream/read-frog) · [仓库统计 API](https://api.github.com/repos/mengxi-ream/read-frog)

## 从阅读到复习

1. 选中词或短语，可以看译文、朗读或执行自定义 AI 动作。需要通读时，还可以切换整页双语显示。
2. 在动作里定义输出字段，把释义、例句和翻译映射到 Notebase，再选用卡片模板。同一份阅读笔记可以按不同方式出题。
3. 打开到期卡片后，按 Again、Hard、Good、Easy 四档自评。调度器根据评分安排下次出现的时间，划词工具栏也提供到期复习入口。

## 官方文档导读

[学习入口](https://www.readfrog.app/zh/docs/learning)串起[自定义动作](https://www.readfrog.app/zh/docs/custom-actions)、[从扩展保存](https://www.readfrog.app/zh/docs/notebase/save-from-extension)、[卡片模板](https://www.readfrog.app/zh/docs/notebase/card-templates)和[在线复习](https://www.readfrog.app/zh/docs/review)。以下调度行为来自产品手册，公开扩展可核对保存与计数流程。

## 一条笔记可以产生几种问题

| 用户的目标 | 配置和操作 | 结果与例外 |
| --- | --- | --- |
| 看懂材料 | 选择整页双语、仅译文、划词、输入翻译、PDF 或视频字幕。术语表和站点规则控制翻译 | [服务配置](https://www.readfrog.app/zh/docs/providers/overview)决定可用能力与处理位置 |
| 收集“充电”这种用法 | 让动作输出词条、释义和原句，连接笔记库并映射到列 | 先决定存哪些数据，模板以后仍可改。新字段需映射或跳过 |
| 练两种能力 | 用同一行生成认词卡和填空卡，保存前预览 | 空库不能开练。有笔记却无模板时先进入模板编辑器。揭晓后可就地改笔记 |
| 处理积压 | [学习设置](https://www.readfrog.app/zh/docs/review/study-settings)控制新卡等参数，可[推迟、分摊积压或休眠整库](https://www.readfrog.app/zh/docs/review/backlog) | 跳过单卡、暂停和整库休眠范围不同。迁移数据可[导出 CSV，或经 MCP 助手导入](https://www.readfrog.app/zh/docs/notebase/import-export) |

## 技术架构与故障处理

- **扩展收集。** [保存流程](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/components/custom-action/use-save-to-notebase.ts)区分直接保存、打开配置对话框和失败。[映射代码](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/utils/notebase/mapping.ts)连接动作输出和笔记列。遇到登录或连接步骤时，[待保存对象](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/utils/notebase/pending-save.ts#L24-L34)有 10 分钟有效期，[后台](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/entrypoints/background/notebase-pending-save.ts)接续处理。不能把临时保存理解为永久离线队列。
- **到期入口。** [计数钩子](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/hooks/use-review-due-count.ts)按用户隔离查询缓存，带时区请求统计，排除休眠库，合计新卡、学习中和复习卡。访客、加载中或缺统计时可能显示零。因此“今日可学”包含未学新卡，不能直接与只统计过期卡的数字比较。
- **在线调度。** [调度说明](https://www.readfrog.app/zh/docs/review/scheduling)描述 FSRS-7、难度、快慢稳定性和目标保留率。四档按钮预示不同间隔。默认目标为 90%，调高通常意味着更频繁的复习。扩展此处调用统计接口，无法仅凭它验证服务端权重和优化实现。

## 与 Remember Me 和同类的异同

两者都能从选中文本进入解释和复习。Read Frog 让用户决定笔记要存哪些字段、卡片怎样提问。Remember Me 默认记下这次保存的词形、释义和出处，把之后的再遇追加到同一个词条。

与 BlueSea 相比，Read Frog 允许用户先设计笔记字段与卡片模板，再通过四档评分决定复习间隔。BlueSea 把旧词高亮在后续网页中，用“认识”和“不认识”两种反馈调整进度。

## 给 Remember Me 的设计建议

[现有队列](../../frontend/browser-extension/services/review-queue.ts)按词排期。先保留“认词”和“填空”共用一次作答的规则，测试用户是否经常认得词却想不起语境。若需要独立排期，先定义卡片身份、同步版本和同一笔记当天出题上限。用两个模板、一条笔记、一次离线重试检查是否重复推进。

## 核查依据

初次调研时的上游提交 `198f8d908c`。[README.md](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/README.md) · [review-due-tab.tsx](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/components/ui/selection-popover/review-due-tab.tsx)

[官方文档索引](official-docs.md#p04) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
