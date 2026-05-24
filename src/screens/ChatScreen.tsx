import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Message, Exchange, ChatStackParamList } from '@/types';

type Props = NativeStackScreenProps<ChatStackParamList, 'Chat'>;

export function ChatScreen({ route, navigation }: Props) {
  const { exchangeId, otherUserName } = route.params;
  const { profile, fetchProfile } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  const fetchData = useCallback(async () => {
    const [{ data: msgs }, { data: exc }] = await Promise.all([
      supabase
        .from('messages')
        .select('*, sender:profiles(id, username, full_name)')
        .eq('exchange_id', exchangeId)
        .order('created_at', { ascending: true }),
      supabase
        .from('exchanges')
        .select('*, listing:listings(id, title)')
        .eq('id', exchangeId)
        .single(),
    ]);
    setMessages((msgs as Message[]) ?? []);
    setExchange(exc as Exchange);
    setLoading(false);
  }, [exchangeId]);

  useEffect(() => {
    navigation.setOptions({ title: otherUserName });
    fetchData();

    const channel = supabase
      .channel(`chat-${exchangeId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `exchange_id=eq.${exchangeId}`,
      }, (payload) => {
        setMessages((prev) => [...prev, payload.new as Message]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchData, exchangeId, navigation, otherUserName]);

  const sendMessage = async () => {
    if (!text.trim() || !profile) return;
    setSending(true);
    const { error } = await supabase.from('messages').insert({
      exchange_id: exchangeId,
      sender_id: profile.id,
      content: text.trim(),
    });
    setSending(false);
    if (!error) {
      setText('');
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const acceptExchange = async () => {
    const { error } = await supabase
      .from('exchanges')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', exchangeId);
    if (!error) {
      setExchange((e) => e ? { ...e, status: 'accepted' } : e);
    }
  };

  const completeExchange = async () => {
    const { error } = await supabase.rpc('complete_exchange', {
      p_exchange_id: exchangeId,
      p_user_id: profile!.id,
    });
    if (error) {
      Alert.alert('Σφάλμα', error.message);
    } else {
      await fetchProfile();
      setExchange((e) => e ? { ...e, status: 'completed' } : e);
      Alert.alert('Ολοκληρώθηκε! 🎉', 'Οι πόντοι μεταφέρθηκαν.');
    }
  };

  const cancelExchange = async () => {
    Alert.alert('Ακύρωση;', 'Είσαι σίγουρος;', [
      { text: 'Όχι' },
      {
        text: 'Ναι, ακύρωση',
        style: 'destructive',
        onPress: async () => {
          await supabase
            .from('exchanges')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', exchangeId);
          await supabase
            .from('listings')
            .update({ is_available: true })
            .eq('id', exchange?.listing_id);
          setExchange((e) => e ? { ...e, status: 'cancelled' } : e);
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ActivityIndicator style={styles.loader} color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  const isBuyer  = exchange?.buyer_id === profile?.id;
  const isSeller = exchange?.seller_id === profile?.id;
  const isActive = exchange?.status === 'pending' || exchange?.status === 'accepted';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Exchange status bar */}
      {exchange && (
        <View style={styles.statusBar}>
          <View style={styles.statusBarLeft}>
            <Text style={styles.listingTitle} numberOfLines={1}>{exchange.listing?.title}</Text>
            <Text style={styles.statusText}>
              {exchange.points_amount} 🌿 · {
                exchange.status === 'pending'   ? 'Αναμονή αποδοχής' :
                exchange.status === 'accepted'  ? 'Αποδεκτή – σε εξέλιξη' :
                exchange.status === 'completed' ? 'Ολοκληρώθηκε' : 'Ακυρώθηκε'
              }
            </Text>
          </View>

          {isSeller && exchange.status === 'pending' && (
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.acceptBtn} onPress={acceptExchange}>
                <Text style={styles.acceptBtnText}>✓ Αποδοχή</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={cancelExchange}>
                <Text style={styles.cancelBtnText}>✗</Text>
              </TouchableOpacity>
            </View>
          )}

          {isSeller && exchange.status === 'accepted' && (
            <TouchableOpacity style={styles.completeBtn} onPress={completeExchange}>
              <Text style={styles.completeBtnText}>🏁 Ολοκλήρωση</Text>
            </TouchableOpacity>
          )}

          {isBuyer && exchange.status === 'pending' && (
            <TouchableOpacity style={styles.cancelBtn} onPress={cancelExchange}>
              <Text style={styles.cancelBtnText}>Ακύρωση</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => {
            const isMe = item.sender_id === profile?.id;
            return (
              <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
                {!isMe && (
                  <Text style={styles.bubbleSender}>
                    {item.sender?.username}
                  </Text>
                )}
                <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>
                  {item.content}
                </Text>
              </View>
            );
          }}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>Ξεκίνα τη συζήτηση! 👋</Text>
            </View>
          }
        />

        {/* Input */}
        {isActive && (
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Γράψε μήνυμα..."
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!text.trim() || sending}
            >
              <Text style={styles.sendIcon}>➤</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isActive && (
          <View style={styles.closedBar}>
            <Text style={styles.closedBarText}>
              {exchange?.status === 'completed' ? '🏁 Η ανταλλαγή ολοκληρώθηκε' : '❌ Η ανταλλαγή ακυρώθηκε'}
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1 },
  flex: { flex: 1 },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  statusBarLeft: { flex: 1 },
  listingTitle: { ...typography.body, fontWeight: '600' },
  statusText: { ...typography.caption, color: colors.textSecondary },
  actionRow: { flexDirection: 'row', gap: spacing.xs },
  acceptBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  acceptBtnText: { ...typography.caption, color: colors.surface, fontWeight: '600' },
  completeBtn: {
    backgroundColor: colors.secondary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  completeBtnText: { ...typography.caption, color: colors.surface, fontWeight: '600' },
  cancelBtn: {
    backgroundColor: '#FFE5E5',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  cancelBtnText: { ...typography.caption, color: colors.error, fontWeight: '600' },
  messageList: { padding: spacing.md, paddingBottom: spacing.sm },
  bubble: {
    maxWidth: '80%',
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleMe: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: radius.xs,
  },
  bubbleThem: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: radius.xs,
    ...shadow.sm,
  },
  bubbleSender: { ...typography.caption, color: colors.textSecondary, marginBottom: 2 },
  bubbleText: { ...typography.body, color: colors.textPrimary },
  bubbleTextMe: { color: colors.surface },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.sm,
    fontSize: 15,
    color: colors.textPrimary,
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendIcon: { color: colors.surface, fontSize: 18 },
  closedBar: {
    backgroundColor: colors.background,
    padding: spacing.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  closedBarText: { ...typography.bodySmall, color: colors.textMuted },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xxl },
  emptyChatText: { ...typography.bodySmall, color: colors.textMuted },
});
