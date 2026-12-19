import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Crosshair, RotateCw, Shield, Sparkles, Volume2 } from 'lucide-react';
import type { AttachmentSlot, GameSpec, PlayerProfile } from '../types/game';
import { computeEffectiveStats } from '../services/spec';
import { buildModularWeapon } from '../three/weaponBuilder';
import { soundEngine } from '../services/audio';
import { xpToTier } from '../services/profile';

interface GunsmithViewProps {
  spec: GameSpec;
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
}

const CATEGORIES = ['all', 'pistol', 'smg', 'rifle', 'shotgun', 'heavy'] as const;

export const GunsmithView: React.FC<GunsmithViewProps> = ({
  spec,
  profile,
  onUpdateProfile,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [activeSlot, setActiveSlot] = useState<AttachmentSlot>('optic');
  const [autoSpin, setAutoSpin] = useState(true);
  const [evenPreview, setEvenPreview] = useState(false);

  const playerTier = xpToTier(profile.xp);

  const selectedWeapon = useMemo(
    () => spec.weapons.find((w) => w.id === profile.selectedWeaponId) || spec.weapons[0],
    [spec.weapons, profile.selectedWeaponId]
  );

  const selectedSkin = useMemo(
    () => spec.skins.find((s) => s.id === profile.selectedSkinId) || spec.skins[0],
    [spec.skins, profile.selectedSkinId]
  );

  const equippedAttachmentIds = useMemo(
    () => Object.values(profile.selectedAttachments).filter((x): x is string => Boolean(x)),
    [profile.selectedAttachments]
  );

  const baseStats = useMemo(
    () => computeEffectiveStats(spec, selectedWeapon.id, [], true)!,
    [spec, selectedWeapon.id]
  );

  const moddedStats = useMemo(
    () =>
      computeEffectiveStats(
        spec,
        selectedWeapon.id,
        equippedAttachmentIds,
        evenPreview
      )!,
    [spec, selectedWeapon.id, equippedAttachmentIds, evenPreview]
  );

  const filteredWeapons = useMemo(
    () =>
      category === 'all'
        ? spec.weapons
        : spec.weapons.filter((w) => w.category === category),
    [spec.weapons, category]
  );

  const slotAttachments = useMemo(
    () => spec.attachments.filter((a) => a.slot === activeSlot),
    [spec.attachments, activeSlot]
  );

  // 3D Interactive Preview
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.05,
      50
    );
    camera.position.set(0.42, 0.22, 0.65);
    camera.lookAt(0, 0, -0.08);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const ambient = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 2.8);
    key.position.set(1.8, 3.2, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rim.position.set(-2.2, 0.8, -2.0);
    scene.add(rim);

    // Matte studio turntable & subtle accent ring
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.7, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.22;
    floor.receiveShadow = true;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.395, 48),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(selectedWeapon.accent),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.219;
    scene.add(ring);

    const built = buildModularWeapon(
      selectedWeapon,
      evenPreview ? [] : equippedAttachmentIds,
      selectedSkin
    );
    built.root.rotation.y = Math.PI / 4;
    scene.add(built.root);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      built.root.rotation.y += dx * 0.012;
      built.root.rotation.x = Math.max(-0.5, Math.min(0.5, built.root.rotation.x + dy * 0.008));
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (autoSpin && !dragging) {
        built.root.rotation.y += 0.006;
      }
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      pmrem.dispose();
      renderer.dispose();
    };
  }, [selectedWeapon, selectedSkin, equippedAttachmentIds, autoSpin, evenPreview]);

  const toggleAttachment = (slot: AttachmentSlot, attId: string) => {
    const current = profile.selectedAttachments[slot];
    const nextMap = { ...profile.selectedAttachments };
    if (current === attId) {
      delete nextMap[slot];
    } else {
      nextMap[slot] = attId;
    }
    onUpdateProfile({ ...profile, selectedAttachments: nextMap });
  };

  return (
    <div className="gunsmith-grid">
      {/* Left: 3D Preview & Stats */}
      <div className="panel preview-panel">
        <div className="preview-header">
          <div>
            <span className="badge" style={{ borderColor: selectedWeapon.accent, color: selectedWeapon.accent }}>
              {selectedWeapon.category.toUpperCase()} • {selectedWeapon.fireMode.toUpperCase()}
            </span>
            <h2>{selectedWeapon.name}</h2>
            <p className="muted">
              Skin: <strong>{selectedSkin.name}</strong> • Tier {selectedWeapon.unlockTier}
            </p>
          </div>
          <div className="preview-actions">
            <button
              className={`chip ${evenPreview ? 'chip-active' : ''}`}
              onClick={() => setEvenPreview((v) => !v)}
              title="Preview Even Footing mode (strips attachment bonuses)"
            >
              <Shield size={14} /> Even Footing
            </button>
            <button
              className={`chip ${autoSpin ? 'chip-active' : ''}`}
              onClick={() => setAutoSpin((v) => !v)}
            >
              <RotateCw size={14} /> Spin
            </button>
            <button
              className="chip"
              onClick={() => soundEngine.playShot(selectedWeapon.category, profile.hapticsEnabled)}
            >
              <Volume2 size={14} /> Test Fire
            </button>
          </div>
        </div>

        <div ref={mountRef} className="three-stage" />
        <p className="hint-text">Drag to inspect 3D modular blaster • 9 Gunsmith sockets live-updated</p>

        {/* Stat Bars */}
        <div className="stats-list">
          <StatRow label="Damage" base={baseStats.damage * baseStats.burst} modded={moddedStats.damage * moddedStats.burst} max={400} />
          <StatRow label="Fire Rate (RPM)" base={baseStats.rpm} modded={moddedStats.rpm} max={1000} />
          <StatRow label="Range (m)" base={baseStats.rangeMeters} modded={moddedStats.rangeMeters} max={100} />
          <StatRow label="Mag Capacity" base={baseStats.magSize} modded={moddedStats.magSize} max={105} />
          <StatRow label="Reload (ms)" base={baseStats.reloadMs} modded={moddedStats.reloadMs} max={3500} invert />
        </div>

        {/* Skins Strip */}
        <div className="section-block">
          <h3><Sparkles size={14} /> Blaster Skins</h3>
          <div className="skin-row">
            {spec.skins.map((skin) => {
              const unlocked = profile.unlockedSkins.includes(skin.id);
              const active = profile.selectedSkinId === skin.id;
              return (
                <button
                  key={skin.id}
                  disabled={!unlocked}
                  onClick={() => onUpdateProfile({ ...profile, selectedSkinId: skin.id })}
                  className={`skin-pill ${active ? 'active' : ''}`}
                  style={{
                    borderColor: active ? skin.emissiveHex : undefined,
                  }}
                >
                  <span
                    className="swatch"
                    style={{ background: `linear-gradient(135deg, ${skin.secondaryHex}, ${skin.emissiveHex})` }}
                  />
                  <span>{skin.name}</span>
                  {!unlocked && <small>Drop</small>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: 23-Weapon Arsenal & 9-Slot Gunsmith */}
      <div className="panel arsenal-panel">
        <div className="section-block">
          <h3><Crosshair size={14} /> Arsenal ({spec.weapons.length} Blasters)</h3>
          <div className="cat-tabs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`chip ${category === cat ? 'chip-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="weapon-list">
            {filteredWeapons.map((w) => {
              const active = w.id === selectedWeapon.id;
              const unlocked = playerTier >= w.unlockTier || w.unlockTier <= 3;
              return (
                <button
                  key={w.id}
                  disabled={!unlocked}
                  onClick={() => onUpdateProfile({ ...profile, selectedWeaponId: w.id })}
                  className={`weapon-card ${active ? 'active' : ''}`}
                  style={{ borderColor: active ? w.accent : undefined }}
                >
                  <div className="wc-top">
                    <strong>{w.name}</strong>
                    <span className="tier-pill" style={{ color: unlocked ? '#34D399' : '#FACC15' }}>
                      {unlocked ? 'READY' : `TIER ${w.unlockTier}`}
                    </span>
                  </div>
                  <div className="wc-meta">
                    <span>{w.damage}{w.burst > 1 ? `×${w.burst}` : ''} DMG</span>
                    <span>{w.rpm} RPM</span>
                    <span>{w.magSize} MAG</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="section-block">
          <h3>9-Slot Gunsmith</h3>
          <div className="slot-tabs">
            {spec.attachmentSlots.map((slot) => {
              const equipped = Boolean(profile.selectedAttachments[slot]);
              return (
                <button
                  key={slot}
                  className={`chip ${activeSlot === slot ? 'chip-active' : ''} ${equipped ? 'chip-equipped' : ''}`}
                  onClick={() => setActiveSlot(slot)}
                >
                  {slot.toUpperCase()}
                </button>
              );
            })}
          </div>

          <div className="att-list">
            {slotAttachments.map((att) => {
              const unlocked = profile.unlockedAttachments.includes(att.id);
              const equipped = profile.selectedAttachments[activeSlot] === att.id;
              return (
                <button
                  key={att.id}
                  disabled={!unlocked}
                  onClick={() => toggleAttachment(activeSlot, att.id)}
                  className={`att-card ${equipped ? 'active' : ''}`}
                >
                  <div>
                    <strong>{att.name}</strong>
                    <p className="muted">
                      {[
                        att.damageMult && `DMG ×${att.damageMult}`,
                        att.rpmMult && `RPM ×${att.rpmMult}`,
                        att.rangeMult && `RNG ×${att.rangeMult}`,
                        att.magMult && `MAG ×${att.magMult}`,
                        att.reloadMult && `RLD ×${att.reloadMult}`,
                        att.recoilMult && `REC ×${att.recoilMult}`,
                        att.adsSpreadMult && `SPR ×${att.adsSpreadMult}`,
                        att.adsZoom && `ZOOM ${att.adsZoom}×`,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                  <span className="tier-pill">
                    {!unlocked ? 'DROP' : equipped ? 'EQUIPPED' : 'EQUIP'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{
  label: string;
  base: number;
  modded: number;
  max: number;
  invert?: boolean;
}> = ({ label, base, modded, max, invert }) => {
  const diff = modded - base;
  const better = invert ? diff < 0 : diff > 0;
  const pct = Math.min(100, Math.round((modded / max) * 100));

  return (
    <div className="stat-row">
      <div className="stat-labels">
        <span>{label}</span>
        <span>
          <strong>{modded}</strong>
          {diff !== 0 && (
            <small style={{ color: better ? '#34D399' : '#FB7185', marginLeft: 6 }}>
              ({diff > 0 ? `+${diff}` : diff})
            </small>
          )}
        </span>
      </div>
      <div className="stat-bar">
        <div
          className="stat-fill"
          style={{
            width: `${pct}%`,
            background: better ? '#34D399' : '#38BDF8',
          }}
        />
      </div>
    </div>
  );
};
