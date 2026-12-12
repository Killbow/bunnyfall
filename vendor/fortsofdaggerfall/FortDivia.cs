using System.Collections.Generic;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        const float DiviaHeight = 10;
        const float LowerTerrace = -9.75f, MiddleTerrace = -5;
        internal Vector3[] DiviaRoute;

        void BuildDivia()
        {
            float edge = -HalfZ - 3;
            DiviaTerrace("Lower enceinte", HalfX + 14, -edge + 12, -DiviaHeight - 1, LowerTerrace, true);
            DiviaTerrace("Middle enceinte", HalfX + 9, -edge + 6, LowerTerrace - 0.1f, MiddleTerrace, true);
            DiviaTerrace("Summit", HalfX + 4, -edge, MiddleTerrace - 0.1f, 0, false);

            var lowerFoot = new Vector3(-16, LowerTerrace, edge - 9.5f);
            var lowerTop = new Vector3(15, MiddleTerrace, edge - 9.5f);
            var upperFoot = new Vector3(15, MiddleTerrace, edge - 3.5f);
            var upperTop = new Vector3(0, 0, edge - 3.5f);
            Stairs("Divia lower ascent", lowerFoot, lowerTop, 3.2f);
            Stairs("Divia upper ascent", upperFoot, upperTop, 3.2f);
            // Keep the raised landing faces clear of the courts and lap only the last tread of each flight.
            Box("Divia middle landing", new Vector3(15, MiddleTerrace - 0.14f, edge - 5.15f), new Vector3(3.4f, 0.36f, 5.5f), 1);
            Box("Divia middle landing approach", new Vector3(15.65f, MiddleTerrace - 0.14f, edge - 9.35f), new Vector3(2.1f, 0.36f, 2.9f), 1);
            Box("Divia summit landing", new Vector3(0, -0.14f, edge - 0.25f), new Vector3(3.4f, 0.36f, 3.3f), 1);
            Box("Divia summit landing approach", new Vector3(-0.7f, -0.14f, edge - 3.1f), new Vector3(2.0f, 0.36f, 2.4f), 1);

            // The path reaches the lowest court through a small ruined barbican, then doubles back uphill.
            TravelArrival = lowerFoot + Vector3.back * 3.9f;
            ArrivalYaw = 0;
            Box("Divia barbican approach", new Vector3(-16, LowerTerrace - 0.09f, edge - 12.1f), new Vector3(3.4f, 0.26f, 4.6f), 1);
            foreach (float side in new[] { -1f, 1f })
                Box("Divia barbican pier", new Vector3(-16 + side * 2.15f, LowerTerrace + 1.1f, edge - 11.85f),
                    new Vector3(0.95f, 2.25f, 1.5f), 0);
            Prism("Divia intermediate bastion", new Vector3(HalfX + 7.25f, 0, 3.7f), 3.2f, 16, 0, LowerTerrace, MiddleTerrace + 0.35f, 0, true);
            DiviaRoute = new[] { TravelArrival, lowerFoot, lowerTop, upperFoot, upperTop, Arrival };
        }

        void DiviaTerrace(string name, float halfX, float halfZ, float bottom, float top, bool curtain)
        {
            const int sides = 40;
            var outline = new Vector3[sides];
            for (int i = 0; i < sides; i++)
            {
                float angle = (i + 0.5f) * 2 * Mathf.PI / sides;
                float x = Mathf.Cos(angle), z = Mathf.Sin(angle);
                outline[i] = new Vector3(halfX * Mathf.Sign(x) * Mathf.Pow(Mathf.Abs(x), 0.36f), top,
                    halfZ * Mathf.Sign(z) * Mathf.Pow(Mathf.Abs(z), 0.36f) + 0.9f * x);
            }
            var floor = new List<Vector3> { Vector3.up * top };
            floor.AddRange(outline);
            var triangles = new List<int>();
            var walls = new List<Vector3>();
            var uv = new List<Vector2>();
            var wallTriangles = new List<int>();
            float u = 0;
            for (int i = 0; i < sides; i++)
            {
                int j = (i + 1) % sides, k = walls.Count;
                Vector3 a = outline[i], b = outline[j];
                float width = Vector3.Distance(a, b);
                triangles.AddRange(new[] { 0, j + 1, i + 1 });
                walls.AddRange(new[] { new Vector3(a.x, bottom, a.z), a, b, new Vector3(b.x, bottom, b.z) });
                uv.AddRange(new[] { new Vector2(u, bottom / 2), new Vector2(u, top / 2),
                    new Vector2(u + width / 2, top / 2), new Vector2(u + width / 2, bottom / 2) });
                wallTriangles.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                u += width / 2;
                var mid = (a + b) / 2;
                if (curtain && (mid.z > -halfZ + 4.5f || Mathf.Abs(mid.x) > 21f))
                    Box(name + " parapet", mid + Vector3.up * 0.49f, new Vector3(0.68f, 0.98f, width + 0.22f),
                        0, null, Quaternion.LookRotation(b - a));
            }
            var floorUV = floor.ConvertAll(p => new Vector2(p.x / 2f, p.z / 2f));
            MeshObject(name + " court", floor, floorUV, triangles, 8, true).GetComponent<MeshRenderer>().sharedMaterial = NaturalGround();
            MeshObject(name + " retaining wall", walls, uv, wallTriangles, 0, true);
        }
    }
}
