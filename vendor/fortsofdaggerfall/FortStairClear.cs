using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.4 (owner): the foot and the head of every stair stay clear - no prop stands where the player steps on or off it. Each stair
    // notes its two ends as it is built (Stairs(), the hollow towers' spirals); once the fort is furnished, any prop in front of an
    // end, on that storey, is removed. Traps stay (the stair-head barrel is the rolling barrels' warning), and so does loot.
    public partial class FortLevel
    {
        struct StairEnd { public Vector3 At, Out; public float Width; }   // Out = zero: a round zone (a spiral's end), Width its diameter
        readonly List<StairEnd> stairEnds = new List<StairEnd>();
        public int StairPropsCleared { get; private set; }

        void NoteStair(Vector3 foot, Vector3 top, float width)
        {
            Vector3 run = top - foot; run.y = 0; if (run.sqrMagnitude < 0.0001f) return; run.Normalize();
            stairEnds.Add(new StairEnd { At = foot, Out = -run, Width = width });
            stairEnds.Add(new StairEnd { At = top, Out = run, Width = width });
        }
        void NoteStairEnd(Vector3 at, float diameter) { stairEnds.Add(new StairEnd { At = at, Out = Vector3.zero, Width = diameter }); }

        // Furniture built from boxes or models, by name (DFU models and flats are props by their component).
        static readonly Regex FurnitureName = new Regex(@"\b(table|bench|chair|stool|crate|barrel|cask|cupboard|bed|rack|hamper|sack|anvil|chest|shelf|wardrobe|basket|bucket|trough|cart|candle|supply pile|totem|tent|banner)s?\b", RegexOptions.IgnoreCase);
        static readonly string[] Kept = { "Stair head barrel", "Rolling", "Powder keg", "Barricade", "Hanging log", "Gantry", "Dart", "Caltrop", "Hidden cache", "Gibbet", "Fallen soldier" };

        // The fort's props, each by its root object (one entry per prop, however many renderers it has).
        IEnumerable<GameObject> StairProps()
        {
            var seen = new HashSet<GameObject>();
            foreach (var r in GetComponentsInChildren<Renderer>())
            {
                if (!r.enabled) continue;
                GameObject root = null;
                if (r.GetComponent<Billboard>() != null) root = r.gameObject;
                else
                {
                    for (var t = r.transform; t != null && t != transform && root == null; t = t.parent)
                        if (t.GetComponent<DaggerfallMesh>() != null || Props3D.Contains(t.gameObject) || t.name.StartsWith("Rookwatch ")) root = t.gameObject;
                    if (root == null && FurnitureName.IsMatch(r.name)) root = r.gameObject;
                }
                if (root == null || !seen.Add(root)) continue;
                if (Kept.Any(k => root.name.Contains(k)) || root.GetComponentInParent<DaggerfallLoot>() != null || root.GetComponentInParent<DaggerfallEnemy>() != null || root.GetComponentInParent<StaticNPC>() != null) continue;   // people are not props (townsfolk avoid stair ends when placed)
                yield return root;
            }
        }

        // In front of a stair end, on its storey: up to 1.6 m out from the end, across the stair's width and a little more.
        bool AtStairEnd(GameObject prop)
        {
            var renderers = prop.GetComponentsInChildren<Renderer>().Where(x => x.enabled).ToArray();
            if (renderers.Length == 0) return false;
            var b = renderers[0].bounds; foreach (var x in renderers.Skip(1)) b.Encapsulate(x.bounds);
            return NearStairEnd(transform.InverseTransformPoint(b.center), Mathf.Max(b.extents.x, b.extents.z), transform.InverseTransformPoint(b.min).y);
        }

        // c and foot in fort coordinates; ext = the thing's half width.
        bool NearStairEnd(Vector3 c, float ext, float foot)
        {
            foreach (var e in stairEnds)
            {
                Vector3 rel = c - e.At;
                if (foot - e.At.y < -0.4f || foot - e.At.y > 1.0f) continue;   // another storey
                rel.y = 0;
                if (e.Out == Vector3.zero) { if (rel.magnitude < e.Width / 2 + ext) return true; continue; }
                float along = Vector3.Dot(rel, e.Out), across = (rel - e.Out * along).magnitude;
                if (along > -ext - 0.1f && along < 1.6f + ext && across < e.Width / 2 + 0.3f + ext) return true;
            }
            return false;
        }

        void ClearStairEnds()
        {
            foreach (var prop in StairProps().Where(AtStairEnd).ToList())
            {
                foreach (var r in prop.GetComponentsInChildren<Renderer>()) r.enabled = false;   // gone at once for later Clear() checks
                foreach (var c in prop.GetComponentsInChildren<Collider>()) c.enabled = false;
                var light = transform.Find(prop.name + " light"); if (light != null) Destroy(light.gameObject);   // a candle's light (PlaceFlat)
                Props3D.Remove(prop);
                Destroy(prop); StairPropsCleared++;
            }
            if (StairPropsCleared > 0) Debug.Log("[Forts] " + Plan.Source + ": " + StairPropsCleared + " props cleared from stair ends");
        }

        // Self-test: props still standing at a stair end (names).
        internal string[] PropsAtStairEnds() { return StairProps().Where(AtStairEnd).Select(p => p.name).ToArray(); }
    }
}
