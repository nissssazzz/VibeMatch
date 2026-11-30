import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const API_KEY = 'BURAYA-KENDİ-GOOGLE-API-ANAHTARINIZI-YAZIN';

const CATEGORIES = [
  { id: 'Film', icon: 'film-outline' },
  { id: 'Dizi', icon: 'tv-outline' },
  { id: 'Kitap', icon: 'book-outline' },
];

const QUICK_VIBES = [
  '🌧️ Yağmurlu pazar akşamı',
  '🤯 Beyin yakan ters köşe',
  '🍿 Kafa dağıtmalık çerezlik',
  '🌃 Gece yarısı gizem & gerilim',
  '🔥 İlham verici ve motive edici',
];

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState('Film');
  const [vibeText, setVibeText] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchRecommendations = async () => {
    if (!vibeText.trim()) {
      setError('Lütfen önce bir atmosfer veya mod tarif et.');
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    setError('');
    setRecommendations([]);

    const prompt = `Sen bir kültür-sanat ve atmosfer küratörüsün. Kullanıcının şu anki ruh hali/atmosferi: "${vibeText}".
Kategori: ${selectedCategory}.
Bu atmosfere tam uyan 3 adet ${selectedCategory} öner.
Yanıtını SADECE geçerli bir JSON dizisi olarak ver. Her öğede şu anahtarlar olsun: "title", "creator", "year", "vibeMatch" (örnek: "%98 Uyum"), "reason" (2 cümlelik açıklama). Açıklama içinde kesinlikle çift tırnak (") kullanma.`;

    try {
      const listRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`
      );
      const listData = await listRes.json();

      if (!listRes.ok) {
        throw new Error(listData.error?.message || 'Modeller listelenemedi.');
      }

      const candidateModels = (listData.models || [])
        .filter(
          (m) =>
            m.supportedGenerationMethods?.includes('generateContent') &&
            !m.name.includes('embedding') &&
            !m.name.includes('image') &&
            !m.name.includes('tts')
        )
        .map((m) => m.name.replace('models/', ''));

      let parsedList = null;
      let lastError = '';

      for (const model of candidateModels) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        });

        const data = await response.json();

        if (response.ok) {
          const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          try {
            const jsonMatch = rawText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
              const sanitized = jsonMatch[0].replace(/[\u0000-\u001F]+/g, ' ');
              parsedList = JSON.parse(sanitized);
              if (Array.isArray(parsedList) && parsedList.length > 0) {
                break;
              }
            }
          } catch (parseErr) {
            lastError = `Format hatası (${model})`;
          }
        } else {
          lastError = `${model}: ${data.error?.message || response.status}`;
        }
      }

      if (!parsedList) {
        throw new Error(lastError || 'Öneriler oluşturulamadı, lütfen tekrar deneyin.');
      }

      setRecommendations(parsedList);
    } catch (err) {
      setError(`Hata Detayı: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.headerTitle}>VibeMatch ✨</Text>
          <Text style={styles.headerSubtitle}>Modunu tarif et, sana en uygun eseri bulalım.</Text>

          <View style={styles.categoryRow}>
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.categoryBtn, active && styles.categoryBtnActive]}
                  onPress={() => setSelectedCategory(cat.id)}
                >
                  <Ionicons name={cat.icon} size={20} color={active ? '#fff' : '#94A3B8'} />
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                    {cat.id}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Hızlı Mod Seç:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {QUICK_VIBES.map((vibe) => (
              <TouchableOpacity
                key={vibe}
                style={styles.chip}
                onPress={() => setVibeText(vibe)}
              >
                <Text style={styles.chipText}>{vibe}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>Veya Atmosferi Kendin Tarif Et:</Text>
          <TextInput
            style={styles.input}
            placeholder="Örn: Eski bir sahil kasabasında geçen gizemli bir hikaye..."
            placeholderTextColor="#64748B"
            multiline
            value={vibeText}
            onChangeText={setVibeText}
          />

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={fetchRecommendations}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="sparkles" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>{selectedCategory} Önerilerini Getir</Text>
              </>
            )}
          </TouchableOpacity>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {recommendations.map((item, index) => (
            <View key={index} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.vibeMatch}</Text>
                </View>
              </View>
              <Text style={styles.cardMeta}>
                {item.creator} • {item.year}
              </Text>
              <Text style={styles.cardReason}>{item.reason}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  headerTitle: { fontSize: 30, fontWeight: '800', color: '#F8FAFC', marginTop: 10 },
  headerSubtitle: { fontSize: 15, color: '#94A3B8', marginTop: 4, marginBottom: 22 },
  categoryRow: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  categoryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#1E293B',
  },
  categoryBtnActive: { backgroundColor: '#7C3AED' },
  categoryText: { color: '#94A3B8', fontWeight: '600', fontSize: 15 },
  categoryTextActive: { color: '#FFFFFF' },
  sectionLabel: { color: '#CBD5E1', fontSize: 14, fontWeight: '600', marginBottom: 10 },
  chipsScroll: { marginBottom: 20 },
  chip: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipText: { color: '#E2E8F0', fontSize: 13 },
  input: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    borderRadius: 14,
    padding: 15,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 18,
  },
  submitBtn: {
    backgroundColor: '#7C3AED',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  errorText: { color: '#F87171', textAlign: 'center', marginTop: 16, fontSize: 14 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '700', flex: 1 },
  badge: { backgroundColor: '#312E81', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { color: '#A5B4FC', fontSize: 12, fontWeight: '700' },
  cardMeta: { color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 10 },
  cardReason: { color: '#E2E8F0', fontSize: 14, lineHeight: 20 },
});