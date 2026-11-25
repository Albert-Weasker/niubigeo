<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/niubigeo-lockup.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/niubigeo-lockup-light.svg">
    <img src="assets/brand/niubigeo-lockup-light.svg" width="336" alt="NiubiGEO">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/Albert-Weasker/niubigeo/releases/tag/v0.3.3"><img src="assets/readme/version.svg" alt="NiubiGEO v0.3.3" width="172" height="28"></a>
  <a href="LICENSE"><img src="assets/readme/license.svg" alt="Apache-2.0" width="172" height="28"></a>
  <a href="docs/deployment/docker.en.md"><img src="assets/readme/self-hosted.svg" alt="Self-hosted" width="132" height="28"></a>
</p>

<p align="center">
  <a href="https://trendshift.io/repositories/212064?utm_source=repository-badge&amp;utm_medium=badge&amp;utm_campaign=badge-repository-212064" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/repositories/212064" alt="Albert-Weasker%2Fniubigeo | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/212064?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-212064" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/212064/daily?language=TypeScript" alt="Albert-Weasker/niubigeo | Trendshift" width="250" height="55"></a>
  <a href="https://www.producthunt.com/products/niubigeo?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-niubigeo" target="_blank" rel="noopener noreferrer"><img alt="NiubiGEO - Open-source AI visibility. Human-powered growth. | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1256676&amp;theme=light&amp;t=1789989066112"></a>
</p>

# Refuse black-box GEO scores. Put the evidence back in your hands.

**An open-source GEO research tool for AI visibility, reproducible testing, competitors and evidence.**

Enter a domain, compare model answers, inspect citations and repeat the same research later.

> **Why pay $5,000+/year for a GEO SaaS dashboard?**
>
> NiubiGEO is open source and self-hosted. Run it with your own model API keys, keep your research data in your environment and inspect the answer behind every observation.

**Model API, hosting and infrastructure costs are separate.**

