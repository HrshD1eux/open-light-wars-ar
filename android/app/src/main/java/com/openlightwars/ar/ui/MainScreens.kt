package com.openlightwars.ar.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Leaderboard
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.openlightwars.ar.model.GameSpec
import com.openlightwars.ar.model.PlayerProfile
import com.openlightwars.ar.model.ProfileStore
import com.openlightwars.ar.model.RgbColor
import com.openlightwars.ar.model.SpecEngine
import com.openlightwars.ar.network.LeaderboardEntry
import com.openlightwars.ar.network.PodiumEntry
import com.openlightwars.ar.network.RoomSnapshot
import com.openlightwars.ar.network.ServerEvent
import com.openlightwars.ar.network.SquadNetworkClient
import kotlinx.coroutines.launch
import java.time.LocalDate

@Composable
fun OpenLightWarsApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val spec: GameSpec = remember { SpecEngine.loadFromAssets(context) }
    val network = remember { SquadNetworkClient() }

    var tab by remember { mutableIntStateOf(0) }
    var profile by remember { mutableStateOf(ProfileStore.load(context)) }

    var wsState by remember { mutableStateOf("closed") }
    var room by remember { mutableStateOf<RoomSnapshot?>(null) }
    var playerId by remember { mutableStateOf<String?>(null) }
    var podium by remember { mutableStateOf<List<PodiumEntry>?>(null) }
    var lastEvent by remember { mutableStateOf<ServerEvent?>(null) }
    var leaderboard by remember { mutableStateOf<List<LeaderboardEntry>>(emptyList()) }
    var arenaMode by remember { mutableStateOf<String?>(null) }

    fun updateProfile(next: PlayerProfile) {
        profile = next
        ProfileStore.save(context, next)
        if (room?.status == "lobby" && wsState == "open") {
            network.updateLoadout(
                weaponId = next.selectedWeaponId,
                attachments = next.selectedAttachments.values.toList(),
                skinId = next.selectedSkinId,
                tagCardId = next.selectedTagCardId,
                jerseyRgb = next.jerseyRgb,
            )
        }
    }

    fun connectWs() {
        network.connect(
            profile.serverUrl,
            onState = { wsState = it },
            onEvent = { ev ->
                lastEvent = ev
                when (ev) {
                    is ServerEvent.Welcome -> {
                        playerId = ev.playerId
                        room = ev.room
                        podium = null
                    }
                    is ServerEvent.RoomState -> room = ev.room
                    is ServerEvent.MatchStarted -> {
                        room = ev.room
                        podium = null
                        arenaMode = "squad"
                    }
                    is ServerEvent.MatchEnded -> {
                        room = ev.room
                        podium = ev.podium
                        arenaMode = null
                    }
                    else -> Unit
                }
            },
        )
    }

    LaunchedEffect(tab) {
        if (tab == 3) {
            leaderboard = network.fetchLeaderboard(profile.serverUrl)
        }
    }

    if (arenaMode != null) {
        ArArenaScreen(
            mode = arenaMode!!,
            spec = spec,
            weaponId = profile.selectedWeaponId,
            attachmentIds = profile.selectedAttachments.values.toList(),
            skinId = profile.selectedSkinId,
            gadgetId = profile.selectedGadgetId,
            hideFlashes = profile.hideFlashes,
            hapticsEnabled = profile.hapticsEnabled,
            room = room,
            playerId = playerId,
            network = network,
            lastEvent = lastEvent,
            onExit = { score, kills, wave ->
                val wasSolo = arenaMode == "solo"
                arenaMode = null
                if (wasSolo && score > 0) {
                    val gainedXp = (score / 12).coerceAtLeast(30)
                    val gainedCr = (score / 18).coerceAtLeast(40)
                    updateProfile(profile.copy(xp = profile.xp + gainedXp, credits = profile.credits + gainedCr))
                    scope.launch {
                        network.submitScore(
                            profile.serverUrl,
                            profile.playerName,
                            "solo",
                            score,
                            wave,
                            kills,
                            profile.selectedWeaponId,
                        )
                    }
                }
            },
        )
        return
    }

    val navItems = listOf(
        "Play" to Icons.Default.PlayArrow,
        "Gunsmith" to Icons.Default.Build,
        "Drops" to Icons.Default.CardGiftcard,
        "Ranks" to Icons.Default.Leaderboard,
        "Settings" to Icons.Default.Settings,
    )

    Scaffold(
        containerColor = Color(0xFF050814),
        bottomBar = {
            NavigationBar(containerColor = Color(0xFF0B1326)) {
                navItems.forEachIndexed { idx, (label, icon) ->
                    NavigationBarItem(
                        selected = tab == idx,
                        onClick = { tab = idx },
                        icon = {
                            Icon(
                                icon,
                                contentDescription = label,
                                tint = if (tab == idx) Color(0xFF38BDF8) else Color(0xFF94A3B8),
                            )
                        },
                        label = { Text(label, fontSize = 11.sp) },
                    )
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text("OPENLIGHTWARS AR", color = Color.White, fontWeight = FontWeight.Black, fontSize = 18.sp)
                    Text(
                        "Tier ${SpecEngine.xpToTier(profile.xp)} • ${profile.xp} XP • ${profile.credits} CR",
                        color = Color(0xFFFACC15),
                        fontSize = 12.sp,
                    )
                }
                Text(
                    wsState.uppercase(),
                    color = if (wsState == "open") Color(0xFF34D399) else Color(0xFFFB923C),
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                )
            }

            when (tab) {
                0 -> PlayTab(
                    playerName = profile.playerName,
                    wsState = wsState,
                    room = room,
                    playerId = playerId,
                    podium = podium,
                    onLaunchSolo = { arenaMode = "solo" },
                    onConnect = { connectWs() },
                    onCreateRoom = { mode, even ->
                        network.createRoom(
                            profile.playerName,
                            mode,
                            even,
                            profile.selectedWeaponId,
                            profile.selectedAttachments.values.toList(),
                            profile.selectedSkinId,
                            profile.selectedTagCardId,
                            profile.jerseyRgb,
                        )
                    },
                    onJoinRoom = { code ->
                        network.joinRoom(
                            code,
                            profile.playerName,
                            profile.selectedWeaponId,
                            profile.selectedAttachments.values.toList(),
                            profile.selectedSkinId,
                            profile.selectedTagCardId,
                            profile.jerseyRgb,
                        )
                    },
                    onStartMatch = { network.startMatch() },
                    onLeaveRoom = {
                        network.leaveRoom()
                        room = null
                    },
                    onClearPodium = {
                        podium = null
                        room = null
                    },
                )
                1 -> GunsmithTab(
                    spec = spec,
                    profile = profile,
                    onUpdateProfile = ::updateProfile,
                )
                2 -> DropsTab(
                    spec = spec,
                    profile = profile,
                    onUpdateProfile = ::updateProfile,
                )
                3 -> LeaderboardTab(entries = leaderboard, onRefresh = {
                    scope.launch { leaderboard = network.fetchLeaderboard(profile.serverUrl) }
                })
                4 -> SettingsTab(
                    profile = profile,
                    onUpdateProfile = ::updateProfile,
                )
            }
        }
    }
}

