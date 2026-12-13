using System.Collections.Generic;
using DaggerfallWorkshop.Game;
using UnityEngine;

namespace DungeonSystems
{
    public static partial class DungeonArt
    {
        // Pole edge at localTop, free edge along local +X. Returns null if the artwork is unavailable.
        // still (0.18.0): a rigid flag with its folds baked in (no cloth animation), for flags that must not wave like banners.
        public static GameObject Flag(string name, Transform parent, string art, Vector3 localTop, float width, bool still = false)
        {
            var texture = Texture(art);
            if (texture == null) return null;
            var flag = new GameObject(name);
            flag.transform.SetParent(parent, false);
            flag.transform.localPosition = localTop;
            flag.AddComponent<DungeonFlag>().Build(art, texture, width, still);
            return flag;
        }
    }

    public sealed class DungeonFlag : MonoBehaviour
    {
        const int Sections = 12, SideVertices = (Sections + 1) * 2;
        readonly Vector3[] vertices = new Vector3[SideVertices * 2];
        Mesh mesh;
        Material material;
        string art;
        float width, height, phase;
        bool waving, still;

        internal void Build(string art, Texture2D texture, float width, bool still)
        {
            this.art = art; this.still = still;
            this.width = width;
            height = width * texture.height / texture.width;
            phase = Mathf.Repeat(transform.localPosition.x * 0.23f + transform.localPosition.z * 0.31f, 2 * Mathf.PI);
            mesh = new Mesh { name = gameObject.name };
            mesh.MarkDynamic();
            material = DungeonArt.Cutout(texture);
            gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
            gameObject.AddComponent<MeshRenderer>().sharedMaterial = material;

            var uv = new Vector2[vertices.Length];
            var triangles = new List<int>();
            for (int i = 0; i <= Sections; i++)
            {
                int n = i * 2;
                uv[n] = uv[n + SideVertices] = new Vector2(i / (float)Sections, 0);
                uv[n + 1] = uv[n + SideVertices + 1] = new Vector2(i / (float)Sections, 1);
                if (i == 0) continue;
                triangles.AddRange(new[] { n - 2, n - 1, n, n, n - 1, n + 1 });
                int back = n + SideVertices;
                triangles.AddRange(new[] { back - 2, back, back - 1, back, back + 1, back - 1 });
            }
            mesh.vertices = vertices;
            mesh.uv = uv;
            mesh.SetTriangles(triangles, 0);
            Shape(still ? 1.1f : 0);
            DungeonArt.Changed += RefreshArt;
        }

        void RefreshArt()
        {
            material.mainTexture = DungeonArt.Texture(art);
        }

        void Update()
        {
            if (still || GameManager.IsGamePaused) return;
            if (DungeonArt.AnimateBanners)
            {
                Shape(Time.time * 5f + phase);
                waving = true;
            }
            else if (waving)
            {
                Shape(0);
                waving = false;
            }
        }

        void Shape(float time)
        {
            for (int i = 0; i <= Sections; i++)
            {
                float u = i / (float)Sections;
                float ripple = Mathf.Sin(7.5f * u - time) + 0.25f * Mathf.Sin(15f * u - 1.7f * time);
                var edge = new Vector3(width * u, height * u * (-0.12f + 0.08f * Mathf.Sin(5 * u - time)),
                    width * 0.14f * u * ripple);
                int n = i * 2;
                vertices[n] = vertices[n + SideVertices] = edge + Vector3.down * height;
                vertices[n + 1] = vertices[n + SideVertices + 1] = edge;
            }
            mesh.vertices = vertices;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
        }

        void OnDestroy()
        {
            DungeonArt.Changed -= RefreshArt;
            Destroy(mesh);
            Destroy(material);
        }
    }
}
