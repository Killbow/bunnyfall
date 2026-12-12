using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;

namespace FortsOfDaggerfall
{
    // Keep windows (0.9.2, owner): round-headed windows on the upper storeys of square keeps, two to each face, stacked in
    // columns from storey to storey, sill 0.95 m above the floor. A window is cut only where nothing stands against the
    // wall inside or out across it (a flight of stairs, furniture, a hall roof, a banner or corpse hung on the face), so no
    // opening looks onto the side of a stair or a wardrobe. Dressed stone frames each one: a sill, jamb quoins and an arch
    // of voussoirs. The openings are glassless; an invisible bar stops anyone falling out. The round donjon has none.
    public partial class FortLevel
    {
        public const float WindowWidth = 0.9f, WindowRise = 1.4f, WindowSill = 0.95f;
        public class KeepWindow { public Vector3 Centre, Outward; public int Storey; }
        public readonly List<KeepWindow> KeepWindowList = new List<KeepWindow>();
        static readonly string[] KeepWallPieces = { "Keep west wall", "Keep east wall", "Keep north wall", "Keep entry pier", "Keep entry lintel" };

        void KeepWindows()
        {
            if (Plan.KeepStyle == "RoundDonjon") return;
            var b = Plan.Buildings.FirstOrDefault(k => k.Kind == 38); if (b == null) return;
            float w = b.Width * S, d = b.Depth * S; Vector3 p = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f);
            LowerHangings(p, w, d);
            var pieces = transform.Cast<Transform>().Where(t => KeepWallPieces.Contains(t.name) && t.GetComponent<Renderer>() != null).ToList();
            var obstacles = GetComponentsInChildren<Renderer>(true)
                .Where(r => r.enabled && !pieces.Contains(r.transform) && r.name != "Banded corner stone" && r.GetComponent<DaggerfallBillboardBatch>() == null).ToList();
            var skipped = new List<string>();
            float r0 = WindowWidth / 2, height = WindowRise + r0;
            var cuts = new Dictionary<Transform, List<Vector4>>();   // piece -> (along0, along1, sill, top)
            foreach (var n in new[] { Vector3.left, Vector3.right, Vector3.back, Vector3.forward })
            {
                bool xFace = Mathf.Abs(n.x) > 0.5f; Vector3 t = xFace ? Vector3.forward : Vector3.right;
                float half = xFace ? w / 2 : d / 2, length = xFace ? d : w;
                Vector3 plane = p + n * (half - 0.35f);
                foreach (float along in new[] { -length / 4, length / 4 })
                    for (int k = 1; k < KeepFloorCount; k++)
                    {
                        float sill = KeepLevel(k) + WindowSill, top = sill + height;
                        Vector3 centre = plane + t * along + Vector3.up * (sill + top) / 2;
                        // Room round it from the sill up: 0.75 m either side, about a metre into the room and half a metre out
                        // from the face (a rail or chest lower than the sill does not block a window).
                        Vector3 size = (xFace ? new Vector3(2.05f, 0, 1.5f) : new Vector3(1.5f, 0, 2.05f)) + Vector3.up * (height + 0.05f);
                        var clear = WorldBounds(centre - n * 0.15f + Vector3.up * 0.075f, size);
                        var blocker = obstacles.FirstOrDefault(o => o.bounds.Intersects(clear));
                        if (blocker != null) { skipped.Add(n + "/" + k + "/" + along.ToString("0.0") + ": " + blocker.name); continue; }
                        float a = Vector3.Dot(centre, t);
                        var piece = pieces.FirstOrDefault(q =>
                        {
                            Vector3 c = q.localPosition, s = q.localScale;
                            return Mathf.Abs(Vector3.Dot(c - plane, n)) < 0.05f && Mathf.Abs(Vector3.Dot(s, n)) < 0.75f &&
                                Vector3.Dot(c, t) - Vector3.Dot(s, t) / 2 < a - r0 - 0.3f && Vector3.Dot(c, t) + Vector3.Dot(s, t) / 2 > a + r0 + 0.3f &&
                                c.y - s.y / 2 < sill - 0.3f && c.y + s.y / 2 > top + 0.3f;
                        });
                        if (piece == null) continue;
                        if (!cuts.ContainsKey(piece)) cuts[piece] = new List<Vector4>();
                        cuts[piece].Add(new Vector4(a - r0, a + r0, sill, top));
                        KeepWindowList.Add(new KeepWindow { Centre = centre, Outward = n, Storey = k });
                    }
            }
            Debug.Log("[Forts] Keep windows: " + KeepWindowList.Count + " cut; kept shut: " + string.Join("; ", skipped.ToArray()));
            foreach (var pair in cuts) CutWindows(pair.Key, pair.Value);
            foreach (var win in KeepWindowList) FrameWindow(win);
        }
        // Banners and hangings on a keep face under a window column hang from just below the first-storey sill, so the
        // window opens above them (the owner's playtest marked windows right over Bodius's front hangings).
        void LowerHangings(Vector3 p, float w, float d)
        {
            float limit = KeepLevel(1) + WindowSill - 0.15f;
            var bars = GetComponentsInChildren<Renderer>(true).Where(r => r.name == "Banner crossbar").ToList();
            foreach (var pair in ArtHangings)
            {
                var r = pair.Key; if (r == null) continue;
                var b = r.bounds; Vector3 l = transform.InverseTransformPoint(b.center); float dx = l.x - p.x, dz = l.z - p.z;
                float along;
                if (Mathf.Abs(Mathf.Abs(dx) - w / 2) < 0.6f && Mathf.Abs(dz) < d / 2) along = Mathf.Abs(dz) - d / 4;
                else if (Mathf.Abs(Mathf.Abs(dz) - d / 2) < 0.6f && Mathf.Abs(dx) < w / 2) along = Mathf.Abs(dx) - w / 4;
                else continue;
                float top = transform.InverseTransformPoint(b.max).y, bottom = transform.InverseTransformPoint(b.min).y;
                if (Mathf.Abs(along) > 1.3f || top <= limit || bottom > KeepLevel(1) + WindowSill + WindowRise) continue;
                Vector3 drop = transform.TransformVector(Vector3.down * (top - limit));
                foreach (var bar in bars.Where(x => x != null && new Vector2(x.bounds.center.x - b.center.x, x.bounds.center.z - b.center.z).magnitude < 0.5f && Mathf.Abs(x.bounds.center.y - b.max.y) < 0.35f))
                    bar.transform.position += drop;
                r.transform.position += drop;
                var sway = r.GetComponent<FortSway>(); if (sway != null) sway.Shift(drop);
            }
        }
        Bounds WorldBounds(Vector3 localCentre, Vector3 size)
        {
            var bounds = new Bounds(transform.TransformPoint(localCentre), Vector3.zero);
            for (int i = 0; i < 8; i++)
                bounds.Encapsulate(transform.TransformPoint(localCentre + Vector3.Scale(size / 2, new Vector3(i % 2 == 0 ? -1 : 1, i / 2 % 2 == 0 ? -1 : 1, i / 4 == 0 ? -1 : 1))));
            return bounds;
        }
        // Rebuilds one wall box around its openings: full-height piers between window columns, and in each column the
        // masonry below, between and above the openings; a stepped arch fills each opening's head.
        void CutWindows(Transform piece, List<Vector4> holes)
        {
            Vector3 c = piece.localPosition, s = piece.localScale; bool alongX = s.x > s.z;
            Vector3 t = alongX ? Vector3.right : Vector3.forward, n = alongX ? Vector3.forward : Vector3.right;
            float thick = alongX ? s.z : s.x, depth = Vector3.Dot(c, n), lo = Vector3.Dot(c, t) - Vector3.Dot(s, t) / 2, hi = lo + Vector3.Dot(s, t);
            float bottom = c.y - s.y / 2, roof = c.y + s.y / 2;
            int surface = Plan.Special == "Karen" ? KarenHarling : piece.name == "Keep entry lintel" ? 1 : 0;
            string name = piece.name;
            System.Action<float, float, float, float> part = (a0, a1, y0, y1) =>
            {
                if (a1 - a0 < 0.005f || y1 - y0 < 0.005f) return;
                Box(name, t * ((a0 + a1) / 2) + n * depth + Vector3.up * ((y0 + y1) / 2), t * (a1 - a0) + n * thick + Vector3.up * (y1 - y0), surface);
            };
            float cursor = lo;
            foreach (var column in holes.GroupBy(h => Mathf.Round(h.x * 100)).OrderBy(g => g.Key))
            {
                var first = column.First(); part(cursor, first.x, bottom, roof);
                float y = bottom;
                foreach (var h in column.OrderBy(h => h.z))
                {
                    part(h.x, h.y, y, h.z); y = h.w;
                    // The arch: six slices of masonry stepping down to the round head.
                    float r0 = (h.y - h.x) / 2, spring = h.w - r0, mid = (h.x + h.y) / 2;
                    for (int i = 0; i < 6; i++)
                    {
                        float a0 = h.x + i * r0 / 3, a1 = a0 + r0 / 3, u = (a0 + a1) / 2 - mid;
                        part(a0, a1, spring + Mathf.Sqrt(Mathf.Max(0, r0 * r0 - u * u)), h.w);
                    }
                }
                part(first.x, first.y, y, roof);
                cursor = first.y;
            }
            part(cursor, hi, bottom, roof);
            piece.gameObject.SetActive(false); Destroy(piece.gameObject);
        }
        // Dressed stone round an opening (the lintel's stone). 0.9.3 (owner: the frame flickered): no frame face shares a plane
        // with the wall. Every stone reaches 2 cm into the opening past the cut wall, the sill's top stands 2 cm above
        // the masonry under it, and the frame stands 5 cm proud of both faces.
        void FrameWindow(KeepWindow win)
        {
            Vector3 n = win.Outward, na = new Vector3(Mathf.Abs(n.x), 0, Mathf.Abs(n.z)), t = Mathf.Abs(n.x) > 0.5f ? Vector3.forward : Vector3.right;
            const float inset = 0.02f, deep = 0.7f + 0.1f;
            float r0 = WindowWidth / 2, sill = win.Centre.y - (WindowRise + r0) / 2, spring = sill + WindowRise, ledge = sill + inset;
            Vector3 foot = new Vector3(win.Centre.x, 0, win.Centre.z);
            Box("Keep window sill", foot + Vector3.up * (ledge - 0.08f) + n * 0.06f, t * (WindowWidth + 0.5f) + na * (deep + 0.12f) + Vector3.up * 0.16f, 1);
            foreach (float side in new[] { -1f, 1f })
                for (int i = 0; i < 3; i++)   // quoins, alternately long and short, from the sill to the arch's spring
                {
                    float wide = (i % 2 == 0 ? 0.3f : 0.2f) + inset, y0 = ledge + i * (spring - ledge) / 3, tall = (spring - ledge) / 3 - 0.02f;
                    Box("Keep window jamb", foot + t * (side * (r0 - inset + wide / 2)) + Vector3.up * (y0 + 0.01f + tall / 2), t * wide + na * deep + Vector3.up * tall, 1)
                        .GetComponent<Collider>().enabled = false;
                }
            for (int i = 0; i < 7; i++)
            {
                float angle = (i + 0.5f) * 180f / 7 * Mathf.Deg2Rad; Vector3 radial = t * Mathf.Cos(angle) + Vector3.up * Mathf.Sin(angle);
                Box("Keep window voussoir", foot + Vector3.up * spring + radial * (r0 - inset + 0.13f), new Vector3(Mathf.PI * (r0 + 0.12f) / 7 - 0.025f, 0.26f, deep), 1, null,
                    Quaternion.LookRotation(n, radial)).GetComponent<Collider>().enabled = false;
            }
            var bar = new GameObject("Keep window bar"); bar.transform.SetParent(transform, false);
            bar.transform.localPosition = win.Centre; bar.transform.localRotation = Quaternion.LookRotation(n);
            var box = bar.AddComponent<BoxCollider>(); box.size = new Vector3(WindowWidth, WindowRise + r0, 0.1f);
        }
    }
}
