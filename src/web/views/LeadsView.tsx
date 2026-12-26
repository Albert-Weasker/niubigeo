import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import type {
  LeadCampaignRow,
  LeadCampaignsResponse,
  LeadChannelType,
  LeadChannelsResponse,
  LeadDeliveryMode,
  LeadFinderCardPayload,
  LeadOutreachDraftItem,
  LeadPoolResponse,
} from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";
import { SHOWCASE_LEAD_FINDER_CARD, SHOWCASE_LEADS_OVERVIEW } from "../showcase/leads-demo.js";
import { useConnection } from "../store/connection.js";

type LeadsTab = "pool" | "campaigns" | "channels";

const QTY_PRESETS = [10, 25, 50, 100] as const;

function downloadBinaryBlob(bytes: Uint8Array, filename: string, contentType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LeadsView() {
  const { t, locale } = useI18n();
  const { status, client, refreshAccount } = useConnection();
  const isConnected = status === "connected";

  const [tab, setTab] = useState<LeadsTab>("pool");
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [liveCard, setLiveCard] = useState<LeadFinderCardPayload | null>(null);
  const [selectedTier, setSelectedTier] = useState<string>("standard");
  const [selectedQty, setSelectedQty] = useState<number>(25);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState<string | null>(null);

  const [pool, setPool] = useState<LeadPoolResponse | null>(null);
  const [campaigns, setCampaigns] = useState<LeadCampaignsResponse | null>(null);
  const [channels, setChannels] = useState<LeadChannelsResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Pool filters & selection
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedLeadIds, setSelectedLeadIds] = useState<number[]>([]);

  // Drafts & Outreach ordering
  const [draftsBusy, setDraftsBusy] = useState(false);
  const [generatedDrafts, setGeneratedDrafts] = useState<LeadOutreachDraftItem[]>([]);
  const [outreachMode, setOutreachMode] = useState<"none" | "drafts" | "order">("none");
  const [channelType, setChannelType] = useState<LeadChannelType>("managed");
  const [selectedDomainId, setSelectedDomainId] = useState("");
  const [selectedReplyEmail, setSelectedReplyEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [sellerPitch, setSellerPitch] = useState("");
  const [goalAction, setGoalAction] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<LeadDeliveryMode>("review_first");
  const [submitBusy, setSubmitBusy] = useState(false);

  // Campaign review studio
  const [reviewCampaignId, setReviewCampaignId] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string>("");
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  // Channels forms (Reply-To OTP & Custom Domain)
  const [replyEmailInput, setReplyEmailInput] = useState("");
  const [replySenderInput, setReplySenderInput] = useState("");
  const [replyCompanyInput, setReplyCompanyInput] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);

  const [domainInput, setDomainInput] = useState("");
  const [domainLocalInput, setDomainLocalInput] = useState("hello");
  const [domainFromInput, setDomainFromInput] = useState("");
  const [domainBusy, setDomainBusy] = useState(false);
  const [verifyingDomainId, setVerifyingDomainId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeCard = isConnected ? liveCard : liveCard ?? SHOWCASE_LEAD_FINDER_CARD;
  const activePool = isConnected ? pool : SHOWCASE_LEADS_OVERVIEW.pool;
  const activeCampaigns = isConnected ? campaigns : SHOWCASE_LEADS_OVERVIEW.campaigns;
  const activeChannels = isConnected ? channels : SHOWCASE_LEADS_OVERVIEW.channels;

  const loadOverview = useCallback(async () => {
    if (!isConnected) return;
    setLoadingOverview(true);
    setError(null);
    try {
      const ov = await client.getLeadsOverview({ limit: 300 });
      setPool(ov.pool);
      setCampaigns(ov.campaigns);
      setChannels(ov.channels);
      const firstVerifiedReply = ov.channels?.managed_channel?.reply_identities?.find((r) => r.verified)?.email;
      const firstVerifiedDomain = ov.channels?.custom_channel?.domains?.find((d) => d.status === "verified")?.id;
      if (firstVerifiedReply && !selectedReplyEmail) setSelectedReplyEmail(firstVerifiedReply);
      if (firstVerifiedDomain && !selectedDomainId) setSelectedDomainId(firstVerifiedDomain);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingOverview(false);
    }
  }, [client, isConnected, selectedDomainId, selectedReplyEmail]);

  useEffect(() => {
    if (isConnected) {
      void loadOverview();
    } else {
      setPool(null);
      setCampaigns(null);
      setChannels(null);
    }
  }, [isConnected, loadOverview]);

  const maxDeliverable = useMemo(() => {
    if (!activeCard) return 25;
    return Math.max(1, Math.min(200, Number(activeCard.matched_pool_estimate || activeCard.items.length || 1)));
  }, [activeCard]);

  const cardTiers = useMemo(() => {
    const raw = activeCard?.tiers ?? [];
    const filtered = raw.filter((tier) => tier.id === "standard" || tier.id === "high");
    if (filtered.length > 0) return filtered;
    return [
      { id: "standard", credits_per_lead: 5, name: t("leads.tierStandard"), summary: "Website + public email + evidence" },
      { id: "high", credits_per_lead: 15, name: t("leads.tierHigh"), summary: "Standard + decision-maker & growth signals" },
    ];
  }, [activeCard, t]);

  const activeTier = useMemo(
    () => cardTiers.find((x) => x.id === selectedTier) ?? cardTiers[0]!,
    [cardTiers, selectedTier]
  );

  const effectiveQty = Math.max(1, Math.min(selectedQty, maxDeliverable));
  const estCredits = Number(activeTier?.credits_per_lead ?? 5) * effectiveQty;

  const filteredLeads = useMemo(() => {
    const rows = activePool?.leads ?? [];
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (countryFilter !== "ALL" && row.country_code !== countryFilter) return false;
      if (statusFilter !== "all" && (row.outreach_status || "not_contacted") !== statusFilter) return false;
      if (q) {
        const hay = `${row.company_name} ${row.website_host} ${row.public_contact} ${row.industry} ${row.match_reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePool, countryFilter, search, statusFilter]);

  const reviewCampaign: LeadCampaignRow | null = useMemo(() => {
    if (!reviewCampaignId || !activeCampaigns) return null;
    return activeCampaigns.campaigns.find((c) => c.id === reviewCampaignId) ?? null;
  }, [activeCampaigns, reviewCampaignId]);

  const openReviewStudio = (cmp: LeadCampaignRow) => {
    setReviewCampaignId(cmp.id);
    const firstJob = cmp.jobs.find((j) => j.status === "ready_for_review") ?? cmp.jobs[0];
    if (firstJob) {
      setActiveJobId(firstJob.id);
      setEditSubject(firstJob.subject || "");
      setEditBody(firstJob.body_text || "");
    }
  };

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discoverQuery.trim()) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setDiscoverBusy(true);
    setError(null);
    setNotice(null);
    try {
      const card = await client.discoverLeads({
        query: discoverQuery.trim(),
        locale,
      });
      setLiveCard(card);
      setSelectedTier(card.tier === "high" ? "high" : "standard");
      const cap = Math.max(1, Math.min(200, Number(card.matched_pool_estimate || card.items.length || 25)));
      setSelectedQty(Math.min(card.requested_count || 25, cap));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDiscoverBusy(false);
    }
  };

  const handleUnlock = async () => {
    if (!activeCard) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setUnlockBusy(true);
    setError(null);
    setNotice(null);
    try {
      const settled = await client.unlockLeadOrder(activeCard.order_id, {
        tier: activeTier.id,
        requested_count: effectiveQty,
        locale,
      });
      setLiveCard(settled);
      setNotice(
        `Delivered ${settled.valid_delivered_count} verified leads (${settled.credits_charged} credits charged${settled.credits_refunded > 0 ? `, ${settled.credits_refunded} refunded` : ""}).`
      );
      void refreshAccount();
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleExport = async (orderId: string, format: "xlsx" | "csv") => {
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setExportBusy(`${orderId}:${format}`);
    setError(null);
    try {
      const res = await client.exportLeadOrder(orderId, format);
      downloadBinaryBlob(res.bytes, res.filename || `niubigeo-leads-${orderId}.${format}`, res.contentType);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setExportBusy(null);
    }
  };

  const toggleLeadSelection = (id: number) => {
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleGenerateDrafts = async () => {
    if (selectedLeadIds.length === 0) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setDraftsBusy(true);
    setError(null);
    try {
      const res = await client.generateLeadDrafts({
        lead_item_ids: selectedLeadIds,
        sender_name: senderName || undefined,
        seller_pitch: sellerPitch || undefined,
        locale,
      });
      setGeneratedDrafts(res.drafts ?? []);
      setOutreachMode("drafts");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDraftsBusy(false);
    }
  };

  const handleCreateCampaignFromDrafts = async () => {
    if (generatedDrafts.length === 0 || !isConnected) return;
    setSubmitBusy(true);
    setError(null);
    try {
      await client.createLeadCampaign({
        channel_type: channelType,
        sender_domain_id: channelType === "custom_domain" ? selectedDomainId || undefined : undefined,
        reply_to_email: selectedReplyEmail || undefined,
        sender_name: senderName || undefined,
        drafts: generatedDrafts,
        locale,
      });
      setNotice(`Queued campaign for ${generatedDrafts.length} recipients.`);
      setGeneratedDrafts([]);
      setSelectedLeadIds([]);
      setOutreachMode("none");
      setTab("campaigns");
      void refreshAccount();
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleSubmitConciergeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLeadIds.length === 0 || !sellerPitch.trim()) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setSubmitBusy(true);
    setError(null);
    try {
      await client.submitLeadOutreachOrder({
        lead_item_ids: selectedLeadIds,
        channel_type: channelType,
        sender_domain_id: channelType === "custom_domain" ? selectedDomainId || undefined : undefined,
        reply_to_email: selectedReplyEmail || undefined,
        sender_name: senderName || undefined,
        brief_pitch: sellerPitch.trim(),
        goal_action: goalAction.trim() || undefined,
        delivery_mode: deliveryMode,
        locale,
      });
      setNotice(`Submitted 1v1 outreach order for ${selectedLeadIds.length} leads.`);
      setSelectedLeadIds([]);
      setOutreachMode("none");
      setTab("campaigns");
      void refreshAccount();
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleSaveJob = async () => {
    if (!reviewCampaign || !activeJobId || !isConnected) return;
    setReviewBusy(true);
    setError(null);
    try {
      await client.updateLeadCampaignJob(reviewCampaign.id, activeJobId, {
        subject: editSubject.trim(),
        body_text: editBody.trim(),
      });
      setNotice("Saved draft update.");
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleExcludeJob = async (campaignId: string, jobId: string) => {
    if (!isConnected) return;
    setReviewBusy(true);
    setError(null);
    try {
      await client.excludeLeadCampaignJob(campaignId, jobId);
      setNotice("Excluded recipient and refunded credits.");
      void refreshAccount();
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleLaunchCampaign = async (campaignId: string) => {
    if (!isConnected) return;
    setReviewBusy(true);
    setError(null);
    try {
      await client.launchLeadCampaign(campaignId);
      setNotice("Campaign launched.");
      setReviewCampaignId(null);
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleCancelCampaign = async (campaignId: string) => {
    if (!isConnected) return;
    setReviewBusy(true);
    setError(null);
    try {
      await client.cancelLeadCampaign(campaignId);
      setNotice("Campaign cancelled and credits refunded.");
      void refreshAccount();
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyEmailInput.trim()) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setOtpBusy(true);
    setError(null);
    try {
      await client.requestReplyIdentityOtp({
        email: replyEmailInput.trim(),
        sender_name: replySenderInput.trim() || undefined,
        company_name: replyCompanyInput.trim() || undefined,
        locale,
      });
      setOtpEmail(replyEmailInput.trim());
      setNotice(`Verification code sent to ${replyEmailInput.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpEmail || !otpCode.trim() || !isConnected) return;
    setOtpBusy(true);
    setError(null);
    try {
      await client.confirmReplyIdentityOtp({ email: otpEmail, code: otpCode.trim() });
      setNotice(`Verified Reply-To identity: ${otpEmail}`);
      setOtpEmail("");
      setOtpCode("");
      setReplyEmailInput("");
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleBindDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    if (!isConnected) {
      setError(t("common.needKey"));
      return;
    }
    setDomainBusy(true);
    setError(null);
    try {
      await client.bindLeadSenderDomain({
        domain: domainInput.trim(),
        from_local_part: domainLocalInput.trim() || "hello",
        from_name: domainFromInput.trim() || undefined,
      });
      setDomainInput("");
      setNotice("Domain bound. Configure the DNS records below and click Verify DNS.");
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDomainBusy(false);
    }
  };

  const handleVerifyDomain = async (domainId: string) => {
    if (!isConnected) return;
    setVerifyingDomainId(domainId);
    setError(null);
    try {
      await client.verifyLeadSenderDomain(domainId);
      setNotice("DNS verification refreshed.");
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setVerifyingDomainId(null);
    }
  };

  const handleDeleteDomain = async (domainId: string) => {
    if (!isConnected) return;
    setError(null);
    try {
      await client.deleteLeadSenderDomain(domainId);
      setNotice("Removed custom sender domain.");
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const copyValue = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const examples = [
    "posthog.com",
    "US B2B SaaS (20-200 employees) using HubSpot",
    "European AI & developer tool startups",
  ];

  const isSettled = String(activeCard?.status || "").toUpperCase() === "SETTLED";

  return (
    <div className="wb-container" data-testid="leads-view">
      {!isConnected && (
        <div className="wb-banner" data-testid="leads-showcase-banner">
          <span>{t("leads.showcaseBanner")}</span>
          <a
            href="https://niubigeo.ai/platform?utm_source=github&utm_medium=workbench_leads"
            target="_blank"
            rel="noopener noreferrer"
            className="wb-row"
            style={{ fontWeight: 500, gap: 4 }}
          >
            <span>niubigeo.ai/platform</span>
            <ExternalLink size={12} />
          </a>
        </div>
      )}

      {/* Top Discovery Form */}
      <form className="wb-card" onSubmit={handleDiscover} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="wb-row" style={{ flexWrap: "nowrap" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
            <input
              type="text"
              className="wb-input"
              placeholder={t("leads.discoverPlaceholder")}
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              data-testid="leads-discover-input"
            />
          </div>
          <button
            type="submit"
            className="wb-btn wb-btn-primary"
            disabled={discoverBusy || !discoverQuery.trim()}
            data-testid="leads-discover-submit"
          >
            <Target size={13} />
            <span>{discoverBusy ? t("leads.discovering") : t("leads.discoverBtn")}</span>
          </button>
        </div>
        <div className="wb-row" style={{ gap: 6 }}>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              className="wb-chip"
              onClick={() => setDiscoverQuery(ex)}
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {error && <div className="wb-banner is-error">{error}</div>}
      {notice && <div className="wb-banner">{notice}</div>}

      {/* Lead Finder Preview / Settled Card */}
      {activeCard && (
        <section className="wb-card" data-testid="lead-finder-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="wb-row" style={{ justifyContent: "space-between" }}>
            <div className="wb-row" style={{ gap: 8 }}>
              <Target size={15} />
              <strong style={{ fontSize: 14 }}>Lead Finder</strong>
              <span className="wb-badge mono">{activeCard.order_id}</span>
              <span className={`wb-badge ${isSettled ? "is-api" : ""}`}>
                {isSettled ? (
                  <>
                    <CheckCircle2 size={11} style={{ marginRight: 4 }} />
                    {activeCard.valid_delivered_count} verified
                  </>
                ) : (
                  <>
                    <ShieldCheck size={11} style={{ marginRight: 4 }} />
                    {activeCard.items.length} previews · {t("leads.validOnly")}
                  </>
                )}
              </span>
            </div>
            {isSettled && (
              <div className="wb-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  disabled={exportBusy === `${activeCard.order_id}:xlsx`}
                  data-testid="leads-export-xlsx"
                  onClick={() => void handleExport(activeCard.order_id, "xlsx")}
                >
                  <Download size={12} />
                  <span>{t("leads.exportXlsx")}</span>
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-sm"
                  disabled={exportBusy === `${activeCard.order_id}:csv`}
                  data-testid="leads-export-csv"
                  onClick={() => void handleExport(activeCard.order_id, "csv")}
                >
                  <span>{t("leads.exportCsv")}</span>
                </button>
              </div>
            )}
          </div>

          {/* ICP Strip */}
          <div className="wb-lf-icp">
            {activeCard.brand_domain && (
              <span className="wb-lf-icp-pill">
                <span className="wb-soft">Anchor</span>
                <strong className="mono">{activeCard.brand_domain}</strong>
              </span>
            )}
            {activeCard.icp?.target_country_labels?.length ? (
              <span className="wb-lf-icp-pill">
                <Globe size={11} />
                <strong>{activeCard.icp.target_country_labels.join(" / ")}</strong>
              </span>
            ) : null}
            {activeCard.icp?.target_industry && (
              <span className="wb-lf-icp-pill">
                <span className="wb-soft">Sector</span>
                <strong>{activeCard.icp.target_industry}</strong>
              </span>
            )}
            {activeCard.icp?.excluded_competitors?.length ? (
              <span className="wb-lf-icp-pill">
                <span className="wb-soft">Excluded</span>
                <strong>{activeCard.icp.excluded_competitors.slice(0, 3).join(" / ")}</strong>
              </span>
            ) : null}
          </div>

          {/* High-Density 6-Column Preview / Unlocked Table */}
          <div className="wb-table-wrap">
            <table className="wb-table">
              <thead>
                <tr>
                  <th style={{ width: 34 }}>#</th>
                  <th>Company / Domain</th>
                  <th>Region & Sector</th>
                  <th>Public Contact</th>
                  <th>Verified Evidence</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activeCard.items.map((item) => (
                  <tr key={item.slot}>
                    <td className="mono wb-soft">{item.slot}</td>
                    <td>
                      {item.locked ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ fontWeight: 500 }}>{item.company_profile || item.company_hint || "Verified B2B"}</span>
                          <span className="wb-mask-pill mono">
                            <Lock size={10} />
                            <span>{item.masked_domain || "•••••.com"}</span>
                          </span>
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontWeight: 500 }}>{item.company_name || item.website_host}</span>
                          {item.website_url ? (
                            <a href={item.website_url} target="_blank" rel="noopener noreferrer" className="mono wb-soft">
                              {item.website_host || item.website_url}
                            </a>
                          ) : (
                            <span className="mono wb-soft">{item.website_host || "—"}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{item.country_label || item.country_code}</div>
                      <div className="wb-soft">{item.industry}</div>
                    </td>
                    <td>
                      {item.locked ? (
                        <span className="wb-mask-pill mono">
                          <Lock size={10} />
                          <span>{item.masked_contact || "••••@•••••"}</span>
                        </span>
                      ) : (
                        <div>
                          <div className="mono" style={{ fontSize: 12 }}>{item.public_contact || "—"}</div>
                          {item.decision_maker && <div className="wb-soft">{item.decision_maker}</div>}
                        </div>
                      )}
                    </td>
                    <td className="wb-muted" style={{ maxWidth: 280 }}>{item.match_reason || item.potential_demand}</td>
                    <td>
                      <span className="wb-badge">{item.verification_label}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tier + Quantity + Unlock Controls (when PREVIEW) */}
          {!isSettled && activeCard.items.length > 0 && (
            <div className="wb-lf-unlock-bar">
              <div className="wb-row" style={{ gap: 8, flexWrap: "wrap" }}>
                <div className="wb-seg">
                  {cardTiers.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      data-testid={`leads-tier-${tier.id}`}
                      className={`wb-seg-btn${selectedTier === tier.id ? " is-active" : ""}`}
                      onClick={() => setSelectedTier(tier.id)}
                    >
                      <span>{tier.name}</span>
                      <span className="mono" style={{ opacity: 0.75 }}>{tier.credits_per_lead} cr</span>
                    </button>
                  ))}
                </div>

                <div className="wb-seg">
                  {!QTY_PRESETS.some((q) => q === maxDeliverable) && maxDeliverable < 100 && (
                    <button
                      type="button"
                      className={`wb-seg-btn${effectiveQty === maxDeliverable ? " is-active" : ""}`}
                      onClick={() => setSelectedQty(maxDeliverable)}
                    >
                      All ({maxDeliverable})
                    </button>
                  )}
                  {QTY_PRESETS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={q > maxDeliverable}
                      className={`wb-seg-btn${effectiveQty === q ? " is-active" : ""}`}
                      onClick={() => setSelectedQty(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="wb-row" style={{ gap: 10 }}>
                <span className="mono tabular wb-muted" data-testid="leads-credit-est">
                  {effectiveQty} × {activeTier.credits_per_lead} = <strong>{estCredits.toLocaleString()}</strong> cr
                </span>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  disabled={unlockBusy}
                  data-testid="leads-unlock-btn"
                  onClick={() => void handleUnlock()}
                >
                  <Lock size={12} />
                  <span>{unlockBusy ? t("leads.unlocking") : t("leads.unlockBtn")}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3 Sub-Tabs: Pool | Campaigns | Channels */}
      <div className="wb-row" style={{ justifyContent: "space-between" }}>
        <div className="wb-tabs">
          <button
            type="button"
            data-testid="leads-tab-pool"
            className={`wb-tab${tab === "pool" ? " is-active" : ""}`}
            onClick={() => setTab("pool")}
          >
            {t("leads.tabPool")} ({activePool?.total_unlocked ?? 0})
          </button>
          <button
            type="button"
            data-testid="leads-tab-campaigns"
            className={`wb-tab${tab === "campaigns" ? " is-active" : ""}`}
            onClick={() => setTab("campaigns")}
          >
            {t("leads.tabCampaigns")} ({activeCampaigns?.campaigns.length ?? 0})
          </button>
          <button
            type="button"
            data-testid="leads-tab-channels"
            className={`wb-tab${tab === "channels" ? " is-active" : ""}`}
            onClick={() => setTab("channels")}
          >
            {t("leads.tabChannels")}
          </button>
        </div>

        {isConnected && (
          <button type="button" className="wb-btn wb-btn-sm" disabled={loadingOverview} onClick={() => void loadOverview()}>
            <RefreshCw size={12} />
            <span>{t("common.refresh")}</span>
          </button>
        )}
      </div>

      {/* TAB 1: Unlocked Lead Pool + Drafts & 1v1 Outreach */}
      {tab === "pool" && (
        <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="wb-row" style={{ justifyContent: "space-between" }}>
            <div className="wb-row" style={{ flex: 1, minWidth: 240 }}>
              <div style={{ position: "relative", flex: 1, maxWidth: 320 }}>
                <input
                  type="text"
                  className="wb-input"
                  placeholder={t("leads.searchPool")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="leads-pool-search"
                />
              </div>
              <select
                className="wb-select"
                style={{ width: 140 }}
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
              >
                <option value="ALL">{t("leads.allCountries")}</option>
                {(activePool?.filters.countries ?? []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                className="wb-select"
                style={{ width: 150 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">{t("leads.allStatuses")}</option>
                <option value="not_contacted">Not Contacted</option>
                <option value="ready_for_review">Ready for Review</option>
                <option value="queued">Queued</option>
                <option value="delivered">Delivered</option>
              </select>
            </div>

            {selectedLeadIds.length > 0 && (
              <div className="wb-row" style={{ gap: 6 }}>
                <span className="wb-badge is-api">{selectedLeadIds.length} selected</span>
                <button
                  type="button"
                  className="wb-btn wb-btn-sm"
                  disabled={draftsBusy}
                  data-testid="leads-gen-drafts-btn"
                  onClick={() => void handleGenerateDrafts()}
                >
                  <Sparkles size={12} />
                  <span>{t("leads.generateDrafts")}</span>
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  data-testid="leads-open-order-btn"
                  onClick={() => setOutreachMode(outreachMode === "order" ? "none" : "order")}
                >
                  <Send size={12} />
                  <span>{t("leads.startOutreach")}</span>
                </button>
              </div>
            )}
          </div>

          <div className="wb-table-wrap">
            <table className="wb-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }} />
                  <th>Company</th>
                  <th>Region & Industry</th>
                  <th>Public Contact & Role</th>
                  <th>Evidence</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="wb-muted">{t("common.noData")}</td>
                  </tr>
                ) : (
                  filteredLeads.map((row) => (
                    <tr key={row.id} data-testid={`lead-pool-row-${row.id}`}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.includes(row.id)}
                          onChange={() => toggleLeadSelection(row.id)}
                          aria-label={`Select ${row.company_name}`}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{row.company_name}</div>
                        <a href={row.website_url} target="_blank" rel="noopener noreferrer" className="mono wb-soft">
                          {row.website_host}
                        </a>
                      </td>
                      <td>
                        <div>{row.country_code}</div>
                        <div className="wb-soft">{row.industry}</div>
                      </td>
                      <td>
                        <div className="mono" style={{ fontSize: 12 }}>{row.public_contact}</div>
                        {row.decision_maker && <div className="wb-soft">{row.decision_maker}</div>}
                      </td>
                      <td className="wb-muted" style={{ maxWidth: 260 }}>{row.match_reason}</td>
                      <td>
                        <span className="wb-badge">{row.outreach_status || "not_contacted"}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Generated 1v1 Drafts Preview + Queue Campaign */}
          {outreachMode === "drafts" && generatedDrafts.length > 0 && (
            <div className="wb-step-card" style={{ gap: 10 }} data-testid="leads-drafts-panel">
              <div className="wb-row" style={{ justifyContent: "space-between" }}>
                <strong>1v1 Icebreaker Drafts ({generatedDrafts.length})</strong>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  disabled={submitBusy}
                  data-testid="leads-queue-campaign-btn"
                  onClick={() => void handleCreateCampaignFromDrafts()}
                >
                  <Send size={12} />
                  <span>{t("leads.queueCampaign")}</span>
                </button>
              </div>
              {generatedDrafts.map((d, idx) => (
                <div key={`${d.recipient_email}-${idx}`} className="wb-card" style={{ padding: 12, gap: 6, display: "flex", flexDirection: "column" }}>
                  <div className="wb-row" style={{ justifyContent: "space-between" }}>
                    <strong>{d.company_name || d.website_host}</strong>
                    <span className="mono wb-soft">{d.recipient_email}</span>
                  </div>
                  <input
                    className="wb-input"
                    value={d.subject}
                    onChange={(e) =>
                      setGeneratedDrafts((prev) => prev.map((x, i) => (i === idx ? { ...x, subject: e.target.value } : x)))
                    }
                  />
                  <textarea
                    className="wb-input"
                    rows={4}
                    style={{ height: "auto", padding: 8 }}
                    value={d.body_text}
                    onChange={(e) =>
                      setGeneratedDrafts((prev) => prev.map((x, i) => (i === idx ? { ...x, body_text: e.target.value } : x)))
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* 1v1 Outreach Concierge Order Form */}
          {outreachMode === "order" && selectedLeadIds.length > 0 && (
            <form className="wb-step-card" onSubmit={handleSubmitConciergeOrder} data-testid="leads-order-form" style={{ gap: 10 }}>
              <div className="wb-row" style={{ justifyContent: "space-between" }}>
                <strong>{t("leads.startOutreach")} ({selectedLeadIds.length} leads)</strong>
                <div className="wb-seg">
                  <button
                    type="button"
                    className={`wb-seg-btn${channelType === "managed" ? " is-active" : ""}`}
                    onClick={() => setChannelType("managed")}
                  >
                    {t("leads.channelManaged")} ({activePool?.pricing.managed_credits ?? 5} cr)
                  </button>
                  <button
                    type="button"
                    className={`wb-seg-btn${channelType === "custom_domain" ? " is-active" : ""}`}
                    onClick={() => setChannelType("custom_domain")}
                  >
                    {t("leads.channelCustom")} ({activePool?.pricing.custom_domain_credits ?? 2} cr)
                  </button>
                </div>
              </div>

              <div className="wb-grid-2">
                <input
                  className="wb-input"
                  placeholder="Sender name (e.g. Alex Rivera)"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                />
                {channelType === "custom_domain" ? (
                  <select className="wb-select" value={selectedDomainId} onChange={(e) => setSelectedDomainId(e.target.value)}>
                    <option value="">Select verified sender domain...</option>
                    {(activeChannels?.custom_channel.domains ?? []).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.from_local_part}@{d.domain} ({d.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="wb-input mono"
                    placeholder="Verified Reply-To email (e.g. alex@acme.com)"
                    value={selectedReplyEmail}
                    onChange={(e) => setSelectedReplyEmail(e.target.value)}
                  />
                )}
              </div>

              <textarea
                className="wb-input"
                rows={3}
                style={{ height: "auto", padding: 8 }}
                placeholder="Core value proposition / pitch for 1v1 outreach..."
                value={sellerPitch}
                onChange={(e) => setSellerPitch(e.target.value)}
                data-testid="leads-order-pitch"
              />

              <div className="wb-row" style={{ justifyContent: "space-between" }}>
                <div className="wb-row" style={{ gap: 8, flex: 1 }}>
                  <input
                    className="wb-input"
                    style={{ maxWidth: 280 }}
                    placeholder="Goal CTA (e.g. 15-min walkthrough)"
                    value={goalAction}
                    onChange={(e) => setGoalAction(e.target.value)}
                  />
                  <div className="wb-seg">
                    <button
                      type="button"
                      className={`wb-seg-btn${deliveryMode === "review_first" ? " is-active" : ""}`}
                      onClick={() => setDeliveryMode("review_first")}
                    >
                      {t("leads.modeReview")}
                    </button>
                    <button
                      type="button"
                      className={`wb-seg-btn${deliveryMode === "auto_send" ? " is-active" : ""}`}
                      onClick={() => setDeliveryMode("auto_send")}
                    >
                      {t("leads.modeAuto")}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  disabled={submitBusy || !sellerPitch.trim()}
                  data-testid="leads-submit-order-btn"
                >
                  <Send size={12} />
                  <span>{t("leads.submitOrder")}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* TAB 2: Outreach Campaigns + Review Studio */}
      {tab === "campaigns" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {activeCampaigns && (
            <section className="wb-grid-5">
              <div className="wb-kpi">
                <span className="wb-kpi-top">Drafting</span>
                <span className="wb-kpi-val tabular">{activeCampaigns.summary.drafting ?? 0}</span>
              </div>
              <div className="wb-kpi">
                <span className="wb-kpi-top">Ready</span>
                <span className="wb-kpi-val tabular">{activeCampaigns.summary.ready_for_review ?? 0}</span>
              </div>
              <div className="wb-kpi">
                <span className="wb-kpi-top">Queued</span>
                <span className="wb-kpi-val tabular">{activeCampaigns.summary.queued}</span>
              </div>
              <div className="wb-kpi">
                <span className="wb-kpi-top">Delivered</span>
                <span className="wb-kpi-val tabular">{activeCampaigns.summary.delivered}</span>
              </div>
              <div className="wb-kpi">
                <span className="wb-kpi-top">Opened / Replied</span>
                <span className="wb-kpi-val tabular">{activeCampaigns.summary.opened_or_replied}</span>
              </div>
            </section>
          )}

          <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {(activeCampaigns?.campaigns ?? []).length === 0 ? (
              <div className="wb-muted">{t("common.noData")}</div>
            ) : (
              (activeCampaigns?.campaigns ?? []).map((cmp) => (
                <div key={cmp.id} className="wb-step-card" data-testid={`campaign-card-${cmp.id}`}>
                  <div className="wb-row" style={{ justifyContent: "space-between" }}>
                    <div className="wb-row" style={{ gap: 8 }}>
                      <strong>{cmp.name}</strong>
                      <span className="wb-badge">{cmp.status}</span>
                      <span className="wb-badge mono">{cmp.channel_type}</span>
                    </div>
                    <div className="wb-row" style={{ gap: 6 }}>
                      <span className="mono wb-soft tabular">
                        {cmp.delivered_count}/{cmp.total_recipients} delivered · {cmp.credits_charged} cr
                        {cmp.credits_refunded > 0 ? ` (-${cmp.credits_refunded})` : ""}
                      </span>
                      {cmp.jobs.length > 0 && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-sm"
                          data-testid={`campaign-review-btn-${cmp.id}`}
                          onClick={() => openReviewStudio(cmp)}
                        >
                          {t("leads.reviewLaunch")}
                        </button>
                      )}
                      {cmp.status === "ready_for_review" && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-primary wb-btn-sm"
                          disabled={reviewBusy}
                          data-testid={`campaign-launch-btn-${cmp.id}`}
                          onClick={() => void handleLaunchCampaign(cmp.id)}
                        >
                          {t("leads.launch")}
                        </button>
                      )}
                      {cmp.status === "drafting" && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-danger wb-btn-sm"
                          disabled={reviewBusy}
                          onClick={() => void handleCancelCampaign(cmp.id)}
                        >
                          {t("leads.cancel")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Campaign Review Studio */}
          {reviewCampaign && (
            <section className="wb-card" data-testid="campaign-review-studio" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="wb-row" style={{ justifyContent: "space-between" }}>
                <strong>{reviewCampaign.name} · Review Studio</strong>
                <button type="button" className="wb-btn wb-btn-sm" onClick={() => setReviewCampaignId(null)}>
                  {t("drawer.close")}
                </button>
              </div>
              <div className="wb-grid-2">
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {reviewCampaign.jobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      className="wb-step-card"
                      style={{
                        textAlign: "left",
                        borderColor: activeJobId === job.id ? "var(--ink)" : undefined,
                      }}
                      onClick={() => {
                        setActiveJobId(job.id);
                        setEditSubject(job.subject || "");
                        setEditBody(job.body_text || "");
                      }}
                    >
                      <div className="wb-row" style={{ justifyContent: "space-between" }}>
                        <strong>{job.recipient_company}</strong>
                        <span className="wb-badge">{job.status}</span>
                      </div>
                      <span className="mono wb-soft">{job.recipient_email}</span>
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <input
                    className="wb-input"
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
                    data-testid="review-edit-subject"
                  />
                  <textarea
                    className="wb-input"
                    rows={8}
                    style={{ height: "auto", padding: 10 }}
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    data-testid="review-edit-body"
                  />
                  <div className="wb-row" style={{ justifyContent: "space-between" }}>
                    <button
                      type="button"
                      className="wb-btn wb-btn-danger wb-btn-sm"
                      disabled={reviewBusy || !activeJobId || !isConnected}
                      onClick={() => void handleExcludeJob(reviewCampaign.id, activeJobId)}
                    >
                      {t("leads.excludeJob")}
                    </button>
                    <div className="wb-row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="wb-btn wb-btn-sm"
                        disabled={reviewBusy || !activeJobId || !isConnected}
                        data-testid="review-save-draft-btn"
                        onClick={() => void handleSaveJob()}
                      >
                        {t("leads.saveDraft")}
                      </button>
                      {reviewCampaign.status === "ready_for_review" && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-primary wb-btn-sm"
                          disabled={reviewBusy || !isConnected}
                          onClick={() => void handleLaunchCampaign(reviewCampaign.id)}
                        >
                          {t("leads.launch")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: Sender Channels (Managed Reply-To OTP & Custom Subdomain DNS) */}
      {tab === "channels" && (
        <div className="wb-grid-2">
          {/* Left: Managed Relay Reply-To OTP */}
          <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="wb-row" style={{ justifyContent: "space-between" }}>
              <strong style={{ fontSize: 14 }}>
                <Mail size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                {t("leads.replyOtpTitle")}
              </strong>
              <span className="wb-badge mono">{activeChannels?.managed_channel.unit_credits ?? 5} cr/email</span>
            </div>

            <form onSubmit={handleRequestOtp} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <input
                type="email"
                className="wb-input mono"
                placeholder="Business email (e.g. alex@acme.com)"
                value={replyEmailInput}
                onChange={(e) => setReplyEmailInput(e.target.value)}
                data-testid="channel-otp-email"
              />
              <div className="wb-row">
                <input
                  className="wb-input"
                  style={{ flex: 1 }}
                  placeholder="Sender name"
                  value={replySenderInput}
                  onChange={(e) => setReplySenderInput(e.target.value)}
                />
                <input
                  className="wb-input"
                  style={{ flex: 1 }}
                  placeholder="Company"
                  value={replyCompanyInput}
                  onChange={(e) => setReplyCompanyInput(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="wb-btn wb-btn-sm"
                style={{ alignSelf: "flex-start" }}
                disabled={otpBusy || !replyEmailInput.trim()}
                data-testid="channel-send-otp-btn"
              >
                {t("leads.sendOtp")}
              </button>
            </form>

            {otpEmail && (
              <form onSubmit={handleConfirmOtp} className="wb-row" style={{ gap: 6 }}>
                <input
                  className="wb-input mono"
                  style={{ width: 160 }}
                  placeholder="6-digit OTP"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  data-testid="channel-otp-code"
                />
                <button
                  type="submit"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  disabled={otpBusy || otpCode.trim().length < 6}
                  data-testid="channel-confirm-otp-btn"
                >
                  {t("leads.confirmOtp")}
                </button>
              </form>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {(activeChannels?.managed_channel.reply_identities ?? []).map((id) => (
                <div key={id.id} className="wb-step-card" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div className="mono" style={{ fontSize: 12.5 }}>{id.email}</div>
                    <div className="wb-soft">{id.sender_name}{id.company_name ? ` · ${id.company_name}` : ""}</div>
                  </div>
                  <span className={`wb-badge ${id.verified ? "is-api" : ""}`}>{id.verified ? "verified" : "pending"}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Custom Sender Subdomain & DNS */}
          <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="wb-row" style={{ justifyContent: "space-between" }}>
              <strong style={{ fontSize: 14 }}>
                <Globe size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                {t("leads.customDomainTitle")}
              </strong>
              <span className="wb-badge mono">{activeChannels?.custom_channel.unit_credits ?? 2} cr/email</span>
            </div>

            <form onSubmit={handleBindDomain} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <input
                className="wb-input mono"
                placeholder="Subdomain (e.g. outreach.acme.com)"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                data-testid="channel-domain-input"
              />
              <div className="wb-row">
                <input
                  className="wb-input mono"
                  style={{ width: 120 }}
                  placeholder="hello"
                  value={domainLocalInput}
                  onChange={(e) => setDomainLocalInput(e.target.value)}
                />
                <input
                  className="wb-input"
                  style={{ flex: 1 }}
                  placeholder="From display name"
                  value={domainFromInput}
                  onChange={(e) => setDomainFromInput(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="wb-btn wb-btn-sm"
                style={{ alignSelf: "flex-start" }}
                disabled={domainBusy || !domainInput.trim()}
                data-testid="channel-bind-domain-btn"
              >
                {t("leads.bindDomain")}
              </button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {(activeChannels?.custom_channel.domains ?? []).map((dom) => (
                <div key={dom.id} className="wb-step-card" data-testid={`channel-domain-card-${dom.id}`}>
                  <div className="wb-row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong className="mono">{dom.from_local_part}@{dom.domain}</strong>
                      <span className={`wb-badge ${dom.status === "verified" ? "is-api" : ""}`} style={{ marginLeft: 8 }}>
                        {dom.status}
                      </span>
                    </div>
                    <div className="wb-row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="wb-btn wb-btn-sm"
                        disabled={!isConnected || verifyingDomainId === dom.id}
                        data-testid={`channel-verify-domain-${dom.id}`}
                        onClick={() => void handleVerifyDomain(dom.id)}
                      >
                        {t("leads.verifyDns")}
                      </button>
                      <button
                        type="button"
                        className="wb-btn wb-btn-danger wb-btn-sm"
                        disabled={!isConnected}
                        onClick={() => void handleDeleteDomain(dom.id)}
                        title={t("leads.delete")}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  {dom.dns_records.length > 0 && (
                    <div className="wb-table-wrap">
                      <table className="wb-table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Host</th>
                            <th>Value</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {dom.dns_records.map((rec, idx) => {
                            const ck = `${dom.id}:${idx}`;
                            return (
                              <tr key={ck}>
                                <td className="mono">{rec.type}</td>
                                <td className="mono" style={{ fontSize: 11.5 }}>{rec.host}</td>
                                <td className="mono" style={{ fontSize: 11.5, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {rec.value}
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="wb-btn wb-btn-sm"
                                    onClick={() => copyValue(ck, rec.value)}
                                  >
                                    {copiedKey === ck ? <Check size={11} /> : <Copy size={11} />}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
