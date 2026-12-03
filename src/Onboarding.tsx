import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TRACKS } from './tracks';
import { Profile } from './profile';
import { Artwork } from './ui';
import { colors, insets } from './theme';

const MIN_AGE = 5;
const MAX_AGE = 110;

type Props = {
  initial?: Profile | null;
  onDone: (profile: Profile) => void;
  onCancel?: () => void;
};

export function Onboarding({ initial, onDone, onCancel }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial?.name ?? '');
  const [ageText, setAgeText] = useState(initial ? String(initial.age) : '');
  const [selected, setSelected] = useState<string[]>(initial?.artists ?? []);

  // Los artistas salen del catálogo de canciones de la app.
  const artists = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of TRACKS) counts.set(t.artist, (counts.get(t.artist) ?? 0) + 1);
    return Array.from(counts, ([artist, count]) => ({ artist, count }));
  }, []);

  const age = parseInt(ageText, 10);
  const nameOk = name.trim().length >= 2;
  const ageOk = Number.isFinite(age) && age >= MIN_AGE && age <= MAX_AGE;

  const canContinue = step === 0 ? nameOk : step === 1 ? ageOk : selected.length >= 1;

  const toggle = (artist: string) =>
    setSelected((s) => (s.includes(artist) ? s.filter((a) => a !== artist) : [...s, artist]));

  const next = () => {
    if (!canContinue) return;
    if (step < 2) {
      setStep(step + 1);
    } else {
      onDone({ name: name.trim(), age, artists: selected });
    }
  };

  const titles = ['¿Cómo te llamas?', '¿Cuántos años tienes?', 'Elige tus artistas'];
  const subtitles = [
    'Así te saludaremos cada vez que abras la app.',
    'Nos ayuda a personalizar tu música. Se queda solo en tu celular.',
    'Elige al menos uno. Usaremos tu elección para armar “Para ti” en el inicio.',
  ];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topRow}>
        {step > 0 ? (
          <Pressable onPress={() => setStep(step - 1)} hitSlop={12}>
            <Text style={styles.link}>‹ Atrás</Text>
          </Pressable>
        ) : onCancel ? (
          <Pressable onPress={onCancel} hitSlop={12}>
            <Text style={styles.link}>Cancelar</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, i <= step && { backgroundColor: colors.accent }]} />
          ))}
        </View>
      </View>

      <Text style={styles.title}>{titles[step]}</Text>
      <Text style={styles.subtitle}>{subtitles[step]}</Text>

      <View style={{ flex: 1 }}>
        {step === 0 && (
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Tu nombre o apodo"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            maxLength={30}
            autoFocus
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={next}
          />
        )}

        {step === 1 && (
          <View>
            <TextInput
              value={ageText}
              onChangeText={(t) => setAgeText(t.replace(/[^0-9]/g, '').slice(0, 3))}
              placeholder="Edad"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              keyboardType="number-pad"
              autoFocus
              returnKeyType="next"
              onSubmitEditing={next}
            />
            {ageText.length > 0 && !ageOk && (
              <Text style={styles.error}>
                Escribe una edad entre {MIN_AGE} y {MAX_AGE} años.
              </Text>
            )}
          </View>
        )}

        {step === 2 && (
          <ScrollView contentContainerStyle={styles.artistGrid}>
            {artists.map(({ artist, count }) => {
              const on = selected.includes(artist);
              return (
                <Pressable key={artist} onPress={() => toggle(artist)} style={styles.artist}>
                  <View style={[styles.artistRing, on && { borderColor: colors.accent }]}>
                    <Artwork seed={artist} size={96} radius={48} />
                    {on && (
                      <View style={styles.check}>
                        <Text style={styles.checkText}>✓</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.artistName} numberOfLines={2}>
                    {artist}
                  </Text>
                  <Text style={styles.artistSub}>{count} canciones</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <Pressable
        onPress={next}
        disabled={!canContinue}
        style={[styles.cta, !canContinue && { opacity: 0.4 }]}
      >
        <Text style={styles.ctaText}>{step < 2 ? 'Continuar' : initial ? 'Guardar' : 'Empezar'}</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingHorizontal: 24,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 32 },
  link: { color: colors.accent, fontSize: 16 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 28, height: 4, borderRadius: 2, backgroundColor: colors.surfaceAlt },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', marginTop: 32 },
  subtitle: { color: colors.textMuted, fontSize: 15, lineHeight: 21, marginTop: 8, marginBottom: 24 },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 20,
    fontWeight: '600',
  },
  error: { color: colors.danger, fontSize: 13, marginTop: 10 },
  artistGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 16 },
  artist: { width: '50%', alignItems: 'center', marginBottom: 20 },
  artistRing: {
    padding: 4,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  check: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { color: '#fff', fontSize: 16, fontWeight: '900' },
  artistName: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  artistSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  cta: {
    backgroundColor: colors.accent,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
