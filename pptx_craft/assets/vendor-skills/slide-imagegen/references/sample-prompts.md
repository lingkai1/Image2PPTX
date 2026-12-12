# Sample Slide Prompts

Reference prompt recipes following the `slide-imagegen` labeled schema. Treat these as structural starting points, not rigid templates — adapt detail level to the user's specificity policy and match the prompt language to the slide's primary copy.

## 1. Layered System Architecture (`infographic-diagram`, Chinese)

```text
Use case: infographic-diagram
Asset type: 16:9 演示页图片（企业级 AI Agent 平台分层技术架构图）
Primary request: 绘制一页标题为"企业级 Agent 平台四层参考架构"的 16:9 现代科技风架构演示页，清晰呈现自顶向下的四层能力栈与右侧贯穿治理体系。
Scene/backdrop: 铺满整张画布的纯白与极浅冷灰（#FFFFFF / #F8FAFC）干净演示底版，四周留有均匀页边距。
Subject:
- 顶部标题区：左上角粗体深灰主标题"企业级 Agent 平台四层参考架构"，下方一行精炼副标题"解耦模型底座与业务编排，实现可观测、可治理的规模化落地"。
- 主体左侧（占宽度 78%），自上而下排列 4 个等宽圆角浅色分层容器，层间以简洁向下的实线箭头连接：
  1. 第一层（浅蓝高亮边框）：标题"交互与场景层"，内含 3 个并排白色子模块卡片："对话工作台"、"IDE / CLI 嵌入"、"业务系统 API 网关"。
  2. 第二层（深钴蓝重点层）：标题"编排与记忆层"，内含 4 个并排卡片："任务规划器"、"工具路由与沙箱"、"工作流状态机"、"长短期记忆库"。
  3. 第三层（浅灰结构层）：标题"知识与数据连接层"，内含 3 个并排卡片："混合检索引擎"、"企业权限同步"、"结构化 SQL / MCP 连接器"。
  4. 第四层（深石板灰底座层）：标题"模型与算力路由层"，内含 3 个并排卡片："多模型统一网关"、"推理缓存与降级"、"私有化 GPU 算力池"。
- 主体右侧（占宽度 18%），一条纵向贯穿四层的青绿色淡底侧边栏，标题"安全与可观测底座"，自上而下列出 4 项："身份与 RBAC"、"敏感数据脱敏"、"全链路 Trace"、"效果评测闭环"。
- 底部一条极简浅灰结论条："核心架构原则：模型可插拔 · 工具强隔离 · 过程全可追溯"。
Style/medium: 现代科技企业级扁平矢量风演示幻灯片，线条克制、圆角轻柔（8px）、极简无冗余装饰，无烟雾光效与 3D 立体阴影。
Composition/framing: 16:9 横版满幅幻灯片（2048x1152），严格对齐的网格排版、充足留白、正交无交叉连线。
Color palette: 现代中性科技配色：纯白 #FFFFFF 画布，深石板灰 #0F172A 主文字，次级灰 #475569，结构浅灰 #F1F5F9 与细边框 #CBD5E1，钴蓝 #2563EB 强调核心编排层，青绿 #0D9488 强调右侧治理底座。
Text (verbatim): "企业级 Agent 平台四层参考架构", "解耦模型底座与业务编排，实现可观测、可治理的规模化落地", "交互与场景层", "对话工作台", "IDE / CLI 嵌入", "业务系统 API 网关", "编排与记忆层", "任务规划器", "工具路由与沙箱", "工作流状态机", "长短期记忆库", "知识与数据连接层", "混合检索引擎", "企业权限同步", "结构化 SQL / MCP 连接器", "模型与算力路由层", "多模型统一网关", "推理缓存与降级", "私有化 GPU 算力池", "安全与可观测底座", "身份与 RBAC", "敏感数据脱敏", "全链路 Trace", "效果评测闭环", "核心架构原则：模型可插拔 · 工具强隔离 · 过程全可追溯"
Constraints: 所有中文与英文缩写必须逐字准确、笔画清晰、无缺字错字与重叠裁切；保持严格 16:9 满幅页面，不要画出电脑屏幕或投影幕布外框。
Avoid: 水印、伪造公司 Logo、玻璃拟态、霓虹发光、3D 渐变图标、伪文字、斜向交叉箭头、杂乱背景纹理。
```

## 2. Strategic Insight 2x2 Matrix (`productivity-visual`, Chinese)

