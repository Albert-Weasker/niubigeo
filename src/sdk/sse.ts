import type { SseEvent } from "./types.js";

/**
 * Cross-platform zero-dependency SSE parser built on standard Fetch + ReadableStream.
 * Supports Bearer auth headers (unlike browser EventSource) and AbortSignal cancellation.
 */
export async function* parseSseStream<T = Record<string, unknown>>(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal
): AsyncGenerator<SseEvent<T>, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let eventName = "message";
  let eventId: string | undefined;
  let dataLines: string[] = [];

  const flushEvent = (): SseEvent<T> | null => {
    if (dataLines.length === 0) {
      eventName = "message";
      eventId = undefined;
      return null;
    }
    const rawData = dataLines.join("\n");
    const name = eventName || "message";
    const id = eventId;
    eventName = "message";
    eventId = undefined;
    dataLines = [];

    let parsed: unknown = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = { raw: rawData };
    }
    return {
      event: name,
      data: parsed as T,
      ...(id ? { id } : {}),
    };
  };

  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  if (signal) {
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  }

  try {
    while (true) {
      if (signal?.aborted) {
        break;
      }
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line === "") {
          const ev = flushEvent();
          if (ev) yield ev;
          continue;
        }
        if (line.startsWith(":")) {
          continue;
        }
        const colonIdx = line.indexOf(":");
        const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
        let val = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
        if (val.startsWith(" ")) {
          val = val.slice(1);
        }
        if (field === "event") {
          eventName = val;
        } else if (field === "data") {
          dataLines.push(val);
        } else if (field === "id") {
          eventId = val;
        }
      }
    }

    if (buffer.length > 0) {
      if (buffer.startsWith("data:")) {
        let val = buffer.slice(5);
        if (val.startsWith(" ")) val = val.slice(1);
        dataLines.push(val);
      }
    }
    const tail = flushEvent();
    if (tail) {
      yield tail;
    }
  } finally {
    signal?.removeEventListener("abort", onAbort);
    try {
      reader.releaseLock();
    } catch {
      // ignore release errors
    }
  }
}
