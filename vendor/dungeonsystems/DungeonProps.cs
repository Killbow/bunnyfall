using System;
using System.Collections.Generic;
using UnityEngine;

namespace DungeonSystems
{
    // Low-poly props (0.9.11, owner: "make low poly ones yourself"): an orc skull totem, a weapon rack and a supply pile.
    // Built from boxes and lathed shapes with generated textures (64 px vanilla, 256 px HD) that follow Textures / Resolution
    // while placed. Each returns a root at its floor centre, front towards local -z, with one solid box collider.
    public static partial class DungeonArt
    {
        // --- generated textures -----------------------------------------------------------------------------------------
        public static Texture2D Wood()
        {
            return Generate("ds-wood", (u, v) =>
            {
                float grain = 0.5f + 0.5f * Mathf.Sin((u * 5 + Noise(u * 3, v * 12) * 1.4f) * Mathf.PI * 2);
                float knot = Mathf.Clamp01(1 - new Vector2(Mathf.Repeat(u * 2, 1) - 0.6f, (Mathf.Repeat(v * 1.5f, 1) - 0.3f) * 0.6f).magnitude * 9);
                var c = Color.Lerp(new Color(0.36f, 0.22f, 0.11f), new Color(0.5f, 0.33f, 0.17f), grain);
                return Color.Lerp(c, new Color(0.18f, 0.1f, 0.05f), knot * 0.8f);
            });
        }
        public static Texture2D Bone()
        {
            return Generate("ds-bone", (u, v) =>
            {
                float n = Noise(u * 10, v * 10), crack = Mathf.Abs(Noise(u * 26 + 7, v * 26) - 0.5f) < 0.025f ? 1 : 0;
                return Color.Lerp(new Color(0.84f, 0.79f, 0.66f) * (0.86f + 0.16f * n), new Color(0.42f, 0.36f, 0.27f), crack * 0.7f);
            });
        }
        public static Texture2D RedCloth()
        {
            return Generate("ds-red-cloth", (u, v) =>
            {
                float weave = (Mathf.Repeat(u * 32, 1) < 0.5f) ^ (Mathf.Repeat(v * 32, 1) < 0.5f) ? 1 : 0.88f;
                return new Color(0.55f, 0.08f, 0.06f) * weave * (0.8f + 0.25f * Noise(u * 6, v * 6));
            });
        }
        public static Texture2D Leather()
        {
            return Generate("ds-leather", (u, v) => new Color(0.33f, 0.2f, 0.11f) * (0.8f + 0.3f * Noise(u * 14, v * 14)));
        }
        public static Texture2D Burlap()
        {
            return Generate("ds-burlap", (u, v) =>
            {
                float threads = 0.85f + 0.15f * ((Mathf.Repeat(u * 24, 1) < 0.5f) ^ (Mathf.Repeat(v * 24, 1) < 0.5f) ? 1 : 0);
                return new Color(0.64f, 0.53f, 0.34f) * threads * (0.85f + 0.2f * Noise(u * 8, v * 8));
            });
        }
        // 0.9.14 (Forts 0.19.0 features): rotten timber (grey-brown, split, mould spots), parchment (map scraps and notes) and a
        // clipped hedge (the Fort Karen garden maze).
        public static Texture2D RottenWood()
        {
            return Generate("ds-rotten-wood", (u, v) =>
            {
                float grain = 0.5f + 0.5f * Mathf.Sin((u * 7 + Noise(u * 3, v * 14) * 1.6f) * Mathf.PI * 2);
                var c = Color.Lerp(new Color(0.24f, 0.19f, 0.14f), new Color(0.38f, 0.33f, 0.26f), grain) * (0.8f + 0.3f * Noise(u * 9, v * 9));
                float split = Mathf.Abs(Noise(u * 22 + 3, v * 4) - 0.5f) < 0.02f ? 1 : 0;
                float mould = Mathf.Clamp01((Noise(u * 12 + 9, v * 12) - 0.68f) * 5);
                c = Color.Lerp(c, new Color(0.08f, 0.06f, 0.04f), split * 0.9f);
                return Color.Lerp(c, new Color(0.22f, 0.27f, 0.16f), mould * 0.6f);
            });
        }
        public static Texture2D Parchment()
        {
            return Generate("ds-parchment", (u, v) =>
            {
                float edge = Mathf.Min(Mathf.Min(u, 1 - u), Mathf.Min(v, 1 - v));
                var c = new Color(0.86f, 0.77f, 0.58f) * (0.86f + 0.16f * Noise(u * 7, v * 7));
                c = Color.Lerp(c, new Color(0.55f, 0.42f, 0.25f), Mathf.Clamp01((0.12f - edge) * 8));
                // Faded ink lines.
                float line = Mathf.Repeat(v * 9, 1);
                if (edge > 0.14f && line > 0.45f && line < 0.53f && Noise(u * 30, v * 9) > 0.35f) c = Color.Lerp(c, new Color(0.25f, 0.17f, 0.1f), 0.6f);
                return c;
            });
        }
        public static Texture2D Hedge()
        {
            return Generate("ds-hedge", (u, v) =>
            {
                float leaf = Noise(u * 24, v * 24) * 0.6f + Noise(u * 60 + 5, v * 60) * 0.4f;
                float shade = Noise(u * 5 + 2, v * 5);
                var c = Color.Lerp(new Color(0.09f, 0.2f, 0.07f), new Color(0.28f, 0.47f, 0.17f), leaf);
                return c * (0.75f + 0.35f * shade);
            });
        }
        // Crate sides: four horizontal planks with dark seams inside a darker frame.
        public static Texture2D Crate()
        {
            return Generate("ds-crate", (u, v) =>
            {
                float edge = Mathf.Min(Mathf.Min(u, 1 - u), Mathf.Min(v, 1 - v));
                var wood = new Color(0.5f, 0.35f, 0.18f) * (0.85f + 0.2f * Noise(u * 4, v * 20));
                if (edge < 0.09f) return new Color(0.33f, 0.21f, 0.1f) * (0.9f + 0.15f * Noise(u * 20, v * 20));
                return Mathf.Repeat(v * 4, 1) < 0.06f ? new Color(0.16f, 0.1f, 0.05f) : wood;
            });
        }
        // Barrel: vertical staves.
        public static Texture2D Staves()
        {
            return Generate("ds-staves", (u, v) =>
            {
                float stave = Mathf.Repeat(u * 12, 1);
                var wood = new Color(0.47f, 0.3f, 0.15f) * (0.85f + 0.2f * Noise(u * 12, v * 6));
                return stave < 0.06f ? new Color(0.17f, 0.1f, 0.05f) : wood;
            });
        }