```text
Use case: productivity-visual
Asset type: 16:9 演示页图片（战略洞察二乘二象限分析页）
Primary request: 绘制一页标题为"AI 自动化落地的四象限优先级洞察"的 16:9 咨询风战略洞察幻灯片，左侧为 2x2 象限图，右侧为关键判断与落地建议。
Scene/backdrop: 暖浅白（#FAFAF8）高级咨询报告底版，干净无纹理，留白充足。
Subject:
- 顶部洞察标题区：主标题"AI 自动化落地的四象限优先级洞察"，副标题"优先切入『高频重复 + 容错可控』场景，避开高风险长尾深水区"。
- 左侧主体（占宽度 62%）：标准 2x2 坐标象限图，纵轴由下至上标"业务价值与降本杠杆（低 → 高）"，横轴由左至右标"任务容错率与标准化程度（低 → 高）"：
  - 右上角（重点高亮象限，淡暖琥珀底与深海军蓝边框）：角标"P0 立即规模化"，卡片项："代码审查辅助"、"客服工单分流"、"研报初稿摘要"。
  - 左上角（浅蓝灰底）：角标"P1 人机协同共建"，卡片项："核心架构设计"、"复杂客诉决策"。
  - 右下角（极浅灰底）：角标"P2 轻量化脚本"，卡片项："周报格式汇总"、"常规数据搬运"。
  - 左下角（极浅灰底）：角标"暂缓投入"，卡片项："低频非标审批"。
- 右侧洞察栏（占宽度 33%）：3 张垂直等高精炼洞察卡片，以深海军蓝数字标号 `01`、`02`、`03`：
  - `01` "先打穿 P0 闭环"："3 个月内验证 ROI，建立团队信心"
  - `02` "P1 坚持人在回路"："以 Copilot 形态交付，不追求无人值守"
  - `03` "建立统一评测基线"："用真实业务集替代主观 Demo 演示"
Style/medium: 顶级管理咨询风（简洁编辑排版）扁平演示页，极简细线、高级留白、无花哨图表装饰。
Composition/framing: 16:9 横版满幅幻灯片（2048x1152），左右黄金比例分栏，清晰视觉焦点落在右上 P0 象限。
Color palette: 咨询编辑风配色：暖白 #FAFAF8 底色，墨炭黑 #18181B 主字，中性灰 #71717A 次字，深海军蓝 #1E3A5F 主色，暖琥珀 #B45309 点亮右上 P0 重点象限，极浅灰 #F4F4F0 辅助区块。
Text (verbatim): "AI 自动化落地的四象限优先级洞察", "优先切入『高频重复 + 容错可控』场景，避开高风险长尾深水区", "业务价值与降本杠杆（低 → 高）", "任务容错率与标准化程度（低 → 高）", "P0 立即规模化", "代码审查辅助", "客服工单分流", "研报初稿摘要", "P1 人机协同共建", "核心架构设计", "复杂客诉决策", "P2 轻量化脚本", "周报格式汇总", "常规数据搬运", "暂缓投入", "低频非标审批", "01", "先打穿 P0 闭环", "3 个月内验证 ROI，建立团队信心", "02", "P1 坚持人在回路", "以 Copilot 形态交付，不追求无人值守", "03", "建立统一评测基线", "用真实业务集替代主观 Demo 演示"
Constraints: 逐字准确渲染所有中文与编号，坐标轴箭头方向明确，文字与边框间留足内边距。
Avoid: 水印、虚构 Logo、花哨渐变、3D 气泡图、杂乱背景、小红书/海报风艺术字、伪文字。
```

## 3. Data Pipeline / Workflow (`infographic-diagram`, English)

```text
Use case: infographic-diagram
Asset type: 16:9 presentation slide image (end-to-end RAG evaluation pipeline)
Primary request: Create a clean 16:9 technical workflow slide titled "Closed-Loop RAG Quality Pipeline" showing 5 horizontal stages and a bottom feedback loop.
Scene/backdrop: Clean alabaster-white (#F8FAFC) edge-to-edge slide canvas with generous outer margins.
Subject:
- Top header: bold dark-slate title "Closed-Loop RAG Quality Pipeline" and subtitle "Automated retrieval, grounding, and regression gating before production release".
- Center horizontal workflow (5 equal rounded cards connected left-to-right by crisp solid arrows `->`):
  1. "1. Ingest & Chunk" — "Semantic split, metadata tags"
  2. "2. Hybrid Index" — "Dense vector + BM25"
  3. "3. Retrieve & Rerank" — "Top-50 recall -> Top-5 rerank"
  4. "4. Grounded Synthesis" — "Inline citations, refusal guard"
  5. "5. Online Telemetry" — "Latency, faithfulness, user edits"
- Bottom dashed teal return connector running cleanly beneath all cards from "5. Online Telemetry" back to "1. Ingest & Chunk" labeled "Golden Eval Set & Hard-Negative Replay".
- Bottom-right subtle summary pill: "Release Gate: Faithfulness >= 95% | P95 <= 1.8s".
Style/medium: Modern flat technical presentation diagram, crisp geometric sans-serif typography, 1px subtle borders, clean icon glyphs.
Composition/framing: 16:9 landscape full-bleed slide (2048x1152), balanced horizontal rhythm, zero crossed connectors.
Color palette: White #FFFFFF cards on #F8FAFC canvas, slate #0F172A text, cobalt #2563EB step numbers and active arrows, teal #0D9488 feedback loop.
Text (verbatim): "Closed-Loop RAG Quality Pipeline", "Automated retrieval, grounding, and regression gating before production release", "1. Ingest & Chunk", "Semantic split, metadata tags", "2. Hybrid Index", "Dense vector + BM25", "3. Retrieve & Rerank", "Top-50 recall -> Top-5 rerank", "4. Grounded Synthesis", "Inline citations, refusal guard", "5. Online Telemetry", "Latency, faithfulness, user edits", "Golden Eval Set & Hard-Negative Replay", "Release Gate: Faithfulness >= 95% | P95 <= 1.8s"
Constraints: Render every label and metric verbatim; keep connector arrowheads unambiguous; maintain clean breathing room around all text.
Avoid: Watermarks, fabricated brand logos, 3D extruded boxes, glossy shadows, dark-mode neon effects, browser frames, pseudo-text.
```

