<h1 align="center"><img src="assets/readme/hero.webp" width="100%" alt="PPTX Craft · 从图片到可编辑的 PowerPoint" /></h1>

<p align="center"><strong>把一张截图，变成能改字、换色、移动图形的 PowerPoint。</strong></p>
<p align="center">
  <a href="#快速开始">快速开始</a>　·　
  <a href="#本地体验">本地体验</a>　·　
  <a href="#生图配置">生图配置</a>　·　
  <a href="#开发与打包">开发与打包</a>
</p>

PPTX Craft 是一个 [DeepSeek Harness（DSH）插件](pptx_craft/README.md)。给它一张截图、一份 SVG 或一段文案，就能制作一页 16:9 幻灯片。**已有图片或 SVG 可以直接转换，无需生图密钥。**

## 一张封面，两场活动

| 从 SVG 导出的 PPTX | 编辑同一份 PPTX 后 |
| :---: | :---: |
| ![产品设计峰会，橙红色太阳落在蓝色山峦后](assets/readme/summit.png) | ![开发者大会，太阳改成金色并移至左上方](assets/readme/edited.png) |

这两张预览都由实际的 PPTX 文件渲染。左图的 [SVG 源文件](assets/readme/summit.svg) 转换后有 **3 个文本框和 5 个图形**。右图只改了标题和太阳的位置、颜色，山形和日期保持原样。整个修改过程无需重新生图。

[用这个示例试一次转换 ↓](#本地体验)

## 快速开始

在已启用 `pptx_craft` 的 DSH 中，附上文件或提供工作区路径，然后输入下面任意一条指令。也可以直接用自然语言描述需求。

**截图 → 可编辑 PPTX**

```text
/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层、标签和箭头方向。
```

**SVG → 可编辑 PPTX**

```text
/pptx-craft 将 summit.svg 转成 summit.pptx，让标题和太阳可以单独编辑。
```

**文案 → 单页 PPTX**　·　[需要生图配置](#生图配置)

```text
/pptx-craft 做一页订单流程图，展示创建、支付和发货，标出支付失败后的重试路径。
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

只有生成或修改图片时才需要这一步。在 DSH 的 **插件 → pptx_craft** 中选择渠道并保存对应密钥。密钥由 DSH 凭据服务管理。

| 生图渠道 | 模型或配置 | 凭据名称 |
| --- | --- | --- |
| 火山方舟标准 API（默认） | Seedream 5.5，支持指定接入点 ID | `ARK_API_KEY` |
| 火山方舟 Agent Plan | Seedream 5.5 | `ARK_AGENT_API_KEY` |
| 自定义兼容服务 | 填写兼容 Seedream 的服务地址和模型 ID | `PPTX_CRAFT_API_KEY` |

[查看渠道地址与默认模型 ID](pptx_craft/README.md#channel-configuration-seedream-55)

**运行环境**　DSH `>=0.2.2-rc.0 <0.3.0`，Node.js 20+。生成图片或识别截图需要宿主支持看图。转换时优先使用 DSH 提供的 Python，使用系统 Python 时请参考[本地体验](#本地体验)。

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

> [!IMPORTANT]
> **源码构建限制**　当前 [构建脚本](pptx_craft/scripts/build.mjs) 会先清空 `lib/`，再从相对 `pptx_craft/` 的 `../../skills/` [同步子技能](pptx_craft/scripts/sync-skills.mjs)，覆盖 `assets/vendor-skills/`。该源目录位于仓库之外。仅克隆本仓库时，内置脚本可用于上述转换示例，但构建、打包和打包测试仍需额外的技能源目录。

## 许可证与第三方代码

项目原创代码和文档采用 [Apache License 2.0](LICENSE)。内置的 PPT Master 原生 SVG 转换器沿用 MIT 许可证。重新分发时请保留其 [LICENSE](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/LICENSE) 和 [UPSTREAM.md](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/UPSTREAM.md)。
