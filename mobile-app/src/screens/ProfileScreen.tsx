import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMobileAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export const ProfileScreen: React.FC = () => {
  const { retailer, logout } = useMobileAuth();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>SHOP ACCOUNT</Text>
      <Text style={styles.title}>Profile & Shop Details</Text>

      <View style={styles.card}>
        {retailer?.shopPhotoUrl && (
          <Image source={{ uri: retailer.shopPhotoUrl }} style={styles.shopImg} />
        )}
        <Text style={styles.shopName}>{retailer?.shopName}</Text>
        <Text style={styles.owner}>Owner: {retailer?.ownerName}</Text>

        <View style={styles.divider} />

        <Text style={styles.label}>Verification Status</Text>
        <Text style={styles.goldVal}>{retailer?.status}</Text>

        <Text style={styles.label}>Mobile Number</Text>
        <Text style={styles.val}>{retailer?.mobileNumber}</Text>

        <Text style={styles.label}>Email</Text>
        <Text style={styles.val}>{retailer?.email}</Text>

        <Text style={styles.label}>Shop Address</Text>
        <Text style={styles.val}>{retailer?.shopAddress}</Text>

        <Text style={styles.label}>GSTIN</Text>
        <Text style={styles.val}>{retailer?.gstin || 'Not provided'}</Text>

        <Text style={styles.label}>Business Registration</Text>
        <Text style={styles.val}>{retailer?.businessRegistrationDetails}</Text>

        <Text style={styles.label}>Wholesaler Permissions</Text>
        <Text style={styles.val}>
          Price Visibility: {retailer?.canViewPrices ? 'Enabled' : 'Restricted'} • Order Requests:{' '}
          {retailer?.canPlaceOrders ? 'Enabled' : 'Disabled'}
        </Text>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 20, paddingBottom: 40 },
  kicker: { color: COLORS.gold, fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: COLORS.ivory, fontSize: 26, fontWeight: '700', marginTop: 4, marginBottom: 16 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    marginBottom: 20,
  },
  shopImg: { width: '100%', height: 150, borderRadius: 12, marginBottom: 14 },
  shopName: { color: COLORS.ivory, fontSize: 20, fontWeight: '700' },
  owner: { color: COLORS.champagne, fontSize: 14, marginTop: 3 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 14 },
  label: { color: COLORS.mutedText, fontSize: 11, marginTop: 10 },
  val: { color: COLORS.ivory, fontSize: 13, marginTop: 2 },
  goldVal: { color: COLORS.success, fontSize: 13, fontWeight: '700', marginTop: 2 },
  logoutBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.danger, fontSize: 14, fontWeight: '700' },
});

