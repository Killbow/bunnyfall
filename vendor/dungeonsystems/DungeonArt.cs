using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace DungeonSystems
{
    // Dungeon Systems art (0.9.0). Owner-supplied textures ship in Textures/<name>.png (vanilla, default) and
    // <name>_hd.png (Upscayl 4x); the Textures/Resolution setting picks one. Procedural props (treasure pile, worn metal
    // throne, golden bell) are built here as meshes with generated pixel textures, so other mods only place them.
    public static partial class DungeonArt
    {
        public static bool HD { get; private set; }
        public static bool AnimateBanners { get; internal set; } = true;
        public static event Action Changed;
        internal static void SetResolution(bool hd)
        {
            bool changed = hd != HD; HD = hd;
            if (!changed) return;
            loaded.Clear(); generated.Clear(); if (Changed != null) Changed();
        }
        static readonly Dictionary<string, Texture2D> loaded = new Dictionary<string, Texture2D>();
        // Null when the bundle lacks the texture (callers keep their previous look).
        public static Texture2D Texture(string name)
        {
            Texture2D t;
            if (loaded.TryGetValue(name, out t) && t != null) return t;
            var mod = DungeonSystemsMod.ModAssets; if (mod == null) return null;
            t = HD ? mod.GetAsset<Texture2D>(name + "_hd.png") : null;
            if (t == null) t = mod.GetAsset<Texture2D>(name + ".png");
            if (t != null && name != "karen_harling") { t.filterMode = HD ? FilterMode.Bilinear : FilterMode.Point; t.wrapMode = TextureWrapMode.Clamp; }
            loaded[name] = t; return t;
        }
        // A bundled sound (Sounds/<file>), or null.
        public static AudioClip Sound(string file)
        {
            var mod = DungeonSystemsMod.ModAssets; return mod == null ? null : mod.GetAsset<AudioClip>(file);
        }
        // Cutout material for a flat hanging (banner, emblem) using DFU's billboard shader.
        public static Material Cutout(Texture2D texture)
        {
            var m = MaterialReader.CreateBillboardMaterial(); m.mainTexture = texture; return m;
        }
        // A flat picture `width` wide (height from the texture's aspect) hanging down from `localTop`, its front towards
        // `facing`; both sides are drawn. No collider.
        public static GameObject Hanging(string name, Transform parent, Texture2D texture, Vector3 localTop, Vector3 facing, float width)
        {
            float height = width * texture.height / texture.width;
            var go = new GameObject(name); go.transform.SetParent(parent, false);
            go.transform.localPosition = localTop; go.transform.localRotation = Quaternion.LookRotation(-facing.normalized, Vector3.up);
            var mesh = new Mesh { name = name };
            // Front and back as separate vertices: shared ones would average their normals to zero and light black.
            var quad = new[] { new Vector3(-width / 2, -height, 0), new Vector3(-width / 2, 0, 0), new Vector3(width / 2, 0, 0), new Vector3(width / 2, -height, 0) };
            var uv = new[] { new Vector2(0, 0), new Vector2(0, 1), new Vector2(1, 1), new Vector2(1, 0) };
            mesh.vertices = quad.Concat(quad).ToArray(); mesh.uv = uv.Concat(uv).ToArray();
            mesh.triangles = new[] { 0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6 };
            mesh.RecalculateNormals(); mesh.RecalculateBounds();
            go.AddComponent<MeshFilter>().sharedMesh = mesh; go.AddComponent<MeshRenderer>().sharedMaterial = Cutout(texture);
            return go;
        }

        // --- generated textures (64 px vanilla, 256 px HD) ---------------------------------------------------------------
        static readonly Dictionary<string, Texture2D> generated = new Dictionary<string, Texture2D>();
        static Texture2D Generate(string key, Func<float, float, Color> paint)
        {
            Texture2D t; if (generated.TryGetValue(key, out t) && t != null) return t;
            int n = HD ? 256 : 64;
            t = new Texture2D(n, n, TextureFormat.RGBA32, true) { name = key, filterMode = HD ? FilterMode.Bilinear : FilterMode.Point, wrapMode = TextureWrapMode.Repeat };
            var px = new Color[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { var c = paint(x / (float)n, y / (float)n); c.a = 1; px[y * n + x] = c; }
            t.SetPixels(px); t.Apply(true); generated[key] = t; return t;
        }
        static float Hash(float x, float y) { float h = Mathf.Sin(x * 127.1f + y * 311.7f) * 43758.55f; return h - Mathf.Floor(h); }
        static float Noise(float x, float y)
        {
            float ix = Mathf.Floor(x), iy = Mathf.Floor(y), fx = x - ix, fy = y - iy;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            return Mathf.Lerp(Mathf.Lerp(Hash(ix, iy), Hash(ix + 1, iy), fx), Mathf.Lerp(Hash(ix, iy + 1), Hash(ix + 1, iy + 1), fx), fy);
        }
        // Heaped coins: overlapping round coins in old gold with dark gaps (tiles: 8 cells per texture, wrapping).
        public static Texture2D Coins()
        {
            return Generate("ds-coins", (u, v) =>
            {
                float best = 9, shade = 0;
                for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
                {
                    float cx = Mathf.Floor(u * 8) + i, cy = Mathf.Floor(v * 8) + j;
                    float wx = Mathf.Repeat(cx, 8), wy = Mathf.Repeat(cy, 8);
                    float ox = cx + 0.2f + 0.6f * Hash(wx, wy), oy = cy + 0.2f + 0.6f * Hash(wy + 5, wx);
                    float d = new Vector2(u * 8 - ox, v * 8 - oy).magnitude;
                    if (d < best) { best = d; shade = Hash(wx * 3, wy * 7); }
                }
                if (best > 0.66f) return new Color(0.28f, 0.19f, 0.05f);
                float rim = best > 0.52f ? 0.72f : 1;
                return new Color(0.95f, 0.74f, 0.22f) * (0.72f + 0.35f * shade) * rim;
            });
        }
        // Gold (bell, goblets): warm metal with a soft sheen.
        public static Texture2D Gold()
        {
            return Generate("ds-gold", (u, v) =>
            {
                float s = 0.78f + 0.22f * Mathf.Sin(u * Mathf.PI * 6) + 0.15f * (Noise(u * 16, v * 16) - 0.5f);
                return new Color(0.88f * s, 0.66f * s, 0.2f * s);
            });
        }
        // Worn dark iron (owner: uniform): an even grey-black with faint grain and a few small rust specks.
        public static Texture2D WornIron()
        {
            return Generate("ds-worn-iron-2", (u, v) =>
            {
                float n = Noise(u * 24, v * 24), speck = Hash(Mathf.Floor(u * 64), Mathf.Floor(v * 64)) > 0.985f ? 1 : 0;
                var iron = new Color(0.33f, 0.34f, 0.36f) * (0.9f + 0.12f * n);
                return Color.Lerp(iron, new Color(0.36f, 0.22f, 0.13f), speck * 0.6f);
            });
        }
        // Palace carpet: deep red field, gold border band along both long edges, a small lozenge repeat.
        public static Texture2D Carpet()
        {
            return Generate("ds-carpet", (u, v) =>
            {
                float edge = Mathf.Min(u, 1 - u);
                if (edge < 0.08f) return edge < 0.03f ? new Color(0.35f, 0.08f, 0.06f) : new Color(0.78f, 0.6f, 0.2f);
                float lz = Mathf.Abs(Mathf.Repeat(u * 4, 1) - 0.5f) + Mathf.Abs(Mathf.Repeat(v * 4, 1) - 0.5f);
                var red = new Color(0.55f, 0.08f, 0.07f) * (0.85f + 0.2f * Noise(u * 30, v * 30));
                return lz < 0.12f ? new Color(0.75f, 0.55f, 0.18f) : lz < 0.18f ? red * 0.6f : red;
            });
        }
        // A vanilla texture, or its replacement from an HD texture pack (DREAM and the like) as DFU's own models get it (1.0.4, owner).
        // An imported texture is shared with DFU and other mods: imported = true means never destroy or change it.
        public static Texture2D Vanilla(int archive, int record, int alphaIndex, out bool imported)
        {
            Texture2D tex;
            imported = DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(archive, record, 0,
                DaggerfallWorkshop.Utility.AssetInjection.TextureMap.Albedo, DaggerfallWorkshop.Utility.AssetInjection.TextureImport.AllLocations, true, out tex) && tex != null;
            return imported ? tex : DaggerfallUnity.Instance.MaterialReader.TextureReader.GetTexture2D(archive, record, 0, alphaIndex);
        }
        public static Texture2D Vanilla(int archive, int record) { bool imported; return Vanilla(archive, record, 0, out imported); }
        public static Material Material(Texture2D texture)
        {
            var m = new Material(Shader.Find("Daggerfall/Default")); m.mainTexture = texture; return m;
        }
        // Destroys runtime meshes/materials/textures together with `go` (Unity frees neither with their GameObject).
        public static void Own(GameObject go, params UnityEngine.Object[] items)
        {
            var owner = go.GetComponent<DungeonArtOwned>();
            if (owner == null) owner = go.AddComponent<DungeonArtOwned>();
            owner.Add(items);
        }

        // --- mesh helpers ----------------------------------------------------------------------------------------------
        internal sealed class Builder
        {
            public readonly List<Vector3> V = new List<Vector3>(); public readonly List<Vector2> UV = new List<Vector2>(); public readonly List<int> T = new List<int>();
            // Axis-aligned box with one texture repeat per metre.
            public void Box(Vector3 c, Vector3 size)
            {
                Vector3 h = size / 2;
                foreach (var f in new[] { Vector3.right, Vector3.left, Vector3.up, Vector3.down, Vector3.forward, Vector3.back })
                {
                    Vector3 a = Vector3.Cross(f, Mathf.Abs(f.y) > 0.5f ? Vector3.forward : Vector3.up), b = Vector3.Cross(a, f);
                    int k = V.Count;
                    foreach (var s in new[] { new Vector2(-1, -1), new Vector2(-1, 1), new Vector2(1, 1), new Vector2(1, -1) })
                    {
                        Vector3 p = Vector3.Scale(f + a * s.x + b * s.y, h);
                        V.Add(c + p); UV.Add(new Vector2(Vector3.Dot(c + p, a), Vector3.Dot(c + p, b)));
                    }
                    T.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                }
            }
            // Surface of revolution round +y; profile points (radius, height) in order; faces point away from the axis
            // when the profile runs downward (bell) and must be listed upward for upright shapes (goblet, coin) via `up`.
            public void Lathe(Vector3 c, Vector2[] profile, int segments, bool up = true, float uvScale = 1)
            {
                int start = V.Count; float run = 0;
                for (int i = 0; i < profile.Length; i++)
                {
                    if (i > 0) run += Vector2.Distance(profile[i], profile[i - 1]);
                    for (int s = 0; s <= segments; s++)
                    {
                        float a = s * Mathf.PI * 2 / segments;
                        V.Add(c + new Vector3(Mathf.Cos(a) * profile[i].x, profile[i].y, Mathf.Sin(a) * profile[i].x));
                        UV.Add(new Vector2(s / (float)segments * 3 * uvScale, run * uvScale));
                    }
                }
                for (int i = 0; i < profile.Length - 1; i++)
                    for (int s = 0; s < segments; s++)
                    {
                        int a = start + i * (segments + 1) + s, b = a + segments + 1;
                        if (up) T.AddRange(new[] { a, b, a + 1, a + 1, b, b + 1 }); else T.AddRange(new[] { a, a + 1, b, a + 1, b + 1, b });
                    }
            }
            // Turns the vertices added since `start` about `pivot` (horns, a leaning shield, a sack on its side).
            public void Rotate(int start, Vector3 pivot, Quaternion turn)
            {
                for (int i = start; i < V.Count; i++) V[i] = pivot + turn * (V[i] - pivot);
            }
            public GameObject Make(string name, Transform parent, Material material)
            {
                var mesh = new Mesh { name = name }; mesh.SetVertices(V); mesh.SetUVs(0, UV); mesh.SetTriangles(T, 0);
                mesh.RecalculateNormals(); mesh.RecalculateBounds();
                var go = new GameObject(name); go.transform.SetParent(parent, false);
                go.AddComponent<MeshFilter>().sharedMesh = mesh; go.AddComponent<MeshRenderer>().sharedMaterial = material;
                Own(go, mesh);
                return go;
            }
        }
        static readonly Vector2[] Goblet = { new Vector2(0.001f, 0), new Vector2(0.09f, 0), new Vector2(0.09f, 0.02f), new Vector2(0.025f, 0.04f), new Vector2(0.02f, 0.16f),
            new Vector2(0.08f, 0.2f), new Vector2(0.1f, 0.3f), new Vector2(0.09f, 0.31f), new Vector2(0.07f, 0.22f), new Vector2(0.001f, 0.2f) };

        // A heap of coins (about 1.9 x 1.4 m, 0.6 m high) with scattered coins and two goblets; origin at the floor centre.
        public static GameObject TreasurePile(string name, Transform parent, int seed)
        {
            var rng = new System.Random(seed); var root = new GameObject(name).transform; root.SetParent(parent, false);
            var heap = new Builder(); const int seg = 20, rings = 7;
            var jag = new float[seg]; for (int s = 0; s < seg; s++) jag[s] = (float)rng.NextDouble();
            for (int i = 0; i <= rings; i++)
                for (int s = 0; s <= seg; s++)
                {
                    float t = i / (float)rings, a = s * Mathf.PI * 2 / seg, j = jag[s % seg];
                    float r = (1 - t) * (0.85f + 0.15f * j) * (1 - 0.25f * t), h = 0.6f * Mathf.Sin(t * Mathf.PI / 2) * (0.92f + 0.08f * j);
                    var p = new Vector3(Mathf.Cos(a) * r, h, Mathf.Sin(a) * r * 0.75f);
                    heap.V.Add(p); heap.UV.Add(new Vector2(p.x * 1.6f + p.y, p.z * 1.6f + p.y));
                }
            for (int i = 0; i < rings; i++)
                for (int s = 0; s < seg; s++)
                {
                    int a = i * (seg + 1) + s, b = a + seg + 1;
                    heap.T.AddRange(new[] { a, b, a + 1, a + 1, b, b + 1 });
                }
            var coins = Material(Coins());
            var mound = heap.Make(name + " heap", root, coins);
            var box = mound.AddComponent<BoxCollider>(); box.center = new Vector3(0, 0.25f, 0); box.size = new Vector3(1.5f, 0.5f, 1.1f);
            var loose = new Builder();
            for (int i = 0; i < 16; i++)
            {
                float a = (float)rng.NextDouble() * Mathf.PI * 2, d = 0.9f + (float)rng.NextDouble() * 0.4f;
                loose.Lathe(new Vector3(Mathf.Cos(a) * d, 0.004f, Mathf.Sin(a) * d * 0.78f), new[] { new Vector2(0.05f, 0), new Vector2(0.05f, 0.012f), new Vector2(0.001f, 0.012f) }, 8, true, 0.2f);
            }
            loose.Make(name + " loose coins", root, coins);
            var cups = new Builder();
            cups.Lathe(new Vector3(0.35f, 0.4f, 0.12f), Goblet, 12);
            cups.Lathe(new Vector3(-0.98f, 0, -0.35f), Goblet, 12);
            var gold = Material(Gold());
            cups.Make(name + " goblets", root, gold);
            Own(root.gameObject, coins, gold);
            return root.gameObject;
        }

        // A tall iron throne (seat 0.85 m, back to 4.2 m with a pointed crest) on a two-step dais; the sitter faces local +z.
        // Origin at the floor centre of the dais.
        // gilded: a lord's throne in gold instead of worn iron.
        public static GameObject Throne(string name, Transform parent, bool gilded = false)
        {
            var b = new Builder();
            b.Box(new Vector3(0, 0.1f, 0), new Vector3(2.4f, 0.2f, 2.0f));             // dais
            b.Box(new Vector3(0, 0.27f, -0.1f), new Vector3(1.6f, 0.14f, 1.4f));
            foreach (float x in new[] { -0.42f, 0.42f }) foreach (float z in new[] { -0.6f, 0.05f })
                    b.Box(new Vector3(x, 0.55f, z), new Vector3(0.12f, 0.42f, 0.12f));      // legs
            b.Box(new Vector3(0, 0.8f, -0.28f), new Vector3(1.0f, 0.1f, 0.8f));         // seat
            b.Box(new Vector3(0, 0.7f, 0.1f), new Vector3(1.0f, 0.1f, 0.06f));          // seat apron
            foreach (float x in new[] { -0.52f, 0.52f })
            {
                b.Box(new Vector3(x, 1.12f, -0.28f), new Vector3(0.1f, 0.08f, 0.8f));   // arm rests and their posts
                b.Box(new Vector3(x, 0.98f, 0.06f), new Vector3(0.1f, 0.3f, 0.1f));
                b.Box(new Vector3(x, 2.0f, -0.69f), new Vector3(0.12f, 2.4f, 0.12f));   // back posts with finials
                b.Box(new Vector3(x, 3.27f, -0.69f), new Vector3(0.08f, 0.16f, 0.08f));
            }
            b.Box(new Vector3(0, 2.0f, -0.69f), new Vector3(0.95f, 2.3f, 0.08f));        // back panel and its iron bands
            for (int i = 0; i < 4; i++) b.Box(new Vector3(0, 1.05f + i * 0.55f, -0.64f), new Vector3(0.96f, 0.06f, 0.04f));
            for (int i = 0; i < 5; i++) b.Box(new Vector3(0, 3.22f + i * 0.14f, -0.69f), new Vector3(0.95f - i * 0.19f, 0.14f, 0.1f));   // pointed crest
            b.Box(new Vector3(0, 4.0f, -0.69f), new Vector3(0.05f, 0.36f, 0.05f));
            var metal = Material(gilded ? Gold() : WornIron());
            var go = b.Make(name, parent, metal);
            Own(go, metal);
            var c = go.AddComponent<BoxCollider>(); c.center = new Vector3(0, 0.5f, -0.1f); c.size = new Vector3(2.4f, 1.0f, 2.0f);
            return go;
        }

        // A gold bell (0.94 m mouth) under a yoke, hung from a rope of `ropeLength`. Returns the swing pivot placed at
        // `localHang` (the rope's top); the bell hangs below it. Animate with DungeonBell.
        public static Transform Bell(string name, Transform parent, Vector3 localHang, float ropeLength)
        {
            var pivot = new GameObject(name).transform; pivot.SetParent(parent, false); pivot.localPosition = localHang;
            var rope = new Builder(); rope.Box(new Vector3(0, -ropeLength / 2, 0), new Vector3(0.05f, ropeLength, 0.05f));
            var hemp = new Material(Shader.Find("Daggerfall/Default")); hemp.color = new Color(0.5f, 0.37f, 0.2f);
            rope.Make(name + " rope", pivot, hemp);
            float top = -ropeLength;
            var bell = new Builder();
            bell.Box(new Vector3(0, top - 0.06f, 0), new Vector3(0.5f, 0.12f, 0.14f));   // yoke
            // Outer surface, listed from the crown down to the lip, then the inner surface back up.
            Vector2[] shape = { new Vector2(0.001f, 0), new Vector2(0.2f, -0.02f), new Vector2(0.26f, -0.12f), new Vector2(0.27f, -0.3f), new Vector2(0.3f, -0.5f),
                new Vector2(0.38f, -0.66f), new Vector2(0.46f, -0.76f), new Vector2(0.47f, -0.8f), new Vector2(0.42f, -0.8f), new Vector2(0.36f, -0.7f),
                new Vector2(0.27f, -0.5f), new Vector2(0.23f, -0.15f), new Vector2(0.001f, -0.1f) };
            bell.Lathe(new Vector3(0, top - 0.12f, 0), shape, 24, false, 0.5f);
            bell.Box(new Vector3(0, top - 0.55f, 0), new Vector3(0.04f, 0.6f, 0.04f));   // clapper
            bell.Lathe(new Vector3(0, top - 0.92f, 0), new[] { new Vector2(0.001f, 0), new Vector2(0.08f, 0.04f), new Vector2(0.08f, 0.1f), new Vector2(0.001f, 0.14f) }, 10);
            var gold = Material(Gold());
            var body = bell.Make(name + " body", pivot, gold);
            Own(pivot.gameObject, hemp, gold);
            var hit = body.AddComponent<BoxCollider>(); hit.center = new Vector3(0, top - 0.55f, 0); hit.size = new Vector3(0.9f, 0.8f, 0.9f);
            return pivot;
        }
    }

    public sealed class DungeonArtOwned : MonoBehaviour
    {
        readonly List<UnityEngine.Object> items = new List<UnityEngine.Object>();
        internal void Add(UnityEngine.Object[] objects) { foreach (var o in objects) if (o != null && !items.Contains(o)) items.Add(o); }
        void OnDestroy() { foreach (var o in items) if (o != null) Destroy(o); }
    }

    // Swings a bell pivot about its local x axis and tolls `Clip` at each end of the swing; Ring(n) starts n strokes.
    public class DungeonBell : MonoBehaviour
    {
        public AudioClip Clip; public float Amplitude = 24, Period = 4.8f;   // 2.4 s between strokes, as the recorded bell
        public int Tolls { get; private set; }
        float swing, phase; int left;
        public void Ring(int strokes) { left = Mathf.Max(left, strokes); }
        // Still swinging or sounding: a player strike is ignored until the bell is at rest and silent.
        public bool Busy { get { var s = GetComponent<AudioSource>(); return left > 0 || swing > 0 || (s != null && s.isPlaying); } }
        public bool Strike() { if (Busy) return false; Ring(1); return true; }
        void Update()
        {
            if (GameManager.IsGamePaused) return;
            swing = left > 0 ? Mathf.MoveTowards(swing, 1, Time.deltaTime) : Mathf.MoveTowards(swing, 0, Time.deltaTime * 0.25f);
            if (swing <= 0) { phase = 0; transform.localRotation = Quaternion.identity; return; }
            float before = phase; phase += Time.deltaTime * 2 * Mathf.PI / Period;
            transform.localRotation = Quaternion.AngleAxis(Mathf.Sin(phase) * Amplitude * swing, Vector3.right);
            // The clapper strikes at each end of the swing (every half period).
            if (Mathf.Floor((before + Mathf.PI / 2) / Mathf.PI) != Mathf.Floor((phase + Mathf.PI / 2) / Mathf.PI) && left > 0)
            {
                left--; Tolls++;
                if (Clip == null) return;
                var source = GetComponent<AudioSource>();
                if (source == null) { source = gameObject.AddComponent<AudioSource>(); source.spatialBlend = 1; source.minDistance = 8; source.maxDistance = 400; source.rolloffMode = AudioRolloffMode.Linear; }
                source.PlayOneShot(Clip, DaggerfallUnity.Settings.SoundVolume * 0.75f);   // owner 2026-11-20: 25% quieter
            }
        }
    }

    public partial class DungeonSession
    {
        // The player rings `bell` by using its body in Grab mode or by hitting it (weapon, arrow or spell); it ignores both
        // while it still swings or sounds, so it cannot be spammed.
        public DungeonTrigger AddBellPull(GameObject body, string id, DungeonBell bell)
        {
            DungeonAttackRelay.Validate(body);
            var collider = body.GetComponent<Collider>();
            var trigger = AddTrigger(body, id, false, () => bell.Strike(), () =>
            {
                var gm = GameManager.Instance;
                var eye = gm.MainCamera.transform.position;
                return gm.PlayerActivate.CurrentMode == PlayerActivateModes.Grab &&
                    (collider.ClosestPoint(eye) - eye).sqrMagnitude <= PlayerActivate.DefaultActivationDistance * PlayerActivate.DefaultActivationDistance;
            });
            var relay = body.AddComponent<DungeonAttackRelay>(); relay.Configure(() => bell.Strike()); attacks.Add(relay);
            return trigger;
        }
    }
}