@Composable
private fun PlayTab(
    playerName: String,
    wsState: String,
    room: RoomSnapshot?,
    playerId: String?,
    podium: List<PodiumEntry>?,
    onLaunchSolo: () -> Unit,
    onConnect: () -> Unit,
    onCreateRoom: (mode: String, evenFooting: Boolean) -> Unit,
    onJoinRoom: (String) -> Unit,
    onStartMatch: () -> Unit,
    onLeaveRoom: () -> Unit,
    onClearPodium: () -> Unit,
) {
    var joinCode by remember { mutableStateOf("") }
    var hostMode by remember { mutableStateOf("ffa") }
    var evenFooting by remember { mutableStateOf(true) }

    CardBox {
        Text("SOLO AR DRONE & BOSS WAVES", color = Color(0xFF38BDF8), fontWeight = FontWeight.Bold, fontSize = 12.sp)
        Text("Battle 5 drone types + 11 bosses in your room offline or online.", color = Color(0xFF94A3B8), fontSize = 13.sp)
        Spacer(Modifier.height(4.dp))
        Button(onClick = onLaunchSolo, modifier = Modifier.fillMaxWidth()) {
            Text("Launch Solo AR")
        }
    }

    if (podium != null && room != null) {
        CardBox {
            Text("VICTORY PODIUM — ${room.code}", color = Color(0xFFFACC15), fontWeight = FontWeight.Black)
            podium.forEach { e ->
                Text("#${e.rank} ${e.name} — ${e.score} PTS (${e.kills}K/${e.deaths}D)", color = Color.White)
            }
            Button(onClick = onClearPodium, modifier = Modifier.fillMaxWidth()) { Text("Done") }
        }
        return
    }

    if (room != null) {
        val me = room.players.find { it.id == playerId }
        CardBox {
            Text("SQUAD CODE: ${room.code}", color = Color(0xFFFACC15), fontWeight = FontWeight.Black, fontSize = 20.sp)
            Text("${room.mode.uppercase()} • Even Footing: ${room.evenFooting}", color = Color(0xFF94A3B8), fontSize = 12.sp)
            room.players.forEach { p ->
                Text("• ${p.name}${if (p.isHost) " (HOST)" else ""} — ${p.weaponId}", color = Color.White, fontSize = 13.sp)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (me?.isHost == true) {
                    Button(onClick = onStartMatch) { Text("Start Match") }
                }
                OutlinedButton(onClick = onLeaveRoom) { Text("Leave") }
            }
        }
        return
    }

    CardBox {
        Text("SQUAD MULTIPLAYER ($playerName)", color = Color.White, fontWeight = FontWeight.Bold)
        if (wsState != "open") {
            Button(onClick = onConnect, modifier = Modifier.fillMaxWidth()) { Text("Connect to Server") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = hostMode == "ffa", onClick = { hostMode = "ffa" }, label = { Text("FFA (4P)") })
            FilterChip(selected = hostMode == "teams", onClick = { hostMode = "teams" }, label = { Text("Teams 3v3") })
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = evenFooting, onCheckedChange = { evenFooting = it })
            Text("Even Footing (Base Stats)", color = Color.White, fontSize = 13.sp)
        }
        Button(onClick = { onCreateRoom(hostMode, evenFooting) }, enabled = wsState == "open", modifier = Modifier.fillMaxWidth()) {
            Text("Host Squad Room")
        }
        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = joinCode,
                onValueChange = { joinCode = it.uppercase().take(4) },
                label = { Text("4-Letter Code") },
                modifier = Modifier.weight(1f),
            )
            Button(onClick = { onJoinRoom(joinCode) }, enabled = wsState == "open" && joinCode.length == 4) {
                Text("Join")
            }
        }
    }
}

