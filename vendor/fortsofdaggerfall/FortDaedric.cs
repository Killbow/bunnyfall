using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner 2026-11-20): Daedric ruins are no longer forts dressed with horns. Each keeps its blueprint's footprint (where its
    // people, chests and the way down are) but is built in its own alien style from the owner's Morrowind/Oblivion/ESO references:
    //  - walls: low patterned walls on a dark plinth, red swirl panels framed in brown block, pillars with capitals; whole stretches
    //    broken away or crumbled to rubble;
    //  - towers: one of three - a stepped spire crowned with slabs and curling blade fins, a ribbed dome cage on legs, a ring of
    //    pillars under a broken lintel ring with crescent horns;
    //  - main gate: two piers and a pair of crescent horns that never quite meet, the Oblivion banner (Dungeon Systems
    //    daedric_banner) on each pier, lava braziers;
    //  - keep: a stepped shrine platform with a stair, a dome cage over an altar on top, two small spires behind, and the way down
    //    as a dark doorway in its base (nailed boards when sealed);
    //  - court: crescent arches, broken pillars, rubble, hanging corpses on gibbets and on the walls (undead_banner). No mushrooms.
    // Vanilla textures only: brown stone blocks (22/0), swirled stone tinted blood red (447/0), dark granite (447/2), flagstones
    // (468/2), a demon face (25/2), lava (157/1). Nothing floats: every piece stands on the ground, a plinth or the piece below.
    public partial class FortLevel
    {
        const int DaedricBlocks = 30, DaedricSwirl = 31, DaedricDark = 32, DaedricPave = 33, DaedricFace = 34, DaedricLava = 35;
        public int DaedricTowers { get; private set; }
        public int DaedricWallStretches { get; private set; }
        public int DaedricCorpses { get; private set; }

        Material DaedricSurface(int kind)
        {
            int[] archive = { 22, 447, 447, 468, 25, 157 }, record = { 0, 0, 2, 2, 2, 1 };
            Color[] tint = { new Color(0.92f, 0.84f, 0.78f), new Color(0.78f, 0.36f, 0.30f), new Color(0.58f, 0.46f, 0.46f), new Color(0.85f, 0.78f, 0.72f), new Color(0.9f, 0.7f, 0.62f), Color.white };
            int k = kind - DaedricBlocks;
            return new Material(Shader.Find("Daggerfall/Default")) { mainTexture = DungeonArt.Vanilla(archive[k], record[k]), color = tint[k] };
        }

        // People, chests and dressing of the blueprint's walls and keep floors come down to where a ruin has room for them.
        void DaedricPlan()
        {
            var keep = Plan.Buildings.First(b => b.Kind == 38);
            Vector3 kc = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            System.Func<Vector3, bool> inKeep = p => Mathf.Abs(p.x - kc.x) < keep.Width * S / 2 && Mathf.Abs(p.z - kc.z) < keep.Depth * S / 2;
            System.Func<Vector3, Vector3> settle = p =>
            {
                if (inKeep(p)) { var q = kc + (new Vector3(p.x, 0, p.z) - kc) * 0.3f; q.y = ShrineTop + 0.1f; return q; }   // on the shrine
                p.y = 0.1f;
                int x = Mathf.FloorToInt((p.x + HalfX) / S), z = Mathf.FloorToInt((p.z + HalfZ) / S);
                for (int i = 0; i < 4 && x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth && Plan.Cells[z * Plan.Width + x] != 0; i++)
                { p += (Vector3.zero - p).normalized * S; x = Mathf.FloorToInt((p.x + HalfX) / S); z = Mathf.FloorToInt((p.z + HalfZ) / S); }
                return p;
            };
            foreach (var e in Plan.Enemies) if (e.Position.y > 0.5f || inKeep(e.Position)) e.Position = settle(e.Position);
            foreach (var c in Plan.Chests) if (c.Position.y > 0.5f || inKeep(c.Position)) c.Position = settle(c.Position);
            if (Plan.Decorations != null) Plan.Decorations = Plan.Decorations.Where(d => d.Position.y < 0.5f && !inKeep(d.Position) && string.IsNullOrEmpty(d.BannerMaterial)).ToArray();
            Plan.Smithies = null;   // no forge in a ruin
            Plan.Paths = new FortPath[0];   // owner: no paved paths in a ruin
        }
        const float ShrineTop = 3.2f;

        void DaedricStructures()
        {
            var rng = new System.Random(LocationId * 7 + 3);
            DaedricWalls(rng);
            var towers = Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34).ToList();
            int first = rng.Next(3);
            for (int i = 0; i < towers.Count; i++)
            {
                var t = towers[i]; Vector3 c = Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f); float r = Mathf.Min(t.Width, t.Depth) * S / 2;
                switch ((first + i) % 3) { case 0: DaedricSpire(c, r, 1f); break; case 1: DaedricDome(c, r, 0); break; default: DaedricPillarRing(c, r, rng); break; }
                DaedricTowers++;
            }
            foreach (var b in Plan.Buildings.Where(b => b.Kind >= 40 && b.Kind <= 43)) DaedricGate(b, b.Step == Plan.MainGateStep);
            DaedricShrine(Plan.Buildings.First(b => b.Kind == 38));
        }

        // (DFU's runtime compiler rejects nullable optional parameters: plain overloads.)
        GameObject DBox(string name, Vector3 c, Vector3 size, int kind) { return DBox(name, c, size, kind, Quaternion.identity, true); }
        GameObject DBox(string name, Vector3 c, Vector3 size, int kind, Quaternion rotation, bool solid = true)
        {
            var go = Box(name, c, size, kind, null, rotation);
            if (!solid) go.GetComponent<Collider>().enabled = false;
            Batch200Pieces.Add(go); return go;
        }

        // --- walls ---------------------------------------------------------------------------------------------------------------
        void DaedricWalls(System.Random rng)
        {
            System.Func<int, int, bool> wall = (x, z) => x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth && Plan.Cells[z * Plan.Width + x] >= 10 && Plan.Cells[z * Plan.Width + x] <= 13;
            var done = new HashSet<int>();
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!wall(x, z) || done.Contains(z * Plan.Width + x)) continue;
                    bool alongX = wall(x + 1, z) || !wall(x, z + 1);
                    var run = new List<Vector2Int>();
                    for (var c = new Vector2Int(x, z); wall(c.x, c.y) && !done.Contains(c.y * Plan.Width + c.x); c += alongX ? Vector2Int.right : Vector2Int.up)
                    { run.Add(c); done.Add(c.y * Plan.Width + c.x); }
                    for (int i = 0; i < run.Count; )
                    {
                        int n = Mathf.Min(run.Count - i, 3 + rng.Next(3)); if (run.Count - i - n < 2) n = run.Count - i;
                        Vector3 a = Cell(run[i].x + 0.5f, 0, run[i].y + 0.5f), b = Cell(run[i + n - 1].x + 0.5f, 0, run[i + n - 1].y + 0.5f);
                        DaedricWallStretch((a + b) / 2, n * S, alongX, rng.NextDouble(), rng, i == 0, i + n >= run.Count);
                        i += n;
                    }
                }
        }
        void DaedricWallStretch(Vector3 mid, float length, bool alongX, double state, System.Random rng, bool startPillar, bool endPillar)
        {
            System.Func<float, float, float, Vector3> span = (l, ht, w) => alongX ? new Vector3(l, ht, w) : new Vector3(w, ht, l);
            Vector3 dir = alongX ? Vector3.right : Vector3.forward, across = alongX ? Vector3.forward : Vector3.right;
            DaedricWallStretches++;
            if (state < 0.15)   // broken away: a low plinth and tumbled blocks
            {
                DBox("Daedric wall plinth", mid + Vector3.up * 0.2f, span(length, 0.4f, 1.4f), DaedricDark);
                for (int k = 0; k < 3; k++)
                    DBox("Daedric wall rubble", mid + dir * ((float)rng.NextDouble() - 0.5f) * length + across * ((float)rng.NextDouble() - 0.5f) * 2.4f + Vector3.up * 0.3f,
                        new Vector3(0.9f, 0.6f, 0.7f), DaedricBlocks, Quaternion.Euler(rng.Next(-15, 15), rng.Next(360), rng.Next(-12, 12)));
                return;
            }
            bool crumbled = state < 0.4; float h = crumbled ? 1.3f + (float)rng.NextDouble() * 0.6f : 2.6f;
            DBox("Daedric wall plinth", mid + Vector3.up * 0.225f, span(length, 0.45f, 1.5f), DaedricDark);
            DBox("Daedric wall", mid + Vector3.up * (0.45f + h / 2), span(length, h, 1.0f), DaedricBlocks);
            if (h > 1.6f) DBox("Daedric wall panel", mid + Vector3.up * (0.45f + h / 2 - 0.05f), span(length - 0.7f, h - 0.9f, 1.06f), DaedricSwirl, Quaternion.identity, false);
            if (!crumbled) DBox("Daedric wall coping", mid + Vector3.up * (0.45f + h + 0.11f), span(length + 0.05f, 0.22f, 1.22f), DaedricDark);
            else DBox("Daedric wall rubble", mid + across * (rng.Next(2) * 2 - 1) * 1.3f + Vector3.up * 0.28f, new Vector3(0.8f, 0.55f, 0.7f), DaedricBlocks, Quaternion.Euler(8, rng.Next(360), -10));
            foreach (float s in new[] { -0.5f, 0.5f })
            {
                if ((s < 0 && !startPillar) || (s > 0 && !endPillar && rng.Next(3) > 0)) continue;
                Vector3 p = mid + dir * (s * length);
                float ph = 4.0f + (float)rng.NextDouble() * 0.8f;
                DBox("Daedric wall pillar", p + Vector3.up * (ph / 2), new Vector3(1.3f, ph, 1.3f), DaedricBlocks);
                DBox("Daedric pillar capital", p + Vector3.up * (ph + 0.15f), new Vector3(1.6f, 0.3f, 1.6f), DaedricDark);
                Batch200Pieces.Add(Prism("Daedric pillar spike", p, 0.55f, 4, 45, ph + 0.3f, ph + 1.3f, DaedricSwirl, true, 0, 0.04f));
            }
        }

        // --- towers --------------------------------------------------------------------------------------------------------------
        // Stepped spire: tapered square core, a ledge, a crown of standing slabs and four curling blade fins.
        void DaedricSpire(Vector3 c, float r, float scale, float y0 = 0)
        {
            Material swirl = Surface(DaedricSwirl);
            Batch200Pieces.Add(Prism("Daedric spire plinth", c, r * 0.92f, 8, 22.5f, y0, y0 + 0.6f * scale, DaedricDark, true));
            float core = r * 0.58f, top = y0 + 8 * scale;
            Batch200Pieces.Add(Prism("Daedric spire core", c, core, 4, 45, y0 + 0.6f * scale, top, DaedricBlocks, true, 0, core * 0.82f));
            Batch200Pieces.Add(Prism("Daedric spire band", c, core * 1.04f, 4, 45, y0 + 3.2f * scale, y0 + 5.6f * scale, DaedricSwirl, false, core * 0.8f, core * 0.92f));   // inner: closed below and above
            Batch200Pieces.Add(Prism("Daedric spire ledge", c, core * 1.35f, 4, 45, top, top + 0.5f * scale, DaedricDark, true, core * 0.6f));   // owner: not see-through from below
            float baseY = top + 0.5f * scale;
            DBox("Daedric spire crown", c + Vector3.up * (baseY + 3.2f * scale), new Vector3(1.1f, 6.4f, 1.1f) * scale, DaedricBlocks);
            Batch200Pieces.Add(Prism("Daedric spire point", c, 0.8f * scale, 4, 45, baseY + 6.4f * scale, baseY + 7.8f * scale, DaedricSwirl, true, 0, 0.04f));
            for (int k = 0; k < 4; k++)
            {
                Quaternion turn = Quaternion.Euler(0, 45 + k * 90, 0); float hgt = (3.6f + (k % 2) * 1.4f) * scale;
                Vector3 slab = c + turn * Vector3.forward * 0.85f * scale + Vector3.up * (baseY + hgt / 2);
                DBox("Daedric spire slab", slab, new Vector3(0.8f, hgt, 0.5f) * scale, DaedricSwirl, turn * Quaternion.Euler(-5, 0, 0));
                // A blade fin from each ledge corner, sweeping out and curling up.
                Vector3 corner = c + turn * Vector3.forward * core * 1.3f + Vector3.up * baseY, tangent = turn * Vector3.right;
                Curve("Daedric spire fin", corner, (turn * Vector3.forward * 0.55f + Vector3.up * 0.75f) * scale, Quaternion.AngleAxis(-13, tangent), 6, 0.34f * scale, 0.045f * scale, swirl);
            }
            if (y0 == 0)   // claws rising from the plinth and hugging the core
                for (int k = 0; k < 4; k++)
                {
                    Quaternion turn = Quaternion.Euler(0, k * 90, 0); Vector3 outward = turn * Vector3.forward, tangent = turn * Vector3.right;
                    Curve("Daedric spire claw", c + outward * (core + 0.55f) + Vector3.up * 0.6f, (Vector3.up * 0.8f + outward * 0.18f) * scale, Quaternion.AngleAxis(9, tangent), 5, 0.4f * scale, 0.06f * scale, swirl);
                }
        }
        // Ribbed dome cage: a ring of flared legs, a ring beam, ribs arching to a crown.
        void DaedricDome(Vector3 c, float r, float y0)
        {
            Material blocks = Surface(DaedricBlocks);
            float ring = r * 0.75f;
            Batch200Pieces.Add(Prism("Daedric dome plinth", c, r * 0.95f, 10, 0, y0, y0 + 0.5f, DaedricDark, true));
            for (int k = 0; k < 6; k++)
            {
                Vector3 at = Around(c, ring, k * 60, 0), outward = (at - c).normalized; var face = Quaternion.LookRotation(outward);
                DBox("Daedric dome leg", at + Vector3.up * (y0 + 0.5f + 1.8f), new Vector3(0.8f, 3.6f, 0.9f), DaedricBlocks, face * Quaternion.Euler(-5, 0, 0));
                DBox("Daedric dome foot", at + outward * 0.1f + Vector3.up * (y0 + 0.8f), new Vector3(1.1f, 0.6f, 1.25f), DaedricDark, face);
            }
            float beam = y0 + 0.5f + 3.6f;
            Batch200Pieces.Add(Prism("Daedric dome ring", c, ring + 0.6f, 12, 15, beam - 0.2f, beam + 0.4f, DaedricSwirl, false, ring - 0.55f));
            for (int k = 0; k < 4; k++)
            {
                Vector3 foot = Around(c, ring, 22.5f + k * 90, beam + 0.4f), inward = new Vector3(c.x - foot.x, 0, c.z - foot.z).normalized;
                Vector3 tangent = Vector3.Cross(Vector3.up, inward);
                Curve("Daedric dome rib", foot, Vector3.up * 0.95f + inward * 0.12f, Quaternion.AngleAxis(12.5f, tangent), 7, 0.5f, 0.02f, blocks);   // curling in over the dome
            }
        }
        // A ring of pillars under a lintel ring, two of them broken short, a fallen drum beside, crescent horns on the ring.
        void DaedricPillarRing(Vector3 c, float r, System.Random rng)
        {
            float ring = r * 0.75f, h = 5.0f;
            Batch200Pieces.Add(Prism("Daedric ring plinth", c, r * 0.95f, 10, 0, 0, 0.5f, DaedricDark, true));
            int broken = rng.Next(8);
            for (int k = 0; k < 8; k++)
            {
                bool shortOne = k == broken || k == (broken + 3) % 8;
                Batch200Pieces.Add(Prism("Daedric ring column", Around(c, ring, k * 45, 0), 0.42f, 8, 0, 0.5f, shortOne ? 2.2f : 0.5f + h, DaedricBlocks, true, 0, 0.36f));
            }
            Batch200Pieces.Add(Prism("Daedric ring lintel", c, ring + 0.55f, 16, 0, 0.5f + h, 0.5f + h + 0.6f, DaedricSwirl, false, ring - 0.5f));
            Material swirl = Surface(DaedricSwirl);
            foreach (float s in new[] { -1f, 1f })
                Curve("Daedric ring horn", c + Vector3.right * s * ring + Vector3.up * (0.5f + h + 0.6f), new Vector3(s * 0.2f, 0.8f, 0), Quaternion.Euler(0, 0, s * 15), 6, 0.45f, 0.06f, swirl);
            DBox("Daedric fallen column", Around(c, r + 1.6f, rng.Next(360), 0.4f), new Vector3(0.8f, 0.8f, 2.6f), DaedricBlocks, Quaternion.Euler(0, rng.Next(180), 90));
        }

        // --- gate ----------------------------------------------------------------------------------------------------------------
        void DaedricGate(FortBuilding b, bool main)
        {
            Vector3 p = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f); var rotation = Quaternion.Euler(0, b.Yaw, 0);
            Material swirl = Surface(DaedricSwirl);
            foreach (float s in new[] { -1f, 1f })
            {
                Vector3 pier = p + rotation * new Vector3(s * 2.6f, 0, 0);
                DBox("Daedric gate pier plinth", pier + Vector3.up * 0.25f, new Vector3(2.2f, 0.5f, 2.6f), DaedricDark, rotation);
                DBox("Daedric gate pier", pier + Vector3.up * (0.5f + 2.3f), new Vector3(1.6f, 4.6f, 2.0f), DaedricBlocks, rotation);
                DBox("Daedric gate pier panel", pier + Vector3.up * 2.5f, new Vector3(1.66f, 3.0f, 2.06f), DaedricSwirl, rotation, false);
                DBox("Daedric gate pier capital", pier + Vector3.up * (5.1f + 0.15f), new Vector3(2.0f, 0.3f, 2.4f), DaedricDark, rotation);
                // The crescent: up from the pier's inner edge, curling over the way in; the two tips never meet.
                Curve("Daedric gate crescent", pier + rotation * new Vector3(-s * 0.55f, 5.3f, 0), rotation * new Vector3(s * 0.05f, 0.85f, 0),
                    rotation * Quaternion.Euler(0, 0, s * 22) * Quaternion.Inverse(rotation), 4, 0.6f, 0.07f, swirl);   // tips ~1 m apart
                if (!main) continue;
                Plaque("Daedric gate face", pier + rotation * new Vector3(0, 4.15f, -1.04f), rotation * Vector3.back, 0.95f, 1.1f, DaedricFace);
                var art = DungeonArt.Texture("daedric_banner");
                if (art != null) Hang("daedric_banner", art, pier + rotation * new Vector3(0, 3.55f, -1.06f), rotation * Vector3.back, 1.15f);
                Vector3 bowl = p + rotation * new Vector3(s * 4.3f, 0, -2.4f);
                Batch200Pieces.Add(Prism("Daedric brazier", bowl, 0.45f, 8, 0, 0, 0.9f, DaedricDark, false, 0, 0.6f));
                Batch200Pieces.Add(Disc("Daedric brazier coals", bowl, 0.58f, 8, 0, 0.88f, DaedricLava, true));
                PlaceFlat("Daedric brazier fire", 210, 2, bowl + Vector3.up * 0.9f, transform);
            }
            if (!main) return;
            Arrival = p + rotation * Vector3.back * (b.Depth * S / 2 + 5); Courtyard = p + rotation * Vector3.forward * (b.Depth * S / 2 + 3);
            ArrivalYaw = b.Yaw; TravelArrival = Arrival;
        }
        // A flat picture (a carved face) on a wall face: a quad showing the whole texture once.
        void Plaque(string name, Vector3 at, Vector3 facing, float w, float h, int kind)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Quad); go.name = name; Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(transform, false); go.transform.localPosition = at; go.transform.localRotation = Quaternion.LookRotation(-facing);
            go.transform.localScale = new Vector3(w, h, 1); go.GetComponent<Renderer>().sharedMaterial = Surface(kind); Batch200Pieces.Add(go);
        }

        // --- shrine (the keep) ---------------------------------------------------------------------------------------------------
        void DaedricShrine(FortBuilding keep)
        {
            Vector3 c = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f); float w = keep.Width * S, d = keep.Depth * S;
            Vector3 toGate = Courtyard - c; toGate.y = 0;   // the front faces the main gate's way in
            Vector3 f = Mathf.Abs(toGate.x) > Mathf.Abs(toGate.z) ? new Vector3(Mathf.Sign(toGate.x), 0, 0) : new Vector3(0, 0, Mathf.Sign(toGate.z));
            Vector3 side = Vector3.Cross(Vector3.up, f); var face = Quaternion.LookRotation(f);
            float s1 = Mathf.Min(w, d) - 0.6f, s2 = s1 - 4, s3 = s2 - 3.6f;
            DBox("Daedric shrine base", c + Vector3.up * 0.6f, new Vector3(s1, 1.2f, s1), DaedricDark);
            DBox("Daedric shrine tier", c + Vector3.up * 1.8f, new Vector3(s2, 1.2f, s2), DaedricBlocks);
            DBox("Daedric shrine band", c + Vector3.up * 1.8f, new Vector3(s2 + 0.06f, 0.5f, s2 + 0.06f), DaedricSwirl, Quaternion.identity, false);
            DBox("Daedric shrine top", c + Vector3.up * 2.8f, new Vector3(s3, 0.8f, s3), DaedricDark);
            DBox("Daedric shrine paving", c + Vector3.up * (ShrineTop + 0.02f), new Vector3(s3 - 0.3f, 0.04f, s3 - 0.3f), DaedricPave);
            // The stair up the front, cheek walls either side.
            Vector3 top = c + f * (s3 / 2 - 0.2f) + Vector3.up * ShrineTop, foot = c + f * (s1 / 2 + 3.4f);
            Stairs("Daedric shrine stair", foot, top, 3.0f, DaedricBlocks, DaedricDark);
            float run = Vector3.Distance(new Vector3(foot.x, 0, foot.z), new Vector3(top.x, 0, top.z)), pitch = Mathf.Atan2(ShrineTop, run) * Mathf.Rad2Deg;
            foreach (float s in new[] { -1f, 1f })
                DBox("Daedric stair cheek", (foot + top) / 2 + side * s * 1.85f + Vector3.up * 0.35f, new Vector3(0.7f, 0.7f, Mathf.Sqrt(run * run + ShrineTop * ShrineTop) + 0.3f), DaedricSwirl, face * Quaternion.Euler(-pitch, 0, 0));
            KeepFoot = foot; KeepTop = top - f * 1.2f;
            // On top: a dome cage over the altar; two small spires behind on the base tier.
            DaedricDome(c - f * 0.4f, Mathf.Min(3.3f, s3 / 2 - 0.4f), ShrineTop);
            DBox("Daedric altar", c - f * 0.4f + Vector3.up * (ShrineTop + 0.5f + 0.45f), new Vector3(1.6f, 0.9f, 0.9f), DaedricDark, face);
            Batch200Pieces.Add(Prism("Daedric altar gem", c - f * 0.4f, 0.18f, 6, 0, ShrineTop + 1.4f, ShrineTop + 1.75f, DaedricLava, true, 0, 0.02f));
            foreach (float s in new[] { -1f, 1f }) DaedricSpire(c - f * (s1 / 2 - 1.6f) + side * s * (s1 / 2 - 1.6f), 1.5f, 0.5f, 1.2f);
            // The way down: a dark doorway in the base beside the stair.
            Vector3 door = c + f * (s1 / 2) + side * (s1 / 4 + 0.6f);
            var root = new GameObject("Daedric shrine door"); root.transform.SetParent(transform, false); root.transform.localPosition = door; root.transform.localRotation = Quaternion.LookRotation(-f);
            movingGeometry.Add(root.transform); EntranceStructure = root; EntranceStyle = "Daedric";
            foreach (float s in new[] { -1f, 1f }) Box("Daedric door jamb", new Vector3(s * 0.95f, 1.05f, -0.15f), new Vector3(0.45f, 2.1f, 0.5f), DaedricBlocks, root.transform);
            Box("Daedric door lintel", new Vector3(0, 2.25f, -0.15f), new Vector3(2.4f, 0.4f, 0.55f), DaedricDark, root.transform);
            Box("Daedric door dark", new Vector3(0, 0.95f, 0.02f), new Vector3(1.45f, 1.9f, 0.04f), 6, root.transform).GetComponent<Collider>().enabled = false;
            CellarDoor = Box("Daedric shrine iron door", new Vector3(0, 0.95f, -0.05f), new Vector3(1.4f, 1.85f, 0.06f), 4, root.transform);
            EntranceDoor(root.transform, new Vector3(0, 0.95f, -0.05f), new Vector3(1.5f, 1.9f, 0.6f));
            if (Plan.Sealed) Boards(root.transform, new Vector3(0, 0.95f, -0.12f), new Vector3(1.9f, 1.8f, 0.2f), false);
        }

        // --- the court (BuildBatch200) ---------------------------------------------------------------------------------------------
        void DaedricCourt(System.Random rng)
        {
            Material swirl = Surface(DaedricSwirl); Vector3 at;
            for (int k = 0; k < 2; k++)
                if (CourtSpot(rng, new Vector3(5.6f, 6.5f, 2.0f), 6, out at))
                {
                    var turn = Quaternion.Euler(0, rng.Next(180), 0);
                    foreach (float s in new[] { -1f, 1f })
                    {
                        DBox("Daedric arch foot", at + turn * new Vector3(s * 2.1f, 0.6f, 0), new Vector3(0.9f, 1.2f, 0.9f), DaedricDark, turn);
                        Curve("Daedric crescent horn", at + turn * new Vector3(s * 2.1f, 1.2f, 0), turn * new Vector3(s * 0.05f, 1.0f, 0), turn * Quaternion.Euler(0, 0, s * 20) * Quaternion.Inverse(turn), 4, 0.6f, 0.09f, swirl);   // tips ~0.8 m apart
                    }
                    Physics.SyncTransforms();
                }
            for (int k = 0; k < 6; k++)
                if (CourtSpot(rng, new Vector3(1.4f, 3.5f, 1.4f), 5, out at))
                {
                    float h = 1.2f + (float)rng.NextDouble() * 3.0f;
                    Batch200Pieces.Add(Prism("Daedric broken pillar", at, 0.55f, 8, rng.Next(45), 0, h, DaedricBlocks, true, 0, 0.45f));
                    if (rng.Next(2) == 0) DBox("Daedric pillar drum", at + new Vector3(1.4f, 0.35f, 0.4f), new Vector3(0.9f, 0.7f, 0.9f), DaedricBlocks, Quaternion.Euler(0, rng.Next(90), 88));
                    Physics.SyncTransforms();
                }
            // Hanging corpses: on gibbet posts in the court, and pinned on the walls' inner faces.
            // owner round 4: the gibbets stand clear of the walls (3.5 m), and their corpses turn to face the onlooker (billboards).
            System.Func<Vector3, bool> clearOfWalls = q =>
            {
                for (int i = 0; i < Plan.Cells.Length; i++)
                {
                    int kk = Plan.Cells[i]; if (!((kk >= 10 && kk <= 13) || (kk >= 30 && kk <= 43))) continue;
                    if (Vector3.Distance(Cell(i % Plan.Width + 0.5f, 0, i / Plan.Width + 0.5f), q) < 3.5f + S / 2) return false;
                }
                return true;
            };
            for (int k = 0; k < 3; k++)
                if (CourtSpot(rng, new Vector3(2.4f, 4.4f, 1.2f), 6, out at, clearOfWalls))
                {
                    var turn = Quaternion.Euler(0, rng.Next(360), 0);
                    DBox("Daedric gibbet post", at + Vector3.up * 2.1f, new Vector3(0.28f, 4.2f, 0.28f), 2, turn);
                    DBox("Daedric gibbet arm", at + turn * new Vector3(0.75f, 4.05f, 0), new Vector3(1.6f, 0.22f, 0.22f), 2, turn);
                    var art = "undead_banner_" + (1 + rng.Next(3)); var picture = DungeonArt.Texture(art);
                    if (picture != null) { Hang(art, picture, at + turn * new Vector3(1.35f, 3.95f, 0), turn * Vector3.forward, 0.95f).AddComponent<FortFaceCamera>(); DaedricCorpses++; }
                    Physics.SyncTransforms();
                }
            // Corpse banners flat on the walls' inner faces (never turning), at random heights; the foot always clears the ground.
            var walls = GetComponentsInChildren<Renderer>().Where(r => r.name == "Daedric wall" && r.bounds.size.y > 2.4f).OrderBy(r => rng.Next()).Take(5).ToList();
            foreach (var r in walls)
            {
                Vector3 mid = transform.InverseTransformPoint(r.bounds.center); bool alongX = r.bounds.size.x > r.bounds.size.z;
                Vector3 inward = alongX ? new Vector3(0, 0, -Mathf.Sign(mid.z)) : new Vector3(-Mathf.Sign(mid.x), 0, 0);
                var art = "undead_banner_" + (1 + rng.Next(3)); var picture = DungeonArt.Texture(art); if (picture == null) continue;
                float width = 0.85f, height = width * picture.height / picture.width, wallTop = transform.InverseTransformPoint(r.bounds.max).y;
                float lowest = height + 0.35f, highest = wallTop - 0.08f; if (highest < lowest) continue;   // too short a wall for it
                float top = lowest + (float)rng.NextDouble() * (highest - lowest);
                Vector3 along = alongX ? Vector3.right : Vector3.forward; float slide = ((float)rng.NextDouble() - 0.5f) * Mathf.Max(0, Mathf.Max(r.bounds.size.x, r.bounds.size.z) - 1.6f);
                var go = Hang(art, picture, new Vector3(mid.x, top, mid.z) + along * slide + inward * 0.6f, inward, width);
                if (PinToWall(go)) DaedricCorpses++;
            }
        }
    }

    // A hanging picture that turns about its top to face the camera, like Daggerfall's flats (1.0.5: Daedric gibbet corpses).
    public sealed class FortFaceCamera : MonoBehaviour
    {
        void LateUpdate()
        {
            var cam = Camera.main; if (cam == null) return;
            Vector3 to = cam.transform.position - transform.position; to.y = 0;
            if (to.sqrMagnitude > 0.01f) transform.rotation = Quaternion.LookRotation(-to.normalized, Vector3.up);
        }
    }
}
