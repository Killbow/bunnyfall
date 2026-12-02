using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;

namespace DungeonTraps
{
    /// <summary>
    /// A straight corridor a boulder can roll down: flat or descending from Top along Direction, walled on both sides
    /// for CorridorLength metres, then an escape to the side (a side passage or a side door) for whoever runs ahead.
    /// </summary>
    public class BoulderRun
    {
        /// <summary>Floor point on the corridor's centre line where the boulder waits.</summary>
        public Vector3 Top;
        /// <summary>Level direction it rolls in.</summary>
        public Vector3 Direction;
        /// <summary>Floor height every metre from Top (index = metres).</summary>
        public List<float> Floor = new List<float>();
        /// <summary>Metres of walled corridor from Top to the escape.</summary>
        public float CorridorLength;
        /// <summary>Metres from Top to where the boulder hits something and breaks.</summary>
        public float PathLength;
        /// <summary>"passage left", "door right", ...</summary>
        public string Escape = "";
        /// <summary>Total drop from Top to the escape (0: flat).</summary>
        public float Drop;

        public Vector3 PointAt(float metres)
        {
            int i = Mathf.Clamp(Mathf.FloorToInt(metres), 0, Floor.Count - 1);
            int j = Mathf.Min(i + 1, Floor.Count - 1);
            float y = Mathf.Lerp(Floor[i], Floor[j], Mathf.Clamp01(metres - i));
            Vector3 p = Top + Direction * metres;
            return new Vector3(p.x, y, p.z);
        }
    }

    /// <summary>Finds boulder corridors by probing the dungeon's geometry (no corridor list exists in DFU's blocks).</summary>
    public static class BoulderRuns
    {
        public const float Radius = 0.9f;
        public const float MinCorridor = 15f;
        const float MaxHalfWidth = 3f;   // wider than this on a side: not a corridor wall
        const float MaxRun = 60f;
        const float MaxStepDown = 0.8f, MaxStepUp = 0.1f;
        const QueryTriggerInteraction Ignore = QueryTriggerInteraction.Ignore;
        const int Mask = Trap.GeometryMask;

        /// <summary>Every distinct boulder corridor in the dungeon, probed from the floor under its flats and beside its doors.</summary>
        public static List<BoulderRun> Find(DaggerfallDungeon dungeon)
        {
            List<Vector3> starts = new List<Vector3>();
            HashSet<long> seen = new HashSet<long>();
            foreach (Billboard b in dungeon.GetComponentsInChildren<Billboard>(true))
                if (DungeonTrapsMod.Live(b))
                    AddStart(b.transform.position, starts, seen);
            foreach (DaggerfallLoot loot in dungeon.GetComponentsInChildren<DaggerfallLoot>())
                AddStart(loot.transform.position, starts, seen);
            foreach (DaggerfallActionDoor d in dungeon.GetComponentsInChildren<DaggerfallActionDoor>(true))
            {
                if (!DungeonTrapsMod.Live(d))
                    continue;
                Vector3 c = d.GetComponentInChildren<Renderer>() != null ? d.GetComponentInChildren<Renderer>().bounds.center : d.transform.position;
                foreach (Vector3 axis in new Vector3[] { dungeon.transform.forward, dungeon.transform.right })
                {
                    AddStart(c + axis * 1.5f, starts, seen);
                    AddStart(c - axis * 1.5f, starts, seen);
                }
            }
            starts.Sort(delegate (Vector3 a, Vector3 b) { return a.x != b.x ? a.x.CompareTo(b.x) : a.z != b.z ? a.z.CompareTo(b.z) : a.y.CompareTo(b.y); });

            List<BoulderRun> runs = new List<BoulderRun>();
            Vector3[] dirs = { dungeon.transform.forward, dungeon.transform.right, -dungeon.transform.forward, -dungeon.transform.right };
            foreach (Vector3 s in starts)
            {
                foreach (Vector3 d in dirs)
                {
                    BoulderRun run = Probe(s, d, dungeon);
                    if (run == null)
                        continue;
                    bool duplicate = false;
                    foreach (BoulderRun r in runs)
                        if (Vector3.Dot(r.Direction, run.Direction) > 0.9f && (r.Top - run.Top).sqrMagnitude < 4f)
                            duplicate = true;
                    if (!duplicate)
                        runs.Add(run);
                }
            }
            return runs;
        }

        static void AddStart(Vector3 p, List<Vector3> starts, HashSet<long> seen)
        {
            RaycastHit floor;
            if (!Physics.Raycast(p + Vector3.up * 0.5f, Vector3.down, out floor, 8f, Mask, Ignore) || floor.normal.y < 0.7f)
                return;
            long key = ((long)Mathf.RoundToInt(floor.point.x / 2f) * 73856093L) ^ ((long)Mathf.RoundToInt(floor.point.y) * 19349663L) ^ ((long)Mathf.RoundToInt(floor.point.z / 2f) * 83492791L);
            if (seen.Add(key))
                starts.Add(floor.point);
        }

        /// <summary>Walls on both sides within MaxHalfWidth at boulder-centre height; their distances (or -1 open, -2 a door).</summary>
        static void Sides(Vector3 floor, Vector3 side, out float left, out float right)
        {
            left = SideDistance(floor, -side);
            right = SideDistance(floor, side);
        }

