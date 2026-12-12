using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using UnityEngine;

namespace FortsOfDaggerfall
{
    internal static class DungeonTrapClearance
    {
        // Dungeon Traps 1.1.0 parents its traps directly to the dungeon. It has no mod-message API for occupied space.
        internal static List<Bounds> Read(Transform dungeon)
        {
            var reserved = new List<Bounds>();
            foreach (Transform root in dungeon)
            {
                if (!root.name.StartsWith("DungeonTrap ", System.StringComparison.Ordinal)) continue;
                var bounds = new Bounds(root.position + Vector3.up, new Vector3(6, 4, 6));
                foreach (var renderer in root.GetComponentsInChildren<Renderer>(true)) bounds.Encapsulate(renderer.bounds);
                foreach (var collider in root.GetComponentsInChildren<Collider>()) bounds.Encapsulate(collider.bounds);
                bounds.Expand(0.6f);
                reserved.Add(bounds);
                foreach (var trap in root.GetComponents<MonoBehaviour>())
                {
                    if (trap == null || trap.GetType().Namespace != "DungeonTraps") continue;
                    var room = Field(trap, "Room");
                    if (room != null)
                    {
                        var centre = (Vector3)Field(room, "Center");
                        var x = (Vector3)Field(room, "AxisX") * (float)Field(room, "HalfX");
                        var z = (Vector3)Field(room, "AxisZ") * (float)Field(room, "HalfZ");
                        var area = Segment(centre - x - z, centre + x + z + Vector3.up * 4f, 1f);
                        area.Encapsulate(centre - x + z); area.Encapsulate(centre + x - z);
                        reserved.Add(area);
                    }
                    var run = Field(trap, "Run");
                    if (run != null)
                    {
                        var pointAt = run.GetType().GetMethod("PointAt");
                        float length = (float)Field(run, "PathLength");
                        var last = (Vector3)pointAt.Invoke(run, new object[] { 0f });
                        for (float distance = 0; distance < length;)
                        {
                            distance = Mathf.Min(distance + 2, length);
                            var next = (Vector3)pointAt.Invoke(run, new object[] { distance });
                            reserved.Add(Segment(last + Vector3.up, next + Vector3.up, 2.5f));
                            last = next;
                        }
                    }
                    var launch = Field(trap, "Launch");
                    if (launch is Vector3 && Field(trap, "Direction") is Vector3)
                    {
                        var start = (Vector3)launch;
                        var direction = (Vector3)Field(trap, "Direction");
                        float range = Physics.RaycastAll(start, direction, 30f, ~0, QueryTriggerInteraction.Ignore)
                            .Where(h => h.collider.GetComponentInParent<DaggerfallRDBBlock>() != null)
                            .Select(h => h.distance).DefaultIfEmpty(30f).Min();
                        reserved.Add(Segment(start, start + direction * range, 1.2f));
                    }
                    var pivot = Field(trap, "Pivot");
                    var arm = Field(trap, "ArmLength");
                    if (pivot is Vector3 && arm is float)
                    {
                        float radius = (float)arm + 1.1f + (Field(trap, "LogLength") as float? ?? 0) / 2;
                        reserved.Add(new Bounds((Vector3)pivot, Vector3.one * radius * 2));
                    }
                }
            }
            return reserved;
        }

        static object Field(object instance, string name)
        {
            var field = instance.GetType().GetField(name);
            return field == null ? null : field.GetValue(instance);
        }

        static Bounds Segment(Vector3 start, Vector3 end, float padding)
        {
            var bounds = new Bounds(start, Vector3.zero);
            bounds.Encapsulate(end);
            bounds.Expand(padding * 2);
            return bounds;
        }
    }
}
