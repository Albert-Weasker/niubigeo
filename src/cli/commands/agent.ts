import { NiubiGEOClient } from "../../sdk/index.js";
import {
  ansi,
  flagBool,
  flagNum,
  flagStr,
  printJson,
  renderTable,
  type ParsedArgs,
} from "../io.js";

export async function handleAgentCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const first = args.positionals[0];
  const json = flagBool(args.flags, "json");

  if (!first) {
    throw new Error('Usage: niubigeo agent "<goal>" [--max-credits 30] [--max-steps 8] | list | inspect <id> | cancel <id>');
  }

  if (first === "list") {
    const res = await client.listAgentRuns({
      brand_id: flagStr(args.flags, "brand", "brand-id"),
      status: flagStr(args.flags, "status"),
      period: flagStr(args.flags, "period"),
      limit: flagNum(args.flags, "limit") ?? 20,
    });
    if (json) {
      printJson(res);
      return 0;
    }
    const runs = res.runs ?? [];
    if (runs.length === 0) {
      process.stdout.write("No agent runs found.\n");
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["Run ID", "Status", "Steps", "Credits", "Goal"],
        runs.map((r) => [
          String(r.agent_run_id ?? r.id ?? "").slice(0, 12),
          r.status,
          `${r.steps_completed ?? 0}/${r.max_steps ?? "—"}`,
          String(r.credits_charged ?? 0),
          (r.goal || "").slice(0, 56),
        ])
      ) + "\n"
    );
    return 0;
  }

  if (first === "inspect") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo agent inspect <agent_run_id>");
    const run = await client.getAgentRun(id);
    if (json) {
      printJson(run);
      return 0;
    }
    process.stdout.write(`${ansi.bold(run.agent_run_id)} · ${run.status} · ${run.credits_charged ?? 0} credits\n`);
    process.stdout.write(`Goal: ${run.goal}\n\n`);
    if (run.steps && run.steps.length > 0) {
      process.stdout.write(
        renderTable(
          ["#", "Tool", "Status", "Credits"],
          run.steps.map((s) => [String(s.step_index), s.tool_name, s.status, String(s.credits_charged ?? 0)])
        ) + "\n\n"
      );
    }
    const summary =
      run.executive_summary ||
      (typeof run.final_summary === "string" ? run.final_summary : run.final_summary?.executive_summary);
    if (summary) process.stdout.write(`${summary}\n`);
    return 0;
  }

  if (first === "cancel") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo agent cancel <agent_run_id>");
    const res = await client.cancelAgentRun(id);
    if (json) printJson(res);
    else process.stdout.write(`Canceled agent run ${id} (${res.status}).\n`);
    return 0;
  }

  // `niubigeo agent run "<goal>"` or shorthand `niubigeo agent "<goal>"`
  const goal = first === "run" ? args.positionals.slice(1).join(" ").trim() : args.positionals.join(" ").trim();
  if (!goal) {
    throw new Error('Goal cannot be empty. Usage: niubigeo agent run "<goal>" --max-credits 30');
  }

  const created = await client.createAgentRun({
    goal,
    brand_id: flagStr(args.flags, "brand", "brand-id"),
    max_credits: flagNum(args.flags, "max-credits") ?? 30,
    max_steps: flagNum(args.flags, "max-steps") ?? 8,
    language: flagStr(args.flags, "language"),
  });

  const runId = String(created.agent_run_id ?? created.id ?? "");
  if (!json) {
    process.stderr.write(`${ansi.dim(`Agent run ${runId} started (budget: ${created.max_credits ?? 30} credits)...`)}\n`);
  }

  if (runId) {
    for await (const ev of client.streamAgentEvents(runId)) {
      if (!json) {
        const d = ev.data;
        const stepObj = (d.step && typeof d.step === "object" ? (d.step as Record<string, unknown>) : d) as Record<string, unknown>;
        if (["step.started", "step.completed", "step_started", "step_completed", "step"].includes(ev.event)) {
          const idx = stepObj.step_index ?? d.step_index ?? "";
          const tool = String(stepObj.tool_name ?? d.tool_name ?? d.tool ?? "");
          const st = String(stepObj.status ?? d.status ?? ev.event);
          const crVal = stepObj.credits_used ?? stepObj.credits_charged ?? d.credits_used ?? d.credits_charged;
          const cr = crVal !== undefined ? ` (${crVal} cr)` : "";
          const summaryHint = stepObj.summary ? ` — ${String(stepObj.summary).slice(0, 80)}` : "";
          process.stderr.write(`  ${ansi.cyan(`#${idx}`)} ${tool} · ${st}${cr}${summaryHint}\n`);
        } else if (ev.event === "status") {
          process.stderr.write(`${ansi.dim(`  status: ${String(d.status ?? "")}`)}\n`);
        }
      }
      if (
        [
          "agent.completed",
          "agent.failed",
          "agent.canceled",
          "agent.stopped",
          "completed",
          "failed",
          "canceled",
          "stopped_budget",
          "stopped_step_limit",
          "stopped_loop_guard",
          "done",
        ].includes(ev.event)
      ) {
        break;
      }
    }
  }

  const finalRun = runId ? await client.getAgentRun(runId) : created;
  if (json) {
    printJson(finalRun);
    return 0;
  }

  process.stdout.write(`\n${ansi.bold("Result")} · ${finalRun.status} · ${finalRun.credits_charged ?? 0} credits charged\n`);
  const summary =
    finalRun.executive_summary ||
    (typeof finalRun.final_summary === "string"
      ? finalRun.final_summary
      : finalRun.final_summary?.executive_summary);
  if (summary) {
    process.stdout.write(`\n${summary}\n`);
  }
  if (Array.isArray(finalRun.key_findings) && finalRun.key_findings.length > 0) {
    process.stdout.write(`\n${ansi.bold("Key Findings")}\n`);
    for (const item of finalRun.key_findings) {
      process.stdout.write(`- ${item}\n`);
    }
  }
  if (Array.isArray(finalRun.recommended_actions) && finalRun.recommended_actions.length > 0) {
    process.stdout.write(`\n${ansi.bold("Recommended Actions")}\n`);
    for (const item of finalRun.recommended_actions) {
      process.stdout.write(`- ${item}\n`);
    }
  }
  return 0;
}
