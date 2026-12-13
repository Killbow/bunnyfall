using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        bool exteriorTrapsPlaced;
        List<Vector3> exteriorTrapSites;

        void PrepareExteriorTrapSites()
        {
            // 1.0.5 (owner 2026-11-22): about three hostile forts in four, any layout (no longer only AIV keeps with a cellar).
            if (!Plan.Town && FortExteriorTraps.Available && new System.Random(LocationId * 7 + 1).Next(100) < 75)
                exteriorTrapSites = YardSpots(1.1f, 2.5f);
        }

        // Fort masonry a wall trap may be set in (not a crate, cart or tent).
        static bool Masonry(string n) { return n.Contains("wall") || n.Contains("Wall") || n.Contains("Keep") || n.Contains("pier") || n.Contains("ower") || n.Contains("urtain") || n.Contains("Gate") || n.Contains("gate") || n.Contains("masonry") || n.Contains("AIV"); }
        void PlaceExteriorTraps()
        {
            if (exteriorTrapsPlaced || exteriorTrapSites == null) return;
            exteriorTrapsPlaced = true;
            try
            {
                var api = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(a => a.GetType("DungeonTraps.DungeonTrapsMod")).FirstOrDefault(t => t != null);
                if (api == null) return;
                var instance = api.GetProperty("Instance").GetValue(null, null);
                var registry = api.GetField("Traps").GetValue(instance) as IList;
                var kinds = api.GetField("KindSections").GetValue(null) as string[];
                var enabled = api.GetField("Enabled").GetValue(null) as bool[];
                var limits = (api.GetField("MaxPerDungeon").GetValue(null) as int[]).ToArray();
                int density = (int)api.GetField("DensityPercent").GetValue(null);
                if (registry == null || density <= 0) return;

                // Floor traps lie on the yard; wall traps need fort masonry within their reach, found with Dungeon Traps' own FindWall
                // along the fort's axes. Glyphs only where magic belongs (Daedric ruins, undead forts). Each trap a different kind.
                var floorKinds = new List<KeyValuePair<int, Type>>(); var wallKinds = new List<KeyValuePair<int, Type>>();
                System.Action<List<KeyValuePair<int, Type>>, string, string> add = (list, section, type) =>
                {
                    int slot = Array.IndexOf(kinds, section); var t = api.Assembly.GetType("DungeonTraps." + type);
                    if (t != null && slot >= 0 && enabled[slot] && limits[slot] > 0) list.Add(new KeyValuePair<int, Type>(slot, t));
                };
                add(floorKinds, "Spikes", "SpikeTrap"); add(floorKinds, "BearTraps", "BearTrap"); add(floorKinds, "AlarmPlates", "AlarmTrap"); add(floorKinds, "GasVents", "GasVentTrap");
                if (Plan.Scenario == "Daedric" || Undead) add(floorKinds, "Glyphs", "GlyphTrap");
                add(wallKinds, "Arrows", "ArrowTrap"); add(wallKinds, "FlameJets", "FlameJetTrap"); add(wallKinds, "SpearWalls", "SpearWallTrap");
                if (floorKinds.Count + wallKinds.Count == 0) return;
                var findWall = api.GetMethod("FindWall", new[] { typeof(Vector3), typeof(Transform), typeof(System.Random), typeof(Vector3).MakeByRefType(), typeof(Vector3).MakeByRefType(), typeof(float), typeof(float), typeof(float) });
                var reach = new Dictionary<string, Vector3> { { "Arrows", new Vector3(2.5f, 9f, 1.1f) }, { "FlameJets", new Vector3(1.5f, 4.5f, 1.0f) }, { "SpearWalls", new Vector3(1f, 2.6f, 1.05f) } };

                bool hasCellar = CellarDoor != null;
                Vector3 cellar = hasCellar ? transform.InverseTransformPoint(CellarDoor.transform.position) : Vector3.zero;
                var random = new System.Random(LocationId);
                var sites = exteriorTrapSites.Where(p =>
                    (p - Courtyard).sqrMagnitude > 36f && (!hasCellar || (p - cellar).sqrMagnitude > 16f) &&
                    CageSpots.All(c => (p - c.Floor).sqrMagnitude > 20.25f) &&
                    Plan.Enemies.All(e => (p - e.Position).sqrMagnitude > 6.25f) &&
                    Plan.Paths.Any(path => SegmentDistance(p, path.Start, path.End) < 4.5f))
                    .OrderBy(p => random.Next()).ToArray();
                int wanted = Mathf.Clamp(Mathf.RoundToInt(Mathf.Min(sites.Length, 8) * density / 100f) + random.Next(2), 1, 4);
                var occupied = new List<Vector3>(); var used = new HashSet<int>();
                FortExteriorTraps owner = null;
                foreach (var site in sites)
                {
                    if (occupied.Any(p => (site - p).sqrMagnitude < 64f)) continue;
                    Vector3 world = transform.TransformPoint(site);
                    RaycastHit floor;
                    if (IsMoat(world) || !Physics.Raycast(world + Vector3.up * 0.6f, Vector3.down, out floor,
                        1.1f, ~0, QueryTriggerInteraction.Ignore) || floor.normal.y < 0.96f ||
                        Physics.CheckBox(floor.point + Vector3.up * 0.65f, new Vector3(0.83f, 0.55f, 0.83f),
                            Quaternion.identity, ~0, QueryTriggerInteraction.Ignore)) continue;
                    // A kind not used yet first; a wall kind only with masonry in reach (not a crate or a cart).
                    Vector3 wallPoint = Vector3.zero, direction = Vector3.zero;
                    var choices = floorKinds.Concat(wallKinds).Where(k => limits[k.Key] > 0).OrderBy(k => used.Contains(k.Key) ? 1 : 0).ThenBy(k => random.Next()).ToList();
                    int pick = -1; Type pickType = null; bool onWall = false;
                    foreach (var k in choices)
                    {
                        bool wallKind = wallKinds.Any(w => w.Key == k.Key);
                        if (!wallKind) { pick = k.Key; pickType = k.Value; break; }
                        if (findWall == null) continue;
                        var r = reach[kinds[k.Key]]; var args = new object[] { floor.point, transform, random, Vector3.zero, Vector3.zero, r.x, r.y, r.z };
                        if (!(bool)findWall.Invoke(null, args)) continue;
                        wallPoint = (Vector3)args[3]; direction = (Vector3)args[4];
                        RaycastHit wall;
                        if (!Physics.Raycast(floor.point + Vector3.up * r.z, -direction, out wall, r.y + 0.2f, ~0, QueryTriggerInteraction.Ignore) || !Masonry(wall.collider.name)) continue;
                        pick = k.Key; pickType = k.Value; onWall = true; break;
                    }
                    if (pick < 0) continue;
                    if (owner == null) owner = gameObject.AddComponent<FortExteriorTraps>();
                    var go = new GameObject("DungeonTrap " + kinds[pick]);
                    go.transform.SetParent(transform, false);
                    go.transform.position = floor.point;
                    try
                    {
                        var trap = go.AddComponent(pickType); int seed = random.Next();
                        var withMaterial = pickType.GetMethod("Setup", new[] { typeof(int), typeof(Material) });
                        if (onWall) pickType.GetMethod("Setup", new[] { typeof(int), typeof(Material), typeof(Vector3), typeof(Vector3) }).Invoke(trap, new object[] { seed, null, wallPoint, direction });
                        else if (withMaterial != null) withMaterial.Invoke(trap, new object[] { seed, null });
                        else pickType.GetMethod("Setup", new[] { typeof(int) }).Invoke(trap, new object[] { seed });
                        owner.Track(registry, trap);
                    }
                    catch
                    {
                        go.SetActive(false);
                        Destroy(go);
                        throw;
                    }
                    limits[pick]--; used.Add(pick);
                    occupied.Add(site);
                    if (occupied.Count == wanted) break;
                }
                if (occupied.Count > 0) Debug.Log("[Forts] " + name + ": placed " + occupied.Count + " exterior Dungeon Traps (" + string.Join(", ", used.Select(k => kinds[k]).ToArray()) + ").");
            }
            catch (Exception e)
            {
                Debug.LogWarning("[Forts] Couldn't place exterior Dungeon Traps: " + e.GetBaseException().Message);
            }
        }
    }

    public sealed class FortExteriorTraps : MonoBehaviour
    {
        internal const string ModGuid = "22dbd59e-57f0-4d29-a650-3fca43a9c1a1";
        internal static bool Available
        {
            get
            {
                var mod = ModManager.Instance.GetModFromGUID(ModGuid);
                return mod != null && mod.Enabled && mod.IsReady;
            }
        }
        readonly List<Component> traps = new List<Component>();
        IList registry;
        internal IEnumerable<Component> Traps { get { return traps.Where(t => t != null); } }
        internal bool Registered { get { return registry != null && Traps.Any(t => registry.Contains(t)); } }

        internal void Track(IList list, Component trap)
        {
            registry = list;
            traps.Add(trap);
            registry.Add(trap);
        }

        // Dungeon Traps clears its registry when entering a dungeon. Leave the exterior objects with the streamed fort.
        void OnDisable()
        {
            if (registry != null) foreach (var trap in traps) registry.Remove(trap);
        }

        void OnEnable()
        {
            if (registry != null) foreach (var trap in Traps)
                if (!registry.Contains(trap)) registry.Add(trap);
        }
    }
}