## 4. Before-vs-After Architectural Evolution (`productivity-visual`, Chinese)

```text
Use case: productivity-visual
Asset type: 16:9 演示页图片（架构演进前后对比洞察页）
Primary request: 绘制一页标题为"从紧耦合单体到事件驱动中台：核心架构演进对比"的 16:9 左右对比演示页，突出演进前痛点与演进后收益。
Scene/backdrop: 纯白（#FFFFFF）干净演示底版，居中以一条轻盈过渡箭头分隔左右两栏。
Subject:
- 顶部标题区：主标题"从紧耦合单体到事件驱动中台：核心架构演进对比"，副标题"通过异步事件总线解耦交易与履约，释放 3.2x 峰值吞吐弹性"。
- 左栏（淡暖灰卡片底，标题标签"演进前 · 同步直连架构"）：上方绘制简明三节点同步链（"订单服务" -> "库存扣减" -> "物流派单"，标注"同步阻塞"）；下方列出 3 条痛点："大促峰值级联超时"、"跨团队发版强依赖"、"故障恢复耗时 > 40 分钟"。
- 中央过渡区：单个清晰的水平向右蓝灰粗箭头，上方小字"架构解耦"。
- 右栏（浅冰蓝高亮边框，标题标签"演进后 · 事件驱动中台"）：上方绘制星型/总线图（"订单服务" -> "统一事件总线" -> 并行分发至"库存服务"、"物流服务"、"风控审计"）；下方列出 3 条实测成果："峰值 QPS 提升 3.2x"、"服务独立发布周交付"、"故障隔离恢复 < 3 分钟"。
- 底部极简数据注脚："数据来源：核心交易链路压测报告（同等 64C 集群规格）"。
Style/medium: 现代扁平商务技术对比幻灯片，清晰图解 + 极简要点，视觉重心自然从左向右引导。
Composition/framing: 16:9 横版满幅幻灯片（2048x1152），对称双栏网格，留白均衡，箭头无交叉。
Color palette: 现代冷中性风：纯白 #FFFFFF 画布，深炭灰 #0F172A 文字，左栏低饱和暖灰 #F3F4F6 + 柔和警示砖红 #DC2626 仅用于痛点圆点，右栏浅冰蓝 #EFF6FF + 钴蓝 #2563EB 边框 + 翠绿 #059669 仅用于收益指标数字。
Text (verbatim): "从紧耦合单体到事件驱动中台：核心架构演进对比", "通过异步事件总线解耦交易与履约，释放 3.2x 峰值吞吐弹性", "演进前 · 同步直连架构", "订单服务", "库存扣减", "物流派单", "同步阻塞", "大促峰值级联超时", "跨团队发版强依赖", "故障恢复耗时 > 40 分钟", "架构解耦", "演进后 · 事件驱动中台", "统一事件总线", "库存服务", "物流服务", "风控审计", "峰值 QPS 提升 3.2x", "服务独立发布周交付", "故障隔离恢复 < 3 分钟", "数据来源：核心交易链路压测报告（同等 64C 集群规格）"
Constraints: 所有文字与数字指标必须逐字精确，左右栏高度与内边距严格对齐。
Avoid: 水印、虚构品牌 Logo、夸张对比红绿大色块、3D 立体箭头、杂乱背景装饰、伪文字。
```

## 5. Targeted Slide Revision (`precise-object-edit`, Chinese)

```text
Use case: precise-object-edit
Asset type: 16:9 演示页图片局部修订
Input images: Image 1: edit target (上一版已生成的 16:9 架构演示页)
Primary request: 仅修正 Image 1 中右侧治理侧边栏的第三项文字，将"链路追踪"修改为"全链路 Trace"，并调大底部结论条字号使其更清晰可读。
Constraints: 仅修改上述两处指定区域；严格保持 Image 1 中主标题、副标题、左侧四层全部模块位置、配色方案、箭头连接关系与纯白背景完全不变；不新增任何额外元素、图标或文字。
Avoid: 重绘整页版式、改变配色、移动未提及的卡片、引入水印或模糊字迹。
```