@Composable
private fun GunsmithTab(
    spec: GameSpec,
    profile: PlayerProfile,
    onUpdateProfile: (PlayerProfile) -> Unit,
) {
    val playerTier = SpecEngine.xpToTier(profile.xp)
    val weapon = spec.weapons.find { it.id == profile.selectedWeaponId } ?: spec.weapons.first()
    val skin = spec.skins.find { it.id == profile.selectedSkinId } ?: spec.skins.firstOrNull()
    var activeSlot by remember { mutableStateOf("optic") }
    var evenPreview by remember { mutableStateOf(false) }

    val stats = SpecEngine.computeEffectiveStats(
        spec,
        weapon.id,
        profile.selectedAttachments.values.toList(),
        evenPreview,
    )!!

    CardBox {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
                Text(weapon.name, color = Color.White, fontWeight = FontWeight.Black, fontSize = 18.sp)
                Text("${weapon.category.uppercase()} • ${stats.damage} DMG • ${stats.rpm} RPM", color = Color(0xFF38BDF8), fontSize = 12.sp)
            }
            FilterChip(selected = evenPreview, onClick = { evenPreview = !evenPreview }, label = { Text("Even Footing", fontSize = 11.sp) })
        }

        GunPreviewCanvas(
            weapon = weapon,
            attachments = if (evenPreview) emptyList() else profile.selectedAttachments.values.toList(),
            skin = skin,
            modifier = Modifier.fillMaxWidth().height(165.dp),
        )

        StatBar("Damage", (stats.damage * stats.burst).toFloat(), 400f)
        StatBar("Fire Rate", stats.rpm.toFloat(), 1000f)
        StatBar("Range", stats.rangeMeters, 100f)
        StatBar("Mag Size", stats.magSize.toFloat(), 105f)

        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            spec.skins.forEach { s ->
                val ok = profile.unlockedSkins.contains(s.id)
                FilterChip(
                    selected = profile.selectedSkinId == s.id,
                    enabled = ok,
                    onClick = { onUpdateProfile(profile.copy(selectedSkinId = s.id)) },
                    label = { Text(if (ok) s.name else "${s.name} (Drop)", fontSize = 11.sp) },
                )
            }
        }
    }

    CardBox {
        Text("Arsenal (${spec.weapons.size} Weapons)", color = Color.White, fontWeight = FontWeight.Bold)
        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            spec.weapons.forEach { w ->
                val unlocked = playerTier >= w.unlockTier || w.unlockTier <= 3
                FilterChip(
                    selected = w.id == profile.selectedWeaponId,
                    enabled = unlocked,
                    onClick = { onUpdateProfile(profile.copy(selectedWeaponId = w.id)) },
                    label = { Text(if (unlocked) w.name else "${w.name} (T${w.unlockTier})", fontSize = 11.sp) },
                )
            }
        }
    }

    CardBox {
        Text("9-Slot Gunsmith", color = Color.White, fontWeight = FontWeight.Bold)
        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            spec.attachmentSlots.forEach { slot ->
                FilterChip(
                    selected = activeSlot == slot,
                    onClick = { activeSlot = slot },
                    label = { Text(slot.uppercase(), fontSize = 11.sp) },
                )
            }
        }
        spec.attachments.filter { it.slot == activeSlot }.forEach { att ->
            val unlocked = profile.unlockedAttachments.contains(att.id)
            val eq = profile.selectedAttachments[activeSlot] == att.id
            Button(
                enabled = unlocked,
                onClick = {
                    val nextMap = profile.selectedAttachments.toMutableMap()
                    if (eq) nextMap.remove(activeSlot) else nextMap[activeSlot] = att.id
                    onUpdateProfile(profile.copy(selectedAttachments = nextMap))
                },
                colors = ButtonDefaults.buttonColors(containerColor = if (eq) Color(0xFF0284C7) else Color(0xFF0F172A)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    "${att.name} ${if (!unlocked) "(DROP)" else if (eq) "(EQUIPPED)" else ""}",
                    color = Color.White,
                )
            }
        }
    }
}

