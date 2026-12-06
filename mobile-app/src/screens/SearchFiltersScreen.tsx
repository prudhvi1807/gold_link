import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { formatINR, formatPurityLabel, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Category, GoldPurity, Product } from '../types';

export const SearchFiltersScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [purity, setPurity] = useState<GoldPurity | ''>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    mobileApiRequest<{ categories: Category[] }>('/products/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  const runSearch = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('search', query.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (purity) params.set('purity', purity);
      const res = await mobileApiRequest<{ products: Product[] }>(`/products?${params.toString()}`);
      setResults(res.products);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch();
  }, [categoryId, purity]);

  return (
    <View style={styles.screen}>
      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={runSearch}
          returnKeyType="search"
          placeholder="Product ID (GL-RNG-001) or design name..."
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />
        <TouchableOpacity style={styles.searchBtn} onPress={runSearch}>
          <Text style={styles.searchBtnText}>Search</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.filterLabel}>Purity</Text>
      <View style={styles.chipRow}>
        {(['', 'K24', 'K22', 'K18'] as const).map((p) => (
          <TouchableOpacity
            key={p || 'ALL'}
            style={[styles.chip, purity === p && styles.chipActive]}
            onPress={() => setPurity(p)}
          >
            <Text style={[styles.chipText, purity === p && styles.chipTextActive]}>
              {p ? formatPurityLabel(p) : 'All Purities'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.filterLabel}>Category</Text>
      <View style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, categoryId === '' && styles.chipActive]}
          onPress={() => setCategoryId('')}
        >
          <Text style={[styles.chipText, categoryId === '' && styles.chipTextActive]}>All</Text>
        </TouchableOpacity>
        {categories.map((c) => (
          <TouchableOpacity
            key={c.id}
            style={[styles.chip, categoryId === c.id && styles.chipActive]}
            onPress={() => setCategoryId(c.id)}
          >
            <Text style={[styles.chipText, categoryId === c.id && styles.chipTextActive]}>
              {c.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.gold} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>No matching jewellery designs found.</Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.resultCard}
              onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
            >
              {item.images[0]?.url ? (
                <Image source={{ uri: item.images[0].url }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, { backgroundColor: COLORS.graphite }]} />
              )}
              <View style={styles.resultBody}>
                <Text style={styles.code}>{item.productCode}</Text>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  {formatPurityLabel(item.purity)} • Net {item.netWeightGrams}g •{' '}
                  {formatINR(item.price)}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian, padding: 16 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  input: {
    flex: 1,
    backgroundColor: COLORS.charcoal,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.ivory,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
  },
  searchBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: { color: COLORS.obsidian, fontWeight: '700', fontSize: 13 },
  filterLabel: { color: COLORS.champagne, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: COLORS.gold, borderColor: COLORS.gold },
  chipText: { color: COLORS.warmStone, fontSize: 11 },
  chipTextActive: { color: COLORS.obsidian, fontWeight: '700' },
  list: { paddingBottom: 24 },
  empty: { color: COLORS.mutedText, textAlign: 'center', marginTop: 32, fontSize: 13 },
  resultCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.charcoal,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  thumb: { width: 64, height: 64, borderRadius: 8, marginRight: 12 },
  resultBody: { flex: 1 },
  code: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
  name: { color: COLORS.ivory, fontSize: 14, fontWeight: '600', marginTop: 2 },
  meta: { color: COLORS.warmStone, fontSize: 12, marginTop: 4 },
});

