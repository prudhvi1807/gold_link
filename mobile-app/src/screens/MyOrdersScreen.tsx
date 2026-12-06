import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { formatINR, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Order } from '../types';

export const MyOrdersScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ orders: Order[] }>('/orders');
      setOrders(res.orders);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [])
  );

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>My Orders</Text>
      <Text style={styles.subtitle}>Private order history for your retail shop</Text>

      {loading && orders.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.gold} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={loadOrders} tintColor={COLORS.gold} />
          }
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No orders submitted yet.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('OrderTracking', { orderId: item.id })}
            >
              <View style={styles.topRow}>
                <Text style={styles.orderNumber}>{item.orderNumber}</Text>
                <Text style={styles.status}>{item.status.replace(/_/g, ' ')}</Text>
              </View>
              <Text style={styles.items}>
                {item.items
                  .map((i) => `${i.productCodeSnapshot} • ${i.productNameSnapshot} (×${i.quantity})`)
                  .join('\n')}
              </Text>
              <View style={styles.bottomRow}>
                <Text style={styles.date}>
                  {new Date(item.requestedAt).toLocaleDateString()}
                </Text>
                <Text style={styles.total}>{formatINR(item.totalAmount)}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian, paddingHorizontal: 18, paddingTop: 16 },
  title: { color: COLORS.ivory, fontSize: 24, fontWeight: '700' },
  subtitle: { color: COLORS.mutedText, fontSize: 12, marginTop: 2, marginBottom: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingBottom: 30 },
  emptyBox: { padding: 32, alignItems: 'center' },
  emptyText: { color: COLORS.mutedText, fontSize: 14 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNumber: { color: COLORS.champagne, fontSize: 13, fontWeight: '700' },
  status: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: '#1E1B13',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  items: { color: COLORS.ivory, fontSize: 13, marginTop: 8, lineHeight: 19 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#221F18',
    paddingTop: 10,
  },
  date: { color: COLORS.mutedText, fontSize: 12 },
  total: { color: COLORS.gold, fontSize: 16, fontWeight: '700' },
});

