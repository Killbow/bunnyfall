using System;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.MagicAndEffects;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Native environment melee hits increment this object's own action; missiles arrive through physical contact.
    public class DungeonAttackRelay : MonoBehaviour
    {
        DaggerfallAction native;
        Action hit;
        // Optional (0.9.0): player spell missiles go here instead of `hit` (barricades roll a Destruction check).
        internal Action SpellHit;
        int observed, projectiles, spells;
        readonly List<DaggerfallMissile> recent = new List<DaggerfallMissile>();
        // DFU 1.1.1 exposes no impact origin; its constant-speed flight fields recover the launch ray without modifying it.
        static readonly FieldInfo directionField = typeof(DaggerfallMissile).GetField("direction",BindingFlags.Instance|BindingFlags.NonPublic);
        static readonly FieldInfo ageField = typeof(DaggerfallMissile).GetField("lifespan",BindingFlags.Instance|BindingFlags.NonPublic);
        internal static void Validate(GameObject owner)
        {
            var collider = owner == null ? null : owner.GetComponent<Collider>();
            if (collider == null || collider.isTrigger || owner.GetComponent<DaggerfallAction>() != null || owner.GetComponent<DungeonAttackRelay>() != null)
                throw new ArgumentException("An attack target needs its own solid collider and no existing native action or attack relay.");
            if (directionField == null || ageField == null) throw new InvalidOperationException("Native attack targets require the calibrated DFU 1.1.1 missile layout.");
        }
        internal void Configure(Action action)
        {
            if (action == null) throw new ArgumentNullException("action");
            native = gameObject.AddComponent<DaggerfallAction>();
            native.TriggerFlag = DFBlock.RdbTriggerFlags.Attack;
            native.ActionFlag = DFBlock.RdbActionFlags.None; native.PlaySound = false;
            hit = action; DiscardPending();
        }
        // A DungeonProjectile with StrikesTargets (ballista bolt) landed on this object: one hit, flushed like a missile.
        internal void Struck() { projectiles++; }
        internal void DiscardPending() { observed = native.activationCount; projectiles = 0; spells = 0; }
        internal void Flush()
        {
            if (native == null || hit == null) return;
            int count = native.activationCount - observed + projectiles;
            int cast = spells; observed = native.activationCount; projectiles = 0; spells = 0;
            for (int i = 0; i < count; i++) hit();
            for (int i = 0; i < cast; i++) SpellHit();
        }
        void Update()
        {
            if (!GameManager.IsGamePaused && (SaveLoadManager.Instance == null || !SaveLoadManager.Instance.LoadInProgress)) Flush();
        }
        void OnTriggerEnter(Collider other) { Projectile(other); }
        void OnCollisionEnter(Collision collision) { Projectile(collision.collider); }
        void Projectile(Collider other)
        {
            var missile = other.GetComponentInParent<DaggerfallMissile>();
            if (missile == null || !GameManager.HasInstance || missile.Caster != GameManager.Instance.PlayerEntityBehaviour ||
                (!missile.IsArrow && missile.TargetType != TargetTypes.SingleTargetAtRange && missile.TargetType != TargetTypes.AreaAtRange)) return;
            recent.RemoveAll(value => value == null);
            if (recent.Contains(missile)) return;
            if (!ClearLaunchRay(missile)) return;
            recent.Add(missile); if (SpellHit != null && !missile.IsArrow) spells++; else projectiles++;
        }
        bool ClearLaunchRay(DaggerfallMissile missile)
        {
            Vector3 direction=(Vector3)directionField.GetValue(missile);
            float age=(float)ageField.GetValue(missile);
            if (!DungeonMotion.Finite(age) || age<0 || !DungeonMotion.Finite(missile.MovementSpeed) || missile.MovementSpeed<=0 ||
                !DungeonMotion.Finite(direction.x) || !DungeonMotion.Finite(direction.y) || !DungeonMotion.Finite(direction.z) || direction.sqrMagnitude<0.0001f) return false;
            Vector3 origin=missile.CustomAimPosition;
            if(origin==Vector3.zero)origin=missile.transform.position-direction*(missile.MovementSpeed*age+DaggerfallMissile.ArmLength);
            var surface=GetComponent<Collider>();Vector3 delta=surface.bounds.center-origin;
            if(!DungeonMotion.Finite(delta.magnitude)||delta.sqrMagnitude<0.0001f)return false;
            foreach(var impact in Physics.RaycastAll(origin,delta.normalized,delta.magnitude,~0,QueryTriggerInteraction.Ignore))
            {
                var other=impact.collider;
                if(other==surface || other.transform.IsChildOf(transform) || other.GetComponentInParent<DaggerfallMissile>()==missile ||
                    other.transform.IsChildOf(missile.Caster.transform) || Physics.GetIgnoreLayerCollision(missile.gameObject.layer,other.gameObject.layer))continue;
                return false;
            }
            return true;
        }
        void OnDestroy() { if (native != null) Destroy(native); }
    }
}
