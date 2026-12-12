using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace DungeonSystems
{
    public static class DungeonExplosion
    {
        // Physical trap damage with distance falloff and solid-world occlusion; actor bodies do not shield other actors.
        public static int Detonate(Vector3 position, float radius, int damage, DaggerfallEntityBehaviour source = null, bool includeSource = false)
        {
            if (!DungeonMotion.Finite(radius) || radius <= 0 || damage <= 0) throw new ArgumentException("An explosion needs a positive finite radius and damage.");
            var seen = new HashSet<int>(); int hits = 0;
            foreach (var collider in Physics.OverlapSphere(position, radius, ~0, QueryTriggerInteraction.Ignore))
            {
                var actor = collider.GetComponentInParent<DaggerfallEntityBehaviour>();
                if (actor == null || (actor == source && !includeSource) || actor.Entity == null || actor.Entity.CurrentHealth <= 0 || !seen.Add(actor.GetInstanceID())) continue;
                var player = actor.Entity as PlayerEntity; if (player != null && player.GodMode) continue;
                Vector3 target = collider.bounds.center; float distance = Vector3.Distance(position, collider.ClosestPoint(position));
                if (distance >= radius) continue;
                bool blocked = false;
                foreach (var hit in Physics.RaycastAll(position, target - position, Vector3.Distance(position, target), ~0, QueryTriggerInteraction.Ignore))
                    if (hit.collider.GetComponentInParent<DaggerfallEntityBehaviour>() == null) { blocked = true; break; }
                if (blocked) continue;
                int amount = Mathf.Max(1, Mathf.CeilToInt(damage * (1 - distance / radius)));
                actor.Entity.DecreaseHealth(amount);
                if (source != null) actor.HandleAttackFromSource(source);
                hits++;
            }
            return hits;
        }
    }
}
