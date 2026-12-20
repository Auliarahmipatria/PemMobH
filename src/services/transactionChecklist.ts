import AsyncStorage from "@react-native-async-storage/async-storage";

export type TransactionTask = {
  id: string;
  title: string;
  completed: boolean;
};

const STORAGE_KEY_PREFIX = "@bidly/transaction-checklist/";

const DEFAULT_TASKS: TransactionTask[] = [
  {
    id: "check-item-details",
    title: "Periksa deskripsi dan kondisi barang",
    completed: false,
  },
  {
    id: "set-bid-limit",
    title: "Tentukan batas maksimal penawaran",
    completed: false,
  },
  {
    id: "confirm-pickup",
    title: "Konfirmasi lokasi dan cara pengambilan",
    completed: false,
  },
];

const getStorageKey = (productKey: string) =>
  `${STORAGE_KEY_PREFIX}${productKey}`;

const isTransactionTask = (value: unknown): value is TransactionTask => {
  if (!value || typeof value !== "object") return false;

  const task = value as Partial<TransactionTask>;
  return (
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    typeof task.completed === "boolean"
  );
};

export async function getTransactionChecklist(
  productKey: string
): Promise<TransactionTask[]> {
  const stored = await AsyncStorage.getItem(getStorageKey(productKey));
  if (stored === null) return DEFAULT_TASKS.map((task) => ({ ...task }));

  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    throw new Error("Checklist tersimpan tidak dapat dibaca.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Format checklist tersimpan tidak sesuai.");
  }

  return parsed.filter(isTransactionTask);
}

export async function saveTransactionChecklist(
  productKey: string,
  tasks: TransactionTask[]
): Promise<void> {
  await AsyncStorage.setItem(getStorageKey(productKey), JSON.stringify(tasks));
}
