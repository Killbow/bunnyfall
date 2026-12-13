using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 features outside the walls (owner request 2026-11-15). They stand on the real terrain, so they are laid out when the
    // fort is built and set on the ground each time the terrain is matched (DressOutside, from MatchGround):
    //  - Spike pit (owner's idea): one plan cell on the approach. The terrain is dug deep under it (DigMoat) and laid back level
    //    (CoverMoat); the cell itself is a breakable tile in the same ground texture with a cracked, freshly dug look. It gives
    //    way under the player, who drops onto wooden stakes; a ladder in the pit lets anyone climb out.
    //  - Graveyard behind the fort: fence, headstones with epitaphs (one hints at the keep's secret), mounds, a dug-open grave
    //    and a ghost.
    //  - The escape tunnel's well (FortExtras.cs has the keep end) and the treasure map's cairn.
    public partial class FortLevel
    {
        readonly List<KeyValuePair<Transform, Vector3>> outside = new List<KeyValuePair<Transform, Vector3>>();   // roots and fort-local spots
        // A root for an outside feature; DressOutside sets it on the ground.
        Transform OutsideRoot(string name, Vector3 local, float yaw)
        {
            var root = new GameObject(name).transform; root.SetParent(transform, false);
            root.localPosition = local; root.localRotation = Quaternion.Euler(0, yaw, 0); movingGeometry.Add(root);
            outside.Add(new KeyValuePair<Transform, Vector3>(root, local)); return root;
        }
        void DressOutside(Terrain ground)
        {
            if (ground == null) return;
            foreach (var pair in outside)
            {
                if (pair.Key == null) continue;
                Vector3 at = pair.Value;
                float y = pair.Key == pit ? moatGround : TerrainY(ground, at);
                if (pair.Key != pit && (moat != null || pit != null)) y = Mathf.Max(y, moatGround);   // on the cover over dug ground
                pair.Key.localPosition = new Vector3(at.x, y, at.z);
            }
            Physics.SyncTransforms();
            CrackPitTile();
            outsideGrounded = true; PlaceMazeChest();
        }

        // Open ground outside the walls at a fort-local point: not in the moat, not inside the walls, clear of anything built.
        bool OutsideClear(Vector3 local, Vector3 size)
        {
            if (InsideWalls(local) || IsMoat(transform.TransformPoint(local))) return false;
            var world = WorldBounds(local + Vector3.up * (size.y / 2 + 0.3f), size);
            foreach (var c in Physics.OverlapBox(world.center, world.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore))
                if (!(c is TerrainCollider)) return false;
            return true;
        }
        // The main gate's outward direction (fort-local).
        Vector3 GateOutward()
        {
            var b = Plan.Buildings.First(g => g.Kind >= 40 && g.Kind <= 43 && g.Step == Plan.MainGateStep);
            return Quaternion.Euler(0, b.Yaw, 0) * Vector3.back;
        }
        // The first point beyond the outermost wall (or moat) along a direction from the fort's middle, plus `margin` metres.
        Vector3 BeyondWalls(Vector3 direction, float margin)
        {
            Vector3 last = Vector3.zero; direction.y = 0; direction.Normalize();
            for (float t = 0; t < Mathf.Max(HalfX, HalfZ) * 1.5f + 20; t += 0.5f)
            {
                Vector3 p = direction * t;
                int x = Mathf.FloorToInt((p.x + HalfX) / S), z = Mathf.FloorToInt((p.z + HalfZ) / S);
                if (x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth) continue;
                int k = Plan.Cells[z * Plan.Width + x];
                if ((k >= 10 && k <= 13) || (k >= 30 && k <= 43) || k == MoatCell) last = p;
            }
            return last + direction * margin;
        }
        static Vector3 Turned(Vector3 size, Vector3 dir) { return Mathf.Abs(dir.x) > Mathf.Abs(dir.z) ? new Vector3(size.z, size.y, size.x) : size; }

        // --- Spike pit -----------------------------------------------------------------------------------------------------
        Transform pit; Vector2Int pitCell; const float PitDig = 2.5f, PitDepth = 2.2f;
        public DungeonCollapse PitTile { get; private set; }
        public GameObject PitTileObject { get; private set; }
        public int PitWounds { get; private set; }
        bool InPit(Vector3 world)
        {
            if (!pitPlanned) return false;
            var p = transform.InverseTransformPoint(world);
            return Mathf.FloorToInt((p.x + HalfX) / S) == pitCell.x && Mathf.FloorToInt((p.z + HalfZ) / S) == pitCell.y;
        }
        bool pitPlanned;
        public Vector3 PitCentre { get { return Cell(pitCell.x + 0.5f, 0, pitCell.y + 0.5f); } }
        void SpikePit(System.Random rng)
        {
            Vector3 outward = GateOutward(), side = Vector3.Cross(Vector3.up, outward);
            for (int tries = 0; tries < 160 && !pitPlanned; tries++)
            {
                // First the approach to the main gate, then (moated or crowded approaches) the open ground round the other walls.
                Vector3 at = tries < 80 ? Arrival + outward * (3.5f + (float)rng.NextDouble() * 6) + side * (((float)rng.NextDouble() * 2 - 1) * 5)
                    : BeyondWalls(Quaternion.Euler(0, (float)rng.NextDouble() * 360, 0) * outward, 4f + (float)rng.NextDouble() * 4);
                int cx = Mathf.FloorToInt((at.x + HalfX) / S), cz = Mathf.FloorToInt((at.z + HalfZ) / S);
                Vector3 c = Cell(cx + 0.5f, 0, cz + 0.5f);
                // In the cover's reach (CoverMoat lays ±6 cells round the plan) with the dug squares around it; clear of the moat.
                if (cx < -2 || cz < -2 || cx > Plan.Width + 1 || cz > Plan.Depth + 1) continue;
                if (Vector3.Distance(c, Arrival) < 3.2f || !OutsideClear(c, new Vector3(2.0f, 2.2f, 2.0f))) continue;
                if (moatCorners.Any(m => (new Vector2(m.x, m.z) - new Vector2(c.x, c.z)).sqrMagnitude < 9 * 9)) continue;   // the dug squares (6.4 m) stay clear of the moat's
                pitCell = new Vector2Int(cx, cz); pitPlanned = true;
            }
            if (!pitPlanned) return;
            pit = OutsideRoot("Spike pit", PitCentre, 0);
            NaturalGround();   // the cover over the dug ground and the pit's tile take the local ground texture
            float half = S / 2;
            // Boarded sides and a plank floor, the stakes standing in it.
            foreach (var n in new[] { Vector3.forward, Vector3.back, Vector3.left, Vector3.right })
                Box("Spike pit side", n * (half + 0.04f) + Vector3.down * (PitDepth / 2 + 0.06f), n.x != 0 ? new Vector3(0.08f, PitDepth, S + 0.16f) : new Vector3(S + 0.16f, PitDepth, 0.08f), 2, pit);   // tops just under the ground
            var bed = Box("Spike pit floor", Vector3.down * (PitDepth + 0.05f), new Vector3(S, 0.1f, S), 2, pit);
            var before = new HashSet<Transform>(transform.Cast<Transform>());
            for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++)
            {
                if (i == 0 && j == 3) continue;   // the ladder's corner
                Vector3 c = new Vector3((i + 0.5f) / 4 * S - half + ((float)rng.NextDouble() - 0.5f) * 0.12f, 0, (j + 0.5f) / 4 * S - half + ((float)rng.NextDouble() - 0.5f) * 0.12f);
                Prism("Pit stake", c, 0.055f, 5, 0, -PitDepth, -PitDepth + 0.55f + (float)rng.NextDouble() * 0.2f, 2, false, 0, 0.006f);
            }
            foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t)).ToArray())
            { t.SetParent(pit, false); foreach (var c in t.GetComponentsInChildren<Collider>()) Destroy(c); }
            PitLadder = DungeonLadder.Create(pit, new Vector3(-half + 0.35f, -PitDepth, half - 0.12f), PitDepth + 0.05f, 180, 0.55f);
            // The tile: the local ground texture, cracked (CrackPitTile); it gives way 0.2 s after it is trodden on.
            var tile = Box("Spike pit cover", Vector3.up * -0.022f, new Vector3(S - 0.02f, 0.06f, S - 0.02f), 3, pit);
            PitTileObject = tile;
            PitTile = Session.AddCollapsingFloor("gimmick-spike-pit", tile, 0.2f);
            bool armed = false; int sting = 6 + rng.Next(5);
            PitTile.Collapsing += () => { armed = true; PlayDs("earth-crumble.ogg", pit.position); DaggerfallUI.AddHUDText("The ground gives way beneath you!"); };
            Session.AddTouchplate(bed, "gimmick-spike-pit-stakes", false, () =>
            {
                if (!armed) return;
                armed = false; PitWounds++;
                var who = DungeonTouchplate.LastActor;   // 1.0.5: an enemy that falls in is impaled too
                if (who != null && who != GameManager.Instance.PlayerEntityBehaviour) { PlayDs("stakes-impale.ogg", who.transform.position); if (who.Entity != null && who.Entity.CurrentHealth > 0) who.Entity.DecreaseHealth(sting); return; }
                PlayDs("stakes-impale.ogg", PlayerFeet);
                Hurt(sting, "You fall onto sharpened stakes!");
            });
        }
        public DungeonLadder PitLadder { get; private set; }
        // The tile's material: a copy of the ground texture with cracks and the darker soil of fresh digging.
        Material pitMaterial; Texture pitSource;
        void CrackPitTile()
        {
            if (PitTileObject == null || naturalGround == null || naturalGround.mainTexture == null) return;
            if (pitSource == naturalGround.mainTexture && pitMaterial != null) return;
            var source = naturalGround.mainTexture; pitSource = source;
            var rt = RenderTexture.GetTemporary(source.width, source.height, 0, RenderTextureFormat.ARGB32);
            Graphics.Blit(source, rt); var previous = RenderTexture.active; RenderTexture.active = rt;
            var t = new Texture2D(source.width, source.height, TextureFormat.RGBA32, false) { name = "Spike pit cover", wrapMode = TextureWrapMode.Repeat, filterMode = source.filterMode };
            t.ReadPixels(new Rect(0, 0, source.width, source.height), 0, 0);
            RenderTexture.active = previous; RenderTexture.ReleaseTemporary(rt);
            var px = t.GetPixels(); int n = t.width, m = t.height;
            var rng = new System.Random(LocationId);
            // Soil turned over: a little darker and browner in soft blotches.
            for (int y = 0; y < m; y++) for (int x = 0; x < n; x++)
            {
                float blot = Mathf.PerlinNoise(x * 6f / n + 3, y * 6f / m + 7);
                px[y * n + x] = Color.Lerp(px[y * n + x], new Color(0.3f, 0.22f, 0.14f), 0.12f + 0.18f * blot);
            }
            // Cracks: wandering dark lines all over the (repeating) texture, so any 1.8 m window of it shows some.
            for (int k = 0; k < 34; k++)
            {
                float x = rng.Next(n), y = rng.Next(m), a = (float)(rng.NextDouble() * Mathf.PI * 2);
                int steps = n / 6 + rng.Next(n / 4);
                for (int s = 0; s < steps; s++)
                {
                    a += (float)(rng.NextDouble() - 0.5) * 0.9f; x += Mathf.Cos(a); y += Mathf.Sin(a);
                    int ix = ((int)x % n + n) % n, iy = ((int)y % m + m) % m;
                    px[iy * n + ix] = Color.Lerp(px[iy * n + ix], new Color(0.07f, 0.05f, 0.03f), 0.85f);
                    if (n >= 128) { int jx = (ix + 1) % n; px[iy * n + jx] = Color.Lerp(px[iy * n + jx], new Color(0.1f, 0.07f, 0.04f), 0.5f); }
                }
            }
            t.SetPixels(px); t.Apply(false);
            if (pitMaterial == null) { pitMaterial = new Material(naturalGround); owned.Add(pitMaterial); }
            else if (pitMaterial.mainTexture != null) { owned.Remove(pitMaterial.mainTexture); Destroy(pitMaterial.mainTexture); }
            pitMaterial.mainTexture = t; owned.Add(t);
            // World-aligned UVs (as the ground cover round it) so the tile carries on its pattern.
            var mesh = PitTileObject.GetComponent<MeshFilter>().sharedMesh; var v = mesh.vertices; var uv = new Vector2[v.Length];
            for (int i = 0; i < v.Length; i++) { var w = transform.InverseTransformPoint(PitTileObject.transform.TransformPoint(v[i])); uv[i] = new Vector2(w.x / 6.4f, w.z / 6.4f); }
            mesh.uv = uv;
            PitTileObject.GetComponent<Renderer>().sharedMaterial = pitMaterial;
        }

        // --- Graveyard -----------------------------------------------------------------------------------------------------
        public Transform Graveyard { get; private set; }
        public Vector3 GhostSpot { get; private set; } = new Vector3(float.NaN, 0, 0);
        public readonly List<GameObject> Headstones = new List<GameObject>();
        public string EpitaphHint { get; private set; }
        void BuildGraveyard(System.Random rng)
        {
            Vector3 behind = -GateOutward(), centre = Vector3.zero; bool found = false;
            foreach (float turn in new[] { 0f, 35f, -35f, 70f, -70f, 110f, -110f })
            {
                Vector3 dir = Quaternion.Euler(0, turn, 0) * behind;
                centre = BeyondWalls(dir, 7.5f);
                if (OutsideClear(centre, Turned(new Vector3(9.5f, 2.5f, 7.5f), dir))) { behind = dir; found = true; break; }
            }
            if (!found) return;
            float yaw = Mathf.Atan2(behind.x, behind.z) * Mathf.Rad2Deg;
            var g = Graveyard = OutsideRoot("Graveyard", centre, yaw);
            // Fence: posts every 1.5 m and two rails; a gap in the side towards the fort.
            const float hx = 4.5f, hz = 3.5f;
            System.Action<Vector3, Vector3> fence = (a, b) =>
            {
                Vector3 d = b - a; var rot = Quaternion.LookRotation(d);
                foreach (float y in new[] { 0.45f, 0.85f }) Box("Graveyard fence rail", (a + b) / 2 + Vector3.up * y, new Vector3(0.06f, 0.08f, d.magnitude), 2, g, rot).GetComponent<Collider>().enabled = false;
                int posts = Mathf.CeilToInt(d.magnitude / 1.5f);
                for (int i = 0; i <= posts; i++) Box("Graveyard fence post", a + d * (i / (float)posts) + Vector3.up * 0.55f, new Vector3(0.1f, 1.1f, 0.1f), 2, g);
            };
            fence(new Vector3(-hx, 0, hz), new Vector3(hx, 0, hz)); fence(new Vector3(-hx, 0, -hz), new Vector3(-hx, 0, hz)); fence(new Vector3(hx, 0, -hz), new Vector3(hx, 0, hz));
            fence(new Vector3(-hx, 0, -hz), new Vector3(-1.0f, 0, -hz)); fence(new Vector3(1.0f, 0, -hz), new Vector3(hx, 0, -hz));
            // Graves in two rows: a headstone at the head, a mound before it; one grave dug open.
            int open = rng.Next(8);
            for (int i = 0; i < 8; i++)
            {
                float x = -3.3f + (i % 4) * 2.2f, z = i < 4 ? 1.2f : -1.6f;
                var stone = Box("Headstone", new Vector3(x, 0.42f, z + 0.95f), new Vector3(0.62f, 0.9f, 0.14f), rng.Next(2), g,
                    Quaternion.Euler((float)(rng.NextDouble() - 0.5) * 9, (float)(rng.NextDouble() - 0.5) * 10, (float)(rng.NextDouble() - 0.5) * 7));
                Headstones.Add(stone);
                if (i == open)
                {
                    Box("Open grave", new Vector3(x, 0.01f, z), new Vector3(0.85f, 0.02f, 1.7f), 4, g).GetComponent<Collider>().enabled = false;
                    var heap = Prism("Grave spoil heap", Vector3.zero, 0.55f, 7, 0, 0, 0.45f, 8, true, 0, 0.12f); heap.transform.SetParent(g, false);
                    heap.transform.localPosition = new Vector3(x + 0.95f, 0, z);
                    Box("Coffin lid", new Vector3(x - 0.75f, 0.28f, z), new Vector3(0.06f, 0.55f, 1.75f), 2, g, Quaternion.Euler(0, 0, 18));
                    Box("Grave spade blade", new Vector3(x + 1.0f, 0.55f, z + 0.55f), new Vector3(0.22f, 0.3f, 0.03f), 4, g, Quaternion.Euler(0, 0, 8));
                    Box("Grave spade handle", new Vector3(x + 1.04f, 1.05f, z + 0.55f), new Vector3(0.05f, 0.75f, 0.05f), 2, g, Quaternion.Euler(0, 0, 8));
                    GhostSpot = centre + Quaternion.Euler(0, yaw, 0) * new Vector3(x, 0, z - 1.2f);
                }
                else
                {
                    // A low rounded hump of earth, longer than wide.
                    var mound = Prism("Grave mound", Vector3.zero, 0.42f, 10, 0, 0, 0.26f, 8, true, 0, 0.24f);
                    mound.transform.SetParent(g, false); mound.transform.localPosition = new Vector3(x, -0.02f, z); mound.transform.localScale = new Vector3(1, 1, 2.1f);
                }
            }
            // Epitaphs. One stone speaks of the keep's secret, when it has one.
            var lines = new List<string> { "Here lies Oswin. He trusted the wrong side.", "Gone to Aetherius. Do not follow.", "Mara keep her. We could not.",
                "Taken by fever in the summer siege.", "He held the gate.", "Rest, brother. The walls stand.", "The name is worn away.", "Here lies a thief. Mind your purse." };
            EpitaphHint = LeverHint ?? (CacheStone != null ? "He kept his silver behind the east wall, and the stone that hid it never sat quite flush." :
                TunnelHatch != null ? "She went down beneath the keep and came up by the old well. They never caught her." : null);
            int hinted = rng.Next(Headstones.Count);
            for (int i = 0; i < Headstones.Count; i++)
            {
                string text = i == hinted && EpitaphHint != null ? EpitaphHint : lines[(i + LocationId) % lines.Count];
                Session.AddTrigger(Headstones[i], "gimmick-epitaph-" + i, false, () => Note(text));
            }
        }

        // --- Escape tunnel well (the keep end is in FortExtras.cs) ---------------------------------------------------------
        public Transform TunnelWell { get; private set; }
        void BuildTunnelWell(System.Random rng)
        {
            Vector3 outward = GateOutward(), side = Vector3.Cross(Vector3.up, outward);
            foreach (var dir in (rng.Next(2) == 0 ? new[] { side, -side } : new[] { -side, side }).Concat(new[] { -outward }))
            {
                Vector3 at = BeyondWalls(dir, 6.5f);
                if (!OutsideClear(at, new Vector3(2.6f, 2.6f, 2.6f)) || (Graveyard != null && Vector3.Distance(at, Graveyard.localPosition) < 9)) continue;
                var well = TunnelWell = OutsideRoot("Old well", at, Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg);
                var before = new HashSet<Transform>(transform.Cast<Transform>());
                Prism("Old well ring", Vector3.zero, 0.85f, 10, 0, 0, 0.8f, 0, false, 0.6f);
                // 0.21.0 (owner playtest 2026-11-16): the shaft reads as a dark hole, not see-through. The ring is built facing out, so
                // its inside got an inward wall and the bottom a black disc (the terrain stays at y 0 under the well).
                var shaftWall = Prism("Old well shaft wall", Vector3.zero, 0.6f, 10, 0, 0.08f, 0.8f, 0, false).GetComponent<MeshFilter>().sharedMesh;
                shaftWall.triangles = shaftWall.triangles.Reverse().ToArray(); shaftWall.RecalculateNormals();
                var black = new Material(Shader.Find("Daggerfall/Default")) { color = Color.black }; owned.Add(black);
                Disc("Old well shaft", Vector3.zero, 0.62f, 10, 0, 0.08f, 4, true).GetComponent<Renderer>().sharedMaterial = black;
                foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t)).ToArray()) t.SetParent(well, false);
                foreach (float x in new[] { -0.8f, 0.8f }) Box("Old well post", new Vector3(x, 1.15f, 0), new Vector3(0.14f, 2.3f, 0.14f), 2, well);
                Box("Old well beam", new Vector3(0, 2.25f, 0), new Vector3(1.8f, 0.14f, 0.14f), 2, well).GetComponent<Collider>().enabled = false;
                var rope = Box("Old well rope", new Vector3(0, 2.0f, 0), new Vector3(0.05f, 0.4f, 0.05f), 2, well);
                rope.GetComponent<Collider>().enabled = false;
                var hemp = DungeonArt.Material(DungeonArt.Burlap()); owned.Add(hemp); rope.GetComponent<Renderer>().sharedMaterial = hemp;
                Box("Old well rope coil", new Vector3(0, 2.25f, 0), new Vector3(0.24f, 0.24f, 0.24f), 2, well).GetComponent<Renderer>().sharedMaterial = hemp;
                // A round plank cover hinged at the back of the ring, padlocked at the front: break the padlock or pick it (Steal).
                var hinge = new GameObject("Old well cover hinge").transform; hinge.SetParent(well, false); hinge.localPosition = new Vector3(0, 0.8f, 0.7f);
                var lid = new GameObject("Old well cover"); lid.transform.SetParent(hinge, false);
                before = new HashSet<Transform>(transform.Cast<Transform>());
                Prism("Old well cover rim", new Vector3(0, 0, -0.7f), 0.72f, 10, 0, 0, 0.07f, 2, true);
                Disc("Old well cover underside", new Vector3(0, 0, -0.7f), 0.72f, 10, 0, 0, 2, false);   // owner 2026-11-20: not see-through from below
                foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t)).ToArray()) t.SetParent(lid.transform, false);
                foreach (float x in new[] { -0.3f, 0.3f }) Box("Old well cover batten", new Vector3(x, 0.09f, -0.7f), new Vector3(0.12f, 0.04f, 1.3f), 2, lid.transform);
                Box("Old well cover hasp", new Vector3(0, 0.0f, -1.43f), new Vector3(0.08f, 0.18f, 0.03f), 4, lid.transform);
                foreach (var c in lid.GetComponentsInChildren<Collider>()) c.enabled = false;
                var lidBox = lid.AddComponent<BoxCollider>(); lidBox.center = new Vector3(0, 0.05f, -0.7f); lidBox.size = new Vector3(1.44f, 0.12f, 1.44f);
                TunnelWellPadlock = Session.AddBreakable(Box("Old well padlock", new Vector3(0, 0.62f, -0.86f), new Vector3(0.14f, 0.16f, 0.06f), 4, well), "gimmick-tunnel-well-padlock", 3);
                TunnelWellCover = Session.AddMover("gimmick-tunnel-well-cover", 0, 1, 0.8f, 0, false, v =>
                {
                    hinge.localRotation = Quaternion.Euler(105 * v, 0, 0);
                    float low = Mathf.Lerp(1.8f, 0.15f, Mathf.Clamp01(v * 1.6f - 0.6f));   // the rope pays out once the cover is up
                    rope.transform.localPosition = new Vector3(0, (2.2f + low) / 2, 0); rope.transform.localScale = new Vector3(0.05f, 2.2f - low, 0.05f);
                });
                // 1.0.3 (owner): every blow on the padlock thuds like a bashed door (vanilla's clip).
                var bash = AudioAt(well);
                TunnelWellPadlock.Hit += () => bash.PlayOneShot(SoundClips.PlayerDoorBash);
                TunnelWellPadlock.Broken += () =>
                {
                    bash.PlayOneShot(SoundClips.PlayerDoorBash);
                    PlayDs("chain-drop.ogg", well.position + Vector3.up * 0.6f, 0.6f);
                    if (TunnelWellCover.Motion.State.Target < 0.5f) { TunnelWellCover.OpenPermanently(); PlayDs("rope-creak.ogg", well.position + Vector3.up * 2f, 0.5f); }
                };
                int failedSkill = -1;
                // 1.0.5 (owner): a blow on the cover bashes the padlock like a blow on the padlock itself; use still opens or picks it.
                DungeonTrigger lidUse = null;
                lidUse = Session.AddAttackTrigger(lid, "gimmick-tunnel-well-cover-use", false, () =>
                {
                    if (lidUse.ByAttack) { bash.PlayOneShot(SoundClips.PlayerDoorBash); return; }
                    TunnelWellCover.Toggle(); PlayDs("rope-creak.ogg", well.position + Vector3.up * 2f, 0.5f);
                }, () => TunnelWellPadlock.IsBroken);
                lidUse.Refused += () =>
                {
                    if (lidUse.ByAttack) { TunnelWellPadlock.Damage(); return; }
                    var player = GameManager.Instance.PlayerEntity;
                    if (GameManager.Instance.PlayerActivate.CurrentMode != PlayerActivateModes.Steal)
                    { DaggerfallUI.SetMidScreenText("A plank cover is padlocked over the well. Break the padlock, or pick it (Steal)."); return; }
                    int skill = player.Skills.GetLiveSkillValue(DaggerfallConnect.DFCareer.Skills.Lockpicking);
                    if (skill == failedSkill) { DaggerfallUI.SetMidScreenText("You cannot pick this padlock yet."); return; }
                    player.TallySkill(DaggerfallConnect.DFCareer.Skills.Lockpicking, 1);
                    if (DaggerfallWorkshop.Game.Utility.Dice100.FailedRoll(DaggerfallWorkshop.Game.Formulas.FormulaHelper.CalculateInteriorLockpickingChance(player.Level, 6, skill)))
                    { failedSkill = skill; DaggerfallUI.SetMidScreenText("You fail to pick the padlock."); return; }
                    DaggerfallUI.SetMidScreenText("The padlock springs open.");
                    TunnelWellPadlock.Damage(TunnelWellPadlock.State.Remaining);
                };
                var hit = new GameObject("Old well opening"); hit.transform.SetParent(well, false); hit.transform.localPosition = Vector3.up * 0.38f;
                hit.AddComponent<BoxCollider>().size = new Vector3(1.2f, 0.6f, 1.2f);   // under the closed cover, so only an open well is climbed down
                TunnelWellUse = Session.AddTrigger(hit, "gimmick-tunnel-well", false, () => StartCoroutine(Crawl(true)), () => TunnelWellCover.Motion.State.Value > 0.95f);
                return;
            }
        }
        public DungeonTrigger TunnelWellUse { get; private set; }
        public DungeonBreakable TunnelWellPadlock { get; private set; }
        public DungeonMover TunnelWellCover { get; private set; }
    }
}
