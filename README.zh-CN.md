<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/niubigeo-lockup.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/niubigeo-lockup-light.svg">
    <img src="assets/brand/niubigeo-lockup-light.svg" width="300" alt="NiubiGEO">
  </picture>
</p>

<p align="center">
  <strong>开源原生单文件 CLI、TypeScript SDK 与零后端静态工作台，用于诊断品牌与开源项目在主流 AI 搜索引擎中的可见度、竞品排名与引用信源缺口 — 基于 NiubiGEO Platform API 与 Cloud 构建。</strong>
</p>

<p align="center">
  <strong>支持检测的 AI 引擎：</strong>
  ChatGPT · Perplexity · Claude · Gemini · DeepSeek · 豆包 (Doubao) · Kimi · 通义千问 (Qwen) · 腾讯元宝 (Tencent Yuanbao)
</p>

<p align="center">
  <a href="https://niubigeo.ai?utm_source=github&utm_medium=readme_nav">NiubiGEO Cloud 官网</a> ·
  <a href="https://niubigeo.ai/platform/docs?utm_source=github&utm_medium=readme_nav">Platform API 文档</a> ·
  <a href="https://albert-weasker.github.io/niubigeo/">在线静态工作台</a> ·
  <a href="CHANGELOG.md#niubigeo-v100---2026-12-21">v1.0 更新说明</a> ·
  <a href="https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_nav">主流工具对比</a> ·
  <a href="https://niubigeo.ai/learn/principles?utm_source=github&utm_medium=readme_nav">GEO 原理</a> ·
  <a href="README.md">English</a>
</p>

---

## 实录演示：开发者 CLI 与 Cloud 全链路

### 1. 原生单文件 CLI 实测与流式 GEO Agent

无需安装 Node.js 环境，在任意终端或 CI 中直接诊断企业域名 / GitHub 仓库（`owner/repo`）、定位竞品第三方信源缺口，并通过 SSE 实时流式运行托管 GEO Agent：

<p align="center">
  <img src="./docs/assets/niubigeo-cli-demo.gif" alt="NiubiGEO v1.0 CLI 终端实测 posthog.com 诊断与 SSE Agent 流式输出" width="100%" />
</p>

### 2. NiubiGEO Cloud — 多模型诊断、190+ 信源证据链与全球真机执行

