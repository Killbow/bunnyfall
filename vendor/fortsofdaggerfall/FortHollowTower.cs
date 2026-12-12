using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // Enterable round towers (0.8.0): a drum you walk into from the yard (no load screen), with a stair spiralling up
    // the inside of the wall in the style of Arena in Daggerfall's stairwells (risers <= 0.25 m, one full turn per 4.4 m so
    // there is head room under every turn). Each storey has a floor disc inside the stair ring, guarded by a low parapet
    // that opens where the stair arrives; the top storey is an open crenellated deck or a deck under a conical slate roof.
    // Every part is a box or flat mesh with Box-style world UVs, so no texture is stretched.
    public partial class FortLevel
    {
        public const float SpiralRiser = 0.25f, SpiralTurnHeight = 4.4f, HollowWall = 0.8f, SpiralWidth = 1.3f;
        // Degrees of the last turn left open under the top deck: the stair is within 2.3 m head room plus a 0.3 m deck.
        const float TopOpening = (2.3f + 0.3f) / SpiralTurnHeight * 360f + 8;
        public readonly List<Transform> HollowTowers = new List<Transform>();
        // Base: height of the tower's ground floor above the fort (0.9.0: Civita's keep tower stands on the keep roof).
        public class HollowSpec { public Vector3 Centre; public float Radius, DoorAngle, Base; public float[] Levels; }
        public readonly List<HollowSpec> HollowSpecs = new List<HollowSpec>();
        // 1.0.5: a ground doorway is an opening (nothing for Clear or YardSpots to see); keep `clear` metres free before it.
        public bool BeforeTowerDoor(Vector3 local, float clear)
        {
            foreach (var h in HollowSpecs)
                if (h.Base == 0) { Vector3 d = Around(h.Centre, h.Radius + 1.8f, h.DoorAngle, 0) - local; d.y = 0; if (d.magnitude < clear + 2.2f) return true; }
            return false;
        }
        // A point on the stair's walking line (mid-width), local to the fort, after turning `degrees` from the first step.
        public Vector3 SpiralPoint(HollowSpec t, float degrees)
        {
            float ri = t.Radius - HollowWall - SpiralWidth, ro = t.Radius - HollowWall;
            float top = t.Levels[t.Levels.Length - 1], h = Mathf.Clamp(degrees / 360f * SpiralTurnHeight, 0, top);
            return Around(t.Centre, (ri + ro) / 2, t.DoorAngle + 40 + degrees, t.Base + h);
        }

        /// <param name="levels">Floor heights from 0 (ground) up; the last is the top deck.</param>
        /// <param name="doorAngle">Ground doorway direction, degrees round the y axis from +x towards +z.</param>
        /// <param name="walkways">Directions (degrees) of wall walks meeting the top deck; they get doorways or crenel gaps.</param>
        public Transform HollowTower(string name, Vector3 c, float radius, float[] levels, float doorAngle, IList<float> walkways, bool roofed, float baseY = 0)
        {
            var root = new GameObject(name).transform; root.SetParent(transform, false); HollowTowers.Add(root);
            HollowSpecs.Add(new HollowSpec { Centre = c, Radius = radius, DoorAngle = doorAngle, Levels = levels, Base = baseY });
            int sides = Mathf.Clamp(Mathf.RoundToInt(2 * Mathf.PI * radius / 1.15f), 12, 40);
            float step = 360f / sides, top = levels[levels.Length - 1], inner = radius - HollowWall, ri = inner - SpiralWidth, ro = inner;
            float wallTop = top + (roofed ? 2.6f : 0.0f);
            System.Func<float, float, float, bool> near = (a, b, half) => Mathf.Abs(Mathf.DeltaAngle(a, b)) < half;
            float doorHalf = 1.7f / (2 * Mathf.PI * radius) * 180f + step / 2, walkHalf = 1.6f / (2 * Mathf.PI * radius) * 180f + step / 2;
            // Drum wall: one box per side; the ground doorway (1.7 m wide, 2.7 m tall) and the deck doorways are left open.
            for (int i = 0; i < sides; i++)
            {
                float a = (i + 0.5f) * step; Vector3 mid = Around(c, radius - HollowWall / 2, a, 0);
                float chord = 2 * radius * Mathf.Sin(step * Mathf.Deg2Rad / 2) + 0.1f; var turn = Quaternion.LookRotation(mid - c);
                System.Action<float, float> wall = (y0, y1) => { if (y1 - y0 > 0.01f) Box(name + " wall", mid + Vector3.up * ((y0 + y1) / 2), new Vector3(chord, y1 - y0, HollowWall), 0, root, turn); };
                float from = near(a, doorAngle, doorHalf) ? 2.7f : -0.2f;
                if (roofed && walkways.Any(w => near(a, w, walkHalf))) { wall(from, top); wall(top + 2.4f, wallTop); }
                else wall(from, wallTop);
            }
            Prism(name + " string course", c, radius + 0.14f, sides, 0, top - 0.52f, top - 0.28f, 1, false, radius).transform.SetParent(root, true);
            Disc(name + " ground floor", c, inner + 0.02f, sides, 0, 0.04f, 3, true).transform.SetParent(root, true);

            // Spiral stair: continuous from the ground to the top deck, starting beside the doorway, climbing anticlockwise.
            float angle = doorAngle + 40;
            NoteStairEnd(Around(c, (ri + ro) / 2, angle, 0), 1.6f);   // 1.0.4: the spiral's foot stays clear (FortStairClear.cs)
            for (int f = 1; f < levels.Length; f++)
            {
                float rise = levels[f] - levels[f - 1]; int risers = Mathf.CeilToInt(rise / SpiralRiser);
                float sweep = 360f * rise / SpiralTurnHeight, w = sweep / risers;
                for (int k = 0; k < risers; k++)
                {
                    float h = levels[f - 1] + rise * (k + 1) / risers, a = angle + (k + 0.5f) * w;
                    // Steps of the first turn reach down to the ground (except over the doorway); higher ones are 0.3 m slabs.
                    float bottom = f == 1 && h <= SpiralTurnHeight * 0.95f && !near(a, doorAngle, doorHalf + 6) ? 0 : h - 0.3f;
                    Vector3 mid = Around(c, (ri + ro) / 2, a, 0); var turn = Quaternion.LookRotation(mid - c);
                    float chord = 2 * ro * Mathf.Sin(w * Mathf.Deg2Rad / 2) + 0.06f;
                    Box(name + " stair masonry " + f + "." + k, mid + Vector3.up * ((bottom + h - 0.035f) / 2), new Vector3(chord, h - 0.035f - bottom, ro - ri), 0, root, turn);
                    Box(name + " stair tread " + f + "." + k, mid + Vector3.up * (h - 0.0175f), new Vector3(chord, 0.035f, ro - ri), 3, root, turn);
                }
                angle += sweep;
                NoteStairEnd(Around(c, (ri + ro) / 2, angle, levels[f]), 1.6f);   // and where it arrives on each storey
                bool last = f == levels.Length - 1;
                // A storey: a floor disc inside the stair ring, guarded by a parapet that opens where the stair arrives.
                Disc(name + " floor " + f, c, ri + 0.02f, sides, 0, levels[f], last ? 1 : 2, true).transform.SetParent(root, true);
                Disc(name + " ceiling " + f, c, ri + 0.02f, sides, 0, levels[f] - 0.3f, 2, false).transform.SetParent(root, true);
                for (int i = 0; i < sides; i++)
                {
                    float a = (i + 0.5f) * step;
                    if (near(a, angle, 30) || Mathf.Repeat(angle - a, 360) >= TopOpening) continue;   // the ring deck covers the rest
                    Vector3 mid = Around(c, ri - 0.08f, a, 0); float chord = 2 * ri * Mathf.Sin(step * Mathf.Deg2Rad / 2) + 0.05f;
                    Box(name + " guard " + f, mid + Vector3.up * (levels[f] + 0.5f), new Vector3(chord, 1.0f, 0.16f), 2, root, Quaternion.LookRotation(mid - c));
                }
                // Every storey's deck also covers the stair ring (0.9.0: not only the top), except where the stair climbs
                // within 2.6 m of it, so no gap shows between floor and wall from below.
                for (int i = 0; i < sides; i++)
                {
                    float a = (i + 0.5f) * step;
                    if (Mathf.Repeat(angle - a, 360) < TopOpening) continue;
                    Vector3 mid = Around(c, (ri + ro) / 2, a, 0); float chord = 2 * ro * Mathf.Sin(step * Mathf.Deg2Rad / 2) + 0.06f;
                    Box(name + (last ? " deck" : " ring floor " + f), mid + Vector3.up * (levels[f] - 0.15f), new Vector3(chord, 0.3f, ro - ri + 0.04f), last ? 1 : 2, root, Quaternion.LookRotation(mid - c));
                }
            }
            if (roofed)
            {
                Disc(name + " roof ceiling", c, radius - 0.05f, sides, 0, wallTop, 2, false).transform.SetParent(root, true);
                Cone(name + " roof", c, radius + 0.45f, sides, 0, wallTop - 0.05f, wallTop + radius * 1.5f + 0.6f).transform.SetParent(root, true);
            }
            else
            {
                int count = Mathf.Max(8, Mathf.FloorToInt(2 * Mathf.PI * (radius - 0.4f) / 1.8f));
                for (int i = 0; i < count; i++)
                {
                    float a = (i + 0.5f) * 360f / count; if (walkways.Any(w => near(a, w, 12))) continue;
                    Vector3 at = Around(c, radius - 0.4f, a, 0);
                    Box(name + " merlon", at + Vector3.up * (top + 0.55f), new Vector3(0.9f, 1.1f, 0.7f), 0, root, Quaternion.LookRotation(at - c));
                }
            }
            root.localPosition = Vector3.up * baseY;   // everything above was built at ground level under the root
            return root;
        }
    }
}
