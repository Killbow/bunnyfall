using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner 2026-11-20, Skyrim stronghold references): orc holds rebuilt from scratch, not on a stone fort's keep.
    //  - Longhouse: a croissant in plan, its door in the middle of the inner curve facing the court. The roof sweeps from a tall
    //    facade on the inner curve over a ridge and down to a low log wall on the outer curve, highest in the middle and falling to
    //    the horns. Inside: one storey (owner round 4), the warchief's throne against the back facing the door. Small round
    //    windows in the facade, a stone footing, a spar up the face, the door framed by two tusks.
    //  - Palisade: shorter than the stone curtain (4 m), thick log trunks with pale tips, a broad 2.2 m walkway behind them on
    //    posts, timber stairs up from the yard; unbroken but for the gate (the longhouse is kept clear of it), no paved paths; the
    //    gate is a gap between two timber gate towers, a walkway bridge over it.
    //  - Court: a timber guard tower with a ladder and an orc lookout, a great bonfire in the middle (the yard's small fire pit
    //    goes), then the old yard (offering slab, dummies, target, forge, huts).
    // People, chests and dressing from the old keep floors and walls come down into the longhouse or the yard; no human archers.
    public partial class FortLevel
    {
        public int OrcTrunks { get; private set; }
        public int OrcWalkways { get; private set; }
        public GameObject OrcBonfire { get; private set; }
        public GameObject OrcGuardTower { get; private set; }
        public readonly List<Vector3> OrcLookoutSpots = new List<Vector3>();
        public Vector3 LonghouseCentre { get; private set; }   // the crescent's centre of curvature, in front of the door
        public float LonghouseInner { get; private set; }
        public float LonghouseOuter { get; private set; }
        public float LonghouseSpan { get; private set; }   // half the crescent's angle, degrees
        public Vector3 LonghouseFront { get; private set; }   // unit vector from the door out to the court
        const float OrcWalkHeight = 2.5f, OrcTrunkHeight = 4.0f, OrcFirstFloor = 3.3f;

        Material orcLog, orcPale, orcShingle, orcStone, orcHide, orcDark;
        void OrcMaterials()
        {
            if (orcLog != null) return;
            orcLog = Tinted(2, new Color(0.42f, 0.32f, 0.24f)); orcPale = Ivory(); orcShingle = new Material(Shader.Find("Daggerfall/Default")) { mainTexture = DungeonArt.Vanilla(169, 3), color = new Color(1f, 0.96f, 0.88f) }; owned.Add(orcShingle);   // tan scaled shingles (169/3), like the references' cladding
            orcStone = Tinted(0, new Color(0.55f, 0.54f, 0.52f)); orcDark = Tinted(6, new Color(0.12f, 0.1f, 0.09f));
            orcHide = DungeonArt.Material(DungeonArt.Burlap()); owned.Add(orcHide); orcHide.color = new Color(0.72f, 0.58f, 0.44f);
        }

        // --- crescent geometry ---------------------------------------------------------------------------------------------------
        float OrcRoofPeak(float a) { float t = Mathf.Clamp01(Mathf.Abs(a) / LonghouseSpan); return 2.7f + 6.6f * Mathf.Pow(Mathf.Max(0f, Mathf.Cos(t * Mathf.PI / 2)), 0.7f); }   // cos(pi/2) rounds below zero: no NaN
        float OrcFacadeTop(float a) { return 0.82f * OrcRoofPeak(a); }
        // Roof height at radius r (inner facade top, up to the ridge a third of the way back, down to the eave on the outer wall).
        float OrcRoofAt(float a, float r)
        {
            float ri = LonghouseInner, ro = LonghouseOuter, rm = ri + (ro - ri) * 0.32f, peak = OrcRoofPeak(a);
            if (r <= rm) return Mathf.Lerp(OrcFacadeTop(a), peak, Mathf.Sin((r - ri) / (rm - ri) * Mathf.PI / 2));
            float t = (r - rm) / (ro - rm); return peak - (peak - 1.3f) * Mathf.Pow(t, 1.7f);
        }
        Vector3 OrcAt(float a, float r, float y) { return LonghouseCentre + Quaternion.Euler(0, a, 0) * (-LonghouseFront) * r + Vector3.up * y; }
        bool InLonghouse(Vector3 local, float margin)
        {
            Vector3 d = local - LonghouseCentre; d.y = 0; if (LonghouseOuter <= 0) return false;
            float r = d.magnitude, a = Vector3.SignedAngle(-LonghouseFront, d, Vector3.up);
            return r > LonghouseInner - margin && r < LonghouseOuter + margin && Mathf.Abs(a) < LonghouseSpan + Mathf.Rad2Deg * margin / Mathf.Max(1, r);
        }

        void OrcPlan()
        {
            var keep = KeepBuilding;
            Vector3 kc = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f); float w = keep.Width * S, d = keep.Depth * S;
            var gate = Plan.Buildings.First(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            Vector3 gc = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f), toGate = gc - kc; toGate.y = 0;
            LonghouseFront = Mathf.Abs(toGate.x) > Mathf.Abs(toGate.z) ? new Vector3(Mathf.Sign(toGate.x), 0, 0) : new Vector3(0, 0, Mathf.Sign(toGate.z));
            float half = Mathf.Abs(LonghouseFront.x) > 0 ? d / 2 : w / 2, deep = Mathf.Abs(LonghouseFront.x) > 0 ? w : d;
            LonghouseSpan = 68;
            LonghouseOuter = Mathf.Min((half + 1.2f) / Mathf.Sin(LonghouseSpan * Mathf.Deg2Rad), deep - 1.0f);
            LonghouseInner = LonghouseOuter - 7.2f;
            Vector3 back = kc - LonghouseFront * (deep / 2 - 1.0f);   // the outer curve's middle, a metre in from the keep's back
            LonghouseCentre = back + LonghouseFront * LonghouseOuter;
            // The palisade never meets the longhouse (owner: no gaps): pull the outer curve in until every wall cell is 2.4 m clear.
            for (int guard = 0; guard < 20 && LonghouseInner > 3.5f; guard++)
            {
                bool hit = false;
                for (int i = 0; i < Plan.Cells.Length && !hit; i++)
                {
                    int k = Plan.Cells[i]; if (!((k >= 10 && k <= 13) || (k >= 30 && k <= 34))) continue;
                    hit = InLonghouse(Cell(i % Plan.Width + 0.5f, 0, i / Plan.Width + 0.5f), 2.4f);
                }
                if (!hit) break;
                LonghouseOuter -= 0.5f; LonghouseInner -= 0.5f;
            }
            // Chests and people of the keep and walls: into the longhouse hall or the yard.
            System.Func<Vector3, bool> inKeep = p => Mathf.Abs(p.x - kc.x) < w / 2 && Mathf.Abs(p.z - kc.z) < d / 2;
            int slot = 0;
            System.Func<Vector3, Vector3> settle = p =>
            {
                float a = (slot++ % 5 - 2) * 16 + 8;   // along the hall, clear of the throne's middle (owner round 4: one storey)
                if (inKeep(p) || p.y > 4.5f) return OrcAt(a, LonghouseInner + 3.0f, 0.1f);
                p.y = 0.1f; return p;
            };
            foreach (var e in Plan.Enemies) if (e.Position.y > 0.5f || inKeep(e.Position)) e.Position = settle(e.Position);
            foreach (var c in Plan.Chests) if (c.Position.y > 0.5f || inKeep(c.Position)) c.Position = settle(c.Position);
            if (Plan.Decorations != null) Plan.Decorations = Plan.Decorations.Where(dd => dd.Position.y < 0.5f && !inKeep(dd.Position)).ToArray();
            Plan.Paths = new FortPath[0];   // owner: no paved paths in an orc hold
        }

        void OrcStructures()
        {
            OrcMaterials();
            Longhouse = new GameObject("Orc longhouse"); Longhouse.transform.SetParent(transform, false);
            OrcLonghouse();
            foreach (var b in Plan.Buildings.Where(b => b.Kind >= 40 && b.Kind <= 43)) OrcGate(b, b.Step == Plan.MainGateStep);
            OrcPalisade();
            KeepFoot = OrcAt(0, LonghouseInner + 0.8f, 0); KeepTop = OrcAt(0, LonghouseInner + 1.8f, 0.06f);
            Physics.SyncTransforms();
        }

        GameObject OrcPiece(string name, Vector3 c, Vector3 size, Material m) { return Piece(name, c, size, 2, Quaternion.identity, true, m, null); }
        GameObject OrcPiece(string name, Vector3 c, Vector3 size, Material m, Quaternion rotation, bool solid = true, Transform parent = null)
        { return Piece(name, c, size, 2, rotation, solid, m, parent); }
        GameObject OrcLogPost(string name, Vector3 foot, float radius, float height, Material m, bool solid)
        {
            var go = Prism(name, new Vector3(foot.x, 0, foot.z), radius, 7, 0, foot.y, foot.y + height, 2, true); go.GetComponent<Renderer>().sharedMaterial = m;
            if (!solid) { var c = go.GetComponent<Collider>(); if (c != null) Destroy(c); }
            Batch200Pieces.Add(go); return go;
        }

        // --- the longhouse -------------------------------------------------------------------------------------------------------
        void OrcLonghouse()
        {
            var root = Longhouse.transform; float ri = LonghouseInner, ro = LonghouseOuter, span = LonghouseSpan;
            const int N = 24, M = 12; float doorHalf = Mathf.Rad2Deg * 1.25f / ri, doorTop = 3.0f;
            // Roof: a grid over (angle, radius), drawn both sides (shingles out, the same in), with collision.
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var tris = new List<int>();
            for (int i = 0; i <= N; i++)
                for (int j = 0; j <= M; j++)
                {
                    float a = -span + 2 * span * i / N, r = ri + (ro - ri) * j / M;
                    v.Add(OrcAt(a, r, OrcRoofAt(a, r))); uv.Add(new Vector2(a * Mathf.Deg2Rad * r / 2.2f, r / 1.6f));
                }
            for (int i = 0; i < N; i++)
                for (int j = 0; j < M; j++)
                {
                    int k = i * (M + 1) + j, k2 = k + M + 1;
                    tris.AddRange(new[] { k, k + 1, k2 + 1, k, k2 + 1, k2 });     // one side
                    tris.AddRange(new[] { k, k2 + 1, k + 1, k, k2, k2 + 1 });     // the other (the ceiling seen from inside)
                }
            var roof = MeshObject("Orc longhouse roof", v, uv, tris, 9, true); roof.GetComponent<Renderer>().sharedMaterial = orcShingle; roof.transform.SetParent(root, true); Batch200Pieces.Add(roof);
            // Inner facade: stone footing, then a shingle-clad wall to the roof edge, broken by the door; small round windows.
            var cuts = new List<float> { -span, -doorHalf, doorHalf, span };
            for (int i = 0; i < N; i++) { float a = -span + 2 * span * i / N; if (Mathf.Abs(a) > doorHalf) cuts.Add(a); }
            cuts = cuts.Distinct().OrderBy(a => a).ToList();
            for (int i = 0; i + 1 < cuts.Count; i++)
            {
                float a0 = cuts[i], a1 = cuts[i + 1], am = (a0 + a1) / 2; bool door = Mathf.Abs(am) < doorHalf;
                Vector3 p0 = OrcAt(a0, ri, 0), p1 = OrcAt(a1, ri, 0), mid = (p0 + p1) / 2, along = p1 - p0; float top = Mathf.Min(OrcFacadeTop(a0), OrcFacadeTop(a1)) + 0.05f;
                var face = Quaternion.LookRotation(Vector3.Cross(along, Vector3.up).normalized);   // z across the wall
                if (door) { OrcPiece("Orc longhouse lintel wall", mid + Vector3.up * ((doorTop + top) / 2), new Vector3(along.magnitude + 0.05f, top - doorTop, 0.45f), orcShingle, face, true, root); continue; }
                OrcPiece("Orc longhouse footing", mid + Vector3.up * 0.65f, new Vector3(along.magnitude + 0.08f, 1.3f, 0.6f), orcStone, face, true, root);
                OrcPiece("Orc longhouse facade", mid + Vector3.up * ((1.3f + top) / 2), new Vector3(along.magnitude + 0.05f, top - 1.3f, 0.4f), orcShingle, face, true, root);
                if (Mathf.Abs(am) > doorHalf + 4 && i % 2 == 0) OrcWindow(mid + Vector3.up * 2.1f, LonghouseCentre - mid, root);
                if (Mathf.Abs(am) > doorHalf + 4 && i % 2 == 1 && top > OrcFirstFloor + 2.6f) OrcWindow(mid + Vector3.up * (OrcFirstFloor + 1.5f), LonghouseCentre - mid, root);
            }
            // Outer wall: low logs under the eave; the two horns closed by end walls up to the roof.
            for (int i = 0; i < N; i++)
            {
                float a0 = -span + 2 * span * i / N, a1 = a0 + 2 * span / N; Vector3 p0 = OrcAt(a0, ro, 0), p1 = OrcAt(a1, ro, 0), along = p1 - p0;
                OrcPiece("Orc longhouse log wall", (p0 + p1) / 2 + Vector3.up * 0.7f, new Vector3(along.magnitude + 0.1f, 1.4f, 0.55f), orcLog, Quaternion.LookRotation(Vector3.Cross(along, Vector3.up).normalized), true, root);
            }
            foreach (float s in new[] { -1f, 1f })
                for (int j = 0; j < M; j++)
                {
                    float r0 = ri + (ro - ri) * j / M, r1 = ri + (ro - ri) * (j + 1) / M, top = Mathf.Min(OrcRoofAt(s * span, r0), OrcRoofAt(s * span, r1));
                    Vector3 p0 = OrcAt(s * span, r0, 0), p1 = OrcAt(s * span, r1, 0), along = p1 - p0;
                    OrcPiece("Orc longhouse end wall", (p0 + p1) / 2 + Vector3.up * top / 2, new Vector3(along.magnitude + 0.05f, top, 0.4f), orcLog, Quaternion.LookRotation(Vector3.Cross(along, Vector3.up).normalized), true, root);
                }
            // Ground floor of planks (owner round 4: one storey, no upper floor).
            var floorV = new List<Vector3>(); var floorUv = new List<Vector2>(); var floorT = new List<int>();
            for (int i = 0; i < N; i++)
            {
                float a0 = -span + 2 * span * i / N, a1 = a0 + 2 * span / N;
                Quad(floorV, floorUv, floorT, OrcAt(a0, ri, 0.06f), OrcAt(a0, ro, 0.06f), OrcAt(a1, ro, 0.06f), OrcAt(a1, ri, 0.06f));
            }
            var floor = MeshObject("Orc longhouse floor", floorV, floorUv, floorT, 2, true); floor.GetComponent<Renderer>().sharedMaterial = orcLog; floor.transform.SetParent(root, true);
            // The warchief's throne against the back, opposite the door and facing it; he stands before it (LeaderPost).
            Vector3 back = -LonghouseFront; OrcThroneAt(OrcAt(0, ro - 1.7f, 0.06f), Mathf.Atan2(back.x, back.z) * Mathf.Rad2Deg);
            // The face: a spar from over the door to the roof, edge beams along the facade top, tusks round the door, ridge poles.
            Vector3 doorAt = OrcAt(0, ri, 0), outward = LonghouseFront;
            OrcPiece("Orc longhouse face spar", doorAt + outward * 0.3f + Vector3.up * ((doorTop + OrcRoofPeak(0)) / 2), new Vector3(0.36f, OrcRoofPeak(0) - doorTop, 0.36f), orcLog, Quaternion.LookRotation(outward), false, root);
            for (int i = 0; i < N; i++)
            {
                float a0 = -span + 2 * span * i / N, a1 = a0 + 2 * span / N;
                Vector3 p0 = OrcAt(a0, ri - 0.2f, OrcFacadeTop(a0)), p1 = OrcAt(a1, ri - 0.2f, OrcFacadeTop(a1));
                OrcPiece("Orc longhouse edge beam", (p0 + p1) / 2, new Vector3(0.32f, 0.32f, Vector3.Distance(p0, p1) + 0.1f), orcLog, Quaternion.LookRotation(p1 - p0), false, root);
            }
            foreach (float s in new[] { -1f, 1f })
                Curve("Orc longhouse door tusk", doorAt + Quaternion.LookRotation(outward) * new Vector3(s * 1.45f, 0, 0.45f), Quaternion.LookRotation(outward) * new Vector3(s * 0.1f, 0.9f, 0.05f),
                    Quaternion.AngleAxis(s * 10, outward), 5, 0.36f, 0.04f, orcPale, root);
            for (int k = -2; k <= 2; k++)
            {
                float a = k * span * 0.3f, r = ri + (ro - ri) * 0.32f; Vector3 p = OrcAt(a, r, OrcRoofAt(a, r));
                OrcPiece("Orc longhouse ridge pole", p + Vector3.up * 0.9f, new Vector3(0.16f, 2.0f, 0.16f), orcLog, Quaternion.Euler(k * 4, 0, (k % 2) * 7), false, root);
            }
            // Inside: a hearth, braziers; the orc woman by the hearth.
            Vector3 hearth = OrcAt(span * 0.35f, (ri + ro) / 2 - 0.4f, 0);
            var pit = Prism("Orc longhouse hearth", hearth, 0.9f, 10, 0, 0, 0.3f, 0, true); pit.GetComponent<Renderer>().sharedMaterial = orcStone; pit.transform.SetParent(root, true);
            PlaceFlat("Orc longhouse hearth fire", 210, 2, hearth + Vector3.up * 0.25f, root);
            foreach (float a in new[] { -span * 0.7f, span * 0.05f, span * 0.7f }) PlaceFlat("Orc longhouse brazier", 210, 0, OrcAt(a, ro - 1.4f, 0.06f), root);
            foreach (float a in new[] { -span * 0.45f, span * 0.45f })   // the hall is lit by its fires
            {
                var lamp = new GameObject("Orc longhouse light"); lamp.transform.SetParent(root, false); lamp.transform.localPosition = OrcAt(a, (ri + ro) / 2, 2.4f) - root.localPosition;
                var l = lamp.AddComponent<Light>(); l.type = LightType.Point; l.range = 11; l.intensity = 1.3f; l.color = new Color(1f, 0.65f, 0.35f);
            }
            OrcWoman = PlaceFlat("Keep orc woman", OrcWomanArchive, OrcWomanRecord, OrcAt(span * 0.35f + 7, (ri + ro) / 2 - 0.6f, 0.06f), transform);
        }
        void Quad(List<Vector3> v, List<Vector2> uv, List<int> t, Vector3 a, Vector3 b, Vector3 c, Vector3 d)
        {
            int k = v.Count; v.AddRange(new[] { a, b, c, d }); foreach (var p in new[] { a, b, c, d }) uv.Add(new Vector2(p.x / 2, p.z / 2));
            // both windings: walkable and visible from above, the upper floor seen from below too (raycasts miss back faces)
            t.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2 });
        }
        // A small round window: a dark pane in a log ring, set in the facade.
        void OrcWindow(Vector3 at, Vector3 facing, Transform root)
        {
            facing.y = 0; facing.Normalize(); var turn = Quaternion.FromToRotation(Vector3.up, facing);
            var ring = Prism("Orc longhouse window frame", Vector3.zero, 0.42f, 10, 0, 0, 0.1f, 2, true); ring.GetComponent<Renderer>().sharedMaterial = orcLog;
            var pane = Prism("Orc longhouse window", Vector3.zero, 0.3f, 10, 0, 0, 0.14f, 6, true); pane.GetComponent<Renderer>().sharedMaterial = orcDark;
            foreach (var go in new[] { ring, pane })
            {
                foreach (var c in go.GetComponentsInChildren<Collider>()) Destroy(c);
                go.transform.localPosition = at + facing * 0.2f; go.transform.localRotation = turn; go.transform.SetParent(root, true); Batch200Pieces.Add(go);
            }
        }

        // --- palisade --------------------------------------------------------------------------------------------------------------
        void OrcPalisade()
        {
            System.Func<int, int, bool> wall = (x, z) => x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth && Plan.Cells[z * Plan.Width + x] >= 10 && Plan.Cells[z * Plan.Width + x] <= 13;
            var gates = Plan.Buildings.Where(b => b.Kind >= 40 && b.Kind <= 43).ToList();
            System.Func<Vector3, FortBuilding, float, bool> within = (p, g, m) => { Vector3 c = Cell(g.X + g.Width / 2f, 0, g.Z + g.Depth / 2f); return Mathf.Abs(p.x - c.x) < g.Width * S / 2 + m && Mathf.Abs(p.z - c.z) < g.Depth * S / 2 + m; };
            var done = new HashSet<int>(); var rng = new System.Random(LocationId * 11 + 1);
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!wall(x, z) || done.Contains(z * Plan.Width + x)) continue;
                    bool alongX = wall(x + 1, z) || !wall(x, z + 1);
                    var run = new List<Vector2Int>();
                    for (var c = new Vector2Int(x, z); wall(c.x, c.y) && !done.Contains(c.y * Plan.Width + c.x); c += alongX ? Vector2Int.right : Vector2Int.up) { run.Add(c); done.Add(c.y * Plan.Width + c.x); }
                    // The line runs along the cells' middle; split where the longhouse, a gate or a bastion stands in the way.
                    Vector3 dir = alongX ? Vector3.right : Vector3.forward;
                    Vector3 a = Cell(run[0].x + 0.5f, 0, run[0].y + 0.5f) - dir * S / 2, b = Cell(run[run.Count - 1].x + 0.5f, 0, run[run.Count - 1].y + 0.5f) + dir * S / 2;
                    Vector3 mid0 = (a + b) / 2, inside = alongX ? new Vector3(0, 0, -Mathf.Sign(mid0.z)) : new Vector3(-Mathf.Sign(mid0.x), 0, 0);
                    var piece = new List<Vector3>();
                    for (float t = 0.32f; t < Vector3.Distance(a, b); t += 0.64f)
                    {
                        Vector3 p = a + dir * t;
                        // owner: no gaps - the stakes run on through the plan's towers; only the gate breaks them, and the walk stops
                        // short of the longhouse (which never reaches the line, OrcPlan).
                        bool gate = gates.Any(g => within(p, g, 0.2f)), house = InLonghouse(p + inside * 2.4f, 0.6f);
                        if (!gate && !house) { piece.Add(p); continue; }
                        if (piece.Count > 0) { OrcPalisadeStretch(piece, dir, inside, rng); piece = new List<Vector3>(); }
                        if (!gate) OrcTrunk(p, rng);
                    }
                    if (piece.Count > 0) OrcPalisadeStretch(piece, dir, inside, rng);
                }
            // The plan's tower spots are not wall cells: run the stakes through each one, from every wall cell beside it to its
            // centre (straight through a side tower, an L round a corner one), with a walk platform on the inner side.
            foreach (var t in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
            {
                Vector3 tc = Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f);
                var joins = new List<Vector3>();
                for (int x = t.X - 1; x <= t.X + t.Width; x++)
                    for (int z = t.Z - 1; z <= t.Z + t.Depth; z++)
                    {
                        bool edgeX = x == t.X - 1 || x == t.X + t.Width, edgeZ = z == t.Z - 1 || z == t.Z + t.Depth;
                        if (edgeX == edgeZ || !wall(x, z)) continue;   // side neighbours only, not diagonal
                        joins.Add(Cell(x + 0.5f, 0, z + 0.5f));
                    }
                foreach (var j in joins.Distinct())
                {
                    Vector3 d = tc - j; d.y = 0; float len = d.magnitude; if (len < 0.5f) continue; d /= len;
                    Vector3 inward = Vector3.Cross(Vector3.up, d); if (Vector3.Dot(inward, -tc) < 0) inward = -inward;
                    var line = new List<Vector3>();
                    for (float u = 0.32f; u < len + 0.33f; u += 0.64f) line.Add(j + d * u);
                    OrcPalisadeStretch(line, d, inward, rng);
                }
            }
            // Stairs up from the yard: two, on the longest walks, where the yard is open.
            int stairs = 0;
            foreach (var deck in Batch200Pieces.Where(g => g != null && g.name == "Orc palisade walkway").OrderByDescending(g => g.transform.localScale.z).ToList())
            {
                if (stairs >= 2) break;
                Vector3 dir = deck.transform.localRotation * Vector3.forward; if (Mathf.Abs(dir.x) > 0.05f && Mathf.Abs(dir.z) > 0.05f) continue;   // straight runs only
                bool alongX = Mathf.Abs(dir.x) > 0.5f; Vector3 c = deck.transform.localPosition; c.y = 0;
                Vector3 inside = alongX ? new Vector3(0, 0, -Mathf.Sign(c.z)) : new Vector3(-Mathf.Sign(c.x), 0, 0); dir = alongX ? Vector3.right : Vector3.forward;
                foreach (float shift in new[] { 2.2f, -2.2f, 5f, -5f })
                {
                    Vector3 edge = c + inside * 1.1f + dir * shift, top = edge + Vector3.up * OrcWalkHeight, foot = edge + inside * 4.6f;
                    if (!Clear((edge + foot) / 2 + inside * 0.3f + Vector3.up * 1.4f, alongX ? new Vector3(1.6f, 2.4f, 4.0f) : new Vector3(4.0f, 2.4f, 1.6f))) continue;
                    Stairs("Orc palisade stair", foot, top, 1.4f, 2, 2); stairs++; break;
                }
            }
        }
        void OrcTrunk(Vector3 p, System.Random rng)
        {
            float h = OrcTrunkHeight + ((float)rng.NextDouble() - 0.5f) * 0.5f, r = 0.3f + (float)rng.NextDouble() * 0.05f;
            OrcLogPost("Orc palisade trunk", p, r, h, orcLog, false);
            var tip = Prism("Orc palisade tip", new Vector3(p.x, 0, p.z), r, 7, 0, h, h + 0.6f, 2, false, 0, 0.04f); tip.GetComponent<Renderer>().sharedMaterial = orcPale;
            foreach (var c in tip.GetComponentsInChildren<Collider>()) Destroy(c);
            Batch200Pieces.Add(tip); OrcTrunks++;
        }
        void OrcPalisadeStretch(List<Vector3> points, Vector3 dir, Vector3 inside, System.Random rng)
        {
            foreach (var p in points) OrcTrunk(p, rng);
            Vector3 a = points[0] - dir * 0.32f, b = points[points.Count - 1] + dir * 0.32f, mid = (a + b) / 2; float length = Vector3.Distance(a, b);
            var turn = Quaternion.LookRotation(dir);   // lines may run at an angle (through a tower spot)
            var wallBox = Box("Orc palisade collision", mid + Vector3.up * OrcTrunkHeight / 2, new Vector3(0.62f, OrcTrunkHeight, length), 2, null, turn);
            wallBox.GetComponent<Renderer>().enabled = false;   // one solid face for the stakes
            if (length < 1.9f) return;
            // The walk: 2.2 m of planks behind the stakes, on a beam and posts.
            Vector3 deckMid = mid + inside * (0.31f + 1.1f) + Vector3.up * (OrcWalkHeight - 0.09f);
            OrcPiece("Orc palisade walkway", deckMid, new Vector3(2.2f, 0.18f, length), orcLog, turn);
            OrcPiece("Orc palisade walk beam", deckMid + inside * 0.95f - Vector3.up * 0.25f, new Vector3(0.3f, 0.3f, length), orcLog, turn, false);
            int bays = Mathf.Max(1, Mathf.RoundToInt((length - 0.6f) / 2.4f));
            for (int i = 0; i <= bays; i++)
                OrcLogPost("Orc palisade walk post", a + dir * (0.3f + (length - 0.6f) * i / bays) + inside * (0.31f + 2.0f), 0.17f, OrcWalkHeight - 0.4f, orcLog, true);
            OrcWalkways++;
        }
        // --- gate -----------------------------------------------------------------------------------------------------------------
        void OrcGate(FortBuilding b, bool main)
        {
            Vector3 p = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f); var rotation = Quaternion.Euler(0, b.Yaw, 0);
            var rng = new System.Random(b.X * 13 + b.Z);
            const float gap = 2.2f;   // half the way through
            foreach (float s in new[] { -1f, 1f })
            {
                Vector3 tc = p + rotation * new Vector3(s * (gap + 1.3f), 0, 0);
                foreach (float sx in new[] { -1f, 1f }) foreach (float sz in new[] { -1f, 1f })
                        OrcLogPost("Orc gate tower post", tc + rotation * new Vector3(sx * 1.05f, 0, sz * 1.05f), 0.28f, 5.8f, orcLog, true);
                OrcPiece("Orc gate tower deck", tc + Vector3.up * 4.0f, new Vector3(2.6f, 0.18f, 2.6f), orcLog, rotation);
                for (float u = -1.1f; u <= 1.11f; u += 0.55f)   // log parapet on the outer face
                    OrcLogPost("Orc gate tower parapet", tc + rotation * new Vector3(u, 4.09f, -1.2f), 0.14f, 1.1f, orcLog, false);
                var roof = Cone("Orc gate tower roof", tc, 2.1f, 4, 45 + b.Yaw, 5.8f, 7.3f); roof.GetComponent<Renderer>().sharedMaterial = orcHide; Batch200Pieces.Add(roof);
                for (float u = -1.2f; u <= 1.21f; u += 0.6f) OrcTrunk(tc + rotation * new Vector3(u, 0, -1.4f), rng);
            }
            // The walk bridges the way in, high enough to pass under.
            OrcPiece("Orc gate bridge", p + Vector3.up * (OrcWalkHeight + 0.6f), new Vector3(gap * 2 + 0.6f, 0.2f, 2.2f), orcLog, rotation);
            foreach (float s in new[] { -1f, 1f }) OrcPiece("Orc gate bridge beam", p + rotation * new Vector3(0, OrcWalkHeight + 0.35f, s * 1.0f), new Vector3(gap * 2 + 0.8f, 0.3f, 0.3f), orcLog, rotation, false);
            if (!main) return;
            Arrival = p + rotation * Vector3.back * (b.Depth * S / 2 + 5); Courtyard = p + rotation * Vector3.forward * (b.Depth * S / 2 + 3);
            ArrivalYaw = b.Yaw; TravelArrival = Arrival;
        }

        // --- court (BuildBatch200, before the yard) -------------------------------------------------------------------------------
        void OrcCourt(System.Random rng)
        {
            OrcMaterials();
            // A great bonfire midway between the gate and the longhouse door.
            Vector3 fire = Vector3.Lerp(Courtyard, LonghouseCentre, 0.55f); fire.y = 0;
            for (int k = 0; k < 8 && !Clear(fire + Vector3.up * 1.4f, new Vector3(5f, 2.6f, 5f)); k++) fire -= (LonghouseCentre - Courtyard).normalized * 1.2f;
            var bonfire = new GameObject("Orc bonfire"); bonfire.transform.SetParent(transform, false); OrcBonfire = bonfire;
            var ring = Prism("Orc bonfire stones", fire, 2.0f, 14, 0, 0, 0.45f, 0, false, 1.5f); ring.GetComponent<Renderer>().sharedMaterial = orcStone; Batch200Pieces.Add(ring);
            for (int k = 0; k < 9; k++)   // logs leaning together, a teepee 3 m high
            {
                float a = k * 40 + rng.Next(12); Vector3 foot = Around(fire, 1.35f, a, 0.1f), top = fire + Vector3.up * 2.9f + (foot - fire) * 0.08f;
                OrcPiece("Orc bonfire log", (foot + top) / 2, new Vector3(0.26f, 0.26f, Vector3.Distance(foot, top) + 0.2f), orcLog, Quaternion.LookRotation(top - foot), false, bonfire.transform);
            }
            foreach (var o in new[] { Vector3.zero, new Vector3(0.6f, 0, 0.3f), new Vector3(-0.5f, 0, -0.4f) })
            {
                var flame = PlaceFlat("Orc bonfire flames", 210, 2, fire + o + Vector3.up * 0.1f, bonfire.transform);
                if (flame != null) flame.transform.localScale = Vector3.one * 1.9f;
            }
            var glow = new GameObject("Orc bonfire light"); glow.transform.SetParent(bonfire.transform, false); glow.transform.localPosition = fire + Vector3.up * 2;
            var light = glow.AddComponent<Light>(); light.type = LightType.Point; light.range = 16; light.intensity = 1.6f; light.color = new Color(1f, 0.6f, 0.3f);
            Physics.SyncTransforms();
            // A timber guard tower in the court, near the gate: a ladder up, an orc lookout on top.
            Vector3 at;
            if (CourtSpot(rng, new Vector3(4.6f, 7.5f, 4.6f), 6, out at, q => Vector3.Distance(q, Courtyard) < 16 && !InLonghouse(q, 3) && Vector3.Distance(q, fire) > 6))
            {
                var tower = new GameObject("Orc guard tower"); tower.transform.SetParent(transform, false); OrcGuardTower = tower;
                foreach (float sx in new[] { -1f, 1f }) foreach (float sz in new[] { -1f, 1f })
                        OrcLogPost("Orc guard tower post", at + new Vector3(sx * 1.5f, 0, sz * 1.5f), 0.26f, 7.4f, orcLog, true).transform.SetParent(tower.transform, true);
                OrcPiece("Orc guard tower deck", at + Vector3.up * 5.4f, new Vector3(3.6f, 0.2f, 3.6f), orcLog, Quaternion.identity, true, tower.transform);
                Vector3 toward = Courtyard - at; toward.y = 0; Vector3 face = Mathf.Abs(toward.x) > Mathf.Abs(toward.z) ? new Vector3(Mathf.Sign(toward.x), 0, 0) : new Vector3(0, 0, Mathf.Sign(toward.z));
                foreach (var side in new[] { Vector3.left, Vector3.right, Vector3.forward, Vector3.back })
                {
                    // 1.0.5 (owner): the rail over the ladder head was in the way at the top; that face gets a 1.2 m gap.
                    Vector3 along = new Vector3(Mathf.Abs(side.z), 0, Mathf.Abs(side.x));
                    foreach (var span in side == face ? new[] { new Vector2(-1.7f, -0.6f), new Vector2(0.6f, 1.7f) } : new[] { new Vector2(-1.7f, 1.7f) })
                        OrcPiece("Orc guard tower rail", at + side * 1.7f + along * ((span.x + span.y) / 2) + Vector3.up * 6.4f,
                            new Vector3(0.16f, 0.16f, 0.16f) + along * (span.y - span.x - 0.16f), orcLog, Quaternion.identity, false, tower.transform);
                }
                foreach (float s in new[] { -1f, 1f })
                {
                    OrcPiece("Orc guard tower brace", at + new Vector3(s * 1.5f, 2.8f, 0), new Vector3(0.14f, 0.14f, 4.6f), orcLog, Quaternion.Euler(52, 0, 0), false, tower.transform);
                }
                var roof = Cone("Orc guard tower roof", at, 2.6f, 4, 45, 7.4f, 9.0f); roof.GetComponent<Renderer>().sharedMaterial = orcHide; roof.transform.SetParent(tower.transform, true); Batch200Pieces.Add(roof);
                Ladders.Add(DungeonLadder.Create(transform, at + face * 1.85f, 5.5f, Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg));
                OrcLookoutSpots.Add(at + Vector3.up * 5.55f - face * 0.6f);
                Physics.SyncTransforms();
            }
        }
    }
}
