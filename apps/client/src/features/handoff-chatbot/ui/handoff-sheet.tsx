import { CHATBOT_SUMMARY_MAX_LENGTH, type ChatbotHandoffTarget } from '@taekbae/types';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getHandoffTargetLabel, HANDOFF_TARGET_OPTIONS } from '@/entities/chatbot';
import { Button, Chip, makeStyles, motion, TextField, Typography, useTheme } from '@/shared/ui';

import type { CouncilPicker } from '../model/use-handoff-chatbot';

export interface HandoffSheetProps {
  visible: boolean;
  target: ChatbotHandoffTarget | undefined;
  onChangeTarget: (target: ChatbotHandoffTarget) => void;
  /** 학생생활안전부 선생님 이름. 정해지지 않았으면 부서 이름만 보인다. */
  staffName: string | undefined;
  /** 학생회를 골랐을 때 보여 줄 학생 목록 */
  council: CouncilPicker | undefined;
  canSubmit: boolean;
  summary: string;
  onChangeSummary: (summary: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  isSubmitting: boolean;
  error: string | null;
}

/** 이만큼(px) 끌어 내리거나, 이 속도(px/ms)보다 빠르게 쓸어 내리면 닫는다. */
const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 0.8;

/**
 * 담당자 연결 시트: 연결 대상을 고르고, 담당자에게 첫 메시지로 갈 상담 요약을 확인·수정한다.
 * 손잡이·제목을 아래로 끌어 내리거나 바깥을 누르면 닫힌다.
 * 시안 없음 — 디자인 미대조. 모양은 `ActionSheet` 와 맞췄다.
 */
export function HandoffSheet({
  visible,
  target,
  onChangeTarget,
  staffName,
  council,
  canSubmit,
  summary,
  onChangeSummary,
  onSubmit,
  onClose,
  isSubmitting,
  error,
}: HandoffSheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  const [translateY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (visible) translateY.setValue(0);
  }, [visible, translateY]);

  const panResponder = useMemo(() => {
    const settle = () =>
      Animated.timing(translateY, {
        toValue: 0,
        duration: motion.fast,
        useNativeDriver: true,
      }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !isSubmitting,
      onMoveShouldSetPanResponder: (_event, { dy }) => !isSubmitting && dy > 0,
      onPanResponderMove: (_event, { dy }) => translateY.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_event, { dy, vy }) => {
        // 끌어 내린 자리에서 그대로 사라지게, 닫을 때는 위치를 되돌리지 않는다(다시 열 때 되돌린다).
        if (dy > DISMISS_DISTANCE || (dy > 0 && vy > DISMISS_VELOCITY)) onClose();
        else settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [isSubmitting, onClose, translateY]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="닫기"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.avoider}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + spacing.xl, transform: [{ translateY }] },
          ]}
        >
          <View testID="handoff-sheet-handle" style={styles.header} {...panResponder.panHandlers}>
            <View style={styles.grabber} />
            <Typography variant="sectionTitle" accessibilityRole="header">
              담당자에게 연결
            </Typography>
            <Typography color="textSecondary">
              연결하면 상담 요약이 첫 메시지로 전달되고 1:1 채팅방이 열려요.
            </Typography>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            bounces={false}
          >
            <View accessibilityRole="radiogroup" style={styles.options}>
              {HANDOFF_TARGET_OPTIONS.map((option) => {
                const selected = option.value === target;
                const label = getHandoffTargetLabel(option, staffName);
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityLabel={`${label}, ${option.description}`}
                    accessibilityState={{ checked: selected, disabled: isSubmitting }}
                    disabled={isSubmitting}
                    onPress={() => onChangeTarget(option.value)}
                    style={({ pressed }) => [
                      styles.option,
                      selected && styles.optionSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      {selected && <View style={styles.radioDot} />}
                    </View>
                    <View style={styles.optionText}>
                      <Typography variant="bodyMStrong">{label}</Typography>
                      <Typography variant="caption" color="textSecondary">
                        {option.description}
                      </Typography>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {council && (
              <View style={styles.council}>
                <Typography variant="bodyMStrong" color="textSecondary">
                  누구와 이야기할까요?
                </Typography>
                {council.isLoading ? (
                  <ActivityIndicator
                    color={colors.textBrand}
                    accessibilityLabel="학생회 목록 불러오는 중"
                  />
                ) : council.error !== null ? (
                  <>
                    <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                      {`학생회 목록을 불러오지 못했어요. ${council.error}`}
                    </Typography>
                    <Button label="다시 시도" variant="outline" size="m" onPress={council.retry} />
                  </>
                ) : council.assignees.length === 0 ? (
                  <Typography color="textSecondary">
                    지금 연결할 수 있는 학생회 학생이 없어요. 다른 담당자를 골라 주세요.
                  </Typography>
                ) : (
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel="학생회 학생"
                    style={styles.chips}
                  >
                    {council.assignees.map(({ id, name }) => (
                      <Chip
                        key={id}
                        label={name}
                        selected={id === council.selectedId}
                        disabled={isSubmitting}
                        onPress={() => council.select(id)}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}

            <TextField
              label="상담 요약"
              value={summary}
              onChangeText={onChangeSummary}
              placeholder="담당자에게 전할 내용을 적어 주세요"
              helperText={`비워 두면 최근 질문으로 요약을 만들어요. (${summary.length}/${CHATBOT_SUMMARY_MAX_LENGTH})`}
              maxLength={CHATBOT_SUMMARY_MAX_LENGTH}
              editable={!isSubmitting}
              multiline
            />

            {error !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {error}
              </Typography>
            )}

            <View style={styles.actions}>
              <Button
                label="취소"
                variant="outline"
                disabled={isSubmitting}
                onPress={onClose}
                style={styles.action}
              />
              <Button
                label="연결하기"
                variant="brand"
                loading={isSubmitting}
                disabled={!canSubmit || isSubmitting}
                onPress={onSubmit}
                style={styles.action}
              />
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  scrim: { backgroundColor: colors.bgScrim },
  avoider: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.bgSurface,
  },
  content: { gap: spacing.lg, paddingHorizontal: spacing.xl },
  // 이 영역을 아래로 끌면 시트가 닫힌다.
  header: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  grabber: {
    alignSelf: 'center',
    width: spacing['4xl'],
    height: spacing.xs,
    marginBottom: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
  },
  council: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
  },
  optionSelected: { borderColor: colors.borderBrand, backgroundColor: colors.bgBrandSoft },
  optionText: { flex: 1, gap: spacing['2xs'] },
  radio: {
    width: size.iconM,
    height: size.iconM,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderStrong,
  },
  radioSelected: { borderColor: colors.bgControlChecked },
  radioDot: {
    width: size.iconM / 2,
    height: size.iconM / 2,
    borderRadius: radius.full,
    backgroundColor: colors.bgControlChecked,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  pressed: { opacity: opacity.pressed },
}));
