using System;
using UnityEngine;

namespace DungeonSystems
{
    // Original procedural example asset: a 2.4 x 2.8 metre framed pane with nonblocking triangular shards and a bundled shatter sound.
    public class DungeonWindow : MonoBehaviour
    {
        public DungeonBreakable Breakable { get; private set; }
        public GameObject Pane { get; private set; }
        Material frame, glass;
        public static DungeonWindow Create(DungeonSession session, string id, Transform parent, int durability = 1)
        {
            if (session == null || durability <= 0) throw new ArgumentException("A window needs a session and positive durability.");
            var solid = Shader.Find("Daggerfall/Default"); var transparent = Shader.Find("Daggerfall/GhostShader");
            if (solid == null || transparent == null) throw new InvalidOperationException("Native window material shaders are unavailable.");
            var root = new GameObject("Breakable window"); root.transform.SetParent(parent, false);
            var window = root.AddComponent<DungeonWindow>();
            try
            {
                window.frame = new Material(solid); window.frame.color = new Color(0.3f,0.19f,0.08f);
                window.glass = new Material(transparent); window.glass.color = new Color(0.2f,0.65f,0.9f,0.5f);
                window.glass.SetFloat("_Cutoff",0); window.glass.SetColor("_EmissionColor",new Color(0.08f,0.2f,0.3f));
                window.Box("left frame",new Vector3(-1.14f,1.4f,0),new Vector3(0.12f,2.8f,0.18f),window.frame);
                window.Box("right frame",new Vector3(1.14f,1.4f,0),new Vector3(0.12f,2.8f,0.18f),window.frame);
                window.Box("bottom frame",new Vector3(0,0.06f,0),new Vector3(2.4f,0.12f,0.18f),window.frame);
                window.Box("top frame",new Vector3(0,2.74f,0),new Vector3(2.4f,0.12f,0.18f),window.frame);
                window.Pane = window.Box("glass pane",new Vector3(0,1.4f,0),new Vector3(2.16f,2.56f,0.04f),window.glass);
                window.Breakable = session.AddBreakable(window.Pane,id,durability);
                window.Breakable.Broken += window.Shatter;
                return window;
            }
            catch { root.SetActive(false); Destroy(root); throw; }
        }
        GameObject Box(string name,Vector3 position,Vector3 size,Material material)
        {
            var go=GameObject.CreatePrimitive(PrimitiveType.Cube);go.name=name;go.transform.SetParent(transform,false);
            go.transform.localPosition=position;go.transform.localScale=size;go.GetComponent<Renderer>().sharedMaterial=material;return go;
        }
        public const int ShardColumns = 3, ShardRows = 4; // each jittered cell splits into two triangles: 24 shards
        public AudioClip ShatterClip; // optional consumer sound; defaults to the bundled recording
        void Shatter()
        {
            // Jittered grid over the 2.16 x 2.56 pane centred at (0, 1.4); shared vertices keep the shards tiling the pane.
            var grid = new Vector3[ShardColumns + 1, ShardRows + 1];
            for (int x = 0; x <= ShardColumns; x++)
                for (int y = 0; y <= ShardRows; y++)
                {
                    float jx = x > 0 && x < ShardColumns ? UnityEngine.Random.Range(-0.3f, 0.3f) : 0, jy = y > 0 && y < ShardRows ? UnityEngine.Random.Range(-0.3f, 0.3f) : 0;
                    grid[x, y] = new Vector3(-1.08f + 2.16f * (x + jx) / ShardColumns, 0.12f + 2.56f * (y + jy) / ShardRows, 0);
                }
            for (int x = 0; x < ShardColumns; x++)
                for (int y = 0; y < ShardRows; y++)
                {
                    Vector3 a = grid[x, y], b = grid[x + 1, y], c = grid[x + 1, y + 1], d = grid[x, y + 1];
                    if (UnityEngine.Random.value < 0.5f) { Shard(a, b, c); Shard(a, c, d); } else { Shard(a, b, d); Shard(b, c, d); }
                }
            var clip = ShatterClip != null ? ShatterClip : BundledShatter();
            if (clip != null) AudioSource.PlayClipAtPoint(clip, Pane.transform.position, DaggerfallWorkshop.DaggerfallUnity.Settings.SoundVolume);
        }
        void Shard(Vector3 a, Vector3 b, Vector3 c)
        {
            Vector3 centre = (a + b + c) / 3; a -= centre; b -= centre; c -= centre;
            var go = new GameObject("glass shard"); go.transform.SetParent(transform, false); go.transform.localPosition = centre;
            var mesh = TriangleSlab(a, b, c, 0.01f);
            go.AddComponent<MeshFilter>().sharedMesh = mesh; go.AddComponent<MeshRenderer>().sharedMaterial = glass;
            var body = go.AddComponent<Rigidbody>(); // no collider: shards never block
            body.velocity = transform.TransformDirection(new Vector3(centre.x * 0.8f, 1.5f, UnityEngine.Random.Range(-2.5f, 2.5f))) + UnityEngine.Random.insideUnitSphere * 0.8f;
            body.angularVelocity = UnityEngine.Random.insideUnitSphere * 6;
            Destroy(go, 2); Destroy(mesh, 2);
        }
        // Thin triangular prism, faces wound outward so single-sided shaders still show both sides.
        internal static Mesh TriangleSlab(Vector3 a, Vector3 b, Vector3 c, float halfThickness)
        {
            Vector3 f = Vector3.back * halfThickness, k = Vector3.forward * halfThickness;
            var v = new System.Collections.Generic.List<Vector3>(); var t = new System.Collections.Generic.List<int>();
            System.Action<Vector3[], Vector3> face = (points, outward) =>
            {
                if (Vector3.Dot(Vector3.Cross(points[1] - points[0], points[2] - points[0]), outward) < 0) System.Array.Reverse(points);
                int i = v.Count; v.AddRange(points);
                for (int n = 1; n + 1 < points.Length; n++) { t.Add(i); t.Add(i + n); t.Add(i + n + 1); }
            };
            face(new[] { a + f, b + f, c + f }, Vector3.back); face(new[] { a + k, b + k, c + k }, Vector3.forward);
            var corners = new[] { a, b, c };
            for (int e = 0; e < 3; e++)
            {
                Vector3 p = corners[e], q = corners[(e + 1) % 3];
                face(new[] { p + f, q + f, q + k, p + k }, (p + q) / 2);
            }
            var mesh = new Mesh { name = "glass shard" }; mesh.SetVertices(v); mesh.SetTriangles(t, 0); mesh.RecalculateNormals(); mesh.RecalculateBounds();
            return mesh;
        }
        static AudioClip shatter;
        // Owner-supplied royalty-free recording, bundled as Sounds/glass-shatter.ogg (trimmed to 1.0 s).
        internal static AudioClip BundledShatter()
        {
            if (shatter == null && DungeonSystemsMod.ModAssets != null) shatter = DungeonSystemsMod.ModAssets.GetAsset<AudioClip>("glass-shatter.ogg");
            return shatter;
        }
        void OnDestroy() { if(frame!=null)Destroy(frame);if(glass!=null)Destroy(glass); }
    }
}
