using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "forthammerfell2" mode (0.20.0): the second Hammerfell batch. Each fort streams in its own biome (desert masonry only on desert
    // or subtropical tiles), builds its scenario, and is photographed from the air and from its approach.
    public static partial class FortSelfTest
    {
        static bool hammerfell2Mode;
        static IEnumerator ExerciseHammerfell2(FortMod host)
        {
            var gm = GameManager.Instance;
            gm.PlayerEntity.GodMode = true;   // the inspection camera warps the disposable player above and around each fort
            // Both 0.20.0 batches: 16 Hammerfell (62091-62106) and 16 High Rock (62107-62122).
            var slugs = new[] { "masrah", "qirat", "hasal", "kharana", "tawrit", "hasaliya", "anqar", "siwar",
                "dakhar", "khanazir", "wahat", "mangrove", "nekrat", "burjal", "sahra", "qasab",
                "thornridge", "calnic", "castrum", "saltmarch", "oakpale", "trellisgate", "drumhill", "greyspire",
                "moatham", "hollowchapel", "ringmere", "conehill", "ivyring", "craghold", "drumplateau", "pikewatch" };
            for (int i = 0; i < slugs.Length; i++)
            {
                string slug = slugs[i]; int id = 62091 + i;
                DFLocation location;
                if (!host.Find(out location, id)) { Check(false, slug + " has a unique world location"); continue; }
                yield return Visit(host, slug);
                var fort = host.GetLevel(id);
                if (fort == null) { Check(false, slug + " streams its fort geometry"); continue; }
                yield return new WaitForSecondsRealtime(1.0f);
                var terrain = gm.StreamingWorld.GetTerrainFromPixel(fort.MapPixel.x, fort.MapPixel.y).GetComponent<DaggerfallTerrain>();
                int climate = terrain.MapData.worldClimate; bool desertTile = climate == 224 || climate == 225 || climate == 229;
                Check(location.Climate.WorldClimate == climate && (!string.IsNullOrEmpty(fort.Plan.DesertPalette) == desertTile || i >= 16 && string.IsNullOrEmpty(fort.Plan.DesertPalette)),
                    slug + ": streams in its biome (climate " + climate + ", palette " + (fort.Plan.DesertPalette ?? "climate masonry") + ")");
                Check(location.HasDungeon == !fort.Plan.Town && (fort.Plan.Town || fort.CellarDoor != null), slug + ": town services or a cellar under the keep");
                float hx = fort.Plan.Width * fort.Plan.Cell / 2, hz = fort.Plan.Depth * fort.Plan.Cell / 2;
                var ground = terrain.GetComponent<Terrain>();
                System.Func<float, float, float> above = (x, z) => ground.SampleHeight(fort.Point(x, 0, z)) + ground.transform.position.y - fort.transform.position.y;
                switch (fort.Scenario)
                {
                    case "Najdi":
                        Check(fort.ScenarioPieces.Count(p => p != null && p.name == "Najdi crown tooth") > 40 && fort.ScenarioPieces.Any(p => p != null && p.name == "Najdi beam spout") &&
                            fort.ScenarioPieces.Any(p => p != null && p.name == "Najdi buttress"), slug + ": sawtooth crowns, beam spouts and gate-front buttresses");
                        break;
                    case "Kasbah":
                        Check(fort.ScenarioPieces.Count(p => p != null && p.name == "Kasbah horn") >= 16, slug + ": horned crowns on the tower-houses (" + fort.ScenarioPieces.Count(p => p != null && p.name == "Kasbah horn") + ")");
                        break;
                    case "Pools":
                        Check(fort.PoolsBuilt.Count == 2, slug + ": two reflecting pools before the keep (" + fort.PoolsBuilt.Count + ")");
                        break;
                    case "Outcrop":
                        Check(fort.OutcropRock != null && fort.OutcropRock.GetComponentsInChildren<Renderer>().Length >= 5, slug + ": a rock outcrop stands in the court");
                        break;
                    case "Spire":
                        Check(Mathf.Abs(above(0, -hz - 3)) < 1.5f && above(0, -hz - 70) < -FortLevel.SpireHeight * 0.6f,
                            slug + ": the summit sits on a peak (gate foot " + above(0, -hz - 3).ToString("0.0") + " m, 70 m out " + above(0, -hz - 70).ToString("0.0") + " m)");
                        break;
                    case "Cliff":
                        Check(above(0, hz + 12) > 15, slug + ": a cliff rises behind the north curtain (" + above(0, hz + 12).ToString("0.0") + " m)");
                        break;
                    case "Mesa":
                    {
                        // 1.0.7 (owner): a hill, not a square table - no step steeper than 1 in 1.25 on any side, no level apron past 15 m.
                        float steepest = 0, apron = float.MinValue;
                        foreach (var dir in new[] { new Vector2(0, -1), new Vector2(0, 1), new Vector2(-1, 0), new Vector2(1, 0), new Vector2(-0.71f, -0.71f), new Vector2(0.71f, 0.71f) })
                        {
                            float edge = Mathf.Abs(dir.x) > 0.1f && Mathf.Abs(dir.y) > 0.1f ? Mathf.Min(hx / Mathf.Abs(dir.x), hz / Mathf.Abs(dir.y)) : dir.x != 0 ? hx : hz;
                            for (float r = 3; r < 75; r += 3)
                                steepest = Mathf.Max(steepest, (above(dir.x * (edge + r), dir.y * (edge + r)) - above(dir.x * (edge + r + 3), dir.y * (edge + r + 3))) / 3);
                            apron = Mathf.Max(apron, above(dir.x * (edge + 15), dir.y * (edge + 15)));
                        }
                        Check(Mathf.Abs(above(0, -hz - 3)) < 1.5f && above(0, -hz - 45) < -FortLevel.MesaHeight * 0.6f && steepest < 0.8f && apron < -0.8f,
                            slug + ": the citadel stands on a hill (" + above(0, -hz - 45).ToString("0.0") + " m at 45 m, steepest " + steepest.ToString("0.00") + ", 15 m out " + apron.ToString("0.0") + " m)");
                        break;
                    }
                    case "Pass":
                        Check(above(-hx - 15, 0) > 12 && above(hx + 15, 0) > 12, slug + ": mountainsides close in on both flanks (" + above(-hx - 15, 0).ToString("0.0") + " / " + above(hx + 15, 0).ToString("0.0") + " m)");
                        break;
                    case "Timber":
                        Check(fort.PalisadeGates.Count == 3 && fort.transform.Cast<Transform>().All(t => t.name != "AIV curtain wall") && fort.Ballistas.Count == 0,
                            slug + ": a timber palisade with three gateways replaces the stone curtain (" + fort.PalisadeGates.Count + ")");
                        var deco = fort.transform.Find("Fort decorations");
                        int floating = deco == null ? 0 : deco.Cast<Transform>().Count(t => t.localPosition.y > 3 && t.GetComponent<DaggerfallBillboard>() != null &&
                            !Physics.Raycast(t.position + Vector3.up * 0.3f, Vector3.down, 2.0f, ~0, QueryTriggerInteraction.Ignore));
                        Check(floating == 0, slug + ": no props hang in the air where stone towers would have stood (" + floating + ")");
                        break;
                    case "Caravanserai": case "Camp":
                        Check(fort.TentsPitched >= 3, slug + ": tents pitched in the court (" + fort.TentsPitched + ")");
                        break;
                    case "Ridge":
                        Check(Mathf.Abs(above(0, -hz - 3)) < 1.5f && above(0, -hz - 30) < -FortLevel.RidgeHeight * 0.6f && above(hx + 20, 0) > -FortLevel.RidgeHeight * 0.5f,
                            slug + ": the fort runs along a ridge (" + above(0, -hz - 30).ToString("0.0") + " m off its flank)");
                        break;
                    case "Hill":
                        Check(Mathf.Abs(above(0, -hz - 3)) < 1.5f && above(0, -hz - 75) < -FortLevel.HillHeight * 0.6f, slug + ": the fort crowns a hill (" + above(0, -hz - 75).ToString("0.0") + " m at 75 m)");
                        break;
                    case "Banded":
                        Check(fort.BrickCourses > 30, slug + ": brick courses band the walls and drums (" + fort.BrickCourses + ")");
                        break;
                    case "Ring":
                        Check(above(-hx - 3, 0) > 1.0f, slug + ": sand drifts against the round curtain (" + above(-hx - 3, 0).ToString("0.0") + " m)");
                        break;
                }
                if (fort.Plan.Sealed)
                {
                    Check(fort.CellarBoards != null && fort.CellarDoor != null && fort.EntranceStyle == fort.Plan.Entrance &&
                        location.MapTableData.DungeonType.ToString() != fort.Plan.SurfaceType || fort.Plan.SurfaceType == "Crypt" && fort.CellarBoards != null,
                        slug + ": a boarded " + fort.EntranceStyle + " entrance; below lies a " + location.MapTableData.DungeonType + " (above: " + fort.Plan.SurfaceType + ")");
                    if (fort.CellarBoards != null)
                    {
                        // The boards' outer face must not count as the door under them (owner playtest 2026-11-16: hatch boards teleported).
                        var boards = fort.CellarBoardsGeometry;
                        var doors = boards == null ? null : boards.GetComponentInParent<DaggerfallStaticDoors>();
                        StaticDoor door;
                        Vector3 face = boards == null ? Vector3.zero : boards.TransformPoint(boards.GetComponent<BoxCollider>().center +
                            (fort.EntranceStyle == "Keep" ? Vector3.up * boards.GetComponent<BoxCollider>().size.y / 2 : Vector3.back * boards.GetComponent<BoxCollider>().size.z / 2));
                        Check(boards != null && (doors == null || !doors.HasHit(face, out door)), slug + ": hitting the nailed boards does not use the entrance under them");
                    }
                    if (fort.EntranceStructure != null)
                    {
                        Vector3 e = fort.EntranceStructure.transform.position, view = e - fort.EntranceStructure.transform.forward * 4.2f + Vector3.up * 2.0f;
                        yield return Look(view, YawTo(view, e), 4, "batch2-" + slug + "-entrance");
                    }
                }
                if (fort.Plan.Ruin) Check(fort.CrumbledMerlons > 10, slug + ": a ruin, merlons broken off (" + fort.CrumbledMerlons + ")");
                if (fort.Plan.Town)
                {
                    var guards = fort.Soldiers.Where(s => s != null && s.Posted).ToArray();
                    int expected = i < 16 ? FortSoldierRegistry.RedguardFor(fort.RegionName) : fort.SoldierKind;
                    Check(guards.Length >= 2 && guards.All(s => s.Kind == expected), slug + ": two guards posted at the gate (" + guards.Length + ", kind " + expected + ")");
                }
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);   // a town's holiday notice would cover the shots
                // From the air (south-east, high), then from the approach.
                Vector3 centre = fort.Point(0, 2, 0);
                Vector3 air = fort.Point(hx + 22, 34, -hz - 26);
                yield return Look(air, YawTo(air, centre), 32, "batch2-" + slug + "-air");
                Vector3 front = fort.transform.TransformPoint(fort.Arrival) + Vector3.up * 0.2f;
                yield return Look(front, YawTo(front, centre), -6, "batch2-" + slug + "-approach");
            }
        }
    }
}
