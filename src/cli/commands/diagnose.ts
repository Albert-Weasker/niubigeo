import { writeFileSync } from "node:fs";
import { extname } from "node:path";
import {
  NiubiGEOClient,
  exportReportCsv,
  exportReportHtml,
  exportReportJson,
  exportReportMarkdown,
  normalizeLiveReport,
  parseTarget,
  type SanitizedReportPayload,
} from "../../sdk/index.js";
import {
  ansi,
  flagBool,
  flagList,
  flagNum,
  flagStr,
  printJson,
  readStdinJson,
  renderTable,
  type ParsedArgs,
} from "../io.js";

function writeReportExport(filePath: string, report: SanitizedReportPayload): void {
  const ext = extname(filePath).toLowerCase();
  if (ext === ".html" || ext === ".htm") {
    writeFileSync(filePath, exportReportHtml(report), "utf8");
  } else if (ext === ".md" || ext === ".markdown") {
    writeFileSync(filePath, exportReportMarkdown(report), "utf8");
  } else if (ext === ".csv") {
    writeFileSync(filePath, exportReportCsv(report), "utf8");
  } else {
    writeFileSync(filePath, exportReportJson(report), "utf8");
  }
}

function printReportTables(report: SanitizedReportPayload): void {
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v.toFixed(1)}%`);
  process.stdout.write(`\n${ansi.bold(`${report.brandName}`)} ${ansi.dim(`(${report.target})`)}\n`);
  process.stdout.write(
    `Mention: ${ansi.bold(pct(report.summary.mentionRate))}  ·  Recommendation: ${ansi.bold(pct(report.summary.recommendationRate))}  ·  Top-Pick: ${ansi.bold(pct(report.summary.topPickRate))}  ·  Citations: ${report.summary.thirdPartyCitations}\n\n`
  );

  if (report.platforms.length > 0) {
    process.stdout.write(
      renderTable(
        ["Platform", "Mention", "Recommend", "Top Pick", "Status"],
        report.platforms.map((p) => [
          p.platform,
          pct(p.mentionRate),
          pct(p.recommendationRate),
          pct(p.topPickRate),
          p.status ?? "completed",
        ])
      ) + "\n\n"
    );
  }

  if (report.competitors.length > 0) {
    process.stdout.write(
      renderTable(
        ["Competitor", "Domain", "Mentions", "Share"],
        report.competitors.slice(0, 8).map((c) => [
          c.name,
          c.domain ?? "—",
          c.mentions !== undefined ? String(c.mentions) : "—",
          pct(c.sharePct),
        ])
      ) + "\n\n"
    );
  }

  if (report.citations.length > 0) {
    process.stdout.write(
      renderTable(
        ["Third-Party Domain", "Channel", "URL"],
        report.citations.slice(0, 10).map((c) => [c.domain, c.kind ?? "citation", c.url])
      ) + "\n"
    );
  }
}

export async function handleDiagnoseCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const rawTarget = args.positionals[0];
  if (!rawTarget) {
    throw new Error("Usage: niubigeo diagnose <domain|owner/repo> [--models ...] [--out report.md|report.html] [--json]");
  }
  const target = parseTarget(rawTarget);
  const platforms = flagList(args.flags, "models", "platforms");
  const mode = (flagStr(args.flags, "mode") === "full" ? "full" : "retest") as "full" | "retest";
  const maxCredits = flagNum(args.flags, "max-credits");
  const outPath = flagStr(args.flags, "out", "export");
  const json = flagBool(args.flags, "json");
  const md = flagBool(args.flags, "md");
  const atomic = flagBool(args.flags, "atomic") || target.kind === "opensource_repo";

  let report: SanitizedReportPayload;
  let rawResult: Record<string, unknown>;

  if (atomic) {
    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[1/4] Profiling ${target.url} (${target.kind})...`)}\n`);
    }
    const profile = await client.extractContextProfile({
      target: {
        type: target.kind,
        url: target.url,
        brand_name: target.brandName,
      },
      max_credits: maxCredits,
    });
    const contextId = String(profile.context_id ?? "");
    const brandName = String(
      (profile.profile as Record<string, unknown> | undefined)?.brand_name ?? target.brandName
    );

    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[2/4] Generating buyer prompts...`)}\n`);
    }
    const promptRes = await client.contextPrompts({
      mode: "generate",
      context_id: contextId || undefined,
      count: flagNum(args.flags, "count") ?? 6,
      max_credits: maxCredits,
    });
    const promptSetId = String(promptRes.prompt_set_id ?? "");

    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[3/4] Running multi-AI live probe...`)}\n`);
    }
    const probeCreated = await client.createProbe({
      prompt_set_id: promptSetId || undefined,
      platforms: platforms.length > 0 ? platforms : undefined,
      max_credits: maxCredits,
    });
    const probeId = String(probeCreated.probe_id ?? "");
    if (probeId) {
      for await (const ev of client.streamProbeEvents(probeId)) {
        if (!json && !md && (ev.event === "progress" || ev.event === "sample" || ev.event === "status")) {
          const done = ev.data.completed ?? ev.data.samples_done ?? "";
          const total = ev.data.total ?? ev.data.samples_total ?? "";
          if (done !== "" && total !== "") {
            process.stderr.write(`${ansi.dim(`  probe: ${done}/${total}`)}\n`);
          }
        }
        if (ev.event === "completed" || ev.event === "failed" || ev.event === "done") break;
      }
    }

    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[4/4] Running deep mention & citation analysis...`)}\n`);
    }
    const [analysisRes, probeDetail] = await Promise.all([
      client.createAnalysis({
        brand_name: brandName,
        brand_domain: target.domain,
        context_id: contextId || undefined,
        probe_id: probeId || undefined,
        max_credits: maxCredits,
      }),
      probeId ? client.getProbe(probeId).catch(() => null) : Promise.resolve(null),
    ]);
    rawResult = {
      ...analysisRes,
      ...(probeDetail && Array.isArray(probeDetail.samples) ? { samples: probeDetail.samples } : {}),
    };

    if (target.kind === "opensource_repo") {
      const repoAudit = await client.auditOpenSourceRepo({ repo_url: target.url }).catch(() => null);
      if (repoAudit) {
        rawResult = { ...rawResult, opensource_audit: repoAudit };
      }
    }
    report = normalizeLiveReport(rawResult, { target: target.domain, brandName });
  } else {
    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[1/3] Registering brand ${target.domain}...`)}\n`);
    }
    const created = await client.createBrand({
      brand_name: flagStr(args.flags, "brand-name") || target.brandName,
      domain: target.domain,
      default_ai_platforms: platforms.length > 0 ? platforms : undefined,
    });
    const brandId = created.brand.brand_id;

    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[2/3] Launching diagnosis run...`)}\n`);
    }
    const launched = await client.createRun({
      brand_id: brandId,
      mode,
      platforms: platforms.length > 0 ? platforms : undefined,
      max_credits: maxCredits,
    });
    const runId = launched.run_id;

    for await (const ev of client.streamRunEvents(runId)) {
      if (!json && !md && (ev.event === "progress" || ev.event === "phase" || ev.event === "status")) {
        const phase = String(ev.data.phase ?? ev.data.status ?? "");
        const done = ev.data.samples_done ?? ev.data.completed;
        const total = ev.data.samples_total ?? ev.data.total;
        const suffix = done !== undefined && total !== undefined ? ` (${done}/${total})` : "";
        if (phase) process.stderr.write(`${ansi.dim(`  run ${runId.slice(0, 8)}: ${phase}${suffix}`)}\n`);
      }
      if (ev.event === "completed" || ev.event === "failed" || ev.event === "done") break;
    }

    if (!json && !md) {
      process.stderr.write(`${ansi.dim(`[3/3] Fetching report...`)}\n`);
    }
    rawResult = await client.getRunReport(runId);
    report = normalizeLiveReport(rawResult, { target: target.domain, brandName: created.brand.brand_name });
  }

  if (outPath) {
    writeReportExport(outPath, report);
    if (!json && !md) {
      process.stderr.write(`${ansi.green("Exported sanitized report:")} ${outPath}\n`);
    }
  }

  if (json) {
    printJson(report);
  } else if (md) {
    process.stdout.write(exportReportMarkdown(report) + "\n");
  } else {
    printReportTables(report);
  }
  return 0;
}

export async function handleGapsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const json = flagBool(args.flags, "json");
  const md = flagBool(args.flags, "md");
  const brandIdFlag = flagStr(args.flags, "brand", "brand-id");
  const compIdFlag = flagStr(args.flags, "competitor", "competitor-id");
  const rawTarget = args.positionals[0];
  const stdinData = await readStdinJson<Record<string, unknown>>();

  // If piped analysis/probe JSON or explicit analysis_id, run stateless attribution/citation gap
  const analysisId = flagStr(args.flags, "analysis-id") || (stdinData?.analysis_id ? String(stdinData.analysis_id) : undefined);

  if (brandIdFlag && compIdFlag) {
    const analysis = await client.getCompetitorAnalysis(brandIdFlag, compIdFlag);
    if (json) {
      printJson(analysis);
      return 0;
    }
    renderGapsOutput(analysis, md);
    return 0;
  }

  // Resolve matching brand by domain/name when target is given
  if (rawTarget) {
    const parsed = parseTarget(rawTarget);
    const { brands } = await client.listBrands();
    const matched = brands.find(
      (b) =>
        b.root_domain.toLowerCase() === parsed.domain.toLowerCase() ||
        b.brand_name.toLowerCase() === parsed.brandName.toLowerCase()
    );
    if (matched) {
      const { competitors } = await client.listBrandCompetitors(matched.brand_id);
      const analyses: Array<Record<string, unknown>> = [];
      for (const c of competitors.slice(0, 5)) {
        const cid = String(c.competitor_id ?? c.id ?? "");
        if (!cid) continue;
        try {
          const item = await client.getCompetitorAnalysis(matched.brand_id, cid);
          analyses.push(item);
        } catch {
          // skip competitors without computed analysis yet
        }
      }
      const payload = { brand: matched, competitor_analyses: analyses };
      if (json) {
        printJson(payload);
        return 0;
      }
      if (analyses.length === 0) {
        process.stdout.write(`No competitor attribution gaps found yet for ${matched.brand_name}. Run diagnose first.\n`);
        return 0;
      }
      for (const a of analyses) {
        renderGapsOutput(a, md);
      }
      return 0;
    }

    // Stateless fallback: extract context & run attribution if competitor is supplied
    const compName = flagStr(args.flags, "vs", "competitor-name");
    if (compName || analysisId) {
      const attr = await client.attributeCompetitor({
        own_brand_name: parsed.brandName,
        own_brand_domain: parsed.domain,
        competitor_name: compName,
        analysis_id: analysisId,
      });
      if (json) {
        printJson(attr);
        return 0;
      }
      renderGapsOutput(attr, md);
      return 0;
    }
    throw new Error(`Brand "${rawTarget}" not found in workspace. Run "niubigeo diagnose ${rawTarget}" first, or pass --vs <competitor>.`);
  }

  // No target: list tracked competitors overview
  const res = await client.listCompetitors({ brand_id: brandIdFlag });
  if (json) {
    printJson(res);
    return 0;
  }
  const comps = res.competitors ?? [];
  if (comps.length === 0) {
    process.stdout.write("No tracked competitors found. Run a diagnosis first.\n");
    return 0;
  }
  process.stdout.write(
    renderTable(
      ["Competitor", "Domain", "Status", "ID"],
      comps.map((c) => [
        String(c.brand_name ?? c.name ?? ""),
        String(c.root_domain ?? c.domain ?? "—"),
        String(c.diagnosis_status ?? c.status ?? "—"),
        String(c.competitor_id ?? c.id ?? ""),
      ])
    ) + "\n"
  );
  return 0;
}

function renderGapsOutput(data: Record<string, unknown>, md: boolean): void {
  const analysis = (
    data.attribution && typeof data.attribution === "object"
      ? (data.attribution as Record<string, unknown>)
      : data.analysis && typeof data.analysis === "object"
        ? (data.analysis as Record<string, unknown>)
        : data
  ) as Record<string, unknown>;
  const comp = (data.competitor as Record<string, unknown> | undefined) ?? {};
  const title = String(comp.name ?? comp.brand_name ?? analysis.competitor_name ?? "Competitor Source Gaps");

  const gaps = Array.isArray(analysis.source_gap_breakdown)
    ? (analysis.source_gap_breakdown as Array<Record<string, unknown>>)
    : Array.isArray(analysis.missing_sources)
      ? (analysis.missing_sources as Array<Record<string, unknown>>)
      : [];
  const pressure = Array.isArray(analysis.pressure_points)
    ? (analysis.pressure_points as Array<unknown>)
    : [];
  const domains = Array.isArray(analysis.winning_citation_domains)
    ? (analysis.winning_citation_domains as unknown[]).map(String)
    : [];

  if (md) {
    process.stdout.write(`## Source Gaps vs ${title}\n\n`);
    for (const g of gaps) {
      process.stdout.write(`- **${g.domain ?? g.channel ?? g.channel_label ?? "Source"}**: ${g.url ?? g.gap_detail ?? g.summary ?? g.reason ?? JSON.stringify(g)}\n`);
    }
    for (const d of domains) {
      process.stdout.write(`- \`${d}\`\n`);
    }
    process.stdout.write("\n");
    return;
  }

  process.stdout.write(`\n${ansi.bold(`Source Gaps vs ${title}`)}\n`);
  if (gaps.length > 0) {
    process.stdout.write(
      renderTable(
        ["Channel / Domain", "Gap Detail / URL"],
        gaps.map((g) => [
          String(g.domain ?? g.channel_label ?? g.channel ?? g.source_type ?? "—"),
          String(g.url ?? g.gap_detail ?? g.summary ?? g.reason ?? g.gap ?? "—"),
        ])
      ) + "\n"
    );
  }
  if (domains.length > 0) {
    process.stdout.write(renderTable(["Winning Competitor Citation Domain"], domains.map((d) => [d])) + "\n");
  }
  if (pressure.length > 0) {
    process.stdout.write(
      renderTable(
        ["Competitor Advantage / Pressure Point"],
        pressure.slice(0, 6).map((p) => [typeof p === "string" ? p : String((p as Record<string, unknown>).title ?? (p as Record<string, unknown>).summary ?? JSON.stringify(p))])
      ) + "\n"
    );
  }
  if (gaps.length === 0 && domains.length === 0 && pressure.length === 0) {
    const summaryNote = analysis.summary || analysis.one_line_verdict || analysis.verdict;
    process.stdout.write(`${ansi.dim(String(summaryNote || "No specific missing third-party URLs recorded for this competitor yet."))}\n`);
  }
}

