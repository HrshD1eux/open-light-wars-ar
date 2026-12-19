package com.openlightwars.ar.model

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString

@Serializable
data class PlayerProfile(
    val playerName: String = "Striker-01",
    val serverUrl: String = "http://10.0.2.2:8080",
    val xp: Int = 200,
    val credits: Int = 500,
    val selectedWeaponId: String = "rifle_vanguard",
    val selectedSkinId: String = "skin_tactical",
    val selectedTagCardId: String = "card_shaka",
    val selectedGadgetId: String = "cooldown_device",
    val selectedAttachments: Map<String, String> = emptyMap(),
    val unlockedSkins: Set<String> = setOf("skin_tactical"),
    val unlockedAttachments: Set<String> = setOf("optic_holo", "muzzle_comp", "mag_fast", "grip_tac"),
    val unlockedTagCards: Set<String> = setOf("card_shaka", "card_neon"),
    val jerseyRgb: RgbColor = RgbColor(56, 189, 248),
    val hideFlashes: Boolean = false,
    val hapticsEnabled: Boolean = true,
    val dailyClaimDate: String = "",
)

object ProfileStore {
    private const val PREFS_NAME = "openlightwars_prefs"
    private const val KEY_PROFILE = "profile_json"

    fun load(context: Context): PlayerProfile {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_PROFILE, null) ?: return PlayerProfile()
        return try {
            SpecEngine.json.decodeFromString<PlayerProfile>(raw)
        } catch (_: Exception) {
            PlayerProfile()
        }
    }

    fun save(context: Context, profile: PlayerProfile) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_PROFILE, SpecEngine.json.encodeToString(profile)).apply()
    }
}
