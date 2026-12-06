import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMobileAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export const PendingApprovalScreen: React.FC = () => {
  const { retailer, refreshAccount, logout } = useMobileAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAccount();
    } finally {
      setRefreshing(false);
    }
  };

  const isRejected = retailer?.status === 'REJECTED';
  const isSuspended = retailer?.status === 'SUSPENDED';

  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{retailer?.status || 'PENDING'}</Text>
      </View>

      <Text style={styles.shopName}>{retailer?.shopName}</Text>

      <View style={styles.card}>
        <Text style={styles.heading}>
          {isRejected
            ? 'Application Not Approved'
            : isSuspended
              ? 'Account Suspended'
              : 'Verification In Progress'}
        </Text>

        <Text style={styles.message}>
          {isRejected
            ? `Your retailer registration was rejected. Reason: ${retailer?.rejectionReason || 'Contact the wholesaler for details.'}`
            : isSuspended
              ? `Your GoldLink wholesale access has been suspended. Reason: ${retailer?.suspensionReason || 'Contact the wholesaler administrator.'}`
              : 'Your account is awaiting wholesaler verification. You will receive a notification once your account is approved.'}
        </Text>

        <Text style={styles.notice}>
          Private gold jewellery catalogue and wholesale pricing remain locked until manual approval is granted.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        disabled={refreshing}
        onPress={handleRefresh}
      >
        <Text style={styles.primaryBtnText}>
          {refreshing ? 'Checking Status...' : 'Check Approval Status'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryBtn} onPress={logout}>
        <Text style={styles.secondaryBtnText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.gold,
    backgroundColor: '#1D1910',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 14,
  },
  badgeText: { color: COLORS.champagne, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  shopName: { color: COLORS.ivory, fontSize: 24, fontWeight: '700', marginBottom: 20, textAlign: 'center' },
  card: {
    width: '100%',
    backgroundColor: COLORS.charcoal,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    marginBottom: 24,
  },
  heading: { color: COLORS.gold, fontSize: 18, fontWeight: '700', marginBottom: 10 },
  message: { color: COLORS.ivory, fontSize: 15, lineHeight: 22 },
  notice: { color: COLORS.mutedText, fontSize: 12, lineHeight: 18, marginTop: 14 },
  primaryBtn: {
    width: '100%',
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: { color: COLORS.obsidian, fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    width: '100%',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: { color: COLORS.warmStone, fontSize: 14, fontWeight: '600' },
});

