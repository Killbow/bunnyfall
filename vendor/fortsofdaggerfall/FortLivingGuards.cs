using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility.AssetInjection;

namespace FortsOfDaggerfall
{
    // 1.1.1 (owner 2026-11-24): Forts' sites stay Forts' when Daggerfall Living World is installed.
    // - Wayside Settlements re-plans towns, villages, hamlets and dungeon exteriors on every new game and load (about 1 in 8, by a
    //   world seed) by writing its versions into DFU's WorldDataReplacement location cache; Forts' 258 sites are eligible and it has
    //   no API to protect them. DFU loads Forts' new locations into that cache once at start (there is no file to reload), so Forts
    //   puts back Settlements' own saved originals (its undo list) for every Forts site it re-planned: once when Forts arms (the
    //   new game may already be planned), then right after Settlements' later OnNewGame / OnStartLoad passes.
    // - Wayside Life Structures raises a camp (barricades, tents, banners) around an outdoor enemy whose career name has "soldier",
    //   "bandit" etc. (StructureSpawnInterceptor on GameManager.OnEnemySpawn). Forts' "<Region> Soldier"s match. For an enemy of a
    //   Forts kind, or any enemy spawned while the player is at a Forts site, Forts raises the interceptor's own "spawn in progress"
    //   counter in a handler before it and lowers it in one after it, so the interceptor skips just that spawn.
    // Reflection only; if the names change the guard logs once and stands down.
    internal static class FortLivingGuards
    {
        static readonly List<string> keys = new List<string>();
        static Dictionary<string, DFLocation> cache, replaced;
        static FieldInfo spawnDepth;
        static HashSet<int> siteIds;
        static bool raised;
        internal static int Restored, Hidden;
        internal static bool GuardStructures = true;   // the self-test turns it off to see the camp builder act
        internal static bool Armed { get; private set; }

        static bool Present(string title) { var m = ModManager.Instance != null ? ModManager.Instance.GetMod(title) : null; return m != null && m.Enabled; }
        static bool StructuresPresent { get { return Present("Wayside-Life-Structures") || Present("Wayside Life Structures"); } }
        static Type WaysideType(string name)
        {
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies()) { var type = assembly.GetType(name); if (type != null) return type; }
            return null;
        }

        internal static void Init(FortMod host)
        {
            if (!Present("Wayside-Settlements") && !StructuresPresent) return;
            if (StructuresPresent) GameManager.OnEnemySpawn += Before;   // before Structures (Forts loads first)
            host.StartCoroutine(Arm(host));
        }

        // Runs once the game is under way (Settlements may already have re-planned the world for it): puts Forts sites back at once,
        // then after each later Settlements pass (these handlers subscribe after Settlements' own, so they run after them).
        static IEnumerator Arm(FortMod host)
        {
            yield return null; yield return null;
            const BindingFlags any = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static;
            siteIds = new HashSet<int>(FortMod.SiteIds);
            if (Present("Wayside-Settlements"))
            {
                var field = typeof(WorldDataReplacement).GetField("locations", BindingFlags.NonPublic | BindingFlags.Static);
                cache = field != null ? field.GetValue(null) as Dictionary<string, DFLocation> : null;
                // Settlements' own undo list: the cache entries it replaced, keyed like the cache (SettlementWorldDataBridge).
                var type = WaysideType("WaysideSettlementsMod.WaysideSettlements");
                var instanceProp = type != null ? type.GetProperty("Instance", any) : null;
                var instance = instanceProp != null ? instanceProp.GetValue(null, null) : null;
                var bridgeField = type != null ? type.GetField("bridge", any) : null;
                var bridge = instance != null && bridgeField != null ? bridgeField.GetValue(instance) : null;
                var undo = bridge != null ? bridge.GetType().GetField("overwrittenCacheEntries", any) : null;
                replaced = undo != null ? undo.GetValue(bridge) as Dictionary<string, DFLocation> : null;
                if (cache == null || replaced == null) Debug.LogWarning("[Forts] Living World guard: this Settlements version differs; it may re-plan Forts sites.");
                else
                {
                    foreach (int id in siteIds)
                    {
                        DFLocation location;
                        if (host.Find(out location, id)) keys.Add(WorldDataReplacement.MakeLocationKey(location.RegionIndex, location.LocationIndex).ToString());
                    }
                    Restore("game start");
                    SaveLoadManager.OnStartLoad += save => Restore("save load");
                    StartGameBehaviour.OnNewGame += () => Restore("new game");
                }
            }
            if (StructuresPresent)
            {
                var interceptor = WaysideType("WaysideLifeStructuresMod.StructureSpawnInterceptor");
                spawnDepth = interceptor != null ? interceptor.GetField("ownSpawnDepth", BindingFlags.NonPublic | BindingFlags.Static) : null;
                if (spawnDepth == null || spawnDepth.FieldType != typeof(int)) { spawnDepth = null; Debug.LogWarning("[Forts] Living World guard: this Structures version differs; it may raise camps beside Forts soldiers."); }
                GameManager.OnEnemySpawn += After;   // after Structures
            }
            Armed = true;
            Debug.Log("[Forts] Living World guard: " + keys.Count + " Forts sites kept from Settlements, Structures camps " + (spawnDepth != null ? "kept away" : "not guarded"));
        }

        // What Settlements changes: the block layout (re-planned) or a block swapped (its structure variants).
        static string Signature(DFLocation location)
        {
            var names = location.Exterior.ExteriorData.BlockNames;
            return location.MapTableData.LocationType + "|" + (names == null ? "" : string.Join(",", names));
        }

        // Forts sites whose cached layout is not the one Settlements found (the self-test).
        internal static int Changed()
        {
            int changed = 0; DFLocation now, original;
            if (cache != null && replaced != null)
                foreach (var key in keys) if (replaced.TryGetValue(key, out original) && (!cache.TryGetValue(key, out now) || Signature(now) != Signature(original))) changed++;
            return changed;
        }

        static void Restore(string when)
        {
            int count = 0; DFLocation now, original;
            try
            {
                foreach (var key in keys)
                {
                    if (!replaced.TryGetValue(key, out original) || (cache.TryGetValue(key, out now) && Signature(now) == Signature(original))) continue;
                    cache[key] = original; count++;
                }
            }
            catch (Exception e) { Debug.LogWarning("[Forts] Living World guard: restoring Forts sites failed: " + e.Message); }
            Restored += count;
            Debug.Log("[Forts] Living World guard: " + when + ": put back " + count + " Forts sites that Wayside Settlements re-planned");
        }

        static bool OursToHide(GameObject enemy)
        {
            if (spawnDepth == null || enemy == null) return false;
            var unit = enemy.GetComponentInChildren<MobileUnit>();
            if (unit != null && unit.IsSetup && FortSoldierRegistry.IsKind(unit.Enemy.ID)) return true;
            var gps = GameManager.Instance.PlayerGPS;
            return gps != null && gps.HasCurrentLocation && siteIds != null && siteIds.Contains(FortMod.FortKey((int)gps.CurrentLocation.Exterior.RecordElement.Header.LocationId));
        }
        static void Before(GameObject enemy)
        {
            raised = false;
            if (!Armed || !GuardStructures || !OursToHide(enemy)) return;
            spawnDepth.SetValue(null, (int)spawnDepth.GetValue(null) + 1); raised = true; Hidden++;
        }
        static void After(GameObject enemy)
        {
            if (!raised) return;
            raised = false; spawnDepth.SetValue(null, Math.Max(0, (int)spawnDepth.GetValue(null) - 1));
        }
    }
}
