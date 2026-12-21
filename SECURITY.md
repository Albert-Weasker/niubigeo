# Security Policy

## Architecture & Credential Handling (`v1.0.0`)

NiubiGEO `v1.0.0` is a zero-backend static web client and local CLI:

- **Web Workbench**: Runs entirely in your browser and sends requests directly to `https://api.niubigeo.ai/v1` (or your configured custom base URL). Your `ngk_live_...` key is stored only in browser `localStorage` or optional session-only memory and is never sent to any third-party proxy.
- **CLI**: Saves credentials to `~/.config/niubigeo/config.json` with mode `0600` (owner read/write only) or reads `NIUBIGEO_API_KEY` from the environment.
- **Exports**: Offline `.html`, `.md`, `.csv`, and `.json` exports run through a strict allowlist sanitizer that strips internal cost fields, prompts, and redacts any `ngk_live_...` / `Bearer` tokens.

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories at:
https://github.com/Albert-Weasker/niubigeo/security/advisories/new

Do not open public issues containing live API keys or exploitable details.
