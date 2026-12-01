# 服务端词库迁移本地验收

日期：2026-11-11（America/Los_Angeles）。浏览器候选版本：0.1.8。状态：本地代码、构建、自动化与临时浏览器验收通过；生产部署、真实公网接口和商店分发尚未执行。

## 交付结果

三套数据已移至 `backend/resources/dictionaries/`，原扩展的 594 个数据文件与 Git 基线逐字节一致。bundle 版本为 `940533c53dd1d1a6996265707cdd0c8013c610fc3109791d5c32c09caf78be5f`。Node 启动及构建验证完整性，部署包包含数据，不再依赖前端 public 目录。

新增 entry/catalog 路径贯通网关、loopback bridge 和 Node。审核词条优先，WordNet 提供英文补充，IPA 按精确拼写读取；该入口不调用外部提供方。旧 dictionary/translation 接口保持兼容，仅为缺失字段回退。

插件实现有界 IndexedDB 缓存、字段独立年龄与版本、陈旧预览、并发请求合并与取消、旧翻译缓存只读兼容。分类目录按需下载，不上传生词表。练习使用独立 cache-only 消息读取现有翻译和 IPA，不调用网络接口。

| 产物 | 大小 |
| --- | ---: |
| 0.1.7 正式版解压文件基线 | 36,798,249 bytes（35.09 MiB） |
| 0.1.8 正式版解压文件 | 498,944 bytes（0.476 MiB），16 个文件 |
| 0.1.8 ZIP | 169,154 bytes（165.2 KiB） |
| 本地反馈版目录 | 658,766 bytes（0.628 MiB） |
| catalog JSON | 198,492 bytes |

正式包解压体积减少约 98.6%。ZIP SHA-256：`63b48bd41c701075e64f56f00127dd6beec3f890dac73c8f058fda4940afc992`。完整机器可读结果见[验收回执](2026-11-11-server-dictionary.json)。候选 ZIP 位于忽略目录 `.output/remember-me-0.1.8-chrome.zip`，不作为仓库源码提交。

## 已执行验证

使用各包要求的 Node 22.22.3，依赖未新增或升级，package/lockfile 版本同步为 0.1.8。

- 扩展完整 Vitest：50 文件、425 测试通过；Vue TypeScript 检查通过。最后仅发布脚本版本判断有调整，其独立回归再次通过。
- 后端完整 Vitest：22 文件、159 测试通过；最终新增取消传递测试后，网关/桥接 9 项回归通过，当前合计 160 项已验证；Node 与网关 TypeScript 检查通过。后端数据测试对照全部 15,434 审核词条、146,548 IPA 拼写与六类词表成员。
- 旧离线转换回归读取迁移后的同一份后端数据；不把该测试称为当前扩展离线整库能力。
- Chrome ZIP 解压完整性检查：15 个关联入口资源、16 个文件，无完整词库目录，满足 3 MiB 解压与 1.5 MiB ZIP 上限。
- 后端发布归档在仓库外的临时目录独立启动；验证新 entry/catalog、健康状态、旧鉴权边界、不含数据库/凭证、SQLite WAL 备份及新路径恢复。构建会先清理生成的词库目录，避免旧文件混入新 bundle。
- Chrome for Testing 151.0.7922.34 使用最终 ZIP 和一次性 profile。测试只把查询 origin 重定向到真实本地 gateway → bridge → Node 链路，阻断其他网络。一次冷 entry 返回英文、中文、IPA；审核命中无 provider 请求；分类目录有效；浏览器进程重启后缓存保留；断网练习零查词尝试；合成导出保持一致；无缓存离线词明确失败。
- 既有跟打/默写全流程脚本通过，验证旧翻译缓存可读和无 IPA 时不联网补查。popup 的目录尝试允许并被阻断；练习本身的零网络由专用链路验收独立断言。
- agent-browser 检查一次性浏览器中的分类筛选和单词详情，双语例句、音标、非整数计数和历史正常显示。没有操作日常 Chrome 数据。
- 已运行的本地反馈服务因包指纹变化而需重启；通过原 `local:start` 复用服务恢复，`local:status` 健康。没有重装扩展，未据此声称日常 Chrome 已加载更新。

