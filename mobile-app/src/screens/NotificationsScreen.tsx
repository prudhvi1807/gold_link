import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { mobileApiRequest } from '../lib/api';
import { COLORS } from '../theme/colors';
import { AppNotification } from '../types';

export const NotificationsScreen: React.FC = () => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ notifications: AppNotification[]; unreadCount: number }>(
        '/notifications'
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [])
  );

  const markRead = async (id: string) => {
    await mobileApiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await mobileApiRequest('/notifications/read-all', { method: 'PATCH' });
    await loadNotifications();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Notifications ({unreadCount})</Text>
        <TouchableOpacity onPress={markAllRead}>
          <Text style={styles.markAll}>Mark All Read</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadNotifications} tintColor={COLORS.gold} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No notifications received yet.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, !item.isRead && styles.unreadCard]}
            onPress={() => !item.isRead && markRead(item.id)}
          >
            <Text style={styles.notifTitle}>{item.title}</Text>
            <Text style={styles.notifBody}>{item.body}</Text>
            <Text style={styles.notifTime}>{new Date(item.createdAt).toLocaleString()}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian, padding: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { color: COLORS.ivory, fontSize: 22, fontWeight: '700' },
  markAll: { color: COLORS.gold, fontSize: 12, fontWeight: '700' },
  empty: { color: COLORS.mutedText, textAlign: 'center', marginTop: 40 },
  card: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
  },
  unreadCard: { borderColor: COLORS.gold, backgroundColor: '#1B1811' },
  notifTitle: { color: COLORS.ivory, fontSize: 14, fontWeight: '700' },
  notifBody: { color: COLORS.warmStone, fontSize: 13, marginTop: 4, lineHeight: 18 },
  notifTime: { color: COLORS.mutedText, fontSize: 11, marginTop: 6 },
});

