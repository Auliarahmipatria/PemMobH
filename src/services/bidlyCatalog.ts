import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Product } from "../models/Product";

const CATALOG_KEY = "@bidly/catalog/v1";

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    name: "Vintage Denim Jacket",
    category: "Fashion",
    seller: "Seller Verified",
    condition: "Good",
    price: "Rp275.000",
    bidder: 0,
    image: "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3",
  },
  {
    id: 2,
    name: "iPhone Second",
    category: "Electronics",
    seller: "Seller Verified",
    condition: "Used",
    price: "Rp2.500.000",
    bidder: 0,
    image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9",
  },
  {
    id: 3,
    name: "Sneakers Limited",
    category: "Footwear",
    seller: "Seller Verified",
    condition: "Like New",
    price: "Rp450.000",
    bidder: 0,
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff",
  },
];

let catalogQueue: Promise<unknown> = Promise.resolve();

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Product>;
  return Number.isSafeInteger(item.id) && typeof item.name === "string" &&
    typeof item.price === "string" && typeof item.image === "string" &&
    typeof item.category === "string" && typeof item.seller === "string" &&
    typeof item.condition === "string" && Number.isSafeInteger(item.bidder) &&
    (item.bidder ?? -1) >= 0 && (item.bidHistory === undefined ||
      (Array.isArray(item.bidHistory) && item.bidHistory.every((bid) =>
        bid && Number.isSafeInteger(bid.amount) && bid.amount > 0 &&
        typeof bid.createdAt === "string" && typeof bid.bidderId === "string")));
}

export function parseRupiah(value: string): number | null {
  const input = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:[.,]\d{3})+)$/.test(input)) return null;
  const amount = Number(input.replace(/[.,]/g, ""));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatBidlyRupiah(amount: number) {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

export async function loadBidlyCatalog(): Promise<Product[]> {
  const stored = await AsyncStorage.getItem(CATALOG_KEY);
  if (stored === null) return INITIAL_PRODUCTS.map((product) => ({ ...product }));
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(isProduct)) {
    throw new Error("Katalog tersimpan tidak dapat dibaca.");
  }
  return parsed;
}

function updateCatalog(update: (products: Product[]) => Product[]): Promise<Product[]> {
  const operation = catalogQueue.then(async () => {
    const products = update(await loadBidlyCatalog());
    await AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(products));
    return products;
  });
  catalogQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

export function saveBidlyListing(product: Product): Promise<Product[]> {
  return updateCatalog((products) => [product, ...products]);
}

export function saveBidlyBid(productId: number, amount: number, bidderId: string): Promise<Product[]> {
  return updateCatalog((products) => {
    const product = products.find((item) => item.id === productId);
    if (!product) throw new Error("Produk tidak ditemukan.");
    const currentPrice = parseRupiah(product.price.replace(/^Rp\s*/i, ""));
    if (!Number.isSafeInteger(amount) || currentPrice === null || amount <= currentPrice) {
      throw new Error("Nominal bid harus lebih tinggi dari harga saat ini.");
    }
    if (!bidderId) throw new Error("Sesi pengguna belum tersedia.");
    const history = product.bidHistory ?? [];
    const alreadyBid = history.some((bid) => bid.bidderId === bidderId);
    const bid = { amount, bidderId, createdAt: new Date().toISOString() };
    return products.map((item) => item.id === productId
      ? {
          ...item,
          price: formatBidlyRupiah(amount),
          bidder: item.bidder + (alreadyBid ? 0 : 1),
          bidHistory: [...history, bid],
        }
      : item);
  });
}
