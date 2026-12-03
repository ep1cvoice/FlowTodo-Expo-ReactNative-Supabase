import { Linking, Pressable, Text, View } from 'react-native';
import { usePomodoroScreenStyles } from '@/features/pomodoro/components/pomodoroScreenStyles';
import { useNotificationPermission } from '@/features/pomodoro/lib/useNotificationPermission';
import { useExactAlarmPermission } from '@/features/pomodoro/lib/useExactAlarmPermission';
import { describeNotificationPermission } from '@/features/pomodoro/lib/notificationPermissionView';
import { useNotificationPrefs } from '@/features/pomodoro/lib/notifications/preferences';
import { isWeb } from '@/shared/lib/platform';
import { strings } from '@/shared/lib/strings';

// Shows whether the "session finished" notification can be delivered and lets the user turn
// it on. Without this a blocked permission fails silently: the browser shows no prompt at all.
// The full options (on/off, sound, test) live in Settings > Notifications.
export default function PomodoroNotificationSettings() {
  const { styles } = usePomodoroScreenStyles();
  const { state, promptSuppressed, request } = useNotificationPermission();
  const { prefs, loaded } = useNotificationPrefs();
  const exactAlarm = useExactAlarmPermission();

  if (state === null || !loaded) return null;

  // Notifications work but would ring late (Android 12+ without the exact alarm permission).
  const late = prefs.enabled && state === 'granted' && exactAlarm.state === 'default';

  const view = !prefs.enabled
    ? { text: strings.pomodoro.notificationsTurnedOff, action: null }
    : late
      ? { text: strings.pomodoro.exactAlarmOff, action: 'exactAlarm' as const }
      : describeNotificationPermission(state, promptSuppressed, isWeb);

  const action =
    view.action === 'request'
      ? { label: strings.pomodoro.notificationsEnable, onPress: () => void request() }
      : view.action === 'openSettings'
        ? {
            label: strings.pomodoro.notificationsOpenSettings,
            onPress: () => void Linking.openSettings(),
          }
        : view.action === 'exactAlarm'
          ? {
              label: strings.pomodoro.exactAlarmAllow,
              onPress: () => void exactAlarm.request(),
            }
          : null;

  return (
    <>
      <View style={styles.divider} />
      <Text style={styles.sectionLabel}>{strings.pomodoro.notifications}</Text>
      <Text style={styles.description}>{view.text}</Text>
      {action ? (
        <View style={styles.durationRow}>
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            style={({ pressed, hovered }) => [
              styles.primaryBtn,
              (hovered || pressed) && styles.primaryBtnPressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>{action.label}</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}
