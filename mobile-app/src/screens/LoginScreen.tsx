import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMobileAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

type Props = NativeStackScreenProps<any, 'Login'>;

const DEMO_ACCOUNTS = [
  { label: 'Retailer', email: 'retailer@goldlink.demo', pass: 'Retailer123' },
  { label: 'Admin', email: 'admin@goldlink.demo', pass: 'Admin123' },
  { label: 'Staff', email: 'staff@goldlink.demo', pass: 'Staff123' },
];

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { loginWithEmail } = useMobileAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Credentials', 'Enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(email.trim(), password);
    } catch (err) {
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.demoBanner}>
          <Text style={styles.demoBadge}>DEMO MODE</Text>
          <Text style={styles.demoSub}>Local AsyncStorage & Device File Storage</Text>
        </View>

        <View style={styles.header}>
          <Text style={styles.kicker}>PRIVATE B2B ACCESS</Text>
          <Text style={styles.title}>GoldLink Wholesale</Text>
          <Text style={styles.desc}>
            Sign in with your demo account or register a new jewellery retail shop for verification.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="retailer@goldlink.demo"
            placeholderTextColor={COLORS.mutedText}
            style={styles.input}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={COLORS.mutedText}
            style={styles.input}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            disabled={loading}
            onPress={handleLogin}
          >
            <Text style={styles.primaryBtnText}>{loading ? 'Signing In...' : 'Sign In'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.demoBox}>
          <Text style={styles.demoBoxTitle}>QUICK-FILL DEMO CREDENTIALS</Text>
          <View style={styles.demoRow}>
            {DEMO_ACCOUNTS.map((acc) => (
              <TouchableOpacity
                key={acc.email}
                style={styles.demoChip}
                onPress={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
              >
                <Text style={styles.demoChipRole}>{acc.label}</Text>
                <Text style={styles.demoChipEmail} numberOfLines={1}>
                  {acc.email}
                </Text>
                <Text style={styles.demoChipPass}>{acc.pass}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New jewellery retail partner?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Registration')}>
            <Text style={styles.linkText}>Register Your Shop for Verification →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.obsidian },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 22,
    backgroundColor: COLORS.obsidian,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1B1811',
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 20,
  },
  demoBadge: { color: COLORS.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  demoSub: { color: COLORS.champagne, fontSize: 11 },
  header: { marginBottom: 22 },
  kicker: { color: COLORS.gold, fontSize: 11, letterSpacing: 2.5, fontWeight: '600' },
  title: { color: COLORS.ivory, fontSize: 30, fontWeight: '700', marginTop: 6 },
  desc: { color: COLORS.warmStone, fontSize: 13, lineHeight: 19, marginTop: 6 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  label: { color: COLORS.champagne, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: COLORS.graphite,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.ivory,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    marginBottom: 14,
  },
  primaryBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: COLORS.obsidian, fontSize: 15, fontWeight: '700' },
  demoBox: {
    marginTop: 18,
    backgroundColor: COLORS.charcoal,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  demoBoxTitle: { color: COLORS.champagne, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10 },
  demoRow: { flexDirection: 'row', gap: 8 },
  demoChip: {
    flex: 1,
    backgroundColor: COLORS.graphite,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
  },
  demoChipRole: { color: COLORS.ivory, fontSize: 12, fontWeight: '700' },
  demoChipEmail: { color: COLORS.gold, fontSize: 9, marginTop: 2 },
  demoChipPass: { color: COLORS.mutedText, fontSize: 10, marginTop: 2 },
  footer: { marginTop: 22, alignItems: 'center', gap: 6 },
  footerText: { color: COLORS.mutedText, fontSize: 13 },
  linkText: { color: COLORS.champagne, fontSize: 14, fontWeight: '600' },
});
