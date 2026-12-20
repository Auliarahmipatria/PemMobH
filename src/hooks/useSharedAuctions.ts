import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { fetchAuction, fetchAuctions, watchAuctions, type AuctionRow, type AuctionSource } from "../services/sharedAuctions";

export function useSharedAuctions(source: AuctionSource, enabled = true) {
  const [rows, setRows] = useState<AuctionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const applyRow = useCallback((row: AuctionRow) => {
    if (row.source !== source) return;
    setRows((current) => {
      const previous = current.find((item) => item.id === row.id);
      if (previous?.last_bid_at && (!row.last_bid_at ||
        Date.parse(previous.last_bid_at) > Date.parse(row.last_bid_at))) return current;
      return previous
        ? current.map((item) => item.id === row.id ? row : item)
        : [row, ...current];
    });
  }, [source]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let request = 0;
    setLoading(true);
    setError("");
    setConnected(false);
    const refresh = async () => {
      const current = ++request;
      try {
        const result = await fetchAuctions(source);
        if (active && current === request) {
          setRows((previous) => result.map((row) => {
            const currentRow = previous.find((item) => item.id === row.id);
            return currentRow?.last_bid_at && (!row.last_bid_at ||
              Date.parse(currentRow.last_bid_at) > Date.parse(row.last_bid_at)) ? currentRow : row;
          }));
          setError("");
        }
      } catch (cause: unknown) {
        if (active && current === request) {
          setError(cause instanceof Error ? cause.message : "Lelang gagal dimuat.");
        }
      } finally {
        if (active && current === request) setLoading(false);
      }
    };
    void refresh();
    let stop = () => {};
    try {
      stop = watchAuctions(source, (id) => {
        if (!active) return;
        if (id === undefined) { void refresh(); return; }
        void fetchAuction(source, id).then((row) => {
          if (active && row) applyRow(row);
        }).catch(() => { if (active) void refresh(); });
      }, (value) => {
        if (active) setConnected(value);
      });
    } catch {
      setConnected(false);
    }
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active" && active) void refresh();
    });
    return () => {
      active = false;
      stop();
      appState.remove();
    };
  }, [source, revision, enabled, applyRow]);

  return { rows, loading, error, connected, reload, applyRow };
}