        // Powder keg warning (0.18.0, owner): a red painted X on bare staves, wrapped over three faces of a keg.
        public static Texture2D KegMark()
        {
            return Generate("ds-keg-mark", (u, v) =>
            {
                var wood = new Color(0.47f, 0.3f, 0.15f) * (0.85f + 0.2f * Noise(u * 12, v * 6));
                float a = Mathf.Abs(u - v), b = Mathf.Abs(u + v - 1);
                float d = Mathf.Min(a, b) * 0.7071f, edge = Mathf.Min(Mathf.Min(u, 1 - u), Mathf.Min(v, 1 - v));
                if (d < 0.065f && edge > 0.06f) return new Color(0.72f, 0.07f, 0.05f) * (0.85f + 0.2f * Noise(u * 20, v * 20));
                return wood;
            });
        }

        // --- props ------------------------------------------------------------------------------------------------------
        // An orc war totem: a 2.6 m pole with leather wraps, a horned ox skull on top, two small skulls and red cloth strips.
        public static GameObject OrcTotem(string name, Transform parent)
        {
            var root = new GameObject(name); root.transform.SetParent(parent, false);
            var wood = new Builder(); wood.Lathe(Vector3.zero, new[] { new Vector2(0.12f, 0), new Vector2(0.1f, 2.5f), new Vector2(0.001f, 2.55f) }, 8, true, 0.6f);
            var leather = new Builder();
            foreach (float y in new[] { 0.6f, 1.35f, 2.05f })
                leather.Lathe(Vector3.up * y, new[] { new Vector2(0.125f, 0), new Vector2(0.125f, 0.09f), new Vector2(0.11f, 0.1f) }, 8);
            var bone = new Builder();
            Vector3 skull = new Vector3(0, 2.55f, -0.06f);
            bone.Box(skull + new Vector3(0, 0.1f, 0), new Vector3(0.24f, 0.2f, 0.26f));          // cranium
            bone.Box(skull + new Vector3(0, 0.02f, -0.2f), new Vector3(0.14f, 0.12f, 0.2f));      // snout
            foreach (float side in new[] { -1f, 1f })
            {
                int start = bone.V.Count;
                bone.Box(skull + new Vector3(side * 0.3f, 0.2f, 0), new Vector3(0.36f, 0.07f, 0.07f));   // horn, swept up and out (0.18.0: no detached tip)
                bone.Rotate(start, skull + new Vector3(side * 0.12f, 0.2f, 0), Quaternion.Euler(0, 0, side * 28));
                bone.Lathe(new Vector3(side * 0.16f, 1.55f, -0.02f), Skull, 8);                          // small skulls tied to the pole
            }
            var cloth = new Builder();
            for (int i = 0; i < 4; i++)
            {
                float a = i * 90 + 30; Vector3 at = Quaternion.Euler(0, a, 0) * new Vector3(0, 0, -0.13f);
                int start = cloth.V.Count;
                cloth.Box(at + new Vector3(0, 2.05f - 0.3f - i * 0.04f, 0), new Vector3(0.07f, 0.6f + i * 0.08f, 0.012f));
                cloth.Rotate(start, at + Vector3.up * 2.1f, Quaternion.Euler(0, a, 0) * Quaternion.Euler(0, 0, (i % 2 == 0 ? 8 : -6)));
            }
            Dress(root, name, new[] { wood, leather, bone, cloth }, new Func<Texture2D>[] { Wood, Leather, Bone, RedCloth });
            Solid(root, new Vector3(0, 1.4f, 0), new Vector3(0.5f, 2.8f, 0.5f));
            return root;
        }
        static readonly Vector2[] Skull = { new Vector2(0.001f, 0), new Vector2(0.06f, 0.01f), new Vector2(0.085f, 0.05f), new Vector2(0.09f, 0.1f),
            new Vector2(0.07f, 0.15f), new Vector2(0.001f, 0.17f) };

