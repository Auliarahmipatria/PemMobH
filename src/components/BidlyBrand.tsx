import { Image, StyleSheet, Text, View } from 'react-native';

export default function BidlyBrand({ compact = false }: { compact?: boolean }) {
  const size = compact ? 40 : 54;

  return (
    <View
      accessible
      accessibilityLabel="Bidly"
      accessibilityRole="image"
      style={[styles.brand, compact && styles.compact]}
    >
      <Image
        source={require('../../assets/images/bidly-icon.png')}
        style={{ width: size, height: size, borderRadius: size * 0.22 }}
        resizeMode="contain"
      />
      <Text style={[styles.name, compact && styles.compactName]}>Bidly</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 30,
  },
  compact: {
    justifyContent: 'flex-start',
    marginBottom: 0,
  },
  name: {
    color: '#ff6b00',
    fontSize: 35,
    fontWeight: 'bold',
  },
  compactName: {
    fontSize: 27,
  },
});
