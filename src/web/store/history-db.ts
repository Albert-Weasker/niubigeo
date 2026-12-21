import { buildSanitizedReport, type SanitizedReportPayload } from "../../sdk/index.js";

export interface CachedHistoryRecord {
  id: string;
  savedAt: string;
  target: string;
  brandName: string;
  sourceMode: "live" | "showcase";
  report: SanitizedReportPayload;
}

const DB_NAME = "niubigeo_workbench_v1";
const STORE_NAME = "reports";
const DB_VERSION = 1;

const memoryFallback = new Map<string, CachedHistoryRecord>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listCachedReports(): Promise<CachedHistoryRecord[]> {
  const db = await openDb();
  if (!db) {
    return [...memoryFallback.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = (req.result as CachedHistoryRecord[]) ?? [];
      rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      resolve(rows);
    };
    req.onerror = () => resolve([]);
  });
}

export async function saveCachedReport(report: SanitizedReportPayload, id?: string): Promise<CachedHistoryRecord> {
  const safe = buildSanitizedReport(report);
  const record: CachedHistoryRecord = {
    id: id || `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    target: safe.target,
    brandName: safe.brandName,
    sourceMode: safe.sourceMode,
    report: safe,
  };
  memoryFallback.set(record.id, record);
  const db = await openDb();
  if (!db) return record;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  return record;
}

export async function deleteCachedReport(id: string): Promise<void> {
  memoryFallback.delete(id);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function clearCachedReports(): Promise<void> {
  memoryFallback.clear();
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function importCachedReportsBackup(jsonText: string): Promise<number> {
  const parsed = JSON.parse(jsonText) as unknown;
  const items = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as Record<string, unknown>).reports)
      ? ((parsed as Record<string, unknown>).reports as unknown[])
      : [];
  let count = 0;
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const reportObj = (obj.report && typeof obj.report === "object" ? obj.report : obj) as SanitizedReportPayload;
    if (!reportObj.target || !reportObj.summary) continue;
    await saveCachedReport(reportObj, typeof obj.id === "string" ? obj.id : undefined);
    count += 1;
  }
  return count;
}
