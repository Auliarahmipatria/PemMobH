import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

export async function saveListingPhoto(uri: string, listingId: number): Promise<string> {
  if (Platform.OS === "web") {
    if (uri.startsWith("data:")) return uri;
    const response = await fetch(uri);
    if (!response.ok) throw new Error("Foto tidak dapat disimpan.");
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Foto tidak dapat dibaca."));
      reader.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
      reader.readAsDataURL(blob);
    });
  }

  if (!FileSystem.documentDirectory) throw new Error("Penyimpanan foto tidak tersedia.");
  const extension = uri.split("?")[0].match(/\.(jpe?g|png|webp|heic|heif)$/i)?.[1] ?? "jpg";
  const destination = `${FileSystem.documentDirectory}bidly-listing-${listingId}.${extension}`;
  await FileSystem.copyAsync({ from: uri, to: destination });
  return destination;
}
