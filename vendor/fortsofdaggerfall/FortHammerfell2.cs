using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.20.0 (owner 2026-11-16): the second Hammerfell batch's scenarios (plan field "Scenario"; placement/hammerfell_2026-11-16/PLAN.md,
    // tools/prepare-hammerfell-forts-2.py). Masonry follows the site's climate: mountain and jungle forts carry no desert palette.
    //   Najdi    Fort Masrah: sawtooth (stepped) crowns, beam spouts round the drums, buttresses on the gate front, posted gate guards.
    //   Kasbah   Fort Tawrit: horned corner crowns and a niche band on the tower-houses, posted gate guards.
    //   Pools    Fort Hasaliya: reflecting pools either side of the path to the domed keep, a fountain, posted gate guards.
    //   Ring     Fort Qirat: sand drifts heaped against the round curtain (the fort half sunk in the dunes).
    //   Spire    Fort Hasal: the summit enclosure and its tall tower stand on a raised rocky peak.
    //   Cliff    Fort Anqar: a cliff rises behind the north curtain.
    //   Outcrop  Fort Siwar: a rock outcrop in the court of a ruined jungle warren.
    // Plan.Ruin (undead forts of this batch): merlons broken off, rubble heaps in the court.
    public partial class FortLevel
    {
        public string Scenario { get { return Plan.Scenario; } }
        public bool Timber { get { return Plan.Scenario == "Timber" || Plan.Scenario == "OrcHold"; } }   // 0.26.0: an orc hold's log palisade replaces its stone curtain too
        public const float MesaHeight = 16, RidgeHeight = 12, HillHeight = 9;
        public const float SpireHeight = 14;
        public readonly List<GameObject> ScenarioPieces = new List<GameObject>();

        // Before the curtain is built (Build): lift the summit fort onto its peak.
        void PlanScenario()
        {
            if (Plan.Scenario == "Spire") transform.localPosition += Vector3.up * SpireHeight;
            if (Plan.Scenario == "Mesa") transform.localPosition += Vector3.up * MesaHeight;
            if (Plan.Scenario == "Ridge") transform.localPosition += Vector3.up * RidgeHeight;
            if (Plan.Scenario == "Hill") transform.localPosition += Vector3.up * HillHeight;
        }

        void BuildScenario()
        {
            if (string.IsNullOrEmpty(Plan.Scenario) && !Plan.Ruin && !PostsGateGuards && string.IsNullOrEmpty(Plan.Rmb)) return;
            var rng = new System.Random(LocationId * 31 + 7);
            switch (Plan.Scenario)
            {
                case "Najdi": NajdiCrowns(); BeamSpouts(rng); Buttresses(); break;
                case "Kasbah": KasbahCrowns(); break;
                case "Pools": Pools(); break;
                case "Outcrop": Outcrop(rng); break;
                case "Timber": TimberPalisade(); break;
                case "Caravanserai": Tents(rng, 4, true); break;
                case "Camp": Tents(rng, 7, false); break;
                case "Banded": BrickBands(); break;
                // "Lattice" (Fort Trellisgate): timber lattices along tower tops dropped 1.0.5 (owner: made no sense, looked like a fence across the walks).
            }
            BuildBatch200(rng);   // Forts 200 (FortBatch200.cs)
            if (Plan.Ruin) Crumble(rng);
            if (PostsGateGuards) GateGuards();   // every new town fort, both provinces (owner's screenshot); Forts 200 city forts too
        }
        public const int FirstBatch2Id = 62091;

        // --- Najdi stronghold ---------------------------------------------------------------------------------------------
        // Each square merlon becomes a stepped tooth: a lower block and a narrower block on top (Masmak, Al Jahili).
        void NajdiCrowns()
        {
            foreach (Transform t in transform.Cast<Transform>().ToArray())
            {
                if (t.name != "Curtain merlon" && t.name != "Tower merlon") continue;
                Vector3 s = t.localScale, c = t.localPosition;
                float baseY = c.y - s.y / 2;
                t.localScale = new Vector3(s.x * 1.15f, s.y * 0.55f, s.z * 1.15f);
                t.localPosition = new Vector3(c.x, baseY + t.localScale.y / 2, c.z);
                ScenarioPieces.Add(Box("Najdi crown tooth", new Vector3(c.x, baseY + t.localScale.y + 0.3f, c.z), new Vector3(s.x * 0.5f, 0.6f, s.z * 0.5f), 0, null, t.localRotation));
            }
        }
        // Owner 2026-11-22 (Fort Ibrah): a tooth is its own box, so every merlon taken away later (walk openings, ladder heads,
        // ruins) left its tooth floating. Before the stone is batched, a tooth with no merlon under it goes too.
        public int TeethDropped { get; private set; }
        void DropFloatingTeeth()
        {
            var merlons = GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name.EndsWith("merlon")).Select(r => r.bounds).ToList();
            foreach (var r in GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name == "Najdi crown tooth").ToList())
            {
                var b = r.bounds; var under = new Bounds(new Vector3(b.center.x, b.min.y - 0.05f, b.center.z), new Vector3(b.size.x * 0.5f, 0.1f, b.size.z * 0.5f));
                if (merlons.Any(m => m.Intersects(under))) continue;
                r.enabled = false; var col = r.GetComponent<Collider>(); if (col != null) col.enabled = false; Destroy(r.gameObject); TeethDropped++;
            }
        }
        // Wooden beam ends sticking out of the drums, as on Najdi mud forts.
        void BeamSpouts(System.Random rng)
        {
            foreach (var t in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
            {
                Vector3 c = Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f); float radius = Mathf.Min(t.Width, t.Depth) * S / 2;
                for (int i = 0; i < 6; i++)
                {
                    float a = i * 60 + rng.Next(30); var dir = Quaternion.Euler(0, a, 0) * Vector3.forward;
                    var beam = Box("Najdi beam spout", c + dir * (radius * 0.86f) + Vector3.up * (4.4f + (i % 2) * 0.5f), new Vector3(0.11f, 0.11f, 1.0f), 2, null, Quaternion.LookRotation(dir));
                    beam.GetComponent<Collider>().enabled = false; ScenarioPieces.Add(beam);
                }
            }
        }
        // Sloped buttresses along the outer face of the gate front (Al Jahili).
        void Buttresses()
        {
            var gate = MainGate; Vector3 gc = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 outward = Arrival - Courtyard; outward.y = 0; outward.Normalize(); Vector3 along = Vector3.Cross(Vector3.up, outward);
            for (int k = -5; k <= 5; k++)
            {
                if (Mathf.Abs(k) < 2) continue;   // clear of the gatehouse
                Vector3 foot = gc + along * (k * 3.6f) + outward * 1.45f;
                if (!Clear(foot + Vector3.up * 1.5f, new Vector3(0.9f, 2.6f, 0.9f))) continue;   // past the corner: no wall to lean on
                ScenarioPieces.Add(Box("Najdi buttress", foot + Vector3.up * 2.1f - outward * 0.15f, new Vector3(0.95f, 4.4f, 1.1f), 0, null, Quaternion.LookRotation(outward) * Quaternion.Euler(-12, 0, 0)));
            }
        }

        // --- Kasbah ----------------------------------------------------------------------------------------------------------
        // Horned corner crowns and a dark niche band near the top of every square tower-house (Taourirt, Ait Benhaddou).
        void KasbahCrowns()
        {
            foreach (var t in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
            {
                if (StyleOf(t) != "Square") continue;
                Vector3 c = Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f); float hx = t.Width * S / 2, hz = t.Depth * S / 2;
                foreach (float sx in new[] { -1f, 1f })
                    foreach (float sz in new[] { -1f, 1f })
                    {
                        Vector3 corner = c + new Vector3(sx * (hx - 0.3f), 0, sz * (hz - 0.3f));
                        ScenarioPieces.Add(Box("Kasbah horn", corner + Vector3.up * 7.35f, new Vector3(0.62f, 0.9f, 0.62f), 0));
                        ScenarioPieces.Add(Box("Kasbah horn tip", corner + Vector3.up * 8.05f, new Vector3(0.3f, 0.5f, 0.3f), 0));
                    }
                foreach (var face in new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back })
                {
                    float half = face.x != 0 ? hx : hz, length = face.x != 0 ? t.Depth * S : t.Width * S; Vector3 along = face.x != 0 ? Vector3.forward : Vector3.right;
                    for (float u = -length / 2 + 0.7f; u < length / 2 - 0.5f; u += 0.9f)
                    {
                        var niche = Box("Kasbah niche", c + face * (half + 0.02f) + along * u + Vector3.up * 5.2f, face.x != 0 ? new Vector3(0.06f, 0.55f, 0.32f) : new Vector3(0.32f, 0.55f, 0.06f), 6);
                        niche.GetComponent<Collider>().enabled = false; ScenarioPieces.Add(niche);
                    }
                }
            }
        }

        // --- Water palace ----------------------------------------------------------------------------------------------------
        // Two long reflecting pools either side of the path from the gate to the keep, with a fountain between their heads.
        public readonly List<GameObject> PoolsBuilt = new List<GameObject>();
        void Pools() { Pools(2); }
        void Pools(int count)
        {
            var keep = Plan.Buildings.First(b => b.Kind == 38);
            Vector3 k = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f), g = Courtyard;
            Vector3 run = k - g; run.y = 0; float length = run.magnitude - keep.Depth * S / 2 - 5.5f; run.Normalize();
            if (length < 6) return;
            var turn = Quaternion.LookRotation(run);
            if (count == 1) { OasisPool(); return; }
            foreach (float s in new[] { -1f, 1f })
            {
                Vector3 mid = Vector3.zero; bool fits = false; float full = length;
                foreach (float shrink in new[] { 1f, 0.7f, 0.5f })   // slide outward, then shorten, until a pool fits
                {
                    foreach (float off in new[] { 5.2f, 6.4f, 7.6f, 8.8f })
                    {
                        length = Mathf.Max(5, full * shrink);
                        mid = g + run * (1.5f + length / 2) + turn * Vector3.right * (s * off);
                        if (Clear(mid + Vector3.up * 0.9f, new Vector3(3.4f, 1.2f, length - 0.5f))) { fits = true; break; }
                    }
                    if (fits) break;
                }
                if (!fits) { length = full; continue; }
                var pool = new GameObject("Reflecting pool"); pool.transform.SetParent(transform, false); PoolsBuilt.Add(pool);
                foreach (float e in new[] { -1f, 1f })
                {
                    Box("Pool curb", mid + turn * new Vector3(e * 1.75f, 0.18f, 0), new Vector3(0.3f, 0.36f, length), 1, pool.transform, turn);
                    Box("Pool curb", mid + turn * new Vector3(0, 0.18f, e * (length / 2 - 0.15f)), new Vector3(3.2f, 0.36f, 0.3f), 1, pool.transform, turn);
                }
                Box("Pool water", mid + Vector3.up * 0.22f, new Vector3(3.2f, 0.04f, length - 0.3f), 7, pool.transform, turn).GetComponent<Collider>().enabled = false;
                Box("Pool bed", mid + Vector3.up * 0.04f, new Vector3(3.2f, 0.08f, length - 0.3f), 3, pool.transform, turn);
            }
            Vector3 head = g + run * (2.5f + length);
            if (count > 1 && Clear(head + Vector3.up * 0.9f, new Vector3(2.4f, 1.2f, 2.4f)))
            {
                ScenarioPieces.Add(Prism("Fountain basin", head, 1.1f, 12, 0, 0, 0.45f, 1, true));
                ScenarioPieces.Add(Prism("Fountain stem", head, 0.22f, 8, 0, 0.45f, 1.3f, 1, true));
                ScenarioPieces.Add(Prism("Fountain bowl", head, 0.55f, 10, 0, 1.3f, 1.45f, 1, true));
            }
        }

        // The oasis post's single pool: the first free 4 x 5 m patch of its little yard.
        void OasisPool()
        {
            for (float x = -HalfX + 6; x <= HalfX - 6; x += 1.5f)
                for (float z = -HalfZ + 6; z <= HalfZ - 6; z += 1.5f)
                {
                    Vector3 mid = new Vector3(x, 0, z);
                    if (Plan.Paths.Any(p => DistanceToSegment(mid, p.Start, p.End) < 3.4f) || !Clear(mid + Vector3.up * 0.9f, new Vector3(4.0f, 1.2f, 5.0f))) continue;
                    var pool = new GameObject("Oasis pool"); pool.transform.SetParent(transform, false); PoolsBuilt.Add(pool);
                    foreach (float e in new[] { -1f, 1f })
                    {
                        Box("Pool curb", mid + new Vector3(e * 1.75f, 0.18f, 0), new Vector3(0.3f, 0.36f, 4.6f), 1, pool.transform);
                        Box("Pool curb", mid + new Vector3(0, 0.18f, e * 2.15f), new Vector3(3.2f, 0.36f, 0.3f), 1, pool.transform);
                    }
                    Box("Pool water", mid + Vector3.up * 0.22f, new Vector3(3.2f, 0.04f, 4.0f), 7, pool.transform).GetComponent<Collider>().enabled = false;
                    Box("Pool bed", mid + Vector3.up * 0.04f, new Vector3(3.2f, 0.08f, 4.0f), 3, pool.transform);
                    return;
                }
        }

        // --- Posted gate guards (owner's screenshot: two soldiers either side of the gate) ---------------------------------
        void GateGuards()
        {
            if (!Plan.Town) return;
            var gate = MainGate; Vector3 gc = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 outward = Arrival - Courtyard; outward.y = 0; outward.Normalize(); Vector3 along = Vector3.Cross(Vector3.up, outward);
            float half = (Mathf.Abs(outward.x) > 0.5f ? gate.Width : gate.Depth) * S / 2;
            float yaw = Mathf.Atan2(outward.x, outward.z) * Mathf.Rad2Deg;
            foreach (float s in new[] { -1f, 1f })
            {
                Vector3 at = gc + outward * (half + 0.9f) + along * (s * 2.3f);
                GuardPosts.Add(new Vector4(at.x, 0.06f, at.z, yaw));
            }
        }

        // --- Outcrop warren --------------------------------------------------------------------------------------------------
        // A weathered rock outcrop in a free part of the court: stacked, offset rock courses narrowing upwards.
        public GameObject OutcropRock { get; private set; }
        void Outcrop(System.Random rng)
        {
            var keep = Plan.Buildings.First(b => b.Kind == 38);
            Vector3 k = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            var tries = new List<Vector3>();
            for (float x = -HalfX + 9; x <= HalfX - 9; x += 2.5f)
                for (float z = -HalfZ + 9; z <= HalfZ - 9; z += 2.5f) tries.Add(new Vector3(x, 0, z));
            foreach (var at in tries.OrderBy(p => Mathf.Abs(p.magnitude - 4) + (Vector3.Distance(p, k) < 9 ? 100 : 0)))
            {
                if (!Clear(at + Vector3.up * 2.5f, new Vector3(8.5f, 4.6f, 8.5f))) continue;
                if (Plan.Paths.Any(p => DistanceToSegment(at, p.Start, p.End) < 5.5f)) continue;
                OutcropRock = new GameObject("Rock outcrop"); OutcropRock.transform.SetParent(transform, false);
                float y = 0, r = 4.2f;
                for (int course = 0; course < 6; course++)
                {
                    float h = 0.9f + (float)rng.NextDouble() * 0.8f;
                    Vector3 off = new Vector3((float)rng.NextDouble() - 0.5f, 0, (float)rng.NextDouble() - 0.5f) * 1.2f * course / 5f;
                    var rock = Prism("Outcrop course", at + off, r, 7 + rng.Next(3), rng.Next(40), y, y + h, 10, true, 0, r * 0.82f);
                    rock.transform.SetParent(OutcropRock.transform, true);
                    y += h; r *= 0.78f;
                }
                return;
            }
        }

        // --- Ruin (undead forts of this batch): broken merlons and rubble heaps -------------------------------------------
        public int CrumbledMerlons { get; private set; }
        void Crumble(System.Random rng)
        {
            foreach (Transform t in transform.Cast<Transform>().ToArray())
                if ((t.name == "Curtain merlon" || t.name == "Tower merlon" || t.name == "Najdi crown tooth") && rng.Next(100) < 38) { foreach (var r in t.GetComponents<Renderer>()) r.enabled = false; foreach (var c in t.GetComponents<Collider>()) c.enabled = false; Destroy(t.gameObject); CrumbledMerlons++; }
            for (int i = 0; i < 24; i++)
            {
                Vector3 at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 3), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 3));
                if (Plan.Paths.Any(p => DistanceToSegment(at, p.Start, p.End) < 2.2f)) continue;
                float size = 0.35f + (float)rng.NextDouble() * 0.5f;
                if (!Clear(at + Vector3.up * (size + 0.1f), new Vector3(size * 2, size * 2, size * 2))) continue;
                ScenarioPieces.Add(Box("Ruin rubble", at + Vector3.up * (size * 0.4f), new Vector3(size * 1.6f, size, size * 1.3f), 0, null, Quaternion.Euler(rng.Next(20), rng.Next(360), rng.Next(20))));
            }
        }

        // --- Timber fort (owner: some bandit forts as wooden Roman forts, with Fort Bodius's palisade) ---------------------
        // The stakes run on the old curtain line (2.5 cells in from the plan edge); the stone main gatehouse fills the gap
        // on its side (it keeps the portcullis, winches and levers); timber gateways and watch towers on the other sides.
        void TimberPalisade()
        {
            var gate = MainGate; Vector3 gc = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 outward = Arrival - Courtyard; outward.y = 0; outward.Normalize();
            string side = Mathf.Abs(outward.z) > 0.5f ? (outward.z < 0 ? "south" : "north") : (outward.x < 0 ? "west" : "east");
            float along = Mathf.Abs(outward.z) > 0.5f ? gc.x : gc.z, half = (Mathf.Abs(outward.z) > 0.5f ? gate.Width : gate.Depth) * S / 2;
            BuildPalisade(-2.5f * S, side, along, half + 0.05f);
        }

        // --- Tents (the caravanserai's merchants; the nomad camp in its ruin) --------------------------------------------------
        public int TentsPitched { get; private set; }
        void Tents(System.Random rng, int count, bool bales)
        {
            for (int tries = 0; tries < 80 && TentsPitched < count; tries++)
            {
                Vector3 at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 7), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 7));
                if (Plan.Paths.Any(p => DistanceToSegment(at, p.Start, p.End) < 3.2f) || InKeepApron(at, 3)) continue;
                if (!Clear(at + Vector3.up * 1.4f, new Vector3(4.2f, 2.4f, 4.2f))) continue;
                DetModel("tent_tiny.fbx", at, 3.5f, rng.Next(4) * 90); TentsPitched++;
                Vector3 side = at + Quaternion.Euler(0, rng.Next(360), 0) * Vector3.forward * 3.0f;
                if (bales) { if (Clear(side + Vector3.up * 0.5f, new Vector3(1.2f, 0.8f, 1.2f))) ScenarioPieces.Add(Box("Caravan bale", side + Vector3.up * 0.35f, new Vector3(1.0f, 0.7f, 0.7f), 2, null, Quaternion.Euler(0, rng.Next(360), 0))); }
                else if (Clear(side + Vector3.up * 0.4f, new Vector3(1.0f, 0.6f, 1.0f))) ScenarioPieces.Add(Prism("Camp fire ring", side, 0.5f, 8, 0, 0, 0.18f, 0, true));
            }
        }

        // --- Brick-banded walls (a Roman shore fort's red courses) --------------------------------------------------------
        public int BrickCourses { get; private set; }
        void BrickBands()
        {
            var brick = new Material(Surface(1)) { color = new Color(0.78f, 0.36f, 0.27f) }; owned.Add(brick);
            System.Action<GameObject> paint = g => { g.GetComponent<Renderer>().sharedMaterial = brick; g.GetComponent<Collider>().enabled = false; BrickCourses++; };
            foreach (Transform t in transform.Cast<Transform>().ToArray())
            {
                if (t.name != "AIV curtain wall") continue;
                Vector3 c = t.localPosition, sz = t.localScale; float bottom = c.y - sz.y / 2;
                foreach (float y in new[] { 1.3f, 2.6f, 3.9f, 5.2f })
                    if (y < sz.y - 0.4f) paint(Box("Brick course", new Vector3(c.x, bottom + y, c.z), new Vector3(sz.x + 0.06f, 0.18f, sz.z + 0.06f), 1));
            }
            foreach (var b in Plan.Buildings.Where(t => t.Kind >= 30 && t.Kind <= 34))
            {
                string style = StyleOf(b); if (style != "Round" && style != "RoundRoofed") continue;
                Vector3 c = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f); float r = Mathf.Min(b.Width, b.Depth) * S / 2 + 0.04f;
                foreach (float y in new[] { 1.3f, 2.6f, 3.9f, 5.2f }) paint(Prism("Brick course", c, r, 20, 0, y - 0.09f, y + 0.09f, 1, false));
            }
        }

        // --- Terrain shaping (MatchGround, every terrain update): peak, cliff, dune drifts -------------------------------------
        TerrainData shapedData; float[,] shapedHeights;
        void ShapeScenarioTerrain(Terrain ground)
        {
            if (ground == null || ground.terrainData == null || (Plan.Scenario != "Spire" && Plan.Scenario != "Cliff" && Plan.Scenario != "Ring" &&
                Plan.Scenario != "Mesa" && Plan.Scenario != "Pass" && Plan.Scenario != "Ridge" && Plan.Scenario != "Hill")) return;
            var data = ground.terrainData; int res = data.heightmapResolution;
            if (data == shapedData && shapedHeights != null && shapedHeights.GetLength(0) == res && data.GetHeights(0, 0, res, res).Cast<float>().SequenceEqual(shapedHeights.Cast<float>())) return;
            float[,] h = data.GetHeights(0, 0, res, res); Vector3 origin = ground.transform.position, size = data.size;
            float radius = Mathf.Sqrt(HalfX * HalfX + HalfZ * HalfZ);
            for (int i = 0; i < res; i++)
                for (int j = 0; j < res; j++)
                {
                    Vector3 world = new Vector3(origin.x + j / (float)(res - 1) * size.x, transform.position.y, origin.z + i / (float)(res - 1) * size.z);
                    Vector3 local = transform.InverseTransformPoint(world); local.y = 0;
                    float raise = 0, angle = Mathf.Atan2(local.z, local.x);
                    if (Plan.Scenario == "Spire")
                    {
                        // A rocky peak: level under the summit enclosure, then falling away over about 60 m with a broken rim.
                        float d = local.magnitude - (Mathf.Max(HalfX, HalfZ) + 4) - RimNoise(angle);
                        raise = d <= 0 ? SpireHeight : SpireHeight * (1 - Mathf.SmoothStep(0, 1, d / (60 + 8 * Mathf.Sin(angle * 5))));
                    }
                    else if (Plan.Scenario == "Mesa")
                    {
                        // 1.0.7 (owner, Fort Nizwar: "a large flat plain resting atop a hill ... I like the forts on the hills but they can't
                        // have that large square underneath"): the old table - level 5-12 m past the walls, then the whole 16 m drop inside one
                        // or two 6.4 m terrain samples - read as a square plateau. The hilltop is now level only 1.5-7 m past the walls (round
                        // the fort's own outline, on an uneven rim) and falls away at once, easing out over 50-65 m to the land below.
                        float ox = Mathf.Max(0, Mathf.Abs(local.x) - HalfX), oz = Mathf.Max(0, Mathf.Abs(local.z) - HalfZ);
                        float d = new Vector2(ox, oz).magnitude - Mathf.Max(1.5f, 3 + 0.8f * (RimNoise(angle) - 4.5f));
                        float fall = 1 - Mathf.Clamp01(d / (57 + 8 * Mathf.Sin(angle * 4)));
                        raise = d <= 0 ? MesaHeight : MesaHeight * fall * fall;
                    }
                    else if (Plan.Scenario == "Ridge")
                    {
                        // A rock spine along the fort's length: steep to either side, falling slowly away along the ridge.
                        float across = Mathf.Max(0, Mathf.Abs(local.z) - (HalfZ + 3)), along = Mathf.Max(0, Mathf.Abs(local.x) - (HalfX + 3));
                        raise = RidgeHeight * (1 - Mathf.SmoothStep(0, 1, across / (20 + 5 * Mathf.Sin(local.x * 0.07f)))) * (1 - Mathf.SmoothStep(0, 1, along / 90));
                    }
                    else if (Plan.Scenario == "Hill")
                    {
                        float d = local.magnitude - (Mathf.Max(HalfX, HalfZ) + 5) - RimNoise(angle) * 0.5f;
                        raise = d <= 0 ? HillHeight : HillHeight * (1 - Mathf.SmoothStep(0, 1, d / 70));
                    }
                    else if (Plan.Scenario == "Pass")
                    {
                        // Mountainsides close in on either flank: the fort's wall spans the pass, which runs on north and south.
                        float flank = Mathf.Abs(local.x) - (HalfX + 1);
                        if (flank > 0) raise = 28 * Mathf.SmoothStep(0, 1, flank / 12) * (1 - Mathf.SmoothStep(0, 1, (flank - 70) / 90)) * (0.85f + 0.15f * Mathf.Sin(local.z * 0.13f + local.x * 0.05f));
                    }
                    else if (Plan.Scenario == "Cliff")
                    {
                        // Behind the north curtain the ground climbs 24 m within 7 m, then rolls back down over 80 m.
                        float behind = local.z - (HalfZ + 1.5f), wide = Mathf.Abs(local.x) - (HalfX + 30);
                        if (behind > 0)
                        {
                            float rise = Mathf.SmoothStep(0, 1, behind / 7) * (1 - Mathf.SmoothStep(0, 1, (behind - 40) / 80));
                            raise = 24 * rise * (1 - Mathf.SmoothStep(0, 1, wide / 40)) * (0.85f + 0.15f * Mathf.Sin(local.x * 0.21f));
                        }
                    }
                    else
                    {
                        // Ring: sand drifts heaped against the curtain, highest on the windward (west) side.
                        float d = local.magnitude - (Mathf.Min(HalfX, HalfZ) - 2.5f * S);   // the round curtain's outer face
                        if (d > 0) raise = (1.6f + 1.2f * Mathf.Max(0, -Mathf.Cos(angle))) * Mathf.Exp(-d / 9) * (0.8f + 0.2f * Mathf.Sin(angle * 7));
                    }
                    // 0.23.1 fix (fortseams: Fort Dakhar's pass flanks rose 28 m right up to the tile's edges, a cliff gap against the
                    // untouched neighbour): every shape fades out over the last 100 m before a tile edge.
                    float edge = Mathf.Min(Mathf.Min(i, res - 1 - i), Mathf.Min(j, res - 1 - j)) * size.x / (res - 1);
                    raise *= Mathf.SmoothStep(0, 1, edge / 100f);
                    if (raise > 0) h[i, j] = Mathf.Min(1, h[i, j] + raise / size.y);
                }
            data.SetHeights(0, 0, h); shapedData = data; shapedHeights = h;
        }
    }
}
