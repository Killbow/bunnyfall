using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortbatch200" mode (Forts 200, FortBatch200.cs): every new fort (city forts 51521+, designs 62365+) starts hidden, streams in and
    // builds its scenario; orc holds have the longhouse, the yard, the mine and no skulls or fallen soldiers; Daedric ruins their spires;
    // beast forts their nests; border battles two squads that fight; invaded towns the band, the commander and the noble's reward.
    // Shots: FortsSelfTest/b200-<slug>-*.png (orc hold and Daedric examples go to placement/forts200_2026-11-18/review).
    // FORTS_BATCH200_ONLY=slug,slug limits the run.
    public static partial class FortSelfTest
    {
        static bool batch200Mode;
        // FORTS_CITY_SHOTS=1 (owner review): each city fort with its city, once the city has streamed in, HUD text and popups hidden.
        static IEnumerator CityShots(FortMod host, int id, DFLocation location, string slug)
        {
            var gm = GameManager.Instance; var hud = DaggerfallUI.Instance.DaggerfallHUD;
            DFLocation city; string name = location.Name.Substring(0, location.Name.Length - " Fort".Length);
            if (!DaggerfallUnity.Instance.ContentReader.GetLocation(location.RegionName, name, out city)) { Check(false, slug + ": its city " + name); yield break; }
            // Wait for the city's location object (the fort's tile may re-stream meanwhile: fetch the fort again afterwards).
            float until = Time.realtimeSinceStartup + 25; bool loaded = false;
            while (Time.realtimeSinceStartup < until && !loaded)
            {
                loaded = gm.StreamingWorld.GetComponentsInChildren<DaggerfallLocation>().Any(l => l.Summary.MapID == city.MapTableData.MapId);
                yield return null;
            }
            yield return new WaitForSecondsRealtime(3f);
            var fort = host.GetLevel(id); if (fort == null || !fort.isActiveAndEnabled) { Check(false, slug + ": fort still streamed for its photos"); yield break; }
            var rect = DaggerfallLocation.GetLocationRect(city);
            var origin = MapsFile.MapPixelToWorldCoord(fort.MapPixel.x, fort.MapPixel.y); var centre = FortMod.BlockCentre(location);
            float fx = origin.X + centre.x / MeshReader.GlobalScale, fz = origin.Y + centre.z / MeshReader.GlobalScale;
            var offset = new Vector3(rect.center.x - fx, 0, rect.center.y - fz) * MeshReader.GlobalScale; var toCity = offset.normalized;
            Vector3 at = fort.transform.position, cityAt = at + offset;
            bool popup = hud.ShowPopupText, mid = hud.ShowMidScreenText, vitals = hud.ShowVitals, compass = hud.ShowCompass, icon = hud.ShowInteractionModeIcon;
            hud.ShowPopupText = hud.ShowMidScreenText = hud.ShowVitals = hud.ShowCompass = hud.ShowInteractionModeIcon = false;
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            // Aerial: behind the fort, high enough that the fort (near) and the city's centre (far) both fit; aim between them.
            float back = 150, height = 150, far = back + offset.magnitude;
            Vector3 high = at - toCity * back + Vector3.up * height;
            float pitch = (Mathf.Atan2(height, back) + Mathf.Atan2(height, far)) / 2 * Mathf.Rad2Deg;
            yield return Look(high, YawTo(high, cityAt), pitch, "city-" + slug + "-aerial");
            DaggerfallUI.Instance.PopToHUD();
            Vector3 low = at - toCity * 95 + Vector3.up * 40;
            yield return Look(low, YawTo(low, cityAt), 14, "city-" + slug + "-low");
            Debug.Log("[Forts] CITYSHOT " + slug + " fort " + at + " player " + gm.PlayerObject.transform.position + " city offset " + offset);
            hud.ShowPopupText = popup; hud.ShowMidScreenText = mid; hud.ShowVitals = vitals; hud.ShowCompass = compass; hud.ShowInteractionModeIcon = icon;
            Check(loaded, slug + ": photographed beside " + name + " (city streamed in: " + loaded + ")");
        }
        // 0.25.0: a city fort hugs its city (its block 50-310 m from the city's location rect) and stands on its block's flattened ground.
        static IEnumerator CheckHug(FortLevel fort, DFLocation location, string slug)
        {
            DFLocation city; string name = location.Name.Substring(0, location.Name.Length - " Fort".Length);
            bool found = DaggerfallUnity.Instance.ContentReader.GetLocation(location.RegionName, name, out city);
            Check(found, slug + ": its city " + name + " exists");
            if (!found) yield break;
            var rect = DaggerfallLocation.GetLocationRect(city);
            var origin = MapsFile.MapPixelToWorldCoord(fort.MapPixel.x, fort.MapPixel.y); var centre = FortMod.BlockCentre(location);
            float fx = origin.X + centre.x / MeshReader.GlobalScale, fz = origin.Y + centre.z / MeshReader.GlobalScale, half = 2048;   // DF units; half a block
            float gx = Mathf.Max(0, Mathf.Max(rect.xMin - (fx + half), fx - half - rect.xMax)), gz = Mathf.Max(0, Mathf.Max(rect.yMin - (fz + half), fz - half - rect.yMax));
            float gap = Mathf.Max(gx, gz) * MeshReader.GlobalScale;
            var terrainObject = GameManager.Instance.StreamingWorld.GetTerrainFromPixel(fort.MapPixel.x, fort.MapPixel.y);
            var ground = terrainObject == null ? null : terrainObject.GetComponent<Terrain>();
            float floor = ground == null ? float.NaN : ground.transform.position.y + ground.SampleHeight(fort.transform.position);
            Check(gap <= 320 && Mathf.Abs(floor - fort.transform.position.y) < 1.2f,
                slug + ": hugs " + name + " (block " + gap.ToString("0") + " m from it; " + location.Exterior.ExteriorData.Width + "x" + location.Exterior.ExteriorData.Height +
                " blocks) on level ground (" + (floor - fort.transform.position.y).ToString("0.00") + " m)");
            // A shot from behind the fort past it to the city: the hug as the owner will see it.
            var toCity = new Vector3(rect.center.x - fx, 0, rect.center.y - fz).normalized;
            Vector3 eye = fort.transform.position - toCity * 95 + Vector3.up * 55, target = fort.transform.position + toCity * 140;
            yield return Look(eye, YawTo(eye, target), 24, "b200-" + slug + "-city");
        }
        static IEnumerator ExerciseBatch200(FortMod host)
        {
            var gm = GameManager.Instance;
            gm.PlayerEntity.GodMode = true;   // the inspection camera warps the disposable player above and around each fort
            var ids = FortMod.SiteIds.Where(id => id >= FortLevel.FirstCityFortId && id <= FortLevel.LastCityFortId || id >= 62365 && id <= 62475).OrderBy(id => id).ToArray();
            Check(ids.Length == 158, "forts 258: 158 new sites (" + ids.Length + "), " + FortMod.SiteIds.Count() + " in all");
            string only = System.Environment.GetEnvironmentVariable("FORTS_BATCH200_ONLY");
            int shots = 0;
            foreach (int id in ids)
            {
                string slug = FortMod.SiteAsset(id).Replace(".json", "");
                if (!string.IsNullOrEmpty(only) && !only.Split(',').Contains(slug)) continue;
                DFLocation location;
                if (!host.Find(out location, id)) { Check(false, slug + " has a world location"); continue; }
                bool city = id <= FortLevel.LastCityFortId;
                Check(!location.MapTableData.Discovered && location.Name == FortMod.SiteName(id) && (city ? location.Name.EndsWith(" Fort") : location.Name.StartsWith("Fort ")),
                    slug + ": \"" + location.Name + "\" starts hidden on the map");
                bool cityShots = System.Environment.GetEnvironmentVariable("FORTS_CITY_SHOTS") == "1";
                if (cityShots && !city) continue;
                yield return Visit(host, slug);
                var fort = host.GetLevel(id);
                if (fort == null) { Check(false, slug + " streams its fort geometry"); continue; }
                if (cityShots) { yield return CityShots(host, id, location, slug); shots++; continue; }
                {   // ground probe (owner: the fort block reads as one big paved square): tile records across the fort block and beside it
                    var dt = gm.StreamingWorld.GetTerrainFromPixel(fort.MapPixel.x, fort.MapPixel.y); var t0 = FortMod.FortTile(location);
                    if (dt != null)
                    {
                        var map = dt.GetComponent<DaggerfallTerrain>().TileMap; var row = new System.Text.StringBuilder();
                        for (int x = t0.x - 3; x < t0.x + 19; x++) row.Append(map[x + (t0.y + 8) * 128].r >> 2).Append(x == t0.x - 1 || x == t0.x + 15 ? "|" : ",");
                        Debug.Log("[Forts] GROUND " + slug + " tile " + t0 + " row " + (t0.y + 8) + ": " + row);
                    }
                }
                if (!string.IsNullOrEmpty(fort.Plan.Rmb) && fort.Plan.Rmb.Split(',').Contains("Bridge"))   // 0.26.0
                    Check(fort.MoatCells > 0 && fort.Bridge != null && fort.Bridge.childCount >= 8, slug + ": a timber bridge spans the moat causeway (" + (fort.Bridge != null ? fort.Bridge.childCount : 0) + " pieces)");
                yield return new WaitForSecondsRealtime(1.0f);
                Check(location.HasDungeon == !fort.Plan.Town && (fort.Plan.Town || fort.CellarDoor != null), slug + ": town services or a way down");
                var names = fort.GetComponentsInChildren<Transform>(true).Select(t => t.name).ToList();
                switch (fort.Scenario)
                {
                    case "OrcHold":
                        // 1.0.5: the croissant longhouse (two floors, round windows), a short log palisade with a broad walk, guard tower, bonfire.
                        Check(fort.Longhouse != null && names.Contains("Orc longhouse roof") && !names.Contains("Orc longhouse first floor") && names.Contains("Orc throne seat") && names.Count(n => n == "Orc longhouse window") >= 6 &&
                            names.Count(n => n == "Orc longhouse door tusk") == 10, slug + ": the croissant longhouse: one storey, the throne, " + names.Count(n => n == "Orc longhouse window") + " round windows, tusk door");
                        Check(fort.OrcTrunks >= 120 && fort.OrcWalkways >= 4 && fort.OrcBonfire != null && fort.OrcGuardTower != null && fort.PalisadeArcherSpots.Count == 0,
                            slug + ": " + fort.OrcTrunks + " palisade trunks, " + fort.OrcWalkways + " walkways, bonfire, guard tower, no human archers");
                        Check(fort.OrcYardProps >= 4, slug + ": the orc yard (" + fort.OrcYardProps + " of fire pit, slab, dummies, target, forge, huts)");
                        Check(!names.Any(n => n == "AIV curtain wall" || n == "Curtain merlon" || n.StartsWith("Gatehouse") || (n.StartsWith("Keep ") && n != "Keep orc woman")), slug + ": no stone curtain, gatehouse or keep (1.0.5)");
                        Check(!names.Any(n => n.ToLowerInvariant().Contains("skull")) && !names.Any(n => n.StartsWith("Fallen soldier")), slug + ": no skulls, no fallen soldiers");
                        Check(fort.EntranceStyle == "Mine" && fort.CellarBoards == null && fort.CellarDoor != null, slug + ": an open mine adit (" + fort.EntranceStyle + ")");
                        break;
                    case "Daedric":
                        // 1.0.5: built as a Daedric ruin (FortDaedric.cs), not a fort with horns.
                        Check(fort.DaedricTowers >= 4 && fort.DaedricWallStretches >= 8 && names.Contains("Daedric shrine base") && names.Contains("Daedric gate crescent") &&
                            !names.Any(n => n.StartsWith("AIV curtain") || n.StartsWith("Tower masonry") || n.StartsWith("Keep ")), slug + ": a Daedric ruin, no fort masonry (" + fort.DaedricTowers + " towers, " + fort.DaedricWallStretches + " wall stretches)");
                        Check(fort.CellarDoor != null && fort.EntranceStyle == "Daedric" && fort.DaedricCorpses >= 2, slug + ": the shrine door leads down; " + fort.DaedricCorpses + " hanging corpses");
                        break;
                    case "Beasts":
                        Check(fort.BeastNestCount >= 2 && fort.Soldiers.Count == 0, slug + ": nests (" + fort.BeastNestCount + "), no garrison");
                        break;
                    case "Battle":
                        Check(fort.BattleHome.Count == 5 && fort.BattleRivals.Count == 5 && fort.BattleHome.All(g => g.GetComponent<FortSoldier>() != null),
                            slug + ": " + string.Join(" vs ", fort.Plan.BattleRegions ?? new string[0]) + " squads (" + fort.BattleHome.Count + "/" + fort.BattleRivals.Count + ")");
                        {
                            gm.PlayerEntity.NoTargetMode = true;   // the squads fight each other, not the camera
                            bool oldAI = gm.DisableAI; gm.DisableAI = false;   // the unattended run keeps AI off
                            FortMod.Warp(fort.Point(0, 30, 0), 0);
                            float until = Time.realtimeSinceStartup + 25;
                            System.Func<GameObject, bool> hurt = g => g == null || g.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth < g.GetComponent<DaggerfallEntityBehaviour>().Entity.MaxHealth;
                            while (Time.realtimeSinceStartup < until && !(fort.BattleRivals.Any(hurt) && fort.BattleHome.Any(hurt))) yield return null;
                            Check(fort.BattleRivals.Any(hurt) && fort.BattleHome.Any(hurt), slug + ": the squads fight (both sides take wounds)");
                            foreach (var g in fort.BattleHome.Concat(fort.BattleRivals).Where(g => g != null))
                            {
                                var e = g.GetComponent<DaggerfallEntityBehaviour>(); var sn = g.GetComponent<EnemySenses>(); var mo = g.GetComponent<EnemyMotor>(); var fs = g.GetComponent<FortSoldier>();
                                Debug.Log("[Forts] battle " + g.name + " hp " + e.Entity.CurrentHealth + "/" + e.Entity.MaxHealth + " team " + e.Entity.Team + " hostile " + (mo != null && mo.IsHostile) +
                                    " target " + (sn != null && sn.Target != null ? sn.Target.name : "none") + " inSight " + (sn != null && sn.TargetInSight) + " at " + fort.transform.InverseTransformPoint(g.transform.position) +
                                    " ai " + !gm.DisableAI + (fs != null ? " soldier " + fs.State : ""));
                            }
                            gm.PlayerEntity.NoTargetMode = false; gm.DisableAI = oldAI;
                        }
                        break;
                    case "Invaded":
                        Check(fort.InvasionCommander != null && fort.Invaders.Count >= 5 && fort.GuardPosts.Count == 0, slug + ": the raiders (" + fort.Invaders.Count + ") and their commander hold it; no gate guards");
                        if (fort.InvasionCommander != null)
                        {
                            var state = host.Population(id); int gold = gm.PlayerEntity.GoldPieces;
                            fort.InvasionCommander.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0);
                            yield return new WaitForSecondsRealtime(0.5f);
                            var noble = fort.GetComponentsInChildren<FortNoble>(true).FirstOrDefault();
                            bool paid = state.CommanderSlain && noble != null && FortLevel.TryInvasionReward(noble) && gm.PlayerEntity.GoldPieces > gold;
                            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                            Check(paid && !FortLevel.TryInvasionReward(noble), slug + ": the commander's death is paid once by " + (noble != null ? noble.Title : "no noble"));
                        }
                        break;
                }
                if (fort.Plan.Town && fort.Scenario != "Invaded")
                    Check(fort.Soldiers.Count(s => s != null && s.Posted) >= 2, slug + ": guards posted at the gate");
                if (city) Check(fort.RmbFolk >= 1, slug + ": market folk (" + fort.RmbFolk + ", RMB pieces " + fort.RmbPieces.Count + ")");
                if (city)
                {
                    // 1.0.4: the path ring round a city fort's block (FortLevel.MatchGround) - reported missing at corner-placed forts.
                    var ground = GameManager.Instance.StreamingWorld.GetTerrainFromPixel((location.MapTableData.MapId & 0xfffff) % 1000, (location.MapTableData.MapId & 0xfffff) / 1000);
                    var dt = ground == null ? null : ground.GetComponent<DaggerfallTerrain>();
                    var t0 = FortMod.FortTile(location); int ring = 0, edges = 0;
                    if (dt != null && dt.TileMap != null)
                        for (int z = t0.y; z < t0.y + 16; z++) for (int x = t0.x; x < t0.x + 16; x++)
                            if (x == t0.x || x == t0.x + 15 || z == t0.y || z == t0.y + 15) { edges++; if (dt.TileMap[x + z * 128].r >> 2 == 46) ring++; }
                    Check(edges > 0 && ring >= edges * 0.9f, slug + ": a path rings the fort block (" + ring + " of " + edges + " edge tiles; block tile " + t0 + ")");
                    yield return CheckHug(fort, location, slug);
                }
                if (city)
                {
                    string banner = FortLevel.CityBanner(location.RegionName);
                    int det = fort.Plan.Decorations.Count(d => !string.IsNullOrEmpty(d.BannerMaterial) && names.Contains(d.Name));   // DET's generic cloth (named after its decoration)
                    Check((banner != null ? fort.ArtHangings.Count(h => h.Value == banner) >= 2 : det >= 2) && fort.WayrestFlags.Count == (FortLevel.CityFlag(location.RegionName) != null ? 2 : 0),
                        slug + ": flies " + (banner ?? "DET generic banners") + " (" + (banner != null ? fort.ArtHangings.Count(h => h.Value == banner) : det) + ", " + fort.WayrestFlags.Count + " flags of " + (FortLevel.CityFlag(location.RegionName) ?? "none") + ")");
                }
                if (id >= 62410 && id <= 62449)
                    Check(location.HasDungeon && fort.Plan.Enemies.Length > 0, slug + ": an enemy fort in " + location.RegionName + " (" + fort.Plan.Enemies.Length + " foes)");
                if (id >= 62450 && id <= 62452)
                {
                    int faction = fort.Plan.Special == "MagesRetreat" ? 40 : 41;   // Mages Guild / Fighters Guild
                    Check((fort.Plan.Special == "MagesRetreat" || fort.Plan.Special == "FightersRetreat") && location.Exterior.Buildings.Any(b => b.FactionId == faction) && fort.Soldiers.Count > 0,
                        slug + ": a " + fort.Plan.Special + " with its guild hall and " + fort.Soldiers.Count + " guild soldiers");
                }
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                float hx = fort.Plan.Width * fort.Plan.Cell / 2, hz = fort.Plan.Depth * fort.Plan.Cell / 2;
                Vector3 centre = fort.Point(0, 2, 0), air = fort.Point(hx + 22, 34, -hz - 26);
                yield return Look(air, YawTo(air, centre), 32, "b200-" + slug + "-air"); shots++;
                if (fort.Scenario == "OrcHold" || fort.Scenario == "Daedric")
                {
                    Vector3 front = fort.transform.TransformPoint(fort.Arrival) + Vector3.up * 0.2f;
                    yield return Look(front, YawTo(front, centre), -6, "b200-" + slug + "-approach");
                    if (fort.Longhouse != null)
                    {
                        Vector3 house = fort.Longhouse.transform.position, eye = house - fort.transform.forward * 18 + Vector3.up * 4;
                        yield return Look(eye, YawTo(eye, house + Vector3.up * 5), 8, "b200-" + slug + "-longhouse");
                    }
                }
            }
            Check(shots > 0, "forts 200: photographed " + shots + " forts");
        }
    }
}
