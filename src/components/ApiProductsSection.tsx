import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from "react-native";

import {
  fetchApiProducts,
  ProductApiError,
  updateApiProduct,
} from "../services/productApi";

import type { ApiProduct } from "../services/productApi";

type Status = "loading" | "success" | "error";

type BidInfo = {
  amount: number;
  bidders: number;
};

const API_URL = "https://dummyjson.com/products";
const LIMIT = 6;
const PAGE_SIZE = 6;
const STORAGE_KEY = "bidly_last_fashion_electronic_ids";

const FASHION_CATEGORIES = [
  "mens-shirts",
  "mens-shoes",
  "mens-watches",
  "womens-dresses",
  "womens-shoes",
  "womens-watches",
  "womens-bags",
  "womens-jewellery",
  "tops",
  "sunglasses"
];

const ELECTRONIC_CATEGORIES = [
  "smartphones",
  "laptops",
  "tablets",
  "mobile-accessories"
];

const ALLOWED_CATEGORIES = [
  ...FASHION_CATEGORIES,
  ...ELECTRONIC_CATEGORIES
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "mens-shirts": ["baju", "kemeja", "kaos", "pria"],
  "mens-shoes": ["sepatu", "sneakers", "pria"],
  "mens-watches": ["jam", "jam tangan", "pria"],
  "womens-dresses": ["dress", "gaun", "baju", "wanita"],
  "womens-shoes": ["sepatu", "heels", "wanita"],
  "womens-watches": ["jam", "jam tangan", "wanita"],
  "womens-bags": ["tas", "handbag", "wanita"],
  "womens-jewellery": ["perhiasan", "kalung", "cincin"],
  "tops": ["baju", "kaos", "atasan"],
  "sunglasses": ["kacamata"],
  "smartphones": ["hp", "handphone", "ponsel", "iphone"],
  "laptops": ["laptop", "komputer", "notebook"],
  "tablets": ["tablet", "ipad"],
  "mobile-accessories": [
    "charger", "casing", "headphone", "earphone",
    "aksesoris hp"
  ]
};

// Kurs simulasi, bukan kurs real-time.
const KURS = 16000;

const toRupiah = (price: number) =>
  Math.round(price * KURS);

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);

const getCategoryLabel = (category: string) =>
  ELECTRONIC_CATEGORIES.includes(category)
    ? "Elektronik"
    : "Fashion";

const getPreviousIds = (): number[] => {
  if (Platform.OS !== "web") return [];

  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is number => typeof id === "number"
        )
      : [];
  } catch {
    return [];
  }
};

const savePreviousIds = (ids: number[]) => {
  if (Platform.OS !== "web") return;

  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids)
    );
  } catch {
    // Penyimpanan tidak tersedia.
  }
};

