using System;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Utility.ModSupport;

namespace DungeonTraps
{
    /// <summary>
    /// The optional Physical Items mod (demifiend000): world items you grab, place and throw. When it is enabled, an item
    /// lying on a pressure plate or trip wire sets it off, and one thrown through a trip wire or at a room trap's lever
    /// does too. An item in your hands does not. Found by reflection, so Dungeon Traps runs without it.
    /// </summary>
    public static class PhysicalItems
    {
        const string Guid = "8764ae71-a464-4a5e-b646-fbc464670137";
        const string ItemTypeName = "PhysicalItems.PhysicalItemInstance";
        static Type itemType;
        static FieldInfo heldField;
        static bool looked;
        static readonly Collider[] overlaps = new Collider[32];

        /// <summary>Physical Items is enabled and its item class was found (looked up once, in play).</summary>
        public static bool Installed
        {
            get
            {
                if (!looked)
                    Look();
                return itemType != null;
            }
        }

        public static Type ItemType { get { return Installed ? itemType : null; } }

        static void Look()
        {
            looked = true;
            Mod mod = ModManager.Instance != null ? ModManager.Instance.GetModFromGUID(Guid) : null;
            if (mod == null || !mod.Enabled)
                return;
            foreach (Assembly a in AppDomain.CurrentDomain.GetAssemblies())
            {
                Type t = a.GetType(ItemTypeName, false);
                if (t == null)
                    continue;
                itemType = t;
                heldField = t.GetField("IsHeld", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic);
                DungeonTrapsMod.Log("Physical Items found: placed and thrown items set traps off" + (heldField == null ? " (held state unknown)" : ""));
                return;
            }
            DungeonTrapsMod.Log("Physical Items is enabled but its item class was not found; items will not set traps off");
        }

        /// <summary>An item lying or flying free (not in the player's hands).</summary>
        public static bool Free(Component item)
        {
            if (item == null)
                return false;
            if (heldField == null)
                return true;
            object held = heldField.GetValue(item);
            return !(held is bool) || !(bool)held;
        }

        /// <summary>A free item touches the box.</summary>
        public static bool AnyIn(Vector3 center, Vector3 halfExtents, Quaternion rotation)
        {
            if (!Installed)
                return false;
            int n = Physics.OverlapBoxNonAlloc(center, halfExtents, overlaps, rotation, ~0, QueryTriggerInteraction.Ignore);
            for (int i = 0; i < n; i++)
            {
                Component item = overlaps[i].GetComponentInParent(itemType);
                if (item != null && Free(item))
                    return true;
            }
            return false;
        }

        /// <summary>Every item in the scene (free or held).</summary>
        public static UnityEngine.Object[] All()
        {
            return Installed ? UnityEngine.Object.FindObjectsOfType(itemType) : new UnityEngine.Object[0];
        }
    }

    /// <summary>
    /// Arrows and target spells (DFU's missiles, the player's or a monster's) and thrown Physical Items crossing a trip
    /// wire or striking a room trap's lever set it off. DFU's missiles only collide with walls and creatures, so each
    /// frame the path every missile and loose item moved along is tested against the traps' shot targets. Plates are
    /// left out: an arrow or a spell is too light to press one.
    /// </summary>
    public class ShotTracker
    {
        struct Target
        {
            public Trap Trap;
            public Bounds Bounds;
        }

        readonly Dictionary<int, Vector3> last = new Dictionary<int, Vector3>();
        readonly HashSet<int> seen = new HashSet<int>();
        readonly List<Target> targets = new List<Target>();
        /// <summary>Traps set off by a shot or a thrown item (self-test).</summary>
        public int Hits;

        public void Clear()
        {
            last.Clear();
        }

        public void Update(List<Trap> traps)
        {
            targets.Clear();
            foreach (Trap t in traps)
            {
                Bounds b;
                if (t != null && t.ShotTarget(out b))
                {
                    Target target = new Target();
                    target.Trap = t;
                    target.Bounds = b;
                    targets.Add(target);
                }
            }
            if (targets.Count == 0)
            {
                last.Clear();
                return;
            }
            seen.Clear();
            DaggerfallEntityBehaviour player = GameManager.Instance.PlayerEntityBehaviour;
            foreach (DaggerfallMissile m in UnityEngine.Object.FindObjectsOfType<DaggerfallMissile>())
                Track(m, m.Caster == player, m.IsArrow ? 0.05f : 0.2f);
            foreach (UnityEngine.Object o in PhysicalItems.All())
            {
                Component item = o as Component;
                if (item != null && PhysicalItems.Free(item))
                    Track(item, true, 0.1f);
            }
            if (last.Count > seen.Count)
            {
                List<int> gone = new List<int>();
                foreach (int id in last.Keys)
                    if (!seen.Contains(id))
                        gone.Add(id);
                foreach (int id in gone)
                    last.Remove(id);
            }
        }

        void Track(Component c, bool byPlayer, float radius)
        {
            int id = c.GetInstanceID();
            Vector3 now = c.transform.position, was;
            seen.Add(id);
            if (last.TryGetValue(id, out was) && was != now)
            {
                Vector3 step = now - was;
                float length = step.magnitude;
                Ray ray = new Ray(was, step / length);
                foreach (Target t in targets)
                {
                    Bounds b = t.Bounds;
                    b.Expand(radius * 2f);
                    float hit;
                    if (b.Contains(now) || (b.IntersectRay(ray, out hit) && hit <= length))
                    {
                        Hits++;
                        t.Trap.Shot(byPlayer);
                    }
                }
            }
            last[id] = now;
        }
    }
}
