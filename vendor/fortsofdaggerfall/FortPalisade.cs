using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // Fort Bodius's outer palisade (0.9.2, owner): a timber stockade round the moat with a gateway in the middle of each
    // side and a watch tower in each corner.
    //  - Stakes: pointed logs set in the ground, 5.4 m tall, with a plank wall walk on the inner side at 3.8 m (posts,
    //    knee braces, hand rail), reached by a ladder beside each gate.
    //  - Gateways: two heavy posts with a header beam, a lintel carrying the walk over the passage, and a two-leaf door
    //    that opens inwards. The leaves are native DFU locked doors (pick the lock in Steal mode, bash, or the Open spell);
    //    opening either leaf opens both, and an unlocked gate stays unlocked in saves.
    //  - Towers: stand inside each corner behind the stakes on four braced legs, with a floor where the walks come in,
    //    a parapeted platform at 7 m under a plank roof, a ladder up the face towards the fort, and a bandit archer on top.
    // Ground: DFU levels the location's ground about 64 m out from its middle; the palisade stays inside that.
    public partial class FortLevel
    {
        public const float PalisadeMargin = 15, StakeTop = 5.4f, WalkTop = 3.8f, WalkWidth = 1.5f, StakeRadius = 0.17f;
        public const float GateClear = 4.0f, GateHeight = 3.4f, TowerSize = 3.6f, TowerDeck = 7.0f;
        public const int PalisadeLock = 8;   // vanilla lock value: a 12% chance per blow to bash it open
        public float PalisadeX { get; private set; }
        public float PalisadeZ { get; private set; }
        public class PalisadeGate { public string Side; public Vector3 Centre, Inside; public DaggerfallActionDoor[] Leaves; public FortDoubleGate Pair; public DungeonLadder Ladder; }
        public readonly List<PalisadeGate> PalisadeGates = new List<PalisadeGate>();
        public readonly List<DungeonLadder> TowerLadders = new List<DungeonLadder>();
        public readonly List<Vector3> PalisadeArcherSpots = new List<Vector3>();
        public readonly List<Vector3> PalisadeFighterSpots = new List<Vector3>();
        // Where fast travel puts the player (the main gate's approach; outside the palisade at Bodius).
        public Vector3 TravelArrival;
        GameObject palisadeCollision;

        class WoodMesh
        {
            public readonly List<Vector3> V = new List<Vector3>(); public readonly List<Vector2> UV = new List<Vector2>(); public readonly List<int> T = new List<int>();
            public float Tile;
            // A box with Box()'s planar mapping, wound like Unity's cube (clockwise seen from outside).
            public void Box(Vector3 c, Vector3 size, Quaternion rotation)
            {
                foreach (var n in new[] { Vector3.up, Vector3.down, Vector3.left, Vector3.right, Vector3.forward, Vector3.back })
                {
                    Vector3 b = Mathf.Abs(n.y) > 0.5f ? Vector3.forward : Vector3.up, a = Vector3.Cross(n, b); int k = V.Count;
                    Vector3 wn = rotation * n;
                    foreach (var q in new[] { -a - b, -a + b, a + b, a - b })
                    {
                        Vector3 p = rotation * Vector3.Scale((n + q) * 0.5f, size); V.Add(c + p);
                        UV.Add(Mathf.Abs(wn.y) > 0.5f ? new Vector2(p.x / 2, p.z / Tile) : Mathf.Abs(wn.x) > 0.5f ? new Vector2(p.z / 2, p.y / Tile) : new Vector2(p.x / 2, p.y / Tile));
                    }
                    T.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                }
            }
            // A six-sided log from y0 to y1 with a pointed tip (FortTowers' Prism/Cone winding).
            // `turn` 0 puts a corner on the x axis (logs in a run along x touch), 30 on the z axis.
            public void Stake(Vector3 c, float radius, float y0, float y1, float tip, float phase, float turn)
            {
                Vector3 apex = new Vector3(c.x, y1 + tip, c.z); float u = phase;
                for (int i = 0; i < 6; i++)
                {
                    Vector3 p0 = Around(c, radius, i * 60 + turn, 0), p1 = Around(c, radius, (i + 1) * 60 + turn, 0);
                    float w = Vector3.Distance(p0, p1); int k = V.Count;
                    V.AddRange(new[] { p0 + Vector3.up * y0, p0 + Vector3.up * y1, p1 + Vector3.up * y1, p1 + Vector3.up * y0 });
                    UV.AddRange(new[] { new Vector2(u / 2, y0 / Tile), new Vector2(u / 2, y1 / Tile), new Vector2((u + w) / 2, y1 / Tile), new Vector2((u + w) / 2, y0 / Tile) });
                    T.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                    k = V.Count; V.AddRange(new[] { p0 + Vector3.up * y1, apex, p1 + Vector3.up * y1 });
                    UV.AddRange(new[] { new Vector2(u / 2, y1 / Tile), new Vector2((u + w / 2) / 2, (y1 + tip) / Tile), new Vector2((u + w) / 2, y1 / Tile) });
                    T.AddRange(new[] { k, k + 1, k + 2 }); u += w;
                }
            }
        }
        // An axis-aligned solid in fort space (all palisade collision lives on one object).
        void Solid(Vector3 centre, Vector3 size)
        {
            var c = palisadeCollision.AddComponent<BoxCollider>(); c.center = centre; c.size = size;
        }
        static uint Hash(int a, int b) { return (uint)(a * 73856093 ^ b * 19349663) * 2654435761u; }

        void BodiusPalisade() { BuildPalisade(PalisadeMargin, null, 0, 0); }
        // 0.20.0: also the timber (Roman-style) forts' curtain: the stake line at `margin` from the plan edge; `openSide` is
        // left open over [openAlong - openHalf, openAlong + openHalf] for a stone gatehouse (no timber gateway there).
        string paliOpenSide; float paliOpenAlong, paliOpenHalf, paliMargin = PalisadeMargin;
        void BuildPalisade(float margin, string openSide, float openAlong, float openHalf)
        {
            paliMargin = margin; paliOpenSide = openSide; paliOpenAlong = openAlong; paliOpenHalf = openHalf;
            PalisadeX = HalfX + margin; PalisadeZ = HalfZ + margin;
            palisadeCollision = new GameObject("Palisade collision"); palisadeCollision.transform.SetParent(transform, false);
            // Each side: its middle on the stake line, the direction along it and the direction into the fort.
            var sides = new[] {
                new { Name = "north", Mid = new Vector3(0, 0, PalisadeZ), Along = Vector3.right, In = Vector3.back, Half = PalisadeX },
                new { Name = "south", Mid = new Vector3(0, 0, -PalisadeZ), Along = Vector3.right, In = Vector3.forward, Half = PalisadeX },
                new { Name = "east", Mid = new Vector3(PalisadeX, 0, 0), Along = Vector3.forward, In = Vector3.left, Half = PalisadeZ },
                new { Name = "west", Mid = new Vector3(-PalisadeX, 0, 0), Along = Vector3.forward, In = Vector3.right, Half = PalisadeZ } };
            int sideIndex = 0;
            foreach (var s in sides)
            {
                var wood = new WoodMesh { Tile = VerticalTile(2) };
                bool alongX = Mathf.Abs(s.Along.x) > 0.5f;
                System.Func<float, float, float, Vector3> at = (along, inward, y) => s.Mid + s.Along * along + s.In * inward + Vector3.up * y;
                System.Func<float, float, float, Vector3> run = (length, height, depth) => alongX ? new Vector3(length, height, depth) : new Vector3(depth, height, length);
                var turn = Quaternion.LookRotation(s.In);
                if (s.Name == paliOpenSide) { OpenPalisadeSide(wood, at, run, alongX, s.Half, sideIndex); MeshObject("Palisade " + s.Name + " stakes", wood.V, wood.UV, wood.T, 2, false); sideIndex++; continue; }
                // Stakes, touching, from corner to corner; the gate posts take their place either side of the passage, and
                // over the passage they stand on the lintel.
                float pitch = StakeRadius * 2; int count = Mathf.FloorToInt(s.Half * 2 / pitch);
                for (int i = 0; i <= count; i++)
                {
                    float along = -s.Half + i * pitch, a = Mathf.Abs(along); uint h = Hash(sideIndex, i);
                    if (a > GateClear / 2 - StakeRadius && a < GateClear / 2 + 0.5f + StakeRadius) continue;
                    float top = StakeTop + ((int)(h % 7) - 3) * 0.07f, tip = 0.38f + (h >> 8) % 5 * 0.03f;
                    wood.Stake(at(along, 0, 0), StakeRadius, a < GateClear / 2 ? GateHeight + 0.2f : -0.5f, top, tip, (h >> 12) % 9 * 0.11f, alongX ? 0 : 30);
                }
                foreach (float sign in new[] { -1f, 1f })   // closing stakes hard against each gate post, outside and over the passage
                {
                    wood.Stake(at(sign * (GateClear / 2 + 0.5f + StakeRadius), 0, 0), StakeRadius, -0.5f, StakeTop, 0.44f, 0.3f, alongX ? 0 : 30);
                    wood.Stake(at(sign * (GateClear / 2 - StakeRadius), 0, 0), StakeRadius, GateHeight + 0.2f, StakeTop - 0.1f, 0.41f, 0.6f, alongX ? 0 : 30);
                }
                foreach (float sign in new[] { -1f, 1f })   // the stockade's solid face either side of the gate
                {
                    float from = GateClear / 2, to = s.Half + StakeRadius;
                    Solid(at(sign * (from + to) / 2, 0, StakeTop / 2 - 0.25f), run(to - from, StakeTop + 0.5f, StakeRadius * 2));
                }
                Solid(at(0, 0, (GateHeight + StakeTop) / 2), run(GateClear, StakeTop - GateHeight, StakeRadius * 2));

                // The wall walk from tower to tower, carried over the gate passage by the lintel and an inner beam.
                float reach = s.Half - StakeRadius - TowerSize, inner = StakeRadius + WalkWidth;
                Vector3 deck = at(0, StakeRadius + WalkWidth / 2, WalkTop - 0.06f);
                wood.Box(deck, run(reach * 2, 0.12f, WalkWidth), Quaternion.identity); Solid(deck, run(reach * 2, 0.12f, WalkWidth));
                wood.Box(at(0, inner - 0.11f, WalkTop - 0.24f), run(reach * 2, 0.22f, 0.22f), Quaternion.identity);   // stringer under the inner edge
                // Posts every 2.4 m or less, the first ones beside the passage. The bay east/north of the gate holds the ladder
                // and has no rail.
                float firstPost = GateClear / 2 + 0.6f; int bays = Mathf.CeilToInt((reach - firstPost) / 2.4f); float bay = (reach - firstPost) / bays;
                for (int i = 0; i <= bays; i++)
                    foreach (float sign in new[] { -1f, 1f })
                    {
                        float along = sign * (firstPost + i * bay); Vector3 foot = at(along, inner - 0.11f, 0);
                        float tall = WalkTop + 1.05f + 0.5f;
                        wood.Box(foot + Vector3.up * (tall / 2 - 0.5f), new Vector3(0.22f, tall, 0.22f), Quaternion.identity);
                        Solid(foot + Vector3.up * (WalkTop - 0.2f) / 2, new Vector3(0.22f, WalkTop - 0.2f, 0.22f));
                        // Knee brace from the post up under the deck to the stakes.
                        Vector3 low = at(along, inner - 0.2f, WalkTop - 1.25f), high = at(along, StakeRadius + 0.12f, WalkTop - 0.3f);
                        wood.Box((low + high) / 2, new Vector3(0.12f, 0.12f, Vector3.Distance(low, high)), Quaternion.LookRotation(high - low));
                    }
                float ladderAlong = firstPost + bay / 2;
                foreach (var span in new[] { new[] { -reach, firstPost }, new[] { firstPost + bay, reach } })
                {
                    float m = (span[0] + span[1]) / 2, len = span[1] - span[0];
                    foreach (float y in new[] { WalkTop + 0.5f, WalkTop + 1.0f }) wood.Box(at(m, inner - 0.11f, y), run(len, 0.1f, 0.12f), Quaternion.identity);
                    Solid(at(m, inner - 0.11f, WalkTop + 0.55f), run(len, 1.1f, 0.12f));
                }
                // The gateway: posts, header beam with braces, the lintel under the walk, and the two leaves.
                foreach (float sign in new[] { -1f, 1f })
                {
                    Box("Palisade gate post", at(sign * (GateClear / 2 + 0.25f), 0, 2.95f), new Vector3(0.5f, 6.9f, 0.5f), 2);
                    Vector3 b0 = at(sign * (GateClear / 2 - 0.05f), 0, 5.2f), b1 = at(sign * (GateClear / 2 - 0.85f), 0, 6.15f);
                    Box("Palisade gate brace", (b0 + b1) / 2, new Vector3(0.18f, 0.18f, Vector3.Distance(b0, b1)), 2, null, Quaternion.LookRotation(b1 - b0)).GetComponent<Collider>().enabled = false;
                }
                Box("Palisade gate header", at(0, 0, 6.3f), run(GateClear + 1.6f, 0.36f, 0.4f), 2);
                Box("Palisade gate lintel", at(0, 0, GateHeight + 0.2f), run(GateClear, 0.4f, 0.4f), 2);
                Box("Palisade gate inner beam", at(0, inner - 0.11f, WalkTop - 0.24f), run(GateClear + 1.6f, 0.3f, 0.24f), 2);
                var gate = new PalisadeGate { Side = s.Name, Centre = s.Mid, Inside = s.In };
                gate.Leaves = new[] { GateLeaf(s.Name, at(-GateClear / 2, 0, 0), turn, s.Along, 1), GateLeaf(s.Name, at(GateClear / 2, 0, 0), turn, s.Along, -1) };
                var flag = new GameObject("Palisade " + s.Name + " gate lock"); flag.transform.SetParent(transform, false);
                gate.Pair = gameObject.AddComponent<FortDoubleGate>(); gate.Pair.Leaves = gate.Leaves;
                gate.Pair.Unlocked = Session.AddTrigger(flag, "palisade-" + s.Name + "-unlocked", true, () => { });
                // A ladder from the ground up to the walk, in the bay beside the gate.
                gate.Ladder = DungeonLadder.Create(transform, at(ladderAlong, inner + 0.05f, 0), WalkTop + 1.15f, Mathf.Atan2(s.In.x, s.In.z) * Mathf.Rad2Deg);
                PalisadeGates.Add(gate);
                if (s.Name != "south") PalisadeFighterSpots.Add(at(s.Name == "north" ? 5 : 12, paliMargin / 2, 0.06f));
                MeshObject("Palisade " + s.Name + " stakes", wood.V, wood.UV, wood.T, 2, false);
                sideIndex++;
            }
            foreach (float sx in new[] { -1f, 1f }) foreach (float sz in new[] { -1f, 1f }) WatchTower(sx, sz);
            // Fast travel arrives outside the main gateway, facing it.
            Vector3 dir = Arrival - Courtyard; dir.y = 0; dir.Normalize();
            TravelArrival = Mathf.Abs(dir.z) > 0.5f ? new Vector3(Arrival.x, 0, Mathf.Sign(dir.z) * (PalisadeZ + 5)) : new Vector3(Mathf.Sign(dir.x) * (PalisadeX + 5), 0, Arrival.z);
        }
        // A side with no timber gateway: stakes and wall walk on both sides of the gap a stone gatehouse fills.
        void OpenPalisadeSide(WoodMesh wood, System.Func<float, float, float, Vector3> at, System.Func<float, float, float, Vector3> run, bool alongX, float half, int sideIndex)
        {
            float pitch = StakeRadius * 2; int count = Mathf.FloorToInt(half * 2 / pitch);
            float g0 = paliOpenAlong - paliOpenHalf, g1 = paliOpenAlong + paliOpenHalf;
            for (int i = 0; i <= count; i++)
            {
                float along = -half + i * pitch; if (along > g0 - StakeRadius && along < g1 + StakeRadius) continue;
                uint h = Hash(sideIndex, i);
                wood.Stake(at(along, 0, 0), StakeRadius, -0.5f, StakeTop + ((int)(h % 7) - 3) * 0.07f, 0.38f + (h >> 8) % 5 * 0.03f, (h >> 12) % 9 * 0.11f, alongX ? 0 : 30);
            }
            float reach = half - StakeRadius - TowerSize, inner = StakeRadius + WalkWidth;
            foreach (var span in new[] { new[] { -half, g0 }, new[] { g1, half } })
            {
                float m = (span[0] + span[1]) / 2, len = span[1] - span[0];
                Solid(at(m, 0, StakeTop / 2 - 0.25f), run(len, StakeTop + 0.5f, StakeRadius * 2));
                float d0 = Mathf.Max(span[0], -reach), d1 = Mathf.Min(span[1], reach); if (d1 - d0 < 1) continue;
                float dm = (d0 + d1) / 2, dl = d1 - d0; Vector3 deck = at(dm, StakeRadius + WalkWidth / 2, WalkTop - 0.06f);
                wood.Box(deck, run(dl, 0.12f, WalkWidth), Quaternion.identity); Solid(deck, run(dl, 0.12f, WalkWidth));
                wood.Box(at(dm, inner - 0.11f, WalkTop - 0.24f), run(dl, 0.22f, 0.22f), Quaternion.identity);
                int bays = Mathf.Max(1, Mathf.CeilToInt(dl / 2.4f));
                for (int i = 0; i <= bays; i++)
                {
                    Vector3 foot = at(d0 + i * dl / bays, inner - 0.11f, 0); float tall = WalkTop + 1.05f + 0.5f;
                    wood.Box(foot + Vector3.up * (tall / 2 - 0.5f), new Vector3(0.22f, tall, 0.22f), Quaternion.identity);
                    Solid(foot + Vector3.up * (WalkTop - 0.2f) / 2, new Vector3(0.22f, WalkTop - 0.2f, 0.22f));
                }
                foreach (float y in new[] { WalkTop + 0.5f, WalkTop + 1.0f }) wood.Box(at(dm, inner - 0.11f, y), run(dl, 0.1f, 0.12f), Quaternion.identity);
                Solid(at(dm, inner - 0.11f, WalkTop + 0.55f), run(dl, 1.1f, 0.12f));
            }
        }
        // One leaf of a gateway: a native locked door hinged at `hinge`, running from it towards +along (across 1) or -along.
        DaggerfallActionDoor GateLeaf(string side, Vector3 hinge, Quaternion turn, Vector3 along, float across)
        {
            float width = GateClear / 2 - 0.02f;
            var root = new GameObject("Palisade " + side + " gate leaf"); root.transform.SetParent(transform, false);
            root.transform.localPosition = hinge; root.transform.localRotation = turn; movingGeometry.Add(root.transform);
            // Leaf frame: +z points into the fort; the leaf runs along local x * dir.
            float dir = across * Mathf.Sign(Vector3.Dot(turn * Vector3.right, along));
            for (int i = 0; i < 10; i++)
            {
                float x = dir * (width / 20 + i * width / 10), tall = GateHeight - 0.04f - (i * 7 % 3) * 0.05f;
                Box("Gate plank", new Vector3(x, tall / 2, 0), new Vector3(width / 10 - 0.015f, tall, 0.08f), 2, root.transform).GetComponent<Collider>().enabled = false;
            }
            foreach (float y in new[] { 0.45f, GateHeight / 2, GateHeight - 0.45f })
                Box("Gate batten", new Vector3(dir * width / 2, y, 0.07f), new Vector3(width - 0.1f, 0.2f, 0.07f), 2, root.transform).GetComponent<Collider>().enabled = false;
            foreach (float y0 in new[] { 0.45f, GateHeight / 2 })   // diagonal braces between the battens, rising from the hinge side
            {
                Vector3 a = new Vector3(dir * 0.15f, y0, 0.07f), b = new Vector3(dir * (width - 0.15f), y0 + GateHeight / 2 - 0.45f, 0.07f);
                Box("Gate brace", (a + b) / 2, new Vector3(0.16f, 0.07f, Vector3.Distance(a, b)), 2, root.transform, Quaternion.LookRotation(b - a)).GetComponent<Collider>().enabled = false;
            }
            foreach (float y in new[] { 0.6f, GateHeight - 0.6f })   // iron strap hinges on the outer face
                Box("Gate strap", new Vector3(dir * 0.5f, y, -0.06f), new Vector3(1.0f, 0.1f, 0.03f), 4, root.transform).GetComponent<Collider>().enabled = false;
            Box("Gate ring", new Vector3(dir * (width - 0.25f), 1.3f, -0.07f), new Vector3(0.14f, 0.14f, 0.04f), 4, root.transform).GetComponent<Collider>().enabled = false;
            var hit = root.AddComponent<BoxCollider>(); hit.center = new Vector3(dir * width / 2, GateHeight / 2, 0.02f); hit.size = new Vector3(width, GateHeight, 0.2f);
            root.AddComponent<DaggerfallAudioSource>();
            var door = root.AddComponent<DaggerfallActionDoor>();
            door.StartingLockValue = PalisadeLock; door.SetDungeonDoorSounds();
            door.OpenAngle = -90 * dir;   // swing into the fort
            door.OpenDuration = 2.2f;
            return door;
        }
        // A corner watch tower inside the stakes (after the owner's reference: braced log legs, a parapeted platform, a roof).
        void WatchTower(float sx, float sz)
        {
            float half = TowerSize / 2; Vector3 c = new Vector3(sx * (PalisadeX - StakeRadius - half), 0, sz * (PalisadeZ - StakeRadius - half));
            string name = "Palisade tower " + (sz > 0 ? "north" : "south") + (sx > 0 ? "east" : "west");
            var parent = new GameObject(name).transform; parent.SetParent(transform, false);
            float leg = half - 0.15f;
            foreach (float dx in new[] { -1f, 1f }) foreach (float dz in new[] { -1f, 1f })
                {
                    Box(name + " leg", c + new Vector3(dx * leg, (TowerDeck - 0.5f) / 2, dz * leg), new Vector3(0.3f, TowerDeck + 0.5f, 0.3f), 2, parent);
                    Box(name + " roof post", c + new Vector3(dx * (half - 0.12f), TowerDeck + 1.25f, dz * (half - 0.12f)), new Vector3(0.18f, 2.5f, 0.18f), 2, parent);
                }
            // Ring beams on all four faces, X braces in the lower stage only: above the walk floor the walks come in on two sides.
            foreach (var face in new[] { Vector3.left, Vector3.right, Vector3.forward, Vector3.back })
            {
                Vector3 side = Vector3.Cross(Vector3.up, face); bool x = Mathf.Abs(face.x) > 0.5f;
                foreach (float y in new[] { 0.35f, 1.95f, WalkTop - 0.2f, TowerDeck - 0.2f })
                    Box(name + " ring beam", c + face * leg + Vector3.up * y, x ? new Vector3(0.2f, 0.2f, TowerSize) : new Vector3(TowerSize, 0.2f, 0.2f), 2, parent)
                        .GetComponent<Collider>().enabled = false;
                foreach (float k in new[] { -1f, 1f })
                    foreach (var band in new[] { new[] { 0.35f, 1.95f }, new[] { 1.95f, WalkTop - 0.2f } })
                    {
                        Vector3 a = c + face * leg + side * (k * leg) + Vector3.up * band[0], b = c + face * leg - side * (k * leg) + Vector3.up * band[1];
                        Box(name + " brace", (a + b) / 2, new Vector3(0.12f, 0.12f, Vector3.Distance(a, b)), 2, parent, Quaternion.LookRotation(b - a)).GetComponent<Collider>().enabled = false;
                    }
            }
            Box(name + " walk floor", c + Vector3.up * (WalkTop - 0.06f), new Vector3(TowerSize, 0.12f, TowerSize), 2, parent);
            Box(name + " platform", c + Vector3.up * (TowerDeck - 0.07f), new Vector3(TowerSize, 0.14f, TowerSize), 2, parent);
            // The ladder climbs the face towards the fort (along x), clear of the walk that comes in on that face.
            Vector3 n = new Vector3(-sx, 0, 0); float ladderZ = c.z - sz * 0.85f;
            TowerLadders.Add(DungeonLadder.Create(transform, new Vector3(c.x + n.x * (half + 0.05f), 0, ladderZ), TowerDeck + 1.15f, Mathf.Atan2(n.x, n.z) * Mathf.Rad2Deg));
            // Low firing openings let DFU's chest-height arrow casts clear the parapet.
            foreach (var face in new[] { Vector3.left, Vector3.right, Vector3.forward, Vector3.back })
            {
                Vector3 along = Vector3.Cross(Vector3.up, face);
                Vector3 edge = c + face * (half - 0.04f) + Vector3.up * TowerDeck;
                float ladderGap = Vector3.Dot(new Vector3(0, 0, ladderZ - c.z), along);
                foreach (var span in new[] { new Vector2(-half, -0.9f), new Vector2(-0.9f, 0.9f), new Vector2(0.9f, half) })
                {
                    float height = span.x < 0 && span.y > 0 ? 0.35f : 1.1f;
                    var sections = face == n
                        ? new[] { new Vector2(span.x, Mathf.Min(span.y, ladderGap - 0.45f)), new Vector2(Mathf.Max(span.x, ladderGap + 0.45f), span.y) }
                        : new[] { span };
                    foreach (var section in sections)
                        if (section.y - section.x > 0.05f)
                            Box(name + " parapet", edge + along * ((section.x + section.y) / 2) + Vector3.up * (height / 2),
                                new Vector3(section.y - section.x, height, 0.08f), 2, parent, Quaternion.LookRotation(face));
                }
            }
            // A low plank roof, a pyramid over the posts with a little overhang (both faces, so it reads from below too).
            var roof = new WoodMesh { Tile = VerticalTile(2) };
            float eave = TowerDeck + 2.5f, apex = eave + 1.4f, r = half + 0.35f; Vector3 top = c + Vector3.up * apex;
            Vector3[] corners = { c + new Vector3(-r, eave, -r), c + new Vector3(-r, eave, r), c + new Vector3(r, eave, r), c + new Vector3(r, eave, -r) };
            for (int i = 0; i < 4; i++)
            {
                Vector3 p0 = corners[i], p1 = corners[(i + 1) % 4]; int k = roof.V.Count; float w = Vector3.Distance(p0, p1), slant = Vector3.Distance((p0 + p1) / 2, top);
                roof.V.AddRange(new[] { p0, top, p1, p0, top, p1 });
                roof.UV.AddRange(new[] { new Vector2(0, 0), new Vector2(w / 4, slant / roof.Tile), new Vector2(w / 2, 0), new Vector2(0, 0), new Vector2(w / 4, slant / roof.Tile), new Vector2(w / 2, 0) });
                roof.T.AddRange(new[] { k + 2, k + 1, k, k + 3, k + 4, k + 5 });
            }
            MeshObject(name + " roof", roof.V, roof.UV, roof.T, 2, false).transform.SetParent(parent, true);
            PalisadeArcherSpots.Add(c + Vector3.up * TowerDeck);
        }

        void LinkBodiusGarrison(FortPopulation state)
        {
            if (!state.PalisadeFighters)
            {
                foreach (var spot in PalisadeFighterSpots) Enemy(MobileTypes.Barbarian, spot);
                state.PalisadeFighters = true;
            }

            var team = EnemyBasics.Enemies.First(e => e.ID == (int)Plan.Enemies[0].Type).Team;
            var jailer = Plan.Enemies.First(e => e.Type == MobileTypes.Warrior).Position;
            foreach (var enemy in GetComponentsInChildren<DaggerfallEnemy>())
            {
                var entity = (EnemyEntity)enemy.GetComponent<DaggerfallEntityBehaviour>().Entity;
                entity.Team = team;
                if (entity.MobileEnemy.ID != (int)MobileTypes.Warrior) continue;
                var local = transform.InverseTransformPoint(enemy.transform.position);
                var controller = enemy.GetComponent<CharacterController>();
                // Older saves can still have the jailer inside one of the four ground-floor cages.
                if (CageSpots.Take(4).Any(c => Mathf.Abs(local.x - (c.Floor.x - 0.2f)) < 1.45f + controller.radius &&
                    Mathf.Abs(local.z - c.Floor.z) < 1.6f + controller.radius && local.y > c.Floor.y && local.y < c.Floor.y + 2.55f))
                {
                    enemy.transform.position = transform.TransformPoint(jailer + Vector3.up);
                    GameObjectHelper.AlignControllerToGround(controller);
                }
            }
            StartCoroutine(KeepGarrisonFromOpeningPalisade());
        }

        IEnumerator KeepGarrisonFromOpeningPalisade()
        {
            yield return null; // EnemySenses.Start installs the native sight callback.
            var gates = new HashSet<DaggerfallActionDoor>(PalisadeGates.SelectMany(g => g.Leaves));
            foreach (var senses in GetComponentsInChildren<EnemySenses>())
            {
                var see = senses.CanSeeTargetHandler;
                if (see == null) continue;
                senses.CanSeeTargetHandler = target =>
                {
                    bool visible = see(target);
                    // The motor uses this reference for both opening and bashing.
                    if (gates.Contains(senses.LastKnownDoor)) senses.LastKnownDoor = null;
                    return visible;
                };
            }
        }
    }

    // The two leaves of a palisade gate act as one door: opening or closing either moves the other, a lock picked, bashed or
    // opened by spell on one is gone from both, and the gate stays unlocked once it has been (saved in the fort's session).
    public class FortDoubleGate : MonoBehaviour
    {
        public DaggerfallActionDoor[] Leaves;
        public DungeonTrigger Unlocked;
        ActionState[] last;
        void Update()
        {
            if (Leaves == null || Leaves.Any(l => l == null)) return;
            if (last == null) last = Leaves.Select(l => l.CurrentState).ToArray();
            if (Unlocked != null && !Unlocked.Used && Leaves.Any(l => !l.IsLocked)) Unlocked.TryActivate();
            if (Unlocked != null && Unlocked.Used) foreach (var l in Leaves) if (l.IsLocked) l.CurrentLockValue = 0;
            for (int i = 0; i < Leaves.Length; i++)
            {
                var other = Leaves[1 - i]; var now = Leaves[i].CurrentState;
                if (now == last[i]) continue;
                if (now == ActionState.PlayingForward && other.IsClosed) other.SetOpen(true, false, true);
                if (now == ActionState.PlayingReverse && other.IsOpen) other.SetOpen(false);
            }
            for (int i = 0; i < Leaves.Length; i++) last[i] = Leaves[i].CurrentState;
        }
    }
}
