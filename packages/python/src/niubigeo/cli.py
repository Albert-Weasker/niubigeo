"""Command-line interface for the NiubiGEO Python package."""

from __future__ import annotations

import argparse
import json
import os
import stat
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from . import __version__
from .client import DEFAULT_API_BASE_URL, NiubiGEOClient, NiubiGEOError, normalize_base_url


def _config_path() -> Path:
    override = os.environ.get("NIUBIGEO_CONFIG_PATH")
    if override:
        return Path(override).expanduser()
    return Path.home() / ".config" / "niubigeo" / "config.json"


def _load_config() -> Dict[str, Any]:
    path = _config_path()
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def _save_config(data: Dict[str, Any]) -> Path:
    path = _config_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(path, stat.S_IRUSR | stat.S_IWUSR)
    except OSError:
        pass
    return path


def _mask_key(key: str) -> str:
    if len(key) <= 12:
        return "****"
    return f"{key[:9]}...{key[-4:]}"


def _build_client(args: argparse.Namespace) -> NiubiGEOClient:
    cfg = _load_config()
    api_key = getattr(args, "key", None) or os.environ.get("NIUBIGEO_API_KEY") or cfg.get("apiKey") or ""
    api_url = (
        getattr(args, "api_url", None)
        or os.environ.get("NIUBIGEO_API_URL")
        or cfg.get("apiBaseUrl")
        or DEFAULT_API_BASE_URL
    )
    if not api_key:
        raise ValueError(
            "Missing API key. Run `niubigeo auth set ngk_live_...` or set NIUBIGEO_API_KEY "
            "(get one at https://niubigeo.ai/platform)."
        )
    return NiubiGEOClient(api_key=api_key, base_url=api_url)


