# PPTX Craft

在 DeepSeek Harness 中用 `/pptx-craft` 制作一页可编辑的 PowerPoint。

- **从零生成 PPTX（0 → 1）**　输入需求或文案，插件会生成 16:9 效果图，将版面重建为 SVG，再导出可编辑的 PPTX。也可以只输出 PNG。开始前请先配置生图 API Key。
- **图片或 SVG 转 PPTX**　上传截图或 SVG，将文字、形状和连接线转成可单独编辑的 PowerPoint 对象。无需生图密钥。

## 安装到 DeepSeek Harness

**v0.1.8 修复了 DSH 0.4.0-rc.1 拒绝安装旧包的问题。** 如果 v0.1.7 安装失败，直接换用新包即可，无需设置版本豁免。若「已安装」列表中仍有旧版，请先卸载旧版。

1. [下载预编译安装包 pptx_craft-0.1.8.tgz](https://github.com/lingkai1/Image2PPTX/releases/download/v0.1.8/pptx_craft-0.1.8.tgz)，保留压缩包，无需解压。
2. 在 DSH 打开 **插件 → 添加插件**，在 **包名或地址** 中粘贴 `.tgz` 文件的完整路径，点击 **安装**。
3. 点击 **立即启用**，在插件列表打开 **PPTX Craft（单页 PPT 制作）**。

## 使用示例

- `/pptx-craft 从零做一页可编辑的订单流程 PPTX，展示创建、支付和发货，标出支付失败后的重试路径。`
- `/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层和箭头方向。`
- `/pptx-craft 用华为红白风格画一页产品路线图，只输出 PNG。`

## 环境与配置

支持 DSH `^0.2.2-rc.0 || ^0.3.0-rc.0 || ^0.4.0-rc.1`。插件要求 Node.js 20+，使用 DSH CLI 时还需满足对应版本的 Node.js 要求。转为 PPTX 需要 Python 3.10+ 和 `python-pptx`，识别截图需要宿主支持看图。转换已有图片或 SVG 无需生图密钥。

首次生图或改图前，请在 **插件 → PPTX Craft** 选择火山方舟标准 API、Agent Plan 或自定义端点，在「02 模型路由与凭据保险箱」填写 **API Key** 并保存。插件会向所选服务发送提示词和改图所需的参考图片。

[最新版本与校验文件](https://github.com/lingkai1/Image2PPTX/releases/latest) · [效果示例与完整说明](https://github.com/lingkai1/Image2PPTX#readme) · [反馈问题](https://github.com/lingkai1/Image2PPTX/issues)
