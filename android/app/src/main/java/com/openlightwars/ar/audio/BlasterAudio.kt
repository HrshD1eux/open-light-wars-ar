package com.openlightwars.ar.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

class BlasterAudio(private val context: Context) {
    private val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

    /**
     * Synthesizes a multi-layered ballistic/plasma transient:
     * low-frequency sub-bass punch + filtered noise crack + metallic bolt snap.
     */
    fun playShot(category: String, hapticsEnabled: Boolean) {
        val (bassHz, crackMix, ms) = when (category) {
            "pistol" -> Triple(150f, 0.55f, 140)
            "smg" -> Triple(170f, 0.60f, 100)
            "shotgun" -> Triple(85f, 0.75f, 260)
            "heavy" -> Triple(68f, 0.80f, 310)
            else -> Triple(125f, 0.65f, 165)
        }
        playBallisticLayer(bassHz, crackMix, ms)
        if (hapticsEnabled) {
            val dur = if (category == "heavy" || category == "shotgun") 40L else 18L
            vibrator?.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }

    fun playHitMarker() = playSweep(1450f, 880f, 65)
    fun playReload() = playSweep(320f, 760f, 160)
    fun playCooldownPurge() = playSweep(1500f, 320f, 210)

    private fun playBallisticLayer(bassHz: Float, crackMix: Float, durationMs: Int) {
        thread(isDaemon = true) {
            try {
                val sampleRate = 22050
                val count = (sampleRate * durationMs) / 1000
                val samples = ShortArray(count)
                var phase = 0.0
                var lpNoise = 0.0f
                for (i in 0 until count) {
                    val t = i.toFloat() / count
                    val freq = bassHz * (1f - 0.68f * t)
                    phase += 2.0 * PI * freq / sampleRate
                    val sub = sin(phase).toFloat() * exp(-4.5f * t)
                    val white = Random.nextFloat() * 2f - 1f
                    lpNoise = lpNoise * 0.55f + white * 0.45f
                    val crack = lpNoise * exp(-9.0f * t) * crackMix
                    val bolt = if (i < count / 8) (white * 0.3f) else 0f
                    val mixed = (sub * 0.65f + crack + bolt).coerceIn(-1f, 1f)
                    samples[i] = (mixed * 26000).toInt().toShort()
                }
                playPcm(samples, sampleRate, durationMs)
            } catch (_: Exception) {
            }
        }
    }

    private fun playSweep(startHz: Float, endHz: Float, durationMs: Int) {
        thread(isDaemon = true) {
            try {
                val sampleRate = 22050
                val count = (sampleRate * durationMs) / 1000
                val samples = ShortArray(count)
                var phase = 0.0
                for (i in 0 until count) {
                    val t = i.toFloat() / count
                    val freq = startHz + (endHz - startHz) * t
                    phase += 2.0 * PI * freq / sampleRate
                    val env = exp(-4.0 * t)
                    samples[i] = (sin(phase) * env * 18000).toInt().toShort()
                }
                playPcm(samples, sampleRate, durationMs)
            } catch (_: Exception) {
            }
        }
    }

    private fun playPcm(samples: ShortArray, sampleRate: Int, durationMs: Int) {
        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(samples.size * 2)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
        track.write(samples, 0, samples.size)
        track.play()
        Thread.sleep(durationMs.toLong() + 30L)
        track.release()
    }
}
