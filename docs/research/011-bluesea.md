# 011 · BlueSea

样本排名第 11，共 **1,239 stars**（2026-12-11，洛杉矶）。[GitHub 仓库](https://github.com/jiangqizheng/BlueSea) · [仓库统计 API](https://api.github.com/repos/jiangqizheng/BlueSea)

## 从阅读到复习

1. 在网页上选中英文词查看翻译、听发音并收藏。之后该词在其他页面出现时，扩展可高亮仍在复习中的词，鼠标移入即可查看详情。
2. 单词本按日期和网页地址记录词频，能按当前页面、今日或累计词频排序。复习等级和下次提醒时间另行记录。
3. 到期词可以弹幕形式出现在网页里，关闭弹幕时可用卡片。选“认识”会推进复习等级，选“不认识”会回到初始间隔。仓库最近一次推送在 2022 年，以下描述基于仓库快照。

## 官方文档导读

[README](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/README.md)收录配置项、演示、间隔和导入导出说明，[变更记录](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/CHANGELOG.md)用于追踪历史行为。重点看同一个词在单词本、页面标记和弹幕里的不同状态。

## 先分清页面出现次数和记忆状态

假设已收录 charge，同一天在同一个 URL 首次标出 3 处，刷新后标出 2 处，后来又标出 5 处。该地址当天的结果是 **5**。同日另一个地址标出 2 处，当日合计 **7**。第二天重新分桶。这里统计的是脚本实际标出的结果，无法判断用户读过几次。

- 可开关划词、自动发音、中文注解、高亮与弹幕，设置黑名单、弹幕数量及速度。按当前页、今天、累计词频或复习阶段排序，分别适合读当前文章和整理长期词表。
- JSON 和 TXT 均可导入导出。按手册，导入纯词表需要逐词获取翻译，有等待成本。需要迁移进度时应先核对导出样例是否含学习状态。
- 间隔依次为 5 分钟、30 分钟、12 小时、1、2、4、7、15、30 天。每次以当前操作时间为起点。回答认识推进一档，走完后标记完成。回答不认识回到第零档，5 分钟后再提示。

## 技术架构与统计口径

[清单](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/manifest.json)采用 Manifest V2，示例适合研究历史交互。[Chrome 本地存储](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/logic.js#L12-L61)分开保存配置和词表，监听变化刷新界面。[新增逻辑](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/logic.js#L143-L184)可把词典返回的词作为主写法，把不同的选中形式放入 textExts，已存在时合并扩展写法。这个合并过程本身不会生成逐次保存的原句列表。

[高亮器](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/content_scripts/highlighter.js#L103-L156)遍历文本候选，排除已有标记，处理同一处的长度重叠。[统计函数](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/content_scripts/highlighter.js#L296-L326)按日期和完整 `location.href` 保留最大值。查询参数不同可能拆成两个页面，完整地址也可能包含敏感信息。[弹幕](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/content_scripts/bullet-screens.jsx#L236-L292)取待学列表，再调用[阶段更新](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/logic.js#L346-L391)。默认隐藏完成词，显示筛选和学习状态是两层判断。

## 与 Remember Me 和同类的异同

两者都关心反复遇到的生词。BlueSea 用页面词频衡量接触机会，并在新页面提示旧词。Remember Me 的计数来自主动保存，每次都有单独的原句和出处。看到三次、主动记一次，代表两种不同的学习行为。

与达达相比，BlueSea 会根据认识与否调整间隔。与 Read Frog 相比，BlueSea 的练习直接出现在网页上，Read Frog 的四档评级能区分答得吃力和轻松想起。

## 给 Remember Me 的设计建议

[到期词高亮](../../frontend/browser-extension/services/review-highlights.ts)适合做阅读提示。若用户需要“本页出现几次”，先仅在当前标签页计算，避免保存全量浏览地址。用刷新、懒加载、同页重复段落和 URL 参数变化测试，确保高亮不增加保存计数，也不推进复习。

## 核查依据

初次调研时的上游提交 `e7f2af8537`。[README.md](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/README.md) · [logic.js](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/logic.js)

[官方文档索引](official-docs.md#p11) · [功能与架构对照](architecture.md) · [返回排名与横向对比](README.md)
