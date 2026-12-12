using System;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    [Serializable]
    public class DelayState
    {
        public float Remaining;
        public bool Running;
    }

    // A saved one-shot countdown; source tags and the action it releases belong to the consumer.
    public class DungeonDelay : MonoBehaviour
    {
        public string Id { get; private set; }
        public DelayState State { get; private set; }
        float duration;
        Action elapsed;

        internal void Configure(string id, float seconds, DungeonRecord record, Action action)
        {
            if (!DungeonMotion.Finite(seconds) || seconds <= 0 || action == null)
                throw new ArgumentException("A delay needs positive finite seconds and an action.");
            Id = id; duration = seconds; elapsed = action;
            Restore(record);
        }
        internal void Restore(DungeonRecord record)
        {
            var state = record.Delay ?? new DelayState();
            if (!DungeonMotion.Finite(state.Remaining) || state.Remaining < 0 || state.Remaining > duration ||
                (state.Running ? state.Remaining == 0 : state.Remaining != 0))
                throw new ArgumentException("Saved delay is outside its configured range.");
            State = state; record.Delay = state;
        }
        // Repeated activation while armed leaves the original deadline intact.
        public void StartCountdown()
        {
            if (State.Running) return;
            State.Remaining = duration; State.Running = true;
        }
        public void Cancel() { State.Running = false; State.Remaining = 0; }
        void Update()
        {
            if (elapsed != null && !GameManager.IsGamePaused &&
                (SaveLoadManager.Instance == null || !SaveLoadManager.Instance.LoadInProgress)) Advance(Time.deltaTime);
        }
        public void Advance(float seconds)
        {
            if (!DungeonMotion.Finite(seconds) || seconds < 0) throw new ArgumentException("Invalid delay delta time.");
            if (elapsed == null) throw new InvalidOperationException("Configure the delay before advancing it.");
            if (!State.Running) return;
            State.Remaining = Mathf.Max(0, State.Remaining - seconds);
            if (State.Remaining > 0) return;
            State.Running = false;
            elapsed();
        }
    }
}
