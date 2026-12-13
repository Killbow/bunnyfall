using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.MagicAndEffects;
using UnityEngine;

namespace FortsOfDaggerfall
{
    sealed class LadyKarenMagic : MonoBehaviour
    {
        const byte FireballSpell = 14;
        const int ReleaseFrame = 3;
        const float CastCooldown = 4f;
        // 1.0.3: the base type. Vanilla Enhanced - Villains & Monsters replaces DFU's DaggerfallMobileUnit with its own unit, and
        // the old cast threw while Lady Karis was being placed. Both units have a public CurrentFrame; it is read by reflection.
        MobileUnit mobile;
        System.Reflection.PropertyInfo frameProperty;
        internal string UnitType { get { return mobile == null ? "none" : mobile.GetType().Name; } }
        internal bool ReadsFrames { get { return frameProperty != null; } }
        int Frame { get { return frameProperty == null ? int.MaxValue : (int)frameProperty.GetValue(mobile, null); } }
        EntityEffectManager effects;
        DaggerfallEntityBehaviour actor;
        EnemyMotor motor;
        EnemySenses senses;
        EffectBundleSettings fireball;
        float nextCast;
        bool casting;

        public void Init()
        {
            mobile = GetComponent<DaggerfallEnemy>().MobileUnit;
            frameProperty = mobile.GetType().GetProperty("CurrentFrame", typeof(int));
            effects = GetComponent<EntityEffectManager>();
            actor = GetComponent<DaggerfallEntityBehaviour>();
            motor = GetComponent<EnemyMotor>();
            senses = GetComponent<EnemySenses>();
            var entity = (EnemyEntity)actor.Entity;
            int magicka = entity.CurrentMagicka;
            for (int i = entity.GetSpells().Length - 1; i >= 0; i--)
                entity.DeleteSpell(i);
            entity.SetEnemySpells(new[] { FireballSpell });
            entity.SetMagicka(magicka, true);
            fireball = entity.GetSpells()[0];
        }

        void LateUpdate()
        {
            if (GameManager.IsGamePaused || GameManager.Instance.DisableAI || motor.CanCastRangedSpellHandler == null) return;
            // DFU normally launches as soon as it queues a spell. Karen queues it at her release pose.
            motor.CanCastRangedSpellHandler = NoAutomaticCast;
            if (casting)
            {
                if (mobile.EnemyState != MobileStates.Spell) { casting = false; return; }
                if (Frame < ReleaseFrame) return;
                casting = false;
                if (HasClearShot() && effects.SetReadySpell(new EntityEffectBundle(fireball, actor)))
                    effects.CastReadySpell();
                return;
            }
            if (Time.time < nextCast || mobile.IsPlayingOneShot() ||
                senses.DistanceToTarget <= 3.25f ||
                senses.DistanceToTarget >= EnemyAttack.maxRangedDistance || !HasClearShot()) return;
            casting = true;
            nextCast = Time.time + CastCooldown;
            mobile.ChangeEnemyState(MobileStates.Spell);
        }

        bool HasClearShot()
        {
            return motor.IsHostile && motor.CanAct && actor.Entity.CurrentMagicka > 0 &&
                senses.Target != null && senses.TargetInSight && senses.DetectedTarget &&
                senses.TargetIsWithinYawAngle(22.5f, senses.Target.transform.position) &&
                motor.HasClearPathToShootProjectile(25f, DaggerfallMissile.ArmLength, 0.45f);
        }

        static bool NoAutomaticCast() { return false; }

        void OnDisable() { casting = false; }
    }
}
