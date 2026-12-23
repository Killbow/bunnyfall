// The world's professions at boot: the professions HUD and the gather host with its herb, ore,
// tree, hunting, and fishing kinds. It also sets the crafting pages, the salvage realm act, and
// the feast share. All of it runs only when the account has the professions.
import { accountRefusalText, storedSession } from '../net/accountClient.js';
import { addItem } from '../items/inventory.js';
import { affixLine, reforgeableLines, reforgeChoices } from '../items/lootRarity.js';
import { allyCastFrame } from '../magic/allyCast.js';
import { appStorage } from '../platform/appStorage.js';
import { artRaceOf } from '../characters/races.js';
import { audio } from '../audio/audio.js';
import { BAG_KG_LIMIT, madeWhere, movedFirstText } from '../net/bagLaw.js';
import {
  heldKeysOf as bagHeldKeysOf, heldOf as bagHeldOf, roomFor as bagRoomFor, bagWeight, emptyBagIntoPack, hasBag,
} from './materialsBag.js';
import { billboardSize } from '../world/rmbFlats.js';
import { bodiesHere, createBodyStamps, huntKind } from './huntHost.js';
import { BREW_KEPT_TEXT, brewedText } from './alchemyItems.js';
import { chainStopText, refinedText } from '../net/chainLaw.js';
import { characterIdOf } from '../characters/characterId.js';
import {
  chiselBand, DISH_LEVEL, facetBand, heatBand, panBand, planeBand, QUALITY_NAMES, recipeById, stitchBand,
} from '../net/recipeLaw.js';
import { controllerLook } from '../player/lookFilter.js';
import {
  craftedText, essenceReforgeRefusal, mintPieces, REFORGE_LOST_TEXT, reforgeItem, storedText, TEMPER_LOST_TEXT,
  TEMPER_MOVED_TEXT, temperItem, runeChoices, runeItem,
} from './smithItems.js';
import { craftXpText } from '../ui/craftXpWords.js';
import { createCraftHost } from './craftHost.js';
import { createFishItem } from '../underwater/deepWatersFishItems.js';
import { createGatherHost } from './gatherHost.js';
import { createProfHud } from '../ui/profHud.js';
import { currentWeather, currentSnowShare } from '../weather/weatherSim.js';
import { rainKind, installRainBucket } from './rainHost.js';
import { installRainArt } from './rainArt.js';
import { cursorActive, holdCursor, requestLook, setCursorActive } from '../player/pointerLock.js';
import { deductGold, totalGoldAmount } from '../justice/court.js';
import { disenchantableOf, setProfessionsPages } from '../ui/profPages.js';
import { feetWaterCoverage, SWIM_COVERAGE } from '../player/exteriorSurface.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { fishKind } from './fishHost.js';
import { flatBatchAabb } from '../render/frustum.js';
import { getInteractionMode } from '../player/interactionMode.js';
import { getPref } from '../ui/uiPrefs.js';
import { hallStepsFor } from '../net/fortLaw.js';
import { hasSkillet } from '../systems/survival/camp.js';
import { held, pressed } from '../ui/input.js';
import { herbKind } from './herbHost.js';
import { isEquipped } from '../characters/equip.js';
import { isInLocationRect, locationWorldRect, worldCoordToMapPixel } from '../world/streamingWorld.js';
import { isPlayerInTown } from '../world/nearbyObjects.js';
import { itemFeeValue, materialValue, potionValue, pricedStation, recipeValue } from './craftFees.js';
import { itemLongName } from '../items/itemInfo.js';
import { liveStat } from '../characters/statMods.js';
import { materialCountLabel, materialLabel } from './profItems.js';
import { materialPicture } from '../ui/menuPicture.js';
import { mineKind } from './mineHost.js';
import { overlayOpen } from '../ui/enhancedOverlays.js';
import { pieceQuality, reforgeEssence, temperRecipeOf, temperRefusal, withTemperGold } from '../net/temperLaw.js';
import { plaqueActionFor, plaqueStep } from '../items/quickLoot.js';
import { playerEntity } from '../characters/playerEntity.js';
import { professionName, smeltRecipe, stockOf, trackOf, RUNECASTER } from '../net/professionLaw.js';
import { realmGoldAct } from '../saves/realmSaves.js';
import { registerPlayerKillListener } from '../player/playerKills.js';
import { reticleAnchor, worldPlaqueOn } from '../ui/worldPlaque.js';
import { SCALED_OCEAN_ELEVATION, STREAMING_TERRAIN_SCALE } from '../world/terrainSampler.js';
import { setFeastShare, shareFeastWith } from './cookItems.js';
import { setSalvageRealmAct } from '../ui/salvageMaterials.js';
import { showHaul } from '../ui/pickupFeed.js';
import { skyMinutes } from '../world/worldTick.js';
import { t } from '../ui/textManager.js';
import { treeKind } from './treeHost.js';
import { trophyDoor } from '../systems/hunt/trophies.js';
import { utcDayOfMs } from '../net/nodeLaw.js';