@Composable
private fun StatBar(label: String, value: Float, max: Float) {
    Column {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, color = Color(0xFF94A3B8), fontSize = 11.sp)
            Text("${value.toInt()}", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        }
        LinearProgressIndicator(
            progress = { (value / max).coerceIn(0f, 1f) },
            modifier = Modifier.fillMaxWidth().height(5.dp),
            color = Color(0xFF38BDF8),
            trackColor = Color(0xFF1E293B),
        )
    }
}

@Composable
private fun DropsTab(
    spec: GameSpec,
    profile: PlayerProfile,
    onUpdateProfile: (PlayerProfile) -> Unit,
) {
    var resultText by remember { mutableStateOf<String?>(null) }
    val today = remember { LocalDate.now().toString() }
    val dailyAvailable = profile.dailyClaimDate != today

    CardBox {
        Text("Daily Supply Bonus", color = Color(0xFF38BDF8), fontWeight = FontWeight.Bold)
        Button(
            enabled = dailyAvailable,
            onClick = {
                onUpdateProfile(
                    profile.copy(
                        credits = profile.credits + 250,
                        xp = profile.xp + 120,
                        dailyClaimDate = today,
                    )
                )
                resultText = "Claimed +250 CR & +120 XP!"
            },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (dailyAvailable) "Claim Daily Bonus (+250 CR)" else "Claimed Today")
        }
    }

    CardBox {
        Text("Supply Drops (${profile.credits} CR)", color = Color(0xFFFACC15), fontWeight = FontWeight.Bold)
        resultText?.let { Text(it, color = Color(0xFF34D399), fontWeight = FontWeight.Bold) }
        spec.supplyDrops.forEach { drop ->
            Button(
                onClick = {
                    val roll = Math.random()
                    var next = profile.copy(credits = profile.credits - drop.xpCost)
                    if (roll < 0.48 && spec.skins.isNotEmpty()) {
                        val skin = spec.skins.random()
                        val already = next.unlockedSkins.contains(skin.id)
                        next = if (!already) next.copy(unlockedSkins = next.unlockedSkins + skin.id)
                        else next.copy(credits = next.credits + (drop.xpCost * 0.4).toInt())
                        resultText = if (!already) "Unlocked ${skin.name} Skin!" else "Duplicate Skin -> +${(drop.xpCost * 0.4).toInt()} CR"
                    } else if (roll < 0.80 && spec.attachments.isNotEmpty()) {
                        val att = spec.attachments.random()
                        val already = next.unlockedAttachments.contains(att.id)
                        next = if (!already) next.copy(unlockedAttachments = next.unlockedAttachments + att.id)
                        else next.copy(credits = next.credits + (drop.xpCost * 0.35).toInt())
                        resultText = if (!already) "Unlocked ${att.name}!" else "Duplicate Part -> +${(drop.xpCost * 0.35).toInt()} CR"
                    } else {
                        val card = spec.tagCards.random()
                        val already = next.unlockedTagCards.contains(card.id)
                        next = if (!already) next.copy(unlockedTagCards = next.unlockedTagCards + card.id)
                        else next.copy(xp = next.xp + 180)
                        resultText = if (!already) "Unlocked ${card.title} Tag Card!" else "Duplicate Card -> +180 XP"
                    }
                    onUpdateProfile(next)
                },
                enabled = profile.credits >= drop.xpCost,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Open ${drop.name} (${drop.xpCost} CR)")
            }
        }
    }

    CardBox {
        Text("Tactical Power-Up", color = Color.White, fontWeight = FontWeight.Bold)
        spec.throwables.forEach { t ->
            Row(
                modifier = Modifier.fillMaxWidth().clickable { onUpdateProfile(profile.copy(selectedGadgetId = t.id)) }.padding(vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(t.name, color = if (profile.selectedGadgetId == t.id) Color(0xFF38BDF8) else Color.White)
                Text(if (profile.selectedGadgetId == t.id) "EQUIPPED" else "SELECT", color = Color(0xFF94A3B8), fontSize = 12.sp)
            }
        }
    }

    CardBox {
        Text("Tag Cards", color = Color.White, fontWeight = FontWeight.Bold)
        spec.tagCards.forEach { card ->
            val unlocked = profile.unlockedTagCards.contains(card.id)
            val active = profile.selectedTagCardId == card.id
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(enabled = unlocked) { onUpdateProfile(profile.copy(selectedTagCardId = card.id)) }
                    .padding(vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(card.title, color = if (unlocked) parseHexColor(card.accent) else Color(0xFF64748B))
                Text(if (!unlocked) "DROP" else if (active) "ACTIVE" else "EQUIP", color = Color(0xFF94A3B8), fontSize = 12.sp)
            }
        }
    }
}

