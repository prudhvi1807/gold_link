import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { formatINR, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Order } from '../types';

type Props = NativeStackScreenProps<any, 'OrderTracking'>;

export const OrderTrackingScreen: React.FC<Props> = ({ route }) => {
  const orderId = route.params?.orderId;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);

  const loadOrder = async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ order: Order }>(`/orders/${orderId}`);
      setOrder(res.order);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const handleRequestCancellation = async () => {
    if (cancelReason.trim().length < 3) {
      Alert.alert('Reason Required', 'Please provide a brief reason for cancellation.');
      return;
    }
    try {
      await mobileApiRequest(`/orders/${orderId}/request-cancellation`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setShowCancelBox(false);
      setCancelReason('');
      Alert.alert('Request Sent', 'Your cancellation request has been sent to the wholesaler.');
      await loadOrder();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to request cancellation');
    }
  };

  if (loading || !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.gold} />
      </View>
    );
  }

  const canCancel =
    !order.cancellationRequested &&
    order.status !== 'DISPATCHED' &&
    order.status !== 'DELIVERED' &&
    order.status !== 'REJECTED_CANCELLED';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.orderCode}>{order.orderNumber}</Text>
      <Text style={styles.statusTitle}>{order.status.replace(/_/g, ' ')}</Text>
      <Text style={styles.total}>Total: {formatINR(order.totalAmount)}</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Items</Text>
        {order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemCode}>{item.productCodeSnapshot}</Text>
              <Text style={styles.itemName}>{item.productNameSnapshot}</Text>
              <Text style={styles.itemMeta}>Qty: {item.quantity}</Text>
            </View>
            <Text style={styles.itemPrice}>{formatINR(item.lineTotal)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Status Transition Timeline</Text>
        {order.statusHistory.map((h) => (
          <View key={h.id} style={styles.timelineRow}>
            <View style={styles.dot} />
            <View style={styles.timelineContent}>
              <Text style={styles.timelineStatus}>{h.toStatus.replace(/_/g, ' ')}</Text>
              {h.note && <Text style={styles.timelineNote}>{h.note}</Text>}
              <Text style={styles.timelineTime}>
                {new Date(h.createdAt).toLocaleString()}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {order.cancellationRequested && (
        <View style={styles.cancelNotice}>
          <Text style={styles.cancelNoticeText}>
            Cancellation requested: {order.cancellationReason}
          </Text>
        </View>
      )}

      {canCancel && !showCancelBox && (
        <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCancelBox(true)}>
          <Text style={styles.cancelBtnText}>Request Order Cancellation</Text>
        </TouchableOpacity>
      )}

      {showCancelBox && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Cancellation Reason</Text>
          <TextInput
            value={cancelReason}
            onChangeText={setCancelReason}
            placeholder="Explain why you want to cancel this order..."
            placeholderTextColor={COLORS.mutedText}
            multiline
            style={styles.input}
          />
          <TouchableOpacity style={styles.confirmCancelBtn} onPress={handleRequestCancellation}>
            <Text style={styles.confirmCancelText}>Send Cancellation Request</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: COLORS.obsidian, justifyContent: 'center', alignItems: 'center' },
  orderCode: { color: COLORS.gold, fontSize: 12, fontWeight: '700' },
  statusTitle: { color: COLORS.ivory, fontSize: 24, fontWeight: '700', marginTop: 4 },
  total: { color: COLORS.champagne, fontSize: 16, fontWeight: '600', marginTop: 6, marginBottom: 18 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: { color: COLORS.champagne, fontSize: 14, fontWeight: '700', marginBottom: 12 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#221F18',
  },
  itemCode: { color: COLORS.gold, fontSize: 10, fontWeight: '700' },
  itemName: { color: COLORS.ivory, fontSize: 14, fontWeight: '600' },
  itemMeta: { color: COLORS.mutedText, fontSize: 12 },
  itemPrice: { color: COLORS.champagne, fontSize: 14, fontWeight: '700' },
  timelineRow: { flexDirection: 'row', marginBottom: 14 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.gold,
    marginTop: 5,
    marginRight: 12,
  },
  timelineContent: { flex: 1 },
  timelineStatus: { color: COLORS.ivory, fontSize: 13, fontWeight: '700' },
  timelineNote: { color: COLORS.warmStone, fontSize: 12, marginTop: 2 },
  timelineTime: { color: COLORS.mutedText, fontSize: 11, marginTop: 3 },
  cancelNotice: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    backgroundColor: '#2A1419',
    padding: 12,
    marginBottom: 12,
  },
  cancelNoticeText: { color: '#FDA4AF', fontSize: 12 },
  cancelBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelBtnText: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: COLORS.graphite,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.ivory,
    padding: 12,
    minHeight: 72,
    marginBottom: 12,
  },
  confirmCancelBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmCancelText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});

