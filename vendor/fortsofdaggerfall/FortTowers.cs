using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // Tower looks (0.8.0, FortPlan.TowerStyle): "Square" (default, every plan before 0.8.0), "Machicolated" (square with a
    // corbelled parapet), "Round" (drum, open crenellated deck), "RoundRoofed" (drum, parapet and conical slate roof) and
    // "Octagonal". Ballista towers and the tower the rampart stair lands on stay square: their firing step, ladder and
    // landing need a flat face.
    public partial class FortLevel
    {
        public const int RoofSurface = 9;
        HashSet<FortBuilding> squareTowers;

        public string StyleOf(FortBuilding tower)
        {
            if (Plan.Special == "Civita" && tower.Kind == 34) return "Square";   // the bell tower (FortSpecial.cs)
            string style = string.IsNullOrEmpty(Plan.TowerStyle) ? "Square" : Plan.TowerStyle;
            // "RoundCorners" / "HollowCorners": only the big (6-cell) corner towers are drums; smaller ones stay square.
            if (style == "RoundCorners") style = Mathf.Min(tower.Width, tower.Depth) >= 6 ? "Round" : "Square";
            if (style == "HollowCorners") style = Mathf.Min(tower.Width, tower.Depth) >= 6 ? "RoundHollow" : "Square";
            if (style == "Square") return style;
            if (squareTowers == null)
            {
                // Roofed and machicolated looks clash with a ballista's firing step or ladder; open drums take a round step.
                bool clash = Plan.TowerStyle == "RoundRoofed" || Plan.TowerStyle == "Machicolated" || Plan.TowerStyle == "HollowCorners" ||
                    Plan.TowerStyle == "DesertDome" || Plan.TowerStyle == "DesertTaper";
                squareTowers = new HashSet<FortBuilding>(clash ? BallistaTowers() : new List<FortBuilding>());
                Vector3 run = Plan.StairTop - Plan.StairFoot; run.y = 0;
                Vector3 lands = Plan.StairTop + run.normalized * (Plan.LandingDepth + 0.5f);
                foreach (var t in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
                {
                    Vector3 lo = Cell(t.X, 0, t.Z), hi = Cell(t.X + t.Width, 0, t.Z + t.Depth);
                    if (lands.x > lo.x - 0.5f && lands.x < hi.x + 0.5f && lands.z > lo.z - 0.5f && lands.z < hi.z + 0.5f) squareTowers.Add(t);
                }
            }
            return squareTowers.Contains(tower) ? "Square" : style;
        }
        // Half-size of the open deck square a group of props may use (inside merlons; inscribed in a ring tower).
        float DeckHalf(FortBuilding t, bool alongX)
        {
            string style = StyleOf(t);
            if (style == "Square" || style == "Machicolated") return (alongX ? t.Width : t.Depth) * S / 2 - (0.36f * S + 0.35f);
            float radius = Mathf.Min(t.Width, t.Depth) * S / 2 * (style == "DesertTaper" ? 0.86f : 1);
            return (radius - 1.0f) / 1.414f;
        }

        void StyledTower(FortBuilding b, string style)
        {
            float x = b.X + b.Width / 2f, z = b.Z + b.Depth / 2f; Vector3 c = Cell(x, 0, z);
            if (style == "Machicolated")
            {
                SquareTower(b);
                // A corbelled parapet band all round, carried on corbels every 0.9 m.
                Box("Tower machicolation", Cell(x, 5.92f, z), new Vector3(b.Width * S + 0.5f, 0.32f, b.Depth * S + 0.5f), 1);
                foreach (var face in new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back })
                {
                    bool facesX = face.x != 0; float half = (facesX ? b.Width : b.Depth) * S / 2, length = (facesX ? b.Depth : b.Width) * S;
                    Vector3 along = facesX ? Vector3.forward : Vector3.right;
                    for (float t = -length / 2 + 0.45f; t < length / 2 - 0.2f; t += 0.9f)
                        Box("Tower corbel", c + face * (half + 0.12f) + along * t + Vector3.up * 5.6f, facesX ? new Vector3(0.26f, 0.36f, 0.22f) : new Vector3(0.22f, 0.36f, 0.26f), 1);
                }
                return;
            }
            bool octagon = style == "Octagonal", roofed = style == "RoundRoofed" || style == "RoundHollow";
            int sides = octagon ? 8 : 20; float phase = octagon ? 22.5f : 0;
            float apothem = Mathf.Min(b.Width, b.Depth) * S / 2, radius = octagon ? apothem / Mathf.Cos(22.5f * Mathf.Deg2Rad) : apothem;
            bool hollow = style == "RoundHollow";
            // Curtain walls end square at the footprint: carry each one on to the drum so no slot opens beside it.
            var joins = new List<Vector3[]>(); float reach = hollow ? radius - HollowWall : 0;
            for (int i = 0; i < b.Depth; i++) { Join(b, b.X - 1, b.Z + i, c, joins, reach); Join(b, b.X + b.Width, b.Z + i, c, joins, reach); }
            for (int i = 0; i < b.Width; i++) { Join(b, b.X + i, b.Z - 1, c, joins, reach); Join(b, b.X + i, b.Z + b.Depth, c, joins, reach); }
            if (hollow)
            {
                // Enterable drum (image 2 castle): doorway towards the fort's middle, spiral stair to a roofed fighting deck.
                var walks = joins.Select(j => Mathf.Atan2(j[0].z - c.z, j[0].x - c.x) * Mathf.Rad2Deg).ToList();
                HollowTower("Tower " + b.Step, c, radius, new[] { 0f, 6.0f }, Mathf.Atan2(-c.z, -c.x) * Mathf.Rad2Deg, walks, true);
                return;
            }
            // Wall joins end at 6 m and extend under the disc. Leave a small step where they overlap the deck.
            float deckHeight = string.IsNullOrEmpty(Plan.DesertPalette) ? 6f : 6.04f;
            if (style == "DesertTaper")
            {
                float foot = radius;
                radius *= 0.86f;
                Prism("Battered desert tower", c, foot, sides, phase, -0.2f, deckHeight, 0, true, topRadius:radius);
                Prism("Desert tower crown", c, radius + 0.13f, sides, phase, 5.69f, 5.99f, 1, false, radius + 0.02f);
            }
            else
            {
                Prism("Tower drum", c, radius, sides, phase, -0.2f, deckHeight, 0, true);
                Prism("Tower string course", c, radius + 0.14f, sides, phase, 5.48f, 5.72f, 1, false, radius);
            }
            System.Func<Vector3, bool> walkway = p => joins.Any(j => DistanceToSegment(p, j[0], j[1]) < 0.95f);
            if (style == "DesertDome")
            {
                DesertCanopy("Domed watchtower", c, radius - 0.45f, 6, 8.65f, walkway);
            }
            if (!roofed)
            {
                // Merlons round the rim, open where a wall walk meets the deck.
                int count = Mathf.Max(6, Mathf.FloorToInt(2 * Mathf.PI * (radius - 0.33f) / 1.8f));
                for (int i = 0; i < count; i++)
                {
                    Vector3 at = Around(c, radius - 0.33f, phase + (i + 0.5f) * 360f / count, 0);
                    if (walkway(at) || (Plan.DesertRuin && (i + b.Step) % 5 >= 2)) continue;
                    Box("Tower merlon", at + Vector3.up * 6.55f, new Vector3(0.9f, 1.1f, 0.62f), 0, null, Quaternion.LookRotation(at - c));
                }
                return;
            }
            // Roofed drum: a parapet wall with doorways to the wall walks, a timber ceiling and a conical slate roof.
            float inner = radius - 0.3f;
            for (int i = 0; i < sides; i++)
            {
                Vector3 p0 = Around(c, inner, phase + i * 360f / sides, 0), p1 = Around(c, inner, phase + (i + 1) * 360f / sides, 0);
                Vector3 mid = (p0 + p1) / 2; float chord = Vector3.Distance(p0, p1) + 0.12f;
                // Doorways keep a 2.3 m clear opening; elsewhere the parapet is solid up to the roof.
                float y0 = walkway(mid) ? 8.3f : 6.0f;
                Box("Tower parapet", mid + Vector3.up * ((y0 + 8.6f) / 2), new Vector3(chord, 8.6f - y0, 0.6f), 0, null, Quaternion.LookRotation(mid - c));
            }
            Disc("Tower ceiling", c, radius - 0.05f, sides, phase, 8.6f, 2, false);
            Cone("Tower roof", c, radius + 0.45f, sides, phase, 8.55f, 8.55f + radius * 1.5f + 0.6f);
        }
        // stopShort > 0 ends the join that far from the tower centre (hollow towers keep their inside clear).
        void Join(FortBuilding b, int x, int z, Vector3 centre, List<Vector3[]> joins, float stopShort = 0)
        {
            if (x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth) return;
            int kind = Plan.Cells[z * Plan.Width + x]; if (kind < 10 || kind > 13) return;
            bool low = kind == 11 || kind == 13; float h = low ? 3.7f : 6.2f;
            Vector3 edge = Cell(Mathf.Clamp(x + 0.5f, b.X, b.X + b.Width), 0, Mathf.Clamp(z + 0.5f, b.Z, b.Z + b.Depth));
            bool alongX = x < b.X || x >= b.X + b.Width;   // the wall cell sits west or east of the tower
            Vector3 inward = alongX ? new Vector3(centre.x - edge.x, 0, 0) : new Vector3(0, 0, centre.z - edge.z);
            if (stopShort > 0)
            {
                // Stop where the wall's nearest edge meets the drum's inside face, so no corner pokes into a hollow tower.
                float lateral = Mathf.Abs(alongX ? edge.z - centre.z : edge.x - centre.x), nearEdge = Mathf.Max(0, lateral - S / 2);
                inward = inward.normalized * Mathf.Max(0.3f, inward.magnitude - Mathf.Sqrt(Mathf.Max(0, stopShort * stopShort - nearEdge * nearEdge)) - 0.05f);
            }
            Vector3 mid = edge + inward / 2 + Vector3.up * (h / 2 - 0.2f);
            Box("Tower wall join", mid, alongX ? new Vector3(Mathf.Abs(inward.x), h, S) : new Vector3(S, h, Mathf.Abs(inward.z)), 0);
            if (!low) joins.Add(new[] { new Vector3(edge.x, 0, edge.z), new Vector3(edge.x + inward.x, 0, edge.z + inward.z) });
        }
        static float DistanceToSegment(Vector3 p, Vector3 a, Vector3 b)
        {
            p.y = a.y = b.y = 0; Vector3 ab = b - a; float t = ab.sqrMagnitude < 1e-6f ? 0 : Mathf.Clamp01(Vector3.Dot(p - a, ab) / ab.sqrMagnitude);
            return Vector3.Distance(p, a + ab * t);
        }

        // --- Ring meshes. UVs follow the Box convention (2 m per tile across, the texture's own aspect upward) measured
        // along each face, so brickwork and slates never stretch round the curve.
        float VerticalTile(int surface) { var t = Surface(surface).mainTexture; return 2f * t.height / t.width; }
        GameObject MeshObject(string name, List<Vector3> v, List<Vector2> uv, List<int> tris, int surface, bool solid)
        {
            var mesh = new Mesh(); mesh.name = name; mesh.SetVertices(v); mesh.SetUVs(0, uv); mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals(); mesh.RecalculateBounds(); owned.Add(mesh);
            var go = new GameObject(name); go.transform.SetParent(transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh; go.AddComponent<MeshRenderer>().sharedMaterial = Surface(surface);
            if (solid) go.AddComponent<MeshCollider>().sharedMesh = mesh;
            return go;
        }
        public static Vector3 Around(Vector3 c, float radius, float degrees, float y)
        {
            float a = degrees * Mathf.Deg2Rad; return new Vector3(c.x + Mathf.Cos(a) * radius, y, c.z + Mathf.Sin(a) * radius);
        }
        // Vertical ring (outward faces, clockwise seen from outside) with an optional top cap.
        // inner > 0 (a trim band standing out from a wall of that radius): also close its underside and top as flat rings,
        // so the band is solid seen from below (0.9.0).
        GameObject Prism(string name, Vector3 c, float radius, int sides, float phase, float y0, float y1, int surface, bool cap,
            float inner = 0, float topRadius = 0)
        {
            if (topRadius <= 0) topRadius = radius;
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var tris = new List<int>(); float vt = VerticalTile(surface), u = 0;
            for (int i = 0; i < sides; i++)
            {
                Vector3 p0 = Around(c, radius, phase + i * 360f / sides, 0), p1 = Around(c, radius, phase + (i + 1) * 360f / sides, 0);
                float w = Vector3.Distance(p0, p1); int k = v.Count;
                Vector3 t0 = Around(c, topRadius, phase + i * 360f / sides, y1), t1 = Around(c, topRadius, phase + (i + 1) * 360f / sides, y1);
                v.AddRange(new[] { p0 + Vector3.up * y0, t0, t1, p1 + Vector3.up * y0 });
                uv.AddRange(new[] { new Vector2(u / 2, y0 / vt), new Vector2(u / 2, y1 / vt), new Vector2((u + w) / 2, y1 / vt), new Vector2((u + w) / 2, y0 / vt) });
                tris.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 }); u += w;
            }
            var go = MeshObject(name, v, uv, tris, surface, true);
            if (cap) Disc(name + " deck", c, topRadius, sides, phase, y1, surface, true).transform.SetParent(go.transform, true);
            if (inner > 0)
            {
                Annulus(name + " soffit", c, inner - 0.02f, radius, sides, phase, y0, surface, false).transform.SetParent(go.transform, true);
                Annulus(name + " top", c, inner - 0.02f, radius, sides, phase, y1, surface, true).transform.SetParent(go.transform, true);
            }
            return go;
        }
        // Flat ring between two radii, facing up or down.
        GameObject Annulus(string name, Vector3 c, float r0, float r1, int sides, float phase, float y, int surface, bool up)
        {
            float vt = VerticalTile(surface); var v = new List<Vector3>(); var uv = new List<Vector2>(); var tris = new List<int>();
            for (int i = 0; i <= sides; i++)
                foreach (float r in new[] { r0, r1 }) { var p = Around(c, r, phase + i * 360f / sides, y); v.Add(p); uv.Add(new Vector2(p.x / 2, p.z / vt)); }
            for (int i = 0; i < sides; i++)
            {
                int a = i * 2, b = a + 2;   // a inner, a+1 outer; b and b+1 the next spoke
                if (up) tris.AddRange(new[] { a, b + 1, a + 1, a, b, b + 1 }); else tris.AddRange(new[] { a, a + 1, b + 1, a, b + 1, b });
            }
            return MeshObject(name, v, uv, tris, surface, false);
        }
        // Flat polygon facing up (deck, with collision) or down (ceiling).
        GameObject Disc(string name, Vector3 c, float radius, int sides, float phase, float y, int surface, bool up)
        {
            float vt = VerticalTile(surface);
            var v = new List<Vector3> { new Vector3(c.x, y, c.z) }; var uv = new List<Vector2> { new Vector2(c.x / 2, c.z / vt) }; var tris = new List<int>();
            for (int i = 0; i <= sides; i++) { var p = Around(c, radius, phase + i * 360f / sides, y); v.Add(p); uv.Add(new Vector2(p.x / 2, p.z / vt)); }
            for (int i = 1; i <= sides; i++) { if (up) tris.AddRange(new[] { 0, i + 1, i }); else tris.AddRange(new[] { 0, i, i + 1 }); }
            return MeshObject(name, v, uv, tris, surface, up);
        }
        // Conical roof: each slope triangle is mapped flat (base along u, slant along v), so slates keep their size.
        GameObject Cone(string name, Vector3 c, float radius, int sides, float phase, float y0, float apex)
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var tris = new List<int>(); float vt = VerticalTile(RoofSurface);
            Vector3 top = new Vector3(c.x, apex, c.z);
            for (int i = 0; i < sides; i++)
            {
                Vector3 p0 = Around(c, radius, phase + i * 360f / sides, y0), p1 = Around(c, radius, phase + (i + 1) * 360f / sides, y0);
                float w = Vector3.Distance(p0, p1), slant = Vector3.Distance((p0 + p1) / 2, top); int k = v.Count;
                v.AddRange(new[] { p0, top, p1 });
                uv.AddRange(new[] { new Vector2(0, 0), new Vector2(w / 4, slant / vt), new Vector2(w / 2, 0) });
                tris.AddRange(new[] { k, k + 1, k + 2 });
            }
            var go = MeshObject(name, v, uv, tris, RoofSurface, false);
            Disc(name + " eaves", c, radius, sides, phase, y0 - 0.01f, 2, false).transform.SetParent(go.transform, true);
            return go;
        }
    }
}
