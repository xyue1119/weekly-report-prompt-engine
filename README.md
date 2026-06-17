# Weekly Report Prompt Engine
### 智能周报生成引擎 · Prompt Engineering 设计实践

> 一个将"结构化 Prompt 设计思维"工程化落地的真实项目案例。

---

## 项目背景

这是我在运营数据工作台项目中独立设计的「智能周报生成模块」。

运营团队每周需要从多张 Google Sheet（DAU / 线索量 / 运营位曝光 / push 数据）汇总数据，手动计算周同比/月同比，判断异常，并按固定格式写出 3 个板块的周报文本。这个过程每周约需 2 小时，且容易出现数字错误和描述不一致。

**解决方案**：设计一套规则引擎，将「周报文字生成」这件事形式化为可程序化执行的逻辑。

---

## 与 Prompt Engineering 的关系

这个项目的核心设计思路，和写 LLM System Prompt 高度同构：

| 本项目的组件 | 等价的 Prompt Engineering 概念 |
|---|---|
| `parseActions()` — 意图解析器 | **槽位填充 (Slot Filling)**：从自然语言输入中提取结构化字段 |
| `detectAnomalies()` — 异常检测 | **Chain-of-Thought 规则**：多条件交叉推理，判断主导因素 |
| `dominantWeekReason()` — 主因归因 | **条件分支推理链**：按优先级逐条检验假设 |
| `generateSection1/2/3()` — 模板生成 | **Few-shot 模板 + 条件输出格式化** |
| 各阈值常量（`ANOMALY_THRESHOLD`等）| **System Prompt 中的约束条件（Constraints）** |
| 整体 `generate()` 函数 | **完整 Prompt 执行流水线** |

**v2 规划**：将本项目的规则逻辑整理为 System Prompt，直接输入 Claude/GPT，实现自然语言对话式周报生成，无需前端界面。

---

## 架构说明

```
用户输入（自然语言）
    "[运营位] Paylater素材更换；[push] 本周发布3条push"
                    ↓
         parseActions() — 意图解析
                    ↓
    结构化 Slots: { ops: "Paylater素材更换", push: "发布3条push" }
                    ↓
    buildMetrics() — 从数据源计算 WoW / MoM 指标
                    ↓
    detectAnomalies() — 异常检测（6 类规则）
          ├── UV 下滑但 push 未同向 → 触发归因确认
          ├── 运营位曝光环比 >50% → 提示写入 §2
          └── 整体线索下滑且原因不明 → 提示补充
                    ↓
    dominantWeekReason() — 主因归因（CoT 推理链）
                    ↓
    generateSection 1/2/3() — 模板生成
                    ↓
         结构化周报文本（3 个板块）
```

---

## 核心文件

| 文件 | 说明 |
|---|---|
| `rule-engine.js` | 完整规则引擎（脱敏版，已替换业务字段名） |
| `system-prompt-v2.md` | **v2 LLM 版本**：将上述规则翻译为 Claude System Prompt |
| `example-output.md` | 示例输入 → 输出对比 |

---

## 核心指标效果

- 周报生成时间：~2 小时 → **15 分钟**  
- 覆盖数据流：3 路（总体 / 运营位 × N 个位置 / push）  
- 异常检测规则：6 类  
- 部署方式：Netlify 静态部署，可脱离后端运行  

---

## 联系作者

欢迎交流 Prompt Engineering / AI 产品方向。  
Email：yue111yoki@163.com  或通过 GitHub Issues 留言。