def _dump_json(payload: Any) -> None:
    sys.stdout.write(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")


def _build_parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--key", help="Override API key (ngk_live_...)")
    common.add_argument("--api-url", help="Override API base URL (default: https://api.niubigeo.ai)")
    common.add_argument("--json", action="store_true", help="Output raw JSON")

    parser = argparse.ArgumentParser(
        prog="niubigeo",
        description="NiubiGEO Python CLI — AI search visibility, citation gaps, Find Your Customers & GEO Agent (https://niubigeo.ai)",
    )
    parser.add_argument("-v", "--version", action="version", version=f"niubigeo {__version__}")
    sub = parser.add_subparsers(dest="command")

    # auth
    auth_p = sub.add_parser("auth", help="Manage ngk_live_... API credentials")
    auth_sub = auth_p.add_subparsers(dest="auth_cmd")
    auth_set = auth_sub.add_parser("set", parents=[common], help="Save API key to ~/.config/niubigeo/config.json")
    auth_set.add_argument("api_key", help="Developer API key (ngk_live_...)")
    auth_sub.add_parser("status", parents=[common], help="Show active credentials status")
    auth_sub.add_parser("clear", parents=[common], help="Remove locally saved API key")

    # usage
    sub.add_parser("usage", parents=[common], help="Check available credits and usage summary")

    # diagnose
    diag_p = sub.add_parser("diagnose", parents=[common], help="Run live multi-AI diagnosis on a domain or owner/repo")
    diag_p.add_argument("target", help="Domain (posthog.com) or GitHub repo (owner/repo)")
    diag_p.add_argument("--models", help="Comma-separated model IDs")

    # gaps
    gaps_p = sub.add_parser("gaps", parents=[common], help="List tracked competitors and citation gaps")
    gaps_p.add_argument("brand_id", nargs="?", help="Optional brand_id for detailed competitor analysis")

    # leads
    leads_p = sub.add_parser("leads", aliases=["customers"], help="Find Your Customers (B2B lead finder & outreach)")
    leads_sub = leads_p.add_subparsers(dest="leads_cmd")

    l_find = leads_sub.add_parser("find", parents=[common], help="Discover ICP-matched B2B leads")
    l_find.add_argument("query", help="Anchor domain or buyer criteria")
    l_find.add_argument("--countries", help="Comma-separated ISO country codes")
    l_find.add_argument("--industry", help="Target industry")

    l_unlock = leads_sub.add_parser("unlock", parents=[common], help="Unlock valid-only leads from a preview order")
    l_unlock.add_argument("order_id", help="Preview order ID (e.g. lf_...)")
    l_unlock.add_argument("--tier", default="standard", choices=["standard", "high"])
    l_unlock.add_argument("--count", type=int, default=25)
    l_unlock.add_argument("--out", help="Optional .xlsx or .csv file path to export after unlock")

    l_pool = leads_sub.add_parser("pool", parents=[common], help="Inspect unlocked B2B lead pool")
    l_pool.add_argument("--search", help="Search company or domain")
    l_pool.add_argument("--country", help="Filter by country code")
    l_pool.add_argument("--industry", help="Filter by industry")
    l_pool.add_argument("--status", help="Filter by outreach status")
    l_pool.add_argument("--limit", type=int, default=50)

    # agent
    agent_p = sub.add_parser("agent", parents=[common], help="Run hosted GEO Agent via SSE")
    agent_p.add_argument("goal", help="Natural language GEO goal")
    agent_p.add_argument("--max-credits", type=int, default=30)
    agent_p.add_argument("--max-steps", type=int, default=6)

    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    if not args.command:
        parser.print_help()
        return 0

    try:
        if args.command == "auth":
            if args.auth_cmd == "set":
                cfg = _load_config()
                cfg["apiKey"] = args.api_key.strip()
                if args.api_url:
                    cfg["apiBaseUrl"] = normalize_base_url(args.api_url)
                saved = _save_config(cfg)
                if args.json:
                    _dump_json({"saved": str(saved), "api_key": _mask_key(cfg["apiKey"])})
                else:
                    print(f"Saved credentials ({_mask_key(cfg['apiKey'])}) to {saved}")
                return 0
            if args.auth_cmd == "clear":
                path = _config_path()
                if path.exists():
                    path.unlink()
                print("Cleared local NiubiGEO credentials.")
                return 0
            cfg = _load_config()
            active = os.environ.get("NIUBIGEO_API_KEY") or cfg.get("apiKey") or ""
            info = {
                "configured": bool(active),
                "source": "env" if os.environ.get("NIUBIGEO_API_KEY") else ("config" if cfg.get("apiKey") else "none"),
                "api_key": _mask_key(active) if active else None,
                "api_url": normalize_base_url(os.environ.get("NIUBIGEO_API_URL") or cfg.get("apiBaseUrl")),
            }
            if args.json:
                _dump_json(info)
            else:
                print(
                    f"Configured: {info['configured']} ({info['source']}) · Key: {info['api_key'] or 'none'} · API: {info['api_url']}"
                )
            return 0

        client = _build_client(args)

        if args.command == "usage":
            me = client.get_me()
            usage = client.get_usage()
            payload = {"me": me, "usage": usage}
            if args.json:
                _dump_json(payload)
            else:
                credits = me.get("credits") or {}
                print(
                    f"NiubiGEO Credits — Available: {credits.get('available', 0)} · "
                    f"Used: {credits.get('used', 0)} · Plan: {me.get('plan', 'payg')}"
                )
            return 0

        if args.command == "diagnose":
            models = [m.strip() for m in args.models.split(",") if m.strip()] if args.models else None
            report = client.diagnose(args.target, models=models)
            _dump_json(report)
            return 0

        if args.command == "gaps":
            res = client.get_competitor_analysis(args.brand_id) if args.brand_id else client.list_competitors()
            _dump_json(res)
            return 0

        if args.command in ("leads", "customers"):
            if args.leads_cmd == "find":
                countries = [c.strip() for c in args.countries.split(",") if c.strip()] if args.countries else None
                res = client.discover_leads(args.query, target_countries=countries, target_industry=args.industry)
                _dump_json(res)
                return 0
            if args.leads_cmd == "unlock":
                res = client.unlock_lead_order(args.order_id, tier=args.tier, requested_count=args.count)
                if args.out:
                    fmt = "csv" if args.out.lower().endswith(".csv") else "xlsx"
                    data, _ = client.export_lead_order(args.order_id, fmt=fmt)
                    Path(args.out).write_bytes(data)
                    res["exported_file"] = str(Path(args.out).resolve())
                _dump_json(res)
                return 0
            if args.leads_cmd == "pool":
                res = client.list_lead_pool(
                    search=args.search,
                    country=args.country,
                    industry=args.industry,
                    status=args.status,
                    limit=args.limit,
                )
                _dump_json(res)
                return 0
            parser.parse_args(["leads", "--help"])
            return 0

        if args.command == "agent":
            run = client.create_agent_run(args.goal, max_credits=args.max_credits, max_steps=args.max_steps)
            run_id = run.get("agent_run_id") or run.get("id")
            if not run_id:
                raise NiubiGEOError("API did not return agent_run_id", details=run)
            events: List[Dict[str, Any]] = []
            for ev in client.stream_agent_events(str(run_id)):
                events.append(ev)
                if not args.json:
                    print(f"[{ev['event']}] {json.dumps(ev['data'], ensure_ascii=False)}")
            if args.json:
                _dump_json({"agent_run_id": run_id, "events": events})
            return 0

        parser.print_help()
        return 0
    except (NiubiGEOError, ValueError) as exc:
        sys.stderr.write(f"Error: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