/** @param {any} shared */
const RUNE_READ_MS = 30_000;

export function createProfessionsBootWorld(shared) {
  const {
    actKeyWord, BAG_DEPOSIT_KEPT_TEXT, built, cam, canvas, collider, cookFireHere, craftStation, csaRuntime,
    deepWaters, exteriorFoes, gamePaused, getTexture, heightAt, locationIndex, maps, marksBook, motherlodeBook,
    onlineCheckpoint, pieceKept, player, playerTravelPixel, profBook, profChoose, profMint, profMintCraft,
    realmSession, renderer, saveSoon, seatHere, state, toldBalance, townTalk, uploadRecord, walkMode, workbenchHere,
  } = shared;
  if (profBook) {
    const runeRead = { at: -Infinity, busy: false, pieces: /** @type {{ provenance: string, record: string }[]} */ ([]) };
    const hud = createProfHud({ anchor: () => reticleAnchor(canvas, fieldOfView()) });
    if (hud) {
      const bodyStamps = createBodyStamps({ nowMs: () => Date.now() + shared._sharedOffsetMs });
      registerPlayerKillListener('hunting', (entity) => { bodyStamps.stamp(entity); });
      shared.huntBodies = () => bodiesHere(shared.modeNow(), { street: exteriorFoes, dungeon: shared.modes?.dungeonCtx, interior: shared.modes?.interiorFoes }, bodyStamps);
      const openHuntLoot = (key) => (shared.modeNow() === 'interior' ? shared.modes?.openInteriorBody?.(key)
        : key.startsWith('foeCorpse:') ? shared.openBodyLoot(key) : shared.modes?.dungeonCtx?.takeLoot(key, getInteractionMode()));
      const _fishSeaT = [0, 0, 0];
      installRainArt();
      const rain = rainKind({ book: profBook, host: {
        character: () => characterIdOf(playerEntity), pixel: () => playerTravelPixel(), mode: () => shared.modeNow(),
        free: () => walkMode && !csaRuntime?.isSailing?.() && !shared.travelView?.active, feet: () => player.pos, yaw: () => cam.yaw,
        pixelTranslation: (x, y, out) => state.pixelTranslation(x, y, out), groundY: (x, z) => heightAt(x, z),
        ground: () => { try { const px = playerTravelPixel(); return { climate: maps.getClimateIndex(px.x, px.y), region: maps.getRegionIndexAt(px.x, px.y) }; } catch { return null; } },
        day: () => utcDayOfMs(Date.now() + shared._sharedOffsetMs), weather: () => currentWeather(), snow: () => currentSnowShare(),
        restand: (x, y) => shared.gatherHost?.restandAt(x, y), storage: () => appStorage(),
        art: { upload: (archive, record) => uploadRecord(archive, record) },
      } });
      installRainBucket(rain);
      shared.gatherHost = createGatherHost({
        book: profBook, hud, kinds: [herbKind({ book: profBook }), mineKind({ book: profBook, lodes: motherlodeBook, marks: marksBook, cave: () => shared.modes?.mineHere?.() ?? null, struck: (n) => shared.modes?.mineStruck?.(n) }),
          treeKind({ book: profBook, renderer, flatBatchAabb, getTexture, billboardSize, uploadRecord }),
          huntKind({ book: profBook, bodies: () => shared.huntBodies(), openLoot: openHuntLoot, trophy: trophyDoor(saveSoon) }),
          fishKind({ book: profBook, host: {
            pixel: () => playerTravelPixel(),
            ground: () => { try { const px = playerTravelPixel(); return { climate: maps.getClimateIndex(px.x, px.y), region: maps.getRegionIndexAt(px.x, px.y) }; } catch { return null; } },
            eye: () => ({ pos: cam.pos, dir: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)] }),
            feet: () => (walkMode ? player.pos : cam.pos),
            hour: () => Math.floor((((skyMinutes() % 1440) + 1440) % 1440) / 60),
            storm: () => currentWeather() === 'thunder',
            climateAt: (x, y) => { try { return maps.getClimateIndex(x, y); } catch { return null; } },
            day: () => utcDayOfMs(Date.now() + shared._sharedOffsetMs),
            busy: () => !!csaRuntime?.isSailing?.() || !!shared.naval?.aiming || !!shared.naval?.boarding,
            waterAt: (pos) => { const g = shared.groundSampleAt(pos); const c = g ? feetWaterCoverage(g.tile, g.feet) : null; return c == null ? null : c >= SWIM_COVERAGE; },
            waterY: (pos) => { const g = heightAt(pos[0], pos[2]); return Number.isFinite(g) ? Math.max(g, (deepWaters?.oceanLocalY ?? SCALED_OCEAN_ELEVATION * STREAMING_TERRAIN_SCALE) + state.pixelTranslation(state.current.x, state.current.y, _fishSeaT)[1]) : null; },
            tug: () => { if (!getPref('touchHaptics')) return; try { navigator.vibrate?.(120); } catch { } },
            trophy: (species) => {
              const item = createFishItem(species);
              if (!item) return false;
              addItem((playerEntity.items ??= []), item);
              saveSoon.changed();
              return true;
            },
          } }), rain],
        renderer, getTexture, uploadRecord, billboardSize, flatBatchAabb,
        built: () => built, pixelTranslation: (x, y, out) => state.pixelTranslation(x, y, out),
        pixelInfo: (x, y) => { try { return { climate: maps.getClimateIndex(x, y), region: maps.getRegionIndexAt(x, y) }; } catch { return null; } }, settled: (pos) => { const wc = state.worldCoords(pos), p = worldCoordToMapPixel(wc.x, wc.z), loc = locationIndex.get(`${p.x},${p.y}`); return !!loc?.exterior?.exteriorData && isPlayerInTown(loc.mapTableData?.locationType, { mustBeInLocationRect: true, mustBeOutside: true, inLocationRect: isInLocationRect(wc.x, wc.z, locationWorldRect(loc, p.x, p.y)), inside: false }); },
        nowMs: () => Date.now() + shared._sharedOffsetMs, haul: (entries) => showHaul(entries),
        inTerritory: () => !!shared.companyTerritory?.inMine(),
        audio,
        marks: marksBook,
        eye: () => ({ pos: cam.pos, dir: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)] }),
        clear: (from, to, underground, interior = false) => {
          const c = underground ? shared.modes?.dungeonCtx?.collider : interior ? shared.modes?.interiorCollider : collider;
          if (!c?.raycast) return true;
          const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
          const l = Math.hypot(d[0], d[1], d[2]) || 1;
          const room = l - 0.35;
          return room <= 0 || !(c.raycast(from, [d[0] / l, d[1] / l, d[2] / l], room) < room);
        },
        view: () => ({ yaw: (cam.yaw * 180) / Math.PI, pitch: (cam.pitch * 180) / Math.PI }),
        feet: () => (walkMode ? player.pos : cam.pos),
        entity: () => playerEntity,
        keyLabel: (a) => actKeyWord(a) ?? '?',
        // A click strikes the act as either the swing button or the activation button.
        input: () => ({ held: held(shared.keys, 'Interact') || held(shared.keys, 'ActivateCenterObject'), attack: pressed(shared.latch.edge, shared.keys, 'SwingWeapon') || pressed(shared.latch.edge, shared.keys, 'ActivateCenterObject'), use: pressed(shared.latch.edge, shared.keys, 'Interact'), choice: !csaRuntime?.isSailing() && pressed(shared.latch.edge, shared.keys, 'ActChoice') }),
        plaque: () => worldPlaqueOn(),
        lit: (key) => plaqueActionFor(key),
        choose: (rows, pick) => profChoose(rows, pick),
        step: (n) => plaqueStep(n),
        active: () => walkMode && shared.modeNow() === 'exterior' && !townTalk.overlayActive && !shared.modes?.deathUp?.() && !shared.modes?.transitioning && !shared.travelView?.active,
        activeDungeon: () => walkMode && shared.modeNow() === 'dungeon' && !shared.modes?.dungeonCtx?.uiOverlayActive && !shared.modes?.deathUp?.() && !shared.modes?.transitioning,
        activeInterior: () => walkMode && shared.modeNow() === 'interior' && !shared.modes?.overlayHeld && !townTalk.overlayActive && !shared.modes?.deathUp?.() && !shared.modes?.transitioning,
        onSettle: () => { profBook.settle(profMint, profMintCraft).catch(() => {}); }, pointer: (want) => { const relock = () => { if (!cursorActive() && !gamePaused() && !shared.pointerSurfaces.size && !(shared.modes?.modalWindowUp?.() ?? false) && !overlayOpen() && !shared.travelView?.active) requestLook(canvas); }; if (want === 'look') { if (cursorActive()) { setCursorActive(false); relock(); } return null; } if (controllerLook()) return null; const off = holdCursor(); return () => { if (!off()) return; if (shared.backButtonHeld) shared.escRelock = relock; else relock(); }; },
      });
      const myHall = (profession) => hallStepsFor(seatHere(shared._musicLoc?.mapTableData?.mapId), shared.guildBook?.guild?.id ?? null, profession);
      const alchemyHall = () => myHall('alchemy');
      // A realm character's salvage leaves the saved record in the salvage batch, with the save checkpointed first.
      setSalvageRealmAct(realmSession ? (o) => realmGoldAct({ ...o, session: realmSession, checkpoint: () => onlineCheckpoint() }) : null);
      const essenceReforgeFee = (item) => {
        const station = pricedStation(shared.modes?.enchantHere?.() ?? null, itemFeeValue(item));
        return station ? station.fee * 2 : null;
      };
      setProfessionsPages({
        reforgeKit: () => shared.modes?.enchantHere?.() ? shared.modes.workshopReforgeDeps() : null,
        ...createCraftHost({ player: () => playerEntity, forge: () => shared.modes?.forgeHere?.() ?? null, book: () => profBook, saved: () => saveSoon.changed(), nameOf: (it) => itemLongName(it), worn: (it) => isEquipped(it), gold: () => totalGoldAmount(playerEntity), pay: (n) => deductGold(playerEntity, n) }),
        book: profBook, name: (k) => materialLabel(k), provision: (body) => profBook.provMake({ ...body, seat: alchemyHall().seat }, profMintCraft),
        // The service makes a Company feast at a hall its Company holds, the seat provision sends; the pot preview reads the same.
        feastHere: () => alchemyHall().seat != null, wearer: () => ({ gender: playerEntity.gender ?? 'male', race: artRaceOf(playerEntity) }), withdraw: (k, n) => profBook.withdraw(k, n, profMint),
        picture: (k, wake) => materialPicture(k, { onReady: wake }),
        settle: () => profBook.settle(profMint, profMintCraft),
        deposit: async (plan) => (await profBook.depositMany(plan)).map((r, i) => (r?.ok ? { ok: true, text: `${plan[i].qty} ${materialCountLabel(plan[i].material, plan[i].qty)} put in the Stores.` }
          : { ok: false, kept: r?.kept === true, text: r?.kept ? BAG_DEPOSIT_KEPT_TEXT : accountRefusalText(r?.error) })),
        inTown: () => shared._storesReached(),
        room: (k) => bagRoomFor(playerEntity, k),
        carriedHeld: (k) => bagHeldOf(playerEntity, k, { counter: false }),
        heldKeys: () => bagHeldKeysOf(playerEntity),
        counterHeld: (k) => bagHeldOf(playerEntity, k) - bagHeldOf(playerEntity, k, { counter: false }),
        bag: () => ({ has: hasBag(playerEntity.items), kg: bagWeight(playerEntity), max: BAG_KG_LIMIT, count: playerEntity.bagItems?.length ?? 0 }),
        emptyBag: () => { const r = emptyBagIntoPack(playerEntity); if (r.moved > 0) saveSoon.changed(); return r; },
        forge: () => shared.modes?.forgeHere?.() ?? null,
        craft: async (recipe, { clean, heartwood = false, dye = null, cracked = false, ...more }) => {
          const st = craftStation(recipeById(recipe)?.profession);
          const f = pricedStation(st.here(), recipeValue(recipe));
          if (!f) return { ok: false, text: `You are not at ${st.a}.` };
          if (f.fee > 0 && totalGoldAmount(playerEntity) < f.fee) return { ok: false, text: `The ${f.who ?? st.who} asks ${f.fee} gold for the use of the ${st.noun}.` };
          // The fee rides the kept craft and is paid as its pieces are minted, by this answer or a later settle.
          const { seat } = myHall(recipeById(recipe)?.profession);
          const r = await profBook.craft(recipe, { clean, heartwood, dye, cracked, fee: f.fee > 0 ? f.fee : 0, name: typeof playerEntity?.name === 'string' ? playerEntity.name : null, seat, ...more }, profMintCraft);
          const chain = [refinedText(r?.refined, materialLabel, (prof) => profBook.track(prof)), r?.ok ? '' : chainStopText(r?.stopped, r?.material, materialLabel)].filter(Boolean).join(' ');
          if (!r?.ok) return { ok: false, text: r?.kept ? `${st.kept}${chain ? ` ${chain}` : ''}` : `${accountRefusalText(r?.error)}${movedFirstText(r)}${chain ? ` ${chain}` : ''}` };
          const paid = f.fee > 0 && !r.elsewhere;
          const rec = recipeById(recipe);
          const made = rec?.kind === 'siege' ? storedText(rec.name, Number(r.data.count) || 1) : craftedText(mintPieces(r.data));
          return { ok: true, text: `${chain ? `${chain} ` : ''}${made} ${more.form ? `+${Number(r.data.xp) || 0} ${trackOf(rec?.profession ?? 'smithing')} experience` : craftXpText(rec, r.data, st.xp, profBook.limit(rec?.profession))}${paid ? `, and paid the ${f.who ?? st.who} ${f.fee} gold` : ''}.` };
        },
        stock: async (material, qty, counter = stockOf(material)?.counter) => {
          const r = await profBook.stock(material, qty);
          toldBalance(r?.data?.balance);
          const who = counter === 'furnisher' ? 'furnisher' : counter === 'weavers' ? 'Weavers' : counter === 'apothecaries' ? 'Apothecaries' : counter === 'grocers' ? 'Grocers' : 'smith';
          return r?.ok ? { ok: true, text: `Bought ${r.data.qty} ${materialCountLabel(material, r.data.qty)} from the ${who} for ${r.data.marks} Imperial Argents.` } : { ok: false, text: accountRefusalText(r?.error) };
        },
        heatBand: () => heatBand({ strength: liveStat(playerEntity, 'strength'), agility: liveStat(playerEntity, 'agility') }),
        workbench: () => workbenchHere(),
        planeBand: () => planeBand({ agility: liveStat(playerEntity, 'agility'), willpower: liveStat(playerEntity, 'willpower') }),
        purse: () => totalGoldAmount(playerEntity),
        loom: () => shared.modes?.loomHere?.() ?? null,
        stitchBand: () => stitchBand({ agility: liveStat(playerEntity, 'agility'), speed: liveStat(playerEntity, 'speed') }),
        mason: () => shared.modes?.masonHere?.() ?? null,
        chiselBand: () => chiselBand({ strength: liveStat(playerEntity, 'strength'), endurance: liveStat(playerEntity, 'endurance') }),
        fire: () => cookFireHere(),
        panBand: () => panBand({ intelligence: liveStat(playerEntity, 'intelligence'), personality: liveStat(playerEntity, 'personality') }),
        skillet: () => hasSkillet(playerEntity?.items),
        cookSteps: () => myHall('cooking').steps,
        jeweller: () => shared.modes?.jewellerHere?.() ?? null,
        jewelSteps: () => myHall('jewelcrafting').steps,
        alchemy: () => shared.modes?.alchemyHere?.() ?? null,
        alchemySteps: () => alchemyHall().steps,
        brew: async (potion, keys) => {
          const f = pricedStation(shared.modes?.alchemyHere?.() ?? null, potionValue(potion));
          if (!f) return { ok: false, text: 'You are not at an alchemy station.' };
          if (f.fee > 0 && totalGoldAmount(playerEntity) < f.fee) return { ok: false, text: `The alchemist asks ${f.fee} gold for the use of the station.` };
          const { seat } = alchemyHall();
          const r = await profBook.brew(potion, keys, { fee: f.fee > 0 ? f.fee : 0, seat }, profMintCraft);
          if (!r?.ok) return { ok: false, text: r?.kept ? BREW_KEPT_TEXT : r?.error === 'prof-busy' ? 'Your hands are busy with another craft.' : `${accountRefusalText(r?.error)}${movedFirstText(r)}` };
          const paid = f.fee > 0 && !r.elsewhere;
          return { ok: true, text: `${brewedText(r.data)} (+${r.data.xp} ${professionName('alchemy')} experience)${paid ? `, and paid the alchemist ${f.fee} gold` : ''}.` };
        },
        enchanter: () => shared.modes?.enchantHere?.() ?? null,
        disenchantable: () => disenchantableOf(playerEntity.items, { kept: pieceKept, book: profBook }),
        disenchant: async (provenance) => {
          const owner = characterIdOf(playerEntity), account = storedSession(appStorage())?.id;
          const pack = playerEntity.items;
          const here = () => owner === characterIdOf(playerEntity) && account === storedSession(appStorage())?.id && pack === playerEntity.items;
          const f = pricedStation(shared.modes?.enchantHere?.() ?? null, itemFeeValue((playerEntity.items ?? []).find((x) => x?.provenance === provenance)));
          if (!f) return { ok: false, text: 'You are not at an enchanting station.' };
          if (f.fee > 0 && totalGoldAmount(playerEntity) < f.fee) return { ok: false, text: `The enchanter asks ${f.fee} gold to take a piece apart.` };
          const it = (playerEntity.items ?? []).find((x) => x?.provenance === provenance) ?? null;
          const name = it ? itemLongName(it) : 'the piece';
          // The piece leaves the pack once, since a repeat answer finds it already gone.
          let out = null;
          const takeOut = () => {
            const at = (playerEntity.items ?? []).findIndex((x) => x?.provenance === provenance);
            if (at >= 0) out = { piece: playerEntity.items.splice(at, 1)[0], at };
            return at >= 0;
          };
          let r;
          if (realmSession) {
            // For a realm character the checkpoint runs first, the piece leaves the pack as the service
            // is first asked, and it returns on a refusal.
            let asked = false;
            r = await realmGoldAct({
              session: realmSession, checkpoint: () => { if (here()) onlineCheckpoint(); },
              reserve: () => () => { if (out) { pack.splice(Math.min(out.at, pack.length), 0, out.piece); out = null; } },
              call: (at) => { if (!here()) return Promise.resolve({ ok: false, error: 'elsewhere', elsewhere: true }); if (!asked) { asked = true; takeOut(); } return out ? profBook.disenchant(provenance, at) : Promise.resolve({ ok: false, error: 'prof-piece-gone' }); },
            });
          } else {
            r = await profBook.disenchant(provenance);
            if (r?.ok && here() && !r.elsewhere) takeOut();
          }
          if (!here() || r?.elsewhere) return { ok: false, text: 'Your character changed while disenchanting. Check its Stores when you return.' };
          if (!r?.ok) {
            // A disenchant already recorded for this account (answer lost) removes the pack copy
            // and charges the fee the lost press owed.
            if (r?.error === 'prof-no-piece' && r?.why === 'disenchanted' && takeOut()) {
              const owed = f.fee > 0 ? Math.min(f.fee, totalGoldAmount(playerEntity)) : 0;
              if (owed > 0) deductGold(playerEntity, owed);
              profBook.refresh({ force: true }).catch(() => {});
              saveSoon.changed();
              return { ok: false, text: `${name} was already disenchanted. Its Essence is in your Stores, and it leaves your pack${owed > 0 ? `, and you paid the enchanter ${owed} gold` : ''}.` };
            }
            return { ok: false, text: accountRefusalText(r?.error) };
          }
          const paid = f.fee > 0 && out != null;
          if (paid) deductGold(playerEntity, Math.min(f.fee, totalGoldAmount(playerEntity)));
          // A landed realm act with a lost answer carries no data, so the Stores and track are read again.
          if (!r.data) profBook.refresh({ force: true }).catch(() => {});
          saveSoon.changed();
          const got = Number.isSafeInteger(r.data?.essence) ? `${r.data.essence} Arcane Essence (+${r.data.xp} Enchanting experience)` : 'Arcane Essence';
          return { ok: true, text: r.data?.essence === 0 ? t('prof.page.enchant.lost', '{name} is disenchanted (+{xp} Enchanting experience). Your Stores have no room for more Arcane Essence, so the Essence is lost{fee, plural, =0 {} other {. You paid the enchanter # gold}}.', { name, xp: r.data.xp, fee: paid ? f.fee : 0 }) : `${name} comes apart into ${got}${paid ? `, and paid the enchanter ${f.fee} gold` : ''}.` };
        },
        temperable: (where) => (playerEntity.items ?? []).filter((it) => it && !isEquipped(it) && !temperRefusal(it) && !(typeof it.provenance === 'string' && pieceKept(it.provenance)))
          .map((it) => ({ it, r: temperRecipeOf(it) })).filter(({ r }) => trackOf(r.profession) === (where === 'loom' ? 'outfitting' : 'smithing'))
          .map(({ it, r }) => ({ item: it, name: itemLongName(it), recipe: r.id, quality: pieceQuality(it), provenance: typeof it.provenance === 'string' ? it.provenance : null })),
        temper: async (offer) => {
          const r0 = recipeById(offer?.recipe);
          const loom = trackOf(r0?.profession) === 'outfitting';
          const f = withTemperGold(pricedStation((loom ? shared.modes?.loomHere?.() : shared.modes?.forgeHere?.()) ?? null, itemFeeValue(offer?.item)), offer?.quality);
          if (!f) return { ok: false, text: loom ? 'You are not at a loom.' : 'You are not at an anvil.' };
          const who = loom ? 'tailor' : 'smith';
          if (f.fee > 0 && totalGoldAmount(playerEntity) < f.fee) return { ok: false, text: `The ${who} asks ${f.fee} gold for a temper.` };
          const pack = playerEntity.items, it = offer.item;
          if (!pack?.includes(it) || isEquipped(it) || temperRefusal(it) || pieceQuality(it) !== offer.quality) return { ok: false, text: TEMPER_MOVED_TEXT };
          const name = itemLongName(it);
          const r = await profBook.temper(offer.recipe, offer.quality, offer.provenance);
          if (r?.elsewhere || pack !== playerEntity.items) return { ok: false, text: 'Your character changed while tempering. Check its Stores when you return.' };
          if (!r?.ok) return { ok: false, text: `${accountRefusalText(r?.error)}${movedFirstText(r)}` };
          // The temper fee is charged on the first answer heard, repeat or not.
          if (f.fee > 0) deductGold(playerEntity, Math.min(f.fee, totalGoldAmount(playerEntity)));
          const took = pack.includes(it) && temperItem(it, r.data);
          saveSoon.changed();
          if (!took) return { ok: false, text: TEMPER_LOST_TEXT };
          return { ok: true, text: `${name} is ${QUALITY_NAMES[r.data.quality]} now (+${r.data.xp} ${professionName(r0.profession)} experience)${f.fee > 0 ? `, and paid the ${who} ${f.fee} gold` : ''}.` };
        },
        // Runecaster (Enchanting 100): the account service's list of this character's Masterworks waiting for a rune,
        // read again at most every RUNE_READ_MS, each with its three possible pieces.
        runeOffers: (wake) => {
          if (profBook.track('enchanting')?.specs?.[100] !== RUNECASTER) return [];
          const now = Date.now();
          if (!runeRead.busy && now - runeRead.at > RUNE_READ_MS) {
            runeRead.busy = true;
            profBook.runes().then((r) => { if (r?.ok) runeRead.pieces = r.data?.pieces ?? []; }).catch(() => {})
              .finally(() => { runeRead.busy = false; runeRead.at = Date.now(); wake?.(); });
          }
          const held = new Map((playerEntity.items ?? []).filter((it) => typeof it?.provenance === 'string').map((it) => [it.provenance, it]));
          return runeRead.pieces.filter((p) => held.has(p.provenance)).map((p) => ({
            item: held.get(p.provenance), name: itemLongName(held.get(p.provenance)), provenance: p.provenance,
            choices: runeChoices(p.record).map((it) => ({ name: itemLongName(it), lines: (it.affixes ?? []).map((_, i) => affixLine(it, i)) })),
          })).filter((o) => o.choices.length > 0);
        },
        pickRune: async (offer, pick) => {
          const pack = playerEntity.items, it = offer?.item;
          if (!pack?.includes(it)) return { ok: false, text: TEMPER_MOVED_TEXT };
          const r = await profBook.rune(offer.provenance, pick);
          if (r?.elsewhere || pack !== playerEntity.items) return { ok: false, text: 'Your character changed while choosing. Look again when you return.' };
          if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
          runeRead.pieces = runeRead.pieces.filter((p) => p.provenance !== offer.provenance);
          const took = pack.includes(it) && runeItem(it, r.data?.record);
          saveSoon.changed();
          return took ? { ok: true, text: `${itemLongName(it)} carries the property you chose.` } : { ok: false, text: TEMPER_LOST_TEXT };
        },
        reforgeable: () => (playerEntity.items ?? []).filter((it) => it && reforgeEssence(it.rarity) && !essenceReforgeRefusal(it, reforgeableLines(it)[0]))
          .map((it) => ({
            item: it, name: itemLongName(it), tier: it.rarity,
            fee: essenceReforgeFee(it) ?? 0,
            lines: reforgeableLines(it).map((index) => ({ index, text: affixLine(it, index) })),
          })),
        essenceReforge: async (offer, index, choice) => {
          const fee = essenceReforgeFee(offer?.item);
          if (fee === null) return { ok: false, text: 'You are not at an enchanting station.' };
          if (fee > 0 && totalGoldAmount(playerEntity) < fee) return { ok: false, text: `The enchanter asks ${fee} gold to reforge a piece.` };
          const pack = playerEntity.items, it = offer.item;
          if (!pack?.includes(it) || essenceReforgeRefusal(it, index) || it.rarity !== offer.tier) return { ok: false, text: TEMPER_MOVED_TEXT };
          if (!reforgeChoices(it, index).some((a) => a.id === choice?.id && a.param === choice?.param)) {
            return { ok: false, text: 'Choose a replacement bonus first.' };
          }
          const original = it.affixes[index];
          const selection = JSON.stringify([pack.indexOf(it), index, original, choice]);
          const r = await profBook.reforge(offer.tier, selection);
          if (r?.elsewhere || pack !== playerEntity.items) return { ok: false, text: 'Your character changed while reforging. Check its Stores when you return.' };
          if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
          toldBalance(r.data?.balance);
          if (fee > 0) deductGold(playerEntity, Math.min(fee, totalGoldAmount(playerEntity)));
          const line = pack.includes(it) && r.data?.tier === it.rarity && it.affixes[index] === original ? reforgeItem(it, index, choice) : null;
          saveSoon.changed();
          if (!line) return { ok: false, text: REFORGE_LOST_TEXT };
          return { ok: true, text: `Reforged: ${affixLine(it, index)}${fee > 0 ? `, and paid the enchanter ${fee} gold` : ''}.` };
        },
        facetBand: () => facetBand({ willpower: liveStat(playerEntity, 'willpower'), luck: liveStat(playerEntity, 'luck') }),
        clothing: () => (playerEntity?.gender === 'female' ? 'WomensClothing' : 'MensClothing'),
        marks: () => marksBook?.state?.balance ?? null,
        marksOpen: () => marksBook?.state?.open !== false,
        smelt: async (recipe, count, { clean = false } = {}) => {
          const work = smeltRecipe(recipe);
          const bench = work?.station === 'workbench', loom = work?.station === 'loom', mason = work?.station === 'mason';
          const alch = work?.station === 'alchemy';
          const f = pricedStation((alch ? shared.modes?.alchemyHere?.() : mason ? shared.modes?.masonHere?.() : loom ? shared.modes?.loomHere?.() : bench ? workbenchHere() : shared.modes?.forgeHere?.()) ?? null, materialValue(work?.out, count));
          if (!f) return { ok: false, text: alch ? 'You are not at an alchemy station.' : mason ? 'You are not at a mason\'s bench.' : loom ? 'You are not at a loom.' : bench ? 'You are not at a workbench.' : 'You are not at a forge.' };
          const who = alch ? 'alchemist' : mason ? 'mason' : loom ? 'tailor' : bench ? (f.who ?? 'furnisher') : 'smith';
          if (f.fee > 0 && totalGoldAmount(playerEntity) < f.fee) return { ok: false, text: `The ${who} asks ${f.fee} gold for the use of the ${alch ? 'station' : mason ? 'mason\'s bench' : loom ? 'loom' : bench ? 'workbench' : 'forge'}.` };
          const r = await profBook.smelt(recipe, count, { clean });
          if (!r?.ok) return { ok: false, text: `${accountRefusalText(r?.error)}${movedFirstText(r)}` };
          // The smelt fee is charged on the first answer heard, repeat or not, since a lost first answer
          // makes the retry answer repeat.
          if (f.fee > 0) { deductGold(playerEntity, f.fee); saveSoon.changed(); }
          const out = smeltRecipe(r.data.recipe)?.out ?? recipe;
          const made = (Number(r.data.own) || 0) + (Number(r.data.bought) || 0) + (Number(r.data.loose) || 0) || r.data.count;
          const id = String(r.data.recipe);
          const verb = bench ? 'Sawed' : id.startsWith('burn:') ? 'Burnt' : id.startsWith('cure:') ? 'Cured' : id.startsWith('weave:') ? 'Wove'
            : id.startsWith('cut:') ? 'Cut' : id.startsWith('mix:') ? 'Mixed' : id.startsWith('distil:') ? 'Distilled' : alch ? 'Transmuted into' : 'Smelted';
          const xpWord = professionName(smeltRecipe(r.data.recipe)?.xp ?? 'smithing');
          const how = [r.data.clean === true ? 'a clean chisel' : null, r.data.first === true ? 'your first' : null].filter(Boolean).join(', ');
          const where = madeWhere(r.data.put);
          return { ok: true, text: `${verb} ${made} ${materialCountLabel(out, made)}${r.data.xp > 0 ? ` (+${r.data.xp} ${xpWord} experience${how ? `, ${how}` : ''})` : ''}${f.fee > 0 ? `, and paid the ${who} ${f.fee} gold` : ''}.${where ? ` ${where}` : ''}` };
        },
      });
      setFeastShare((spell) => {
        if (!shared.online || shared.online.status !== 'open' || !shared.social?.party) return [];
        return shareFeastWith(shared.peersNear(), { isMate: (id) => shared.social.isPartyPeer(id), send: (id) => shared.online.sendCast?.(allyCastFrame(spell, DISH_LEVEL, id)), nameOf: (id) => shared.peerName(id) });
      });
    }
  }
}
