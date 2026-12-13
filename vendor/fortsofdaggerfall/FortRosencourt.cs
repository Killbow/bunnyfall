using System.Collections.Generic;
using System.Linq;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        internal readonly List<GameObject> WayrestFlags = new List<GameObject>();

        void BuildRosencourt()
        {
            var keep = Plan.Buildings.Single(b => b.Kind == 38);
            float w = keep.Width * S / 2, d = keep.Depth * S / 2;
            var centre = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            float roof = KeepLevel(KeepFloorCount);
            var greenSlate = new Material(Surface(RoofSurface)) { color = new Color(0.72f, 0.79f, 0.59f) };
            owned.Add(greenSlate);
            var gate = Plan.Buildings.Single(b => b.Step == Plan.MainGateStep && b.Kind >= 40 && b.Kind <= 43);
            var gateYard = Cell(gate.X + gate.Width / 2f, 0.06f, gate.Z + gate.Depth) + Vector3.forward * 1.2f;
            foreach (float side in new[] { -1f, 1f })
            {
                GuardPosts.Add(new Vector4(gateYard.x + side * 2.7f, gateYard.y, gateYard.z, float.NaN));
                GuardPosts.Add(new Vector4(centre.x + side * 2.7f, 0.06f, centre.z - d - 1.25f, 180));
            }
            foreach (float x in new[] { -1f, 1f })
                foreach (float z in new[] { -1f, 1f })
                {
                    Vector3 tower = centre + new Vector3(x * (w + 0.14f), 0, z * (d + 0.14f));
                    float deck = roof + (z > 0 ? 1.5f : 0.55f) + (x < 0 ? 0.45f : 0);
                    RosencourtTurret("Keep corner tower", tower, -0.18f, deck, 2.02f, greenSlate);
                }
            RosencourtTurret("Gate turret", centre + Vector3.back * (d + 0.48f), 3.8f, roof - 0.85f,
                1.32f, greenSlate);
            foreach (var tower in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
            {
                Vector3 deck = Cell(tower.X + tower.Width / 2f, 6.12f, tower.Z + tower.Depth / 2f);
                var outward = new Vector3(deck.x - centre.x, 0, deck.z - centre.z).normalized;
                WayrestFlagAt(deck + outward * 0.8f);
            }
        }

        void RosencourtTurret(string name, Vector3 centre, float bottom, float deck, float radius, Material slate)
        {
            const int sides = 16;
            Prism(name + " drum", centre, radius, sides, 0, bottom, deck, 0, true);
            Prism(name + " corbel course", centre, radius + 0.18f, sides, 0, deck - 0.45f, deck + 0.18f, 1, true);
            for (int i = 0; i < 8; i++)
            {
                Vector3 at = Around(centre, radius - 0.14f, i * 45, deck + 0.47f);
                Box(name + " merlon", at, new Vector3(0.68f, 0.66f, 0.39f), 0, null,
                    Quaternion.LookRotation(new Vector3(at.x - centre.x, 0, at.z - centre.z)));
            }
            for (int i = 0; i < 4; i++)
                Box(name + " roof post", Around(centre, radius - 0.35f, 45 + i * 90, deck + 1.0f),
                    new Vector3(0.21f, 1.95f, 0.21f), 2);
            float apex = deck + 2.1f + radius * 2.15f;
            var cone = Cone(name + " conical roof", centre, radius + 0.3f, sides, 0, deck + 1.88f, apex);
            cone.GetComponent<MeshRenderer>().sharedMaterial = slate;
            WayrestFlagAt(new Vector3(centre.x, apex - 0.04f, centre.z));
        }

        void WayrestFlagAt(Vector3 foot)
        {
            Box("Wayrest flagstaff", foot + Vector3.up * 1.15f, new Vector3(0.09f, 2.3f, 0.09f), 2).GetComponent<Collider>().enabled = false;
            var flag = DungeonArt.Flag("Wayrest flag", transform, "wayrest_flag", foot + Vector3.up * 2.17f, 2.05f);
            if (flag != null) WayrestFlags.Add(flag);
        }
    }
}
