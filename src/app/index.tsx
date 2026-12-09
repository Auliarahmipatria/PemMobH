import { router } from "expo-router";
import { useEffect, useState } from "react";
import ApiProductsSection from "../components/ApiProductsSection";
import CreateListingModal from "../components/CreateListingModal";
import PushNotificationCard from "../components/PushNotificationCard";
import type { Product } from "../models/Product";
import {
  authenticateBiometric,
  clearBiometric,
  getBiometricLabel,
  getSavedBiometricEmail,
  isBiometricAvailable,
  saveBiometricEmail
} from "../services/biometric";

import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions
} from "react-native";

export default function Index() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [page, setPage] = useState("login");

  // useEffect dijalankan setiap kali halaman internal berubah.
  useEffect(() => {
    console.log("Halaman aktif:", page);
  }, [page]);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showBid, setShowBid] = useState(false);
  const [showCreateListing, setShowCreateListing] = useState(false);
  const [bidAmount, setBidAmount] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Biometrik: sensor tersedia?, label sensor, dan email yang sudah diaktifkan.
  const [biometricReady, setBiometricReady] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("Biometrik");
  const [biometricEmail, setBiometricEmail] = useState<string | null>(null);

  // Cek sensor + data biometrik tersimpan saat aplikasi dibuka.
  useEffect(() => {
    (async () => {
      const ready = await isBiometricAvailable();
      setBiometricReady(ready);
      if (!ready) return;
      setBiometricLabel(await getBiometricLabel());
      setBiometricEmail(await getSavedBiometricEmail());
    })();
  }, []);

  // Login cepat memakai sensor (hanya jika sudah pernah diaktifkan).
  const loginWithBiometric = async () => {
    const ok = await authenticateBiometric("Login ke Bidly");
    if (!ok) {
      Alert.alert("Login Gagal", "Verifikasi biometrik dibatalkan atau gagal");
      return;
    }
    setEmail(biometricEmail ?? "");
    setPage("dashboard");
  };

  // Tawarkan aktivasi biometrik setelah login password berhasil.
  const offerBiometric = (loginEmail: string) => {
    if (!biometricReady || biometricEmail === loginEmail) return;

    Alert.alert(
      "Aktifkan " + biometricLabel + "?",
      "Login berikutnya cukup pakai " + biometricLabel.toLowerCase() + ".",
      [
        { text: "Nanti", style: "cancel" },
        {
          text: "Aktifkan",
          onPress: async () => {
            const ok = await authenticateBiometric("Konfirmasi untuk mengaktifkan");
            if (!ok) return;
            await saveBiometricEmail(loginEmail);
            setBiometricEmail(loginEmail);
          }
        }
      ]
    );
  };

  const addBidder = () => {
    setProducts(prevProducts =>
      prevProducts.map(product =>
        product.id === selectedProduct?.id
          ? {
              ...product,
              bidder: product.bidder + 1
            }
          : product
      )
    );
  };

  const addListing = (listing: Omit<Product, "id" | "bidder">) => {
    const newProduct: Product = {
      ...listing,
      id: Date.now(),
      bidder: 0,
    };
    setProducts(currentProducts => [newProduct, ...currentProducts]);
    setShowCreateListing(false);
    Alert.alert("Barang diterbitkan", "Barang baru sudah ditambahkan ke daftar lelang.");
  };

  const [products, setProducts] = useState<Product[]>([
    {
      id: 1,
      name: "Vintage Denim Jacket",
      category: "Fashion",
      seller: "Seller Verified",
      condition: "Good",
      price: "Rp275.000",
      bidder: 0,
      image: "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3"
    },
    {
      id: 2,
      name: "iPhone Second",
      category: "Electronics",
      seller: "Seller Verified",
      condition: "Used",
      price: "Rp2.500.000",
      bidder: 0,
      image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9"
    },
    {
      id: 3,
      name: "Sneakers Limited",
      category: "Footwear",
      seller: "Seller Verified",
      condition: "Like New",
      price: "Rp450.000",
      bidder: 0,
      image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff"
    }
  ]);

  // LOGIN PAGE
  if (page === "login") {
    return (
      <View style={styles.center}>
        <Text style={styles.logo}>🔥 Bidly</Text>
        <Text style={styles.title}>Login Account</Text>

        <TextInput
          placeholder="Email"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          placeholder="Password"
          secureTextEntry
          style={styles.input}
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={() => {
            if (email.trim() === "" || password.trim() === "") {
              Alert.alert("Login Gagal", "Email dan password wajib diisi");
              return;
            }

            offerBiometric(email.trim());
            setPage("dashboard");
          }}
        >
          <Text style={styles.buttonText}>LOGIN</Text>
        </TouchableOpacity>

        {/* Tombol login sensor: muncul jika perangkat mendukung dan sudah diaktifkan */}
        {biometricReady && biometricEmail && (
          <TouchableOpacity
            style={styles.biometricButton}
            onPress={loginWithBiometric}
          >
            <Text style={styles.biometricText}>
              🔐 Login dengan {biometricLabel}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={() => setPage("register")}>
          <Text style={styles.link}>Belum punya akun? Daftar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // REGISTER PAGE
  if (page === "register") {
    return (
      <View style={styles.center}>
        <Text style={styles.logo}>🔥 Bidly</Text>
        <Text style={styles.title}>Buat Akun Baru</Text>

        <TextInput
          placeholder="Nama Lengkap"
          style={styles.input}
          onChangeText={setUsername}
        />

        <TextInput
          placeholder="Email"
          style={styles.input}
        />

        <TextInput
          placeholder="Password"
          secureTextEntry
          style={styles.input}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={() => setPage("login")}
        >
          <Text style={styles.buttonText}>DAFTAR</Text>
        </TouchableOpacity>

        <Text
          style={styles.link}
          onPress={() => setPage("login")}
        >
          Sudah punya akun? Login
        </Text>
      </View>
    );
  }

  // DASHBOARD
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logo}>🔥 Bidly</Text>

        <View>
          <Text>👤 {username || "User"}</Text>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => {
              setEmail("");
              setPassword("");
              setPage("login");
            }}
          >
            <Text style={styles.logoutText}>LOGOUT</Text>
          </TouchableOpacity>

          {biometricEmail && (
            <TouchableOpacity
              onPress={async () => {
                await clearBiometric();
                setBiometricEmail(null);
                Alert.alert("Biometrik Dinonaktifkan", "Login kembali memakai password");
              }}
            >
              <Text style={styles.link}>Nonaktifkan {biometricLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroTitle}>
          Selamat Datang di Bidly
        </Text>

        <Text style={styles.desc}>
          Marketplace preloved dengan sistem
          lelang real-time.
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => setShowCreateListing(true)}
        >
          <Text style={styles.buttonText}>JUAL BARANG</Text>
        </TouchableOpacity>
      </View>

      <PushNotificationCard
        userEmail={email}
        demoProduct={products[0]}
      />

      <Text style={styles.section}>🔥 Live Auction</Text>

      {/* GRID PRODUK: 3 KOLOM DI LAPTOP */}
      <View style={styles.productGrid}>
        {products.map((item, index) => (
          <View
            style={[
              styles.card,
              { width: isDesktop ? "32%" : "100%" }
            ]}
            key={item.id}
          >
            <Image
              source={{ uri: item.image }}
              style={styles.image}
            />

            <Text style={styles.product}>{item.name}</Text>
            <Text>⭐ {item.seller}</Text>
            <Text style={styles.price}>{item.price}</Text>
            <Text>👥 {item.bidder} Bidder</Text>

            <TouchableOpacity
              style={[
                styles.button,
                { backgroundColor: "#333", marginBottom: 5 }
              ]}
              onPress={() =>
                router.push({
                  pathname: "/product/[id]",
                params: {
                  id: String(item.id),
                  name: item.name,
                  price: item.price,
                  image: item.image,
                  category: item.category,
                  seller: item.seller,
                  condition: item.condition,
                  bidder: String(item.bidder),
                }
                })
              }
            >
              <Text style={styles.buttonText}>LIHAT DETAIL</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.button}
              onPress={() => {
                setSelectedProduct(item);
                setShowBid(true);
              }}
            >
              <Text style={styles.buttonText}>BID SEKARANG</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <CreateListingModal
        visible={showCreateListing}
        sellerName={username.trim() || email.split("@")[0] || "User"}
        draftOwnerId={email.trim().toLowerCase() || username.trim().toLowerCase() || "guest"}
        onClose={() => setShowCreateListing(false)}
        onSubmit={addListing}
      />

      {/* Modul 3: fitur API tetap dipertahankan */}
      <ApiProductsSection />

      <Modal
        visible={showBid}
        transparent={true}
        animationType="slide"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalBox}>
            <Text style={styles.title}>Ajukan Bid</Text>

            <Text style={{ marginBottom: 15 }}>
              {selectedProduct?.name}
            </Text>

            <TextInput
              placeholder="Masukkan nominal bid"
              keyboardType="numeric"
              style={styles.input}
              value={bidAmount}
              onChangeText={setBidAmount}
            />

            <TouchableOpacity
              style={styles.button}
              onPress={async () => {
                if (bidAmount === "") {
                  Alert.alert("Bid Gagal", "Nominal bid belum diisi");
                  return;
                }

                // Konfirmasi sensor sebelum bid dikirim (jika biometrik aktif).
                if (biometricReady && biometricEmail) {
                  const ok = await authenticateBiometric("Konfirmasi bid kamu");
                  if (!ok) {
                    Alert.alert("Bid Dibatalkan", "Verifikasi biometrik gagal");
                    return;
                  }
                }

                addBidder();

                Alert.alert("Berhasil", "Bid berhasil diajukan");

                setBidAmount("");
                setShowBid(false);
              }}
            >
              <Text style={styles.buttonText}>AJUKAN BID</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShowBid(false)}>
              <Text style={styles.link}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20
  },

  modalBox: {
    backgroundColor: "white",
    padding: 25,
    borderRadius: 25
  },

  logoutButton: {
    backgroundColor: "#ff3b30",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginTop: 10,
    alignItems: "center"
  },

  biometricButton: {
    borderWidth: 2,
    borderColor: "#ff6b00",
    padding: 15,
    borderRadius: 25,
    alignItems: "center",
    marginTop: 12
  },

  biometricText: {
    color: "#ff6b00",
    fontWeight: "bold",
    fontSize: 13
  },

  logoutText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 12
  },

  center: {
    flex: 1,
    backgroundColor: "#f7f8fc",
    justifyContent: "center",
    padding: 25
  },

  logo: {
    fontSize: 35,
    fontWeight: "bold",
    color: "#ff6b00",
    textAlign: "center",
    marginBottom: 30
  },

  title: {
    fontSize: 25,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 25
  },

  input: {
    backgroundColor: "white",
    padding: 15,
    borderRadius: 15,
    marginBottom: 15
  },

  button: {
    backgroundColor: "#ff6b00",
    padding: 15,
    borderRadius: 25,
    alignItems: "center",
    marginTop: 10
  },

  buttonText: {
    color: "white",
    fontWeight: "bold",
    textAlign: "center",
    fontSize: 12
  },

  link: {
    textAlign: "center",
    color: "#ff6b00",
    marginTop: 20
  },

  container: {
    flex: 1,
    backgroundColor: "#f7f8fc",
    padding: 20
  },

  header: {
    marginTop: 50,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },

  hero: {
    backgroundColor: "#fff0e5",
    padding: 25,
    borderRadius: 25,
    marginTop: 25
  },

  heroTitle: {
    fontSize: 25,
    fontWeight: "bold"
  },

  desc: {
    marginTop: 15,
    color: "#666"
  },

  section: {
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 30
  },

  // LAYOUT GRID PRODUK
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 10
  },

  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 12,
    marginTop: 15
  },

  image: {
    width: "100%",
    height: 160,
    borderRadius: 15,
    resizeMode: "cover"
  },

  product: {
    fontSize: 17,
    fontWeight: "bold",
    marginTop: 12
  },

  price: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ff6b00",
    marginVertical: 10
  }
});
