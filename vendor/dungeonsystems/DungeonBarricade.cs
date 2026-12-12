using System;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Formulas;
using DaggerfallWorkshop.Game.Utility;

namespace DungeonSystems
{
    // Nailed plank barricade (0.9.0): a saved breakable that gives way to `hits` weapon or arrow blows, at once to a player
    // spell that passes a Destruction check, to a Strength check in Grab mode (costs fatigue) or a Lockpicking check in
    // Steal mode (native rules: one try per skill level). Other modes describe it. Forts of Daggerfall bars outer gate valves.
    public partial class DungeonSession
    {
        // difficulty (0.9.1): subtracted from the spell and strength chances (a large barrier is harder than a few planks).
        public DungeonBreakable AddBarricade(GameObject plank, string id, int hits, int lockDifficulty = 8, string description = "Planks are nailed across it.", int difficulty = 0)
        {
            var broken = AddBreakable(plank, id, hits);
            // However it comes off: a crack of wood, and the boards drop away from the front (-z of the plank root).
            broken.Broken += () => DungeonDebris.Fall(plank.transform, DungeonArt.Sound("plank-break.ogg"), DungeonArt.Sound("plank-fall.ogg"));
            broken.Hit += () => { var clip = DungeonArt.Sound("plank-hit.ogg"); if (clip != null && plank != null) AudioSource.PlayClipAtPoint(clip, plank.transform.position, DaggerfallUnity.Settings.SoundVolume); };
            plank.GetComponent<DungeonAttackRelay>().SpellHit = () =>
            {
                if (broken.IsBroken || !GameManager.HasInstance) return;
                int skill = GameManager.Instance.PlayerEntity.Skills.GetLiveSkillValue(DFCareer.Skills.Destruction);
                if (Dice100.SuccessRoll(Mathf.Clamp(skill + 10 - difficulty, 5, 95))) { broken.Damage(broken.State.Remaining); DaggerfallUI.SetMidScreenText("The spell blasts the planks apart."); }
                else DaggerfallUI.SetMidScreenText("The spell scorches the planks, but they hold.");
            };
            int failedSkill = -1;
            AddTrigger(plank, id + "-pry", false, () =>
            {
                if (broken.IsBroken) return;
                var player = GameManager.Instance.PlayerEntity;
                switch (GameManager.Instance.PlayerActivate.CurrentMode)
                {
                    case PlayerActivateModes.Grab:
                        if (player.CurrentFatigue < PlayerEntity.DefaultFatigueLoss * 64) { DaggerfallUI.SetMidScreenText("You are too tired to pull at the planks."); return; }
                        player.DecreaseFatigue(PlayerEntity.DefaultFatigueLoss, true);
                        if (Dice100.SuccessRoll(Mathf.Clamp(player.Stats.LiveStrength - 30 - difficulty, 5, 90))) { broken.Damage(broken.State.Remaining); DaggerfallUI.SetMidScreenText("You wrench the planks free."); }
                        else DaggerfallUI.SetMidScreenText("You strain, but the planks hold.");
                        return;
                    case PlayerActivateModes.Steal:
                        int skill = player.Skills.GetLiveSkillValue(DFCareer.Skills.Lockpicking);
                        if (skill == failedSkill) { DaggerfallUI.SetMidScreenText("You cannot work these nails loose yet."); return; }
                        player.TallySkill(DFCareer.Skills.Lockpicking, 1);
                        if (Dice100.FailedRoll(FormulaHelper.CalculateInteriorLockpickingChance(player.Level, lockDifficulty, skill)))
                        { failedSkill = skill; DaggerfallUI.SetMidScreenText("You fail to draw the nails."); return; }
                        broken.Damage(broken.State.Remaining); DaggerfallUI.SetMidScreenText("You draw the nails and the planks fall away.");
                        return;
                    default:
                        DaggerfallUI.SetMidScreenText(description + " Break them, pull them off (Grab) or draw the nails (Steal).");
                        return;
                }
            });
            return broken;
        }
    }

    // Falling boards (0.9.0): visual copies of an object's pieces tumble out and down, settle on the ground below, and
    // vanish after a while. Not saved: a reloaded broken barricade is simply gone.
    public class DungeonDebris : MonoBehaviour
    {
        Vector3 velocity, spin; float floor, life; AudioClip landing; bool landed;
        public static void Fall(Transform source, AudioClip crack, AudioClip land)
        {
            float volume = DaggerfallUnity.Settings.SoundVolume;
            if (crack != null) AudioSource.PlayClipAtPoint(crack, source.position, volume);
            var parent = source.parent; var rng = new System.Random(source.GetInstanceID()); bool first = true;
            Vector3 outward = -source.forward;
            foreach (var piece in source.GetComponentsInChildren<MeshRenderer>(true))
            {
                var copy = Instantiate(piece.gameObject, piece.transform.position, piece.transform.rotation, parent);
                copy.transform.localScale = piece.transform.lossyScale; copy.name = piece.name + " (falling)"; copy.SetActive(true);
                foreach (var c in copy.GetComponentsInChildren<Collider>(true)) Destroy(c);
                var r = copy.GetComponent<Renderer>(); if (r != null) r.enabled = true;
                var d = copy.AddComponent<DungeonDebris>();
                float side = (float)rng.NextDouble() - 0.5f;
                d.velocity = outward * (0.9f + (float)rng.NextDouble() * 0.8f) + source.right * side * 0.8f + Vector3.up * (0.6f + (float)rng.NextDouble() * 0.6f);
                d.spin = new Vector3((float)rng.NextDouble() - 0.5f, (float)rng.NextDouble() - 0.5f, (float)rng.NextDouble() - 0.5f) * 540;
                RaycastHit hit; Vector3 from = piece.transform.position + outward * 0.6f;
                d.floor = Ground(from, out hit) ? hit.point.y + 0.04f : from.y - 1.5f;
                if (first) { d.landing = land; first = false; }
            }
        }
        // The ground under a board: the first solid surface that is not a character (0.9.1: the player standing in front
        // of the planks caught them on top of the capsule, leaving them in mid air).
        static bool Ground(Vector3 from, out RaycastHit ground)
        {
            ground = new RaycastHit(); bool found = false;
            foreach (var h in Physics.RaycastAll(from, Vector3.down, 30, ~0, QueryTriggerInteraction.Ignore))
                if (!(h.collider is CharacterController) && h.collider.GetComponentInParent<DaggerfallEntityBehaviour>() == null && (!found || h.distance < ground.distance)) { ground = h; found = true; }
            return found;
        }
        void Update()
        {
            if (GameManager.IsGamePaused) return;
            life += Time.deltaTime;
            if (life > 30) { Destroy(gameObject); return; }
            if (landed) return;
            velocity += Vector3.down * 9.81f * Time.deltaTime;
            transform.position += velocity * Time.deltaTime;
            transform.Rotate(spin * Time.deltaTime, Space.World);
            if (transform.position.y > floor) return;
            // Lie flat where it lands (keep its heading, drop pitch and roll).
            landed = true; var p = transform.position; p.y = floor; transform.position = p;
            Vector3 along = Vector3.ProjectOnPlane(transform.right, Vector3.up); if (along.sqrMagnitude < 1e-4f) along = Vector3.right;
            transform.rotation = Quaternion.LookRotation(Vector3.up, Vector3.Cross(Vector3.up, along.normalized));   // long side level, thin side up
            if (landing != null) AudioSource.PlayClipAtPoint(landing, p, DaggerfallUnity.Settings.SoundVolume);
        }
    }
}
