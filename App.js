import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';

const DEFAULT_SECTIONS = [
  { id: 'intro', title: 'Introduction', seconds: 45 },
  { id: 'problem', title: 'Problem', seconds: 60 },
  { id: 'solution', title: 'Solution', seconds: 90 },
  { id: 'closing', title: 'Closing', seconds: 30 },
];

const MIN_SECONDS = 15;
const STEP_SECONDS = 15;
const COUNTDOWN_HAPTIC_START = 3;
const TOP_PADDING = Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;

const clamp = (value) => Math.max(0, Math.min(1, value));
const toPercent = (value) => `${Math.round(clamp(value) * 100)}%`;

const formatTime = (totalSeconds) => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const triggerHaptic = async (type) => {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    if (type === 'transition') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    if (type === 'countdown') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }

    await Haptics.selectionAsync();
  } catch (error) {
    // Haptics can fail silently on simulators or unsupported devices.
  }
};

export default function App() {
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(
    DEFAULT_SECTIONS[0].seconds
  );
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const lastCountdownRef = useRef(null);

  const activeSection = sections[currentIndex];

  const totalSeconds = useMemo(
    () => sections.reduce((sum, section) => sum + section.seconds, 0),
    [sections]
  );

  const elapsedSeconds = useMemo(() => {
    const priorSeconds = sections
      .slice(0, currentIndex)
      .reduce((sum, section) => sum + section.seconds, 0);
    const currentElapsed = activeSection
      ? Math.max(0, activeSection.seconds - remainingSeconds)
      : 0;
    return priorSeconds + currentElapsed;
  }, [sections, currentIndex, activeSection, remainingSeconds]);

  const sectionProgress = activeSection
    ? clamp((activeSection.seconds - remainingSeconds) / activeSection.seconds)
    : 0;
  const overallProgress = totalSeconds > 0 ? clamp(elapsedSeconds / totalSeconds) : 0;

  useEffect(() => {
    if (!isRunning) {
      const nextSeconds = sections[currentIndex]?.seconds ?? 0;
      setRemainingSeconds(nextSeconds);
    }
  }, [sections, currentIndex, isRunning]);

  useEffect(() => {
    if (currentIndex >= sections.length) {
      setCurrentIndex(Math.max(0, sections.length - 1));
    }
  }, [sections, currentIndex]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning) {
      lastCountdownRef.current = null;
      return;
    }

    if (
      remainingSeconds > 0 &&
      remainingSeconds <= COUNTDOWN_HAPTIC_START &&
      lastCountdownRef.current !== remainingSeconds
    ) {
      lastCountdownRef.current = remainingSeconds;
      triggerHaptic('countdown');
    }
  }, [remainingSeconds, isRunning]);

  useEffect(() => {
    if (!isRunning || remainingSeconds !== 0) {
      return;
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex < sections.length) {
      triggerHaptic('transition');
      setCurrentIndex(nextIndex);
      setRemainingSeconds(sections[nextIndex].seconds);
      return;
    }

    triggerHaptic('transition');
    setIsRunning(false);
    setIsFinished(true);
  }, [remainingSeconds, isRunning, currentIndex, sections]);

  useEffect(() => {
    lastCountdownRef.current = null;
  }, [currentIndex]);

  const handleStartPress = () => {
    if (!sections.length) {
      return;
    }

    if (isFinished) {
      setCurrentIndex(0);
      setRemainingSeconds(sections[0].seconds);
    }

    setIsRunning(true);
    setIsFinished(false);
    setHasStarted(true);
    triggerHaptic('start');
  };

  const handlePausePress = () => {
    setIsRunning(false);
  };

  const handleResetPress = () => {
    setIsRunning(false);
    setIsFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemainingSeconds(sections[0].seconds);
  };

  const handleNextPress = () => {
    if (currentIndex + 1 < sections.length) {
      setCurrentIndex(currentIndex + 1);
      setRemainingSeconds(sections[currentIndex + 1].seconds);
      setIsFinished(false);
      triggerHaptic('transition');
      return;
    }

    setIsRunning(false);
    setIsFinished(true);
    setRemainingSeconds(0);
    triggerHaptic('transition');
  };

  const handleAddSection = () => {
    const id = `section-${Date.now()}-${Math.round(Math.random() * 1000)}`;
    setSections((prev) => [
      ...prev,
      { id, title: `Section ${prev.length + 1}`, seconds: 60 },
    ]);
  };

  const handleRemoveSection = (id) => {
    if (sections.length <= 1) {
      return;
    }

    const indexToRemove = sections.findIndex((section) => section.id === id);
    const nextSections = sections.filter((section) => section.id !== id);
    let nextIndex = currentIndex;

    if (indexToRemove < currentIndex) {
      nextIndex = currentIndex - 1;
    } else if (indexToRemove === currentIndex) {
      nextIndex = Math.max(0, currentIndex - 1);
    }

    setSections(nextSections);
    setCurrentIndex(nextIndex);
    setIsFinished(false);
    if (!isRunning) {
      setRemainingSeconds(nextSections[nextIndex].seconds);
    }
  };

  const handleTitleChange = (id, title) => {
    setSections((prev) =>
      prev.map((section) => (section.id === id ? { ...section, title } : section))
    );
  };

  const handleTimeAdjust = (id, delta) => {
    setSections((prev) =>
      prev.map((section) => {
        if (section.id !== id) {
          return section;
        }
        const nextSeconds = Math.max(MIN_SECONDS, section.seconds + delta);
        return { ...section, seconds: nextSeconds };
      })
    );
  };

  const primaryLabel = isRunning
    ? 'Pause'
    : isFinished
    ? 'Restart'
    : hasStarted
    ? 'Resume'
    : 'Start';
  const primaryAction = isRunning ? handlePausePress : handleStartPress;
  const secondaryLabel = isRunning ? 'Next section' : 'Reset';
  const secondaryDisabled = !isRunning && !hasStarted && !isFinished;

  return (
    <SafeAreaView style={styles.container}>
      <ExpoStatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Pitch Timer</Text>
          <Text style={styles.subtitle}>
            Structure your pitch, stay on pace, and keep your eyes off the screen.
          </Text>
        </View>

        <View style={styles.timerCard}>
          <View style={styles.timerHeaderRow}>
            <Text style={styles.timerLabel}>
              {isFinished ? 'Pitch complete' : 'Current section'}
            </Text>
            <Text style={styles.timerCount}>
              {Math.min(currentIndex + 1, sections.length)}/{sections.length}
            </Text>
          </View>
          <Text style={styles.currentTitle}>
            {isFinished ? 'Nice work - you finished strong.' : activeSection?.title}
          </Text>
          <Text style={styles.timerValue}>{formatTime(remainingSeconds)}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: toPercent(sectionProgress) }]} />
          </View>
          <View style={styles.timerMeta}>
            <Text style={styles.metaText}>{formatTime(elapsedSeconds)} elapsed</Text>
            <Text style={styles.metaText}>{formatTime(totalSeconds)} total</Text>
          </View>
          <View style={styles.progressTrackSmall}>
            <View style={[styles.progressFillSmall, { width: toPercent(overallProgress) }]} />
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={primaryAction}
            style={({ pressed }) => [
              styles.button,
              styles.buttonPrimary,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonPrimaryText}>{primaryLabel}</Text>
          </Pressable>
          <Pressable
            onPress={isRunning ? handleNextPress : handleResetPress}
            disabled={secondaryDisabled}
            style={({ pressed }) => [
              styles.button,
              styles.buttonSecondary,
              pressed && styles.buttonPressed,
              secondaryDisabled && styles.buttonDisabled,
            ]}
          >
            <Text
              style={[
                styles.buttonSecondaryText,
                secondaryDisabled && styles.buttonDisabledText,
              ]}
            >
              {secondaryLabel}
            </Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeader}>Pitch sections</Text>
          <Pressable
            onPress={handleAddSection}
            disabled={isRunning}
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.addButtonPressed,
              isRunning && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.addButtonText}>Add section</Text>
          </Pressable>
        </View>

        {sections.map((section, index) => {
          const isActive = index === currentIndex;
          return (
            <View
              key={section.id}
              style={[styles.sectionCard, isActive && styles.sectionActive]}
            >
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionNumber}>{index + 1}</Text>
                <TextInput
                  value={section.title}
                  onChangeText={(text) => handleTitleChange(section.id, text)}
                  style={[
                    styles.sectionTitleInput,
                    isRunning && styles.sectionTitleInputDisabled,
                  ]}
                  editable={!isRunning}
                  placeholder="Section title"
                  placeholderTextColor={COLORS.muted}
                />
              </View>
              <View style={styles.sectionControlsRow}>
                <Pressable
                  onPress={() => handleTimeAdjust(section.id, -STEP_SECONDS)}
                  disabled={isRunning || section.seconds <= MIN_SECONDS}
                  style={({ pressed }) => [
                    styles.timeButton,
                    pressed && styles.buttonPressed,
                    (isRunning || section.seconds <= MIN_SECONDS) && styles.buttonDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.timeButtonText,
                      (isRunning || section.seconds <= MIN_SECONDS) &&
                        styles.buttonDisabledText,
                    ]}
                  >
                    -15s
                  </Text>
                </Pressable>
                <View style={styles.sectionTime}>
                  <Text style={styles.sectionTimeValue}>{formatTime(section.seconds)}</Text>
                  <Text style={styles.sectionTimeLabel}>section</Text>
                </View>
                <Pressable
                  onPress={() => handleTimeAdjust(section.id, STEP_SECONDS)}
                  disabled={isRunning}
                  style={({ pressed }) => [
                    styles.timeButton,
                    pressed && styles.buttonPressed,
                    isRunning && styles.buttonDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.timeButtonText,
                      isRunning && styles.buttonDisabledText,
                    ]}
                  >
                    +15s
                  </Text>
                </Pressable>
              </View>
              <View style={styles.sectionFooter}>
                <Text style={styles.sectionNote}>
                  {isActive
                    ? isRunning
                      ? 'Live now. Haptic cues in the final seconds.'
                      : 'Ready when you press start.'
                    : index === currentIndex + 1
                    ? 'Up next.'
                    : 'Queued.'}
                </Text>
                {!isRunning && sections.length > 1 ? (
                  <Pressable
                    onPress={() => handleRemoveSection(section.id)}
                    style={({ pressed }) => [
                      styles.removeButton,
                      pressed && styles.removeButtonPressed,
                    ]}
                  >
                    <Text style={styles.removeButtonText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}

        <View style={styles.footerCard}>
          <Text style={styles.footerTitle}>Quiet guidance</Text>
          <Text style={styles.footerText}>
            Pitch Timer uses subtle haptics in the final 3 seconds of each segment and a gentle
            confirmation as you transition, keeping your delivery smooth and screen-free.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const COLORS = {
  background: '#F8F5F2',
  card: '#FFFFFF',
  text: '#1B1B1F',
  muted: '#5F6368',
  border: '#E5E1DC',
  accent: '#FF6B4A',
  accentSoft: '#FFE4DD',
  accentDeep: '#E74E2D',
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: TOP_PADDING,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.muted,
    lineHeight: 20,
  },
  timerCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 18,
  },
  timerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  timerLabel: {
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: COLORS.muted,
  },
  timerCount: {
    fontSize: 13,
    color: COLORS.muted,
  },
  currentTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 10,
  },
  timerValue: {
    fontSize: 42,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  timerMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  progressTrackSmall: {
    marginTop: 8,
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  progressFillSmall: {
    height: '100%',
    backgroundColor: COLORS.accentDeep,
  },
  controls: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  button: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: {
    backgroundColor: COLORS.accent,
  },
  buttonSecondary: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  buttonPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonSecondaryText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  buttonPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonDisabledText: {
    color: COLORS.muted,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  addButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addButtonPressed: {
    opacity: 0.8,
  },
  addButtonText: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  sectionNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    color: '#FFFFFF',
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '700',
  },
  sectionTitleInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    backgroundColor: 'transparent',
    paddingVertical: 4,
  },
  sectionTitleInputDisabled: {
    color: COLORS.muted,
  },
  sectionControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  timeButtonText: {
    color: COLORS.text,
    fontWeight: '600',
  },
  sectionTime: {
    alignItems: 'center',
    minWidth: 90,
  },
  sectionTimeValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  sectionTimeLabel: {
    fontSize: 12,
    color: COLORS.muted,
  },
  sectionFooter: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionNote: {
    fontSize: 12,
    color: COLORS.muted,
    flex: 1,
    paddingRight: 12,
  },
  removeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  removeButtonPressed: {
    opacity: 0.8,
  },
  removeButtonText: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },
  footerCard: {
    marginTop: 6,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  footerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  footerText: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 18,
  },
});
