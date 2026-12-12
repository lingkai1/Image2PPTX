# PPTX Craft · 图片转可编辑 PowerPoint

PPTX Craft 是一个 [DeepSeek Harness（DSH）插件](pptx_craft/README.md)。在对话中输入 `/pptx-craft`，可以用一段文案制作一页 16:9 幻灯片，也可以把截图或 SVG 转成 PowerPoint，在里面直接改文字、移动图形、调整连线。

**已有图片或 SVG？** 转换时无需配置生图 API Key。只有生成或修改图片时才需要配置生图渠道。

## 选一个任务开始

在已启用 `pptx_craft` 插件的 DSH 中，可以直接描述需求，也可以使用下列命令。处理已有文件时，请先附上文件或提供工作区路径。

| 任务 | 示例 | 需要生图密钥 |
| --- | --- | --- |
| 截图转可编辑 PPTX | `/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层、标签和箭头方向。` | 否 |
| SVG 转可编辑 PPTX | `/pptx-craft 将 diagram.svg 转成 diagram.pptx，保留可编辑的文字和连接线。` | 否 |
| 文案生成可编辑 PPTX | `/pptx-craft 做一页可编辑的 PPT，说明订单从创建、支付到发货的流程，标出支付失败后的重试路径。` | 是 |
| 只生成 PNG | `/pptx-craft 用华为红白风格画一页产品路线图，分为试点、推广、规模化三个阶段，只输出 PNG。` | 是 |

如果只需要中间的矢量图，可以要求「把这张截图重建为 SVG」。如需修改已有图片，可附上原图并说明要保留和修改的内容，例如「保留布局和文字，把背景改成白色，输出 PNG」。

默认使用简洁的现代风格。明确指定「华为风格」时，插件才会采用红白配色和相应的版式。说「做一页 PPT」时，默认交付可编辑的 `.pptx`。

## 配置运行环境

- **插件环境**需要 DSH `>=0.2.2-rc.0 <0.3.0` 和 Node.js 20 或更高版本。生成图片或识别截图需要宿主支持看图。
- **转换环境**优先使用 DSH 提供的 Python。使用系统 Python 时，需要 Python 3.10 或更高版本，导出 PPTX 还需安装 `python-pptx`。
- **生图配置**位于 DSH 的「插件 → pptx_craft」。默认使用火山方舟标准 API（Seedream 5.5），也可选择方舟 Agent Plan 或自定义 Seedream 兼容服务。自定义渠道需填写服务地址和模型 ID。请在插件设置中保存密钥，密钥由 DSH 凭据服务管理。

各渠道的模型 ID 和凭据名称见[插件配置说明](pptx_craft/README.md#channel-configuration-seedream-55)。

## 哪些内容可以编辑？

从文案开始时，插件先生成并检查一张 16:9 PNG。上传截图可以跳过生图，已有符合转换要求的 SVG 可以直接导出。

```text
文案 ──→ 幻灯片 PNG ──┐
                      ├──→ 重建并校验语义化 SVG ──→ 可编辑 PPTX
截图、PNG 或 JPEG ────┘
```

以架构图为例，插件会识别模块、标签及箭头之间的关系，用 SVG 描述这些元素，再将它们转换为 PowerPoint 原生文本框、形状和连接线。你可以单独修改模块名称或移动一个框。只输出 PNG 时，图内文字和图形无法单独编辑。

重建的 SVG 需通过严格校验。导出时会检查 PPTX 文件完整性，并确认转换结果为 `skipped 0`，即没有跳过元素。**结构检查无法保证排版完全一致**，中文密集、多行文本或复杂折线的页面还需要检查换行、遮挡和箭头位置。

最终文件默认保存在工作区根目录，也可指定路径。`demo.pptx` 旁的 `demo.pptx.trace.json` 记录转换详情。插件将提示词、候选图片等中间文件放在 `.pptx-craft-work/<task-id>/` 下。

## 在本地试跑 SVG 转换

无需启动 DSH 或调用生图服务。准备好 Python 和 `python-pptx` 后，在仓库根目录运行以下命令。示例图包含两个带中文标签的方框、一条直线箭头和一条折线箭头。

```bash
skills=pptx_craft/assets/vendor-skills
svg="$skills/pptx-ready-svg/references/minimal-valid.svg"
python3 "$skills/pptx-ready-svg/scripts/validate_pptx_svg.py" "$svg" --strict
python3 "$skills/svg2pptx/scripts/svg_to_editable_pptx.py" "$svg" -o demo.pptx
```

看到 `Converted 6 elements, skipped 0` 后，打开 `demo.pptx`，尝试把「来源组件」改成「订单服务」。替换 `svg` 变量即可测试自己的文件。遇到校验问题时，可对照 [SVG 编写规范](pptx_craft/assets/vendor-skills/pptx-ready-svg/references/svg-authoring-contract.md) 调整。

## 开发与打包

[主技能](pptx_craft/assets/pptx-craft/SKILL.md) 根据输入和目标格式选择处理步骤。插件只向用户开放 `/pptx-craft`，以下四个子技能由插件内部调用。

| 子技能 | 职责 |
| --- | --- |
| [slide-imagegen](pptx_craft/assets/vendor-skills/slide-imagegen/SKILL.md) | 设计通用现代风格的幻灯片，编写生图提示词并检查结果 |
| [hw-style-imagegen](pptx_craft/assets/vendor-skills/hw-style-imagegen/SKILL.md) | 根据结构化内容生成华为风格的页面提示词 |
| [pptx-ready-svg](pptx_craft/assets/vendor-skills/pptx-ready-svg/SKILL.md) | 重建文字、图形和连接关系，校验 SVG |
| [svg2pptx](pptx_craft/assets/vendor-skills/svg2pptx/SKILL.md) | 将 SVG 转换为原生 DrawingML 对象，输出 PPTX 和转换记录 |

[技能注册代码](pptx_craft/src/skill-provider.ts) 为两个生图子技能指定了 DSH 专用的调用方式。它们都使用 `pptx_craft_generate_image` 工具，子技能文档中的 Codex 和 OpenAI 图像生成说明不适用于 DSH。

**源码构建限制**：当前 [构建脚本](pptx_craft/scripts/build.mjs) 会先清空 `lib/`，再从相对 `pptx_craft/` 的 `../../skills/` [同步子技能](pptx_craft/scripts/sync-skills.mjs)，覆盖 `assets/vendor-skills/`。该源目录位于仓库之外。仅克隆本仓库时，内置脚本可用于上述转换示例，但构建、打包和打包测试仍需额外的技能源目录。

## 许可证与第三方代码

项目原创代码和文档采用 [Apache License 2.0](LICENSE)。内置的 PPT Master 原生 SVG 转换器沿用 MIT 许可证。重新分发时请保留其 [LICENSE](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/LICENSE) 和 [UPSTREAM.md](pptx_craft/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/UPSTREAM.md)。
