import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import {
  NiubiGEOClient,
  type LeadChannelType,
  type LeadDeliveryMode,
  type LeadFinderCardPayload,
  type LeadOutreachDraftItem,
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

function truncate(s: string | null | undefined, max = 56): string {
  const clean = String(s ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "—";
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function parseIdList(raw: string[]): number[] {
  const nums = raw
    .flatMap((part) => part.split(","))
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(nums)];
}

function csvCell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function printLeadCard(card: LeadFinderCardPayload): void {
  const status = String(card.status || "").toUpperCase();
  process.stdout.write(`\n${ansi.bold("NiubiGEO Lead Finder")} ${ansi.dim(`(${card.order_id || "preview"})`)} · ${ansi.cyan(status)}\n`);

  const icpParts: string[] = [];
  if (card.brand_domain) icpParts.push(`Anchor: ${card.brand_domain}`);
  if (card.icp?.target_country_labels?.length) {
    icpParts.push(`Region: ${card.icp.target_country_labels.join(" / ")}`);
  }
  if (card.icp?.target_industry) icpParts.push(`Sector: ${card.icp.target_industry}`);
  if (card.icp?.excluded_competitors?.length) {
    icpParts.push(`Excluded: ${card.icp.excluded_competitors.slice(0, 3).join(", ")}`);
  }
  if (icpParts.length > 0) {
    process.stdout.write(`${ansi.dim(icpParts.join("  ·  "))}\n`);
  }

  if (status === "NEEDS_ANCHOR") {
    process.stdout.write("\nProvide a website domain or specific buyer segment, e.g.:\n");
    const examples = card.example_prompts?.length
      ? card.example_prompts
      : [
          'niubigeo leads find "posthog.com"',
          'niubigeo leads find "US B2B SaaS teams (10-100 employees) using HubSpot"',
        ];
    for (const ex of examples) {
      process.stdout.write(`  - ${ex}\n`);
    }
    return;
  }

  if (status === "SETTLED") {
    const refunded = card.credits_refunded > 0 ? ` · Refunded: ${card.credits_refunded} cr` : "";
    process.stdout.write(
      `${ansi.green(`Delivered ${card.valid_delivered_count}/${card.requested_count} verified leads`)} · Charged: ${card.credits_charged} cr${refunded}\n`
    );
  } else {
    process.stdout.write(
      `Matched Pool: ${ansi.bold(String(card.matched_pool_estimate || card.items.length))}  ·  Preview Rows: ${card.items.length}\n`
    );
  }

  if (card.items.length > 0) {
    process.stdout.write(
      "\n" +
        renderTable(
          ["#", "Company / Domain", "Region & Sector", "Public Contact", "Verified Evidence", "Status"],
          card.items.map((item) => {
            const company = item.locked
              ? `${truncate(item.company_profile || item.company_hint, 28)} (${item.masked_domain || "locked"})`
              : `${truncate(item.company_name, 26)} (${item.website_host || item.website_url || "—"})`;
            const contact = item.locked
              ? item.masked_contact || "locked"
              : truncate(item.public_contact || item.decision_maker || "—", 32);
            return [
              String(item.slot),
              company,
              `${item.country_label || item.country_code} · ${truncate(item.industry, 20)}`,
              contact,
              truncate(item.match_reason || item.potential_demand, 42),
              item.verification_label || (item.locked ? "preview" : "verified"),
            ];
          })
        ) +
        "\n"
    );
  }

  if (status !== "SETTLED" && card.tiers?.length) {
    process.stdout.write("\nAvailable Tiers (valid-only billing):\n");
    for (const tier of card.tiers) {
      process.stdout.write(`  - ${ansi.bold(tier.id)} (${tier.credits_per_lead} cr/lead): ${tier.name} — ${tier.summary}\n`);
    }
    if (card.order_id) {
      const suggestedCount = Math.min(25, Math.max(5, card.matched_pool_estimate || card.items.length || 25));
      process.stdout.write(
        `\nNext: ${ansi.cyan(`niubigeo leads unlock ${card.order_id} --tier standard --count ${suggestedCount} --out leads.xlsx`)}\n`
      );
    }
  }
}

export async function handleLeadsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const [sub = "pool", ...rest] = args.positionals;
  const json = flagBool(args.flags, "json");

  if (sub === "find" || sub === "discover") {
    const query = rest.join(" ").trim() || flagStr(args.flags, "query") || "";
    if (!query) {
      throw new Error('Usage: niubigeo leads find "<domain or target customer description>" [--locale en|zh-CN] [--json]');
    }
    const card = await client.discoverLeads({
      query,
      locale: flagStr(args.flags, "locale"),
      brand_domain: flagStr(args.flags, "brand-domain", "domain"),
      target_countries: flagList(args.flags, "countries", "country").length
        ? flagList(args.flags, "countries", "country")
        : undefined,
      max_credits: flagNum(args.flags, "max-credits"),
    });
    if (json) {
      printJson(card);
      return 0;
    }
    printLeadCard(card);
    return 0;
  }

  if (sub === "order" || sub === "get") {
    const orderId = rest[0] || flagStr(args.flags, "order", "order-id");
    if (!orderId) {
      throw new Error("Usage: niubigeo leads order <order_id> [--locale en|zh-CN] [--json]");
    }
    const card = await client.getLeadOrder(orderId, { locale: flagStr(args.flags, "locale") });
    if (json) {
      printJson(card);
      return 0;
    }
    printLeadCard(card);
    return 0;
  }

  if (sub === "unlock") {
    const orderId = rest[0] || flagStr(args.flags, "order", "order-id");
    if (!orderId) {
      throw new Error("Usage: niubigeo leads unlock <order_id> [--tier standard|high] [--count 25] [--out leads.xlsx]");
    }
    const tier = flagStr(args.flags, "tier") || "standard";
    const count = flagNum(args.flags, "count") ?? 25;
    const outPath = flagStr(args.flags, "out", "export");
    const card = await client.unlockLeadOrder(orderId, {
      tier,
      requested_count: count,
      locale: flagStr(args.flags, "locale"),
    });

    let exportedPath: string | undefined;
    if (outPath) {
      const fmt: "xlsx" | "csv" = extname(outPath).toLowerCase() === ".csv" ? "csv" : "xlsx";
      const file = await client.exportLeadOrder(orderId, fmt);
      writeFileSync(outPath, file.bytes);
      exportedPath = outPath;
    }

    if (json) {
      printJson({ ...card, ...(exportedPath ? { exported_file: exportedPath } : {}) });
      return 0;
    }
    printLeadCard(card);
    if (exportedPath) {
      process.stdout.write(`${ansi.green("Exported:")} ${exportedPath}\n`);
    }
    return 0;
  }

  if (sub === "export") {
    const orderId = rest[0] || flagStr(args.flags, "order", "order-id");
    if (!orderId) {
      throw new Error("Usage: niubigeo leads export <order_id> --out leads.xlsx [--format xlsx|csv]");
    }
    const outPath = flagStr(args.flags, "out", "export");
    const explicitFmt = flagStr(args.flags, "format");
    const fmt: "xlsx" | "csv" =
      explicitFmt === "csv" || (!explicitFmt && outPath && extname(outPath).toLowerCase() === ".csv")
        ? "csv"
        : "xlsx";
    const res = await client.exportLeadOrder(orderId, fmt);
    const targetPath = outPath || res.filename || `niubigeo-leads-${orderId}.${fmt}`;
    writeFileSync(targetPath, res.bytes);
    if (json) {
      printJson({ order_id: orderId, format: fmt, file: targetPath, bytes: res.bytes.byteLength });
      return 0;
    }
    process.stdout.write(`${ansi.green("Exported")} ${res.bytes.byteLength.toLocaleString()} bytes -> ${targetPath}\n`);
    return 0;
  }

  if (sub === "pool" || sub === "list") {
    const res = await client.listLeadPool({
      search: flagStr(args.flags, "search", "q"),
      country: flagStr(args.flags, "country"),
      industry: flagStr(args.flags, "industry"),
      status: flagStr(args.flags, "status"),
      limit: flagNum(args.flags, "limit") ?? 100,
    });
    if (json) {
      printJson(res);
      return 0;
    }
    if (flagBool(args.flags, "csv")) {
      const headers = ["id", "company_name", "website_host", "country_code", "industry", "public_contact", "decision_maker", "outreach_status"];
      const lines = [
        headers.join(","),
        ...res.leads.map((l) =>
          [l.id, l.company_name, l.website_host, l.country_code, l.industry, l.public_contact, l.decision_maker ?? "", l.outreach_status]
            .map(csvCell)
            .join(",")
        ),
      ];
      process.stdout.write(lines.join("\n") + "\n");
      return 0;
    }
    process.stdout.write(
      `\n${ansi.bold("Unlocked Lead Pool")} · Total: ${res.total_unlocked} · Showing: ${res.leads.length} · Credits: ${res.credits_balance}\n\n`
    );
    if (res.leads.length === 0) {
      process.stdout.write('No unlocked leads yet. Run "niubigeo leads find <domain>" first.\n');
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["ID", "Company", "Host", "Region", "Industry", "Contact", "Status"],
        res.leads.map((l) => [
          String(l.id),
          truncate(l.company_name, 22),
          truncate(l.website_host, 24),
          l.country_code || "—",
          truncate(l.industry, 18),
          truncate(l.public_contact, 28),
          l.outreach_status || "not_contacted",
        ])
      ) + "\n"
    );
    return 0;
  }

  if (sub === "drafts") {
    const ids = parseIdList([...flagList(args.flags, "ids", "id"), ...rest]);
    if (ids.length === 0) {
      throw new Error('Usage: niubigeo leads drafts --ids 101,102 [--sender "Alex"] [--pitch "..."] [--json]');
    }
    const res = await client.generateLeadDrafts({
      lead_item_ids: ids,
      sender_name: flagStr(args.flags, "sender", "sender-name"),
      seller_pitch: flagStr(args.flags, "pitch", "seller-pitch"),
      locale: flagStr(args.flags, "locale"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    const drafts = res.drafts ?? [];
    process.stdout.write(`\n${ansi.bold(`Generated ${drafts.length} 1-to-1 Icebreaker Drafts`)}\n\n`);
    for (const d of drafts) {
      process.stdout.write(`${ansi.bold(d.company_name || d.website_host || d.recipient_email)} <${d.recipient_email}>\n`);
      process.stdout.write(`Subject: ${d.subject}\n`);
      process.stdout.write(`${d.body_text}\n\n`);
    }
    return 0;
  }

  if (sub === "campaigns") {
    return handleLeadCampaigns(client, { positionals: rest, flags: args.flags });
  }

  if (sub === "channels") {
    return handleLeadChannels(client, { positionals: rest, flags: args.flags });
  }

  throw new Error(
    `Unknown leads subcommand "${sub}". Use: find | order | unlock | export | pool | drafts | campaigns | channels`
  );
}

async function handleLeadCampaigns(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const [action = "list", ...rest] = args.positionals;
  const json = flagBool(args.flags, "json");

  if (action === "list") {
    const res = await client.listLeadCampaigns({ limit: flagNum(args.flags, "limit") ?? 30 });
    if (json) {
      printJson(res);
      return 0;
    }
    const s = res.summary;
    process.stdout.write(
      `\n${ansi.bold("Outreach Campaigns")} · Drafting: ${s.drafting ?? 0} · Ready: ${s.ready_for_review ?? 0} · Queued: ${s.queued} · Delivered: ${s.delivered} · Opened/Replied: ${s.opened_or_replied} · Refunded: ${s.credits_refunded} cr\n\n`
    );
    if (res.campaigns.length === 0) {
      process.stdout.write("No outreach campaigns yet.\n");
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["Campaign ID", "Name", "Channel", "Status", "Recipients", "Delivered", "Credits"],
        res.campaigns.map((c) => [
          c.id,
          truncate(c.name || "Untitled", 26),
          c.channel_type,
          c.status,
          String(c.total_recipients),
          String(c.delivered_count),
          `${c.credits_charged} (-${c.credits_refunded})`,
        ])
      ) + "\n"
    );
    return 0;
  }

  if (action === "order") {
    const ids = parseIdList([...flagList(args.flags, "ids", "id"), ...rest]);
    const pitch = flagStr(args.flags, "pitch", "brief-pitch") || "";
    if (ids.length === 0 || !pitch) {
      throw new Error(
        'Usage: niubigeo leads campaigns order --ids 101,102 --pitch "..." [--goal "..."] [--channel managed|custom_domain] [--reply-to <email>] [--domain-id <id>] [--mode review_first|auto_send]'
      );
    }
    const res = await client.submitLeadOutreachOrder({
      lead_item_ids: ids,
      channel_type: (flagStr(args.flags, "channel") as LeadChannelType) || "managed",
      sender_domain_id: flagStr(args.flags, "domain-id"),
      reply_to_email: flagStr(args.flags, "reply-to"),
      sender_name: flagStr(args.flags, "sender", "sender-name"),
      brief_pitch: pitch,
      goal_action: flagStr(args.flags, "goal", "goal-action"),
      delivery_mode: (flagStr(args.flags, "mode", "delivery-mode") as LeadDeliveryMode) || "review_first",
      name: flagStr(args.flags, "name"),
      locale: flagStr(args.flags, "locale"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Submitted outreach order")} (${JSON.stringify(res)})\n`);
    return 0;
  }

  if (action === "create") {
    const filePath = flagStr(args.flags, "file");
    let parsed: unknown = null;
    if (filePath) {
      parsed = JSON.parse(readFileSync(filePath, "utf8"));
    } else {
      parsed = await readStdinJson();
    }
    const drafts: LeadOutreachDraftItem[] = Array.isArray(parsed)
      ? (parsed as LeadOutreachDraftItem[])
      : Array.isArray((parsed as { drafts?: unknown } | null)?.drafts)
        ? ((parsed as { drafts: LeadOutreachDraftItem[] }).drafts)
        : [];
    if (drafts.length === 0) {
      throw new Error("Provide drafts JSON via stdin (pipe from `niubigeo leads drafts --json`) or `--file drafts.json`.");
    }
    const res = await client.createLeadCampaign({
      name: flagStr(args.flags, "name"),
      channel_type: (flagStr(args.flags, "channel") as LeadChannelType) || "managed",
      sender_domain_id: flagStr(args.flags, "domain-id"),
      reply_to_email: flagStr(args.flags, "reply-to"),
      sender_name: flagStr(args.flags, "sender", "sender-name"),
      drafts,
      locale: flagStr(args.flags, "locale"),
      fast_dispatch: flagBool(args.flags, "fast", "fast-dispatch"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Created outreach campaign")} (${drafts.length} recipients)\n`);
    return 0;
  }

  if (action === "edit-job") {
    const [campaignId, jobId] = rest;
    const subject = flagStr(args.flags, "subject");
    const body = flagStr(args.flags, "body", "body-text");
    if (!campaignId || !jobId || !subject || !body) {
      throw new Error('Usage: niubigeo leads campaigns edit-job <campaign_id> <job_id> --subject "..." --body "..."');
    }
    const res = await client.updateLeadCampaignJob(campaignId, jobId, { subject, body_text: body });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Updated job")} ${jobId}\n`);
    return 0;
  }

  if (action === "exclude-job") {
    const [campaignId, jobId] = rest;
    if (!campaignId || !jobId) {
      throw new Error("Usage: niubigeo leads campaigns exclude-job <campaign_id> <job_id>");
    }
    const res = await client.excludeLeadCampaignJob(campaignId, jobId);
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Excluded job")} ${jobId}\n`);
    return 0;
  }

  if (action === "launch") {
    const campaignId = rest[0];
    if (!campaignId) {
      throw new Error("Usage: niubigeo leads campaigns launch <campaign_id> [--fast]");
    }
    const res = await client.launchLeadCampaign(campaignId, {
      fast_dispatch: flagBool(args.flags, "fast", "fast-dispatch"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Launched campaign")} ${campaignId}\n`);
    return 0;
  }

  if (action === "cancel") {
    const campaignId = rest[0];
    if (!campaignId) {
      throw new Error("Usage: niubigeo leads campaigns cancel <campaign_id>");
    }
    const res = await client.cancelLeadCampaign(campaignId);
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.yellow("Cancelled campaign")} ${campaignId}\n`);
    return 0;
  }

  throw new Error(`Unknown leads campaigns subcommand "${action}". Use: list | order | create | edit-job | exclude-job | launch | cancel`);
}

async function handleLeadChannels(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const [action = "list", ...rest] = args.positionals;
  const json = flagBool(args.flags, "json");

  if (action === "list") {
    const res = await client.listLeadChannels();
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(
      `\n${ansi.bold("Outreach Sender Channels")} · Plan: ${res.plan_tier} · Managed: ${res.managed_channel.unit_credits} cr/email · Custom Domain: ${res.custom_channel.unit_credits} cr/email\n\n`
    );
    const identities = res.managed_channel.reply_identities ?? [];
    if (identities.length > 0) {
      process.stdout.write(
        renderTable(
          ["Reply-To Email", "Sender Name", "Company", "Verified"],
          identities.map((id) => [id.email, id.sender_name || "—", id.company_name || "—", id.verified ? "yes" : "pending"])
        ) + "\n\n"
      );
    } else {
      process.stdout.write('No verified Reply-To identities yet. Run "niubigeo leads channels request-otp <email>".\n\n');
    }

    const domains = res.custom_channel.domains ?? [];
    if (domains.length > 0) {
      process.stdout.write(
        renderTable(
          ["Domain ID", "Domain", "From", "Status", "Sent Today"],
          domains.map((d) => [d.id, d.domain, `${d.from_local_part}@${d.domain}`, d.status, `${d.sent_today}/${d.daily_limit}`])
        ) + "\n"
      );
    } else {
      process.stdout.write('No custom sender domains bound yet. Run "niubigeo leads channels bind-domain <subdomain>".\n');
    }
    return 0;
  }

  if (action === "request-otp") {
    const email = rest[0] || flagStr(args.flags, "email");
    if (!email) {
      throw new Error('Usage: niubigeo leads channels request-otp <email> [--sender "Alex"] [--company "Acme"]');
    }
    const res = await client.requestReplyIdentityOtp({
      email,
      sender_name: flagStr(args.flags, "sender", "sender-name"),
      company_name: flagStr(args.flags, "company", "company-name"),
      locale: flagStr(args.flags, "locale"),
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("OTP sent")} to ${email}. Confirm with: niubigeo leads channels confirm-otp ${email} <6-digit-code>\n`);
    return 0;
  }

  if (action === "confirm-otp") {
    const [email, code] = rest;
    if (!email || !code) {
      throw new Error("Usage: niubigeo leads channels confirm-otp <email> <6-digit-code>");
    }
    const res = await client.confirmReplyIdentityOtp({ email, code });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Verified Reply-To identity:")} ${email}\n`);
    return 0;
  }

  if (action === "bind-domain") {
    const domain = rest[0] || flagStr(args.flags, "domain");
    if (!domain) {
      throw new Error('Usage: niubigeo leads channels bind-domain <subdomain> [--from-name "Alex"] [--local-part hello]');
    }
    const res = await client.bindLeadSenderDomain({
      domain,
      from_name: flagStr(args.flags, "from-name", "sender"),
      from_local_part: flagStr(args.flags, "local-part") || "hello",
    });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Bound domain")} ${domain}. Add the returned DNS records and run "verify-domain".\n`);
    printJson(res);
    return 0;
  }

  if (action === "verify-domain") {
    const domainId = rest[0];
    if (!domainId) {
      throw new Error("Usage: niubigeo leads channels verify-domain <domain_id>");
    }
    const res = await client.verifyLeadSenderDomain(domainId);
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.green("Domain DNS verification result:")}\n`);
    printJson(res);
    return 0;
  }

  if (action === "delete-domain") {
    const domainId = rest[0];
    if (!domainId) {
      throw new Error("Usage: niubigeo leads channels delete-domain <domain_id>");
    }
    const res = await client.deleteLeadSenderDomain(domainId);
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(`${ansi.yellow("Deleted domain")} ${domainId}\n`);
    return 0;
  }

  throw new Error(
    `Unknown leads channels subcommand "${action}". Use: list | request-otp | confirm-otp | bind-domain | verify-domain | delete-domain`
  );
}
