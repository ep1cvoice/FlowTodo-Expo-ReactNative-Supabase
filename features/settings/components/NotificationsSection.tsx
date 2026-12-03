import { strings } from '@/shared/lib/strings';
import { useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { Bell, BellRing } from 'lucide-react-native';
import SettingsSection from '@/features/settings/components/SettingsSection';
import { useSettingsStyles } from '@/features/settings/components/settingsStyles';
import { useNotificationPermission } from '@/features/pomodoro/lib/useNotificationPermission';
import { useExactAlarmPermission } from '@/features/pomodoro/lib/useExactAlarmPermission';
import { describeNotificationPermission } from '@/features/pomodoro/lib/notificationPermissionView';
import {
  setNotificationPrefs,
  useNotificationPrefs,
} from '@/features/pomodoro/lib/notifications/preferences';
import { sendTestNotification } from '@/features/pomodoro/lib/notifications';
import { isOngoingTimerSupported } from '@/features/pomodoro/lib/ongoingTimer';
import type { NotificationPermissionState } from '@/features/pomodoro/lib/notifications/types';
import { useToast } from '@/shared/providers/ToastContext';
import { isWeb } from '@/shared/lib/platform';

interface NotificationsSectionProps {
  open: boolean;
  onToggle: () => void;
}

// Why a test notification could not be shown, for each permission state but `granted`.
function testFailureMessage(state: NotificationPermissionState): string {
  if (state === 'unsupported') return strings.pomodoro.notificationsUnsupported;
  if (state === 'denied') {
    return isWeb
      ? strings.pomodoro.notificationsBlockedWeb
      : strings.pomodoro.notificationsBlockedNative;
  }
  return strings.settings.notifications.testNotAllowed;
}

export default function NotificationsSection({ open, onToggle }: NotificationsSectionProps) {
  const { colors, styles } = useSettingsStyles();
  const { showToast } = useToast();
  const { state, promptSuppressed, request } = useNotificationPermission();
  const { prefs, loaded } = useNotificationPrefs();
  const exactAlarm = useExactAlarmPermission();
  const [testing, setTesting] = useState(false);

  const view = state ? describeNotificationPermission(state, promptSuppressed, isWeb) : null;
  const action =
    view?.action === 'request'
      ? { label: strings.pomodoro.notificationsEnable, onPress: () => void request() }
      : view?.action === 'openSettings'
        ? {
            label: strings.pomodoro.notificationsOpenSettings,
            onPress: () => void Linking.openSettings(),
          }
        : null;

  const handleEnabledChange = (next: boolean) => {
    setNotificationPrefs({ enabled: next });
    // Turning them on is a user gesture: the one moment a browser lets the app ask.
    if (next && state === 'default') void request();
  };

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    try {
      // Ask first (still inside the press), so the test works on the first try.
      if (state === 'default') await request();
      const result = await sendTestNotification({ sound: prefs.sound });
      if (result === 'granted') showToast(strings.settings.notifications.testSent);
      else showToast(testFailureMessage(result), 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <SettingsSection
      title={strings.settings.notifications.title}
      Icon={Bell}
      open={open}
      onToggle={onToggle}
    >
      {open ? (
        <>
          <Text style={styles.label}>{strings.settings.notifications.permission}</Text>
          {view ? <Text style={styles.description}>{view.text}</Text> : null}
          {action ? (
            <View style={styles.actionRow}>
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

          {/* Android 12+ only: without it the end notification can come minutes late. */}
          {state === 'granted' && exactAlarm.state === 'default' ? (
            <>
              <Text style={styles.label}>{strings.settings.notifications.exactAlarm}</Text>
              <Text style={styles.description}>{strings.pomodoro.exactAlarmOff}</Text>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void exactAlarm.request()}
                  style={({ pressed, hovered }) => [
                    styles.primaryBtn,
                    (hovered || pressed) && styles.primaryBtnPressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>{strings.pomodoro.exactAlarmAllow}</Text>
                </Pressable>
              </View>
            </>
          ) : null}

          <View style={styles.switchRow}>
            <View style={styles.switchRowText}>
              <Text style={styles.label}>{strings.settings.notifications.pomodoroEnd}</Text>
              <Text style={styles.description}>
                {strings.settings.notifications.pomodoroEndHint}
              </Text>
            </View>
            <Switch
              value={prefs.enabled}
              onValueChange={handleEnabledChange}
              disabled={!loaded}
              trackColor={{ false: colors.borderColor, true: colors.primary }}
              accessibilityLabel={strings.settings.notifications.pomodoroEnd}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchRowText}>
              <Text style={styles.label}>{strings.settings.notifications.sound}</Text>
              <Text style={styles.description}>{strings.settings.notifications.soundHint}</Text>
            </View>
            <Switch
              value={prefs.sound}
              onValueChange={(next) => setNotificationPrefs({ sound: next })}
              disabled={!loaded || !prefs.enabled}
              trackColor={{ false: colors.borderColor, true: colors.primary }}
              accessibilityLabel={strings.settings.notifications.sound}
            />
          </View>

          {isOngoingTimerSupported ? (
            <View style={styles.switchRow}>
              <View style={styles.switchRowText}>
                <Text style={styles.label}>{strings.settings.notifications.timer}</Text>
                <Text style={styles.description}>{strings.settings.notifications.timerHint}</Text>
              </View>
              <Switch
                value={prefs.timer}
                onValueChange={(next) => setNotificationPrefs({ timer: next })}
                disabled={!loaded || !prefs.enabled}
                trackColor={{ false: colors.borderColor, true: colors.primary }}
                accessibilityLabel={strings.settings.notifications.timer}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={testing || state === 'unsupported'}
            onPress={handleTest}
            style={({ pressed, hovered }) => [
              styles.secondaryBtn,
              (hovered || pressed) && styles.secondaryBtnPressed,
              (testing || state === 'unsupported') && styles.primaryBtnDisabled,
            ]}
          >
            <View style={styles.btnContent}>
              <BellRing size={16} color={colors.textPrimary} />
              <Text style={styles.secondaryBtnText}>{strings.settings.notifications.test}</Text>
            </View>
          </Pressable>
          <Text style={styles.description}>{strings.settings.notifications.testHint}</Text>
        </>
      ) : null}
    </SettingsSection>
  );
}