        // A weapon rack 1.8 m wide: three swords and two spears stand in it, a round shield leans on its front.
        public static GameObject WeaponRack(string name, Transform parent)
        {
            var root = new GameObject(name); root.transform.SetParent(parent, false);
            var wood = new Builder();
            foreach (float x in new[] { -0.85f, 0.85f })
            {
                wood.Box(new Vector3(x, 0.7f, 0), new Vector3(0.1f, 1.4f, 0.1f));
                wood.Box(new Vector3(x, 0.04f, 0), new Vector3(0.12f, 0.08f, 0.6f));
            }
            wood.Box(new Vector3(0, 1.25f, 0), new Vector3(1.8f, 0.08f, 0.08f));
            wood.Box(new Vector3(0, 0.25f, 0), new Vector3(1.8f, 0.07f, 0.28f));
            var iron = new Builder(); var leather = new Builder();
            foreach (float x in new[] { -0.55f, -0.3f, -0.05f })
            {
                iron.Box(new Vector3(x, 0.73f, 0), new Vector3(0.05f, 0.85f, 0.012f));                 // blade
                iron.Box(new Vector3(x, 1.17f, 0), new Vector3(0.18f, 0.03f, 0.035f));                // crossguard
                leather.Box(new Vector3(x, 1.28f, 0), new Vector3(0.032f, 0.18f, 0.032f));            // grip
                iron.Box(new Vector3(x, 1.39f, 0), new Vector3(0.05f, 0.04f, 0.05f));                 // pommel
            }
            foreach (float x in new[] { 0.3f, 0.55f })
            {
                wood.Box(new Vector3(x, 1.08f, 0), new Vector3(0.035f, 1.66f, 0.035f));               // spear shaft
                iron.Lathe(new Vector3(x, 1.9f, 0), new[] { new Vector2(0.001f, 0), new Vector2(0.04f, 0.04f), new Vector2(0.001f, 0.26f) }, 4);
            }
            int shield = wood.V.Count;
            Vector3 boss = new Vector3(0.05f, 0.38f, -0.2f);
            wood.Lathe(boss, new[] { new Vector2(0.001f, -0.02f), new Vector2(0.36f, -0.02f), new Vector2(0.36f, 0.02f), new Vector2(0.001f, 0.02f) }, 14, false, 0.8f);
            wood.Rotate(shield, boss, Quaternion.Euler(-74, 0, 0));
            int bossStart = iron.V.Count;
            iron.Lathe(boss + Vector3.up * 0.02f, new[] { new Vector2(0.08f, 0), new Vector2(0.06f, 0.04f), new Vector2(0.001f, 0.06f) }, 8);
            iron.Rotate(bossStart, boss, Quaternion.Euler(-74, 0, 0));
            Dress(root, name, new[] { wood, iron, leather }, new Func<Texture2D>[] { Wood, WornIron, Leather });
            Solid(root, new Vector3(0, 0.75f, -0.05f), new Vector3(1.9f, 1.5f, 0.6f));
            return root;
        }

