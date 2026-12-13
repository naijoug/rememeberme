# 官方文档索引

返回[产品总览](README.md) · [功能与架构对照](architecture.md)

2026-12-12 整理，共收录 319 个不同的外部链接。每组标题回到产品分析。优先列中文手册，没有中文时选原文。链接按任务归类，方便从具体问题找到作者的说明。

**收录边界**　以仓库 README、官方手册目录、项目 Wiki、公开功能说明及与数据流相关的开发文档为范围。相同内容的多语版本合并，版本历史、归档方案和发布资料按目录或总页收录。未将社区讨论、第三方服务商自己的手册、登录后帮助和全部历史版本逐页收录。链接收录不代表该页所有功能都已做源码验证。各产品分析标出了核对过的具体路径。

**版本**　GitHub 文件尽量固定在原调研的提交。官网和 Wiki 会随上游更新。若站点说明与历史源码覆盖的版本不同，判断当时实现请用各篇的提交链接。

[01 Pot](#p01) · [02 简约翻译 KISS Translator](#p02) · [03 沙拉查词 Saladict](#p03) · [04 Read Frog](#p04) · [05 Yomitan](#p05) · [06 Lute v3](#p06) · [07 达达 Dadda](#p07) · [08 在线词典助手 ODH](#p08) · [09 asbplayer](#p09) · [10 LinguaCafe](#p10) · [11 BlueSea](#p11) · [12 Dictionariez](#p12) · [13 掰it](#p13) · [14 VocabSieve](#p14) · [15 OpenKoto](#p15)

<a name="p01"></a>

## 001 · [Pot](001-pot-desktop.md)

**桌面端**　[项目说明](https://github.com/pot-app/pot-desktop/blob/594d32ede96acd106b0256deaa8bb440ffcdff40/README.md)

**使用与排错**　[跨平台划词翻译和OCR](https://pot-app.com/) · [关于](https://pot-app.com/about.html) · [使用指南](https://pot-app.com/docs/) · [API 服务申请](https://pot-app.com/docs/api/) · [常见问题](https://pot-app.com/docs/faq.html) · [安装指南](https://pot-app.com/docs/install.html) · [外部调用](https://pot-app.com/docs/invoke.html) · [插件系统](https://pot-app.com/docs/plugin.html) · [Wayland](https://pot-app.com/docs/wayland.html) · [下载](https://pot-app.com/download.html) · [插件列表](https://pot-app.com/plugin.html)

**设置**　[备份设置](https://pot-app.com/docs/config/backup.html) · [常规设置](https://pot-app.com/docs/config/general.html) · [快捷键设置](https://pot-app.com/docs/config/hotkey.html) · [文字识别设置](https://pot-app.com/docs/config/recognize.html) · [服务设置](https://pot-app.com/docs/config/service.html) · [翻译设置](https://pot-app.com/docs/config/translate.html)

**翻译接口**　[阿里翻译](https://pot-app.com/docs/api/translate/alibaba.html) · [百度翻译](https://pot-app.com/docs/api/translate/baidu.html) · [彩云小译](https://pot-app.com/docs/api/translate/caiyun.html) · [ChatGLM](https://pot-app.com/docs/api/translate/chatglm.html) · [DeepL](https://pot-app.com/docs/api/translate/deepl.html) · [谷歌翻译](https://pot-app.com/docs/api/translate/google.html) · [小牛翻译](https://pot-app.com/docs/api/translate/niutrans.html) · [OpenAI](https://pot-app.com/docs/api/translate/openai.html) · [腾讯翻译君](https://pot-app.com/docs/api/translate/tencent.html) · [腾讯交互翻译](https://pot-app.com/docs/api/translate/transmart.html) · [火山翻译](https://pot-app.com/docs/api/translate/volcengine.html) · [有道翻译](https://pot-app.com/docs/api/translate/youdao.html)

**文字与图片识别**　[百度 OCR](https://pot-app.com/docs/api/recognize/baidu.html) · [百度图片翻译](https://pot-app.com/docs/api/recognize/baidu_img.html) · [讯飞 OCR](https://pot-app.com/docs/api/recognize/iflytek.html) · [讯飞公式识别](https://pot-app.com/docs/api/recognize/iflytek_latex.html) · [Simple LaTeX](https://pot-app.com/docs/api/recognize/simple_latex.html) · [腾讯 OCR](https://pot-app.com/docs/api/recognize/tencent.html) · [腾讯图片翻译](https://pot-app.com/docs/api/recognize/tencent_img.html) · [火山 OCR](https://pot-app.com/docs/api/recognize/volcengine.html)

**语音与收藏**　[Anki](https://pot-app.com/docs/api/collection/anki.html) · [欧路词典](https://pot-app.com/docs/api/collection/eudic.html) · [Lingva](https://pot-app.com/docs/api/tts/lingva.html)

<a name="p02"></a>

## 002 · [简约翻译 KISS Translator](002-kiss-translator.md)

**功能与工程**　[功能与版本](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/README.md) · [文档总目录](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/README.md) · [系统架构](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/architecture.md) · [开发与触发接口](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/DEVELOPER.md) · [商店说明](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/store/README.md) · [变更记录](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/CHANGELOG.md)

**接口约定**　[提示词](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/contracts/prompt-template-contract.md) · [图片解析](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/contracts/image-parse-results.md) · [插件开发](https://github.com/fishjar/kiss-translator-plugins/blob/main/docs/plugin-development-guide.md) · [官方插件](https://github.com/fishjar/kiss-translator-plugins) · [视觉验收归档](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/docs/archive/file-visual-results-acceptance.md) · [旧接口二版](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/custom-api_v2.md) · [旧接口一版](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/custom-api.md)

**维护**　[贡献](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/CONTRIBUTING.md) · [安全](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/SECURITY.md) · [版本管理](https://github.com/fishjar/kiss-translator/blob/435e152af1d9788948168bc06a49c4563e843bf3/VERSION_MANAGEMENT.md)

<a name="p03"></a>

## 003 · [沙拉查词 Saladict](003-ext-saladict.md)

**使用**　[中文说明](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/README-zh.md) · [首页](https://saladict.crimx.com/) · [下载](https://saladict.crimx.com/download.html) · [初次使用](https://saladict.crimx.com/notice.html) · [完整手册](https://saladict.crimx.com/manual.html) · [常见问题](https://saladict.crimx.com/q&a.html) · [隐私](https://saladict.crimx.com/privacy-policy.html)

**工作流**　[Anki](https://saladict.crimx.com/anki.html) · [OCR](https://saladict.crimx.com/ocr.html) · [浏览器外](https://saladict.crimx.com/native.html) · [YouTube](https://saladict.crimx.com/tips.html) · [机器翻译设计](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/docs/superpowers/specs/2026-06-06-machine-translators-design.md) · [贡献](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/CONTRIBUTING-zh.md) · [变更](https://github.com/crimx/ext-saladict/blob/5688d7542d21fe2c306bd35fcf1e45a85815984b/CHANGELOG.md)

<a name="p04"></a>

## 004 · [Read Frog](004-read-frog.md)

**项目**　[中文介绍](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/readmes/README.zh-CN.md) · [构建审查](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/SOURCE_CODE_REVIEW.md) · [变更](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/CHANGELOG.md) · [配置迁移](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/utils/config/migration-scripts/SYNC.md) · [自动保存](https://github.com/mengxi-ream/read-frog/blob/198f8d908cab366bc173753656cc191f3362fa1d/src/components/form/autosave.md)

**上手**　[使用教程](https://www.readfrog.app/zh/docs) · [安装教程](https://www.readfrog.app/zh/docs/installation) · [账号与套餐](https://www.readfrog.app/zh/docs/account-and-plans) · [触发入口](https://www.readfrog.app/zh/docs/entry-points) · [简洁模式](https://www.readfrog.app/zh/docs/simple-mode) · [快捷键](https://www.readfrog.app/zh/docs/shortcuts) · [问题排查](https://www.readfrog.app/zh/docs/troubleshooting) · [贡献指南](https://www.readfrog.app/zh/docs/contributing)

**阅读与输入**　[划词翻译](https://www.readfrog.app/zh/docs/selection-translation) · [输入翻译](https://www.readfrog.app/zh/docs/input-translation) · [翻译中心](https://www.readfrog.app/zh/docs/translation-hub) · [PDF 翻译](https://www.readfrog.app/zh/docs/pdf-translation) · [翻译本地 HTML 文件](https://www.readfrog.app/zh/docs/local-files) · [文本转语音](https://www.readfrog.app/zh/docs/tts) · [术语库](https://www.readfrog.app/zh/docs/glossary)

**整页翻译**　[网页翻译设置](https://www.readfrog.app/zh/docs/page-translation) · [悬停翻译](https://www.readfrog.app/zh/docs/page-translation/hover-translation) · [自定义提示词](https://www.readfrog.app/zh/docs/page-translation/prompts) · [一次请求是怎么拼出来的](https://www.readfrog.app/zh/docs/page-translation/prompts/pipeline) · [提示词变量](https://www.readfrog.app/zh/docs/page-translation/prompts/variables) · [自定义翻译样式](https://www.readfrog.app/zh/docs/page-translation/style) · [翻译控制](https://www.readfrog.app/zh/docs/page-translation/translation-control)

**视频**　[视频字幕翻译](https://www.readfrog.app/zh/docs/video-subtitles) · [AI 智能断句与 AI 字幕](https://www.readfrog.app/zh/docs/video-subtitles/ai-segmentation) · [字幕提示词](https://www.readfrog.app/zh/docs/video-subtitles/prompts) · [自定义字幕样式](https://www.readfrog.app/zh/docs/video-subtitles/style)

**站点与配置**　[站点控制](https://www.readfrog.app/zh/docs/site-control) · [站点控制与站点规则](https://www.readfrog.app/zh/docs/site-rules) · [配置、同步与备份](https://www.readfrog.app/zh/docs/config-backup) · [请求控制与批量翻译](https://www.readfrog.app/zh/docs/request-control)

**学习与笔记**　[学习流程](https://www.readfrog.app/zh/docs/learning) · [自定义 AI 指令](https://www.readfrog.app/zh/docs/custom-actions) · [笔记库、字段、笔记与卡片](https://www.readfrog.app/zh/docs/notebase) · [卡片模板](https://www.readfrog.app/zh/docs/notebase/card-templates) · [创建笔记库](https://www.readfrog.app/zh/docs/notebase/create) · [导入与导出](https://www.readfrog.app/zh/docs/notebase/import-export) · [管理笔记与字段](https://www.readfrog.app/zh/docs/notebase/manage) · [从扩展保存结果](https://www.readfrog.app/zh/docs/notebase/save-from-extension)

**复习**　[复习会话](https://www.readfrog.app/zh/docs/review) · [处理积压](https://www.readfrog.app/zh/docs/review/backlog) · [调度原理](https://www.readfrog.app/zh/docs/review/scheduling) · [学习设置](https://www.readfrog.app/zh/docs/review/study-settings) · [学习统计](https://www.readfrog.app/zh/docs/statistics)

**服务商**　[第三方服务商](https://www.readfrog.app/zh/docs/providers/built-in-providers) · [DeepL API Key 设置教程](https://www.readfrog.app/zh/docs/providers/deepl) · [DeepLX](https://www.readfrog.app/zh/docs/providers/deeplx) · [LM Studio 本地 AI 翻译设置教程](https://www.readfrog.app/zh/docs/providers/lm-studio) · [Ollama 本地 AI 翻译设置](https://www.readfrog.app/zh/docs/providers/ollama) · [OpenAI 兼容接口配置](https://www.readfrog.app/zh/docs/providers/openai-compatible-providers) · [配置服务商与 API Key](https://www.readfrog.app/zh/docs/providers/overview) · [纯翻译提供商](https://www.readfrog.app/zh/docs/providers/pure-translation-providers)

**外部助手**　[MCP](https://www.readfrog.app/zh/docs/mcp) · [连接 AI 助手](https://www.readfrog.app/zh/docs/mcp/connect) · [常见用法](https://www.readfrog.app/zh/docs/mcp/recipes) · [工具参考](https://www.readfrog.app/zh/docs/mcp/reference)

<a name="p05"></a>

## 005 · [Yomitan](005-yomitan.md)

**官方 Wiki**　[总览](https://yomitan.wiki/) · [入门](https://yomitan.wiki/getting-started/) · [语言](https://yomitan.wiki/supported-languages/) · [词典](https://yomitan.wiki/dictionaries/) · [Anki](https://yomitan.wiki/anki/) · [进阶](https://yomitan.wiki/advanced/) · [工具](https://yomitan.wiki/tools-resources/) · [迁移](https://yomitan.wiki/yomichan-migration/) · [排错](https://yomitan.wiki/support/) · [权限](https://yomitan.wiki/privacy/) · [参与开发](https://yomitan.wiki/contributing/)

**实现与扩展**　[项目说明](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/README.md) · [隐私](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/PRIVACY-POLICY.md) · [词典](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/dictionaries.md) · [制作词典](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/making-yomitan-dictionaries.md) · [模板](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/templates.md) · [语言支持](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/development/language-features.md) · [浏览器问题](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/browser-bugs.md) · [构建](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/development/npm-scripts.md) · [部署](https://github.com/yomidevs/yomitan/blob/a169a10e0f92094f4845a4730068561b184d3273/docs/operations/deployments.md)

<a name="p06"></a>

## 006 · [Lute v3](006-lute-v3.md)

**入口**　[仓库说明](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/README.md) · [手册](https://luteorg.github.io/lute-manual/) · [全文](https://luteorg.github.io/lute-manual/print.html) · [数据库](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/db/schema/README.md) · [命令行](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/lute/cli/README.md) · [解析插件](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/plugins/_template_/README.md) · [开发](https://github.com/LuteOrg/lute-v3/wiki/Development) · [变更](https://github.com/LuteOrg/lute-v3/blob/933d0840aede93b3999e6017ba7f5eba5e41206d/docs/CHANGELOG.md)

**安装与启动**　[Introduction](https://luteorg.github.io/lute-manual/intro.html) · [Installation](https://luteorg.github.io/lute-manual/install/install.html) · [Installing on Windows](https://luteorg.github.io/lute-manual/install/windows/index.html) · [Windows 10 (32 bit) using Python and pip](https://luteorg.github.io/lute-manual/install/windows/windows-10-32-bit-using-python.html) · [Windows using Docker](https://luteorg.github.io/lute-manual/install/windows/windows-using-docker.html) · [Installing on Android using Termux](https://luteorg.github.io/lute-manual/install/android-using-termux.html) · [MeCab for Japanese](https://luteorg.github.io/lute-manual/install/mecab.html) · [Language parser plugins](https://luteorg.github.io/lute-manual/install/plugins.html) · [Troubleshooting](https://luteorg.github.io/lute-manual/install/troubleshooting.html) · [Beta releases](https://luteorg.github.io/lute-manual/install/beta-releases.html) · [Starting and stopping](https://luteorg.github.io/lute-manual/usage/starting-and-stopping.html)

**语言与书库**　[Defining a language](https://luteorg.github.io/lute-manual/usage/languages/defining-languages.html) · [Dictionaries](https://luteorg.github.io/lute-manual/usage/languages/dictionaries.html) · [Word characters](https://luteorg.github.io/lute-manual/usage/languages/word-characters.html) · [Creating books](https://luteorg.github.io/lute-manual/usage/books/creating-books.html) · [The stats calculation](https://luteorg.github.io/lute-manual/usage/books/stats.html)

**阅读**　[Reading](https://luteorg.github.io/lute-manual/usage/reading/reading.html) · [Key bindings](https://luteorg.github.io/lute-manual/usage/reading/keyboard-bindings.html) · [Bulk editing](https://luteorg.github.io/lute-manual/usage/reading/bulk-editing.html) · [Copying text](https://luteorg.github.io/lute-manual/usage/reading/copying-text.html) · [Bookmarks](https://luteorg.github.io/lute-manual/usage/reading/bookmarks.html) · [Reading on mobile](https://luteorg.github.io/lute-manual/usage/reading-on-mobile.html) · [Overlapping terms](https://luteorg.github.io/lute-manual/usage/reading/overlapping-terms.html) · [The demo tutorial](https://luteorg.github.io/lute-manual/usage/reading/tutorial.html)

**词条**　[Terms](https://luteorg.github.io/lute-manual/usage/terms/terms.html) · [Parent terms](https://luteorg.github.io/lute-manual/usage/terms/parent-terms.html) · [Bulk editing](https://luteorg.github.io/lute-manual/usage/terms/bulk-editing.html) · [Editing in the Term list](https://luteorg.github.io/lute-manual/usage/terms/edit-using-term-listing.html) · [Linking parent-child statuses](https://luteorg.github.io/lute-manual/usage/terms/link-parent-child-statuses.html) · [Bulk term import](https://luteorg.github.io/lute-manual/usage/terms/bulk-term-import.html)

**制卡**　[Overview](https://luteorg.github.io/lute-manual/usage/ankiexport/index.html) · [Getting started](https://luteorg.github.io/lute-manual/usage/ankiexport/getting-started.html) · [Anki and AnkiConnect](https://luteorg.github.io/lute-manual/usage/ankiexport/anki-and-anki-connect.html) · [Enabling exports](https://luteorg.github.io/lute-manual/usage/ankiexport/enabling.html) · [Defining exports](https://luteorg.github.io/lute-manual/usage/ankiexport/defining-exports.html) · [Field mappings](https://luteorg.github.io/lute-manual/usage/ankiexport/field-mappings.html) · [Criteria](https://luteorg.github.io/lute-manual/usage/ankiexport/criteria.html) · [Exporting terms](https://luteorg.github.io/lute-manual/usage/ankiexport/exporting-terms.html) · [Examples](https://luteorg.github.io/lute-manual/usage/ankiexport/examples.html)

**主题、音频与维护**　[Themes](https://luteorg.github.io/lute-manual/usage/themes/themes.html) · [Toggling highlights](https://luteorg.github.io/lute-manual/usage/themes/toggling-highlights.html) · [Custom styles](https://luteorg.github.io/lute-manual/usage/themes/custom-styles.html) · [Adding audio](https://luteorg.github.io/lute-manual/usage/audio.html) · [Backup](https://luteorg.github.io/lute-manual/backup/backup.html) · [Restoring backups](https://luteorg.github.io/lute-manual/backup/restore.html) · [Command line jobs](https://luteorg.github.io/lute-manual/usage/command-line-jobs.html) · [Updating Lute](https://luteorg.github.io/lute-manual/usage/updating.html)

**其他**　[Frequently asked questions (FAQs)](https://luteorg.github.io/lute-manual/misc/faqs.html) · [Background](https://luteorg.github.io/lute-manual/background.html) · [Changelog](https://luteorg.github.io/lute-manual/misc/changelog.html) · [Backlog](https://luteorg.github.io/lute-manual/misc/backlog.html) · [Documentation feedback](https://luteorg.github.io/lute-manual/misc/doc-feedback.html)

<a name="p07"></a>

## 007 · [达达 Dadda](007-dadda-translate-crx.md)

**历史资料**　[公告、演示、使用须知与FAQ](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/README.md) · [版本摘要](https://github.com/waynecz/dadda-translate-crx/blob/40afa9390f3ab61fce818ad98a6c1359a44f2f9a/src/changelog-breif.json) · [归档版本](https://github.com/waynecz/dadda-translate-crx/releases)

<a name="p08"></a>

## 008 · [在线词典助手 ODH](008-odh.md)

**中文全套**　[项目说明](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/README.zh.md) · [背景](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/docs/background.zh.md) · [使用与排错](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/docs/user_guide_odh.zh.md) · [扩展开发](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/docs/dev_guide_odh.zh.md) · [词典脚本](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/docs/dev_guide_uds.zh.md) · [内置数据](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/docs/dev_guide_dict.zh.md) · [第三方许可](https://github.com/ninja33/ODH/blob/8ed596c4fcc6c7cdc93c7b222b92ea6227223a5e/THIRD_PARTY_LICENSES.md)

<a name="p09"></a>

## 009 · [asbplayer](009-asbplayer.md)

**入口**　[仓库说明](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/README.md) · [在线手册](https://docs.asbplayer.dev/docs/intro/) · [版本博客](https://github.com/asbplayer/asbplayer/tree/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/blog)

**开始使用**　[介绍](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/intro.md) · [兼容性](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/compatibility.md) · [加载字幕](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/getting-started/loading-subtitles.md) · [采句](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/getting-started/mining-subtitles.md) · [常见问题](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/common-issues.md) · [致谢](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/acknowledgements.md)

**播放与标注**　[在线字幕](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/online-subtitles.md) · [对时](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/subtitle-timing.md) · [文本过滤](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/subtitle-text-filtering.md) · [音轨](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/audio-track-selection.md) · [标注](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/annotation.md) · [移动端](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/mobile.md) · [离线安装](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/install-as-app.md)

**导出与集成**　[制卡详情](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/mining-in-depth.md) · [一键制卡](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/one-click-mining.md) · [组合用法](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/recipes.md) · [社区指南入口](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/community-guides.md) · [外部扩展](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/external-extensions.md) · [WebSocket](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/guides/web-socket-server.md) · [设置](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/reference/settings.md) · [外部API](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/docs/docs/reference/external-api.md)

**开发**　[Anki插件](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/plugins/anki/README.md) · [插件参数](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/plugins/anki/asbplayer-addon/config.md) · [API包](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/external-api/README.md) · [媒体处理](https://github.com/asbplayer/asbplayer/blob/b080d40614abfec9ffa745a321352cce9b83ddf8/ffmpeg/README.md)

<a name="p10"></a>

## 010 · [LinguaCafe](010-linguacafe.md)

**完整手册**　[官网](https://simjanos-dev.github.io/LinguaCafeHome/) · [在线Wiki](https://github.com/simjanos-dev/LinguaCafe/wiki/1.-Home) · [导航](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Home.md) · [安装与维护](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Setup.md) · [使用与功能](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Usage%20and%20features.md) · [杂项](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/Miscellaneous.md) · [FAQ](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/manual/FAQ.md)

**工程**　[项目说明](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/README.md) · [词典导入](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/JmdictImport.md) · [迁移](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/migration.md) · [贡献](https://github.com/simjanos-dev/LinguaCafe/blob/c1ea298ce40c65b9dd33e9b26fd2e52fae66f2c8/CONTRIBUTING.md)

<a name="p11"></a>

## 011 · [BlueSea](011-bluesea.md)

**扩展**　[配置、演示、间隔与导入导出](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/README.md) · [变更记录](https://github.com/jiangqizheng/BlueSea/blob/e7f2af85376ebe1c437ea7a63fcaabeedc1c4100/CHANGELOG.md)

<a name="p12"></a>

## 012 · [Dictionariez](012-dictionariez.md)

**用户**　[官网](https://dictionariez.pnl.dev/) · [版本与使用](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/README.md) · [隐私](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/privacy.md) · [在线隐私与卡片](https://dictionariez.pnl.dev/privacy.html) · [Flashcards](https://pnl.dev/flashcards) · [移动端](https://puffins.pnl.dev/)

**词典**　[添加词典](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/HOW-TO-ADD-A-DICT.md) · [词典列表同步提案](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/docs/dict-sync-flow.md) · [变更](https://github.com/pnlpal/dictionariez/blob/2b3ffb338fd678f8b1e6f1a77e23875484f3bac9/CHANGELOG.md)

<a name="p13"></a>

## 013 · [掰it](013-bai-it.md)

**功能与版本**　[官网](https://bai-it.app/) · [安装](https://bai-it.app/install) · [存档说明](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/README.md) · [隐私](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/PRIVACY.md) · [产品需求](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/prd.md) · [设计](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/design.md)

**历史实现**　[架构](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/architecture.md) · [本地断句](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/research/local-sentence-chunking.md) · [链接保留方案](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/research/url-preserve-plan.md) · [工作流](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/workflow.md) · [测试](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/testing.md) · [发布](https://github.com/CapeAga/bai-it/blob/f8831af8f1d05538b42278a736f17e96f2e45dee/docs/release.md)

<a name="p14"></a>

## 014 · [VocabSieve](014-vocabsieve.md)

**桌面使用**　[项目介绍](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/README.md) · [手册](https://docs.freelanguagetools.org/) · [导航](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/index.md) · [背景](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/background.md) · [工作流](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/workflows.md) · [安装](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/installation.md) · [配置](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/configuration/index.md) · [词汇追踪](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/tracking.md) · [资源](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/resources.md)

**批量采集**　[导入总览](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/index.md) · [Kindle](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/Kindle.md) · [KOReader](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/KOReader.md) · [自动采句](https://github.com/FreeLanguageTools/vocabsieve/blob/9e1e3295f0c52b880df04e9958fdecee003feb92/docs/importers/Autotext.md)

<a name="p15"></a>

## 015 · [OpenKoto](015-openkoto.md)

**产品与服务**　[官网](https://openkoto.com/) · [中文说明](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/README_cn.md) · [Web导读](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/docs/index.zh.md) · [302.AI](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/docs/302ai.zh.md) · [Google配置](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/docs/google-ai-studio.zh.md) · [Kimi](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/docs/kimi-k2.zh.md) · [隐私](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/legal/privacy.zh.md) · [条款](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/apps/web/src/content/legal/terms.zh.md)

**客户端与协议**　[运行](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/HowToRun_cn.md) · [iOS历史说明](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/README.md) · [iOS功能](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/AppStore/metadata-zh-Hans.md) · [分享扩展](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/openkoto-ios/ShareExtension/README.md) · [排期](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/vocabulary-srs-spec.md) · [认证](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/auth-spec.md) · [同步](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/sync-protocol-spec.md) · [同步用例](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/specs/fixtures/sync/README.md)

**助手与维护**　[助手指南](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/skills/openkoto/README.md) · [每日复习](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/skills/openkoto/workflows/daily-review.md) · [阅读](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/skills/openkoto/workflows/novel-reading.md) · [歌词](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/skills/openkoto/workflows/lyrics-study.md) · [部署](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/docs/ops/deploy.md) · [发布](https://github.com/hikariming/openkoto/blob/f6f195caada4882e9aea2726305a998fd73e8126/RELEASE_GUIDE.md) · [设计归档](https://github.com/hikariming/openkoto/tree/f6f195caada4882e9aea2726305a998fd73e8126/docs/plans)
