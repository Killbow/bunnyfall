using System;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    public class DungeonFlow : MonoBehaviour
    {
        Vector3 velocity;
        Func<bool> exposed;
        Action<Vector3> move;
        public void Configure(Vector3 metresPerSecond, Func<bool> exposure, Action<Vector3> displacement)
        {
            if (!DungeonMotion.Finite(metresPerSecond.x) || !DungeonMotion.Finite(metresPerSecond.y) || !DungeonMotion.Finite(metresPerSecond.z) || exposure == null || displacement == null)
                throw new ArgumentException("A flow needs finite velocity, exposure and movement callbacks.");
            velocity = metresPerSecond; exposed = exposure; move = displacement;
        }
        void Update()
        {
            if (move != null && !GameManager.IsGamePaused && !SaveLoadManager.Instance.LoadInProgress) Advance(Time.deltaTime);
        }
        public void Advance(float seconds)
        {
            if (!DungeonMotion.Finite(seconds) || seconds < 0) throw new ArgumentException("Invalid flow delta time.");
            if (move == null) throw new InvalidOperationException("Configure the flow before advancing it.");
            if (exposed()) move(velocity * seconds);
        }
    }
}
