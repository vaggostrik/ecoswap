import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Image, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { ListingCategory } from '@/types';

export function AddListingScreen() {
  const { profile } = useAuthStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pointsCost, setPointsCost] = useState('');
  const [category, setCategory] = useState<ListingCategory>('item');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const uploadImage = async (uri: string): Promise<string | null> => {
    const fileName = `${profile!.id}_${Date.now()}.jpg`;
    const response = await fetch(uri);
    const blob = await response.blob();
    const arrayBuffer = await new Response(blob).arrayBuffer();

    const { error } = await supabase.storage
      .from('listing-images')
      .upload(fileName, arrayBuffer, { contentType: 'image/jpeg', upsert: true });

    if (error) return null;

    const { data } = supabase.storage.from('listing-images').getPublicUrl(fileName);
    return data.publicUrl;
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Σφάλμα', 'Βάλε τίτλο στην καταχώρηση.');
      return;
    }
    const cost = parseInt(pointsCost);
    if (isNaN(cost) || cost < 1) {
      Alert.alert('Σφάλμα', 'Βάλε έναν έγκυρο αριθμό πόντων (ελάχιστο 1).');
      return;
    }
    if (!profile) return;

    setLoading(true);

    let imageUrl: string | null = null;
    if (imageUri) {
      imageUrl = await uploadImage(imageUri);
    }

    const { error } = await supabase.from('listings').insert({
      user_id: profile.id,
      title: title.trim(),
      description: description.trim() || null,
      category,
      points_cost: cost,
      image_url: imageUrl,
    });

    setLoading(false);

    if (error) {
      Alert.alert('Σφάλμα', error.message);
    } else {
      setTitle('');
      setDescription('');
      setPointsCost('');
      setImageUri(null);
      setCategory('item');
      Alert.alert('Επιτυχία! 🌿', 'Η καταχώρησή σου δημοσιεύτηκε.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Νέα Καταχώρηση</Text>
        <Text style={styles.subtitle}>Μοιράσου κάτι ή προσφέρσε μια δεξιότητα</Text>

        {/* Category toggle */}
        <View style={styles.categoryRow}>
          <TouchableOpacity
            style={[styles.categoryBtn, category === 'item' && styles.categoryBtnActive]}
            onPress={() => setCategory('item')}
          >
            <Text style={[styles.categoryBtnText, category === 'item' && styles.categoryBtnTextActive]}>
              📦  Αντικείμενο
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.categoryBtn, category === 'skill' && styles.categoryBtnActive]}
            onPress={() => setCategory('skill')}
          >
            <Text style={[styles.categoryBtnText, category === 'skill' && styles.categoryBtnTextActive]}>
              🎓  Δεξιότητα
            </Text>
          </TouchableOpacity>
        </View>

        {/* Image picker */}
        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.imagePreview} />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.imagePlaceholderIcon}>📷</Text>
              <Text style={styles.imagePlaceholderText}>Προσθήκη φωτογραφίας</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Fields */}
        <Text style={styles.label}>Τίτλος *</Text>
        <TextInput
          style={styles.input}
          placeholder={category === 'skill' ? 'π.χ. Μαθήματα κιθάρας' : 'π.χ. Ποδήλατο βουνού'}
          placeholderTextColor={colors.textMuted}
          value={title}
          onChangeText={setTitle}
          maxLength={80}
        />

        <Text style={styles.label}>Περιγραφή</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          placeholder="Περίγραψε τι προσφέρεις, κατάσταση, τυχόν περιορισμοί..."
          placeholderTextColor={colors.textMuted}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <Text style={styles.label}>Πόντοι *</Text>
        <TextInput
          style={styles.input}
          placeholder="π.χ. 50"
          placeholderTextColor={colors.textMuted}
          value={pointsCost}
          onChangeText={setPointsCost}
          keyboardType="number-pad"
        />
        <Text style={styles.hint}>Συνηθισμένες τιμές: ρούχα 20–50, βιβλία 10–30, μαθήματα 60–120 πόντοι</Text>

        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color={colors.surface} />
            : <Text style={styles.submitBtnText}>Δημοσίευση</Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl },
  title: { ...typography.h2, marginBottom: spacing.xs },
  subtitle: { ...typography.bodySmall, marginBottom: spacing.lg },
  categoryRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  categoryBtn: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  categoryBtnText: { ...typography.button, color: colors.textSecondary },
  categoryBtnTextActive: { color: colors.surface },
  imagePicker: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  imagePreview: { width: '100%', height: 200 },
  imagePlaceholder: {
    height: 160,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
  },
  imagePlaceholderIcon: { fontSize: 36, marginBottom: spacing.xs },
  imagePlaceholderText: { ...typography.bodySmall, color: colors.primary, fontWeight: '500' },
  label: { ...typography.body, fontWeight: '600', marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  inputMultiline: { height: 100 },
  hint: { ...typography.caption, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.md },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    marginTop: spacing.md,
    ...shadow.sm,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { ...typography.button, color: colors.surface },
});
