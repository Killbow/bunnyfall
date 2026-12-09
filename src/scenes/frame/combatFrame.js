import { addItem, spendAmmoFor } from '../../items/inventory.js';
import {
  aimedBlowInfo, isBowWeapon, playerPainVoice, playPlayerVoice, SWING_FATIGUE_COST, tallySwingSkills,
} from '../../combat/hostCombat.js';
import { audio } from '../../audio/audio.js';
import { bowDamageArrow } from '../../combat/enemyEquipment.js';
import { calculateAttackDamage } from '../../combat/formulas.js';
import { ENEMY_HIT_VOLUME, hitSoundFor, PLAYER_HIT_VOLUME, SOUND, swingSoundFor } from '../../audio/soundClips.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';
import { hurtPlayer, playerBlowCameToNothing, playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { inflictPoison } from '../../afflictions/poisons.js';
import { knockedDown } from '../../combat/blowEffects.js';
import { lycanthropeMoveSound } from '../../afflictions/lycanthropy.js';
import { makeInView } from '../../player/cameraView.js';
import { meterFor } from '../../render/perfMeter.js';
import { multiply } from '../../world/mat4.js';
import { playerArrowHitFoe } from '../../combat/arrowFlight.js';
import { SHAFT_REACH_M, underwaterLookUniforms } from '../../world/underwaterLook.js';
import { SKILLS, tallySkill } from '../../characters/skills.js';
import { sunDirection } from '../../world/worldClock.js';
import { engineBossArrow, engineBossBoxes, engineBossSwing } from '../../systems/engineFall/engineBossHits.js';
import { allyOnlyArrowTargets } from '../../combat/allyExtraTargets.js';

/** @param {any} shared */
export function createCombatFrame(shared) {
  const {
    _crimeResponse, _deckBodies, _fr, _guardPool, _underLook, arrows, cam, cityGuards, deepWaters, drainExteriorFatigue,
    duelArrowTargets, duelMeleeHit, duelStrikeOut, dwRender, exteriorFoes, gamePaused, hitEffects, livingStrikeRoad,
    livingStruckPool, magic, modes, navalLeash, player, playerTicker, renderer, serpentArrowOn, townTalk, walkMode, weaponRig,
  } = shared;
  function frameArrowsPhase(now, dt) {
    const { minute, foeDt } = _fr;
    meterFor(renderer.gl)?.markCpu('arrows');
    arrows.tick(foeDt, () => ({
      // Enemy arrows hunt only a spawned, walking player: fly and orbit camera modes have no capsule to hit.
      playerFeet: walkMode && shared.playerSpawned ? player.pos : null,
      playerHeight: player.height,
      onPlayerHit: (m) => {
        const shooter = m.shooterFoe;
        tallySkill(playerEntity, SKILLS.Dodging, 1);
        const dmg = shooter && !shooter.dead ? exteriorFoes.partyHit(calculateAttackDamage(shooter.entity, playerEntity, {
          weapon: m.weapon,
          blowInfo: m.aimed ? aimedBlowInfo(m) : null,
          onInflictPoison: (att, tgt, pt) => inflictPoison(playerEntity, pt, false, { currentMinute: Math.floor(playerTicker.ownMinutes) }),
          say: (l) => townTalk.say(l),
        }), shooter) : 0;
        if (dmg > 0) {
          hurtPlayer(playerEntity, dmg);
          audio.playOneShot(hitSoundFor(m.weapon), PLAYER_HIT_VOLUME);
          flashPlayerDamage(dmg);
          playPlayerVoice(audio, playerPainVoice(playerEntity, dmg));
          surfacePlayer();
        } else playerBlowCameToNothing(playerEntity);
        addItem(playerEntity.items, bowDamageArrow());
      },
      foeTargets: [...[...exteriorFoes.foes, ...cityGuards.guards]
        .filter((t) => !t.dead && t.ai).map((t) => ({ feet: t.ai.feet, ref: t })), ...duelArrowTargets(), ...allyOnlyArrowTargets()],
      onFoeHit: (m, t) => (t?.duel ? undefined : exteriorFoes.arrowHitFoe(m, t)),
      boxTargets: engineBossBoxes(shared.serpentHost?.handBoxes?.() ?? null),
      onPlayerArrowHitBox: (m, t) => (t?.engine ? engineBossArrow(m) : serpentArrowOn(m, t)),
      onPlayerArrowHitFoe: (m, t) => (t?.duel ? duelStrikeOut('arrow', m.weapon ?? null, null, m.drawMs ?? weaponRig.playerWeapon?.lastDrawMs ?? 0, t.id, { off: !!weaponRig.playerWeapon?.isOffHandItem?.(m.weapon) }) : playerArrowHitFoe(m, t, {
        playerEntity, playerWeapon: weaponRig.playerWeapon, playerFeet: player.pos,
        dealDamage: (f, d) => (cityGuards.guards.includes(f)
          ? cityGuards.hurtGuard(f, d, player.pos, m.dir, { kind: 'arrow', abilityControl: m.technique?.control })
          : exteriorFoes.damageFoe(f, d, player.pos, m.dir, { kind: 'arrow', weapon: m.weapon ?? null, abilityControl: m.technique?.control })),
        audio, hitEffects, say: (l) => townTalk.say(l),
        onInflictPoison: (att, tgt, pt) => (cityGuards.guards.includes(t) ? inflictPoison(tgt, pt, false, { currentMinute: Math.floor(playerTicker.ownMinutes) }) : exteriorFoes.poisonFoe(t, pt)),
        // A shaft that lost the damage roll still enrages what it hit and wakes the area, in every pool, as in DFU.
        onAttackFromPlayer: (f) => (cityGuards.guards.includes(f)
          ? cityGuards.handleAttackFromPlayer(f, player.pos)
          : exteriorFoes.attackFromPlayer(f, player.pos, 'arrow')),
      })),
    }));
    arrows.draw(renderer);
    if (deepWaters && dwRender && shared._dwFogP?.under && shared._dwFrame) {
      dwRender.drawUnderwaterLook(underwaterLookUniforms({ depth: shared._dwFogP.oceanY - cam.pos[1], daylight: shared._dwFrame.daylight, toSun: sunDirection(minute), sunColor: renderer._sunColor, sunScale: renderer._sunScale }, _underLook), shared._dwFogP.oceanY, SHAFT_REACH_M, now / 1000);
      renderer.markForeignPass();
    }
  }
  function frameRigPhase(now, dt) {
    const { paralyzed, proj, view } = _fr;
    meterFor(renderer.gl)?.markCpu('rig');
    const frameSpells = () => {
    if (walkMode && shared.playerSpawned) {
      if ((modes?.mode ?? 'exterior') === 'exterior') {
        const _mfwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
        magic.firePending([...cam.pos], _mfwd, gamePaused());
        magic.update(dt, player.pos, _mfwd, player.height, player.feetAt());
        // Spells such as Gravity Well move deck bodies, so save their spots again or the carry undoes it.
        if (_deckBodies.size) navalLeash();
        { const mv = lycanthropeMoveSound(playerEntity, dt); if (mv != null) audio.playOneShot(mv, 1); }
      }
      for (const ev of weaponRig.frame(dt, { paralyzed: paralyzed || knockedDown() })) {
        if (ev === 'bowSound') { audio.playOneShot(SOUND.ArrowShoot, 1.1); continue; }
        if (ev !== 'hit') continue;
        // Every ranged weapon counts as a bow here: isBowWeapon is scored on Archery, as the crossbow and the Royal Ballista are.
        if (isBowWeapon(weaponRig.playerWeapon.weapon)) {
          const shot = { summoned: false };
          if (spendAmmoFor(playerEntity.items, weaponRig.playerWeapon.weapon, shot)) {
            drainExteriorFatigue(SWING_FATIGUE_COST);
            tallySwingSkills(playerEntity, weaponRig.playerWeapon.weapon, weaponRig.playerWeapon.blowWeight);
            const fwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
            arrows.fire(cam.pos, fwd, { fromPlayer: true, weapon: weaponRig.playerWeapon.weapon, summoned: shot.summoned }); weaponRig.noteShot?.(weaponRig.playerWeapon.weapon);
          }
          continue;
        }
        drainExteriorFatigue(SWING_FATIGUE_COST);
        const lookFwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
        const guardHitSound = (g) => audio.play3d(hitSoundFor(weaponRig.playerWeapon.strikingWeapon), g.ai.feet, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        // swing is the one swing's token: the attack grunt rolls in the first pool that has anyone, not in each.
        const swing = {};
        const abilityBlow = weaponRig.playerWeapon.techniqueBlow?.ability;
        if (!abilityBlow && duelMeleeHit(cam.pos, makeInView(proj, view, multiply))) {
          tallySwingSkills(playerEntity, weaponRig.playerWeapon.weapon, weaponRig.playerWeapon.blowWeight);
          surfacePlayer();
        } else if (!cityGuards.resolvePlayerHit(weaponRig.playerWeapon, cam.pos, lookFwd, player.pos, makeInView(proj, view, multiply), guardHitSound, { swing })) {
          if (exteriorFoes.resolvePlayerHit(weaponRig.playerWeapon, cam.pos, lookFwd, player.pos, makeInView(proj, view, multiply), guardHitSound, { swing })
            // the Orrery Heart takes ability blows as the gate's boss does; only a duel keeps them out
            || engineBossSwing(weaponRig.playerWeapon, cam.pos, lookFwd, makeInView(proj, view, multiply))) {
            tallySwingSkills(playerEntity, weaponRig.playerWeapon.weapon, weaponRig.playerWeapon.blowWeight);
            surfacePlayer();
          } else if (!abilityBlow)
          cityGuards.resolveCivilianHit(weaponRig.playerWeapon, cam.pos, lookFwd, player.pos, livingStruckPool(_guardPool()),
            { onMurder: () => _crimeResponse(), onHitSound: guardHitSound, swing }).then((r) => {
            if (r?.carriedHit) tallySwingSkills(playerEntity, weaponRig.playerWeapon.weapon, weaponRig.playerWeapon.blowWeight);
            r ||= livingStrikeRoad(cam.pos, lookFwd);
            if (r?.crime || r?.struck) surfacePlayer();
            // The no-enemy swing sound plays at the hit frame, but not when the env arm consumed the swing.
            else if (r?.spared || !modes?.attemptExteriorDoorBash?.(cam.pos, lookFwd)) audio.playOneShot(swingSoundFor(weaponRig.playerWeapon.weapon), 1.1);
          }).catch((e) => console.error('[civil]', e));
        } else if (weaponRig.playerWeapon.techniqueBlow) {
          if (exteriorFoes.resolvePlayerHit(weaponRig.playerWeapon, cam.pos, lookFwd, player.pos, makeInView(proj, view, multiply), guardHitSound, { swing })) surfacePlayer();
        }
      }
    }
    };
    frameSpells();
  }
  return { frameArrowsPhase, frameRigPhase };
}
