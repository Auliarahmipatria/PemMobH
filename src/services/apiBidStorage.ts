import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "@bidly/api-bids/v1";

export type ApiBidRecord = { amount: number; bidderIds: string[] };
export type ApiBidRecords = Record<number, ApiBidRecord>;

let bidQueue: Promise<unknown> = Promise.resolve();

export async function loadApiBids(): Promise<ApiBidRecords> {
  const stored = await AsyncStorage.getItem(KEY);
  if (stored === null) return {};
  const parsed: unknown = JSON.parse(stored);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Riwayat bid katalog tidak dapat dibaca.");
  }
  for (const [id, value] of Object.entries(parsed)) {
    const record = value as Partial<ApiBidRecord> | null;
    if (!/^\d+$/.test(id) || !record || !Number.isSafeInteger(record.amount) ||
      (record.amount ?? 0) <= 0 || !Array.isArray(record.bidderIds) ||
      !record.bidderIds.every((bidder) => typeof bidder === "string")) {
      throw new Error("Riwayat bid katalog tidak dapat dibaca.");
    }
  }
  return parsed as ApiBidRecords;
}

export function saveApiBid(
  productId: number, amount: number, basePrice: number, bidderId: string
): Promise<ApiBidRecords> {
  const operation = bidQueue.then(async () => {
    const records = await loadApiBids();
    const previous = records[productId];
    if (!bidderId || !Number.isSafeInteger(amount) || amount <= (previous?.amount ?? basePrice)) {
      throw new Error("Nominal bid harus lebih tinggi dari harga saat ini.");
    }
    const next = {
      ...records,
      [productId]: { amount, bidderIds: [...new Set([...(previous?.bidderIds ?? []), bidderId])] },
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next;
  });
  bidQueue = operation.then(() => undefined, () => undefined);
  return operation;
}
