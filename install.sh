#!/bin/sh
# NiubiGEO standalone binary installer for macOS & Linux
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh
#   curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh -s -- --version v1.0.0

set -eu

REPO="Albert-Weasker/niubigeo"
VERSION="${NIUBIGEO_VERSION:-latest}"
INSTALL_DIR="${NIUBIGEO_INSTALL_DIR:-$HOME/.niubigeo/bin}"

while [ "$#" -gt 0 ]; do
  case "$1" in
    -v|--version)
      shift
      if [ "$#" -eq 0 ]; then
        echo "Error: --version requires a value (e.g. v1.0.0)" >&2
        exit 1
      fi
      VERSION="$1"
      ;;
    --dir)
      shift
      if [ "$#" -eq 0 ]; then
        echo "Error: --dir requires a directory path" >&2
        exit 1
      fi
      INSTALL_DIR="$1"
      ;;
    -h|--help)
      echo "NiubiGEO installer (macOS / Linux)"
      echo "Usage: install.sh [--version v1.0.0] [--dir ~/.niubigeo/bin]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
  shift
done

OS_RAW="$(uname -s)"
ARCH_RAW="$(uname -m)"

case "$OS_RAW" in
  Darwin) OS="darwin" ;;
  Linux)  OS="linux" ;;
  *)
    echo "Unsupported OS: $OS_RAW. For Windows, use install.ps1." >&2
    exit 1
    ;;
esac

case "$ARCH_RAW" in
  arm64|aarch64) ARCH="arm64" ;;
  x86_64|amd64)  ARCH="x64" ;;
  *)
    echo "Unsupported CPU architecture: $ARCH_RAW" >&2
    exit 1
    ;;
esac

# Prefer native arm64 on Apple Silicon running under Rosetta
if [ "$OS" = "darwin" ] && [ "$ARCH" = "x64" ]; then
  if [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then
    ARCH="arm64"
  fi
fi

ASSET="niubigeo-${OS}-${ARCH}"

if [ "$VERSION" = "latest" ]; then
  BASE_URL="https://github.com/${REPO}/releases/latest/download"
else
  case "$VERSION" in
    v*) TAG="$VERSION" ;;
    *)  TAG="v${VERSION}" ;;
  esac
  BASE_URL="https://github.com/${REPO}/releases/download/${TAG}"
fi

DOWNLOAD_URL="${BASE_URL}/${ASSET}"
SUMS_URL="${BASE_URL}/SHA256SUMS"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT INT TERM

download() {
  url="$1"
  out="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --retry 3 "$url" -o "$out"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "$out" "$url"
  else
    echo "Error: curl or wget is required." >&2
    exit 1
  fi
}

echo "Downloading ${ASSET} (${VERSION})..."
download "$DOWNLOAD_URL" "${TMP_DIR}/${ASSET}"
download "$SUMS_URL" "${TMP_DIR}/SHA256SUMS"

EXPECTED_SHA="$(awk -v f="$ASSET" '$2 == f || $2 == "*"f { print $1; exit }' "${TMP_DIR}/SHA256SUMS")"
if [ -z "$EXPECTED_SHA" ]; then
  echo "Error: could not find checksum for ${ASSET} in SHA256SUMS" >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  ACTUAL_SHA="$(sha256sum "${TMP_DIR}/${ASSET}" | awk '{ print $1 }')"
elif command -v shasum >/dev/null 2>&1; then
  ACTUAL_SHA="$(shasum -a 256 "${TMP_DIR}/${ASSET}" | awk '{ print $1 }')"
else
  echo "Error: sha256sum or shasum is required to verify download integrity." >&2
  exit 1
fi

if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
  echo "Error: SHA256 verification failed for ${ASSET}." >&2
  echo "  expected: ${EXPECTED_SHA}" >&2
  echo "  actual:   ${ACTUAL_SHA}" >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR"
DEST="${INSTALL_DIR}/niubigeo"
chmod +x "${TMP_DIR}/${ASSET}"
mv -f "${TMP_DIR}/${ASSET}" "$DEST"

LINKED_PATH=""
case ":$PATH:" in
  *":${INSTALL_DIR}:"*)
    LINKED_PATH="$DEST"
    ;;
  *)
    if [ -d "$HOME/.local/bin" ] && case ":$PATH:" in *":$HOME/.local/bin:"*) true ;; *) false ;; esac; then
      ln -sf "$DEST" "$HOME/.local/bin/niubigeo" && LINKED_PATH="$HOME/.local/bin/niubigeo"
    elif [ -d "/usr/local/bin" ] && [ -w "/usr/local/bin" ]; then
      ln -sf "$DEST" "/usr/local/bin/niubigeo" && LINKED_PATH="/usr/local/bin/niubigeo"
    fi
    ;;
esac

INSTALLED_VER="$("$DEST" --version 2>/dev/null || echo "unknown")"
echo ""
echo "Installed NiubiGEO v${INSTALLED_VER} to ${DEST} (SHA256 verified)"
if [ -n "$LINKED_PATH" ] && [ "$LINKED_PATH" != "$DEST" ]; then
  echo "Linked: ${LINKED_PATH} -> ${DEST}"
fi

if [ -z "$LINKED_PATH" ]; then
  SHELL_NAME="$(basename "${SHELL:-sh}")"
  PROFILE="$HOME/.profile"
  case "$SHELL_NAME" in
    zsh)  PROFILE="$HOME/.zshrc" ;;
    bash) PROFILE="$HOME/.bashrc" ;;
  esac
  echo ""
  echo "Add NiubiGEO to your PATH:"
  echo "  export PATH=\"${INSTALL_DIR}:\$PATH\""
  echo ""
  echo "To persist across sessions:"
  echo "  echo 'export PATH=\"${INSTALL_DIR}:\$PATH\"' >> ${PROFILE} && . ${PROFILE}"
fi

echo ""
echo "Quick start:"
echo "  niubigeo ui                     # Open local static workbench (19 zero-key cases)"
echo "  niubigeo auth set ngk_live_...  # Save API key (https://niubigeo.ai/platform)"
echo "  niubigeo diagnose posthog.com   # Run live multi-AI diagnosis"