**[Self-host](#quick-start) · [Official promotion platform](https://niubigeo.ai/) · [AI advisor](https://video.niubistar.com/niubigeo)**

<p align="center">
  <strong><a href="https://niubigeo.ai/">Website</a> · <a href="https://github.com/Albert-Weasker/niubigeo">GitHub</a> · <a href="README.zh-CN.md">简体中文</a> · UI: English, 简体中文, Português (Brasil) · <a href="#quick-start">Quick start</a> · <a href="#cases">20 real cases</a> · <a href="https://github.com/Albert-Weasker/niubigeo/releases">Releases</a> · <a href="https://github.com/Albert-Weasker/niubigeo/pkgs/container/niubigeo">Packages</a> · <a href="#docs">Docs</a></strong>
  <br>
  <a href="#features">Features</a> · <a href="#how-to">How to use it</a> · <a href="#monitoring">Monitoring</a> · <a href="#niubigeo-vs-commercial-ai-visibility-tools">Compare tools</a> · <a href="#why">Why NiubiGEO</a> · <a href="#sponsors">Sponsors</a> · <a href="#official-services">Official services</a> · <a href="docs/PRODUCT-GUIDE.md#faq">FAQ</a>
</p>

You have built a product, written the docs and worked to get the word out. When people ask AI for tools, does your product make it into the answer?

**NiubiGEO is an open-source tool for tracking brand visibility and competitors in AI answers.** Start with a domain to see how different models describe your product and which competitors they name. Then test keywords to find out who appears in the answers. Open any result to inspect the original response and returned sources.

<table>
  <tr>
    <td align="center" valign="middle">
      <a href="https://www.producthunt.com/products/niubigeo?embed=true&amp;utm_source=embed&amp;utm_medium=post_embed" target="_blank" rel="noopener noreferrer"><img alt="NiubiGEO" src="https://ph-files.imgix.net/288908d5-d98b-4bd1-bc0d-aabeaed87fe2.png?auto=compress,format&amp;codec=mozjpeg&amp;cs=strip&amp;fit=crop&amp;h=80&amp;w=80" width="64" height="64"></a>
    </td>
    <td valign="middle">
      <strong>NiubiGEO</strong><br>
      Open-source AI visibility. Human-powered growth.<br><br>
      <a href="https://www.producthunt.com/products/niubigeo?embed=true&amp;utm_source=embed&amp;utm_medium=post_embed" target="_blank" rel="noopener noreferrer">Check it out on Product Hunt →</a>
    </td>
  </tr>
</table>

---

## Why NiubiGEO exists

GEO tools can turn a complicated question into one unexplained number. NiubiGEO starts with the evidence instead:

```text
Question → AI model → Original answer → Mentions → Competitors → Citations → Historical run
```

You can inspect the answer, the conditions, the sources and the next run. A visibility result without its underlying answer is difficult to investigate.

## Self-hosted research and data ownership

Your keywords, competitor lists, positioning questions and research history may be commercially sensitive. Self-hosting lets you choose where the data is stored, who can access it and which model providers receive queries. It does not imply zero data exposure: external model APIs may receive the prompts you send to them.

## A project that keeps moving

NiubiGEO began with one question: **what does AI actually say about a product?** The project now connects multi-model testing, natural discovery, source evidence, repeatable runs and keyword monitoring. The next step is to make changes between runs easier to see.

## Project status

| Stage | Focus | Status |
| :--- | :--- | :--- |
| v0.1 | AI visibility testing | Shipped |
| v0.2 | Evidence and reproducibility | Shipped |
| v0.2.1 | Multi-provider model connections | Shipped |
| v0.3 | Keyword monitoring and structured research | Released |

See the [monitoring section](#monitoring) and [release history](https://github.com/Albert-Weasker/niubigeo/releases) for verifiable updates.

## Current release · v0.3.3

Keyword history now supports UTC date/model filters, per-observation mention charts and CSV/JSON exports. Reports and measurement charts export their selected evidence. Repeated sampling also has a CLI with a request-count dry run. This release includes worker status, comparable Diff warnings, failed-model retries, tags and configured-alias fixes.

[Release notes](docs/releases/v0.3.3.md) · [Read monitoring results](docs/monitoring-guide.md) · [Ollama setup](docs/ollama.md)

## Previously shipped · v0.2.1

- **Connect through platform logos**: 16 platform shortcuts open an API key form with the applicable endpoint prefilled.
- **Mix model sources**: choose OpenRouter, direct provider APIs and custom OpenAI-compatible endpoints in the same test. Discover model IDs automatically or enter them manually.
- **Keep results separate**: answers, citations and failures retain their endpoint, model and search setting, even when model names match.
- **Browse the full model catalog**: filter by mainstream platform, source and search support. Custom search support is labeled unverified; structured analysis requires JSON Schema support.

[Connection guide](docs/model-connections.md) · [Download v0.3.3](https://github.com/Albert-Weasker/niubigeo/releases/tag/v0.3.3) · [Docker installation](docs/deployment/docker.en.md)

### v0.3 · Keyword Monitoring NEW / BETA

v0.3 adds a separate Keyword Monitoring module in the workbench: define custom keywords, import batches, classify prompts as Discovery, Alternative, Comparison, Brand or Use case, start from AI Coding/SaaS/GEO/comparison templates, choose hourly/daily/weekly frequency, keep independent history, configure an optional brand and aliases, and compare snapshots in Diff View. [English guide](docs/keyword-monitoring.md) · [中文指南](docs/keyword-monitoring.zh-CN.md).

This release does not include a separate competitor detection dashboard. The current v0.3 scope is keyword monitoring, independent history and change comparison.


## What can you find out?

- **How AI sees your product.** What does it call your brand, and what does it think you do? Do different models agree?
- **Who else appears.** Which products does each model associate with yours? Do you or your competitors appear in keyword tests?
- **Which words it associates with you.** Compare the keywords models connect to your brand and other products to find differences worth investigating.
- **Where the results come from.** Inspect original answers, returned citations and changes across repeated tests.

<details>
<summary><strong>See the workbench: PostHog model answers and evidence links</strong></summary>

[![PostHog: individual domain recognition results, descriptions, competing products and evidence links](assets/screenshots/v0.2.0-rc.1/R04-models.png)](examples/cases/R04/README.md)

*Read what each model actually said, then open the sources to check. An original screenshot from the September 8, 2026 study. [Read the PostHog case](examples/cases/R04/README.md).*

</details>

<a id="quick-start"></a>
<a id="3-minute-audit"></a>

## Get started

**Want to see it in action first? [Explore 20 real cases](examples/README.md).** No installation or API key needed.

To test your own product, you will need Node.js 22.13+ and your own OpenRouter API key:

```bash
git clone --branch v0.3.3 --depth 1 https://github.com/Albert-Weasker/niubigeo.git
cd niubigeo
npm ci
cp .env.example .env
```

Set `OPENROUTER_API_KEY` in `.env`, then start the app:

```bash
npm run server
```

Open [**http://localhost:8787**](http://localhost:8787) to create your first project.

Prefer a container? Follow the [Docker guide](docs/deployment/docker.en.md). Existing users should read [Backups and upgrades](docs/upgrade.md).

<a id="how-to"></a>

## How to use it

1. **Enter a domain.** Create a project for your product. It is saved before you start testing.
2. **Choose your models.** Search for and select one or more models, then set web search separately for each.
3. **Save your configuration and start a test.** Models answer independently. If one fails, the other results remain available.
4. **Open the results.** Review descriptions, competitors, keywords and sources. Open the original answer to check a finding.
5. **Keep observing.** Confirm the keywords you want to test, then run keyword tests. Repeat measurements or set up scheduled monitoring to collect comparable records.

Start with one model, then add more once you know what to look for. Reading the cases is free; testing your own project incurs model and search API charges.

### Talk to the video advisor

The workbench shows a small advisor card by default. Click it to open the [official advisor entry point](https://niubigeo.ai/advisor), which redirects to the [NiubiStar-hosted video advisor](https://video.niubistar.com/niubigeo). You do not need to provide an API key to use the advisor.

The local workbench loads no third-party script, iframe or video for this card, and the link does not include project data or model API keys. Choose which project details to share during your conversation on the external service.

To hide the card, set `NIUBIGEO_VIDEO_ADVISOR_ENABLED=false` in `.env` and restart the server, or recreate the web container with `docker compose up -d`. `0` and `off` also hide it. Local diagnostics continue to work with the card disabled. This link adds no payment requirement and does not change the Apache-2.0 license.

<a id="features"></a>

## From one answer to ongoing observation

| What you want to do | What NiubiGEO provides |
| :--- | :--- |
| **Manage several products** | Each domain has its own project, configuration, runs and evidence. Switch projects without mixing products into one report. |
| **Compare models** | Search, filter and select OpenRouter models. Inspect each model’s answer, result and errors, and retry a failed model separately. |
| **Choose whether to use web search** | Set each model to offline or its supported native search mode. Results retain the actual execution conditions. |
| **Understand brand and competitor descriptions** | Read business descriptions, categories, competing products and their associated keywords side by side. |
| **See who appears without naming your brand** | Confirm keywords, then test them without including your target brand’s name. Inspect actual mentions, recommendations and original wording. |
| **Check the evidence** | Original answers, text locations, Provider citations and ordinary answer URLs are shown separately. Failures and uncertainty remain on record. |
| **Build a history** | Save what you want to measure, repeat tests or schedule them. Follow historical records and data points back to the answers behind them. |

<a id="monitoring"></a>

### From snapshot to Diff View

A single answer is a snapshot. Repeated runs become an observation. The v0.3 keyword module makes the change explicit after two runs:

```text
September                         October
1. Cursor                         1. Claude Code ↑
2. Windsurf                       2. Cursor ↓
3. Claude Code                    3. Windsurf

Sources: 3                       Sources: 4 (+1)
```

The real Diff View compares the stored runs and shows added or removed recommendations, position changes and source links. The layout above is illustrative; its values are examples, not a published experiment. It does not invent a score or pretend that a single answer represents every AI system.

### Repeated measurements and scheduled monitoring

The first domain test shows how models describe your product now. Confirm the competing products and keywords to measure that scope again or create a schedule. Previous records remain when your model selection changes; new models do not acquire invented history.

Scheduled execution requires the [monitoring worker](docs/deployment/docker.en.md) to be running. [PostHog’s three recorded measurements](examples/cases/R04/README.md) include a scheduled run, with answers and failures available for each. A few minutes of repeated tests do not establish long-term growth.

**[How it works in detail](docs/how-it-works.md)** · [Metrics and comparison conditions](docs/measurement-methodology.md) · [Known issues](docs/known-issues.md)

<a id="cases"></a>

## Three real examples

| Notion | Figma | PostHog |
| :--- | :--- | :--- |
| [How models describe a product](#case-notion) | [Who appears without naming a brand](#case-figma) | [Sources and repeated tests](#case-posthog) |

<a id="case-notion"></a>

### Notion · One product, different descriptions

In the `notion.so` test, models emphasized different aspects of the product: notes, a workspace and collaboration. They also named different competing products.

Reading the answers side by side shows which capabilities each model mentioned, which it left out and which products it associated with Notion.

These are descriptions from this test. Recognizing a domain after being asked about it is not the same as recommending it unprompted.

**[Read Notion’s descriptions and competing products](examples/cases/R08/README.md)**

<details>
<summary>View Notion’s original model-results screenshot</summary>

![Notion: descriptions, competing products and keywords returned by three models](assets/screenshots/v0.2.0-rc.1/R08-models.png)

</details>

<a id="case-figma"></a>

### Figma · Who appears when the brand is not named?

In a **Prototyping** keyword test that did not name Figma, two offline answers mainly explained the concept of prototyping. An answer with web search requested named Figma and described its prototyping features.

This reveals which answers named an actual product and which only explained a concept. A brand mention, a positive description and an explicit recommendation are different things.

> Figma’s prototyping tools make it easy to build and share high-fidelity, no-code, interactive prototypes.

*Excerpt from the original answer: [GPT-4.1 mini · native search requested](examples/cases/R14/README.md#attempt-2afd57bb-3566-40f2-b339-995bd17b3687).*

**[Explore the Figma keyword test](examples/cases/R14/README.md)**

<a id="case-posthog"></a>

### PostHog · Follow a source back to the answer

In the **Feature Flags** test for PostHog, model responses returned citations to pages including a Splunk blog post. NiubiGEO stores these separately from ordinary URLs in the answer text.

Follow a source to the corresponding answer and check where it appeared. A citation helps you inspect the response; it does not, by itself, explain why a model recommended something.

The case also includes three closely spaced measurements, one triggered by a schedule. Each run includes its results and failures. These records demonstrate repeated testing, not long-term growth.

**[Explore PostHog’s sources and repeated measurements](examples/cases/R04/README.md)**

### 17 more products

The collection covers **20 real domains**, each with at least one analyzable domain answer. **11 cases also ran keyword tests.** Every case includes its test conditions, results, original answers and screenshots, along with failures and unresolved findings.

**[Browse all cases](examples/README.md)** · [Known issues](docs/known-issues.md)

---

<a id="niubigeo-vs-commercial-ai-visibility-tools"></a>

## Which AI visibility tool fits your team?

**Choose NiubiGEO** when you want free access to the source, self-hosting, model choice with your own API key, and domain and keyword tests that you can trace back to the original evidence. You cover model, search and hosting costs.

**Consider a commercial platform** when hosted services, marketing workflows or an existing search dataset matter more to you. The priorities below offer a starting point.

| Tool and official site | Consider it when you need |
| :--- | :--- |
| [Profound](https://www.tryprofound.com/) | AI brand monitoring, prompt-demand data and content marketing workflows. |
| [Peec AI](https://peec.ai/) | AI search analytics and brand-performance tracking for marketing teams. |
| [Otterly.AI](https://otterly.ai/) | AI search monitoring, content audits and optimization guidance. |
| [Semrush AI Visibility](https://www.semrush.com/pricing/ai/) | AI visibility and brand-performance tracking within the Semrush product suite. |
| [Ahrefs Brand Radar](https://ahrefs.com/brand-radar) | A brand visibility index, custom prompt tracking and search data. |
| [AthenaHQ](https://athenahq.ai/) | AI search citation analysis, content-gap discovery and action guidance. |
| [Scrunch](https://scrunch.com/) | Brand monitoring, citation analysis and content delivery for AI agents. |

*These are selection suggestions based on the linked official sites, checked on September 8, 2026, not a controlled benchmark or ranking. Check each vendor’s site for current plans and capabilities.*

<a id="why"></a>

## Why we built NiubiGEO

Product teams need more than a score. We want to know whether our product is being seen, where it is misunderstood, why a competitor appears in an answer and what to investigate next.

Without the original answers, sources and test conditions, it is hard to know which findings to trust or where to spend your time and budget.

NiubiGEO makes those questions easier to investigate: read different models’ answers, spot differences in descriptions and keywords, check the sources and keep observing. Where the evidence is missing, the result stays uncertain. Failed runs stay on record, too.

### Where we want to go

Give developers, small teams and brands a way to check for themselves how AI describes their products.

An inaccurate description can point you back to your website or docs. Different keywords associated with competitors may reveal something worth investigating. After changing your content, you can test again and observe subsequent answers.

We want NiubiGEO to help you find questions worth acting on and keep a record you can revisit. Publishing an article does not guarantee an AI recommendation, and one answer is not a permanent ranking.

<a id="official-services"></a>

## Optional help after diagnosis

Optional official services cover **AI visibility diagnosis, human AI testing, GEO content improvements, and content creation and publishing**. Paid diagnosis provides original API answers, returned sources, human review and action suggestions; human testing captures actual answers from agreed web or app interfaces.

Use the open-source edition independently, and bring in the team when you need help. [Explore product features and official services](docs/PRODUCT-GUIDE.md) · [Talk to the AI advisor](https://video.niubistar.com/niubigeo).

<a id="learning-resources"></a>

## GEO resources

Learn about GEO on the official NiubiGEO website:

[Resources overview](https://niubigeo.ai/resources) · [GEO principles](https://niubigeo.ai/resources/principles) · [Optimization methods](https://niubigeo.ai/resources/methods) · [GEO glossary](https://niubigeo.ai/resources/glossary).

<a id="community"></a>

## Open source, costs and community

Community Edition is free, open source and self-hosted under **[Apache-2.0](LICENSE)**. Bring your own API key and pay for the models, search services and hosting you use.

To contribute code, report an issue or join the discussion, open an [Issue](https://github.com/Albert-Weasker/niubigeo/issues) or a [Pull Request](https://github.com/Albert-Weasker/niubigeo/pulls).

<a id="sponsors"></a>

## Sponsors

Thank you to the sponsors supporting NiubiGEO’s open-source development.

<p align="center">
  <a href="https://www.niubistar.com/"><strong>NiubiStar</strong></a>
</p>

NiubiStar supports NiubiGEO’s open-source development and provides the global human execution network and related promotion resources for optional official services. [Read about the relationship](docs/PRODUCT-GUIDE.md#niubistar--niubigeo).

<a id="docs"></a>

## Documentation and project links

[GitHub repository](https://github.com/Albert-Weasker/niubigeo) · [Releases](https://github.com/Albert-Weasker/niubigeo/releases) · [Container packages](https://github.com/Albert-Weasker/niubigeo/pkgs/container/niubigeo) · [Report an issue](https://github.com/Albert-Weasker/niubigeo/issues) · [Contribute code](https://github.com/Albert-Weasker/niubigeo/pulls)

- [How it works](docs/how-it-works.md) · [Architecture](docs/ARCHITECTURE.md)
- [Measurement methodology](docs/measurement-methodology.md) · [Sources and evidence](docs/evidence-model.md)
- [Deployment](docs/deployment/docker.en.md) · [Backups and upgrades](docs/upgrade.md)
- [Known issues](docs/known-issues.md) · [Limitations](docs/limitations.md) · [Release notes](https://github.com/Albert-Weasker/niubigeo/releases/tag/v0.3.3)
- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [License](LICENSE)

---

NiubiGEO observes Provider API responses, not results from consumer chat interfaces. Offline and web-enabled tests should be interpreted separately. Traditional search-engine rank tracking is not included.

<!-- Evidence comparison contract -->
Change comparisons require successful answered observations within the same project and baseline; failed calls are not evidence of brand disappearance.