const shuffleProducts = (products: ApiProduct[]) => {
  const result = [...products];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

const getRandomProducts = (products: ApiProduct[]) => {
  const previousIds = getPreviousIds();

  const fresh = shuffleProducts(
    products.filter(
      product => !previousIds.includes(product.id)
    )
  );

  const selected = fresh.slice(0, LIMIT);

  if (selected.length < LIMIT) {
    const selectedIds = new Set(
      selected.map(product => product.id)
    );

    const remaining = shuffleProducts(
      products.filter(
        product => !selectedIds.has(product.id)
      )
    );

    selected.push(
      ...remaining.slice(0, LIMIT - selected.length)
    );
  }

  return selected;
};

const matchesSearch = (
  product: ApiProduct,
  search: string
) => {
  const keyword = search.trim().toLowerCase();

  if (!keyword) return true;

  const keywords =
    CATEGORY_KEYWORDS[product.category] ?? [];

  return [
    product.title,
    product.category.replace(/-/g, " "),
    getCategoryLabel(product.category),
    ...keywords
  ]
    .join(" ")
    .toLowerCase()
    .includes(keyword);
};

export default function ApiProductsSection() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [status, setStatus] = useState<Status>("loading");
  const [allItems, setAllItems] = useState<ApiProduct[]>([]);
  const [randomItems, setRandomItems] = useState<ApiProduct[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [errorKind, setErrorKind] = useState("");

  // Data bidding untuk produk API.
  const [bids, setBids] = useState<Record<number, BidInfo>>({});
  const [selectedProduct, setSelectedProduct] =
    useState<ApiProduct | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [showBid, setShowBid] = useState(false);
  const [bidSubmitting, setBidSubmitting] = useState(false);
  const [bidError, setBidError] = useState("");

  const controller = useRef<AbortController | null>(null);

  const visibleItems = useMemo(
    () => search.trim()
      ? allItems.filter(item => matchesSearch(item, search))
      : randomItems,
    [allItems, randomItems, search]
  );
  const displayedItems = useMemo(
    () => visibleItems.slice(0, visibleCount),
    [visibleItems, visibleCount]
  );

  const getCurrentPrice = (product: ApiProduct) =>
    bids[product.id]?.amount ?? toRupiah(product.price);

  const getBidderCount = (product: ApiProduct) =>
    bids[product.id]?.bidders ?? 0;

  // Navigasi detail API, bukan detail Live Auction lama.
  

  const openProductDetail = useCallback((product: ApiProduct) => {
    router.push({
      pathname: "/product/[id]",
      params: {
        id: String(product.id),
        source: "api",
        title: product.title,
        price: String(product.price),
        thumbnail: product.thumbnail,
        category: product.category,
      },
    });
  }, []);



  const openBidModal = useCallback((product: ApiProduct) => {
    setSelectedProduct(product);
    setBidAmount("");
    setBidError("");
    setShowBid(true);
  }, []);

  const submitBid = async () => {
    if (!selectedProduct) return;

    // Input rupiah, misalnya 500000 atau 500.000.
    const cleaned = bidAmount.replace(/[^\d]/g, "");
    const amount = Number(cleaned);
    const currentPrice = getCurrentPrice(selectedProduct);

    if (!cleaned || !Number.isSafeInteger(amount) || amount <= currentPrice) {
      Alert.alert(
        "Penawaran Tidak Valid",
        `Masukkan nominal lebih tinggi dari ${formatRupiah(currentPrice)}.`
      );
      return;
    }

    const productId = selectedProduct.id;
    setBidSubmitting(true);
    setBidError("");

    try {
      // PATCH mengirim perubahan bid ke endpoint latihan; DummyJSON tidak menyimpannya permanen.
      await updateApiProduct(productId, { price: amount, currency: "IDR" });

      setBids(previous => {
        const oldBid = previous[productId];

        return {
          ...previous,
          [productId]: {
            amount,
            bidders: (oldBid?.bidders ?? 0) + 1
          }
        };
      });

      setShowBid(false);
      setSelectedProduct(null);
      setBidAmount("");
      Alert.alert(
        "Bid Berhasil",
        `PATCH berhasil. Penawaran ${formatRupiah(amount)} ditampilkan sementara; endpoint demo tidak menyimpan perubahan.`
      );
    } catch (requestError: unknown) {
      setBidError(
        requestError instanceof Error
          ? requestError.message
          : "Bid gagal dikirim. Periksa koneksi lalu coba lagi."
      );
    } finally {
      setBidSubmitting(false);
    }
  };

  const loadProducts = useCallback(() => {
    controller.current?.abort();

    const next = new AbortController();
    controller.current = next;

    setStatus("loading");
    setAllItems([]);
    setRandomItems([]);
    setVisibleCount(PAGE_SIZE);
    setMessage("");
    setErrorKind("");

    fetchApiProducts(next.signal, `${API_URL}?limit=0`)
      .then(products => {
        if (next.signal.aborted) return;

        const allowed = products.filter(product =>
          ALLOWED_CATEGORIES.includes(product.category)
        );

        const random = getRandomProducts(allowed);

        setAllItems(allowed);
        setRandomItems(random);

        savePreviousIds(random.map(product => product.id));
        setStatus("success");
      })
      .catch((error: unknown) => {
        if (next.signal.aborted) return;

        setAllItems([]);
        setRandomItems([]);

        setErrorKind(
          error instanceof ProductApiError
            ? error.kind
            : "unknown"
        );

        setMessage(
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan yang tidak diketahui."
        );

        setStatus("error");
      });
  }, []);

  useEffect(() => {
    loadProducts();

    return () => controller.current?.abort();
  }, [loadProducts]);

  const currentModalPrice = selectedProduct
    ? getCurrentPrice(selectedProduct)
    : 0;

  return (
    <View style={styles.section}>
      <Text style={styles.title}>
        🌐 Produk Fashion & Elektronik
      </Text>

      <Text style={styles.caption}>
        Cari produk, lihat detail, atau ikut penawaran.
        Produk dari DummyJSON ditampilkan secara acak.
      </Text>

      {/* SEARCH */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Cari iPhone, laptop, sepatu, tas..."
          placeholderTextColor="#999"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setVisibleCount(PAGE_SIZE);
          }}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearch("")}
            accessibilityRole="button"
          >
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* LOADING */}
      {status === "loading" && (
        <View style={styles.feedback}>
          <ActivityIndicator size="large" color="#ff6b00" />
          <Text style={styles.feedbackText}>
            Memuat katalog Fashion & Elektronik...
          </Text>
        </View>
      )}

      {/* ERROR / OFFLINE */}
      {status === "error" && (
        <View style={styles.feedback}>
          <Text style={styles.errorTitle}>
            {errorKind === "network"
              ? "📡 Koneksi bermasalah / Offline"
              : "⚠️ Gagal Memuat Produk"}
          </Text>

          <Text style={styles.feedbackText}>
            {message}
          </Text>

          <TouchableOpacity
            style={styles.retry}
            onPress={loadProducts}
          >
            <Text style={styles.retryText}>↻ Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* HASIL PRODUK */}
      {status === "success" && (
        <View>
          {search.trim() !== "" && (
            <Text style={styles.resultCount}>
              {visibleItems.length} produk ditemukan
            </Text>
          )}

          {visibleItems.length === 0 && (
            <View style={styles.feedback}>
              <Text style={styles.feedbackText}>
                {allItems.length === 0
                  ? "Belum ada produk Fashion atau Elektronik."
                  : `Produk "${search}" tidak ditemukan.`}
              </Text>

              {search.trim() !== "" && (
                <TouchableOpacity
                  style={styles.retry}
                  onPress={() => setSearch("")}
                >
                  <Text style={styles.retryText}>
                    Hapus Pencarian
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* GRID KARTU PRODUK */}
          <View style={styles.productGrid}>
            {displayedItems.map(item => (
              <ApiProductCard
                key={item.id}
                product={item}
                width={isDesktop ? "32%" : "100%"}
                currentPrice={getCurrentPrice(item)}
                bidderCount={getBidderCount(item)}
                onOpenProductDetail={openProductDetail}
                onOpenBidModal={openBidModal}
              />
            ))}
          </View>

          {displayedItems.length < visibleItems.length ? (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.loadMore}
              onPress={() => setVisibleCount(current => current + PAGE_SIZE)}
            >
              <Text style={styles.loadMoreText}>
                Tampilkan {Math.min(PAGE_SIZE, visibleItems.length - displayedItems.length)} produk lagi
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* REFRESH */}
          <TouchableOpacity
            style={styles.refresh}
            onPress={loadProducts}
          >
            <Text style={styles.refreshText}>
              ↻ Muat Ulang Data API
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* MODAL BID */}
      <Modal
        visible={showBid}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (bidSubmitting) return;
          setShowBid(false);
          setBidError("");
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>
                🔥 Ajukan Penawaran
              </Text>

              <Text style={styles.modalProduct}>
                {selectedProduct?.title}
              </Text>

              <Text style={styles.modalLabel}>
                Harga / bid tertinggi saat ini:
              </Text>

              <Text style={styles.modalPrice}>
                {formatRupiah(currentModalPrice)}
              </Text>

              <Text style={styles.modalLabel}>
                Masukkan penawaran baru (Rp)
              </Text>

              <TextInput
                style={styles.bidInput}
                placeholder="Contoh: 500000"
                keyboardType="numeric"
                value={bidAmount}
                onChangeText={setBidAmount}
                editable={!bidSubmitting}
              />

              {bidError ? <Text style={styles.modalError}>{bidError}</Text> : null}

              <TouchableOpacity
                style={[styles.bidButton, bidSubmitting && styles.disabledButton]}
                disabled={bidSubmitting}
                onPress={submitBid}
              >
                {bidSubmitting ? <ActivityIndicator size="small" color="#fff" /> : null}
                <Text style={styles.buttonText}>{bidSubmitting ? "MENGIRIM BID..." : "KONFIRMASI BID"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={bidSubmitting}
                style={styles.cancelButton}
                onPress={() => {
                  setShowBid(false);
                  setSelectedProduct(null);
                  setBidAmount("");
                  setBidError("");
                }}
              >
                <Text style={styles.cancelText}>
                  BATAL
                </Text>
              </TouchableOpacity>

              <Text style={styles.modalNote}>
                Bid dikirim dengan PATCH ke DummyJSON untuk latihan. Responsnya simulasi dan tidak tersimpan permanen.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

type ApiProductCardProps = {
  product: ApiProduct;
  width: "32%" | "100%";
  currentPrice: number;
  bidderCount: number;
  onOpenProductDetail: (product: ApiProduct) => void;
  onOpenBidModal: (product: ApiProduct) => void;
};

const ApiProductCard = memo(function ApiProductCard({
  product,
  width,
  currentPrice,
  bidderCount,
  onOpenProductDetail,
  onOpenBidModal,
}: ApiProductCardProps) {
  return (
    <View style={[styles.card, { width }]}>
      <TouchableOpacity
        onPress={() => onOpenProductDetail(product)}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: product.thumbnail }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.productName} numberOfLines={2}>
          {product.title}
        </Text>
      </TouchableOpacity>

      <Text style={styles.verified}>⭐ Seller Verified</Text>
      <Text style={styles.price}>{formatRupiah(currentPrice)}</Text>
      <Text style={styles.bidder}>👥 {bidderCount} Bidder</Text>

      <TouchableOpacity
        style={styles.detailButton}
        onPress={() => onOpenProductDetail(product)}
      >
        <Text style={styles.buttonText}>LIHAT DETAIL</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.bidButton}
        onPress={() => onOpenBidModal(product)}
      >
        <Text style={styles.buttonText}>BID SEKARANG</Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 28,
    marginBottom: 36
  },
  title: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#222"
  },
  caption: {
    color: "#666",
    marginTop: 6,
    marginBottom: 12
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 15,
    paddingHorizontal: 15,
    marginTop: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#eee"
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 10
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: "#222"
  },
  clearText: {
    fontSize: 18,
    color: "#999",
    padding: 8
  },
  resultCount: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8
  },
  feedback: {
    backgroundColor: "white",
    padding: 24,
    borderRadius: 20,
    alignItems: "center",
    marginTop: 10
  },
  feedbackText: {
    color: "#666",
    marginTop: 8,
    textAlign: "center"
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#b42318",
    textAlign: "center"
  },
  retry: {
    backgroundColor: "#ff6b00",
    paddingVertical: 12,
    paddingHorizontal: 25,
    borderRadius: 24,
    marginTop: 16
  },
  retryText: {
    color: "white",
    fontWeight: "bold"
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 10
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 14,
    marginBottom: 14
  },
  imageContainer: {
    width: "100%",
    height: 190,
    backgroundColor: "#f7f8fc",
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 12
  },
  image: {
    width: "100%",
    height: "100%"
  },
  productName: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#222",
    minHeight: 44
  },
  verified: {
    fontSize: 14,
    color: "#444",
    marginTop: 3
  },
  price: {
    color: "#ff6b00",
    fontWeight: "bold",
    fontSize: 18,
    marginTop: 9
  },
  bidder: {
    fontSize: 14,
    color: "#444",
    marginTop: 10,
    marginBottom: 14
  },
  detailButton: {
    backgroundColor: "#333",
    padding: 13,
    borderRadius: 25,
    alignItems: "center",
    marginBottom: 10
  },
  bidButton: {
    backgroundColor: "#ff6b00",
    padding: 13,
    borderRadius: 25,
    alignItems: "center"
  },
  disabledButton: { opacity: 0.6 },
  buttonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 13
  },
  refresh: {
    padding: 16,
    alignItems: "center"
  },
  refreshText: {
    color: "#ff6b00",
    fontWeight: "bold"
  },
  loadMore: {
    alignItems: "center",
    backgroundColor: "#fff7f0",
    borderColor: "#ffd5b5",
    borderRadius: 24,
    borderWidth: 1,
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  loadMoreText: {
    color: "#d95600",
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20
  },
  modalCard: {
    backgroundColor: "white",
    borderRadius: 22,
    padding: 24,
    width: "100%",
    maxWidth: 430,
    maxHeight: "90%"
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 12
  },
  modalProduct: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 15
  },
  modalLabel: {
    color: "#666",
    marginTop: 12,
    marginBottom: 8
  },
  modalPrice: {
    color: "#ff6b00",
    fontSize: 22,
    fontWeight: "bold"
  },
  bidInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 20
  },
  modalError: {
    color: "#b42318",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  cancelButton: {
    alignItems: "center",
    padding: 14,
    marginTop: 10
  },
  cancelText: {
    color: "#666",
    fontWeight: "bold"
  },
  modalNote: {
    fontSize: 12,
    color: "#888",
    textAlign: "center",
    marginTop: 12
  }
});
