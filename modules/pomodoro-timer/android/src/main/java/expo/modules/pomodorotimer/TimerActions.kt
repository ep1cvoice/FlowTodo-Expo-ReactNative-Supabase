package expo.modules.pomodorotimer

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

private const val PREFS = "pomodoro_timer"
private const val KEY_ACTIONS = "actions"
// Identifier of the end notification scheduled through expo-notifications.
private const val END_NOTIFICATION_ID = "pomodoro-end"

/**
 * Button taps waiting for the app to apply them to the session. Stored on disk with the time of
 * the tap, so nothing is lost or mistimed if the app is not running.
 */
object TimerActions {
  @Volatile
  var listener: (() -> Unit)? = null

  @Synchronized
  fun add(context: Context, action: String, sessionId: String, at: Long) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = JSONArray(prefs.getString(KEY_ACTIONS, "[]"))
    list.put(JSONObject().put("action", action).put("sessionId", sessionId).put("at", at))
    prefs.edit().putString(KEY_ACTIONS, list.toString()).commit()
  }

  /** Returns the waiting actions as a JSON array and forgets them. */
  @Synchronized
  fun take(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = prefs.getString(KEY_ACTIONS, "[]") ?: "[]"
    prefs.edit().remove(KEY_ACTIONS).commit()
    return list
  }
}

class TimerActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    val state = TimerState.fromBundle(intent.getBundleExtra(EXTRA_STATE) ?: return)
    val now = System.currentTimeMillis()

    TimerActions.add(context, action, state.sessionId, now)

    // Answer the tap at once; the app corrects the notification when it applies the action.
    when (action) {
      ACTION_PAUSE -> TimerNotification.show(context, state.paused(now))
      ACTION_RESUME -> TimerNotification.show(context, state.resumed(now))
      ACTION_STOP -> TimerNotification.hide(context)
    }

    val listener = TimerActions.listener
    if (listener != null) {
      listener()
    } else if (action != ACTION_RESUME) {
      // Nothing is running to cancel the end notification: it must not ring for this session.
      cancelEndNotification(context)
    }
  }

  // The same broadcast expo-notifications sends itself to cancel a scheduled notification. It is
  // distributed prebuilt, so its Kotlin API cannot be linked from a local module. Check this
  // against NotificationsService.removeScheduledNotifications when upgrading expo-notifications.
  private fun cancelEndNotification(context: Context) {
    val event = "expo.modules.notifications.NOTIFICATION_EVENT"
    val receiver = context.packageManager
      .queryBroadcastReceivers(Intent(event).setPackage(context.packageName), 0)
      .firstOrNull()?.activityInfo ?: return
    context.sendBroadcast(
      Intent(event, Uri.parse("expo-notifications://notifications/scheduled"))
        .setComponent(ComponentName(receiver.packageName, receiver.name))
        .putExtra("type", "removeSelected")
        .putExtra("identifiers", arrayOf(END_NOTIFICATION_ID))
    )
  }
}
