import React, { useState } from 'react';
import { Award, Gift, PackageOpen, Sparkles, Zap } from 'lucide-react';
import type { GameSpec, PlayerProfile, SupplyDropSpec } from '../types/game';
import { rollSupplyDrop, type DropReward } from '../services/profile';
import { soundEngine } from '../services/audio';

interface SupplyDropsViewProps {
  spec: GameSpec;
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
}

export const SupplyDropsView: React.FC<SupplyDropsViewProps> = ({
  spec,
  profile,
  onUpdateProfile,
}) => {
  const [lastReward, setLastReward] = useState<DropReward | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const dailyAvailable = profile.dailyClaimDate !== today;

  const claimDaily = () => {
    if (!dailyAvailable) return;
    soundEngine.playCrateOpen();
    onUpdateProfile({
      ...profile,
      credits: profile.credits + 250,
      xp: profile.xp + 120,
      dailyClaimDate: today,
    });
  };

  const openCrate = (drop: SupplyDropSpec) => {
    if (profile.credits < drop.xpCost) return;
    soundEngine.playCrateOpen();
    const { nextProfile, reward } = rollSupplyDrop(spec, drop, profile);
    onUpdateProfile(nextProfile);
    setLastReward(reward);
  };

  return (
    <div className="drops-grid">
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2><PackageOpen size={18} /> Supply Drops & Locker</h2>
            <p className="muted">Unlock weapon skins, attachments, and Tag Cards with Credits earned in Solo & Squad matches.</p>
          </div>
          <div className="credits-badge">
            <Sparkles size={15} /> {profile.credits} CR
          </div>
        </div>

        <div className="daily-banner">
          <div>
            <strong><Gift size={16} /> Daily Tactical Supply Bonus</strong>
            <p className="muted">Claim +250 Credits & +120 XP every day.</p>
          </div>
          <button
            className="btn-primary"
            disabled={!dailyAvailable}
            onClick={claimDaily}
          >
            {dailyAvailable ? 'Claim Daily Bonus' : 'Claimed Today'}
          </button>
        </div>

        {lastReward && (
          <div className="reward-reveal" style={{ borderColor: lastReward.color }}>
            <span className="badge" style={{ color: lastReward.color, borderColor: lastReward.color }}>
              {lastReward.rarity.toUpperCase()} UNLOCK
            </span>
            <h3>{lastReward.name}</h3>
            {lastReward.duplicateBonusCredits && (
              <p className="muted">Duplicate converted into +{lastReward.duplicateBonusCredits} bonus Credits/XP!</p>
            )}
          </div>
        )}

        <div className="crate-grid">
          {spec.supplyDrops.map((drop) => {
            const affordable = profile.credits >= drop.xpCost;
            return (
              <div key={drop.id} className="crate-card" style={{ borderColor: drop.color }}>
                <span className="badge" style={{ color: drop.color, borderColor: drop.color }}>
                  {drop.rarity.toUpperCase()}
                </span>
                <h3>{drop.name}</h3>
                <p className="muted">Guaranteed {drop.guaranteedMinRarity}+ drop</p>
                <button
                  className="btn-primary"
                  disabled={!affordable}
                  onClick={() => openCrate(drop)}
                >
                  Open ({drop.xpCost} CR)
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="section-block">
          <h3><Zap size={15} /> Tactical Power-Up Slot</h3>
          <div className="att-list">
            {spec.throwables.map((g) => {
              const active = profile.selectedGadgetId === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => onUpdateProfile({ ...profile, selectedGadgetId: g.id })}
                  className={`att-card ${active ? 'active' : ''}`}
                >
                  <div>
                    <strong>{g.name}</strong>
                    <p className="muted">
                      Cooldown: {g.cooldownMs / 1000}s • Effect: {g.effect.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span className="tier-pill">{active ? 'EQUIPPED' : 'SELECT'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="section-block">
          <h3><Award size={15} /> Tag Cards ({profile.unlockedTagCards.length}/{spec.tagCards.length})</h3>
          <div className="tagcard-list">
            {spec.tagCards.map((card) => {
              const unlocked = profile.unlockedTagCards.includes(card.id);
              const active = profile.selectedTagCardId === card.id;
              return (
                <button
                  key={card.id}
                  disabled={!unlocked}
                  onClick={() => onUpdateProfile({ ...profile, selectedTagCardId: card.id })}
                  className={`tagcard-item ${active ? 'active' : ''}`}
                  style={{ borderColor: active ? card.accent : undefined }}
                >
                  <strong style={{ color: card.accent }}>{card.title}</strong>
                  <span>{card.subtitle}</span>
                  <small>{unlocked ? (active ? 'ACTIVE CARD' : 'EQUIP') : 'UNLOCK IN DROPS'}</small>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
