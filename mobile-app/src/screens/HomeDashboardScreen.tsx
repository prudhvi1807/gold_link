import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useMobileAuth } from '../context/AuthContext';
import { formatINR, formatPurityLabel, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Category, Order, Product } from '../types';

export const HomeDashboardScreen: React.FC = () => {
  const { retailer } = useMobileAuth();
  const navigation = useNavigation<any>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = async () => {
    setRefreshing(true);
    try {
      const [catRes, prodRes, ordRes, notifRes] = await Promise.all([
        mobileApiRequest<{ categories: Category[] }>('/products/categories'),
        mobileApiRequest<{ products: Product[] }>('/products'),
        mobileApiRequest<{ orders: Order[] }>('/orders'),
        mobileApiRequest<{ unreadCount: number }>('/notifications?limit=1'),
      ]);
      setCategories(catRes.categories);
      setFeaturedProducts(prodRes.products.slice(0, 6));
      setRecentOrders(ordRes.orders.slice(0, 3));
      setUnreadCount(notifRes.unreadCount);
    } catch {
      // Handled gracefully with empty states
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={loadDashboard} tintColor={COLORS.gold} />
      }
    >
      {/* Top Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.kicker}>VERIFIED PARTNER</Text>
          <Text style={styles.shopTitle} numberOfLines={1}>
            {retailer?.shopName}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Text style={styles.notifBtnText}>
            Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quick Search / Lookup Bar */}
      <TouchableOpacity
        style={styles.searchBar}
        onPress={() => navigation.navigate('SearchFilters')}
      >
        <Text style={styles.searchPlaceholder}>
          Search by Product ID (e.g. GL-RNG-001) or filter category...
        </Text>
      </TouchableOpacity>

      {/* Quick Stats */}
      <View style={styles.statsRow}>
        <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('OrdersTab')}>
          <Text style={styles.statValue}>{recentOrders.length}</Text>
          <Text style={styles.statLabel}>Recent Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.statCard}
          onPress={() => navigation.navigate('CatalogueTab')}
        >
          <Text style={styles.statValue}>{featuredProducts.length}+</Text>
          <Text style={styles.statLabel}>Active Designs</Text>
        </TouchableOpacity>
      </View>

      {/* Jewellery Categories */}
      <Text style={styles.sectionTitle}>Collections</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={styles.catChip}
            onPress={() =>
              navigation.navigate('CatalogueTab', {
                screen: 'Catalogue',
                params: { categoryId: cat.id, categoryName: cat.name },
              })
            }
          >
            <Text style={styles.catChipText}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Featured Jewellery */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Latest Wholesale Releases</Text>
        <TouchableOpacity onPress={() => navigation.navigate('CatalogueTab')}>
          <Text style={styles.seeAll}>View All →</Text>
        </TouchableOpacity>
      </View>

      {featuredProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No jewellery products in the catalogue yet.</Text>
        </View>
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={featuredProducts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.productCard}
              onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
            >
              {item.images[0]?.url ? (
                <Image source={{ uri: item.images[0].url }} style={styles.productImg} />
              ) : (
                <View style={[styles.productImg, styles.noImg]} />
              )}
              <View style={styles.productBody}>
                <Text style={styles.productCode}>{item.productCode}</Text>
                <Text style={styles.productName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.productMeta}>
                  {formatPurityLabel(item.purity)} • Net {item.netWeightGrams}g
                </Text>
                <Text style={styles.productPrice}>{formatINR(item.price)}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Recent Orders */}
      <View style={[styles.sectionHeader, { marginTop: 24 }]}>
        <Text style={styles.sectionTitle}>My Recent Requests</Text>
        <TouchableOpacity onPress={() => navigation.navigate('OrdersTab')}>
          <Text style={styles.seeAll}>Track All →</Text>
        </TouchableOpacity>
      </View>

      {recentOrders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>You have not submitted any order requests yet.</Text>
        </View>
      ) : (
        recentOrders.map((ord) => (
          <TouchableOpacity
            key={ord.id}
            style={styles.orderRow}
            onPress={() => navigation.navigate('OrderTracking', { orderId: ord.id })}
          >
            <View>
              <Text style={styles.orderCode}>{ord.orderNumber}</Text>
              <Text style={styles.orderMeta}>
                {ord.items.length} item(s) • {formatINR(ord.totalAmount)}
              </Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>{ord.status.replace(/_/g, ' ')}</Text>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 18, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerLeft: { flex: 1, paddingRight: 12 },
  kicker: { color: COLORS.gold, fontSize: 10, fontWeight: '700', letterSpacing: 2 },
  shopTitle: { color: COLORS.ivory, fontSize: 22, fontWeight: '700', marginTop: 2 },
  notifBtn: {
    borderWidth: 1,
    borderColor: COLORS.gold,
    backgroundColor: '#1B1811',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  notifBtnText: { color: COLORS.champagne, fontSize: 12, fontWeight: '700' },
  searchBar: {
    backgroundColor: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 18,
  },
  searchPlaceholder: { color: COLORS.mutedText, fontSize: 13 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 22 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  statValue: { color: COLORS.gold, fontSize: 24, fontWeight: '700' },
  statLabel: { color: COLORS.warmStone, fontSize: 12, marginTop: 4 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { color: COLORS.ivory, fontSize: 17, fontWeight: '700', marginBottom: 10 },
  seeAll: { color: COLORS.champagne, fontSize: 12, fontWeight: '600' },
  catScroll: { marginBottom: 22 },
  catChip: {
    backgroundColor: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginRight: 8,
  },
  catChipText: { color: COLORS.champagne, fontSize: 12, fontWeight: '600' },
  productCard: {
    width: 175,
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    marginRight: 12,
  },
  productImg: { width: '100%', height: 130, backgroundColor: COLORS.graphite },
  noImg: { alignItems: 'center', justifyContent: 'center' },
  productBody: { padding: 12 },
  productCode: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
  productName: { color: COLORS.ivory, fontSize: 14, fontWeight: '600', marginTop: 3 },
  productMeta: { color: COLORS.mutedText, fontSize: 11, marginTop: 4 },
  productPrice: { color: COLORS.champagne, fontSize: 15, fontWeight: '700', marginTop: 6 },
  emptyCard: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: { color: COLORS.mutedText, fontSize: 13 },
  orderRow: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderCode: { color: COLORS.champagne, fontSize: 13, fontWeight: '700' },
  orderMeta: { color: COLORS.warmStone, fontSize: 12, marginTop: 3 },
  statusPill: {
    borderRadius: 8,
    backgroundColor: '#1E1B13',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 130,
  },
  statusText: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
});

