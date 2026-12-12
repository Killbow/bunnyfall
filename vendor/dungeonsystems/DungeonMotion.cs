using System;

namespace DungeonSystems
{
    [Serializable]
    public class MotionState
    {
        public float Value, Target, Wait, MoveSpeed;
        public bool Initialized, Moving, StayOpen;
    }

    // A scalar motion channel can drive a transform, a mesh plane, or another mod's own geometry.
    public sealed class DungeonMotion
    {
        public readonly float Start, End, Speed, Hold;
        public readonly bool AutoReturn;
        public bool ReverseOnBlockedOutbound { get; set; }
        readonly bool initiallyAtEnd;
        public MotionState State { get; private set; }
        public DungeonMotion(float start, float end, float speed, float hold, bool autoReturn, MotionState state = null, bool initiallyAtEnd = false)
        {
            if (!Finite(start) || !Finite(end) || !Finite(speed) || !Finite(hold) || speed <= 0 || hold < 0 || start == end)
                throw new ArgumentException("Motion needs finite distinct endpoints, positive speed and a non-negative hold time.");
            Start = start; End = end; Speed = speed; Hold = hold; AutoReturn = autoReturn;
            this.initiallyAtEnd = initiallyAtEnd;
            Restore(state);
        }
        public void Restore(MotionState state)
        {
            float low = Math.Min(Start, End), high = Math.Max(Start, End);
            if (state == null || !state.Initialized)
            {
                float initial = initiallyAtEnd ? End : Start;
                state = new MotionState { Initialized = true, Value = initial, Target = initial, StayOpen = initiallyAtEnd };
            }
            if (!Finite(state.Value) || !Finite(state.Target) || !Finite(state.Wait) || state.Value < low - 0.001f || state.Value > high + 0.001f ||
                !Finite(state.MoveSpeed) || state.MoveSpeed < 0 || state.Target < low - 0.001f || state.Target > high + 0.001f ||
                (state.MoveSpeed == 0 && Math.Abs(state.Target - Start) > 0.001f && Math.Abs(state.Target - End) > 0.001f) || state.Wait < 0 || state.Wait > Hold + 0.001f)
                throw new ArgumentException("Saved motion is outside its configured range.");
            State = state;
        }
        public static bool Finite(float x) { return !float.IsNaN(x) && !float.IsInfinity(x); }
        public void Open() { State.MoveSpeed = 0; State.StayOpen = false; State.Target = End; State.Wait = 0; State.Moving = Math.Abs(State.Value - End) > 0.0001f; if (!State.Moving && AutoReturn) State.Wait = Hold; }
        public void MoveTo(float target, float speed)
        {
            if (!Finite(target) || target < Math.Min(Start, End) || target > Math.Max(Start, End) || !Finite(speed) || speed <= 0)
                throw new ArgumentException("Motion command needs an in-range target and positive finite speed.");
            State.Target = target; State.MoveSpeed = speed; State.Wait = 0; State.StayOpen = true; State.Moving = Math.Abs(State.Value - target) > 0.0001f;
        }
        public void OpenPermanently() { Open(); State.StayOpen = true; }
        public void Toggle()
        {
            State.MoveSpeed = 0; State.StayOpen = false;
            if (Math.Abs(State.Target - End) < 0.0001f) { State.Target = Start; State.Moving = true; State.Wait = 0; }
            else Open();
        }
        public bool Step(float seconds, bool blocked = false)
        {
            if (!Finite(seconds) || seconds < 0) throw new ArgumentException("Invalid motion delta time.");
            if (blocked && State.MoveSpeed > 0) return false;
            if (!State.Moving)
            {
                if (!AutoReturn || State.StayOpen || Math.Abs(State.Value - End) > 0.0001f) return false;
                State.Wait = Math.Max(0, State.Wait - seconds);
                if (State.Wait > 0) return false;
                State.Target = Start; State.Moving = true;
            }
            if (blocked && Math.Abs(State.Target - Start) < 0.0001f) { Open(); return false; }
            if (blocked && ReverseOnBlockedOutbound && State.Target == End)
            {
                State.Target = Start;
                State.Moving = State.Value != Start;
                State.Wait = 0;
                return false;
            }
            float before = State.Value;
            float step = (State.MoveSpeed > 0 ? State.MoveSpeed : Speed) * seconds;
            State.Value = State.Value < State.Target ? Math.Min(State.Target, State.Value + step) : Math.Max(State.Target, State.Value - step);
            if (Math.Abs(State.Value - State.Target) < 0.0001f)
            {
                State.Moving = false;
                if (AutoReturn && Math.Abs(State.Value - End) < 0.0001f) State.Wait = Hold;
            }
            return State.Value != before;
        }
    }
}
