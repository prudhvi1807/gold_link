import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useMobileAuth } from '../context/AuthContext';
import { formatINR } from '../lib/api';
import { mobileLocalStore } from '../lib/localStore';
import { COLORS } from '../theme/colors';
import { Order, OrderStatus, RetailerProfile } from '../types';

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING_ADMIN_APPROVAL: 'ACCEPTED',
  ACCEPTED: 'PROCESSING_MANUFACTURING',
  PROCESSING_MANUFACTURING: 'READY_FOR_DISPATCH',
  READY_FOR_DISPATCH: 'DISPATCHED',
  DISPATCHED: 'DELIVERED',
};

export const AdminMobileScreen: React.FC = () => {
  const { account, logout } = useMobileAuth();
  const [retailers, setRetailers] = useState<RetailerProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const loadData = async () => {
    const [retRes, ordRes] = await Promise.all([
      mobileLocalStore.getRetailers(),
      mobileLocalStore.getOrders(),
    ]);
    setRetailers(retRes.retailers);
    setOrders(ordRes.orders);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const canManageRetailers =
    account?.isSuperAdmin || account?.permissions.includes('manage_retailers');
  const canManageOrders =
    account?.isSuperAdmin ||
    account?.permissions.includes('manage_orders') ||
    account?.permissions.includes('update_delivery_status');

  const handleRetailerAction = async (id: string, status: 'APPROVED' | 'REJECTED' | 'SUSPENDED') => {
    await mobileLocalStore.updateRetailerStatus(id, status);
    await loadData();
  };

  const handleAdvanceOrder = async (order: Order) => {
    const next = NEXT_ORDER_STATUS[order.status];
    if (!next) return;
    try {
      await mobileLocalStore.updateOrderStatus(order.id, next);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update status');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>DEMO MODE • {account?.roleType}</Text>
          <Text style={styles.title}>{account?.displayName}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Retailer Verification & Access</Text>
      {retailers.map((r) => (
        <View key={r.id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{r.shopName}</Text>
            <Text style={styles.status}>{r.status}</Text>
          </View>
          <Text style={styles.meta}>
            {r.ownerName} • {r.mobileNumber}
          </Text>
          {canManageRetailers && (
            <View style={styles.btnRow}>
              {r.status !== 'APPROVED' && (
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={() => handleRetailerAction(r.id, 'APPROVED')}
                >
                  <Text style={styles.approveText}>Approve</Text>
                </TouchableOpacity>
              )}
              {r.status === 'PENDING' && (
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => handleRetailerAction(r.id, 'REJECTED')}
                >
                  <Text style={styles.rejectText}>Reject</Text>
                </TouchableOpacity>
              )}
              {r.status === 'APPROVED' && (
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => handleRetailerAction(r.id, 'SUSPENDED')}
                >
                  <Text style={styles.rejectText}>Suspend</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      ))}

      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Wholesale Orders</Text>
      {orders.map((o) => {
        const next = NEXT_ORDER_STATUS[o.status];
        return (
          <View key={o.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{o.orderNumber}</Text>
              <Text style={styles.status}>{o.status.replace(/_/g, ' ')}</Text>
            </View>
            <Text style={styles.meta}>
              {formatINR(o.totalAmount)} • {o.items.map((i) => i.productCodeSnapshot).join(', ')}
            </Text>
            {canManageOrders && next && (
              <TouchableOpacity
                style={[styles.approveBtn, { marginTop: 10 }]}
                onPress={() => handleAdvanceOrder(o)}
              >
                <Text style={styles.approveText}>Advance → {next.replace(/_/g, ' ')}</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 18, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  kicker: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: COLORS.ivory, fontSize: 20, fontWeight: '700', marginTop: 2 },
  logoutBtn: { borderWidth: 1, borderColor: COLORS.danger, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  logoutText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: COLORS.champagne, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: COLORS.ivory, fontSize: 14, fontWeight: '700' },
  status: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
  meta: { color: COLORS.warmStone, fontSize: 12, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  approveBtn: { backgroundColor: COLORS.gold, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'flex-start' },
  approveText: { color: COLORS.obsidian, fontSize: 11, fontWeight: '700' },
  rejectBtn: { borderWidth: 1, borderColor: COLORS.danger, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  rejectText: { color: COLORS.danger, fontSize: 11, fontWeight: '700' },
});

