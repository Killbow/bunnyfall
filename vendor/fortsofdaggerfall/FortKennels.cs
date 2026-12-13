using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 kennels (owner): raider forts keep two dark-coated hounds (FortSoldierRegistry.HoundId, an_timber_wolf) chained to a
    // stake by their kennel. Seeing the player (not sneaking) they bark and the garrison comes running. Cut the chain (strike it,
    // or use it in any mode) and they run loose, attacking anyone near: the garrison too.
    public partial class FortLevel
    {
        public Vector3 KennelStake { get; private set; } = new Vector3(float.NaN, 0, 0);
        public DungeonTrigger KennelChain { get; private set; }
        public readonly List<FortHound> Hounds = new List<FortHound>();
        void Kennels(System.Random rng)
        {
            System.Func<float, float, List<Vector3>> free = (clear, apart) => YardSpots(clear, 1.2f).Where(s => (s - Courtyard).sqrMagnitude > 36 && CageSpots.All(c => (s - c.Floor).sqrMagnitude > apart * apart) &&
                (CaptiveCage == null || (s - CaptiveCage.Floor).sqrMagnitude > apart * apart)).ToList();
            var spots = free(3.2f, 7); if (spots.Count == 0) spots = free(2.4f, 5);   // 1.0.5: a small yard (Redoubt) gets a tighter second try
            if (spots.Count == 0) { Debug.Log("[Forts] " + Plan.Source + ": no yard ground for the kennel"); return; }
            var at = spots[rng.Next(spots.Count)];
            var kennel = new GameObject("Kennel").transform; kennel.SetParent(transform, false);
            kennel.localPosition = at; kennel.localRotation = Quaternion.Euler(0, rng.Next(4) * 90, 0);
            // Doghouse: back, sides and a pitched roof, the open front towards the stake.
            Vector3 house = new Vector3(0, 0, 1.3f);
            Box("Kennel back", house + new Vector3(0, 0.55f, 0.6f), new Vector3(1.3f, 1.1f, 0.08f), 2, kennel);
            foreach (float x in new[] { -0.62f, 0.62f }) Box("Kennel side", house + new Vector3(x, 0.55f, 0.05f), new Vector3(0.08f, 1.1f, 1.2f), 2, kennel);
            foreach (float s in new[] { -1f, 1f })
                Box("Kennel roof", house + new Vector3(s * 0.36f, 1.28f, 0.05f), new Vector3(0.82f, 0.07f, 1.36f), 2, kennel, Quaternion.Euler(0, 0, -s * 32));
            Box("Kennel straw", house + new Vector3(0, 0.03f, 0.05f), new Vector3(1.15f, 0.05f, 1.1f), 8, kennel).GetComponent<Collider>().enabled = false;
            Box("Kennel bowl", new Vector3(0.9f, 0.05f, 0.5f), new Vector3(0.3f, 0.1f, 0.3f), 2, kennel);
            var stake = Box("Kennel stake", new Vector3(0, 0.5f, -0.6f), new Vector3(0.16f, 1.0f, 0.16f), 2, kennel);
            var chain = Box("Kennel chain", new Vector3(0, 0.75f, -0.6f), new Vector3(0.24f, 0.09f, 0.24f), 4, kennel);
            Box("Kennel chain ring", new Vector3(0, 0.62f, -0.6f), new Vector3(0.2f, 0.05f, 0.2f), 4, kennel).GetComponent<Collider>().enabled = false;
            KennelStake = transform.InverseTransformPoint(stake.transform.position) - Vector3.up * 0.5f;
            KennelChain = Session.AddAttackTrigger(chain, "gimmick-kennel-chain", true, () =>
            {
                Host.Population(LocationId).HoundsLoose = true;
                PlayDs("chain-drop.ogg", chain.transform.position);
                DaggerfallUI.AddHUDText("The chain falls away. The hounds are loose!");
                foreach (var hound in Hounds) if (hound != null) hound.Loose = true;
            });
            // 0.21.0 (owner): each hound's own chain, stake ring to collar; cut one and only that hound runs loose.
            Vector3 ring = transform.InverseTransformPoint(chain.transform.position) - Vector3.up * 0.13f;
            for (int i = 0; i < 2; i++)
            {
                int index = i;
                var leash = new GameObject("Kennel leash " + i).AddComponent<FortLeash>(); leash.transform.SetParent(transform, false);
                leash.Build(this, transform.TransformPoint(ring), transform.TransformPoint(KennelStake).y, Box);
                leash.Trigger = Session.AddAttackTrigger(leash.Grip, "gimmick-kennel-leash-" + i, true, () =>
                {
                    var state = Host.Population(LocationId);
                    if (state.HoundFree == null || state.HoundFree.Length < 2) state.HoundFree = new bool[2];
                    state.HoundFree[index] = true;
                    PlayDs("chain-drop.ogg", leash.Grip.transform.position);
                    DaggerfallUI.AddHUDText("The chain parts. A hound is loose!");
                    if (Leashes[index].Hound != null) Leashes[index].Hound.Loose = true;
                });
                Leashes.Add(leash);
            }
        }
        public readonly List<FortLeash> Leashes = new List<FortLeash>();
        void LinkHounds(FortPopulation state)
        {
            if (float.IsNaN(KennelStake.x)) return;
            var definition = FortSoldierRegistry.Register(FortSoldierRegistry.HoundId);
            GameObjectHelper.EnemyDict[FortSoldierRegistry.HoundId] = definition;
            if (state.Hounds == null)
            {
                state.Hounds = new ulong[2];
                for (int i = 0; i < 2; i++)
                {
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(FortSoldierRegistry.HoundId), (MobileTypes)FortSoldierRegistry.HoundId,
                        KennelStake + new Vector3(i == 0 ? -1.1f : 1.1f, 1.0f, 0), MobileGender.Male, transform);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Hounds[i] = DaggerfallUnity.NextUID;
                }
            }
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => state.Hounds.Contains(x.LoadID) && x.GetComponent<FortHound>() == null))
            {
                int i = System.Array.IndexOf(state.Hounds, e.LoadID);
                bool free = state.HoundsLoose || (state.HoundFree != null && i < state.HoundFree.Length && state.HoundFree[i]);
                var hound = e.gameObject.AddComponent<FortHound>(); hound.Init(this, transform.TransformPoint(KennelStake), free);
                Hounds.Add(hound);
                if (i < Leashes.Count) Leashes[i].Attach(hound);
            }
        }
        // The garrison runs to the player (the kennel's alarm): every hostile inhabitant takes the player as its target.
        public int Alarms { get; private set; }
        internal void RaiseAlarm(DaggerfallEntityBehaviour player)
        {
            Alarms++;
            foreach (var motor in GetComponentsInChildren<EnemyMotor>())
            {
                if (!motor.IsHostile || motor.GetComponent<FortSoldier>() != null || motor.GetComponent<FortHound>() != null || motor.GetComponent<FortMoatFish>() != null) continue;
                var senses = motor.GetComponent<EnemySenses>(); if (senses == null) continue;
                senses.Target = player; senses.SecondaryTarget = player;
                senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = player.transform.position;
                motor.GiveUpTimer = 200;
            }
        }
    }

    public class FortHound : MonoBehaviour
    {
        public bool Loose;
        public const float Leash = 2.6f;
        public int Barks { get; private set; }
        FortLevel level; Vector3 stake; float barkTimer, pickTimer; bool alarmed;
        DaggerfallEntityBehaviour entity; EnemySenses senses; EnemyMotor motor; DaggerfallAudioSource voice;
        public void Init(FortLevel fort, Vector3 worldStake, bool loose)
        {
            level = fort; stake = worldStake; Loose = loose;
            entity = GetComponent<DaggerfallEntityBehaviour>(); senses = GetComponent<EnemySenses>(); motor = GetComponent<EnemyMotor>();
            voice = GetComponent<DaggerfallAudioSource>(); if (voice == null) voice = gameObject.AddComponent<DaggerfallAudioSource>();
        }
        void Update()
        {
            if (level == null || entity == null || entity.Entity.CurrentHealth <= 0 || Time.deltaTime <= 0) return;
            var gm = GameManager.Instance; var player = gm.PlayerEntityBehaviour;
            // Owner 2026-11-22: a chained hound is no one's foe but the player's (raiders kept attacking it); DFU skips such entities in infighting.
            ((EnemyEntity)entity.Entity).SuppressInfighting = !Loose;
            if (!Loose)
            {
                // On the chain: never further than the leash from the stake.
                Vector3 off = transform.position - stake; off.y = 0;
                if (off.magnitude > Leash) { var p = stake + off.normalized * Leash; transform.position = new Vector3(p.x, transform.position.y, p.z); }
                float distance = Vector3.Distance(transform.position, player.transform.position);
                bool noticed = distance < 15 && !gm.SpeedChanger.isSneaking && Visible(player.transform.position);
                if (noticed && (barkTimer -= Time.deltaTime) <= 0)
                {
                    barkTimer = 2.5f + Random.value * 2; Barks++;
                    voice.PlayOneShot(SoundClips.AnimalDog);
                    if (!alarmed) { alarmed = true; DaggerfallUI.AddHUDText("The hounds bark furiously!"); level.RaiseAlarm(player); }
                }
                return;
            }
            // Loose: every second or so, go for the nearest living thing - player or garrison alike.
            if ((pickTimer -= Time.deltaTime) > 0) return;
            pickTimer = 1;
            DaggerfallEntityBehaviour best = player; float bestDistance = Vector3.Distance(transform.position, player.transform.position);
            foreach (var other in level.GetComponentsInChildren<DaggerfallEntityBehaviour>())
            {
                if (other == entity || other.Entity == null || other.Entity.CurrentHealth <= 0 || other.GetComponent<FortHound>() != null) continue;
                float d = Vector3.Distance(transform.position, other.transform.position);
                if (d < bestDistance && d < 20) { best = other; bestDistance = d; }
            }
            if (best != player && !motor.IsHostile) motor.IsHostile = true;
            senses.Target = best; senses.SecondaryTarget = best;
            senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = best.transform.position;
            motor.GiveUpTimer = 200;
        }
        bool Visible(Vector3 at)
        {
            RaycastHit hit; Vector3 eye = transform.position + Vector3.up * 0.3f;
            return !Physics.Linecast(eye, at, out hit, ~(1 << gameObject.layer), QueryTriggerInteraction.Ignore) || hit.collider.GetComponentInParent<PlayerEnterExit>() != null;
        }
    }

    // A hound's chain (0.21.0, owner): low-poly links hanging from the stake ring to the collar, slack on the ground when the hound
    // is near and pulled taut at the leash's end, like Chain Chomp's. Its grip (a thin box along the chain) takes a blow or a use;
    // the chain goes once its hound is loose or dead.
    public class FortLeash : MonoBehaviour
    {
        public const int Links = 12;
        const float Length = FortHound.Leash + 0.15f;
        public FortHound Hound { get; private set; }
        public DungeonTrigger Trigger;
        public GameObject Grip { get; private set; }
        public readonly List<Transform> Beads = new List<Transform>();
        public bool Shown { get { return Grip != null && Grip.activeSelf; } }
        Vector3 ring, collar; float ground; Transform root; CharacterController controller;
        internal void Build(FortLevel fort, Vector3 worldRing, float groundY, System.Func<string, Vector3, Vector3, int, Transform, Quaternion, GameObject> box)
        {
            ring = worldRing; ground = groundY;
            root = new GameObject("Links").transform; root.SetParent(transform, false);
            for (int i = 0; i < Links; i++)
            {
                var bead = box("Kennel link", Vector3.zero, new Vector3(0.07f, 0.07f, 0.11f), 4, root, Quaternion.identity);
                Destroy(bead.GetComponent<Collider>()); Beads.Add(bead.transform);
            }
            Grip = new GameObject("Kennel leash grip"); Grip.transform.SetParent(transform, false);
            Grip.AddComponent<BoxCollider>();
            var body = Grip.AddComponent<Rigidbody>(); body.isKinematic = true; body.useGravity = false;
            Show(false);
        }
        public void Attach(FortHound hound)
        {
            Hound = hound; controller = hound.GetComponent<CharacterController>();
            LateUpdate();   // shown first: Unity forgets ignored collisions when a collider is deactivated
            // The grip is struck, never walked into: nobody near the kennel collides with it.
            var grip = Grip.GetComponent<Collider>();
            foreach (var controller in hound.transform.parent.GetComponentsInChildren<CharacterController>()) Physics.IgnoreCollision(grip, controller);
            if (GameManager.HasInstance && GameManager.Instance.PlayerController != null) Physics.IgnoreCollision(grip, GameManager.Instance.PlayerController);
        }
        void Show(bool on) { if (Grip.activeSelf != on) { Grip.SetActive(on); root.gameObject.SetActive(on); } }
        // Where the chain lies, t = 0 at the ring to 1 at the collar: a parabola sagging by its slack, never through the ground.
        public Vector3 Point(float t)
        {
            float span = Vector3.Distance(ring, collar);
            float sag = Mathf.Sqrt(3 * span * Mathf.Max(0, Length - span) / 8);   // a parabola of arc length Length over span
            var p = Vector3.Lerp(ring, collar, t) - Vector3.up * sag * 4 * t * (1 - t);
            p.y = Mathf.Max(p.y, ground + 0.035f); return p;
        }
        public Vector3 Collar()
        {
            float feet = controller != null ? controller.bounds.min.y : Hound.transform.position.y - 0.5f;
            var p = Hound.transform.position; p.y = feet + 0.42f; return p;
        }
        void LateUpdate()
        {
            if (Grip == null) return;
            var body = Hound != null ? Hound.GetComponent<DaggerfallEntityBehaviour>() : null;
            bool on = Hound != null && !Hound.Loose && body != null && body.Entity != null && body.Entity.CurrentHealth > 0;
            Show(on);
            if (!on) return;
            collar = Collar();
            for (int i = 0; i < Links; i++)
            {
                Vector3 a = Point((float)i / Links), b = Point((float)(i + 1) / Links), d = b - a;
                Beads[i].position = (a + b) * 0.5f;
                // Alternate links turn a quarter about the chain, as real chain links do.
                if (d.sqrMagnitude > 1e-6f) Beads[i].rotation = Quaternion.LookRotation(d) * Quaternion.Euler(0, 0, i % 2 == 0 ? 45 : -45);
            }
            // The grip follows the chord from ring to the chain's low point, wide enough to take an aimed blow.
            Vector3 from = ring, to = collar, mid = Point(0.5f);
            Vector3 centre = (from + to + mid * 2) / 4, axis = to - from;
            Grip.transform.position = centre;
            if (axis.sqrMagnitude > 1e-4f) Grip.transform.rotation = Quaternion.LookRotation(axis);
            Grip.GetComponent<BoxCollider>().size = new Vector3(0.22f, 0.22f + Mathf.Abs(mid.y - (from.y + to.y) / 2), axis.magnitude * 0.85f);
        }
    }
}