        static float SideDistance(Vector3 floor, Vector3 dir)
        {
            RaycastHit h;
            if (!Physics.Raycast(floor + Vector3.up * Radius, dir, out h, MaxHalfWidth, Mask, Ignore))
                return -1f;
            if (h.collider.GetComponentInParent<DaggerfallActionDoor>() != null)
                return -2f;
            return h.distance;
        }

        /// <summary>Floor ahead of a floor point, within the allowed step; NaN if none.</summary>
        static float FloorAt(Vector3 from, Vector3 to, float stepUp, float stepDown)
        {
            RaycastHit h;
            if (!Physics.Raycast(new Vector3(to.x, from.y + 1.2f, to.z), Vector3.down, out h, 1.2f + stepDown + 0.5f, Mask, Ignore))
                return float.NaN;
            float dy = h.point.y - from.y;
            return dy <= stepUp && dy >= -stepDown ? h.point.y : float.NaN;
        }

        static bool Fits(Vector3 floor)
        {
            // Room for the ball: nothing within (almost) its radius around its centre, and head room above.
            return !Physics.CheckSphere(floor + Vector3.up * (Radius + 0.05f), Radius * 0.9f, Mask, Ignore) &&
                   !Physics.Raycast(floor + Vector3.up * 0.1f, Vector3.up, 2 * Radius + 0.2f, Mask, Ignore);
        }

        static BoulderRun Probe(Vector3 start, Vector3 d, DaggerfallDungeon dungeon)
        {
            Vector3 side = Vector3.Cross(Vector3.up, d);
            float left, right;
            Sides(start, side, out left, out right);
            if (left < 0f || right < 0f || left + right < 2 * Radius + 0.2f)
                return null; // not between two walls here
            // Centre line of the corridor.
            Vector3 p = start + side * ((right - left) / 2f);
            if (!Fits(p))
                return null;

            // Back up the corridor (uphill or level) to its top end.
            Vector3 top = p;
            for (int i = 0; i < MaxRun; i++)
            {
                Vector3 next = top - d;
                float y = FloorAt(top, next, MaxStepDown, MaxStepUp); // going back the floor may only rise
                if (float.IsNaN(y))
                    break;
                next.y = y;
                Sides(next, side, out left, out right);
                if (left < 0f || right < 0f || !Fits(next))
                    break;
                top = next;
            }

            // Down the corridor from the top: walled stretch, then the escape, then on to where the ball breaks.
            BoulderRun run = new BoulderRun { Top = top, Direction = d };
            run.Floor.Add(top.y);
            Vector3 cur = top;
            bool walled = true;
            for (int i = 1; i <= MaxRun; i++)
            {
                Vector3 next = top + d * i;
                float y = FloorAt(cur, next, MaxStepUp, MaxStepDown);
                if (float.IsNaN(y))
                    break;
                next.y = y;
                if (!Fits(next))
                    break;
                if (walled)
                {
                    Sides(next, side, out left, out right);
                    string escape = Escape(next, side, left, right);
                    if (escape != null)
                    {
                        walled = false;
                        run.CorridorLength = i;
                        run.Escape = escape;
                        run.Drop = top.y - y;
                    }
                    else if (left < 0f || right < 0f)
                    {
                        return null; // opens into something that is no way out
                    }
                }
                run.Floor.Add(y);
                cur = next;
            }
            run.PathLength = run.Floor.Count - 1;
            if (walled || run.CorridorLength < MinCorridor || run.PathLength < run.CorridorLength + 1f)
                return null;
            foreach (Billboard b in dungeon.GetComponentsInChildren<Billboard>(true))
            {
                // Keep the entrance out of the ball's way.
                if (b.Summary.FlatType == FlatTypes.Editor && b.Summary.EditorFlatType == EditorFlatTypes.Enter && DungeonTrapsMod.Live(b) &&
                    DistanceToPath(b.transform.position, run) < TrapRules.SafeRadius)
                    return null;
            }
            return run;
        }

        /// <summary>A side door, or a side passage with floor at about the corridor's level; null if neither.</summary>
        static string Escape(Vector3 floor, Vector3 side, float left, float right)
        {
            if (left == -2f)
                return "door left";
            if (right == -2f)
                return "door right";
            if (left == -1f && SideFloor(floor, -side))
                return "passage left";
            if (right == -1f && SideFloor(floor, side))
                return "passage right";
            return null;
        }

        static bool SideFloor(Vector3 floor, Vector3 dir)
        {
            RaycastHit h;
            Vector3 p = floor + dir * 2.5f;
            return Physics.Raycast(new Vector3(p.x, floor.y + 1.2f, p.z), Vector3.down, out h, 2f, Mask, Ignore) && Mathf.Abs(h.point.y - floor.y) < 0.6f;
        }

        public static float DistanceToPath(Vector3 point, BoulderRun run)
        {
            Vector3 a = run.Top, b = run.Top + run.Direction * run.PathLength;
            Vector3 ab = b - a;
            float t = Mathf.Clamp01(Vector3.Dot(point - a, ab) / ab.sqrMagnitude);
            Vector3 c = a + ab * t;
            return new Vector2(point.x - c.x, point.z - c.z).magnitude + Mathf.Abs(point.y - run.PointAt(t * run.PathLength).y) * 0.5f;
        }
    }
}