@Composable
private fun LeaderboardTab(entries: List<LeaderboardEntry>, onRefresh: () -> Unit) {
    CardBox {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Global Leaderboard", color = Color.White, fontWeight = FontWeight.Bold)
            OutlinedButton(onClick = onRefresh) { Text("Refresh") }
        }
        if (entries.isEmpty()) {
            Text("Connect to server to view rankings.", color = Color(0xFF94A3B8))
        } else {
            entries.forEachIndexed { i, e ->
                Text("#${i + 1} ${e.playerName} (${e.mode.uppercase()}) — ${e.score} PTS", color = Color.White, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun SettingsTab(
    profile: PlayerProfile,
    onUpdateProfile: (PlayerProfile) -> Unit,
) {
    val jerseyPresets = listOf(
        "Cyan" to RgbColor(56, 189, 248),
        "Gold" to RgbColor(250, 204, 21),
        "Crimson" to RgbColor(239, 68, 68),
        "Emerald" to RgbColor(52, 211, 153),
        "Black" to RgbColor(24, 24, 27),
        "White" to RgbColor(241, 245, 249),
    )

    CardBox {
        Text("Operator & Server", color = Color.White, fontWeight = FontWeight.Bold)
        OutlinedTextField(
            value = profile.playerName,
            onValueChange = { onUpdateProfile(profile.copy(playerName = it)) },
            label = { Text("Callsign") },
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = profile.serverUrl,
            onValueChange = { onUpdateProfile(profile.copy(serverUrl = it)) },
            label = { Text("Server URL (Cloudflare Workers or LAN)") },
            modifier = Modifier.fillMaxWidth(),
        )
        Text("Your Jersey / Shirt Color (AR PvP Verification)", color = Color(0xFF94A3B8), fontSize = 12.sp)
        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            jerseyPresets.forEach { (name, rgb) ->
                val selected = profile.jerseyRgb == rgb
                FilterChip(
                    selected = selected,
                    onClick = { onUpdateProfile(profile.copy(jerseyRgb = rgb)) },
                    leadingIcon = {
                        Box(
                            modifier = Modifier
                                .size(12.dp)
                                .clip(CircleShape)
                                .background(Color(rgb.r, rgb.g, rgb.b)),
                        )
                    },
                    label = { Text(name, fontSize = 11.sp) },
                )
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Hide Flashes", color = Color.White)
            Switch(checked = profile.hideFlashes, onCheckedChange = { onUpdateProfile(profile.copy(hideFlashes = it)) })
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Haptic Vibration", color = Color.White)
            Switch(checked = profile.hapticsEnabled, onCheckedChange = { onUpdateProfile(profile.copy(hapticsEnabled = it)) })
        }
    }
}

@Composable
private fun CardBox(content: @Composable () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xE00D1529))
            .border(1.dp, Color(0x3838BDF8), RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        content()
    }
}
