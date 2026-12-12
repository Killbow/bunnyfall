using System.Collections;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseWatergate(FortMod host)
        {
            var gm = GameManager.Instance;
            var fort = host.GetLevel(FortWatergate.BodiusId);
            DFLocation location;
            if (fort == null || !host.Find(out location, FortWatergate.BodiusId))
            {
                Check(false, "watergate: Fort Bodius is loaded");
                yield break;
            }
            Vector3 mouth = fort.transform.TransformPoint(FortLevel.WatergateMouth);
            var exteriorTraps = fort.GetComponent<FortExteriorTraps>();
            Check(fort.IsMoat(mouth) && fort.WatergateGrate.GetComponent<Collider>().enabled,
                "watergate: the grate is closed and stands in the moat beside the bridge");
            gm.PlayerEnterExit.TransitionDungeonInterior(fort.CellarDoor.transform,
                new StaticDoor { doorType = DoorTypes.DungeonEntrance }, location);
            yield return null;
            var dungeon = gm.PlayerEnterExit.Dungeon;
            if (exteriorTraps != null)
                Check(!exteriorTraps.Registered && exteriorTraps.Traps.Any(),
                    "bodius: exterior traps leave the active registry when entering the cellar");
            var chain = dungeon == null ? null : dungeon.transform.Find("Bodius watergate chain");
            Check(chain != null, "watergate: the native cellar has a release chain");
            if (chain == null) yield break;
            var use = chain.GetComponent<FortWatergate>();
            use.PullChain();
            Check(host.Population(FortWatergate.BodiusId).WatergateOpen && gm.PlayerEnterExit.IsPlayerInsideDungeon,
                "watergate: the first pull unlocks the grate from inside");
            use.PullChain();
            float deadline = Time.realtimeSinceStartup + 25;
            while (Time.realtimeSinceStartup < deadline)
            {
                yield return null;
                fort = host.GetLevel(FortWatergate.BodiusId);
                if (!gm.PlayerEnterExit.IsPlayerInsideDungeon && fort != null && fort.isActiveAndEnabled &&
                    Vector3.Distance(gm.PlayerObject.transform.position, fort.transform.TransformPoint(FortLevel.WatergateMouth)) < 3) break;
            }
            Check(fort != null && !gm.PlayerEnterExit.IsPlayerInsideDungeon &&
                Vector3.Distance(gm.PlayerObject.transform.position, fort.transform.TransformPoint(FortLevel.WatergateMouth)) < 3,
                "watergate: the chain exit returns to the moat");
            if (fort == null || gm.PlayerEnterExit.IsPlayerInsideDungeon) yield break;
            if (exteriorTraps != null)
                Check(fort.GetComponent<FortExteriorTraps>() != null && fort.GetComponent<FortExteriorTraps>().Registered,
                    "bodius: courtyard traps resume after leaving the cellar");
            var entry = fort.WatergateGrate.transform.parent.Find("Enter Bodius watergate");
            FortWatergate.Enter(fort, entry);
            yield return new WaitForSecondsRealtime(2);
            Check(gm.PlayerEnterExit.IsPlayerInsideDungeon && gm.PlayerEnterExit.Dungeon.Summary.LocationName == location.Name,
                "watergate: the unlocked moat entrance returns to the same native cellar");
            if (gm.PlayerEnterExit.IsPlayerInsideDungeon) gm.PlayerEnterExit.TransitionDungeonExterior();
            yield return Wait(host);
        }

        // "fortdungeonpens" (1.0.5): beast cages, soldier cages and kennels in native dungeons (DungeonPens).
        // Notice Boards stand-in (the mod is not in the test stack): its board object, "Notice Board" under the location.
        static IEnumerator ExerciseNoticeBoard(FortMod host)
        {
            int town = FortMod.SiteIds.FirstOrDefault(id => FortQuests.Facts.ContainsKey(id) && FortQuests.Facts[id].Town && (id < FortLevel.FirstCityFortId || id > FortLevel.LastCityFortId));
            int city = FortMod.SiteIds.FirstOrDefault(id => id >= FortLevel.FirstCityFortId && id <= FortLevel.LastCityFortId);
            foreach (int id in new[] { town, city })
            {
                if (id == 0 || !host.Travel(id).StartsWith("Travelling to")) { Check(false, "board: travel to fort " + id); continue; }
                yield return Wait(host); var f = host.GetLevel(id); if (f == null) { Check(false, "board: fort " + id + " built"); continue; }
                var board = new GameObject("Notice Board"); board.transform.SetParent(f.transform.parent, false); board.transform.position = f.transform.position + Vector3.up * 50;
                GameObject.CreatePrimitive(PrimitiveType.Cube).transform.SetParent(board.transform, false);
                yield return new WaitForSecondsRealtime(2.5f);
                Vector3 local = f.transform.InverseTransformPoint(board.transform.position);
                if (f.CityFort) Check(!board.activeSelf, "board: " + f.name + " (city fort) hides Notice Boards' board");
                else Check(board.activeSelf && f.InsideWalls(local) && Vector3.Distance(new Vector3(local.x, 0, local.z), new Vector3(f.Courtyard.x, 0, f.Courtyard.z)) < 17 && Mathf.Abs(local.y) < 0.5f,
                    "board: " + f.name + " moves the board just inside its gate (" + local.ToString("F1") + ", court " + f.Courtyard.ToString("F1") + ")");
                Object.Destroy(board);
            }
        }

        static IEnumerator ExerciseDungeonPens(FortMod host)
        {
            yield return ExerciseNoticeBoard(host);
            var gm = GameManager.Instance; var maps = DaggerfallUnity.Instance.ContentReader.MapFileReader;
            int regionIndex = maps.GetRegionIndex("Shalgora"); var region = maps.GetRegion(regionIndex);
            var sites = Enumerable.Range(0, (int)region.LocationCount).Where(i => region.MapTable[i].LocationType == DFRegion.LocationTypes.DungeonKeep ||
                region.MapTable[i].LocationType == DFRegion.LocationTypes.DungeonRuin).Select(i => maps.GetLocation(regionIndex, i))
                .Where(l => l.HasDungeon && !FortMod.IsFortLocation(FortMod.FortKey(l.Exterior.RecordElement.Header.LocationId)) && DungeonPens.PeopleKept.Contains(l.MapTableData.DungeonType)).Take(8).ToArray();
            bool was = DungeonPens.Enabled; int b = DungeonPens.BeastChance, s = DungeonPens.SoldierChance, k = DungeonPens.KennelChance;
            DungeonPens.Enabled = true; DungeonPens.BeastChance = DungeonPens.SoldierChance = DungeonPens.KennelChance = 100;
            var seen = new System.Collections.Generic.HashSet<string>();
            try
            {
                foreach (var location in sites)
                {
                    host.Data.DungeonPens.Remove(location.MapTableData.MapId);
                    gm.PlayerEnterExit.StartDungeonInterior(location); yield return new WaitForSecondsRealtime(1.5f);
                    var dungeon = gm.PlayerEnterExit.Dungeon;
                    var cages = dungeon.GetComponentsInChildren<DungeonPenCage>().Where(c => c.name == "Dungeon beast cage" || c.name == "Dungeon soldier cage").ToArray();
                    var kennels = dungeon.GetComponentsInChildren<DungeonKennel>().Where(c => c.name == "Dungeon kennel").ToArray();
                    System.Collections.Generic.List<DungeonPen> pens; host.Data.DungeonPens.TryGetValue(location.MapTableData.MapId, out pens);
                    Debug.Log("[Forts] pens test " + location.Name + ": " + cages.Length + " cages, " + kennels.Length + " kennels, " + (pens == null ? 0 : pens.Count) + " records");
                    foreach (var cage in cages)
                    {
                        bool soldiers = cage.name == "Dungeon soldier cage"; var inside = cage.GetComponentsInChildren<DaggerfallEntityBehaviour>();
                        seen.Add(cage.name);
                        Check(inside.Length >= 1 && inside.Length <= 3 && inside.All(e => !e.GetComponent<EnemyMotor>().IsHostile && ((DaggerfallWorkshop.Game.Entity.EnemyEntity)e.Entity).SuppressInfighting),
                            "pens: " + location.Name + " " + cage.name + " holds " + inside.Length + " peaceful occupants (" + string.Join(", ", inside.Select(e => e.name).ToArray()) + ")");
                        var latch = cage.GetComponentsInChildren<DungeonPenCage>().Single(c => c != cage);
                        gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Grab, false); latch.Activate(new RaycastHit()); yield return new WaitForSecondsRealtime(0.3f);
                        if (soldiers) Check(inside.All(e => e.Entity.Team == MobileTeams.PlayerAlly), "pens: opened, the captured soldiers side with the player");
                        else Check(inside.All(e => e.GetComponent<EnemyMotor>().IsHostile && !((DaggerfallWorkshop.Game.Entity.EnemyEntity)e.Entity).SuppressInfighting), "pens: opened, the beasts come out fighting");
                    }
                    foreach (var kennel in kennels)
                    {
                        seen.Add("kennel"); var hounds = kennel.GetComponentsInChildren<DaggerfallEntityBehaviour>();
                        Check(hounds.Length == 2 && hounds.All(h => ((DaggerfallWorkshop.Game.Entity.EnemyEntity)h.Entity).SuppressInfighting), "pens: " + location.Name + " kennel holds two chained hounds");
                        var chain = kennel.GetComponentsInChildren<DungeonKennel>().First(c => c != kennel); chain.Activate(new RaycastHit()); yield return new WaitForSecondsRealtime(0.6f);
                        Check(hounds.All(h => !((DaggerfallWorkshop.Game.Entity.EnemyEntity)h.Entity).SuppressInfighting), "pens: unhooked, the hounds run loose");
                    }
                    int count = pens == null ? 0 : pens.Count;
                    gm.PlayerEnterExit.TransitionDungeonExterior(); yield return Wait(host);
                    if (count == 0) continue;
                    gm.PlayerEnterExit.StartDungeonInterior(location); yield return new WaitForSecondsRealtime(1.5f);
                    System.Collections.Generic.List<DungeonPen> again; host.Data.DungeonPens.TryGetValue(location.MapTableData.MapId, out again);
                    Check(again != null && again.Count == count && again.All(p => p.Done) && gm.PlayerEnterExit.Dungeon.GetComponentsInChildren<DungeonPenCage>().Where(c => c.name == "Dungeon beast cage" || c.name == "Dungeon soldier cage").All(c => c.GetComponentsInChildren<DaggerfallEntityBehaviour>().Length == 0),
                        "pens: re-entry keeps the opened pens (and does not reroll)");
                    gm.PlayerEnterExit.TransitionDungeonExterior(); yield return Wait(host);
                    if (seen.Count >= 3) break;
                }
                Check(seen.Count == 3, "pens: native dungeons got all three kinds (" + string.Join(", ", seen.ToArray()) + ")");
            }
            finally { DungeonPens.Enabled = was; DungeonPens.BeastChance = b; DungeonPens.SoldierChance = s; DungeonPens.KennelChance = k; }
        }

        static IEnumerator ExerciseDungeonPrisoners(FortMod host)
        {
            var gm = GameManager.Instance;
            var maps = DaggerfallUnity.Instance.ContentReader.MapFileReader;
            int regionIndex = maps.GetRegionIndex("Shalgora");
            var region = maps.GetRegion(regionIndex);
            var sites = Enumerable.Range(0, (int)region.LocationCount)
                .Where(i => region.MapTable[i].LocationType == DFRegion.LocationTypes.DungeonKeep)
                .Select(i => maps.GetLocation(regionIndex, i))
                .Where(l => l.HasDungeon && !FortMod.IsFortLocation(FortMod.FortKey(l.Exterior.RecordElement.Header.LocationId)))
                .Take(5).ToArray();
            bool wasEnabled = DungeonPrisoners.Enabled;
            int oldChance = DungeonPrisoners.Chance, oldMaximum = DungeonPrisoners.Maximum;
            DungeonPrisoners.Enabled = true; DungeonPrisoners.Chance = 100; DungeonPrisoners.Maximum = 2;
            bool checkedCages = false, checkedTraps = false;
            try
            {
                foreach (var location in sites)
                {
                    gm.PlayerEnterExit.StartDungeonInterior(location);
                    yield return new WaitForSecondsRealtime(1);
                    var dungeon = gm.PlayerEnterExit.Dungeon;
                    var traps = DungeonTrapClearance.Read(dungeon.transform);
                    var cages = dungeon.GetComponentsInChildren<DungeonPrisonerCage>()
                        .Where(c => c.name == "Dungeon prisoner cage").ToArray();
                    if (cages.Length == 0)
                    {
                        gm.PlayerEnterExit.TransitionDungeonExterior();
                        yield return Wait(host);
                        continue;
                    }
                    checkedCages = true;
                    Check(cages.Length <= 2 && cages.All(c => c.GetComponentInChildren<FortPrisonerTalk>().Record.State == FortPrisoner.Caged),
                        "dungeon prisoners: the cap is respected and cages have captive occupants");
                    Check(cages.All(c => !traps.Any(b => b.Intersects(DungeonPrisoners.CageBounds(c.transform.position,
                            c.GetComponentInChildren<FortPrisonerTalk>().Record.Yaw, dungeon.transform)))),
                        "dungeon prisoners: placed cages clear all reserved trap space (" + traps.Count + " trap volumes)");
                    var first = cages[0];
                    var captive = first.GetComponentInChildren<FortPrisonerTalk>().Record;
                    var handle = first.GetComponentsInChildren<DungeonPrisonerCage>().Single(c => c != first);
                    gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Grab, false);
                    handle.Activate(new RaycastHit());
                    Check(captive.State == FortPrisoner.Free, "dungeon prisoners: using the cage handle frees its occupant");
                    gm.PlayerEnterExit.TransitionDungeonExterior();
                    yield return Wait(host);
                    gm.PlayerEnterExit.StartDungeonInterior(location);
                    yield return new WaitForSecondsRealtime(1);
                    Check(gm.PlayerEnterExit.Dungeon.GetComponentsInChildren<FortPrisonerTalk>()
                        .Any(p => p.Record == captive && p.Record.State == FortPrisoner.Free),
                        "dungeon prisoners: re-entry preserves the freed captive and does not reroll");
                    gm.PlayerEnterExit.TransitionDungeonExterior();
                    yield return Wait(host);
                    if (traps.Count == 0) continue;
                    checkedTraps = true;
                    break;
                }
                Check(checkedCages, "dungeon prisoners: a native dungeon has eligible cage sites");
                if (FortExteriorTraps.Available)
                    Check(checkedTraps, "dungeon prisoners: cages and Dungeon Traps coexist in the same dungeon");
            }
            finally
            {
                DungeonPrisoners.Enabled = wasEnabled;
                DungeonPrisoners.Chance = oldChance;
                DungeonPrisoners.Maximum = oldMaximum;
            }
        }
    }
}
