<h1 align="center"><img src="assets/readme/hero.webp" width="100%" alt="PPTX Craft · 从图片到可编辑的 PowerPoint" /></h1>

<p align="center"><strong>用一段文案从零生成可编辑的 PPTX，也能把截图或 SVG 转成 PowerPoint。</strong></p>
<p align="center">
  <strong><a href="https://github.com/lingkai1/Image2PPTX/releases/download/v0.1.8/pptx_craft-0.1.8.tgz">下载 PPTX Craft v0.1.8 · DSH 安装包（.tgz）</a></strong>　·　
  <a href="https://github.com/lingkai1/Image2PPTX/releases/latest">版本说明与校验文件</a>
</p>
<p align="center">
  <a href="#效果展示">效果展示</a>　·　
  <a href="#快速开始">快速开始</a>　·　
  <a href="#本地体验">本地体验</a>　·　
  <a href="#生图配置">生图配置</a>　·　
  <a href="#开发与打包">开发与打包</a>
</p>

PPTX Craft 是一款 [DeepSeek Harness（DSH）插件](pptx_craft/README.md)。在会话里输入 `/pptx-craft`，可以用两种方式制作一页可编辑的 PowerPoint。

- **从零生成 PPTX（0 → 1）**　给出主题、要点或文案，无需上传图片。插件先生成一张 16:9 幻灯片效果图，再将版面重建为 SVG，最后导出可编辑的 `.pptx`。也可以指定只输出 PNG。开始前请先[配置生图 API Key](#生图配置)。
- **图片或 SVG 转 PPTX**　上传截图、PNG 或 JPEG，插件会将图中的文字、形状和连接线重建为可单独编辑的 PowerPoint 对象。已有 SVG 可以直接转成 `.pptx`。两种转换都**无需生图密钥**。

## 一张封面，两场活动

| 从 SVG 导出的 PPTX | 编辑同一份 PPTX 后 |
| :---: | :---: |
| ![产品设计峰会，橙红色太阳落在蓝色山峦后](assets/readme/summit.png) | ![开发者大会，太阳改成金色并移至左上方](assets/readme/edited.png) |

这两张预览都由实际的 PPTX 文件渲染。左图的 [SVG 源文件](assets/readme/summit.svg) 转换后有 **3 个文本框和 5 个图形**。右图只改了标题和太阳的位置、颜色，山形和日期保持原样。整个修改过程无需重新生图。

[用这个示例试一次转换 ↓](#本地体验)

## 效果展示

以下是 `/pptx-craft` 从零生成的 16:9 效果图。插件根据需求编写提示词，调用 Seedream 5.5 生成图片并自动检查画面。说「做一页 PPT」时，插件还会将效果图重建为可编辑的 PPTX。

| 现代中性科技风 · 四层参考架构 | 工业蓝图极客风 · 嵌套式数据底座 |
| :---: | :---: |
| ![企业级 AI Agent 平台四层参考架构](assets/readme/showcase/agent-platform-arch.webp) | ![实时流批一体 Lakehouse 数据底座架构](assets/readme/showcase/lakehouse-blueprint.webp) |
| **Nature 学术期刊风 · 机制图解** | **经济学人数据新闻风 · 商业盈利洞察** |
| ![企业级知识图谱与向量混合检索 GraphRAG 架构](assets/readme/showcase/graphrag-nature.webp) | ![新茶饮与现制咖啡下沉市场盈利洞察](assets/readme/showcase/economist-insight.webp) |
| **麦肯锡咨询编辑风 · 瀑布图拆解** | **Linear 暗黑科技风 · 云边端闭环架构** |
| ![跨境电商海外仓履约成本瀑布拆解洞察](assets/readme/showcase/fulfillment-waterfall.webp) | ![云边端协同工业视觉质检架构](assets/readme/showcase/edge-vision-dark.webp) |

<details>
<summary>展开查看更多风格（全英文暗黑架构、日系纸感、小米发布会风、华为红白风）</summary>

| 全英文暗黑风 · 跨区域双活架构 | 日系极简纸感风 · 流式语音管道 |
| :---: | :---: |
| ![Global Active-Active SaaS Architecture](assets/readme/showcase/global-saas-en.webp) | ![实时多模态语音对话 Agent 超低延迟流式架构](assets/readme/showcase/voice-agent-jp.webp) |
| **发布会暗黑大字风 · 营销参数墙** | **华为红白企业风 · 按需切换** |
| ![全域端到端智驾平台发布会参数页](assets/readme/showcase/xiaomi-launch-dark.webp) | ![分布式云原生向量数据库核心架构](assets/readme/showcase/huawei-vectordb.webp) |

</details>

## 快速开始

**v0.1.8 修复了 DSH 0.4.0-rc.1 拒绝安装旧包的问题。** 如果 v0.1.7 安装失败，直接换用新包即可，无需设置版本豁免。若「已安装」列表中仍有旧版，请先卸载旧版。

1. [下载 pptx_craft-0.1.8.tgz](https://github.com/lingkai1/Image2PPTX/releases/download/v0.1.8/pptx_craft-0.1.8.tgz)。安装包已编译好，保留 `.tgz` 文件即可，无需解压或下载源码。
2. 在 DeepSeek Harness 打开 **插件 → 添加插件**，将下载文件的完整路径粘贴到 **包名或地址** 输入框，点击 **安装**。在 macOS 的访达中，选中文件后按 `⌥⌘C` 可复制路径。
3. 点击 **立即启用**，打开 **PPTX Craft（单页 PPT 制作）**。看到「生图引擎通道」和「模型路由与凭据保险箱」就可以开始使用了。

如从 v0.1.5 升级，安装后请重启一次 DSH。

在 DSH 会话里直接描述需求即可。转换已有文件时，请附上文件或提供工作区路径。

**从零生成可编辑 PPTX**　·　[需要生图配置](#生图配置)

```text
/pptx-craft 从零做一页可编辑的订单流程 PPTX，展示创建、支付和发货，标出支付失败后的重试路径。
```

**截图 → 可编辑 PPTX**

```text
/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层、标签和箭头方向。
```

**SVG → 可编辑 PPTX**

```text
/pptx-craft 将 summit.svg 转成 summit.pptx，让标题和太阳可以单独编辑。
```

**文案 → PNG**　·　[需要生图配置](#生图配置)

```text
/pptx-craft 用华为红白风格画一页产品路线图，分为试点、推广、规模化三个阶段，只输出 PNG。
```

默认采用简洁的现代风格，明确指定「华为风格」时才切换为红白版式。说「做一页 PPT」默认交付可编辑的 `.pptx`。如果只想拿到矢量图，可以说「把这张截图重建为 SVG」。

## 本地体验

在仓库根目录运行以下命令，即可生成上面的峰会封面。需要 Python 3.10+ 和 `python-pptx`，无需启动 DSH 或调用生图服务。

```bash
skills=pptx_craft/assets/vendor-skills
svg=assets/readme/summit.svg
python3 "$skills/pptx-ready-svg/scripts/validate_pptx_svg.py" "$svg" --strict
python3 "$skills/svg2pptx/scripts/svg_to_editable_pptx.py" "$svg" -o summit.pptx
```

看到 `Converted 8 elements, skipped 0` 后，打开 `summit.pptx`，双击标题换成你的活动名称，再选中太阳调整填充色。

<details>
<summary>如何测试自己的 SVG、检查转换结果和查找输出文件？</summary>

把 `svg` 改成自己的文件路径。想测试箭头和折线，可以使用[连接线示例](pptx_craft/assets/vendor-skills/pptx-ready-svg/references/minimal-valid.svg)。遇到校验问题时，请对照 [SVG 编写规范](pptx_craft/assets/vendor-skills/pptx-ready-svg/references/svg-authoring-contract.md) 调整。

插件会将图片中的文字、图形和连接关系重建为 SVG，再转换为 PowerPoint 原生对象。导出时会检查文件完整性，`skipped 0` 表示没有跳过元素。对于密集中文、多行文本和复杂折线，还应打开文件检查换行、遮挡和箭头位置。

DSH 默认将成品写入工作区根目录，也可指定路径。转换记录 `*.pptx.trace.json` 与成品放在一起。提示词、候选图片等中间文件位于 `.pptx-craft-work/<task-id>/`。

</details>

## 生图配置

从文案生成 PPTX 或 PNG 时，插件会调用生图服务。首次生图或改图前，请先配置密钥。仅转换已有图片或 SVG 时可以跳过这一步。

进入 **插件 → PPTX Craft**，在「01 生图引擎通道」选择渠道，在「02 模型路由与凭据保险箱」的 **API Key** 输入框填写密钥，点击「保存」。如果显示「已配置」，留空即可保留原密钥。

![DSH 中的 PPTX Craft 配置页。选择生图渠道，在下方蓝框内填写 API Key，点击左下角的保存按钮。](assets/readme/showcase/dsh-api-key-v0.1.7.png)

生图时插件会向所选服务发送提示词，改图时还会发送参考图片。请使用可信端点，并确认相关内容可以发给该服务。插件通过 DSH 凭据服务读取密钥，无需在会话中粘贴。

| 生图渠道 | 默认端点与模型 | 凭据名称 |
| --- | --- | --- |
| 火山方舟标准 API（默认） | `ark.cn-beijing.volces.com/api/v3` · `doubao-seedream-5-5-261028`（支持 `ep-...`） | `ARK_API_KEY` |
| 火山方舟 Agent Plan | `ark.cn-beijing.volces.com/api/plan/v3` · `doubao-seedream-5.5` | `ARK_AGENT_API_KEY` |
| 自定义兼容服务 | 自定义 Base URL + 模型 ID（自动补全 `/images/generations`） | `PPTX_CRAFT_API_KEY` |

**运行环境**　支持 DSH `^0.2.2-rc.0 || ^0.3.0-rc.0 || ^0.4.0-rc.1`。插件要求 Node.js 20+，使用 DSH CLI 时还需满足对应版本的 Node.js 要求。生成图片或识别截图需要宿主支持看图。转换时优先使用 DSH 提供的 Python，使用系统 Python 时请参考[本地体验](#本地体验)。

## 开发与打包

<details>
<summary>查看主技能和四个子技能的分工</summary>

[主技能](pptx_craft/assets/pptx-craft/SKILL.md) 根据输入和目标格式选择处理步骤。插件只向用户开放 `/pptx-craft`，以下四个子技能由插件内部调用。

| 子技能 | 职责 |
| --- | --- |
| [slide-imagegen](pptx_craft/assets/vendor-skills/slide-imagegen/SKILL.md) | 设计通用现代风格的幻灯片，编写生图提示词并检查结果 |
| [hw-style-imagegen](pptx_craft/assets/vendor-skills/hw-style-imagegen/SKILL.md) | 根据结构化内容生成华为风格的页面提示词 |
| [pptx-ready-svg](pptx_craft/assets/vendor-skills/pptx-ready-svg/SKILL.md) | 重建文字、图形和连接关系，校验 SVG |
| [svg2pptx](pptx_craft/assets/vendor-skills/svg2pptx/SKILL.md) | 将 SVG 转换为原生 DrawingML 对象，输出 PPTX 和转换记录 |

[技能注册代码](pptx_craft/src/skill-provider.ts) 为两个生图子技能指定了 DSH 专用的调用方式。它们都使用 `pptx_craft_generate_image` 工具，子技能文档中的 Codex 和 OpenAI 图像生成说明不适用于 DSH。

</details>

克隆本仓库后即可独立完成类型检查、单元测试、构建与打包：

```bash
pnpm --dir pptx_craft install
pnpm --dir pptx_craft run typecheck && pnpm --dir pptx_craft test
pnpm --dir pptx_craft run build && npm pack --pack-destination pptx_craft ./pptx_craft
```

## 许可证与第三方代码

项目原创代码和文档采用 [Apache License 2.0](LICENSE)。内置的 PPT Master 原生 SVG 转换器沿用 MIT 许可证。重新分发时请保留其 [LICENSE](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/LICENSE) 和 [UPSTREAM.md](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/UPSTREAM.md)。