        // A supply pile about 2 m across: three crates, grain sacks and a banded barrel.
        public static GameObject SupplyPile(string name, Transform parent)
        {
            var root = new GameObject(name); root.transform.SetParent(parent, false);
            var crates = new Builder();
            crates.Box(new Vector3(-0.45f, 0.4f, 0.05f), Vector3.one * 0.8f);
            int c2 = crates.V.Count; crates.Box(new Vector3(0.38f, 0.35f, 0.12f), Vector3.one * 0.7f);
            crates.Rotate(c2, new Vector3(0.38f, 0, 0.12f), Quaternion.Euler(0, 16, 0));
            int c3 = crates.V.Count; crates.Box(new Vector3(-0.42f, 1.1f, 0.08f), Vector3.one * 0.6f);
            crates.Rotate(c3, new Vector3(-0.42f, 0.8f, 0.08f), Quaternion.Euler(0, -11, 0));
            var sacks = new Builder();
            Vector2[] sack = { new Vector2(0.001f, 0), new Vector2(0.24f, 0.02f), new Vector2(0.29f, 0.22f), new Vector2(0.22f, 0.45f),
                new Vector2(0.07f, 0.55f), new Vector2(0.08f, 0.62f), new Vector2(0.001f, 0.64f) };
            sacks.Lathe(new Vector3(0.62f, 0, -0.5f), sack, 10);
            int lying = sacks.V.Count; sacks.Lathe(new Vector3(0.38f, 0.72f, 0.12f), sack, 10);
            sacks.Rotate(lying, new Vector3(0.38f, 0.92f, 0.12f), Quaternion.Euler(0, 30, 82));
            var barrel = new Builder();
            barrel.Lathe(new Vector3(-0.2f, 0, -0.62f), new[] { new Vector2(0.001f, 0), new Vector2(0.25f, 0), new Vector2(0.29f, 0.36f), new Vector2(0.25f, 0.72f), new Vector2(0.001f, 0.72f) }, 12, true, 0.7f);
            var iron = new Builder();
            foreach (float y in new[] { 0.12f, 0.58f })
                iron.Lathe(new Vector3(-0.2f, y, -0.62f), new[] { new Vector2(0.275f, 0), new Vector2(0.285f, 0.03f), new Vector2(0.275f, 0.05f) }, 12);
            Dress(root, name, new[] { crates, sacks, barrel, iron }, new Func<Texture2D>[] { Crate, Burlap, Staves, WornIron });
            Solid(root, new Vector3(0, 0.7f, -0.15f), new Vector3(2.0f, 1.4f, 1.5f));
            return root;
        }

        // One child per texture; materials are owned by the root and re-textured when Textures / Resolution changes.
        static void Dress(GameObject root, string name, Builder[] parts, Func<Texture2D>[] textures)
        {
            var prop = root.AddComponent<DungeonArtProp>();
            for (int i = 0; i < parts.Length; i++)
            {
                if (parts[i].V.Count == 0) continue;
                var material = Material(textures[i]());
                var go = parts[i].Make(name + " " + i, root.transform, material);
                Own(root, material);
                prop.Add(go.GetComponent<Renderer>(), textures[i]);
            }
        }
        static void Solid(GameObject root, Vector3 centre, Vector3 size)
        {
            var box = root.AddComponent<BoxCollider>(); box.center = centre; box.size = size;
        }
    }

    // Re-textures a prop's parts when the Textures / Resolution setting changes.
    public sealed class DungeonArtProp : MonoBehaviour
    {
        readonly List<KeyValuePair<Renderer, Func<Texture2D>>> parts = new List<KeyValuePair<Renderer, Func<Texture2D>>>();
        internal void Add(Renderer renderer, Func<Texture2D> texture) { parts.Add(new KeyValuePair<Renderer, Func<Texture2D>>(renderer, texture)); }
        void OnEnable() { DungeonArt.Changed += Refresh; }
        void OnDisable() { DungeonArt.Changed -= Refresh; }
        public void Refresh() { foreach (var p in parts) if (p.Key != null) p.Key.sharedMaterial.mainTexture = p.Value(); }
        public Texture Texture(int part) { return parts[part].Key.sharedMaterial.mainTexture; }
    }
}
