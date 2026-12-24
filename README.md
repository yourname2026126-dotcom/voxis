<p align="center">
  <img src="docs/poster.png" width="420" alt="VOXIS — 断网，也能听见英语">
</p>

<h1 align="center">VOXIS</h1>

<p align="center"><b>断网，也能听见英语。</b><br>
英语，不必在线。
纯单机英语学习 Android 应用 · 美式离线朗读模型内置 · 正式开源</p>

<p align="center">
  <a href="https://github.com/yourname2026126-dotcom/voxis/releases/download/apk-latest/voxis.apk"><b>⬇ 下载 APK（最新版）</b></a>
</p>

---

## 它不一样在哪

大多数背单词应用离开网络就瘫痪：词库在服务器、发音在云端。VOXIS 反过来做——

- **纯单机，零联网**：应用没有申请 INTERNET 权限，系统层面就上不了网。飞行模式、地铁、山里，照常学。
- **美式离线朗读**：Piper `en_US-lessac-medium` 语音模型直接装在 APK 里，由 sherpa-onnx 本地合成，不靠任何服务器。发音只有美音，专注一种口音练到底。
- **23,384 词全内置**：四级 7,508 · 六级 5,651 · 雅思 7,002 · 高频日常 3,223，含音标、释义、短语、例句、近义词。

## 功能

| | |
|---|---|
| **主页** | 竖滑单词/句子/名言卡（编辑风纸面背景），点卡听发音，滑走立刻断声，喜欢 / 深挖 / 收藏；名言 66 条，英文原句+作者+中文翻译 |
| **背词** | 每日 15 词，四本词书切换，认识 / 模糊 / 不会 |
| **收藏本** | 全站一份收藏数据，分类筛选、指定去除、一键清空 |
| **盲听** | 一轮 30–300 题，先听后揭晓，没听出的可重听 |
| **音标** | 44 个音标点读、口型说明、拼读规律、听音选音标 |
| **查词** | 英文 / 中文搜四本词库 |
| **口语角 · 日常对话** | 内置对话场景，点句听发音 |
| **数字** | 1–100 规律与点读、万 / 亿大数字对照、价格 / 电话 / 年份读法 |
| **我的** | 头像、壁纸、资料可换，收藏 / 喜欢 / 已学单词本 |

美音语速（0.6×–1.2×）与自动朗读是全局设置，学习页改了，主页同步生效。学习页与「我的」背景都可换图，半面/整页即时切换。所有数据只存在手机本地。

<p align="center">
  <img src="docs/home.jpg" width="240" alt="主页刷卡">
  <img src="docs/study.jpg" width="240" alt="学习背词">
  <img src="docs/me.jpg" width="240" alt="我的">
</p>

## 下载安装

点上方链接下载 `voxis.apk`（约 98 MB，大头是离线语音模型，建议 Wi-Fi），允许安装即可。Android 7.0+。

没声音时依次检查：媒体音量 → 美音首次点读需等模型加载 1–3 秒 → 设置里点「刷新界面」重开。

## 从源码构建

本仓库是 Capacitor 6 工程，GitHub Actions 自动打包：push 后 workflow 会下载 sherpa-onnx 与 Piper 美音模型、生成 Android 工程、打 debug APK 并发布到 Release `apk-latest`。本地构建需要 Node 20 + JDK 17 + Android SDK，步骤见 `.github/workflows/build-apk.yml`。

```
www/            单机界面与词库（index.html / app.js / style.css / data/*.json）
native/         离线美音 Capacitor 插件（VoxisTtsPlugin.java）
resources/      图标与启动图
docs/           海报与截图
```

## 开源与致谢

代码以 [MIT](LICENSE) 开源。词库数据衍生自 [KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary)（BSD 3-Clause）；离线语音由 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)（Apache 2.0）与 [Piper](https://github.com/rhasspy/piper) 语音模型驱动，构建时下载、不入仓库。感谢这些开源项目。

欢迎 Issue 与 PR。愿每一个认真学英语的人，断网的时候也能听见英语。