export async function handleCompetitorsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] || "list";
  const json = flagBool(args.flags, "json");

  if (sub === "list") {
    const res = await client.listCompetitors({
      brand_id: flagStr(args.flags, "brand", "brand-id"),
      status: flagStr(args.flags, "status"),
      q: flagStr(args.flags, "q"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["Competitor", "Domain", "Status", "ID"],
        (res.competitors ?? []).map((c) => [
          String(c.brand_name ?? c.name ?? ""),
          String(c.root_domain ?? c.domain ?? "—"),
          String(c.diagnosis_status ?? c.status ?? "—"),
          String(c.competitor_id ?? c.id ?? ""),
        ])
      ) + "\n"
    );
    return 0;
  }

  if (sub === "diagnose") {
    const cid = args.positionals[1] || flagStr(args.flags, "competitor", "competitor-id");
    if (!cid) throw new Error("Usage: niubigeo competitors diagnose <competitor_id>");
    const res = await client.diagnoseCompetitor(cid, {
      platforms: flagList(args.flags, "models", "platforms"),
      max_credits: flagNum(args.flags, "max-credits"),
    });
    if (json) {
      printJson(res);
    } else {
      process.stdout.write(`Launched competitor diagnosis run: ${ansi.bold(String(res.run_id ?? ""))}\n`);
    }
    return 0;
  }

  if (sub === "analysis") {
    const brandId = args.positionals[1] || flagStr(args.flags, "brand", "brand-id");
    const compId = args.positionals[2] || flagStr(args.flags, "competitor", "competitor-id");
    if (!brandId || !compId) {
      throw new Error("Usage: niubigeo competitors analysis <brand_id> <competitor_id>");
    }
    const res = await client.getCompetitorAnalysis(brandId, compId);
    if (json) printJson(res);
    else renderGapsOutput(res, flagBool(args.flags, "md"));
    return 0;
  }

  throw new Error(`Unknown competitors subcommand: ${sub}. Use: list | analysis | diagnose`);
}

