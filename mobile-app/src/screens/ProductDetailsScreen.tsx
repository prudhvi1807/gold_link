import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMobileAuth } from '../context/AuthContext';
import { formatINR, formatPurityLabel, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Product } from '../types';

type Props = NativeStackScreenProps<any, 'ProductDetails'>;
const { width } = Dimensions.get('window');

export const ProductDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { retailer } = useMobileAuth();
  const productId = route.params?.productId;
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mobileApiRequest<{ product: Product }>(`/products/${productId}`)
      .then((res) => setProduct(res.product))
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.gold} />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Product details unavailable.</Text>
      </View>
    );
  }

  const canOrder = retailer?.canPlaceOrders && product.availability !== 'OUT_OF_STOCK';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {product.images.length > 0 ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
          {product.images.map((img) => (
            <Image key={img.id} source={{ uri: img.url }} style={styles.galleryImg} />
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.galleryImg, styles.noImg]}>
          <Text style={styles.noImgText}>No product photograph uploaded</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.badgeRow}>
          <Text style={styles.codeBadge}>{product.productCode}</Text>
          <Text style={styles.purityBadge}>{formatPurityLabel(product.purity)}</Text>
          <Text style={styles.availBadge}>{product.availability.replace(/_/g, ' ')}</Text>
        </View>

        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.category}>{product.category?.name}</Text>
        <Text style={styles.price}>{formatINR(product.price)}</Text>

        <View style={styles.specCard}>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Gross Weight</Text>
            <Text style={styles.specValue}>{product.grossWeightGrams} g</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Net Gold Weight</Text>
            <Text style={styles.specValue}>{product.netWeightGrams} g</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Stone Weight</Text>
            <Text style={styles.specValue}>{product.stoneWeightGrams} g</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Making Charges</Text>
            <Text style={styles.specValue}>{formatINR(product.makingCharges)}</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Stock Available</Text>
            <Text style={styles.specValue}>{product.stockQuantity} unit(s)</Text>
          </View>
        </View>

        <Text style={styles.descHeading}>Craftsmanship & Description</Text>
        <Text style={styles.desc}>{product.description}</Text>

        <TouchableOpacity
          style={[styles.orderBtn, !canOrder && styles.disabledBtn]}
          disabled={!canOrder}
          onPress={() => navigation.navigate('SubmitOrderRequest', { product })}
        >
          <Text style={styles.orderBtnText}>
            {product.availability === 'OUT_OF_STOCK'
              ? 'Currently Out of Stock'
              : !retailer?.canPlaceOrders
                ? 'Ordering Restricted by Wholesaler'
                : 'Submit Wholesale Order Request'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { paddingBottom: 36 },
  center: { flex: 1, backgroundColor: COLORS.obsidian, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: COLORS.warmStone },
  galleryImg: { width, height: 320, backgroundColor: COLORS.graphite },
  noImg: { justifyContent: 'center', alignItems: 'center' },
  noImgText: { color: COLORS.mutedText, fontSize: 13 },
  body: { padding: 20 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  codeBadge: {
    backgroundColor: '#1E1B13',
    borderWidth: 1,
    borderColor: COLORS.gold,
    color: COLORS.champagne,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '700',
  },
  purityBadge: {
    backgroundColor: COLORS.charcoal,
    color: COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '700',
  },
  availBadge: {
    backgroundColor: COLORS.charcoal,
    color: COLORS.warmStone,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 11,
  },
  name: { color: COLORS.ivory, fontSize: 24, fontWeight: '700' },
  category: { color: COLORS.warmStone, fontSize: 13, marginTop: 4 },
  price: { color: COLORS.gold, fontSize: 26, fontWeight: '700', marginTop: 12, marginBottom: 16 },
  specCard: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
    marginBottom: 20,
  },
  specRow: { flexDirection: 'row', justifyContent: 'space-between' },
  specLabel: { color: COLORS.mutedText, fontSize: 13 },
  specValue: { color: COLORS.ivory, fontSize: 13, fontWeight: '600' },
  descHeading: { color: COLORS.champagne, fontSize: 14, fontWeight: '700', marginBottom: 6 },
  desc: { color: COLORS.warmStone, fontSize: 14, lineHeight: 21, marginBottom: 24 },
  orderBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.45 },
  orderBtnText: { color: COLORS.obsidian, fontSize: 15, fontWeight: '700' },
});

