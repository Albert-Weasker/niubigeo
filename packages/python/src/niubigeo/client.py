"""Zero-dependency HTTP & SSE client for the NiubiGEO Platform API (https://api.niubigeo.ai/v1)."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any, Dict, Iterator, List, Optional, Tuple

DEFAULT_API_BASE_URL = "https://api.niubigeo.ai"


class NiubiGEOError(Exception):
    """Structured error raised when the NiubiGEO Platform API returns a non-2xx response."""

    def __init__(
        self,
        message: str,
        *,
        status: int = 0,
        code: str = "api_error",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.details = details or {}


def normalize_base_url(base_url: Optional[str]) -> str:
    raw = (base_url or DEFAULT_API_BASE_URL).strip().rstrip("/")
    if raw.endswith("/v1"):
        raw = raw[:-3]
    return raw or DEFAULT_API_BASE_URL


class NiubiGEOClient:
    """Thin Python client for https://api.niubigeo.ai/v1 using Bearer ngk_live_... auth."""

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = DEFAULT_API_BASE_URL,
        timeout: float = 60.0,
    ) -> None:
        key = (api_key or "").strip()
        if not key:
            raise ValueError("api_key is required (get a key at https://niubigeo.ai/platform)")
        self.api_key = key
        self.base_url = normalize_base_url(base_url)
        self.timeout = timeout

    def _build_url(self, path: str, query: Optional[Dict[str, Any]] = None) -> str:
        clean_path = path if path.startswith("/") else f"/{path}"
        url = f"{self.base_url}{clean_path}"
        if query:
            pairs: List[Tuple[str, str]] = []
            for k, v in query.items():
                if v is None or v == "":
                    continue
                if isinstance(v, bool):
                    pairs.append((k, "true" if v else "false"))
                else:
                    pairs.append((k, str(v)))
            if pairs:
                url = f"{url}?{urllib.parse.urlencode(pairs)}"
        return url

    def _headers(
        self,
        *,
        accept: str = "application/json",
        has_body: bool = False,
        idempotent: bool = False,
    ) -> Dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Accept": accept,
        }
        if has_body:
            headers["Content-Type"] = "application/json"
        if idempotent:
            headers["Idempotency-Key"] = f"py_{uuid.uuid4().hex}"
        return headers

    def _open(self, req: urllib.request.Request, timeout: float) -> Any:
        host = (urllib.parse.urlparse(req.full_url).hostname or "").lower()
        if host in ("127.0.0.1", "localhost", "::1"):
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            return opener.open(req, timeout=timeout)
        return urllib.request.urlopen(req, timeout=timeout)

    def request_json(
        self,
        method: str,
        path: str,
        *,
        query: Optional[Dict[str, Any]] = None,
        body: Optional[Dict[str, Any]] = None,
    ) -> Any:
        url = self._build_url(path, query)
        data = json.dumps(body).encode("utf-8") if body is not None else None
        is_write = method.upper() in ("POST", "PUT", "PATCH")
        req = urllib.request.Request(
            url,
            data=data,
            headers=self._headers(has_body=data is not None, idempotent=is_write),
            method=method.upper(),
        )
        try:
            with self._open(req, timeout=self.timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return json.loads(raw) if raw.strip() else {}
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8", errors="replace")
            payload: Dict[str, Any] = {}
            try:
                parsed = json.loads(raw) if raw.strip() else {}
                if isinstance(parsed, dict):
                    payload = parsed
            except json.JSONDecodeError:
                payload = {}
            err_obj = payload.get("error") if isinstance(payload.get("error"), dict) else payload
            msg = (
                err_obj.get("message")
                or payload.get("detail")
                or raw.strip()
                or f"HTTP {exc.code}"
            )
            code = str(err_obj.get("code") or f"http_{exc.code}")
            raise NiubiGEOError(str(msg), status=exc.code, code=code, details=payload) from exc

    def request_bytes(
        self,
        method: str,
        path: str,
        *,
        query: Optional[Dict[str, Any]] = None,
        accept: str = "*/*",
    ) -> Tuple[bytes, Optional[str]]:
        url = self._build_url(path, query)
        req = urllib.request.Request(
            url,
            headers=self._headers(accept=accept),
            method=method.upper(),
        )
        try:
            with self._open(req, timeout=self.timeout) as resp:
                content = resp.read()
                disp = resp.headers.get("Content-Disposition") or ""
                filename: Optional[str] = None
                if "filename=" in disp:
                    filename = disp.split("filename=", 1)[1].strip().strip('"').strip("'")
                return content, filename
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8", errors="replace")
            raise NiubiGEOError(raw or f"HTTP {exc.code}", status=exc.code) from exc

    def stream_sse(
        self,
        path: str,
        *,
        query: Optional[Dict[str, Any]] = None,
        timeout: float = 300.0,
    ) -> Iterator[Dict[str, Any]]:
        url = self._build_url(path, query)
        req = urllib.request.Request(
            url,
            headers=self._headers(accept="text/event-stream"),
            method="GET",
        )
        try:
            resp = self._open(req, timeout=timeout)
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8", errors="replace")
            raise NiubiGEOError(raw or f"HTTP {exc.code}", status=exc.code) from exc

        with resp:
            event_name = "message"
            event_id: Optional[str] = None
            data_lines: List[str] = []
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").rstrip("\r\n")
                if line == "":
                    if data_lines:
                        raw_data = "\n".join(data_lines)
                        try:
                            parsed: Any = json.loads(raw_data)
                        except json.JSONDecodeError:
                            parsed = raw_data
                        yield {"event": event_name, "id": event_id, "data": parsed}
                    event_name = "message"
                    event_id = None
                    data_lines = []
                    continue
                if line.startswith(":"):
                    continue
                if ":" in line:
                    field, value = line.split(":", 1)
                    if value.startswith(" "):
                        value = value[1:]
                else:
                    field, value = line, ""
                if field == "event":
                    event_name = value or "message"
                elif field == "id":
                    event_id = value
                elif field == "data":
                    data_lines.append(value)

    # ---- Account & Usage ----

    def get_me(self) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/me")

    def get_usage(self) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/usage")

    def get_analytics(self, period: str = "monthly") -> Dict[str, Any]:
        return self.request_json("GET", "/v1/usage/analytics", query={"period": period})

    # ---- Brands, Diagnosis & Competitors ----

    def list_brands(self) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/brands")

    def create_brand(self, target: str) -> Dict[str, Any]:
        t = target.strip()
        if "/" in t and not t.startswith("http") and len(t.split("/")) == 2:
            payload: Dict[str, Any] = {"github_repo": t, "target_type": "github_repo"}
        else:
            payload = {"domain": t.replace("https://", "").replace("http://", "").split("/")[0]}
        return self.request_json("POST", "/v1/brands", body=payload)

    def create_run(
        self,
        brand_id: str,
        *,
        models: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        body: Dict[str, Any] = {"brand_id": brand_id}
        if models:
            body["models"] = models
        return self.request_json("POST", "/v1/runs", body=body)

    def get_run(self, run_id: str) -> Dict[str, Any]:
        return self.request_json("GET", f"/v1/runs/{urllib.parse.quote(run_id, safe='')}")

    def get_report(self, run_id: str) -> Dict[str, Any]:
        return self.request_json("GET", f"/v1/runs/{urllib.parse.quote(run_id, safe='')}/report")

    def diagnose(
        self,
        target: str,
        *,
        models: Optional[List[str]] = None,
        poll_interval: float = 3.0,
        max_wait_seconds: float = 300.0,
    ) -> Dict[str, Any]:
        brand = self.create_brand(target)
        brand_id = brand.get("brand_id") or brand.get("id")
        if not brand_id:
            raise NiubiGEOError("API did not return brand_id", details=brand)
        run = self.create_run(str(brand_id), models=models)
        run_id = run.get("run_id") or run.get("id")
        if not run_id:
            raise NiubiGEOError("API did not return run_id", details=run)
        deadline = time.monotonic() + max_wait_seconds
        while time.monotonic() < deadline:
            state = self.get_run(str(run_id))
            status = str(state.get("status") or "").lower()
            if status in ("completed", "done", "succeeded"):
                return self.get_report(str(run_id))
            if status in ("failed", "error", "cancelled"):
                raise NiubiGEOError(f"Diagnosis run {run_id} ended with status: {status}", details=state)
            time.sleep(poll_interval)
        raise NiubiGEOError(f"Diagnosis run {run_id} timed out after {max_wait_seconds:.0f}s")

    def list_competitors(self, brand_id: Optional[str] = None) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/competitors", query={"brand_id": brand_id})

    def get_competitor_analysis(self, brand_id: str) -> Dict[str, Any]:
        return self.request_json(
            "GET", f"/v1/competitors/{urllib.parse.quote(brand_id, safe='')}/analysis"
        )

    # ---- Find Your Customers (/v1/leads/*) ----

    def discover_leads(
        self,
        query: str,
        *,
        target_countries: Optional[List[str]] = None,
        target_industry: Optional[str] = None,
        brand_domain: Optional[str] = None,
    ) -> Dict[str, Any]:
        body: Dict[str, Any] = {"query": query}
        if target_countries:
            body["target_countries"] = target_countries
        if target_industry:
            body["target_industry"] = target_industry
        if brand_domain:
            body["brand_domain"] = brand_domain
        return self.request_json("POST", "/v1/leads/discover", body=body)

    def get_lead_order(self, order_id: str) -> Dict[str, Any]:
        return self.request_json("GET", f"/v1/leads/orders/{urllib.parse.quote(order_id, safe='')}")

    def unlock_lead_order(
        self,
        order_id: str,
        *,
        tier: str = "standard",
        requested_count: int = 25,
    ) -> Dict[str, Any]:
        return self.request_json(
            "POST",
            f"/v1/leads/orders/{urllib.parse.quote(order_id, safe='')}/unlock",
            body={"tier": tier, "requested_count": requested_count},
        )

    def export_lead_order(self, order_id: str, fmt: str = "xlsx") -> Tuple[bytes, Optional[str]]:
        accept = (
            "text/csv"
            if fmt == "csv"
            else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        return self.request_bytes(
            "GET",
            f"/v1/leads/orders/{urllib.parse.quote(order_id, safe='')}/export",
            query={"format": fmt},
            accept=accept,
        )

    def list_lead_pool(
        self,
        *,
        search: Optional[str] = None,
        country: Optional[str] = None,
        industry: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 100,
    ) -> Dict[str, Any]:
        return self.request_json(
            "GET",
            "/v1/leads/pool",
            query={
                "search": search,
                "country": country,
                "industry": industry,
                "status": status,
                "limit": limit,
            },
        )

    def generate_lead_drafts(
        self,
        lead_item_ids: List[int],
        *,
        seller_pitch: str,
        sender_name: Optional[str] = None,
        locale: str = "en",
    ) -> Dict[str, Any]:
        body: Dict[str, Any] = {
            "lead_item_ids": lead_item_ids,
            "seller_pitch": seller_pitch,
            "locale": locale,
        }
        if sender_name:
            body["sender_name"] = sender_name
        return self.request_json(
            "POST",
            "/v1/leads/drafts/generate",
            body=body,
        )

    def list_lead_campaigns(self) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/leads/campaigns")

    def list_lead_channels(self) -> Dict[str, Any]:
        return self.request_json("GET", "/v1/leads/channels")

    # ---- Hosted GEO Agent ----

    def create_agent_run(
        self,
        goal: str,
        *,
        max_credits: int = 30,
        max_steps: int = 6,
    ) -> Dict[str, Any]:
        return self.request_json(
            "POST",
            "/v1/agent/runs",
            body={"goal": goal, "max_credits": max_credits, "max_steps": max_steps},
        )

    def stream_agent_events(self, agent_run_id: str) -> Iterator[Dict[str, Any]]:
        return self.stream_sse(
            f"/v1/agent/runs/{urllib.parse.quote(agent_run_id, safe='')}/events"
        )
