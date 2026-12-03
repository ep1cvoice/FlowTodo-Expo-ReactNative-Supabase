package expo.modules.pomodorotimer

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val ACTION_EVENT = "onAction"

class ShowOptions : Record {
  @Field var sessionId: String = ""
  @Field var countDown: Boolean = true
  @Field var anchor: Double = 0.0
  @Field var pausedMs: Double? = null
  @Field var title: String = ""
  @Field var pausedTitle: String = ""
  @Field var pauseLabel: String = ""
  @Field var resumeLabel: String = ""
  @Field var stopLabel: String = ""
  @Field var channelName: String = ""
}

class PomodoroTimerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PomodoroTimer")

    Events(ACTION_EVENT)

    OnCreate {
      TimerActions.listener = { sendEvent(ACTION_EVENT, emptyMap<String, Any>()) }
    }

    OnDestroy {
      TimerActions.listener = null
    }

    AsyncFunction("show") { o: ShowOptions ->
      TimerNotification.show(
        context,
        TimerState(
          sessionId = o.sessionId,
          countDown = o.countDown,
          anchor = o.anchor.toLong(),
          pausedMs = o.pausedMs?.toLong(),
          title = o.title,
          pausedTitle = o.pausedTitle,
          pauseLabel = o.pauseLabel,
          resumeLabel = o.resumeLabel,
          stopLabel = o.stopLabel,
          channelName = o.channelName
        )
      )
    }

    AsyncFunction("hide") {
      TimerNotification.hide(context)
    }

    AsyncFunction("takeActions") {
      TimerActions.take(context)
    }
  }
}
