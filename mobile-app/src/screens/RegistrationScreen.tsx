import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useMobileAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export const RegistrationScreen: React.FC = () => {
  const { registerRetailer } = useMobileAuth();

  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [businessRegistrationDetails, setBusinessRegistrationDetails] = useState('');
  const [shopPhoto, setShopPhoto] = useState<{ uri: string; name: string } | null>(null);
  const [docs, setDocs] = useState<Array<{ uri: string; name: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  const handlePickShopPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setShopPhoto({ uri: asset.uri, name: asset.fileName || 'shop-photo.jpg' });
  };

  const handlePickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const file = result.assets[0];
    setDocs((prev) => [...prev, { uri: file.uri, name: file.name }]);
  };

  const handleSubmit = async () => {
    if (
      !ownerName.trim() ||
      !shopName.trim() ||
      !mobileNumber.trim() ||
      !email.trim() ||
      !password ||
      !shopAddress.trim() ||
      !businessRegistrationDetails.trim()
    ) {
      Alert.alert('Missing Details', 'Please complete all required retail shop fields.');
      return;
    }

    setSubmitting(true);
    try {
      await registerRetailer({
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim(),
        password,
        shopAddress: shopAddress.trim(),
        gstin: gstin.trim(),
        businessRegistrationDetails: businessRegistrationDetails.trim(),
        shopPhotoUri: shopPhoto?.uri || null,
        shopPhotoName: shopPhoto?.name,
        verificationFiles: docs,
      });
    } catch (err) {
      Alert.alert('Registration Failed', err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>DEMO MODE • LOCAL REGISTRATION</Text>
      <Text style={styles.title}>Retailer Shop Registration</Text>
      <Text style={styles.subtitle}>
        Shop photographs and verification documents are saved to local device storage and queued for manual wholesaler approval.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Owner Name *</Text>
        <TextInput
          value={ownerName}
          onChangeText={setOwnerName}
          placeholder="Full legal name"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Jewellery Shop Name *</Text>
        <TextInput
          value={shopName}
          onChangeText={setShopName}
          placeholder="e.g. Sri Lakshmi Jewellers"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Mobile Number *</Text>
        <TextInput
          value={mobileNumber}
          onChangeText={setMobileNumber}
          keyboardType="phone-pad"
          placeholder="+91 98765 43210"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Business Email *</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="shop@example.com"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Create Password *</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Minimum 6 characters"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Shop Address *</Text>
        <TextInput
          value={shopAddress}
          onChangeText={setShopAddress}
          multiline
          numberOfLines={3}
          placeholder="Full showroom street address, city, state, PIN"
          placeholderTextColor={COLORS.mutedText}
          style={[styles.input, styles.textArea]}
        />

        <Text style={styles.label}>GSTIN (where applicable)</Text>
        <TextInput
          value={gstin}
          onChangeText={setGstin}
          autoCapitalize="characters"
          placeholder="e.g. 29ABCDE1234F1Z5"
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />

        <Text style={styles.label}>Business Registration Details *</Text>
        <TextInput
          value={businessRegistrationDetails}
          onChangeText={setBusinessRegistrationDetails}
          multiline
          numberOfLines={2}
          placeholder="Trade license number or hallmark registration"
          placeholderTextColor={COLORS.mutedText}
          style={[styles.input, styles.textArea]}
        />

        <Text style={styles.label}>Shop Photograph (Saved to Device File Storage)</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={handlePickShopPhoto}>
          <Text style={styles.uploadBtnText}>
            {shopPhoto ? 'Change Shop Photograph' : '+ Upload Jewellery Shop Photo'}
          </Text>
        </TouchableOpacity>
        {shopPhoto && <Image source={{ uri: shopPhoto.uri }} style={styles.previewImg} />}

        <Text style={styles.label}>Verification Documents</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={handlePickDocument}>
          <Text style={styles.uploadBtnText}>+ Attach GST / ID / Trade License</Text>
        </TouchableOpacity>
        {docs.map((d, idx) => (
          <Text key={idx} style={styles.docItem}>
            ✓ {d.name}
          </Text>
        ))}

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && styles.disabledBtn]}
          disabled={submitting}
          onPress={handleSubmit}
        >
          <Text style={styles.primaryBtnText}>
            {submitting ? 'Saving Locally...' : 'Submit for Wholesaler Approval'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  container: { padding: 20, paddingBottom: 48 },
  kicker: { color: COLORS.gold, fontSize: 11, letterSpacing: 2.2, fontWeight: '600' },
  title: { color: COLORS.ivory, fontSize: 28, fontWeight: '700', marginTop: 6 },
  subtitle: { color: COLORS.warmStone, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 20 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 18,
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
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  uploadBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.gold,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#1B1811',
  },
  uploadBtnText: { color: COLORS.champagne, fontSize: 13, fontWeight: '600' },
  previewImg: { width: '100%', height: 140, borderRadius: 10, marginTop: 10 },
  docItem: { color: COLORS.success, fontSize: 12, marginTop: 6 },
  primaryBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: COLORS.obsidian, fontSize: 15, fontWeight: '700' },
});
