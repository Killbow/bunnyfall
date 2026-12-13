using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Utility;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "forttravelstress" mode (0.23.1, owner: crashes when fast-travelling away from a fort): fort -> DFU fast travel (the travel map's
    // own calls) to a temple or town of that region, many times. Each hop is logged before it starts, so a native crash leaves its
    // last hop as the log's last line.
    public static partial class FortSelfTest
    {
        static bool travelStressMode;

        // A temple, else a town, of the fort's region (not the fort itself): its map pixel.
        static bool TownNear(int fort, System.Random rng, out DFPosition pixel, out string name)
        {
            pixel = null; name = null;
            var reader = DaggerfallUnity.Instance.ContentReader.MapFileReader;
            int r = reader.GetRegionIndex(FortMod.SiteRegion(fort)); if (r < 0) return false;
            var region = reader.GetRegion(r);
            var picks = new List<int>();
            for (int i = 0; i < region.LocationCount; i++)
            {
                var t = region.MapTable[i].LocationType;
                if (t == DFRegion.LocationTypes.ReligionTemple || t == DFRegion.LocationTypes.TownCity || t == DFRegion.LocationTypes.TownVillage) picks.Add(i);
            }
            var temples = picks.Where(i => region.MapTable[i].LocationType == DFRegion.LocationTypes.ReligionTemple).ToList();
            if (picks.Count == 0) return false;
            int pick = temples.Count > 0 && rng.Next(2) == 0 ? temples[rng.Next(temples.Count)] : picks[rng.Next(picks.Count)];
            int map = region.MapTable[pick].MapId & 0xfffff;
            pixel = new DFPosition(map % 1000, map / 1000); name = region.MapNames[pick];
            return true;
        }

        static bool travelControl, travelMap;
        static IEnumerator LogMemory(int hops, string after)
        {
            var gm = GameManager.Instance;
            long live = System.GC.GetTotalMemory(true) / 1048576;   // after a full collection: what is still referenced
            Debug.Log("[Forts] STRESS hop " + hops + " arrived; live managed heap " + live + " MB, Unity allocated " + UnityEngine.Profiling.Profiler.GetTotalAllocatedMemoryLong() / 1048576 +
                " MB, levels " + Object.FindObjectsOfType<FortLevel>().Length + " (" + Resources.FindObjectsOfTypeAll<FortLevel>().Length + " incl. inactive), meshes " + Resources.FindObjectsOfTypeAll<Mesh>().Length +
                ", materials " + Resources.FindObjectsOfTypeAll<Material>().Length + ", textures " + Resources.FindObjectsOfTypeAll<Texture2D>().Length);
            // Which textures keep piling up: live Texture2D counts by name (digits folded), against the first hop.
            var byName = Resources.FindObjectsOfTypeAll<Texture2D>().GroupBy(t => System.Text.RegularExpressions.Regex.Replace(t.name ?? "", @"\d+", "#")).ToDictionary(g => g.Key, g => g.Count());
            if (firstTextures == null) firstTextures = byName;
            Debug.Log("[Forts] STRESS textures growing: " + string.Join(", ", byName.Select(kv => new { kv.Key, Grew = kv.Value - (firstTextures.ContainsKey(kv.Key) ? firstTextures[kv.Key] : 0) })
                .Where(x => x.Grew > 0).OrderByDescending(x => x.Grew).Take(12).Select(x => "'" + x.Key + "' +" + x.Grew).ToArray()));
            yield break;
        }
        static Dictionary<string, int> firstTextures;
        static IEnumerator ExerciseTravelStress(FortMod host)
        {
            var gm = GameManager.Instance; var rng = new System.Random(18); gm.PlayerEntity.GodMode = true;   // the garrisons fight back
            var forts = new List<int> { FortMainQuest.BodiusFort, FortMainQuest.MoathamFort, FortMainQuest.CragFort, FortMainQuest.VoccoFort, FortMainQuest.KarisFort };
            forts.AddRange(FortMod.SiteIds.Where(id => !forts.Contains(id)).OrderBy(id => rng.Next()).Take(15));
            // Then back and forth between the two forts of the crashes (live-heap growth per visit shows a leak).
            for (int i = 0; i < 12; i++) { forts.Add(FortMainQuest.BodiusFort); forts.Add(FortMainQuest.MoathamFort); }
            int hops = 0;
            // Control (forttravelcontrol): the same hops between towns of the forts' regions, never visiting a fort.
            if (travelControl)
            {
                foreach (int fort in forts.Take(20))
                {
                    DFPosition to; string town;
                    if (!TownNear(fort, rng, out to, out town)) continue;
                    gm.StreamingWorld.RestoreWorldCompensationHeight(0);
                    gm.StreamingWorld.TeleportToCoordinates(to.X, to.Y, StreamingWorld.RepositionMethods.DirectionFromStartMarker);
                    DaggerfallUnity.Instance.WorldTime.DaggerfallDateTime.RaiseTime(6 * 3600);
                    gm.PlayerEntity.PreventEnemySpawns = true;
                    yield return Wait(host); yield return new WaitForSecondsRealtime(5f);
                    hops++;
                    yield return LogMemory(hops, town);
                }
                Check(hops >= 15, "travel control: " + hops + " town-to-town fast travels");
                yield break;
            }
            foreach (int fort in forts)
            {
                string go = host.Travel(fort);
                if (!go.StartsWith("Travelling to"))
                {
                    Debug.Log("[Forts] STRESS skip " + FortMod.SiteName(fort) + ": " + go + " (inside=" + gm.PlayerEnterExit.IsPlayerInside + ")");
                    if (gm.PlayerEnterExit.IsPlayerInside && gm.PlayerEnterExit.IsPlayerInsideBuilding) gm.PlayerEnterExit.TransitionExterior();
                    yield return Wait(host);
                    if (!host.Travel(fort).StartsWith("Travelling to")) continue;
                }
                yield return Wait(host);
                yield return new WaitForSecondsRealtime(3f);   // the fort is built and populated, its actors running
                // As in play: the garrison dies here (corpses, loot, heads), effects run a while before the player leaves.
                var level = host.GetLevel(fort); int killed = 0;
                if (level != null)
                    foreach (var e in level.GetComponentsInChildren<DaggerfallEnemy>())
                    {
                        var b = e.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>();
                        if (b == null || b.Entity == null || b.Entity.CurrentHealth <= 0 || e.GetComponent<FortSoldier>() != null || FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID)) continue;
                        ((DaggerfallWorkshop.Game.Entity.EnemyEntity)b.Entity).SetHealth(0); killed++;
                    }
                Debug.Log("[Forts] STRESS " + FortMod.SiteName(fort) + ": " + killed + " of its garrison killed");
                yield return new WaitForSecondsRealtime(8f);
                if (!travelMap && hops % 2 == 1) { hops++; Debug.Log("[Forts] STRESS hop " + hops + ": fort command onward from " + FortMod.SiteName(fort)); continue; }   // straight on to the next fort
                DFPosition to; string town;
                if (!TownNear(fort, rng, out to, out town)) continue;
                Debug.Log("[Forts] STRESS hop " + (hops + 1) + ": fast travel from " + FortMod.SiteName(fort) + " to " + town + " (" + to.X + "," + to.Y + ")");
                if (travelMap)
                {
                    // 0.23.2 (owner: "the actual game's fast travel options"): the travel map window and its popup, Begin pressed - DFU's
                    // own gold check, countdown, pre/post-travel events, teleport and window closing.
                    var ui = DaggerfallUI.UIManager; var map = DaggerfallUI.Instance.DfTravelMapWindow;
                    gm.PlayerEntity.GoldPieces = 100000;
                    ui.PushWindow(map); yield return null; yield return null;
                    var popUp = (DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallTravelPopUp)DaggerfallWorkshop.Game.UserInterfaceWindows.UIWindowFactory.GetInstanceWithArgs(
                        DaggerfallWorkshop.Game.UserInterfaceWindows.UIWindowType.TravelPopUp, new object[] { ui, ui.TopWindow, map });
                    typeof(DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallTravelPopUp).GetProperty("EndPos").SetValue(popUp, to, null);   // internal setter, as the map window sets it
                    ui.PushWindow(popUp); yield return null; yield return null;
                    popUp.BeginButtonOnClickHandler(null, Vector2.zero);
                    float limit = Time.realtimeSinceStartup + 60;
                    while (ui.TopWindow == popUp && Time.realtimeSinceStartup < limit) yield return null;   // the countdown, then the trip
                    if (ui.TopWindow == popUp) { Debug.Log("[Forts] STRESS travel map: the popup never set off"); DaggerfallUI.Instance.PopToHUD(); continue; }
                }
                else
                {
                    // DaggerfallTravelPopUp.performFastTravel, without the window and gold.
                    gm.StreamingWorld.RestoreWorldCompensationHeight(0);
                    gm.StreamingWorld.TeleportToCoordinates(to.X, to.Y, StreamingWorld.RepositionMethods.DirectionFromStartMarker);
                    DaggerfallUnity.Instance.WorldTime.DaggerfallDateTime.RaiseTime(6 * 3600);
                    gm.PlayerEntity.PreventEnemySpawns = true;
                    DaggerfallUI.Instance.FadeBehaviour.FadeHUDFromBlack();
                }
                yield return Wait(host);
                yield return new WaitForSecondsRealtime(2f);
                hops++;
                yield return LogMemory(hops, FortMod.SiteName(fort));
            }
            Check(hops >= 30, "travel stress: " + hops + " fast travels away from forts without a crash");
        }
    }
}
