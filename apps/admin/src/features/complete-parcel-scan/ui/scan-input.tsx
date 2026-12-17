import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Pressable,
  TextInput,
  type TextInputInstance,
  type TextInputSubmitEditingEvent,
  View,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

import { scanBarcodeXml } from '@/shared/assets/scan-barcode';
import { makeStyles, Typography, useTheme } from '@/shared/ui';

export interface ScanInputProps {
  /** 화면이 보이는 동안 true — 포커스를 잡고, 빠지면 다시 잡는다. false 면 잡지 않는다. */
  active: boolean;
  onSubmit: (value: string) => void;
}

/** 스크린 리더를 쓰는 중인지. 켜져 있으면 포커스를 억지로 되찾지 않는다 (읽는 위치를 빼앗지 않게). */
function useScreenReaderEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (alive) setEnabled(value);
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled);
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

/**
 * 바코드 스캐너 입력칸. 스캐너는 키보드처럼 `값 + Enter` 를 보내므로 Enter 마다 값을 넘기고 바로 비운다.
 *
 * - 스캐너 모드(기본): 화면 키보드를 띄우지 않고 포커스만 쥔다. 포커스를 놓쳐도 다시 잡아 다음 스캔을 놓치지 않는다.
 * - 직접 입력 모드: 바코드가 안 읽힐 때 '직접 입력'을 누르면 화면 키보드가 뜬다.
 *   완료를 누르거나 바깥을 눌러 키보드가 닫히면 스캐너 모드로 돌아간다.
 */
export function ScanInput({ active, onSubmit }: ScanInputProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [value, setValue] = useState('');
  const [manual, setManual] = useState(false);
  const screenReaderEnabled = useScreenReaderEnabled();
  const keepFocus = active && !screenReaderEnabled && !manual;

  // 타이머·AppState·blur 콜백 안에서 최신 값을 보려고 ref 에 둔다.
  const keepFocusRef = useRef(keepFocus);
  const manualRef = useRef(manual);
  /** 모드를 바꾸느라 일부러 blur 하는 동안에는 onBlur 를 무시한다. */
  const switchingRef = useRef(false);
  const refocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearRefocusTimer = () => {
    if (refocusTimerRef.current !== null) clearTimeout(refocusTimerRef.current);
    refocusTimerRef.current = null;
  };

  // 탭 화면은 다른 탭으로 가도 언마운트되지 않는다 — 안 보일 때 포커스를 쥐고 있으면 다른 화면 입력을 가로챈다.
  useEffect(() => {
    if (!active) return;
    const input = inputRef.current;
    return () => {
      // 아래 blur 로 들어오는 onBlur 가 포커스를 되찾지 않게 먼저 끈다.
      keepFocusRef.current = false;
      clearRefocusTimer();
      setManual(false);
      input?.blur();
    };
  }, [active]);

  // 스캐너 모드가 되면(화면 진입, 직접 입력 종료) 포커스를 잡는다. 화면 키보드는 뜨지 않는다.
  useEffect(() => {
    keepFocusRef.current = keepFocus;
    if (keepFocus) inputRef.current?.focus();
  }, [keepFocus]);

  // 직접 입력으로 바꾸면 한 번 놓았다가 다시 잡아야 화면 키보드가 뜬다.
  useEffect(() => {
    manualRef.current = manual;
    if (!manual) return;
    const input = inputRef.current;
    switchingRef.current = true;
    input?.blur();
    const timer = setTimeout(() => {
      switchingRef.current = false;
      input?.focus();
    }, 0);
    return () => {
      clearTimeout(timer);
      switchingRef.current = false;
    };
  }, [manual]);

  // 앱이 백그라운드에 다녀오면 포커스가 풀려 있다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && keepFocusRef.current) inputRef.current?.focus();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => clearRefocusTimer, []);

  const handleBlur = () => {
    if (switchingRef.current) return;
    // 직접 입력 중 키보드가 닫히면(완료·바깥 누름) 스캐너 모드로 돌아간다 — 포커스는 위 effect 가 다시 잡는다.
    if (manualRef.current) {
      setManual(false);
      return;
    }
    if (!keepFocusRef.current) return;
    // 누른 버튼의 onPress 가 먼저 끝나도록 한 틱 미룬다. blur 가 연달아 나도 타이머가 쌓이지 않게 한다.
    clearRefocusTimer();
    refocusTimerRef.current = setTimeout(() => {
      refocusTimerRef.current = null;
      if (keepFocusRef.current) inputRef.current?.focus();
    }, 0);
  };

  // 스캐너는 마지막 글자와 Enter 를 거의 동시에 보내 `value` state 가 아직 갱신 전일 수 있다 — 이벤트의 값을 쓴다.
  const handleSubmit = (event: TextInputSubmitEditingEvent) => {
    onSubmit(event.nativeEvent.text);
    // 연속 스캔을 막지 않도록 요청을 기다리지 않고 비운다. 요청 중인 같은 값은 model 이 무시한다.
    setValue('');
  };

  const toggleManual = () => {
    // 닫을 때는 blur 만 하면 handleBlur 가 스캐너 모드로 돌린다.
    if (manual) inputRef.current?.blur();
    else setManual(true);
  };

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Typography variant="bodyMStrong" color="textSecondary">
          바코드 입력
        </Typography>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={manual ? '직접 입력 닫기' : '운송장 번호 직접 입력'}
          onPress={toggleManual}
          hitSlop={8}
          style={({ pressed }) => [styles.manualButton, pressed && styles.pressed]}
        >
          <Typography variant="caption" color="textSecondary">
            {manual ? '입력 닫기' : '직접 입력'}
          </Typography>
        </Pressable>
      </View>
      <View style={styles.field}>
        <SvgXml
          xml={scanBarcodeXml}
          width={size.iconM}
          height={size.iconM}
          color={colors.textTertiary}
        />
        <TextInput
          ref={inputRef}
          testID="scan-input"
          accessibilityLabel="운송장 바코드 입력"
          accessibilityHint="스캐너로 바코드를 찍으면 도착 처리돼요."
          value={value}
          onChangeText={setValue}
          onSubmitEditing={handleSubmit}
          onBlur={handleBlur}
          // 스캐너는 하드웨어 키보드라 화면 키보드가 필요 없다. 직접 입력할 때만 띄운다.
          showSoftInputOnFocus={manual}
          // 스캐너 모드는 연속 스캔을 위해 포커스를 유지, 직접 입력은 완료 시 키보드를 닫는다.
          submitBehavior={manual ? 'blurAndSubmit' : 'submit'}
          returnKeyType="done"
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder={manual ? '운송장 번호를 입력해 주세요' : '스캐너로 바코드를 찍어 주세요'}
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing, typography }) => ({
  container: { alignSelf: 'stretch', gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  manualButton: { minHeight: size.touchTarget - spacing.lg, justifyContent: 'center' },
  pressed: { opacity: opacity.pressed },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: size.field,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: 0,
    color: colors.textPrimary,
    // 웹 브라우저의 기본 초점 외곽선을 끈다(테두리로 초점을 보여 준다).
    outlineStyle: 'solid',
    outlineWidth: 0,
    fontFamily: typography.bodyL.fontFamily,
    fontSize: typography.bodyL.fontSize,
  },
}));