本地性能：Node 读取器在本机 8 路并发、104 次热读取中 p95 约 0.17 ms，首次词条读取约 3.9 ms。完整启动验证约 539 ms，当时 RSS 增量约 76 MB；这不是稳态内存或生产容量结论。公网 p95 与线上限流影响待部署后验证。

临时记录与截图仅在 `.qa/server-dictionary/`，包括 `selection.png`、`practice.png`、`popup-review.png`、`acceptance.json` 和测试日志；后端性能记录在 `backend/.qa/server-dictionary/performance.json`。这些路径不保证存在于新克隆。

## 原文档与代码差异处理

下表只列本次核实的原有不一致；“本地词库改为服务端”本身是本轮设计变更，不冒充原有文档错误。历史 0.1.1 商店文案明确标为历史，保留不变。

| 文档或验证说明位置 | 对应代码位置 | 原有具体差异 | 处理 |
| --- | --- | --- | --- |
| [扩展 README 的 Troubleshooting](../../README.md) | [SelectionPopup.vue](../../components/SelectionPopup.vue) | 要求看到 `Dictionary · WordNet`，但当前卡片已不展示来源页脚 | 改成检查服务与缓存，不再要求该文字 |
| [release-smoke.cjs](../../scripts/release-smoke.cjs) 的可见文字断言 | [SelectionPopup.vue](../../components/SelectionPopup.vue) | 仍等待 `WordNet`、`Online translation` 提供方页脚，和组件实际渲染不符 | 改为验证单词及中文结果；新增完整链路脚本验证实际数据与来源 |
| [隐私 Markdown](../release/privacy-policy.md) 与[发布 HTML](../../../../backend/lookup-gateway/public/privacy.html) 的缓存段落 | [translation-cache.ts](../../services/translation-cache.ts) | 文案写最多 500 条，原代码已是 10,000 条；Markdown 其他段落也曾写 10,000 | 统一为新实现 5,000 词 / 20 MiB，注明旧库只读保留；HTML 从 Markdown 重建 |
| 同两份隐私文件的 provider 段落 | [SelectionPopup.vue](../../components/SelectionPopup.vue)、[WordDetail.vue](../../components/WordDetail.vue) | 写“Results show the provider actually used”，但来源只保留于数据，UI 已省略页脚 | 明确来源元数据保留、卡片不显示 provider 页脚 |
| [隐私 Markdown 的 practice 段落](../release/privacy-policy.md) | [PracticePronunciation.vue](../../components/practice/PracticePronunciation.vue) | 写发音仅用户触发，但 active turn 会自动播放本地语音 | 改为可自动播放当前练习词，并说明暂停/重播及仅本地语音 |
| [根架构说明的 Independent dictionary generation](../../../../docs/architecture.md) 与[扩展 README 概述](../../README.md) | [审核 manifest](../../../../backend/resources/dictionaries/rememberme/manifest.json) | 仍称浏览器当前读取 1,000 词，实际迁移基线已含 15,434 拼写条目 | 更新为 15,434 条及服务端查询路径 |

## 发布前的剩余步骤

先部署这个兼容版本的 Node、bridge 和个人 Cloudflare 网关，再进行少量公开测试词的端到端 smoke 与美国网络延迟测量，随后分发轻量插件。还需观察生产资源与限流情况。迁移后的隐私 HTML 已准备好，但没有发布到线上。

回退必须继续提供 entry/catalog：保留本次已验证的 API 兼容服务与 bundle，后续只切换完整兼容 release。不能在已有轻量客户端后回退到完全没有新接口的老服务。缓存可重建，收藏、计数、历史、账户分区和旧翻译库不得因此清空。

工作区原有未跟踪文件 `docs/verification/2026-11-05-everyday-query.md`（扩展包内）保持原样。没有提交、推送、生产部署或商店发布。