export async function handleCiCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] || "check";
  if (sub !== "check") {
    throw new Error(`Unknown ci subcommand: ${sub}. Use: niubigeo ci check --fail-under <rate>`);
  }

  const json = flagBool(args.flags, "json");
  const thresholdRaw = flagNum(args.flags, "fail-under");
  if (thresholdRaw === undefined) {
    throw new Error("Missing --fail-under <rate> (e.g. --fail-under 40 or --fail-under 0.4).");
  }
  const thresholdPct = thresholdRaw > 0 && thresholdRaw <= 1 ? thresholdRaw * 100 : thresholdRaw;
  const metric = (flagStr(args.flags, "metric") || "recommendation").toLowerCase();

  let runId = flagStr(args.flags, "run", "run-id");
  const brandId = flagStr(args.flags, "brand", "brand-id");
  const targetArg = flagStr(args.flags, "target") || args.positionals[1];

  if (!runId && brandId) {
    const { brand } = await client.getBrand(brandId);
    runId = brand.latest_run_id ?? undefined;
    if (!runId) {
      const { runs } = await client.listRuns({ brand_id: brandId, limit: 1 });
      runId = runs[0]?.run_id;
    }
  } else if (!runId && targetArg) {
    const parsed = parseTarget(targetArg);
    const { brands } = await client.listBrands();
    const matched = brands.find((b) => b.root_domain.toLowerCase() === parsed.domain.toLowerCase());
    if (matched?.latest_run_id) {
      runId = matched.latest_run_id;
    }
  }

  if (!runId) {
    throw new Error("Provide --run <run_id>, --brand <brand_id>, or --target <domain> with a completed run.");
  }

  const rawReport = await client.getRunReport(runId);
  const report = normalizeLiveReport(rawReport);

  const actual =
    metric === "mention"
      ? report.summary.mentionRate
      : metric === "top_pick" || metric === "top-pick"
        ? report.summary.topPickRate
        : report.summary.recommendationRate;

  if (actual === null) {
    throw new Error(`Run ${runId} has no ${metric} rate, so the gate cannot be evaluated.`);
  }

  const passed = actual >= thresholdPct;
  const result = {
    passed,
    run_id: runId,
    brand: report.brandName,
    target: report.target,
    metric,
    actual_pct: actual,
    threshold_pct: thresholdPct,
    answers_analyzed: report.summary.answersAnalyzed,
  };

  if (json) {
    printJson(result);
  } else {
    const badge = passed ? ansi.green("PASS") : ansi.red("FAIL");
    const sampleSuffix = report.summary.answersAnalyzed > 0 ? ` (n=${report.summary.answersAnalyzed})` : "";
    process.stdout.write(
      `${badge} · ${report.brandName} (${metric}): ${actual.toFixed(1)}% vs threshold ${thresholdPct.toFixed(1)}%${sampleSuffix}\n`
    );
  }
  return passed ? 0 : 2;
}
