package com.safeguard.sos.prototype

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.app.NotificationCompat

/**
 * PROTOTYPE REFERENCE ONLY (NOT CONNECTED TO 100 / 112 / OFFICIAL NUMBERS).
 *
 * Web browsers pause microphone access when an app/tab is completely closed.
 * When packaging SafeGuard SOS into a real Android app (e.g. via Capacitor or native Kotlin),
 * this ForegroundService keeps speech-to-text listening active in the background even when
 * the main Activity is closed, waking the SOS screen if "save me", "help me", or any custom
 * user-defined phrase is detected.
 */
class AndroidVoiceGuardService : Service() {

    private var speechRecognizer: SpeechRecognizer? = null
    private val defaultTriggers = listOf("save me", "help me")
    private var customTriggers: List<String> = emptyList()

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildForegroundNotification("Listening for trigger words..."))
        initSpeechRecognizer()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        intent?.getStringArrayListExtra("customTriggers")?.let {
            customTriggers = it.map { phrase -> phrase.lowercase().trim() }
        }
        restartListening()
        return START_STICKY
    }

    private fun initSpeechRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) return
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onPartialResults(partialResults: Bundle?) {
                    checkResults(partialResults)
                }

                override fun onResults(results: Bundle?) {
                    checkResults(results)
                    restartListening()
                }

                override fun onError(error: Int) {
                    restartListening()
                }

                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }
    }

    private fun checkResults(bundle: Bundle?) {
        val matches = bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: return
        val activeTriggers = (defaultTriggers + customTriggers).distinct()

        for (spoken in matches) {
            val normalized = spoken.lowercase()
            val matchedPhrase = activeTriggers.firstOrNull { normalized.contains(it) }
            if (matchedPhrase != null) {
                triggerSosWakeup(matchedPhrase)
                break
            }
        }
    }

    private fun triggerSosWakeup(phrase: String) {
        // Prototype only: launch app UI to capture GPS + 1-min camera/audio and alert family/friends.
        // Do NOT hardcode 100 / 112 / police numbers here.
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            putExtra("sosTriggeredByVoice", true)
            putExtra("matchedPhrase", phrase)
        }
        if (launchIntent != null) {
            startActivity(launchIntent)
        }
    }

    private fun restartListening() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
        }
        speechRecognizer?.startListening(intent)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "SafeGuard Voice Guard",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun buildForegroundNotification(text: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SafeGuard SOS Active")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        speechRecognizer = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "safeguard_voice_guard"
        private const val NOTIFICATION_ID = 1001
    }
}
