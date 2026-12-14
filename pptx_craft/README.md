# PPTX Craft

在 DeepSeek Harness 中用 `/pptx-craft` 制作单页 PowerPoint。上传截图或 SVG，重建可单独编辑的文字、形状和连接线。也可以从文案生成一页 16:9 幻灯片或 PNG 效果图。

## 安装到 DeepSeek Harness

1. [下载预编译安装包 pptx_craft-0.1.7.tgz](https://github.com/lingkai1/Image2PPTX/releases/download/v0.1.7/pptx_craft-0.1.7.tgz)，保留压缩包，无需解压。
2. 在 DSH 打开 **插件 → 添加插件**，在 **包名或地址** 中粘贴 `.tgz` 文件的完整路径，点击 **安装**。
3. 点击 **立即启用**，在插件列表打开 **PPTX Craft（单页 PPT 制作）**。

## 使用示例

- `/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层和箭头方向。`
- `/pptx-craft 用华为红白风格画一页产品路线图，只输出 PNG。`

## 环境与配置

需要 DSH `>=0.2.2-rc.0 <0.3.0` 和 Node.js 20+。转为 PPTX 需要 Python 3.10+ 和 `python-pptx`，识别截图需要宿主支持看图。转换已有图片或 SVG 无需生图密钥。

生成或修改图片时，请在 **插件 → PPTX Craft** 选择火山方舟标准 API、Agent Plan 或自定义端点，在「02 模型路由与凭据保险箱」填写 **API Key** 并保存。插件会向所选服务发送提示词和改图所需的参考图片。

[最新版本与校验文件](https://github.com/lingkai1/Image2PPTX/releases/latest) · [效果示例与完整说明](https://github.com/lingkai1/Image2PPTX#readme) · [反馈问题](https://github.com/lingkai1/Image2PPTX/issues)
