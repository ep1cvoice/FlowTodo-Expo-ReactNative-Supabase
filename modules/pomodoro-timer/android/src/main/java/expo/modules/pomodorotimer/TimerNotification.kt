package expo.modules.pomodorotimer

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

private const val CHANNEL_ID = "pomodoro_timer"
private const val NOTIFICATION_ID = 7301
private const val ROUND_UP_MS = 999L

const val ACTION_PAUSE = "pause"
const val ACTION_RESUME = "resume"
const val ACTION_STOP = "stop"
const val EXTRA_STATE = "state"

/** Everything needed to draw the notification, so a button tap can redraw it without JavaScript. */
data class TimerState(
  val sessionId: String,
  val countDown: Boolean,
  /** Running: end of a countdown, or the moment a count-up clock was at zero (ms epoch). */
  val anchor: Long,
  /** Paused: the frozen time left (countdown) or time passed (count-up); null while running. */
  val pausedMs: Long?,
  val title: String,
  val pausedTitle: String,
  val pauseLabel: String,
  val resumeLabel: String,
  val stopLabel: String,
  val channelName: String
) {
  fun paused(now: Long) = copy(pausedMs = maxOf(0L, if (countDown) anchor - now else now - anchor))

  fun resumed(now: Long): TimerState {
    val value = pausedMs ?: return this
    return copy(anchor = if (countDown) now + value else now - value, pausedMs = null)
  }

  fun toBundle() = Bundle().also {
    it.putString("sessionId", sessionId)
    it.putBoolean("countDown", countDown)
    it.putLong("anchor", anchor)
    it.putLong("pausedMs", pausedMs ?: -1L)
    it.putString("title", title)
    it.putString("pausedTitle", pausedTitle)
    it.putString("pauseLabel", pauseLabel)
    it.putString("resumeLabel", resumeLabel)
    it.putString("stopLabel", stopLabel)
    it.putString("channelName", channelName)
  }

  companion object {
    fun fromBundle(b: Bundle) = TimerState(
      sessionId = b.getString("sessionId", ""),
      countDown = b.getBoolean("countDown"),
      anchor = b.getLong("anchor"),
      pausedMs = b.getLong("pausedMs", -1L).takeIf { it >= 0 },
      title = b.getString("title", ""),
      pausedTitle = b.getString("pausedTitle", ""),
      pauseLabel = b.getString("pauseLabel", ""),
      resumeLabel = b.getString("resumeLabel", ""),
      stopLabel = b.getString("stopLabel", ""),
      channelName = b.getString("channelName", "")
    )
  }
}

// Ongoing notification for the Pomodoro session. A running clock is drawn by Android
// (Chronometer view), so it keeps ticking while the JavaScript side is suspended.
object TimerNotification {
  fun hide(context: Context) = NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)

  fun show(context: Context, state: TimerState) {
    val manager = NotificationManagerCompat.from(context)
    val remaining = state.anchor - System.currentTimeMillis()
    val finished = state.countDown && (state.pausedMs?.let { it <= 0 } ?: (remaining <= 0))
    if (!manager.areNotificationsEnabled() || finished) {
      hide(context)
      return
    }

    // Low importance: visible in the shade and status bar, never makes a sound.
    manager.createNotificationChannel(
      NotificationChannelCompat.Builder(CHANNEL_ID, NotificationManagerCompat.IMPORTANCE_LOW)
        .setName(state.channelName)
        .setShowBadge(false)
        .build()
    )

    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

    val title = if (state.pausedMs == null) state.title else state.pausedTitle
    // The time and the buttons live in a custom view: system actions only show after expanding.
    builder
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setCustomContentView(content(context, state, remaining))
      .setContentTitle(title)
      // The custom view replaces the title, so it is repeated in the header.
      .setSubText(title)
      .setShowWhen(false)
    // A finished countdown removes itself, even if the app is no longer running.
    if (state.pausedMs == null && state.countDown) builder.setTimeoutAfter(remaining)

    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { intent ->
      builder.setContentIntent(
        PendingIntent.getActivity(
          context,
          0,
          intent,
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
      )
    }

    try {
      manager.notify(NOTIFICATION_ID, builder.build())
    } catch (e: SecurityException) {
      // The permission was revoked between the check and the call.
    }
  }

  private fun content(context: Context, state: TimerState, remaining: Long): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.pomodoro_timer_notification)
    val running = state.pausedMs == null
    if (running) {
      // The chronometer counts from the time since boot, not from the wall clock.
      // Android drops the fraction of a second, while the app rounds the time left up.
      val base = SystemClock.elapsedRealtime() +
        if (state.countDown) remaining + ROUND_UP_MS else state.anchor - System.currentTimeMillis()
      views.setChronometerCountDown(R.id.pomodoro_chronometer, state.countDown)
      views.setChronometer(R.id.pomodoro_chronometer, base, null, true)
    } else {
      val paused = state.pausedMs ?: 0L
      views.setTextViewText(
        R.id.pomodoro_paused_time,
        formatClock(if (state.countDown) paused + ROUND_UP_MS else paused)
      )
    }
    views.setViewVisibility(R.id.pomodoro_chronometer, if (running) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.pomodoro_paused_time, if (running) View.GONE else View.VISIBLE)

    views.setImageViewResource(
      R.id.pomodoro_toggle,
      if (running) R.drawable.pomodoro_ic_pause else R.drawable.pomodoro_ic_play
    )
    views.setContentDescription(
      R.id.pomodoro_toggle,
      if (running) state.pauseLabel else state.resumeLabel
    )
    views.setOnClickPendingIntent(
      R.id.pomodoro_toggle,
      action(context, if (running) ACTION_PAUSE else ACTION_RESUME, state)
    )
    views.setContentDescription(R.id.pomodoro_stop, state.stopLabel)
    views.setOnClickPendingIntent(R.id.pomodoro_stop, action(context, ACTION_STOP, state))
    return views
  }

  private fun action(context: Context, name: String, state: TimerState): PendingIntent {
    // The intent action keeps the three PendingIntents distinct.
    val intent = Intent(context, TimerActionReceiver::class.java)
      .setAction(name)
      .putExtra(EXTRA_STATE, state.toBundle())
    return PendingIntent.getBroadcast(
      context,
      0,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  private fun formatClock(ms: Long): String {
    val total = ms / 1000
    val hours = total / 3600
    val clock = "%02d:%02d".format((total % 3600) / 60, total % 60)
    return if (hours > 0) "$hours:$clock" else clock
  }
}