实录自 [niubigeo.ai](https://niubigeo.ai?utm_source=github&utm_medium=readme_cloud_demo)：`posthog.com` 4 模型实测完整证据链（`Amplitude 8/30` vs `PostHog 7/30`）、190 条外部引用溯源至 ChatGPT 等原始回答原文，以及在 Cloud 工作空间内直接发起**全球多地区真机 AI 实测与站外信源执行（Global Real-Device AI Testing & Off-Page Citation Execution）**：

<p align="center">
  <a href="https://niubigeo.ai?utm_source=github&utm_medium=readme_cloud_demo">
    <img src="./docs/assets/niubigeo-cloud-demo.gif" alt="NiubiGEO Cloud 商业主站全链路实录 — 多模型诊断、竞品榜、190 条信源证据与全球真机 AI 实测计划" width="100%" />
  </a>
</p>

---

## NiubiGEO `v1.0` 架构与产品矩阵

```text
原生单文件二进制 (niubigeo) / 零后端纯静态 SPA / GitHub Action / AI 编程助手
                    │
                    │  Authorization: Bearer ngk_live_...
                    ▼
         https://api.niubigeo.ai/v1   (无状态 REST + SSE)
```

| 形态 | 核心内容 | 部署与密钥 | 计费 / 协议 |
| :--- | :--- | :--- | :--- |
| **开源 CLI、SDK 与静态工作台 (`v1.0`)** | 跨平台单文件原生 `niubigeo` 二进制（macOS / Linux / Windows，内置 19 组免 Key 真实案例静态工作台）、零运行时依赖 TypeScript SDK、GitHub Action (`action.yml`) 与编程助手 `SKILL.md` | **零 Node.js、零后端、零数据库**；浏览内置案例免 Key，实测自有项目仅需填入 `ngk_live_...`（**无需配置 OpenRouter / OpenAI / Ollama BYOK**） | `Apache-2.0`（开源客户端免费，实时 API 调用按积分计费） |
| **NiubiGEO Platform API (`api.niubigeo.ai/v1`)** | 无状态 REST 接口（画像、买方问法、多 AI 联网探测、信源清洗、深度解析、竞品归因、基线监控、Webhooks）与 SSE 托管 GEO Agent | 标准 `Authorization: Bearer ngk_live_...` 直连云端多模型实时联网取证网关 | 按量算力积分，见 [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_matrix)（无强制月费绑定） |
| **NiubiGEO Cloud (`niubigeo.ai`)** | 面向增长与产品团队的全托管多品牌协作工作空间、持续自动基线监测与完整证据画布 | 浏览器即开即用，**无需任何第三方模型 BYOK** | `Free` 免费起步 · `Plus` / `Pro` 透明订阅 · `Enterprise` |
| **全球真机实测与站外信源执行** | 多国真实本地终端 AI 推荐校准、潜在客户精准触达、技术社区与权威行业媒体信源建设交付 | 在 [niubigeo.ai](https://niubigeo.ai/pricing?utm_source=github&utm_medium=readme_matrix) 工作空间内基于诊断缺口直接发起与验收 | 支持按积分直购单次服务或 `Enterprise` 定制托管 |

> **`v0.3` → `v1.0` 架构变更说明：** 自 `v1.0.0` 起，NiubiGEO 移除旧版繁重的本地 Node/Docker 数据库后端与第三方模型 BYOK 依赖，切换为单文件原生二进制 + 内嵌静态工作台 + 按量积分 Platform API（`api.niubigeo.ai/v1`）。完整变更见 [CHANGELOG.md](CHANGELOG.md#niubigeo-v100---2026-12-21)，旧版自托管代码完整归档于 [`legacy/v0.3-selfhosted`](https://github.com/Albert-Weasker/niubigeo/tree/legacy/v0.3-selfhosted) 分支。

---

## 快速开始

### 一行安装原生二进制（无需 Node.js）

每个版本均在 [GitHub Releases](https://github.com/Albert-Weasker/niubigeo/releases) 提供经 `SHA256SUMS` 校验的 5 平台独立二进制（`darwin-arm64`、`darwin-x64`、`linux-x64`、`linux-arm64`、`windows-x64.exe`）。

```bash
# macOS & Linux
curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.ps1 | iex
```

### 第一步：免 Key 本地预览 19 组真实案例

```bash
niubigeo ui --port 8787
```

直接从二进制内置资源拉起 `http://127.0.0.1:8787`（也可直接访问 GitHub Pages 在线静态版：[albert-weasker.github.io/niubigeo](https://albert-weasker.github.io/niubigeo/)），无需 API Key 即可查看 **19 组真实归档案例**（`PostHog`、`Vercel`、`Supabase`、`Sentry`、`Linear`、`Notion`、`Figma`、`Cloudflare`、`GitHub`、`GitLab`、`Docker` 等）的完整回答与引用证据链。支持浅色 / 深色 / 跟随系统主题、`en` / `zh-CN` / `pt-BR` 三语、IndexedDB 本地历史缓存以及脱敏离线 `.html` / `.md` / `.csv` / `.json` 导出。

| 浅色模式 — 诊断与原始证据链 | 深色模式 — 竞品矩阵与信源缺口 |
| :---: | :---: |
| ![NiubiGEO 开源静态工作台浅色模式诊断视图](./docs/assets/screenshots/workbench-light-diagnose.png) | ![NiubiGEO 开源静态工作台深色模式竞品与信源缺口视图](./docs/assets/screenshots/workbench-dark-competitors.png) |

### 第二步：在终端运行多 AI 实时诊断

在 [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_quickstart) 获取按量 API Key（`ngk_live_...`），或直接填入静态工作台顶栏：

```bash
# 保存密钥至 ~/.config/niubigeo/config.json（权限 0600），也可使用环境变量 NIUBIGEO_API_KEY
niubigeo auth set ngk_live_...

# 诊断商业域名或 GitHub 仓库，并导出单文件脱敏报告
niubigeo diagnose posthog.com --out report.html
niubigeo diagnose Albert-Weasker/niubigeo --json

# 拉取竞品信源缺口、流式运行托管 Agent、查询积分余额
niubigeo gaps posthog.com
niubigeo agent "分析 posthog.com 的竞品引用缺口并给出 2 条优先改进项" --max-credits 30
niubigeo usage
```

`posthog.com` 实测终端输出示例：

```text
PostHog (posthog.com)
Mention: 100.0%  ·  Recommendation: 50.0%  ·  Top-Pick: 50.0%  ·  Citations: 5
Platform: deepseek (100.0% / 50.0% / 50.0% / completed)
Competitors: Matomo (50.0%), Amplitude (50.0%), Mixpanel (50.0%), OpenLens (50.0%)
Third-Party Citations: databuddy.cc, datadab.com, github.com, selfhosting.sh, visionlabs.com
```

### CLI 核心命令一览

| 命令 | 说明 |
| :--- | :--- |
| `niubigeo login` / `auth set <key>` / `auth status` / `auth clear` | 保存、校验或清除 `ngk_live_...`（`0600`），环境变量 `NIUBIGEO_API_KEY` 与 `--key` 优先 |
| `niubigeo ui [--port 8787]` | 直接从内置资源拉起零后端纯静态 Web 工作台 |
| `niubigeo diagnose <domain\|owner/repo>` | 多 AI 实测诊断（支持 `--models`、`--atomic`、`--max-credits`、`--out report.html\|.md\|.csv\|.json`、`--json`、`--md`） |
| `niubigeo gaps [target]` | 查看压制竞品与缺失的第三方高权重引用 URL 清单 |
| `niubigeo competitors list\|analysis\|diagnose` | 查询已跟踪竞品或发起对手独立诊断 |
| `niubigeo agent "<goal>" [--max-credits 30]` | 通过 SSE 流式运行托管 GEO Agent（支持 `agent list\|inspect\|cancel`） |
| `niubigeo monitoring list\|create\|snapshot\|diff` | 管理固定范围基线、手动触发快照与查看跨期 Diff |
| `niubigeo usage` / `analytics --period weekly` / `logs --track api\|agent` | 查询积分余额、API / Agent 双轨用量分析与独立调用/运行日志 |
| `niubigeo webhooks list\|create\|rotate\|test\|deliveries` | 配置回调端点、轮换 HMAC 密钥、测试发送与查看投递日志 |
| `niubigeo ci check --target acme.com --fail-under 35` | CI 可见度门禁（达标退出码 `0`，低于阈值返回 `2`） |
| `niubigeo upgrade [--version v1.x.y]` | SHA256 校验并一键升级本机原生二进制 |

全套原子阶段命令均支持 `--json` 与 stdin/stdout 管道串联：

```bash
niubigeo context profile https://posthog.com --json \
  | niubigeo context prompts --count 6 --json \
  | niubigeo probe --stream --json \
  | niubigeo analyze --json
```

---

## CI/CD GitHub Action、TypeScript SDK 与 AI 编程助手

### GitHub Action (`action.yml`)

直接从本仓库 GitHub Releases 下载经 SHA256 校验的 Linux 原生二进制运行（无需安装 Node.js，约 1 秒冷启动）。参考 [`.github/workflows/geo-check-example.yml`](.github/workflows/geo-check-example.yml)：

```yaml
- name: Check AI visibility with NiubiGEO
  uses: Albert-Weasker/niubigeo@v1
  with:
    api-key: ${{ secrets.NIUBIGEO_API_KEY }}
    target: posthog.com
    run-fresh: "true"
    metric: recommendation
    fail-under: "35"
    report-path: geo-report.md
```

### TypeScript SDK (`src/sdk`)

零运行时依赖，基于原生 `fetch` 与 Web Streams，同时兼容 Node 20+、Bun、Deno 与浏览器（可直接从 GitHub 引用或复制 [`src/sdk/`](src/sdk/)）：

```ts
import { NiubiGEOClient } from "./src/sdk/index.js";

const client = new NiubiGEOClient({
  apiKey: process.env.NIUBIGEO_API_KEY!,
});

const me = await client.getMe();
console.log("可用积分:", me.credits.available);

const analytics = await client.getUsageAnalytics({ period: "weekly" });
console.log(analytics.overview.api_spend.credits, analytics.overview.agent_spend.credits);

const run = await client.createAgentRun({
  goal: "分析 posthog.com 的竞品引用缺口",
  max_credits: 30,
  max_steps: 4,
});

for await (const event of client.streamAgentEvents(run.agent_run_id)) {
  console.log(event.event, event.data);
}
```

### AI 编程助手 (`SKILL.md`)

将 **Claude Code**、**Cursor**、**Codex** 或 **Gemini CLI** 指向仓库内置的 [`SKILL.md`](SKILL.md)，编码时即可直接运行 `niubigeo diagnose ... --json` 与 `niubigeo gaps ... --json` 并严格遵守 `--max-credits` 预算上限。

---

## 主流方案客观对比

| 评估维度 | NiubiGEO（开源 + Cloud + 全球执行） | 纯监测型 GEO SaaS（Profound、Peec AI、Otterly.AI） | 传统 SEO 套件（Semrush、Ahrefs） |
| :--- | :--- | :--- | :--- |
| **开源 CLI / SDK 与 CI 门禁** | Apache-2.0 开源原生单文件 CLI、TypeScript SDK、`action.yml` 门禁、`SKILL.md` 与可审计脱敏器 | 闭源 Web 看板；API 通常仅对高阶或企业版开放 | 偏传统 SEO 接口，无开源 GEO CLI / 工作台 |
| **支持资产类型** | 商业官网域名 **+** GitHub 开源仓库（`owner/repo`）双资产 | 仅商业品牌与官网域名 | 商业域名与搜索关键词 |
| **AI 引擎覆盖** | 全球（`ChatGPT`、`Perplexity`、`Claude`、`Gemini`、`DeepSeek`）+ 中文（`豆包`、`Kimi`、`通义千问`、`腾讯元宝`） | 以欧美英文引擎为主 | 以传统搜索为主，AI 概览监测为附加模块 |
| **计费门槛与方式** | 19 组免 Key 案例 + 无月费门槛按量 Platform API + 透明 `Free` / `Plus` / `Pro` Cloud | 高月费订阅起步或需联系销售的年度企业合约 | 高价席位订阅叠加 AI 附加包 |
| **查出缺口后的落地执行** | 原始回答证据链 + 第三方引用缺口 URL + 可选**全球真机 AI 实测与站外社区/权威媒体信源执行** | 仅监测与图表报表 | 偏 SEO 内容与外链工具，缺乏多国真机 AI 实测闭环 |

完整逐项对比：[niubigeo.ai/compare](https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_compare)（[对比 Profound](https://niubigeo.ai/compare/niubigeo-vs-profound?utm_source=github&utm_medium=readme_compare) · [对比 Peec AI / Otterly.AI](https://niubigeo.ai/compare/niubigeo-vs-peec-otterly?utm_source=github&utm_medium=readme_compare) · [对比 Semrush / Ahrefs](https://niubigeo.ai/compare/niubigeo-vs-semrush-ahrefs?utm_source=github&utm_medium=readme_compare)）。

---

## 文档资料、密钥隐私与旧版 `v0.3` 归档

### 官方文档与知识库

- **官方网站与开发者平台：** [niubigeo.ai](https://niubigeo.ai?utm_source=github&utm_medium=readme_footer) · [开发者控制台](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_footer) · [在线 API 文档](https://niubigeo.ai/platform/docs?utm_source=github&utm_medium=readme_footer)
- **GEO 知识库：** [GEO 原理](https://niubigeo.ai/learn/principles?utm_source=github&utm_medium=readme_footer) · [实操方法](https://niubigeo.ai/learn/methods?utm_source=github&utm_medium=readme_footer) · [术语表](https://niubigeo.ai/learn/glossary?utm_source=github&utm_medium=readme_footer)
- **方案对比与全球执行服务：** [主流工具对比](https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_footer) · [定价与全球真人实测执行](https://niubigeo.ai/pricing?utm_source=github&utm_medium=readme_footer)
- **版本更新与二进制下载：** [CHANGELOG.md](CHANGELOG.md) · [GitHub Releases](https://github.com/Albert-Weasker/niubigeo/releases)

### 密钥本地存储与报告脱敏

- **仅本地存储密钥：** CLI 写入 `~/.config/niubigeo/config.json`（权限 `0600`）或读取 `NIUBIGEO_API_KEY`；静态工作台仅在当前浏览器 `localStorage` 或会话内存中保存密钥，请求携带 `Authorization: Bearer` 直连 `https://api.niubigeo.ai/v1`。
- **严格脱敏导出：** 所有导出的 `.html` / `.md` / `.csv` / `.json` 报告均经过 [`src/sdk/sanitize.ts`](src/sdk/sanitize.ts) 白名单过滤，自动剥离密钥、鉴权头与内部上游元数据。
- **极简静态 Docker：** 执行 `docker build -t niubigeo-workbench . && docker run --rm -p 8787:8080 niubigeo-workbench` 即可基于 `nginx:1.27-alpine` 托管纯静态 `dist/web`。

### 旧版 `v0.3.x` 自托管归档与开源协议

如需查阅旧版 Node.js 本地自托管 BYOK 架构（OpenRouter / Ollama 与本地文件存储），完整源码保留在 [`legacy/v0.3-selfhosted`](https://github.com/Albert-Weasker/niubigeo/tree/legacy/v0.3-selfhosted) 分支与 `v0.3.3` 标签。

本项目基于 [Apache-2.0 协议](LICENSE) 开源。
