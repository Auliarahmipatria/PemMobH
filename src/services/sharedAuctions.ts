import { File } from "expo-file-system";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";
import type { BidRecord, Product } from "../models/Product";
import { formatBidlyRupiah, parseRupiah } from "./bidlyCatalog";
import type { ApiProduct } from "./productApi";

export type AuctionSource = "bidly" | "api";

export type AuctionRow = {
  id: string;
  source: AuctionSource;
  product_id: number;
  name: string;
  price: number;
  image: string;
  category: string;
  seller: string;
  item_condition: string;
  pickup_location: Product["pickupLocation"] | null;
  bidder_count: number;
  created_at: string;
  ends_at: string;
  last_bid_at: string | null;
  last_bidder_id: string | null;
};

function client() {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  return supabase;
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function auctionKey(source: AuctionSource, id: number) {
  return source + ":" + id;
}

export function auctionToProduct(row: AuctionRow): Product {
  return {
    id: row.product_id,
    name: row.name,
    price: formatBidlyRupiah(row.price),
    image: row.image,
    category: row.category,
    seller: row.seller,
    condition: row.item_condition,
    bidder: row.bidder_count,
    pickupLocation: row.pickup_location ?? undefined,
    endsAt: row.ends_at,
    lastBidderId: row.last_bidder_id ?? undefined,
  };
}

export async function fetchAuctions(source: AuctionSource): Promise<AuctionRow[]> {
  const rows: AuctionRow[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client().from("bidly_auctions")
      .select("*").eq("source", source).order("created_at", { ascending: false })
      .order("product_id", { ascending: true }).range(offset, offset + pageSize - 1);
    fail(error);
    const page = (data ?? []) as AuctionRow[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export async function fetchAuction(source: AuctionSource, id: number): Promise<AuctionRow | null> {
  const { data, error } = await client().from("bidly_auctions")
    .select("*").eq("source", source).eq("product_id", id).maybeSingle();
  fail(error);
  return data as AuctionRow | null;
}

let channelNumber = 0;
export function watchAuctions(
  source: AuctionSource,
  onChange: (id?: number) => void,
  onConnection: (connected: boolean) => void
) {
  const db = client();
  const channel = db.channel("bidly-" + source + "-" + ++channelNumber)
    .on("postgres_changes", {
      event: "*", schema: "public", table: "bidly_auctions", filter: "source=eq." + source,
    }, (payload) => {
      const id = (payload.new as { product_id?: unknown }).product_id;
      onChange(typeof id === "number" ? id : undefined);
    })
    .subscribe((status) => {
      onConnection(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") onChange();
    });
  return () => { void db.removeChannel(channel); };
}

async function uploadListingPhoto(uri: string): Promise<string> {
  if (/^https?:\/\//i.test(uri)) return uri;
  let bytes: ArrayBuffer;
  let contentType: string;
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) throw new Error("Foto tidak dapat dibaca.");
    contentType = response.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    bytes = await response.arrayBuffer();
  } else {
    const file = new File(uri);
    contentType = file.type || "image/jpeg";
    bytes = await file.arrayBuffer();
  }
  const extension = contentType === "image/png" ? "png" :
    contentType === "image/webp" ? "webp" :
    contentType === "image/heic" ? "heic" : "jpg";
  const path = Date.now() + "-" + Math.random().toString(36).slice(2) + "." + extension;
  const bucket = client().storage.from("bidly-listings");
  const { error } = await bucket.upload(path, bytes, { contentType });
  if (error) throw new Error("Foto gagal diunggah ke Storage: " + error.message);
  return bucket.getPublicUrl(path).data.publicUrl;
}

export async function createSharedListing(listing: Omit<Product, "id" | "bidder">): Promise<AuctionRow> {
  const price = parseRupiah(listing.price.replace(/^Rp\s*/i, ""));
  if (price === null) throw new Error("Harga awal tidak valid.");
  const image = await uploadListingPhoto(listing.image);
  const { data, error } = await client().from("bidly_auctions").insert({
    source: "bidly", name: listing.name, price, image,
    category: listing.category, seller: listing.seller, item_condition: listing.condition,
    pickup_location: listing.pickupLocation ?? null,
  }).select("*").single();
  fail(error);
  if (!data) throw new Error("Listing tidak dikembalikan oleh database.");
  return data as AuctionRow;
}

export async function ensureApiAuction(product: ApiProduct, basePrice: number) {
  const { error } = await client().from("bidly_auctions").upsert({
    source: "api", product_id: product.id, name: product.title, price: basePrice,
    image: product.thumbnail, category: product.category, seller: "DummyJSON",
    item_condition: "Demo",
  }, { onConflict: "id", ignoreDuplicates: true });
  fail(error);
}

export async function placeSharedBid(
  source: AuctionSource, id: number, amount: number, bidderId: string
): Promise<AuctionRow> {
  const { data, error } = await client().rpc("place_bidly_bid", {
    p_auction_id: auctionKey(source, id), p_amount: amount, p_bidder_id: bidderId,
  });
  fail(error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("Hasil bid tidak tersedia.");
  return row as AuctionRow;
}

export async function fetchBidHistory(source: AuctionSource, id: number): Promise<BidRecord[]> {
  const { data, error } = await client().from("bidly_bids")
    .select("amount,bidder_id,created_at").eq("auction_id", auctionKey(source, id))
    .order("created_at", { ascending: false }).limit(20);
  fail(error);
  return (data ?? []).map((bid) => ({
    amount: bid.amount, bidderId: bid.bidder_id, createdAt: bid.created_at,
  }));
}
