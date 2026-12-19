import type { GameSpec, PlayerProfile, SupplyDropSpec } from '../types/game';

const STORAGE_KEY = 'openlightwars_profile_v1';

export function xpToTier(xp: number): number {
  return Math.max(1, Math.floor(xp / 180) + 1);
}

export function defaultServerBaseUrl(): string {
  const envUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (envUrl && envUrl.trim()) return envUrl.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return 'http://localhost:8080';
}

export function loadProfile(): PlayerProfile {
  const fallbackUrl = defaultServerBaseUrl();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const savedUrl = parsed.serverBaseUrl;
      const isStaleLocal =
        !savedUrl ||
        savedUrl === 'http://localhost:8080' ||
        savedUrl.includes(':5173');
      return {
        playerName: parsed.playerName || 'Striker-01',
        xp: parsed.xp ?? 200,
        credits: parsed.credits ?? 500,
        selectedWeaponId: parsed.selectedWeaponId || 'rifle_vanguard',
        selectedSkinId: parsed.selectedSkinId || 'skin_tactical',
        selectedTagCardId: parsed.selectedTagCardId || 'card_shaka',
        selectedGadgetId: parsed.selectedGadgetId || 'cooldown_device',
        selectedAttachments: parsed.selectedAttachments || {},
        unlockedSkins: parsed.unlockedSkins || ['skin_tactical'],
        unlockedAttachments: parsed.unlockedAttachments || [
          'optic_holo',
          'muzzle_comp',
          'mag_fast',
          'grip_tac',
        ],
        unlockedTagCards: parsed.unlockedTagCards || ['card_shaka', 'card_neon'],
        jerseyRgb: parsed.jerseyRgb || { r: 56, g: 189, b: 248 },
        hideFlashes: parsed.hideFlashes ?? false,
        hapticsEnabled: parsed.hapticsEnabled ?? true,
        serverBaseUrl: isStaleLocal ? fallbackUrl : savedUrl,
        dailyClaimDate: parsed.dailyClaimDate || '',
      };
    }
  } catch {
    // Ignore corrupt local storage
  }
  return {
    playerName: 'Striker-01',
    xp: 200,
    credits: 500,
    selectedWeaponId: 'rifle_vanguard',
    selectedSkinId: 'skin_tactical',
    selectedTagCardId: 'card_shaka',
    selectedGadgetId: 'cooldown_device',
    selectedAttachments: {},
    unlockedSkins: ['skin_tactical'],
    unlockedAttachments: ['optic_holo', 'muzzle_comp', 'mag_fast', 'grip_tac'],
    unlockedTagCards: ['card_shaka', 'card_neon'],
    jerseyRgb: { r: 56, g: 189, b: 248 },
    hideFlashes: false,
    hapticsEnabled: true,
    serverBaseUrl: defaultServerBaseUrl(),
    dailyClaimDate: '',
  };
}

export function saveProfile(profile: PlayerProfile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export interface DropReward {
  kind: 'skin' | 'attachment' | 'tagCard' | 'xp';
  id: string;
  name: string;
  rarity: string;
  color: string;
  duplicateBonusCredits?: number;
}

const RARITY_RANK: Record<string, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

export function rollSupplyDrop(
  spec: GameSpec,
  drop: SupplyDropSpec,
  profile: PlayerProfile
): { nextProfile: PlayerProfile; reward: DropReward } {
  const minRank = RARITY_RANK[drop.guaranteedMinRarity] ?? 1;
  const eligibleSkins = spec.skins.filter((s) => (RARITY_RANK[s.rarity] ?? 1) >= minRank);
  const roll = Math.random();

  let reward: DropReward;
  const next: PlayerProfile = {
    ...profile,
    credits: Math.max(0, profile.credits - drop.xpCost),
    unlockedSkins: [...profile.unlockedSkins],
    unlockedAttachments: [...profile.unlockedAttachments],
    unlockedTagCards: [...profile.unlockedTagCards],
  };

  if (roll < 0.48 && eligibleSkins.length > 0) {
    const skin = eligibleSkins[Math.floor(Math.random() * eligibleSkins.length)];
    const already = next.unlockedSkins.includes(skin.id);
    if (!already) next.unlockedSkins.push(skin.id);
    else next.credits += Math.round(drop.xpCost * 0.4);
    reward = {
      kind: 'skin',
      id: skin.id,
      name: `${skin.name} Skin`,
      rarity: skin.rarity,
      color: skin.emissiveHex,
      duplicateBonusCredits: already ? Math.round(drop.xpCost * 0.4) : undefined,
    };
  } else if (roll < 0.80 && spec.attachments.length > 0) {
    const att = spec.attachments[Math.floor(Math.random() * spec.attachments.length)];
    const already = next.unlockedAttachments.includes(att.id);
    if (!already) next.unlockedAttachments.push(att.id);
    else next.credits += Math.round(drop.xpCost * 0.35);
    reward = {
      kind: 'attachment',
      id: att.id,
      name: `${att.name} (${att.slot.toUpperCase()})`,
      rarity: drop.rarity,
      color: drop.color,
      duplicateBonusCredits: already ? Math.round(drop.xpCost * 0.35) : undefined,
    };
  } else {
    const card = spec.tagCards[Math.floor(Math.random() * spec.tagCards.length)];
    const already = next.unlockedTagCards.includes(card.id);
    if (!already) next.unlockedTagCards.push(card.id);
    else next.xp += 180;
    reward = {
      kind: 'tagCard',
      id: card.id,
      name: `${card.title} Tag Card`,
      rarity: drop.rarity,
      color: card.accent,
      duplicateBonusCredits: already ? 180 : undefined,
    };
  }

  return { nextProfile: next, reward };
}
