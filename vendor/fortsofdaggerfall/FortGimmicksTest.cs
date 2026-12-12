using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortgimmicks" mode (0.16.0): visits the plain dungeon keeps until it has exercised a secret cache, a dart trap and a war
    // banner; counts how many forts carry each and screenshots them.
    public static partial class FortSelfTest
    {
        static bool gimmickMode;
        static IEnumerator ExerciseGimmicks(FortMod host)
        {
            var gm = GameManager.Instance;
            int keeps = 0, caches = 0, traps = 0, banners = 0, fallen = 0, logs = 0, kegs = 0;
            bool cacheDone = false, trapDone = false, bannerDone = false, fallenDone = false, logsDone = false, kegsDone = false;
            int allThree = 0, kegMarks = 0, grabParts = 0; var storeysSeen = new System.Collections.Generic.HashSet<int>();
            var propsShot = new System.Collections.Generic.HashSet<string>(); int props = 0;
            CheckHdTextures();
            for (int id = FortMod.LocationId; id <= 62090; id++)
            {
                DFLocation location;
                if (!host.Find(out location, id) || !location.HasDungeon) continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id);
                if (fort == null || !fort.HasGimmickKeep) continue;
                keeps++;
                // 1.0.4 (owner): nothing but the trap barrel stands at a stair's foot or head.
                var blocking = fort.PropsAtStairEnds();
                Check(blocking.Length == 0, location.Name + ": stair ends are clear of props (" + fort.StairPropsCleared + " cleared" + (blocking.Length > 0 ? "; still there: " + string.Join(", ", blocking) : "") + ")");
                if (fort.CacheStone != null) caches++;
                if (fort.DartPlate != null) traps++;
                if (fort.WarBanner != null) banners++;
                if (fort.FallenSoldierCount > 0) fallen++;
                if (fort.LogDrop != null) logs++;
                if (fort.KegBlast != null) kegs++;
                if (fort.DartPlate != null && fort.LogDrop != null && fort.KegBlast != null) allThree++;
                if (fort.DartStorey >= 0) storeysSeen.Add(fort.DartStorey);
                if (fort.KegBlast != null && fort.KegStack.GetComponentsInChildren<Renderer>(true).Any(r => r.name == "Powder keg warning")) kegMarks++;
                if (fort.LogDrop != null) grabParts += fort.GetComponentsInChildren<DungeonSystems.DungeonTrigger>().Count(t => t.Id.StartsWith("gimmick-logs-part-"));
                props += fort.Props3D.Count;
                foreach (var prop in fort.Props3D.Where(x => x != null && propsShot.Add(x.name)).ToArray())
                {
                    var art = prop.GetComponent<DungeonSystems.DungeonArtProp>();
                    var setRes = typeof(DungeonSystems.DungeonArt).GetMethod("SetResolution", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic);
                    bool hd = DungeonSystems.DungeonArt.HD;
                    setRes.Invoke(null, new object[] { !hd }); int other = art.Texture(0).width;
                    setRes.Invoke(null, new object[] { hd }); int back = art.Texture(0).width;
                    Check(art != null && other != back && (other == 64 || other == 256) && (back == 64 || back == 256),
                        location.Name + ": the " + prop.name + " switches between vanilla and HD textures (" + back + " / " + other + " px)");
                    Vector3 at = prop.transform.position;
                    FortMod.Warp(at - fort.transform.forward * 4.2f + fort.transform.right * 1.2f, fort.transform.eulerAngles.y - 15);
                    Vector3 to = at + Vector3.up * 1.0f - gm.MainCamera.transform.position;
                    Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("prop-" + prop.name.Replace(' ', '-').ToLowerInvariant());
                }
                if (fort.CacheStone != null && !cacheDone)
                {
                    cacheDone = true;
                    // Stand 3.5 m in front of the pier (it faces west, into the hall), looking at it.
                    Vector3 view = fort.AlcoveFloor.transform.position - fort.transform.right * 3.5f;
                    FortMod.Warp(view, fort.transform.eulerAngles.y + 90); Face(fort.transform.eulerAngles.y + 90, 8);
                    yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("gimmick-cache-closed");
                    Check(fort.CacheSlab.Motion.State.Value < 0.01f && fort.CacheStone.TryActivate() && !fort.CacheStone.TryActivate(),
                        location.Name + ": the loose stone works once");
                    yield return new WaitForSecondsRealtime(3.6f);
                    var chest = fort.GetComponentsInChildren<DaggerfallLoot>().FirstOrDefault(l => l.name == "Hidden cache chest");
                    Check(fort.CacheSlab.Motion.State.Value > 2.2f && chest != null && chest.Items.Count == 3,
                        location.Name + ": the false wall's door sinks and reveals a chest with gold, a gem and a potion");
                    yield return new WaitForEndOfFrame(); Shot("gimmick-cache-open");
                    Vector3 door = fort.transform.InverseTransformPoint(fort.AlcoveFloor.transform.position);
                    var inWay = fort.GetComponentsInChildren<Billboard>().Where(b => b.GetComponent<Renderer>().enabled && b.GetComponent<DaggerfallLoot>() == null)   // the cache's own chest stays
                        .Where(b => { var at = fort.transform.InverseTransformPoint(b.transform.position); return at.y < 1.0f && new Vector2(at.x - door.x, at.z - door.z).magnitude < 2.0f; })
                        .Select(b => b.name).ToArray();
                    Check(inWay.Length == 0, location.Name + ": no flat stands in or before the hidden door (" + string.Join(", ", inWay) + ")");
                    var floor = fort.AlcoveFloor.transform.position;
                    FortMod.Warp(floor + Vector3.up * 0.1f, fort.transform.eulerAngles.y + 90);
                    yield return new WaitForSecondsRealtime(1f);
                    Check(fort.CacheSecret.Used, location.Name + ": stepping into the alcove counts as a found secret");
                }
                if (fort.DartPlate != null && !trapDone)
                {
                    trapDone = true;
                    var player = gm.PlayerEntity; bool god = player.GodMode; player.GodMode = false;
                    player.SetHealth(player.MaxHealth);
                    int before = player.CurrentHealth;
                    var plate = fort.DartFlagstone.transform.position;
                    var flights = new System.Collections.Generic.List<Vector3>();
                    fort.DartTurret.Fired += dart => flights.Add(dart.Velocity);
                    FortMod.Warp(plate + Vector3.up * 0.1f, fort.transform.eulerAngles.y + 90);
                    yield return new WaitForSecondsRealtime(2.5f);
                    Check(fort.DartPlate.Used && fort.DartsFired == 3, location.Name + ": the worn flagstone fires three darts (" + fort.DartsFired + ")");
                    Check(player.CurrentHealth < before, location.Name + ": the darts hurt (" + before + " -> " + player.CurrentHealth + ")");
                    Check(flights.Count == 3 && flights.All(v => Vector3.Dot(new Vector3(v.x, 0, v.z).normalized, -fort.transform.right) > 0.99f),
                        location.Name + ": the darts fly straight out of the slot");
                    player.SetHealth(player.MaxHealth); player.GodMode = god;
                    FortMod.Warp(plate + Vector3.up * 0.1f, fort.transform.eulerAngles.y + 90);
                    yield return new WaitForSecondsRealtime(1.5f);
                    Check(fort.DartsFired == 3, location.Name + ": the trap does not fire again");
                }
                if (fort.WarBanner != null && !bannerDone)
                {
                    bannerDone = true;
                    // On the keep roof, 3.5 m from the pole towards the fort's middle, looking back at the banner.
                    Vector3 top = fort.WarBanner.transform.position, foot = top - Vector3.up * 3.2f;
                    Vector3 inward = fort.transform.position - foot; inward.y = 0;
                    FortMod.Warp(foot + inward.normalized * 3.5f + Vector3.up * 0.1f, 0);
                    Vector3 to = top - Vector3.up * 1.0f - gm.MainCamera.transform.position;
                    Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(1f); yield return new WaitForEndOfFrame(); Shot("gimmick-war-banner");
                    Check(fort.WarBanner.GetComponentInChildren<Renderer>() != null, location.Name + ": a war banner flies over the keep");
                    // Owner (2026-11-16): the war flag waves with Dungeon Systems' AnimateBanners setting, and hangs still without it.
                    var flagMesh = fort.WarBanner.GetComponent<MeshFilter>().sharedMesh;
                    var animate = typeof(DungeonSystems.DungeonArt).GetProperty("AnimateBanners");
                    bool wasOn = DungeonSystems.DungeonArt.AnimateBanners;
                    System.Func<float> tip = () => flagMesh.vertices.Max(v => v.z);
                    animate.SetValue(null, true, null); float a0 = tip(), a1 = a0;   // the wave's range over 0.6 s: two samples can meet at one phase
                    for (float end = Time.time + 0.6f; Time.time < end; ) { yield return null; float z = tip(); a0 = Mathf.Min(a0, z); a1 = Mathf.Max(a1, z); }
                    animate.SetValue(null, false, null); yield return null; float b0 = tip(); yield return new WaitForSeconds(0.35f); float b1 = tip();
                    animate.SetValue(null, wasOn, null);
                    Check(Mathf.Abs(a1 - a0) > 0.005f && Mathf.Abs(b1 - b0) < 0.0001f, location.Name + ": the war flag waves with AnimateBanners on and rests with it off (" + Mathf.Abs(a1 - a0).ToString("0.000") + " m)");
                }
                if (fort.FallenSoldierCount > 0 && !fallenDone)
                {
                    fallenDone = true;
                    var corpses = fort.GetComponentsInChildren<DaggerfallBillboard>().Where(c => c.name.StartsWith("Fallen soldier ")).ToArray();
                    bool hammerfell = !string.IsNullOrEmpty(fort.Plan.DesertPalette);
                    int hd = hammerfell ? FortLevel.FallenRedguard : FortLevel.FallenDaggerfall;
                    var spots = corpses.Select(c => fort.transform.InverseTransformPoint(c.transform.position)).ToArray();
                    float spread = spots.Max(a => spots.Max(b => Vector2.Distance(new Vector2(a.x, a.z), new Vector2(b.x, b.z))));
                    var records = corpses.Select(c => int.Parse(c.name.Split(' ')[3])).ToArray();
                    Check(corpses.Length == fort.FallenSoldierCount && corpses.All(c => c.name.StartsWith("Fallen soldier " + hd + " ")) &&
                        records.Where(r => r < FortLevel.FallenHanged).Distinct().Count() >= Mathf.Min(FortLevel.FallenHanged, records.Count(r => r < FortLevel.FallenHanged)) && spread > 10,
                        location.Name + ": " + corpses.Length + " fallen " + (hammerfell ? "Redguard" : "Daggerfall") + " soldiers in varied poses, spread over " + spread.ToString("0") + " m" + (fort.FallenGibbet != null ? ", one on a gibbet" : ""));
                    bool wasVanilla = FortSoldierRegistry.Vanilla;
                    FortSoldierRegistry.SetSprites(!wasVanilla);
                    Check(corpses.All(c => c.Summary.Archive == FortLevel.FallenArchive(hd)), location.Name + ": fallen soldiers switch with Soldiers / Sprites");
                    FortSoldierRegistry.SetSprites(wasVanilla);
                    if (fort.FallenGibbet != null)
                    {
                        var hangedOne = corpses.First(c => c.name.EndsWith(" " + FortLevel.FallenHanged));
                        Vector3 g = fort.FallenGibbet.transform.GetChild(0).position;
                        FortMod.Warp(new Vector3(g.x, g.y - 1.9f, g.z) - fort.transform.forward * 4.5f, fort.transform.eulerAngles.y);
                        Face(fort.transform.eulerAngles.y, -12);
                        yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("gimmick-gibbet");
                        Check(hangedOne.GetComponent<Renderer>().bounds.min.y > g.y - 1.9f + 0.1f, location.Name + ": the hanged soldier's feet are off the ground");
                    }
                    Vector3 c0 = corpses[0].transform.position;
                    FortMod.Warp(c0 + (fort.transform.forward * -3.5f) - Vector3.up * 0.5f, fort.transform.eulerAngles.y);
                    Face(fort.transform.eulerAngles.y, 25);
                    yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("gimmick-fallen-soldiers");
                }
                if (fort.LogDrop != null && !logsDone)
                {
                    logsDone = true;
                    var victim = GameObjectHelper.CreateEnemy("Log trap victim", MobileTypes.Orc, fort.LogLandingPoint + Vector3.up * 1.0f, MobileGender.Male, fort.transform);   // position is local to the parent
                    var body = victim.GetComponent<DaggerfallEntityBehaviour>(); int before = body.Entity.CurrentHealth;
                    FortMod.Warp(fort.transform.TransformPoint(fort.LogLandingPoint) - fort.transform.forward * 6f, fort.transform.eulerAngles.y);
                    Face(fort.transform.eulerAngles.y, -12);
                    yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("gimmick-hanging-logs");
                    var grab = fort.GetComponentsInChildren<DungeonSystems.DungeonTrigger>().First(t => t.Id == "gimmick-logs-part-0");   // a click on the logs themselves (0.18.0)
                    Check(grab.TryActivate() && !grab.TryActivate(), location.Name + ": grabbing or striking the logs drops them, once");
                    yield return new WaitForSecondsRealtime(1.2f);
                    Check(fort.LogDrop.Motion.State.Value > 2.4f && !fort.LogRope.activeSelf && (body == null || body.Entity.CurrentHealth < before),
                        location.Name + ": the logs crash down and hurt the orc beneath (" + before + " -> " + (body == null ? "dead" : body.Entity.CurrentHealth.ToString()) + ")");
                    yield return new WaitForEndOfFrame(); Shot("gimmick-logs-fallen");
                    if (victim != null) Object.Destroy(victim);
                }
                if (fort.KegBlast != null && !kegsDone)
                {
                    kegsDone = true;
                    Vector3 kegs0 = fort.KegStack.transform.position;
                    var victim = GameObjectHelper.CreateEnemy("Keg victim", MobileTypes.Orc, fort.transform.InverseTransformPoint(kegs0 - fort.transform.forward * 1.6f) + Vector3.up, MobileGender.Male, fort.transform);   // local to the parent
                    var body = victim.GetComponent<DaggerfallEntityBehaviour>(); int before = body.Entity.CurrentHealth;
                    FortMod.Warp(kegs0 - fort.transform.forward * 7f, fort.transform.eulerAngles.y); Face(fort.transform.eulerAngles.y, -5);
                    yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("gimmick-powder-kegs");
                    Check(fort.KegShot.TryActivate(), location.Name + ": striking the powder kegs sets them off");
                    yield return new WaitForSecondsRealtime(0.5f);
                    Check(!fort.KegStack.activeSelf && fort.KegVictims >= 1 && (body == null || body.Entity.CurrentHealth < before),
                        location.Name + ": the kegs explode and hurt the orc beside them (" + fort.KegVictims + " hit)");
                    if (victim != null) Object.Destroy(victim);
                }
            }
            Debug.Log("[Forts] Gimmicks: " + keeps + " plain keeps; " + caches + " caches, " + traps + " dart traps, " + banners + " war banners, " + fallen + " conquered, " + logs + " log traps, " + kegs + " powder kegs, " + props + " props");
            Check(allThree == 0, "gimmicks: no fort has the dart trap, the log trap and the powder kegs together (" + allThree + ")");
            Check(storeysSeen.Count >= 2, "gimmicks: dart traps appear on " + storeysSeen.Count + " different keep storeys");
            Check(kegs == kegMarks && (logs == 0 || grabParts >= logs * 3), "gimmicks: every powder keg stack carries the red X and every log trap answers to grabbing (" + kegMarks + "/" + kegs + " marked, " + grabParts + " log triggers)");
            Check(cacheDone && trapDone && bannerDone && fallenDone && logsDone && kegsDone && propsShot.Count == 3 && caches >= 3 && traps >= 3, "gimmicks: caches, dart traps and war banners appear across the dungeon forts");
        }
    }
}
