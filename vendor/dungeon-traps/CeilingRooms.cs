using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Utility;

namespace DungeonTraps
{
    /// <summary>
    /// An empty, closed room for a descending ceiling: a flat floor and ceiling, walls all round, and every way out a
    /// door. Its rectangle is aligned with the dungeon's axes.
    /// </summary>
    public class CeilingRoom
    {
        /// <summary>Floor point at the middle of the room.</summary>
        public Vector3 Center;
        public Vector3 AxisX, AxisZ;
        public float HalfX, HalfZ;
        public float CeilingY;
        public readonly List<DaggerfallActionDoor> Doors = new List<DaggerfallActionDoor>();

        /// <summary>Square rooms get the square ceiling, the others the rectangular one (same behaviour, a better fit).</summary>
        public bool Square { get { return Mathf.Abs(HalfX - HalfZ) * 2f < 0.6f; } }
        public float Height { get { return CeilingY - Center.y; } }
        public Quaternion Rotation { get { return Quaternion.LookRotation(AxisZ, Vector3.up); } }

        /// <summary>
        /// For closing walls: the axis whose two walls have no door (doors must stay reachable), the shorter if both
        /// qualify. half: the room's half size along it; side: across it.
        /// </summary>
        public bool WallAxis(out Vector3 axis, out float half, out float side)
        {
            axis = Vector3.zero;
            half = side = 0f;
            bool xFree = true, zFree = true;
            foreach (DaggerfallActionDoor d in Doors)
            {
                if (d == null)
                    continue;
                Renderer r = d.GetComponentInChildren<Renderer>();
                Vector3 off = (r != null ? r.bounds.center : d.transform.position) - Center;
                if (Mathf.Abs(Vector3.Dot(off, AxisX)) > HalfX - 0.8f)
                    xFree = false;
                if (Mathf.Abs(Vector3.Dot(off, AxisZ)) > HalfZ - 0.8f)
                    zFree = false;
            }
            if (xFree && (!zFree || HalfX <= HalfZ))
            {
                axis = AxisX; half = HalfX; side = HalfZ;
                return true;
            }
            if (zFree)
            {
                axis = AxisZ; half = HalfZ; side = HalfX;
                return true;
            }
            return false;
        }

        public bool Contains(Vector3 p, float margin)
        {
            Vector3 d = p - Center;
            return Mathf.Abs(Vector3.Dot(d, AxisX)) <= HalfX - margin && Mathf.Abs(Vector3.Dot(d, AxisZ)) <= HalfZ - margin &&
                   d.y > -0.5f && d.y < Height;
        }
    }

    /// <summary>Finds rooms for descending ceilings by probing the geometry from just inside each door.</summary>
    public static class CeilingRooms
    {
        const float MinHalf = 1.5f, MaxHalf = 6f;
        const float MinHeight = 2.4f, MaxHeight = 6f;
        const QueryTriggerInteraction Ignore = QueryTriggerInteraction.Ignore;
        const int Mask = Trap.GeometryMask;

        public static List<CeilingRoom> Find(DaggerfallDungeon dungeon)
        {
            List<CeilingRoom> rooms = new List<CeilingRoom>();
            Vector3 x = dungeon.transform.right, z = dungeon.transform.forward;
            List<Vector3> excluded = new List<Vector3>();
            foreach (Billboard b in dungeon.GetComponentsInChildren<Billboard>(true))
                if (b.Summary.FlatType == FlatTypes.Editor && (b.Summary.EditorFlatType == EditorFlatTypes.Enter || b.Summary.EditorFlatType == EditorFlatTypes.Start) &&
                    DungeonTrapsMod.Live(b))
                    excluded.Add(b.transform.position);
            foreach (DaggerfallMarker m in dungeon.GetComponentsInChildren<DaggerfallMarker>(true))
                if (DungeonTrapsMod.Live(m))
                    excluded.Add(m.transform.position);

            List<DaggerfallActionDoor> doors = new List<DaggerfallActionDoor>(dungeon.GetComponentsInChildren<DaggerfallActionDoor>(true));
            doors.RemoveAll(delegate (DaggerfallActionDoor d) { return !DungeonTrapsMod.Live(d); });
            doors.Sort(delegate (DaggerfallActionDoor a, DaggerfallActionDoor b) { return a.transform.position.x != b.transform.position.x ?
                a.transform.position.x.CompareTo(b.transform.position.x) : a.transform.position.z.CompareTo(b.transform.position.z); });
            foreach (DaggerfallActionDoor door in doors)
            {
                Renderer r = door.GetComponentInChildren<Renderer>();
                Vector3 c = r != null ? r.bounds.center : door.transform.position;
                foreach (Vector3 axis in new Vector3[] { x, -x, z, -z })
                {
                    CeilingRoom room = Probe(c + axis * 1.5f, x, z);
                    if (room == null)
                        continue;
                    bool duplicate = false;
                    foreach (CeilingRoom other in rooms)
                        if ((other.Center - room.Center).sqrMagnitude < 1f)
                            duplicate = true;
                    foreach (Vector3 e in excluded)
                        if (room.Contains(e, -0.5f))
                            duplicate = true;
                    if (!duplicate)
                        rooms.Add(room);
                }
            }
            return rooms;
        }

