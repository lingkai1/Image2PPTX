# PPTX Craft

在 DeepSeek Harness 中用 `/pptx-craft` 制作单页 PowerPoint。上传截图或 SVG，重建可单独编辑的文字、形状和连接线。也可以从文案生成一页 16:9 幻灯片或 PNG 效果图。

## 使用示例

- `/pptx-craft 把这张架构图转成可编辑的 PPTX，保留分层和箭头方向。`
- `/pptx-craft 用华为红白风格画一页产品路线图，只输出 PNG。`

## 环境与配置

需要 DSH `>=0.2.2-rc.0 <0.3.0` 和 Node.js 20+。转为 PPTX 需要 Python 3.10+ 和 `python-pptx`，识别截图需要宿主支持看图。转换已有图片或 SVG 无需生图密钥。

生成或修改图片时，请在 **插件 → PPTX Craft** 选择火山方舟标准 API、Agent Plan 或自定义端点，在「02 模型路由与凭据保险箱」填写 **API Key** 并保存。插件会向所选服务发送提示词和改图所需的参考图片。

[安装包](https://github.com/lingkai1/Image2PPTX/releases/latest) · [效果示例与完整说明](https://github.com/lingkai1/Image2PPTX#readme) · [反馈问题](https://github.com/lingkai1/Image2PPTX/issues)
