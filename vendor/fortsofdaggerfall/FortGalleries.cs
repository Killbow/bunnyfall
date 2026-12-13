using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner): wider wall walks. Along the inner face of the high curtain (cells 10/12) a timber gallery 1.2 m wide runs flush
    // with the walk, on diagonal braces. A cell gets one only where the yard beside it is open (no keep, hall, stair, ladder or prop in
    // the deck or under it). In about two forts in five, two cells of one longer gallery are rotten and give way under the walker.
    public partial class FortLevel
    {
        public int GalleryCells { get; private set; }
        public GameObject RottenGallery { get; private set; }
        public DungeonCollapse GalleryCollapse { get; private set; }

        void WallGalleries()
        {
            if (Timber || Plan.Scenario == "Daedric" || !string.IsNullOrEmpty(Plan.Special)) return;   // specials keep their authored walks
            const float top = 6.0f, thick = 0.16f;
            System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
            var rng = new System.Random(LocationId * 13 + 5);
            Physics.SyncTransforms();
            // Open runs: walk cells in a line, each with open yard on the same side.
            // 1.0.5 (owner round 4): every cell that can take one gets a walk - single cells too - as wide as fits (1.2, 0.9 or 0.6 m:
            // a narrower strip squeezes past a stair or a building); a run keeps one width.
            var runs = new List<KeyValuePair<Vector2Int[], Vector2Int>>();   // cells, inside direction
            var widths = new Dictionary<Vector2Int[], float>();
            System.Func<Vector2Int, Vector2Int, float> widest = (c, n) => new[] { 1.2f, 0.9f, 0.6f }.FirstOrDefault(w => Fits(c, n, kind, w, top));
            foreach (var along in new[] { new Vector2Int(1, 0), new Vector2Int(0, 1) })
                foreach (var n in new[] { new Vector2Int(along.y, along.x), new Vector2Int(-along.y, -along.x) })
                {
                    var seen = new HashSet<int>();
                    for (int z = 0; z < Plan.Depth; z++)
                        for (int x = 0; x < Plan.Width; x++)
                        {
                            var first = new Vector2Int(x, z); if (seen.Contains(z * Plan.Width + x)) continue;
                            float w = widest(first, n); if (w <= 0) continue;
                            var run = new List<Vector2Int>();
                            for (Vector2Int c = first; !seen.Contains(c.y * Plan.Width + c.x) && widest(c, n) == w; c += along) { seen.Add(c.y * Plan.Width + c.x); run.Add(c); }
                            var cells = run.ToArray(); runs.Add(new KeyValuePair<Vector2Int[], Vector2Int>(cells, n)); widths[cells] = w;
                        }
                }
            var rottenRun = runs.Where(r => r.Key.Length >= 5 && widths[r.Key] >= 1.2f).OrderBy(r => rng.Next()).FirstOrDefault();
            bool rotten = rottenRun.Key != null && rng.NextDouble() < 0.4;
            // 1.0.5 (owner round 5): decks are laid out first and built after. Two runs meeting at an inside corner both covered the
            // corner square (flickering), a run turning round an outside corner left the square between the two open, and a run
            // ending at a drum tower left the corner of the tower's footprint open.
            var decks = new List<GalleryDeck>();
            var sides = new Dictionary<Vector2Int, List<KeyValuePair<Vector2Int, float>>>();   // wall cell -> its gallery sides and widths
            foreach (var r in runs)
            {
                var cells = r.Key; Vector2Int n = r.Value; float width = widths[cells];
                foreach (var c in cells) { if (!sides.ContainsKey(c)) sides[c] = new List<KeyValuePair<Vector2Int, float>>(); sides[c].Add(new KeyValuePair<Vector2Int, float>(n, width)); }
                int cut = rotten && cells == rottenRun.Key ? cells.Length / 2 - 1 : -1;   // two rotten cells in the middle
                foreach (var part in cut < 0 ? new[] { cells } : new[] { cells.Take(cut).ToArray(), cells.Skip(cut).Take(2).ToArray(), cells.Skip(cut + 2).ToArray() })
                {
                    if (part.Length == 0) continue;
                    Vector3 a = Cell(part[0].x + 0.5f, 0, part[0].y + 0.5f), b = Cell(part[part.Length - 1].x + 0.5f, 0, part[part.Length - 1].y + 0.5f);
                    Vector3 mid = (a + b) / 2 + new Vector3(n.x, 0, n.y) * (S / 2 + width / 2); float length = (b - a).magnitude + S;
                    Vector3 size = n.x == 0 ? new Vector3(length, 0, width) : new Vector3(width, 0, length);
                    decks.Add(new GalleryDeck { Cells = part, N = n, Width = width, Weak = cut >= 0 && part[0] == cells[cut], Min = mid - size / 2, Max = mid + size / 2, Top = top });
                }
            }
            // Outside corners: a wall cell with walks on two adjoining sides gets the square between them.
            foreach (var pair in sides)
                foreach (var p in pair.Value)
                    foreach (var q in pair.Value)
                    {
                        if (p.Key.x == 0 || q.Key.y == 0) continue;   // p across x, q across z: each pair once
                        var diag = pair.Key + p.Key + q.Key; if (kind(diag.x, diag.y) != 0 || !InsideCourt(diag)) continue;
                        Vector3 at = Cell(pair.Key.x + 0.5f, 0, pair.Key.y + 0.5f) + new Vector3(p.Key.x, 0, 0) * (S / 2 + p.Value / 2) + new Vector3(0, 0, q.Key.y) * (S / 2 + q.Value / 2);
                        Vector3 size = new Vector3(p.Value, 0, q.Value);
                        if (!Clear(at + Vector3.up * (top - 0.3f), new Vector3(size.x - 0.1f, 0.5f, size.z - 0.1f), "Wall gallery deck", "Wall gallery corbel")) continue;
                        decks.Add(new GalleryDeck { Cells = new Vector2Int[0], N = p.Key, Width = p.Value, Min = at - size / 2, Max = at + size / 2, Top = top });
                    }
            // Inside corners: the overlap is cut off the deck it crosses from side to side.
            for (int i = 0; i < decks.Count; i++)
                for (int j = 0; j < i; j++)
                {
                    var d = decks[i]; var e = decks[j]; if (d.Weak || e.Weak) continue;
                    float ix = Mathf.Min(d.Max.x, e.Max.x) - Mathf.Max(d.Min.x, e.Min.x), iz = Mathf.Min(d.Max.z, e.Max.z) - Mathf.Max(d.Min.z, e.Min.z);
                    if (ix > 0.01f && iz > 0.01f && !d.TrimBy(e)) e.TrimBy(d);
                }
            // A run ending at a drum tower goes on to the drum (a separate piece just under the drum's deck, which it runs into).
            foreach (var d in decks.ToList())
            {
                if (d.Weak || d.Cells.Length == 0) continue;
                bool alongX = d.N.x == 0; var step = alongX ? new Vector2Int(1, 0) : new Vector2Int(0, 1);   // a run's cells go up along it
                foreach (int sign in new[] { -1, 1 })
                {
                    var beyond = sign < 0 ? d.Cells[0] - step : d.Cells[d.Cells.Length - 1] + step;
                    var t = Plan.Buildings.FirstOrDefault(o => o.Kind >= 30 && o.Kind <= 34 && beyond.x >= o.X && beyond.x < o.X + o.Width && beyond.y >= o.Z && beyond.y < o.Z + o.Depth);
                    if (t == null) continue;
                    string style = StyleOf(t); if (style == "Square" || style == "Machicolated" || style == "RoundHollow") continue;
                    float apothem = Mathf.Min(t.Width, t.Depth) * S / 2;
                    float radius = (style == "Octagonal" ? apothem / Mathf.Cos(22.5f * Mathf.Deg2Rad) : style == "DesertTaper" ? apothem * 0.86f : apothem) + 0.05f;
                    Vector3 tc = Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f);
                    float across0 = alongX ? Mathf.Abs(d.Min.z - tc.z) : Mathf.Abs(d.Min.x - tc.x), across1 = alongX ? Mathf.Abs(d.Max.z - tc.z) : Mathf.Abs(d.Max.x - tc.x);
                    float near = Mathf.Min(across0, across1), far = Mathf.Max(across0, across1); if (near >= radius) continue;
                    float reach = Mathf.Sqrt(radius * radius - (far < radius ? far * far : near * near));
                    float end = sign > 0 ? (alongX ? d.Max.x : d.Max.z) : (alongX ? d.Min.x : d.Min.z), drum = (alongX ? tc.x : tc.z) - sign * reach;
                    if ((drum - end) * sign < 0.05f) continue;
                    var ext = new GalleryDeck { Cells = new Vector2Int[0], N = d.N, Width = d.Width, Min = d.Min, Max = d.Max, Top = top - (alongX ? 0.015f : 0.025f) };   // two runs' pieces cross inside a corner drum: not at one height
                    if (alongX) { ext.Min.x = Mathf.Min(end, drum); ext.Max.x = Mathf.Max(end, drum); } else { ext.Min.z = Mathf.Min(end, drum); ext.Max.z = Mathf.Max(end, drum); }
                    decks.Add(ext);
                }
            }
            foreach (var d in decks)
            {
                if (d.Max.x - d.Min.x < 0.05f || d.Max.z - d.Min.z < 0.05f) continue;   // cut away whole
                Vector3 n = new Vector3(d.N.x, 0, d.N.y); float width = d.Width; bool weak = d.Weak; var part = d.Cells;
                Vector3 deckAt = (d.Min + d.Max) / 2 + Vector3.up * (d.Top - thick / 2), deckSize = new Vector3(d.Max.x - d.Min.x, thick, d.Max.z - d.Min.z);
                Transform parent = weak ? MovingPart("Rotten wall gallery", deckAt) : null;
                Vector3 o = weak ? -deckAt : Vector3.zero;   // a rotten stretch's pieces sit relative to its moving root
                // owner: a stone walk on a stone wall (the wall's trim stone on corbels); only the rotten stretch is timber.
                var deck = Box(weak ? "Rotten wall gallery deck" : d.Cells.Length > 0 ? "Wall gallery deck" : d.Top < top ? "Wall gallery join" : "Wall gallery corner", o + deckAt, deckSize, weak ? 2 : 1, parent);
                if (weak) deck.GetComponent<Renderer>().sharedMaterial = Rotten();
                // A brace under each cell: from the wall face 1.2 m down to the deck's outer edge.
                for (int i = 0; i < part.Length; i++)
                {
                    Vector3 c = Cell(part[i].x + 0.5f, 0, part[i].y + 0.5f);
                    if (!weak)
                    {
                        foreach (var step in new[] { new Vector2(width - 0.15f, 0.32f), new Vector2(width * 0.55f, 0.6f) })   // stepped corbels under the slab
                            Box("Wall gallery corbel", c + n * (S / 2 + step.x / 2) + Vector3.up * (top - thick - step.y / 2 - (step.y > 0.4f ? 0.32f : 0)),
                                Mathf.Abs(n.x) > 0 ? new Vector3(step.x, step.y, 0.55f) : new Vector3(0.55f, step.y, step.x), 0).GetComponent<Collider>().enabled = false;
                        continue;
                    }
                    Vector3 foot = c + n * (S / 2 + 0.05f) + Vector3.up * (top - 1.3f), head = c + n * (S / 2 + width - 0.15f) + Vector3.up * (top - thick);
                    var brace = Box("Rotten wall gallery brace", o + (foot + head) / 2, new Vector3(0.16f, 0.16f, (head - foot).magnitude), 2, parent, Quaternion.LookRotation(head - foot));
                    brace.GetComponent<Collider>().enabled = false;
                    brace.GetComponent<Renderer>().sharedMaterial = Rotten();
                }
                GalleryCells += part.Length;
                if (!weak) continue;
                RottenGallery = parent.gameObject;
                var creak = AudioAt(parent);
                Session.AddTouchplate(parent.gameObject, "gallery-creak", true, () =>
                {
                    PlayDs("rope-creak.ogg", parent.position);
                    if (PlayerTrod) DaggerfallUI.AddHUDText("The old timbers groan under your weight!");
                });
                GalleryCollapse = Session.AddCollapsingFloor("gallery-rotten", parent.gameObject, 1.0f);
                GalleryCollapse.Collapsing += () => { creak.PlayOneShot(SoundClips.FallHard); PlankBreak(parent.position); };
            }
            galleryDecks = decks.Where(d => !d.Weak && d.Cells.Length > 0 && d.Max.x - d.Min.x > 0.05f && d.Max.z - d.Min.z > 0.05f).ToList();
            FillGalleryGaps(galleryDecks, thick);
            if (GalleryCells > 0) Debug.Log("[Forts] " + Plan.Source + ": wall galleries on " + GalleryCells + " cells" + (RottenGallery != null ? " (two rotten)" : ""));
        }

        // Owner: no tower merlon stands across a way onto a walk. Each merlon of a tower or gatehouse top that has a walkable top
        // (wall walk, gallery, stair landing) just outside it, at deck height, is taken away.
        public int MerlonsOpened { get; private set; }
        void OpenTowerMerlons()
        {
            OpenCurtainMerlonsAtTops();
            Physics.SyncTransforms();
            var tops = Plan.Buildings.Where(b => (b.Kind >= 30 && b.Kind <= 34) || (b.Kind >= 40 && b.Kind <= 43)).Select(b => Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f)).ToList();
            // Owner round 5: a low-wall stair is steep (2.5 m up in ~2.2 m), so the probe below found nothing under the merlon it ends at.
            var stairs = GetComponentsInChildren<Renderer>().Where(s => s.enabled && s.name.StartsWith("Low wall stair")).Select(s => { var b = s.bounds; b.Expand(0.3f); return b; }).ToList();
            foreach (var r in GetComponentsInChildren<Renderer>().Where(r => r.enabled && (r.name == "Tower merlon" || r.name.EndsWith(" merlon") && !r.name.StartsWith("Curtain"))).ToList())
            {
                if (stairs.Any(sb => sb.Intersects(r.bounds))) { r.enabled = false; var sc = r.GetComponent<Collider>(); if (sc != null) sc.enabled = false; Destroy(r.gameObject); MerlonsOpened++; continue; }
                Vector3 at = transform.InverseTransformPoint(r.bounds.center); if (at.y < 5.5f || at.y > 8f || tops.Count == 0) continue;
                Vector3 c = tops.OrderBy(t => (new Vector3(t.x, at.y, t.z) - at).sqrMagnitude).First(), out1 = at - c; out1.y = 0;
                if (Mathf.Abs(out1.x) > Mathf.Abs(out1.z) * 1.5f) out1 = new Vector3(Mathf.Sign(out1.x), 0, 0); else if (Mathf.Abs(out1.z) > Mathf.Abs(out1.x) * 1.5f) out1 = new Vector3(0, 0, Mathf.Sign(out1.z)); else out1.Normalize();
                var probe = transform.TransformPoint(at + out1 * 0.8f + Vector3.up * 1.0f); RaycastHit hit;
                bool debug = System.Environment.GetEnvironmentVariable("FORTS_DEBUG_MERLONS") == "1";
                if (!Physics.Raycast(probe, -transform.up, out hit, 2.0f, ~0, QueryTriggerInteraction.Ignore) || hit.collider.name.EndsWith("merlon"))
                { if (debug) Debug.Log("[Forts] merlon kept " + r.name + " at " + at.ToString("F1") + ": " + (hit.collider == null ? "nothing below" : hit.collider.name)); continue; }
                float y = transform.InverseTransformPoint(hit.point).y, deck = at.y - r.bounds.extents.y;   // the merlon stands on the deck
                if (Mathf.Abs(y - deck) > 1.0f) { if (debug && y > 2) Debug.Log("[Forts] merlon kept " + r.name + " at " + at.ToString("F1") + ": " + hit.collider.name + " y " + y.ToString("F2") + " deck " + deck.ToString("F2")); continue; }   // ground, a yard roof: not a walk
                r.enabled = false; var col = r.GetComponent<Collider>(); if (col != null) col.enabled = false; Destroy(r.gameObject); MerlonsOpened++;
            }
        }

        // Inside the curtain: wall, tower or gate cells lie in at least three of the four directions (a breach or postern in the
        // curtain - which leaks InsideWalls' flood - does not turn the whole yard into the outside).
        internal bool InsideByRays(Vector2Int c)
        {
            int hits = 0;
            foreach (var d in new[] { Vector2Int.right, Vector2Int.left, Vector2Int.up, Vector2Int.down })
                for (var p = c + d; p.x >= 0 && p.y >= 0 && p.x < Plan.Width && p.y < Plan.Depth; p += d)
                {
                    int k = Plan.Cells[p.y * Plan.Width + p.x];
                    if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43)) { hits++; break; }
                }
            return hits >= 4;
        }
        // Inside the curtain: the courtyard flood (InsideWalls) when it holds; only when a breach leaks it, walled on all four sides.
        // (Owner round 4: rays alone counted a cell just outside a long wall as inside, and galleries ran on the outer face.)
        internal bool InsideCourt(Vector2Int c)
        {
            if (InsideWalls(Vector3.zero) || InsideWalls(Courtyard)) return InsideWalls(Cell(c.x + 0.5f, 0, c.y + 0.5f));
            return InsideByRays(c);
        }
        // Owner round 4: a low curtain (3.5 m, cells 11/13) meeting a tower or gatehouse top (6 m) gets a stair on its last two
        // cells, along the inner half of the wall top, up to the deck.
        public int LowWallStairs { get; private set; }
        void BuildLowWallStairs()
        {
            if (Timber || Plan.Scenario == "Daedric" || !string.IsNullOrEmpty(Plan.Special)) return;
            System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
            foreach (var b in Plan.Buildings.Where(t => (t.Kind >= 30 && t.Kind <= 34) || (t.Kind >= 40 && t.Kind <= 43)))
            {
                // Owner: one narrow stair per wall meeting the tower, in the middle of the wall top (a two-cell wall used to get two).
                var joins = new Dictionary<Vector2Int, List<Vector2Int>>();   // side of the tower -> wall cells against it
                for (int x = b.X - 1; x <= b.X + b.Width; x++)
                    for (int z = b.Z - 1; z <= b.Z + b.Depth; z++)
                    {
                        bool edgeX = x == b.X - 1 || x == b.X + b.Width, edgeZ = z == b.Z - 1 || z == b.Z + b.Depth;
                        if (edgeX == edgeZ) continue;
                        int k = kind(x, z); if (k != 11 && k != 13) continue;
                        var d = edgeX ? new Vector2Int(x < b.X ? 1 : -1, 0) : new Vector2Int(0, z < b.Z ? 1 : -1);   // towards the tower
                        if (!joins.ContainsKey(d)) joins[d] = new List<Vector2Int>();
                        joins[d].Add(new Vector2Int(x, z));
                    }
                foreach (var pair in joins)
                {
                    var d = pair.Key; Vector3 dir = new Vector3(d.x, 0, d.y);
                    // contiguous wall cells against this side; one stair for each run of them, at its middle
                    var cells = pair.Value.OrderBy(c => d.x != 0 ? c.y : c.x).ToList();
                    var runs = new List<List<Vector2Int>>();
                    foreach (var c in cells) { if (runs.Count > 0 && ((d.x != 0 ? c.y - runs.Last().Last().y : c.x - runs.Last().Last().x) == 1)) runs.Last().Add(c); else runs.Add(new List<Vector2Int> { c }); }
                    foreach (var run in runs)
                    {
                        Vector3 mid = Vector3.zero; foreach (var c in run) mid += Cell(c.x + 0.5f, 0, c.y + 0.5f); mid /= run.Count;
                        var near = run[run.Count / 2]; int k2 = kind(near.x - d.x, near.y - d.y); bool twoCells = k2 == 11 || k2 == 13;
                        Vector3 top = mid + dir * (S / 2 + 0.6f) + Vector3.up * 6.0f, foot = mid - dir * (twoCells ? S * 1.3f : S * 0.4f) + Vector3.up * 3.5f;
                        Stairs("Low wall stair", foot, top, 0.9f);
                        LowWallStairs++;
                    }
                }
            }
            BuildLowToHighStairs(kind);
        }
        // Owner round 5: a low curtain running into a high one (no tower between) left the high walk out of reach from the low one:
        // the same narrow stair on the low wall's last cell(s), up onto the high wall top.
        void BuildLowToHighStairs(System.Func<int, int, int> kind)
        {
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    int k = kind(x, z); if ((k != 11 && k != 13) || RottenWalkCell(x, z)) continue;
                    foreach (var d in new[] { new Vector2Int(1, 0), new Vector2Int(-1, 0), new Vector2Int(0, 1), new Vector2Int(0, -1) })
                    {
                        int h = kind(x + d.x, z + d.y); if ((h != 10 && h != 12) || RottenWalkCell(x + d.x, z + d.y)) continue;
                        int back = kind(x - d.x, z - d.y); bool twoCells = back == 11 || back == 13;
                        Vector3 dir = new Vector3(d.x, 0, d.y), mid = Cell(x + 0.5f, 0, z + 0.5f);
                        Stairs("Low wall stair", mid - dir * (twoCells ? S * 1.3f : S * 0.4f) + Vector3.up * 3.5f, mid + dir * (S / 2 + 0.6f) + Vector3.up * 6.0f, 0.9f);
                        LowWallStairs++;
                    }
                }
        }
        // The wall's own merlons where it meets a tower or gatehouse (within a metre of its footprint) stand across the way on.
        void OpenCurtainMerlonsAtTops()
        {
            Physics.SyncTransforms();
            var tops = Plan.Buildings.Where(b => (b.Kind >= 30 && b.Kind <= 34) || (b.Kind >= 40 && b.Kind <= 43)).ToList();
            var stairs = GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name.StartsWith("Low wall stair")).Select(r => r.bounds).ToList();
            foreach (var r in GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name == "Curtain merlon").ToList())
            {
                Vector3 at = transform.InverseTransformPoint(r.bounds.center);
                bool byTop = tops.Any(b => { Vector3 c = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f); return Mathf.Abs(at.x - c.x) < b.Width * S / 2 + 1.0f && Mathf.Abs(at.z - c.z) < b.Depth * S / 2 + 1.0f; });
                if (!byTop && !stairs.Any(sb => sb.Intersects(r.bounds)) && !WalkBothSides(r.transform)) continue;   // or a low-wall stair runs into it
                r.enabled = false; var col = r.GetComponent<Collider>(); if (col != null) col.enabled = false; Destroy(r.gameObject); MerlonsOpened++;
            }
        }
        // Owner round 5: a curtain merlon with walk on both sides of it (a junction, a gallery behind it) stands in the way.
        internal bool WalkBothSides(Transform merlon)
        {
            Vector3 at = merlon.localPosition, size = merlon.localScale; bool acrossX = size.x < size.z;
            Vector3 axis = acrossX ? Vector3.right : Vector3.forward; float half = (acrossX ? size.x : size.z) / 2 + 0.3f, foot = at.y - size.y / 2;
            foreach (float s in new[] { -1f, 1f })
            {
                RaycastHit hit; var from = transform.TransformPoint(new Vector3(at.x, foot + 1.0f, at.z) + axis * s * half);
                if (!Physics.Raycast(from, -transform.up, out hit, 1.6f, ~0, QueryTriggerInteraction.Ignore) || hit.normal.y < 0.6f || hit.collider.name.EndsWith("merlon")) return false;
                if (Mathf.Abs(transform.InverseTransformPoint(hit.point).y - foot) > 0.5f) return false;
            }
            return true;
        }
        // Owner round 5 ("put planks here to fill the gap"): a gallery that ends in the open with walk again within 2 m straight on
        // (a wall step, a tower set back, a stair head) is carried on to it, where nothing stands in the way.
        public int GalleryFills { get; private set; }
        void FillGalleryGaps(List<GalleryDeck> decks, float thick)
        {
            Physics.SyncTransforms();
            System.Func<Vector3, float, bool> walkAt = (local, y) =>
            {
                RaycastHit h; if (!Physics.Raycast(transform.TransformPoint(new Vector3(local.x, y + 0.6f, local.z)), -transform.up, out h, 1.0f, ~0, QueryTriggerInteraction.Ignore)) return false;
                return h.normal.y > 0.6f && !h.collider.name.EndsWith("merlon") && Mathf.Abs(transform.InverseTransformPoint(h.point).y - y) < 0.35f;
            };
            foreach (var d in decks)
            {
                bool alongX = d.N.x == 0; Vector3 run = alongX ? Vector3.right : Vector3.forward, across = alongX ? Vector3.forward : Vector3.right;
                Vector3 mid = (d.Min + d.Max) / 2; float half = (alongX ? d.Max.x - d.Min.x : d.Max.z - d.Min.z) / 2, wid = (alongX ? d.Max.z - d.Min.z : d.Max.x - d.Min.x) / 2;
                foreach (float sign in new[] { -1f, 1f })
                {
                    Vector3 end = mid + run * sign * half; end.y = d.Top;
                    // a wall face (merlons next to a tower are opened after this, so they do not count)
                    if (Physics.RaycastAll(transform.TransformPoint(end - run * sign * 0.1f + Vector3.up * 0.4f), transform.TransformDirection(run * sign), 0.5f, ~0, QueryTriggerInteraction.Ignore).Any(h => !h.collider.name.EndsWith("merlon") && !h.collider.name.Contains("adder"))) { if (System.Environment.GetEnvironmentVariable("FORTS_DEBUG_GALLERY") == "1") Debug.Log("[Forts] gallery end " + end.ToString("F1") + " faces " + string.Join(", ", Physics.RaycastAll(transform.TransformPoint(end - run * sign * 0.1f + Vector3.up * 0.4f), transform.TransformDirection(run * sign), 0.5f, ~0, QueryTriggerInteraction.Ignore).Select(h => h.collider.name).ToArray())); continue; }   // ladders in stairs are taken away later
                    if (walkAt(end + run * sign * 0.1f, d.Top))   // joined already
                    {
                        if (System.Environment.GetEnvironmentVariable("FORTS_DEBUG_GALLERY") == "1") { RaycastHit jh; Physics.Raycast(transform.TransformPoint(end + run * sign * 0.1f + Vector3.up * 0.6f), -transform.up, out jh, 1.0f, ~0, QueryTriggerInteraction.Ignore); Debug.Log("[Forts] gallery end " + end.ToString("F1") + " joined by " + (jh.collider != null ? jh.collider.name : "?")); }
                        continue;
                    }
                    float reach = -1;
                    for (float s = 0.15f; s <= 2.2f && reach < 0; s += 0.15f) if (walkAt(end + run * sign * s, d.Top) && (walkAt(end + run * sign * s + across * wid * 0.6f, d.Top) || walkAt(end + run * sign * s - across * wid * 0.6f, d.Top))) reach = s;
                    bool dbg = System.Environment.GetEnvironmentVariable("FORTS_DEBUG_GALLERY") == "1";
                    if (dbg) Debug.Log("[Forts] gallery end " + end.ToString("F1") + " dir " + (run * sign) + " reach " + reach.ToString("F2"));
                    if (reach < 0) continue;
                    while (reach > 0.03f && walkAt(end + run * sign * (reach - 0.03f), d.Top)) reach -= 0.03f;
                    Vector3 at = end + run * sign * reach / 2; at.y = 0;
                    Vector3 size = alongX ? new Vector3(reach, 0, wid * 2) : new Vector3(wid * 2, 0, reach);
                    // the ends stay 0.15 m clear of the check: a tower's corner stone and string course stand that far out of its face
                    Vector3 probe = alongX ? new Vector3(Mathf.Max(0.02f, size.x - 0.3f), 0.5f, Mathf.Max(0.02f, size.z - 0.06f)) : new Vector3(Mathf.Max(0.02f, size.x - 0.06f), 0.5f, Mathf.Max(0.02f, size.z - 0.3f));
                    if (!Clear(at + Vector3.up * (d.Top + 0.3f), probe, "Wall gallery deck", "Wall gallery corbel", "Wall gallery corner", "Wall gallery join", "Tower merlon", "Curtain merlon", "Banded corner stone", "Tower string course") && !ClearBut(at + Vector3.up * (d.Top + 0.3f), probe, "Postern", "Rampart stair", "Wall gallery", "merlon", "Banded corner stone", "Tower string course", "Tower corner pier"))
                    {
                        if (dbg) { var wb = WorldBounds(at + Vector3.up * (d.Top + 0.3f), probe); Debug.Log("[Forts] gallery fill blocked by " + string.Join(", ", Physics.OverlapBox(wb.center, wb.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore).Select(c => c.name).Concat(GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.bounds.Intersects(wb)).Select(r => r.name + "(r)")).Distinct().ToArray())); }
                        continue;
                    }
                    Box("Wall gallery fill", at + Vector3.up * (d.Top - 0.01f - thick / 2), size + Vector3.up * thick, 1); GalleryFills++;   // 1 cm under: where it meets another piece neither flickers
                    Physics.SyncTransforms();
                }
            }
        }
        // Clear, allowing every piece whose name starts with (or, for "merlon", ends with) one of the given words.
        bool ClearBut(Vector3 centre, Vector3 size, params string[] words)
        {
            System.Func<string, bool> ok = n => words.Any(w => w == "merlon" ? n.EndsWith(w) : n.StartsWith(w));
            var world = WorldBounds(centre, size);
            foreach (var c in Physics.OverlapBox(world.center, world.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore))
                if (!ok(c.name) && !(c is TerrainCollider)) return false;
            foreach (var r in GetComponentsInChildren<Renderer>())
                if (r.enabled && !ok(r.name) && r.bounds.Intersects(world)) return false;
            return true;
        }
        // Owner round 5: pieces built after OpenTowerMerlons (the rotten rampart, desert deck access, specials) can put walk on both
        // sides of a curtain merlon too; one last look before the stone is batched.
        List<GalleryDeck> galleryDecks;
        void LastMerlonSweep()
        {
            if (galleryDecks != null) FillGalleryGaps(galleryDecks, 0.16f);   // again: a postern or stair head built after the galleries
            Physics.SyncTransforms();
            foreach (var c in GetComponentsInChildren<Collider>().Where(c => c.enabled && c.name == "Curtain merlon").ToList())
                if (WalkBothSides(c.transform)) { c.enabled = false; var r = c.GetComponent<Renderer>(); if (r != null) r.enabled = false; Destroy(c.gameObject); MerlonsOpened++; }
        }
        // Owner 2026-11-22 (screenshot): a wall ladder leans on the wall face under a gallery (the placing ray at walk height - 0.35
        // passes below the 0.16 m deck), so its top came up through the deck and blocked the climb. Every gallery piece over a
        // ladder's climb loses the stretch in front of the ladder, its full width; the climber comes up through the gap.
        public int GalleryLadderCuts { get; private set; }
        void CutGalleriesAtLadders()
        {
            var ladders = GetComponentsInChildren<DungeonLadder>();
            if (ladders.Length == 0) return;
            foreach (var piece in GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name.StartsWith("Wall gallery") && r.transform.parent == transform).ToList())
            {
                Vector3 c = piece.transform.localPosition, s = piece.transform.localScale;
                bool alongX = s.x >= s.z; float lo = alongX ? c.x - s.x / 2 : c.z - s.z / 2, hi = alongX ? c.x + s.x / 2 : c.z + s.z / 2;
                var spans = new List<Vector2> { new Vector2(lo, hi) }; bool hit = false;
                foreach (var ladder in ladders)
                {
                    // The climb: the ladder's width plus 0.3 m each side, from its back to 1.0 m in front; the deck edge it leans on stays whole.
                    Vector3 foot = transform.InverseTransformPoint(ladder.transform.position);
                    if (c.y + s.y / 2 < foot.y + 0.3f || c.y - s.y / 2 > foot.y + ladder.Height) continue;
                    Vector3 right = transform.InverseTransformDirection(ladder.transform.right), front = transform.InverseTransformDirection(ladder.transform.forward);
                    float rx = Mathf.Abs(right.x) * (ladder.Width / 2 + 0.3f), rz = Mathf.Abs(right.z) * (ladder.Width / 2 + 0.3f);
                    Vector3 mid = foot + front * 0.51f; float fx = Mathf.Abs(front.x) * 0.49f, fz = Mathf.Abs(front.z) * 0.49f;
                    float minX = mid.x - rx - fx, maxX = mid.x + rx + fx, minZ = mid.z - rz - fz, maxZ = mid.z + rz + fz;
                    if (maxX <= c.x - s.x / 2 || minX >= c.x + s.x / 2 || maxZ <= c.z - s.z / 2 || minZ >= c.z + s.z / 2) continue;
                    float cutLo = alongX ? minX : minZ, cutHi = alongX ? maxX : maxZ; hit = true;
                    if (System.Environment.GetEnvironmentVariable("FORTS_DEBUG_GALLERY") == "1") Debug.Log("[Forts] cut " + piece.name + " " + c.ToString("F2") + " " + s.ToString("F2") + " for ladder at " + foot.ToString("F2") + " h " + ladder.Height + " front " + front.ToString("F1"));
                    spans = spans.SelectMany(p => new[] { new Vector2(p.x, Mathf.Min(p.y, cutLo)), new Vector2(Mathf.Max(p.x, cutHi), p.y) }).Where(p => p.y - p.x > 0.05f).ToList();
                }
                if (!hit) continue;
                // Destroy is deferred and BatchStone gathers enabled renderers, so switch the piece off first.
                piece.enabled = false; var col = piece.GetComponent<Collider>(); bool solid = col != null && col.enabled; if (col != null) col.enabled = false;
                Destroy(piece.gameObject); GalleryLadderCuts++;
                if (piece.name == "Wall gallery corbel") continue;   // a corbel under the gap goes whole
                foreach (var p in spans)
                {
                    Vector3 at = c, size = s; float m = (p.x + p.y) / 2, l = p.y - p.x;
                    if (alongX) { at.x = m; size.x = l; } else { at.z = m; size.z = l; }
                    var part = Box(piece.name, at, size, 1); part.GetComponent<Renderer>().sharedMaterial = piece.sharedMaterial;
                    if (!solid) part.GetComponent<Collider>().enabled = false;
                }
            }
            if (GalleryLadderCuts > 0) Debug.Log("[Forts] " + Plan.Source + ": " + GalleryLadderCuts + " gallery piece(s) cut for ladders");
        }
        // A gallery deck's floor (fort-local x/z) before it is built.
        class GalleryDeck
        {
            public Vector2Int[] Cells; public Vector2Int N; public float Width, Top; public bool Weak; public Vector3 Min, Max;
            // Cuts other's overlap off one end of this deck when other crosses it from side to side; false when it does not.
            public bool TrimBy(GalleryDeck other)
            {
                bool alongX = N.x == 0;
                float lo = alongX ? Min.z : Min.x, hi = alongX ? Max.z : Max.x, olo = alongX ? other.Min.z : other.Min.x, ohi = alongX ? other.Max.z : other.Max.x;
                if (olo > lo + 0.01f || ohi < hi - 0.01f) return false;
                float a = alongX ? Min.x : Min.z, b = alongX ? Max.x : Max.z, oa = alongX ? other.Min.x : other.Min.z, ob = alongX ? other.Max.x : other.Max.z;
                if (oa <= a + 0.01f) a = Mathf.Max(a, ob); else if (ob >= b - 0.01f) b = Mathf.Min(b, oa); else return false;
                if (alongX) { Min.x = a; Max.x = Mathf.Max(a, b); } else { Min.z = a; Max.z = Mathf.Max(a, b); }
                return true;
            }
        }
        // A walk cell with open yard on side n, and room for the deck and its braces there.
        bool Fits(Vector2Int c, Vector2Int n, System.Func<int, int, int> kind, float width, float top)
        {
            int k = kind(c.x, c.y); if (k != 10 && k != 12) return false;
            if (kind(c.x + n.x, c.y + n.y) != 0) return false;   // owner round 5: the gallery runs on beside a rotten stretch of wall walk too
            Vector3 beside = Cell(c.x + n.x + 0.5f, 0, c.y + n.y + 0.5f);
            if (!InsideCourt(c + n)) return false;
            // Owner round 5: a cross wall with yard on both sides has its walk only on the side facing the keep.
            if (kind(c.x - n.x, c.y - n.y) == 0 && InsideCourt(c - n))
            {
                var keep = Plan.Buildings.FirstOrDefault(b => b.Kind == 38);
                Vector3 to = (keep == null ? Vector3.zero : Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f)) - Cell(c.x + 0.5f, 0, c.y + 0.5f);
                float facing = n.x * to.x + n.y * to.z; if (facing < 0 || (facing == 0 && n.x + n.y < 0)) return false;
            }
            Vector3 deck = Cell(c.x + 0.5f, 0, c.y + 0.5f) + new Vector3(n.x, 0, n.y) * (S / 2 + width / 2 + 0.03f);
            // Owner round 5: the box stops 0.3 m short of the cell's ends along the run - a tower's corner stone (0.09 m) and string
            // course (0.14 m) stand that far out and left the last cell before every tower without its walk.
            Vector3 size = n.x != 0 ? new Vector3(width - 0.1f, 1.6f, S - 0.6f) : new Vector3(S - 0.6f, 1.6f, width - 0.1f);
            // A drum's rim merlons (turned boxes, wide bounds) stood in the last cell before every round tower; OpenTowerMerlons takes
            // away each one a walk arrives at, after the galleries are built.
            bool clear = Clear(deck + Vector3.up * (top - 0.6f), size, "Wall gallery deck", "Wall gallery corbel", "Tower merlon");
            if (!clear && System.Environment.GetEnvironmentVariable("FORTS_DEBUG_GALLERY") == "1")
            {
                var world = WorldBounds(deck + Vector3.up * (top - 0.6f), size);
                var who = Physics.OverlapBox(world.center, world.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore).Where(o => !(o is TerrainCollider) && !o.name.StartsWith("Wall gallery")).Select(o => o.name)
                    .Concat(GetComponentsInChildren<Renderer>().Where(r => r.enabled && !r.name.StartsWith("Wall gallery") && r.bounds.Intersects(world)).Select(r => r.name + "(r)")).Distinct();
                Debug.Log("[Forts] gallery cell " + c + " side " + n + " w " + width + " blocked by " + string.Join(", ", who.ToArray()));
            }
            return clear;
        }
    }
}
