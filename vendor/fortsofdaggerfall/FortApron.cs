using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner playtest 2026-11-22): authored yards stacked the smithy, camp tent, market stall, yard feature and their dressing in
    // front of the keep door (123 of 258 forts) while the rest of the court stood empty. Before the yard is built, every such group in
    // the keep's apron moves, dressing and all, to open court ground away from the walls, the paths and the other groups.
    public partial class FortLevel
    {
        public int ApronGroupsMoved { get; private set; }
        public int ApronGroupsLeft { get; private set; }   // no room found: stays where the plan put it
        internal static readonly string[] MovableFeatures = { "Well", "Memorial", "SupplyRack", "Training", "Ruin" };
        class YardGroup { public Vector3 Centre; public float Radius; public System.Action<Vector3> Shift; public List<int> Items = new List<int>(); }

        public bool InKeepApron(Vector3 p, float radius)
        {
            if (Plan.Scenario == "Daedric" || Plan.Scenario == "OrcHold") return false;   // no keep door there (shrine, longhouse)
            var keep = Plan.Buildings.FirstOrDefault(b => b.Kind == 38); if (keep == null) return false;
            Vector3 door = Cell(keep.X + keep.Width / 2f, 0, keep.Z);   // Keep() always opens the south face
            return Mathf.Abs(p.x - door.x) < keep.Width * S / 2 + 1.5f + radius && p.z > door.z - 11 - radius && p.z < door.z + 0.5f;
        }

        void SpreadKeepApron()
        {
            if (!Plan.Buildings.Any(b => b.Kind == 38)) return;
            var decor = Plan.Decorations ?? new FortDecoration[0];
            var claimed = new HashSet<int>(); var moving = new List<YardGroup>(); var fixedOnes = new List<YardGroup>();
            System.Func<int, bool> ground = i => decor[i].Position.y < 1 && string.IsNullOrEmpty(decor[i].BannerMaterial);
            System.Action<Vector3, float, System.Action<Vector3>> anchor = (at, r, shift) =>
            {
                var g = new YardGroup { Centre = at, Radius = r, Shift = shift };
                if (!InKeepApron(at, 0)) { fixedOnes.Add(g); return; }
                for (int i = 0; i < decor.Length; i++)
                    if (!claimed.Contains(i) && ground(i) && FlatXZ(decor[i].Position - at).magnitude < r + 1.5f)
                    { g.Items.Add(i); claimed.Add(i); g.Radius = Mathf.Max(g.Radius, FlatXZ(decor[i].Position - at).magnitude + 0.7f); }
                moving.Add(g);
            };
            if (Plan.Smithies != null) for (int i = 0; i < Plan.Smithies.Length; i++) { int k = i; anchor(Plan.Smithies[k], 3.6f, d => Plan.Smithies[k] += d); }
            if (Plan.MarketStalls != null) for (int i = 0; i < Plan.MarketStalls.Length; i++) { int k = i; anchor(Plan.MarketStalls[k], 3.2f, d => Plan.MarketStalls[k] += d); }
            if (Plan.Camps != null) for (int i = 0; i < Plan.Camps.Length; i++) { int k = i; anchor(Plan.Camps[k], 2.0f, d => Plan.Camps[k] += d); }
            if (Plan.Feature != null && MovableFeatures.Contains(Plan.Feature.Style)) anchor(Plan.Feature.Position, 2.2f, d => Plan.Feature.Position += d);
            // Loose dressing in the apron (a wagon and its barrels): clusters of two or more ground props move as one. People stay
            // (soldier posts, residents), and so do path lights.
            var soldiers = SoldierSlots();
            var loose = Enumerable.Range(0, decor.Length).Where(i => !claimed.Contains(i) && ground(i) && decor[i].Faction == 0 && !soldiers.Contains(i) &&
                InKeepApron(decor[i].Position, 0) && Plan.Paths.All(p => DistanceToSegment(decor[i].Position, p.Start, p.End) > p.Width / 2 + 0.8f)).ToList();
            while (loose.Count > 0)
            {
                var cluster = new List<int> { loose[0] }; loose.RemoveAt(0);
                for (int n = 0; n < cluster.Count; n++)
                    foreach (int j in loose.Where(j => FlatXZ(decor[j].Position - decor[cluster[n]].Position).magnitude < 2.5f).ToList()) { cluster.Add(j); loose.Remove(j); }
                if (cluster.Count < 2 && decor[cluster[0]].Model == 0) continue;
                Vector3 c = Vector3.zero; foreach (int i in cluster) c += decor[i].Position; c /= cluster.Count; c.y = 0;
                var g = new YardGroup { Centre = c, Radius = 0.8f + cluster.Max(i => FlatXZ(decor[i].Position - c).magnitude), Shift = d => { } };
                g.Items.AddRange(cluster); moving.Add(g);
            }
            if (moving.Count == 0) return;
            // Everything that stays is an obstacle: groups outside the apron and the dressing left on the ground (x, z, radius).
            var taken = fixedOnes.Select(g => new Vector3(g.Centre.x, g.Centre.z, g.Radius)).ToList();
            for (int i = 0; i < decor.Length; i++) if (ground(i) && !moving.Any(g => g.Items.Contains(i))) taken.Add(new Vector3(decor[i].Position.x, decor[i].Position.z, 0.6f));
            if (Plan.DesertPlots != null) foreach (var plot in Plan.DesertPlots) taken.Add(new Vector3(plot.Position.x, plot.Position.z, 3.5f));   // built after the yard
            if (Plan.Feature != null && !MovableFeatures.Contains(Plan.Feature.Style)) taken.Add(new Vector3(Plan.Feature.Position.x, Plan.Feature.Position.z, 3.5f));
            if (Plan.HasBarracks) taken.Add(new Vector3(Plan.BarracksPosition.x, Plan.BarracksPosition.z, 7.5f));
            if (Plan.Scenery != null) foreach (var tree in Plan.Scenery) taken.Add(new Vector3(tree.Position.x, tree.Position.z, 1.0f));
            if (Plan.Scenario == "Pools")   // Hammerfell2 lays two reflecting pools from the gate court to the keep, 5-9 m either side
            {
                var keep = Plan.Buildings.First(b => b.Kind == 38); Vector3 k = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f), run = k - Courtyard; run.y = 0;
                Vector3 side = Vector3.Cross(Vector3.up, run.normalized);
                for (float d = 0; d < run.magnitude; d += 2.5f) foreach (float sgn in new[] { -1f, 1f }) { var q = Courtyard + run.normalized * d + side * (sgn * 7); taken.Add(new Vector3(q.x, q.z, 3.0f)); }
            }
            var solid = new List<Vector3>();   // wall, tower and gatehouse cells: galleries and ladders need the ground beside them
            for (int i = 0; i < Plan.Cells.Length; i++) { int k = Plan.Cells[i]; if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43)) solid.Add(Cell(i % Plan.Width + 0.5f, 0, i / Plan.Width + 0.5f)); }
            var rng = new System.Random(LocationId * 17 + 5);
            foreach (var g in moving.OrderByDescending(m => m.Radius))
            {
                float r = g.Radius;
                var yard = YardSpots(Mathf.Min(r, 3.8f), 1.2f);
                System.Func<Vector3, float> room = s => taken.Count == 0 ? 99 : taken.Min(t => new Vector2(s.x - t.x, s.z - t.y).magnitude - t.z - r);
                // Strict margins first; a small or crowded yard (rat6, phillip8, Nizar1) gets a second, tighter try.
                List<KeyValuePair<Vector3, float>> scored = null;
                foreach (var m in new[] { new Vector3(3.2f, 0.4f, 5), new Vector3(1.2f, 0.1f, 3) })
                {
                    scored = yard.Where(s => !InKeepApron(s, r) && InsideWalls(s) && FlatXZ(s - Courtyard).magnitude > r + m.z &&
                        Plan.Paths.All(p => DistanceToSegment(s, p.Start, p.End) > p.Width / 2 + r + m.y) &&
                        (Plan.Enemies == null || Plan.Enemies.All(e => FlatXZ(e.Position - s).magnitude > r + 1)) &&
                        (Plan.Chests == null || Plan.Chests.All(e => FlatXZ(e.Position - s).magnitude > r + 1)) &&
                        solid.All(w => FlatXZ(w - s).magnitude > r + m.x)).Select(s => new KeyValuePair<Vector3, float>(s, room(s))).Where(x => x.Value >= 0.5f).ToList();
                    if (scored.Count > 0) break;
                }
                if (scored.Count == 0) { ApronGroupsLeft++; taken.Add(new Vector3(g.Centre.x, g.Centre.z, r)); continue; }
                // Spread: the most room to the nearest neighbour, but any spot with 8 m of room will do (not always the corners).
                float best = scored.Max(x => x.Value);
                var good = scored.Where(x => x.Value >= Mathf.Min(best, 8)).ToList(); var at = good[rng.Next(good.Count)].Key;
                Vector3 delta = at - g.Centre; delta.y = 0;
                g.Shift(delta); foreach (int i in g.Items) decor[i].Position += delta;
                taken.Add(new Vector3(at.x, at.z, r)); ApronGroupsMoved++;
            }
            Debug.Log("[Forts] " + Plan.Source + ": " + ApronGroupsMoved + " yard groups moved off the keep's front" + (ApronGroupsLeft > 0 ? " (" + ApronGroupsLeft + " had no room)" : ""));
        }
        static Vector3 FlatXZ(Vector3 v) { v.y = 0; return v; }
    }
}
