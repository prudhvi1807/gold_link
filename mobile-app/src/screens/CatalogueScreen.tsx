import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { formatINR, formatPurityLabel, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Category, Product } from '../types';

export const CatalogueScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const initialCategoryId = route.params?.categoryId || '';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(initialCategoryId);
  const [loading, setLoading] = useState(true);

  const fetchCatalogue = async (catId = selectedCategoryId) => {
    setLoading(true);
    try {
      const qs = catId ? `?categoryId=${encodeURIComponent(catId)}` : '';
      const [prodRes, catRes] = await Promise.all([
        mobileApiRequest<{ products: Product[] }>(`/products${qs}`),
        mobileApiRequest<{ categories: Category[] }>('/products/categories'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCatalogue(selectedCategoryId);
    }, [selectedCategoryId])
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Jewellery Catalogue</Text>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => navigation.navigate('SearchFilters')}
        >
          <Text style={styles.filterBtnText}>Search / Filter</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.catBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ id: '', name: 'All' } as Category, ...categories]}
          keyExtractor={(item) => item.id || 'all'}
          renderItem={({ item }) => {
            const active = selectedCategoryId === item.id;
            return (
              <TouchableOpacity
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => setSelectedCategoryId(item.id)}
              >
                <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.gold} />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No products available in this collection.</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
            >
              {item.images[0]?.url ? (
                <Image source={{ uri: item.images[0].url }} style={styles.image} />
              ) : (
                <View style={[styles.image, styles.placeholderImg]}>
                  <Text style={styles.placeholderText}>No Image</Text>
                </View>
              )}
              <View style={styles.body}>
                <Text style={styles.code}>{item.productCode}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.meta}>
                  {formatPurityLabel(item.purity)} • Net {item.netWeightGrams}g
                </Text>
                <Text style={styles.price}>{formatINR(item.price)}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
  },
  title: { color: COLORS.ivory, fontSize: 22, fontWeight: '700' },
  filterBtn: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  filterBtnText: { color: COLORS.champagne, fontSize: 12, fontWeight: '600' },
  catBar: { paddingLeft: 18, paddingVertical: 8 },
  catPill: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
  },
  catPillActive: { backgroundColor: COLORS.gold, borderColor: COLORS.gold },
  catPillText: { color: COLORS.warmStone, fontSize: 12, fontWeight: '600' },
  catPillTextActive: { color: COLORS.obsidian },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: COLORS.mutedText, fontSize: 14 },
  listContent: { padding: 14 },
  row: { justifyContent: 'space-between' },
  card: {
    width: '48.5%',
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    marginBottom: 12,
  },
  image: { width: '100%', height: 140, backgroundColor: COLORS.graphite },
  placeholderImg: { alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: COLORS.mutedText, fontSize: 11 },
  body: { padding: 10 },
  code: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
  name: { color: COLORS.ivory, fontSize: 13, fontWeight: '600', marginTop: 3, minHeight: 34 },
  meta: { color: COLORS.mutedText, fontSize: 11, marginTop: 4 },
  price: { color: COLORS.champagne, fontSize: 14, fontWeight: '700', marginTop: 6 },
});

