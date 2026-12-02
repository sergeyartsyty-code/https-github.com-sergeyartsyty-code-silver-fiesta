package com.ivvo.tv.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.max

/**
 * Smooth native 24kHz 16-bit mono PCM audio stream player built on Android AudioTrack.
 *
 * Designed specifically for mobile networks & VPNs:
 * - Pre-buffers a configurable jitter cushion (450ms in Stable mode) after idle/underrun
 *   so 200ms SSE network bursts play continuously without micro-pauses or choppy audio
 * - 1.0-second AudioTrack hardware buffer prevents HAL underruns mid-sentence
 * - Wide hysteresis on catchup speed (only engages 1.08x above 5.5s backlog) so
 *   qualcomm/MIUI AudioTrack playbackParams doesn't stutter during normal speech
 * - Supports instant pause/resume & smooth ducking callbacks
 */
class LivePcmAudioPlayer(
    private val sampleRateHz: Int = 24000,
    private val onSpeakingStateChanged: (Boolean) -> Unit = {}
) {
    private val bytesPerSec = sampleRateHz * 2 // 16-bit mono = 2 bytes per sample
    private val maxBacklogBytes = bytesPerSec * 16L
    private val trimTargetBytes = bytesPerSec * 7L

    private val queue = LinkedBlockingQueue<ByteArray>()
    private val queuedBytes = AtomicLong(0L)
    private val running = AtomicBoolean(false)

    @Volatile
    private var paused: Boolean = false

    @Volatile
    private var jitterCushionMs: Long = 450L

    @Volatile
    private var volume: Float = 1.0f

    @Volatile
    private var isSpeakingNow: Boolean = false

    private var workerThread: Thread? = null
    private var audioTrack: AudioTrack? = null

    fun setStableMode(stable: Boolean) {
        jitterCushionMs = if (stable) 450L else 180L
    }

    fun setPaused(isPaused: Boolean) {
        paused = isPaused
        val track = audioTrack
        if (track != null && running.get()) {
            try {
                if (isPaused) {
                    if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
                        track.pause()
                    }
                    notifySpeaking(false)
                } else {
                    if (track.playState != AudioTrack.PLAYSTATE_PLAYING) {
                        track.play()
                    }
                }
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    @Synchronized
    fun start() {
        if (running.get()) return
        running.set(true)
        paused = false
        queue.clear()
        queuedBytes.set(0L)

        val minBuf = AudioTrack.getMinBufferSize(
            sampleRateHz,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        val bufferSize = max(minBuf * 6, bytesPerSec) // ~1.0s hardware ring buffer for zero HAL underrun

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRateHz)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(bufferSize)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        track.setVolume(volume.coerceIn(0f, 1f))
        track.play()
        audioTrack = track

        workerThread = Thread({
            playbackLoop(track)
        }, "IVVO-PCM-AudioTrack").apply {
            priority = Thread.MAX_PRIORITY
            isDaemon = true
            start()
        }
    }

    fun enqueue(pcmBytes: ByteArray) {
        if (pcmBytes.isEmpty()) return
        if (!running.get()) {
            start()
        }
        queue.offer(pcmBytes)
        val total = queuedBytes.addAndGet(pcmBytes.size.toLong())

        // Only trim oldest buffered frames if queue falls severely behind (> 16 seconds)
        if (total > maxBacklogBytes) {
            while (queuedBytes.get() > trimTargetBytes) {
                val dropped = queue.poll() ?: break
                queuedBytes.addAndGet(-dropped.size.toLong())
            }
        }
    }

    fun setVolume(newVolume: Float) {
        val clamped = newVolume.coerceIn(0f, 1f)
        volume = clamped
        try {
            audioTrack?.setVolume(clamped)
        } catch (_: Exception) {
            // ignore if track not ready
        }
    }

    @Synchronized
    fun stop() {
        running.set(false)
        paused = false
        queue.clear()
        queuedBytes.set(0L)
        workerThread?.interrupt()
        workerThread = null

        val track = audioTrack
        audioTrack = null
        if (track != null) {
            try {
                if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
                    track.pause()
                }
                track.flush()
                track.stop()
            } catch (_: Exception) {
                // ignore
            } finally {
                try {
                    track.release()
                } catch (_: Exception) {
                    // ignore
                }
            }
        }
        notifySpeaking(false)
    }

    private fun playbackLoop(track: AudioTrack) {
        var lastAudioPlayedAtMs = 0L
        var currentSpeed = 1.0f
        var waitingForCushion = true
        var cushionWaitStartMs = 0L

        while (running.get()) {
            try {
                if (paused) {
                    Thread.sleep(80L)
                    continue
                }

                // After idle / buffer underrun, accumulate ~450ms jitter cushion before starting playback
                // (with 700ms max wait so short isolated remarks still play immediately)
                if (waitingForCushion) {
                    val bufferedMs = (queuedBytes.get() * 1000L) / bytesPerSec
                    if (bufferedMs == 0L) {
                        cushionWaitStartMs = 0L
                        if (isSpeakingNow && System.currentTimeMillis() - lastAudioPlayedAtMs > 700L) {
                            notifySpeaking(false)
                        }
                        Thread.sleep(40L)
                        continue
                    }
                    if (cushionWaitStartMs == 0L) {
                        cushionWaitStartMs = System.currentTimeMillis()
                    }
                    val waitedMs = System.currentTimeMillis() - cushionWaitStartMs
                    if (bufferedMs < jitterCushionMs && waitedMs < 700L) {
                        Thread.sleep(35L)
                        continue
                    }
                    waitingForCushion = false
                    cushionWaitStartMs = 0L
                }

                val chunk = queue.poll(140, TimeUnit.MILLISECONDS)
                val now = System.currentTimeMillis()

                if (chunk == null) {
                    // Queue went empty -> re-arm jitter cushion before next phrase starts
                    waitingForCushion = true
                    if (isSpeakingNow && now - lastAudioPlayedAtMs > 700L) {
                        notifySpeaking(false)
                    }
                    continue
                }

                queuedBytes.addAndGet(-chunk.size.toLong())
                if (!isSpeakingNow) {
                    notifySpeaking(true)
                }

                // Wide hysteresis prevents Xiaomi/Qualcomm HAL stutters during normal speech
                val backlogMs = (queuedBytes.get() * 1000L) / bytesPerSec
                val targetSpeed = when {
                    backlogMs > 8000L -> 1.14f
                    backlogMs > 5500L -> 1.07f
                    backlogMs < 2400L -> 1.00f
                    else -> currentSpeed
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && targetSpeed != currentSpeed) {
                    try {
                        val params = track.playbackParams
                        params.speed = targetSpeed
                        track.playbackParams = params
                        currentSpeed = targetSpeed
                    } catch (_: Exception) {
                        // Some devices don't support PlaybackParams speed scaling
                    }
                }

                var offset = 0
                while (offset < chunk.size && running.get() && !paused) {
                    val written = track.write(chunk, offset, chunk.size - offset)
                    if (written <= 0) {
                        break
                    }
                    offset += written
                }
                lastAudioPlayedAtMs = System.currentTimeMillis()
            } catch (_: InterruptedException) {
                break
            } catch (_: Exception) {
                // Keep thread resilient against transient audio device resets
            }
        }
        notifySpeaking(false)
    }

    private fun notifySpeaking(speaking: Boolean) {
        if (isSpeakingNow != speaking) {
            isSpeakingNow = speaking
            onSpeakingStateChanged(speaking)
        }
    }
}
