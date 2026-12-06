import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

export const SplashScreen: React.FC = () => (
  <View style={styles.container}>
    <View style={styles.emblem}>
      <Text style={styles.emblemLetter}>G</Text>
    </View>
    <Text style={styles.brand}>GOLDLINK</Text>
    <Text style={styles.subtitle}>PRIVATE BULLION & JEWELLERY WHOLESALE</Text>
    <ActivityIndicator color={COLORS.gold} size="small" style={styles.loader} />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emblem: {
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    backgroundColor: '#1B1811',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emblemLetter: {
    color: COLORS.gold,
    fontSize: 34,
    fontWeight: '700',
  },
  brand: {
    color: COLORS.ivory,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 6,
  },
  subtitle: {
    color: COLORS.champagne,
    fontSize: 11,
    letterSpacing: 2.2,
    marginTop: 8,
    textAlign: 'center',
  },
  loader: {
    marginTop: 32,
  },
});

