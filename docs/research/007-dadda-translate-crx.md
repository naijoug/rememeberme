# 007 · 达达 Dadda

样本排名第 7，共 **1,637 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/waynecz/dadda-translate-crx) · [仓库统计 API](https://api.github.com/repos/waynecz/dadda-translate-crx)

## 从阅读到复习

1. 在网页中选词查看翻译、英英释义和例句。用户也可选择先划词，再按 Alt 调出结果。
2. 收藏后在生词簿保留单词、例句、来源 URL 和当前阶段。历史版本还提供与扇贝、有道单词本同步的选项。
3. 提醒间隔依次为 5 分钟、30 分钟、1 小时、6 小时、12 小时。点击提醒主体或手动关闭通知都会推进阶段。作者已公告功能迁移至火山翻译，此处只分析达达仓库中的历史版本。

## 官方文档导读

[仓库首页及历史说明](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/README.md)集中列出迁移公告、截图、使用须知、FAQ 和待办。[版本记录](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/changelog-breif.json)可辅助追踪设置变化。以下只讨论快照中的 Chrome 扩展，不能据此判断火山翻译现有行为。

## 从一个词的五档提醒理解产品

划词后可用 Alt 决定是否打开翻译，减少复制文字时的打扰。用户能查英英解释、例句、听发音，从[生词簿](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/components/react/Vocabulary.js)整理收藏。红、橘、黄、蓝、绿表示提醒阶段。历史说明要求外部词本先登录相应网页。

| 用户处理通知的方式 | 后台执行的动作 | 对进度的含义 |
| --- | --- | --- |
| 点击主体 | 打开配置的词典页面，推进阶段 | 表示用户愿意再看一眼 |
| 手动关闭 | 只有 `byUser` 成立才在关闭回调推进。开启全部关闭选项时还会处理其他匹配通知 | 关闭一条可能影响多个词 |
| 不操作 | 闹钟同时设有首次延时和重复周期 | 本次弹出本身没有明确的掌握反馈 |
| 点击“我已经会这个单词了” | 从本地词簿移除并清理闹钟，启用同步时尝试向对应外部服务发出删除请求 | 会影响已保存的数据，超出停止提醒的范围 |

## 技术架构与数据流

[Vue 选词组件](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/components/vue/selection-mixin.js)与后台消息协作。[词对象](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/model/word.js)用短字段存文本、例句、URL、音标、创建时间和阶段，[存储封装](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/utils/storage.js)将词簿写入 Chrome 本地存储。后台按词建立[周期闹钟](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/chrome/alarm.js)，再显示[系统通知](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/chrome/toast.js)。

[阶段表](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/utils/constant.js)定义各次间隔。[推进函数](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/utils/vocabulary.js#L63-L91)将阶段限制在 1 至 5，越过第五档仍返回 5，因此最后一档仍可按 12 小时重复。[历史须知](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/README.md#L69-L78)把删除入口写作“斩掉这个单词”。[实际按钮](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/chrome/toast.js)写的是“我已经会这个单词了”。[通知事件](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/chrome/background/background.js#L222-L306)把关闭、主点击和按钮点击分开处理，外部删除请求是否成功需要另验。

## 与 Remember Me 和同类的异同

两个产品都保存阅读出处。达达会主动在浏览中弹词，适合短时回顾。Remember Me 浏览器端由用户开始练习，也可开启每日到期提醒。拼写练习能判断输入是否出错。关闭提醒只能说明用户处理过它，无法判断能否拼对。

BlueSea 同样在网页里安排复习，但会让学习者选择认识或不认识，后续间隔会随答案变化。达达把处理提醒本身视为进度，少一步操作，也少了对记忆情况的判断。

## 给 Remember Me 的设计建议

保留[每日汇总提醒](../../frontend/browser-extension/services/review-reminder.ts)和[评分](../../frontend/browser-extension/services/review-queue.ts)的分离。验收时分别模拟系统收起、用户关闭、点击后离开、明确作答，只有最后一个操作改变排期。若增加“停止提醒”，状态单独保存，删除仍需确认。

## 核查依据

初次调研时的上游提交 `40afa9390f`。[README.md](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/README.md) · [word.js](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/model/word.js)

[官方文档索引](official-docs.md#p07) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