        static float Distance(Vector3 from, Vector3 dir, float max)
        {
            RaycastHit h;
            return Physics.Raycast(from, dir, out h, max, Mask, Ignore) ? h.distance : -1f;
        }

        static CeilingRoom Probe(Vector3 start, Vector3 x, Vector3 z)
        {
            RaycastHit floor;
            if (!Physics.Raycast(start, Vector3.down, out floor, 3f, Mask, Ignore) || floor.normal.y < 0.95f)
                return null;
            Vector3 p = floor.point + Vector3.up * 1.2f;
            float xp = Distance(p, x, 2 * MaxHalf), xn = Distance(p, -x, 2 * MaxHalf);
            float zp = Distance(p, z, 2 * MaxHalf), zn = Distance(p, -z, 2 * MaxHalf);
            if (xp < 0f || xn < 0f || zp < 0f || zn < 0f)
                return null;
            CeilingRoom room = new CeilingRoom { AxisX = x, AxisZ = z, HalfX = (xp + xn) / 2f, HalfZ = (zp + zn) / 2f };
            if (room.HalfX < MinHalf || room.HalfX > MaxHalf || room.HalfZ < MinHalf || room.HalfZ > MaxHalf)
                return null;
            room.Center = floor.point + x * ((xp - xn) / 2f) + z * ((zp - zn) / 2f);

            // Level floor and flat ceiling across the room.
            float ceiling = float.NaN;
            for (int i = -2; i <= 2; i++)
            {
                for (int j = -2; j <= 2; j++)
                {
                    Vector3 q = room.Center + x * (i / 2f * (room.HalfX - 0.4f)) + z * (j / 2f * (room.HalfZ - 0.4f));
                    RaycastHit h;
                    if (!Physics.Raycast(q + Vector3.up * 1f, Vector3.down, out h, 1.5f, Mask, Ignore) || Mathf.Abs(h.point.y - room.Center.y) > 0.15f)
                        return null;
                    if (!Physics.Raycast(q + Vector3.up * 0.5f, Vector3.up, out h, MaxHeight, Mask, Ignore))
                        return null;
                    if (float.IsNaN(ceiling))
                        ceiling = h.point.y;
                    else if (Mathf.Abs(h.point.y - ceiling) > 0.15f)
                        return null;
                }
            }
            room.CeilingY = ceiling;
            if (room.Height < MinHeight || room.Height > MaxHeight)
                return null;

            // Nothing standing in the room (pillars, furniture): the ceiling would come down through it.
            if (Physics.CheckBox(room.Center + Vector3.up * (room.Height / 2f), new Vector3(room.HalfX - 0.3f, room.Height / 2f - 0.25f, room.HalfZ - 0.3f),
                room.Rotation, Mask, Ignore))
                return null;

            // Walls all round; every gap must be a door.
            Vector3[] normals = { x, -x, z, -z };
            float[] reach = { room.HalfX, room.HalfX, room.HalfZ, room.HalfZ };
            float[] along = { room.HalfZ, room.HalfZ, room.HalfX, room.HalfX };
            for (int w = 0; w < 4; w++)
            {
                Vector3 tangent = Vector3.Cross(Vector3.up, normals[w]);
                for (float s = -along[w] + 0.3f; s <= along[w] - 0.3f; s += 0.5f)
                {
                    foreach (float height in new float[] { 1f, 2f })
                    {
                        Vector3 from = room.Center + Vector3.up * height + normals[w] * (reach[w] - 0.6f) + tangent * s;
                        RaycastHit h;
                        if (!Physics.Raycast(from, normals[w], out h, 1.8f, Mask, Ignore))
                            return null; // an opening: no wall and no door
                        DaggerfallActionDoor door = h.collider.GetComponentInParent<DaggerfallActionDoor>();
                        if (door != null)
                        {
                            if (!room.Doors.Contains(door))
                                room.Doors.Add(door);
                        }
                        else if (h.distance > 0.9f)
                        {
                            return null; // a recess or doorway with something else at the back
                        }
                    }
                }
            }
            return room.Doors.Count > 0 ? room : null;
        }
    }
}
