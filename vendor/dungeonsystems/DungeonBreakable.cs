using System;
using UnityEngine;

namespace DungeonSystems
{
    [Serializable]
    public class BreakableState
    {
        public bool Initialized;
        public int Remaining;
    }
    public class DungeonBreakable : MonoBehaviour
    {
        public string Id { get; private set; }
        public BreakableState State { get; private set; }
        public bool IsBroken { get { return State.Remaining == 0; } }
        public event Action Broken;
        // 0.9.1: a blow that leaves it standing (barricades play a wood impact).
        public event Action Hit;
        GameObject intact;
        int durability;
        internal void Configure(string id, GameObject geometry, int hits, DungeonRecord record)
        {
            if (geometry == null || hits <= 0) throw new ArgumentException("A breakable needs intact geometry and positive durability.");
            Id = id; intact = geometry; durability = hits; Restore(record);
        }
        internal void Restore(DungeonRecord record)
        {
            var state = record.Breakable;
            if (state == null || !state.Initialized) state = new BreakableState { Initialized = true, Remaining = durability };
            if (state.Remaining < 0 || state.Remaining > durability) throw new ArgumentException("Saved breakable durability is outside its configured range.");
            State = state; record.Breakable = state; intact.SetActive(!IsBroken);
            Physics.SyncTransforms();
        }
        public bool Damage(int amount = 1)
        {
            if (amount <= 0) throw new ArgumentException("Breakable damage must be positive.");
            if (IsBroken) return false;
            State.Remaining = Math.Max(0, State.Remaining - amount);
            if (IsBroken)
            {
                intact.SetActive(false); Physics.SyncTransforms();
                if (Broken != null) Broken();
            }
            else if (Hit != null) Hit();
            return true;
        }
    }
}
