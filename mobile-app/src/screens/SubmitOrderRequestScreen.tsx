import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { formatINR, formatPurityLabel, mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { Order, Product } from '../types';

type Props = NativeStackScreenProps<any, 'SubmitOrderRequest'>;

export const SubmitOrderRequestScreen: React.FC<Props> = ({ route, navigation }) => {
  const product: Product = route.params?.product;
  const [quantity, setQuantity] = useState('1');
  const [requestedWeight, setRequestedWeight] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      Alert.alert('Invalid Quantity', 'Enter a quantity of at least 1.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await mobileApiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            {
              productId: product.id,
              quantity: qty,
              ...(requestedWeight.trim() ? { requestedWeightGrams: Number(requestedWeight) } : {}),
            },
          ],
          specialInstructions: specialInstructions.trim() || undefined,
        }),
      });

      Alert.alert(
        'Order Request Submitted',
        `Order ${res.order.orderNumber} has been sent for wholesaler approval.`,
        [
          {
            text: 'Track Order',
            onPress: () => navigation.replace('OrderTracking', { orderId: res.order.id }),
          },
        ]
      );
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Unable to submit order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>WHOLESALE REQUEST</Text>
      <Text style={styles.title}>Submit Order Request</Text>

      <View style={styles.productSummary}>
        <Text style={styles.code}>{product.productCode}</Text>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.meta}>
          {formatPurityLabel(product.purity)} • Net {product.netWeightGrams}g •{' '}
          {formatINR(product.price)} / unit
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Quantity *</Text>
        <TextInput
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          style={styles.input}
        />

        <Text style={styles.label}>Requested Weight in grams (Optional)</Text>
        <TextInput
          value={requestedWeight}
          onChangeText={setRequestedWeight}
          keyboardType="decimal-pad"
          placeholder={`Default net: ${product.netWeightGrams}g`}
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Special Instructions (Sizing, Engraving, Dispatch)</Text>
        <TextInput
          value={specialInstructions}
          onChangeText={setSpecialInstructions}
          multiline
          numberOfLines={4}
          placeholder="Specify ring size, chain length, or hallmarking instructions..."
          placeholderTextColor={COLORS.mutedText}
          style={[styles.input, styles.textArea]}
        />

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.disabledBtn]}
          disabled={submitting}
          onPress={handleSubmit}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? 'Submitting Request...' : 'Confirm & Submit Request'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 20, paddingBottom: 40 },
  kicker: { color: COLORS.gold, fontSize: 11, letterSpacing: 2.2, fontWeight: '700' },
  title: { color: COLORS.ivory, fontSize: 26, fontWeight: '700', marginTop: 4, marginBottom: 18 },
  productSummary: {
    backgroundColor: '#1B1811',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.gold,
    padding: 16,
    marginBottom: 18,
  },
  code: { color: COLORS.gold, fontSize: 11, fontWeight: '700' },
  name: { color: COLORS.ivory, fontSize: 18, fontWeight: '700', marginTop: 4 },
  meta: { color: COLORS.champagne, fontSize: 13, marginTop: 6 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  label: { color: COLORS.champagne, fontSize: 12, fontWeight: '600', marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: COLORS.graphite,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.ivory,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  textArea: { minHeight: 90, textAlignVertical: 'top' },
  submitBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledBtn: { opacity: 0.6 },
  submitBtnText: { color: COLORS.obsidian, fontSize: 15, fontWeight: '700' },
});

