using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // Tower ballistas (Dungeon Systems 0.8.0): crewed on the two gate-side towers of orc and brigand keeps, unmanned on one
    // gate-side tower of towns with four or more towers. Crews are native enemies saved with the fort's population.
    public partial class FortLevel
    {
        public readonly List<DungeonBallista> Ballistas = new List<DungeonBallista>();
        public readonly List<DungeonLadder> Ladders = new List<DungeonLadder>();
        public enum Holder { None, Orcs, Brigands }
        public Holder Holders { get { return HoldersOf(Plan); } }
        internal static Holder HoldersOf(FortPlan plan)
        {
            if (plan.Enemies.Any(e => e.Type == MobileTypes.Orc || e.Type == MobileTypes.OrcSergeant)) return Holder.Orcs;
            if (plan.Enemies.Any(e => e.Type == MobileTypes.Barbarian || e.Type == MobileTypes.Rogue || e.Type == MobileTypes.Thief || e.Type == MobileTypes.Warrior)) return Holder.Brigands;
            return Holder.None;
        }
        // The gate-side towers that carry ballistas (none for keeps without orcs or brigands, or towns with under four towers).
        public List<FortBuilding> BallistaTowers()
        {
            if (Timber) return new List<FortBuilding>();   // 0.20.0: no stone towers for a ballista
            var towers = Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34 && b.Width >= 3 && b.Depth >= 3).ToList();
            if (Plan.BallistaAll) return towers;   // Fort Bodius: a crewed ballista on every tower
            if (Plan.Town ? towers.Count < 4 : Holders == Holder.None) return new List<FortBuilding>();
            var gate = Plan.Buildings.Single(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            Vector3 gatePoint = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            return towers.OrderBy(t => Vector3.Distance(Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f), gatePoint)).Take(Plan.Town ? 1 : 2).ToList();
        }
        void BuildBallistas()
        {
            int index = 0;
            var towers = BallistaTowers();
            // Custom goblin definitions must be in DFU's spawn lookup before native enemy restoration.
            if (towers.Count > 0 && !Plan.Town) FortCages.Ensure((int)CrewType(Holders));
            foreach (var tower in towers)
            {
                // Rest facing straight out from the nearest outer edge.
                float cx = tower.X + tower.Width / 2f, cz = tower.Z + tower.Depth / 2f;
                string style = StyleOf(tower); bool drum = style == "Round" || style == "Octagonal";
                var edges = new[] { new KeyValuePair<float, Vector3>(cx, Vector3.left), new KeyValuePair<float, Vector3>(Plan.Width - cx, Vector3.right),
                    new KeyValuePair<float, Vector3>(cz, Vector3.back), new KeyValuePair<float, Vector3>(Plan.Depth - cz, Vector3.forward) };
                Vector3 outward = edges.OrderBy(e => e.Key).First().Value;
                bool alongX = Mathf.Abs(outward.x) > 0;
                // Free deck inside the merlons (0.36 cells deep). The ballista turns all the way round, so its seat circle
                // (seat + body radius) must stay on the deck: as near the outer parapet as that allows, the middle on 3x3 towers.
                float freeOut = (alongX ? tower.Width : tower.Depth) * S / 2 - 0.36f * S, freeSide = (alongX ? tower.Depth : tower.Width) * S / 2 - 0.36f * S;
                const float seat = 1.85f, reach = seat + 0.4f;
                float offset = drum ? 0 : Mathf.Max(0, freeOut - reach);
                Vector3 deck = Cell(cx, 6.0f, cz) + outward * offset;
                if (drum)
                {
                    // Round deck: a round timber step in the middle, inside the merlon ring.
                    float stepRadius = Mathf.Min(reach, Mathf.Min(tower.Width, tower.Depth) * S / 2 - 0.7f);
                    Prism("Ballista firing step", new Vector3(deck.x, 0, deck.z), stepRadius, 16, 0, 6.0f, 6.4f, 2, true);
                }
                else
                {
                    // A timber firing step under the whole seat circle lifts the muzzle clear of the merlons.
                    float back = Mathf.Min(reach, freeOut + offset), front = Mathf.Min(reach, freeOut - offset), across = Mathf.Min(reach, freeSide) * 2;
                    Vector3 stepSize = alongX ? new Vector3(back + front, 0.4f, across) : new Vector3(across, 0.4f, back + front);
                    Box("Ballista firing step", deck + outward * ((front - back) / 2) + Vector3.up * 0.2f, stepSize, 2);
                }
                var ballista = Session.AddBallista("ballista-" + index++, transform, deck + Vector3.up * 0.4f, Mathf.Atan2(outward.x, outward.z) * Mathf.Rad2Deg, !Plan.Town, 360);
                ballista.SeatDistance = seat; ballista.Damage = FortMod.BallistaDamage();
                Ballistas.Add(ballista);
            }
            LadderMostTowers();
        }
        // 1.0.5 (owner): most towers have a ladder up - every ballista tower, about three in four of the rest. A ballista tower's ladder
        // goes on a side face, never the inner face the gun swings across when it aims into the fort; it ends at the merlon tops.
        void LadderMostTowers()
        {
            if (Timber || !string.IsNullOrEmpty(Plan.DesertPalette) || Plan.Scenario == "Daedric") return;   // desert decks have their own; Daedric ruins no towers
            var guns = BallistaTowers(); var rng = new System.Random(LocationId * 31 + 7);
            foreach (var tower in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34 && b.Width >= 3 && b.Depth >= 3 && !(Plan.Special == "Civita" && b.Kind == 34)))
            {
                bool gun = guns.Contains(tower);
                if (!gun && rng.NextDouble() >= 0.75) continue;
                float cx = tower.X + tower.Width / 2f, cz = tower.Z + tower.Depth / 2f;
                string style = StyleOf(tower); bool drum = style == "Round" || style == "Octagonal";
                var edges = new[] { new KeyValuePair<float, Vector3>(cx, Vector3.left), new KeyValuePair<float, Vector3>(Plan.Width - cx, Vector3.right),
                    new KeyValuePair<float, Vector3>(cz, Vector3.back), new KeyValuePair<float, Vector3>(Plan.Depth - cz, Vector3.forward) };
                TowerLadder(Cell(cx, 0, cz), tower, edges.OrderBy(e => e.Key).First().Value, drum, gun);
            }
        }
        // 1.0.5 (owner 2026-11-22): stone forts (hostile, then towns too) get two more ladders, yard to wall walk on the curtain's inner face, away from
        // other ladders. Built after the galleries: a ray towards the wall at walk height finds the face the ladder leans on (the
        // owner 2026-11-22: the ray runs through the 0.16 m gallery deck, so the ladder leans on its edge; under it, the cut left a hole in the walk)
        // gallery's edge or the wall), and the walk behind it must be at the site's height and open above (no merlon, no rotten cell).
        public int WallLadders { get; private set; }
        void InnerWallLadders()
        {
            if (Timber || Undead || Plan.Scenario == "Daedric" || Plan.Scenario == "OrcHold") return;   // 1.0.5 (owner): town forts too
            Physics.SyncTransforms();
            var taken = GetComponentsInChildren<DungeonLadder>().Select(l => transform.InverseTransformPoint(l.transform.position)).ToList();
            var rng = new System.Random(LocationId * 13 + 3);
            System.Func<Collider[], bool> empty = hits => hits.All(c => c is TerrainCollider);
            foreach (var site in LadderSites().OrderBy(x => rng.Next()).ToList())
            {
                if (WallLadders >= 2) break;
                Vector3 outward = new Vector3(site.Out.x, 0, site.Out.y), inner = SiteCentre(site) - outward * (S * site.Thick / 2);
                if (taken.Any(t => FlatXZ(t - inner).magnitude < 12) || InKeepApron(inner, 2) || BeforeTowerDoor(inner, 1)) continue;
                RaycastHit hit; Vector3 worldOut = transform.TransformDirection(outward);
                if (!Physics.Raycast(transform.TransformPoint(inner - outward * 4 + Vector3.up * (site.Top - 0.08f)), worldOut, out hit, 4.6f, ~0, QueryTriggerInteraction.Ignore) ||
                    hit.collider.name.Contains("Rotten") || Vector3.Dot(hit.normal, -worldOut) < 0.9f) continue;
                Vector3 face = transform.InverseTransformPoint(hit.point); face.y = 0;
                if (!Physics.Raycast(transform.TransformPoint(face + outward * 0.35f + Vector3.up * (site.Top + 2.2f)), -transform.up, out hit, 3f, ~0, QueryTriggerInteraction.Ignore) ||
                    Mathf.Abs(transform.InverseTransformPoint(hit.point).y - site.Top) > 0.3f || hit.collider.name.Contains("Rotten")) continue;
                Vector3 foot = face - outward * 0.05f; var turn = transform.rotation * Quaternion.LookRotation(outward);
                if (!InsideWalls(foot - outward * 0.8f)) continue;
                if (!empty(Physics.OverlapBox(transform.TransformPoint(foot - outward * 0.3f + Vector3.up * (site.Top / 2 + 0.1f)), new Vector3(0.35f, site.Top / 2 - 0.3f, 0.2f), turn, ~0, QueryTriggerInteraction.Ignore))) continue;
                if (!empty(Physics.OverlapBox(transform.TransformPoint(foot - outward * 0.8f + Vector3.up * 1.25f), new Vector3(0.45f, 0.8f, 0.45f), turn, ~0, QueryTriggerInteraction.Ignore))) continue;
                Ladders.Add(DungeonLadder.Create(transform, foot, site.Top + 1.15f, Mathf.Atan2(-outward.x, -outward.z) * Mathf.Rad2Deg));
                taken.Add(foot); WallLadders++; Physics.SyncTransforms();
            }
            if (WallLadders < 2) Debug.Log("[Forts] " + Plan.Source + ": only " + WallLadders + " wall ladder(s) found room");
        }
        // Straight curtain cells with the courtyard behind them (unlike WallSites, the field side may be a moat or a cliff).
        List<WallSite> LadderSites()
        {
            var sites = new List<WallSite>();
            System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
            System.Func<int, int, bool> wall = (x, z) => kind(x, z) >= 10 && kind(x, z) <= 13;
            System.Func<int, int, bool> low = (x, z) => kind(x, z) == 11 || kind(x, z) == 13;
            System.Func<int, int, bool> yard = (x, z) => { int k = kind(x, z); return k >= 0 && !(k >= 10 && k <= 13) && !(k >= 30 && k <= 43) && k != MoatCell && InsideWalls(Cell(x + 0.5f, 0, z + 0.5f)); };
            var gate = Plan.Buildings.FirstOrDefault(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            Vector3 gateAt = gate == null ? Courtyard : Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!wall(x, z)) continue;
                    foreach (var d in Steps)
                    {
                        if (!yard(x + d.x, z + d.y) || !wall(x + d.y, z + d.x) || !wall(x - d.y, z - d.x)) continue;   // courtyard behind, wall either side
                        var o = new Vector2Int(-d.x, -d.y); int t = 1;
                        while (t < 3 && wall(x + o.x * t, z + o.y * t) && low(x + o.x * t, z + o.y * t) == low(x, z)) t++;
                        var site = new WallSite { Cell = new Vector2Int(x, z), Out = o, Thick = t, Top = low(x, z) ? 3.5f : 6.0f };
                        Vector3 at = SiteCentre(site);
                        if (Vector3.Distance(at, gateAt) < 10 || Vector2.Distance(new Vector2(at.x, at.z), new Vector2(Plan.StairTop.x, Plan.StairTop.z)) < 5) continue;
                        sites.Add(site);
                    }
                }
            return sites;
        }
        // A ladder up the tower's inner face (else a side face) from the yard to the merlon tops; you step over onto the deck.
        // A face is used only if a person has clear standing room in front of it.
        void TowerLadder(Vector3 centre, FortBuilding tower, Vector3 outward, bool drum = false, bool gun = false)
        {
            Vector3 side = new Vector3(outward.z, 0, -outward.x);
            Physics.SyncTransforms();
            foreach (var face in gun ? new[] { side, -side } : new[] { -outward, side, -side })
            {
                float half = (Mathf.Abs(face.x) > 0 ? tower.Width : tower.Depth) * S / 2;
                Vector3 foot = centre + face * (half + (drum ? 0.2f : 0.05f));   // clear of a drum's string course
                // Never a ladder for attackers outside the curtain (0.9.0); open layouts fall back to faces turned to the middle.
                if (!InsideWalls(foot + face * 0.75f) && (inside.Length > 0 || Vector3.Dot(face, -centre.normalized) < 0.3f)) continue;
                Vector3 room = transform.TransformPoint(foot + face * 0.75f + Vector3.up * 1.25f);
                if (Physics.OverlapBox(room, new Vector3(0.45f, 0.8f, 0.45f), transform.rotation, ~0, QueryTriggerInteraction.Ignore).Length > 0) continue;
                Ladders.Add(DungeonLadder.Create(transform, foot, 7.15f, Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg));
                if (!drum) CutStringCourse(tower, centre, face);
                return;
            }
        }
        bool[] inside;
        // Courtyard cells: flood from the courtyard point through every cell that is not wall, tower, gate or keep.
        public bool InsideWalls(Vector3 local)
        {
            if (inside == null)
            {
                inside = new bool[Plan.Width * Plan.Depth];
                System.Func<int, bool> solid = i => { int k = Plan.Cells[i]; return (k >= 10 && k <= 13) || (k >= 30 && k <= 43); };
                var gates = Plan.Buildings.Where(g => g.Kind >= 40 && g.Kind <= 43 || g.Kind >= 30 && g.Kind <= 34).ToList();
                System.Func<int, int, bool> blocked = (x, z) => solid(z * Plan.Width + x) || gates.Any(g => x >= g.X && x < g.X + g.Width && z >= g.Z && z < g.Z + g.Depth);
                int sx = Mathf.FloorToInt((Courtyard.x + HalfX) / S), sz = Mathf.FloorToInt((Courtyard.z + HalfZ) / S);
                var open = new Queue<Vector2Int>(); open.Enqueue(new Vector2Int(sx, sz));
                while (open.Count > 0)
                {
                    var c = open.Dequeue();
                    if (c.x < 0 || c.y < 0 || c.x >= Plan.Width || c.y >= Plan.Depth) { inside = new bool[0]; break; }   // leaked: no curtain
                    int i = c.y * Plan.Width + c.x; if (inside[i] || blocked(c.x, c.y)) continue; inside[i] = true;
                    open.Enqueue(new Vector2Int(c.x + 1, c.y)); open.Enqueue(new Vector2Int(c.x - 1, c.y)); open.Enqueue(new Vector2Int(c.x, c.y + 1)); open.Enqueue(new Vector2Int(c.x, c.y - 1));
                }
            }
            int x0 = Mathf.FloorToInt((local.x + HalfX) / S), z0 = Mathf.FloorToInt((local.z + HalfZ) / S);
            return inside.Length > 0 && x0 >= 0 && z0 >= 0 && x0 < Plan.Width && z0 < Plan.Depth && inside[z0 * Plan.Width + x0];
        }
        readonly Dictionary<FortBuilding, GameObject> stringCourses = new Dictionary<FortBuilding, GameObject>();
        // The ladder climbs past the tower's string course: rebuild its lip as four face strips with a gap for the ladder
        // (0.6 m wide, centred on the face) so the rails never pass through the stone.
        void CutStringCourse(FortBuilding tower, Vector3 centre, Vector3 ladderFace)
        {
            GameObject course; if (!stringCourses.TryGetValue(tower, out course)) return;
            // Destroy is deferred and BatchStone gathers enabled renderers, so switch the whole course off first.
            course.GetComponent<Renderer>().enabled = false; course.GetComponent<Collider>().enabled = false; Destroy(course); stringCourses.Remove(tower);
            const float lip = 0.08f * 1.8f, inset = 0.1f, gap = 0.45f;   // lip past the masonry; strips reach 0.1 m into it
            float hx = tower.Width * S / 2, hz = tower.Depth * S / 2, thick = lip + inset;
            foreach (var face in new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back })
            {
                bool facesX = Mathf.Abs(face.x) > 0;
                float depth = facesX ? hx : hz, half = (facesX ? hz : hx) + lip;
                Vector3 mid = centre + face * (depth + (lip - inset) / 2) + Vector3.up * 5.6f, along = facesX ? Vector3.forward : Vector3.right;
                if (face != ladderFace) { Box("Tower string course", mid, facesX ? new Vector3(thick, 0.24f, 2 * half) : new Vector3(2 * half, 0.24f, thick), 1); continue; }
                float length = half - gap;
                foreach (float side in new[] { -1f, 1f })
                    Box("Tower string course", mid + along * side * (gap + length / 2), facesX ? new Vector3(thick, 0.24f, length) : new Vector3(length, 0.24f, thick), 1);
            }
        }
        // First visits (and saves from before ballistas) spawn crews; later visits re-link them by LoadID or leave the ballista unmanned.
        void LinkBallistaCrews(FortPopulation state)
        {
            if (Ballistas.Count == 0) return;
            if (state.BallistaCrew == null || state.BallistaCrew.Length != Ballistas.Count)
            {
                state.BallistaCrew = new ulong[Ballistas.Count];
                for (int i = 0; i < Ballistas.Count; i++)
                {
                    var ballista = Ballistas[i];
                    if (ballista.State.Unmanned) continue;
                    Vector3 seat = transform.InverseTransformPoint(ballista.transform.TransformPoint(new Vector3(0, 0, -ballista.SeatDistance)));
                    var go = GameObjectHelper.CreateEnemy(name + " ballista crew", CrewType(Holders), seat + Vector3.up, parent: transform);
                    var enemy = go.GetComponent<DaggerfallEnemy>(); enemy.LoadID = DaggerfallUnity.NextUID;
                    state.BallistaCrew[i] = enemy.LoadID; ballista.SetCrew(go.GetComponent<DaggerfallEntityBehaviour>());
                }
                return;
            }
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            for (int i = 0; i < Ballistas.Count; i++)
            {
                if (Ballistas[i].State.Unmanned) continue;
                var crew = live.FirstOrDefault(e => e.LoadID == state.BallistaCrew[i]);
                if (crew != null) Ballistas[i].SetCrew(crew.GetComponent<DaggerfallEntityBehaviour>()); else Ballistas[i].MarkUnmanned();
            }
        }
        public const string DeeGuid = "76557441-7025-402e-a145-e3e1a28a093d", ArenaGuid = "5db5f32e-ecce-4d69-9ef9-bffad80ecaec";
        // Orc keeps: Daggerfall Enemy Expansion's Goblin, else Arena in Daggerfall's Goblin, else the native Orc. Brigands: a melee Barbarian.
        public static MobileTypes CrewType(Holder holder)
        {
            if (holder == Holder.Brigands) return MobileTypes.Barbarian;
            if (Enabled(DeeGuid) && EnemyBasics.Enemies.Any(e => e.ID == 256)) return (MobileTypes)256;
            if (Enabled(ArenaGuid))
                foreach (var enemy in EnemyBasics.Enemies)
                    if (enemy.ID >= 768 && TextManager.Instance.GetLocalizedEnemyName(enemy.ID) == "Goblin") return (MobileTypes)enemy.ID;
            return MobileTypes.Orc;
        }
        static bool Enabled(string guid) { var mod = ModManager.Instance.GetModFromGUID(guid); return mod != null && mod.Enabled; }
    }
}
