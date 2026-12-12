using System;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Half-Life 2 style ladder. Walk into it for GrabSeconds or press Use to get on. Forward climbs the way you look
    // (look down to descend), back reverses; the top steps you off onto the landing behind the ladder (onto its surface), the bottom lets go
    // on the ground, Jump pushes off and Use lets go. No skill roll and nothing saved; a save on the ladder loads standing.
    // It only freezes the motor and moves the player; input, the cursor and mouse look are never touched.
    // The ladder's forward axis points out from the wall towards the climber; the landing is behind it at the top.
    //
    // Snapping (0.9.3, owner): a ladder its owner marks Snappable (dungeon forts, dungeons; never by default) may break
    // under the climber. Each climb that starts in the lower half rolls SnapChance (setting, percent); on a hit it gives way
    // at a random point between 60% and 95% of its height, never right at the halfway mark. It snaps in half: the upper half
    // falls away (plank crack, then the pieces landing), the lower half stays fixed and can still be climbed to its stump,
    // and the climber falls with ordinary falling damage. MaySnap lets the owner veto a snap (its last way up).
    public class DungeonLadder : MonoBehaviour
    {
        public float ClimbSpeed = 2.5f, GrabSeconds = 0.5f, StandOff = 0.45f, ExitDistance = 1.0f;
        public static int SnapChance = 10;
        public bool Snappable;
        public Func<bool> MaySnap;
        public bool Broken { get; private set; }
        public event Action Snapped;
        float snapAt = -1;
        public float Height { get; private set; }
        public float Width { get; private set; }
        public bool Attached { get; private set; }
        public event Action<bool> AttachedChanged;
        float pushStart = -1, lastPush = -10, feet, attachedAt, detachedAt = -10;
        Material wood;

        public static DungeonLadder Create(Transform parent, Vector3 localBottom, float height, float localYaw, float width = 0.6f)
        {
            if (parent == null || !DungeonMotion.Finite(height) || height < 0.6f || height > 30 || !DungeonMotion.Finite(width) || width < 0.3f || width > 2)
                throw new ArgumentException("A ladder needs a parent, 0.6-30 m height and 0.3-2 m width.");
            var root = new GameObject("Ladder"); root.transform.SetParent(parent, false);
            root.transform.localPosition = localBottom; root.transform.localRotation = Quaternion.Euler(0, localYaw, 0);
            var ladder = root.AddComponent<DungeonLadder>(); ladder.Height = height; ladder.Width = width; ladder.Build();
            return ladder;
        }
        void Build()
        {
            wood = new Material(Shader.Find("Daggerfall/Default"));
            var texture = DungeonArt.Vanilla(171, 0); if (texture != null) wood.mainTexture = texture;
            foreach (float s in new[] { -1f, 1f }) Visual(PrimitiveType.Cube, new Vector3(s * Width / 2, Height / 2, 0), new Vector3(0.07f, Height, 0.07f), Quaternion.identity);
            for (float y = 0.3f; y < Height - 0.05f; y += 0.3f)
                Visual(PrimitiveType.Cylinder, new Vector3(0, y, 0), new Vector3(0.05f, Width / 2, 0.05f), Quaternion.Euler(0, 0, 90));
            // One thin solid face: you walk into it (and press Use on it); it stands where a wall would anyway.
            var face = new GameObject("Ladder face"); face.transform.SetParent(transform, false);
            var box = face.AddComponent<BoxCollider>(); box.center = new Vector3(0, Height / 2, 0); box.size = new Vector3(Width, Height, 0.08f);
            face.AddComponent<DungeonLadderFace>().Ladder = this;
            gameObject.AddComponent<DungeonLadderClimbers>().Ladder = this;   // Forts 1.0.5: enemies climb it too
        }
        void Visual(PrimitiveType shape, Vector3 position, Vector3 scale, Quaternion rotation)
        {
            var go = GameObject.CreatePrimitive(shape); go.name = "Ladder part"; go.transform.SetParent(transform, false);
            go.transform.localPosition = position; go.transform.localScale = scale; go.transform.localRotation = rotation;
            go.GetComponent<Renderer>().sharedMaterial = wood;
            var c = go.GetComponent<Collider>(); c.enabled = false; Destroy(c);
        }

        // Player feet in ladder space: x across, y above the bottom, z out in front.
        Vector3 Local()
        {
            var body = GameManager.Instance.PlayerController;
            return transform.InverseTransformPoint(new Vector3(body.bounds.center.x, body.bounds.min.y, body.bounds.center.z));
        }
        bool InReach(Vector3 p) { return Mathf.Abs(p.x) <= Width / 2 + 0.35f && p.z > -0.2f && p.z < 1.1f && p.y > -0.4f && p.y < Height + 0.3f; }
        bool OnLanding(Vector3 p) { return Mathf.Abs(p.x) <= Width / 2 + 0.6f && p.z < 0 && p.z > -1.6f && p.y > Height - 2.5f && p.y < Height + 0.5f; }

        public bool Use()
        {
            if (Attached) { Detach(false); return true; }
            if (!GameManager.HasInstance || Time.unscaledTime - detachedAt < 0.3f) return false;
            Vector3 p = Local();
            if (!Broken && OnLanding(p)) { Attach(Height - 0.3f); return true; }
            if (InReach(p)) { Attach(Mathf.Clamp(p.y, 0, Height)); return true; }
            return false;
        }
        void Attach(float startFeet)
        {
            Attached = true; feet = startFeet; attachedAt = Time.unscaledTime; lastPush = -10;
            snapAt = -1;
            if (Snappable && !Broken && startFeet < Height / 2 && (MaySnap == null || MaySnap()) && UnityEngine.Random.value * 100 < SnapChance)
                snapAt = Height * UnityEngine.Random.Range(0.6f, 0.95f);
            Pin();
            if (AttachedChanged != null) AttachedChanged(true);
        }
        public void Detach(bool pushOff)
        {
            if (!Attached) return;
            Attached = false; detachedAt = Time.unscaledTime;
            if (!GameManager.HasInstance) return;
            var gm = GameManager.Instance;
            if (pushOff) Move(transform.TransformPoint(new Vector3(0, feet, StandOff + 0.8f))); // clear of the rungs, as Half-Life 2 pushes you off
            gm.PlayerMotor.FreezeMotor = 0; gm.PlayerMotor.CancelMovement = true; gm.AcrobatMotor.ClearFallingDamage();
            if (AttachedChanged != null) AttachedChanged(false);
        }
        void Update()
        {
            if (!GameManager.HasInstance || GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress)) return;
            var gm = GameManager.Instance; var input = InputManager.Instance;
            float forward = Mathf.Clamp(input.Vertical, -1, 1);
            if (!Attached)
            {
                // Walking into the ladder (facing it, pushing forward) for GrabSeconds puts you on it.
                Vector3 look = gm.MainCamera.transform.forward; look.y = 0;
                bool facing = look.sqrMagnitude > 0.01f && Vector3.Dot(look.normalized, -transform.forward) > 0.5f;
                bool pressing = forward > 0.3f && facing && InReach(Local()) && Time.unscaledTime - detachedAt > 0.5f;
                // Movement input can skip a frame between physics steps; a gap under 0.2 s keeps the push going.
                float now = Time.unscaledTime;
                if (pressing) { if (now - lastPush > 0.2f) pushStart = now; lastPush = now; }
                if (pressing && now - pushStart >= GrabSeconds) Attach(Mathf.Clamp(Local().y, 0, Height));
                return;
            }
            if (gm.PlayerEntity.CurrentHealth <= 0) { Detach(false); return; }
            if (input.ActionStarted(InputManager.Actions.Jump)) { Detach(true); return; }
            if (input.ActionStarted(InputManager.Actions.ActivateCenterObject) && Time.unscaledTime - attachedAt > 0.3f) { Detach(false); return; }
            Climb(forward, gm.MainCamera.transform.forward.y < -0.35f, Time.deltaTime);
        }
        // forward: -1..1 movement input; looking down flips it, as in Half-Life 2.
        public void Climb(float forward, bool lookingDown, float seconds)
        {
            if (!Attached) return;
            float direction = forward * (lookingDown ? -1 : 1);
            feet = Mathf.Clamp(feet + direction * ClimbSpeed * seconds, 0, Height);
            if (snapAt > 0 && direction > 0 && feet >= snapAt) { Snap(); return; }
            if (direction > 0 && feet >= Height) { if (!Broken) { ExitTop(); return; } feet = Height; }   // a stump has no landing
            if (direction < 0 && feet <= 0) { Detach(false); return; }
            Pin();
        }
        // Breaks the ladder in half. falling: the upper half drops as debris with sound and the climber lets go; false restores
        // a ladder already broken (a save, a fort coming back into view) silently.
        public void Snap(bool falling = true)
        {
            if (Broken) return;
            Broken = true; snapAt = -1; float half = Height / 2;
            var upper = new GameObject("Ladder upper half").transform; upper.SetParent(transform, false);
            upper.localRotation = Quaternion.Euler(0, 180, 0);   // debris falls away from the wall, towards the climber
            int side = 0;
            foreach (Transform part in transform.Cast<Transform>().ToList())
            {
                if (part.name != "Ladder part") continue;
                if (part.localScale.y > Height * 0.5f && Mathf.Abs(part.localPosition.y - Height / 2) < 0.01f)
                {
                    // A rail: the lower piece stays (the two break at slightly different heights), the rest falls.
                    float cut = half + (side++ == 0 ? -0.06f : 0.09f);
                    var top = Instantiate(part.gameObject, transform).transform; top.name = "Ladder part";
                    top.localPosition = new Vector3(part.localPosition.x, (cut + Height) / 2, 0); top.localScale = new Vector3(part.localScale.x, Height - cut, part.localScale.z);
                    top.SetParent(upper, true);
                    part.localPosition = new Vector3(part.localPosition.x, cut / 2, 0); part.localScale = new Vector3(part.localScale.x, cut, part.localScale.z);
                }
                else if (part.localPosition.y > half) part.SetParent(upper, true);
            }
            if (falling) DungeonDebris.Fall(upper, DungeonArt.Sound("plank-break.ogg"), DungeonArt.Sound("plank-fall.ogg"));
            upper.gameObject.SetActive(false); Destroy(upper.gameObject);
            Height = half;
            var face = GetComponentInChildren<DungeonLadderFace>().GetComponent<BoxCollider>(); face.center = new Vector3(0, half / 2, 0); face.size = new Vector3(Width, half, 0.08f);
            if (Attached) Detach(false);   // the climber falls from here, taking falling damage as usual
            if (falling && Snapped != null) Snapped();
        }
        void ExitTop()
        {
            // 0.9.2: step down onto the landing itself. A ladder standing taller than its landing (as built ladders do, for a
            // hand hold) used to leave the feet up to its top, above a low parapet or stockade the next step walks over.
            Vector3 exit = transform.TransformPoint(new Vector3(0, Height + 0.05f, -ExitDistance)); RaycastHit hit;
            if (Physics.Raycast(exit + Vector3.up * 0.3f, Vector3.down, out hit, Height, ~(1 << LayerMask.NameToLayer("Player")), QueryTriggerInteraction.Ignore))
                exit.y = Mathf.Min(exit.y, hit.point.y + 0.05f);
            Move(exit);
            Detach(false);
        }
        void Pin()
        {
            GameManager.Instance.PlayerMotor.FreezeMotor = 0.25f;
            Move(transform.TransformPoint(new Vector3(0, feet, StandOff)));
            GameManager.Instance.AcrobatMotor.ClearFallingDamage();
        }
        void Move(Vector3 feetPoint)
        {
            var body = GameManager.Instance.PlayerController;
            Vector3 delta = feetPoint - new Vector3(body.bounds.center.x, body.bounds.min.y, body.bounds.center.z);
            if (delta.sqrMagnitude < 0.000001f) return;
            bool on = body.enabled; body.enabled = false; body.transform.position += delta; body.enabled = on;
            Physics.SyncTransforms();
        }
        void OnDisable() { Detach(false); }
        void OnDestroy() { if (wood != null) Destroy(wood); }
    }

    public class DungeonLadderFace : MonoBehaviour, IPlayerActivable
    {
        public DungeonLadder Ladder;
        public void Activate(RaycastHit hit) { if (Ladder != null) Ladder.Use(); }
    }

    // Forts 1.0.5 (owner): a human or orc enemy (0.9.21: ranged ones too, once the player is out of their sight) that has come to a ladder while its target (the player)
    // is on the other level climbs it: up from the foot or down from the landing. While climbing it neither moves nor attacks, it
    // only goes up or down the rungs playing its walk animation; any hurt makes it let go and fall. One climber at a time.
    public class DungeonLadderClimbers : MonoBehaviour
    {
        public static bool Enabled = true;
        public DungeonLadder Ladder;
        public const float Speed = 1.3f;
        public DaggerfallEntityBehaviour Climber { get; private set; }
        float nextLook;
        void Update()
        {
            if (!Enabled || Ladder == null || Ladder.Broken || Climber != null || GameManager.IsGamePaused || !GameManager.HasInstance || Time.time < nextLook) return;
            nextLook = Time.time + 0.3f;
            var body = GameManager.Instance.PlayerController; if (body == null) return;
            float h = Ladder.Height; Vector3 player = transform.InverseTransformPoint(new Vector3(body.bounds.center.x, body.bounds.min.y, body.bounds.center.z));
            bool playerUp = player.y > h - 1.5f, playerDown = player.y < 1.5f;
            if (!playerUp && !playerDown) return;
            // 0.9.21 (owner): no one leaves a post for a player out in the field; archers and casters only for one close by.
            float reach = new Vector2(player.x, player.z).magnitude;
            if (reach > MeleeReach) return;
            foreach (var e in ActiveGameObjectDatabase.GetActiveEnemyBehaviours())
            {
                if (e == null || (e.transform.position - transform.position).sqrMagnitude > h * h + 16 || !CanClimb(e, reach)) continue;
                var cc = e.GetComponent<CharacterController>(); if (cc == null || !cc.enabled) continue;
                Vector3 f = transform.InverseTransformPoint(new Vector3(cc.bounds.center.x, cc.bounds.min.y, cc.bounds.center.z));
                bool atFoot = Mathf.Abs(f.x) < Ladder.Width / 2 + 0.7f && f.z > -0.2f && f.z < 1.4f && f.y > -1.5f && f.y < 1.2f;   // the ground at a foot may lie below the ladder's base
                bool onLanding = Mathf.Abs(f.x) < Ladder.Width / 2 + 0.8f && f.z < 0.1f && f.z > -1.8f && f.y > h - 1.2f && f.y < h + 0.8f;
                if (atFoot && playerUp) { StartCoroutine(Climb(e, cc, true)); return; }
                if (onLanding && playerDown) { StartCoroutine(Climb(e, cc, false)); return; }
            }
        }
        public const float UnseenBeforeClimb = 4;
        static readonly System.Collections.Generic.Dictionary<int, Vector2> lastSeen = new System.Collections.Generic.Dictionary<int, Vector2>();
        public const float MeleeReach = 30, RangedReach = 18;   // the player's flat distance from the ladder
        static bool CanClimb(DaggerfallEntityBehaviour e, float reach)
        {
            var entity = e.Entity as EnemyEntity; var motor = e.GetComponent<EnemyMotor>();
            if (entity == null || entity.CurrentHealth <= 0 || motor == null || !motor.enabled || !motor.IsHostile) return false;
            var mob = entity.MobileEnemy;
            if (mob.Behaviour == MobileBehaviour.Flying) return false;
            // 0.9.21 (owner): every climber is chasing the player. Archers and casters hold their post while they can see the player
            // and climb only once they have lost sight of the player for UnseenBeforeClimb seconds.
            var senses = e.GetComponent<EnemySenses>();
            // Chasing: the player is its target, or it lost the player and still heads for where it saw them last.
            if (senses == null || (senses.Target != GameManager.Instance.PlayerEntityBehaviour &&
                (senses.Target != null || senses.LastKnownTargetPos == EnemySenses.ResetPlayerPos))) return false;
            if (mob.HasRangedAttack1 || mob.HasRangedAttack2)
            {
                if (reach > RangedReach) return false;
                // x: when last seen, y: when last checked; a pause in the checks (player away) starts the wait again.
                int key = e.GetInstanceID(); Vector2 seen;
                bool fresh = !lastSeen.TryGetValue(key, out seen) || Time.time - seen.y > 1;
                lastSeen[key] = new Vector2(fresh || senses.TargetInSight ? Time.time : seen.x, Time.time);
                if (fresh || senses.TargetInSight || Time.time - seen.x < UnseenBeforeClimb) return false;
            }
            int id = mob.ID;
            bool orc = id == (int)MobileTypes.Orc || id == (int)MobileTypes.OrcSergeant || id == (int)MobileTypes.OrcShaman || id == (int)MobileTypes.OrcWarlord;
            return orc || e.EntityType == EntityTypes.EnemyClass || id >= 1000;   // classes (humans), orcs, mods' human soldiers
        }
        System.Collections.IEnumerator Climb(DaggerfallEntityBehaviour e, CharacterController cc, bool up)
        {
            Climber = e; var motor = e.GetComponent<EnemyMotor>(); var unit = e.GetComponentInChildren<MobileUnit>();
            int health = e.Entity.CurrentHealth; float h = Ladder.Height, stand = Ladder.StandOff + 0.1f;
            // measured while the controller is enabled (a disabled collider's bounds are empty)
            Vector3 feet = transform.InverseTransformPoint(new Vector3(cc.bounds.center.x, cc.bounds.min.y, cc.bounds.center.z));
            float footOffset = e.transform.position.y - (cc.bounds.min.y);
            motor.enabled = false; cc.enabled = false;
            e.transform.rotation = Quaternion.LookRotation(-transform.forward, Vector3.up);   // facing the rungs
            var path = up ? new[] { new Vector3(0, Ground(stand), stand), new Vector3(0, h, stand), new Vector3(0, h + 0.05f, -Ladder.ExitDistance) }
                          : new[] { new Vector3(0, h + 0.05f, -Ladder.ExitDistance), new Vector3(0, h, stand), new Vector3(0, Ground(stand), stand), new Vector3(0, Ground(1.1f), 1.1f) };
            bool fell = false;
            foreach (var target in path)
            {
                while (!fell && (feet - target).sqrMagnitude > 0.0004f)
                {
                    if (e == null || e.Entity == null || e.Entity.CurrentHealth <= 0) { fell = true; break; }
                    if (e.Entity.CurrentHealth < health) { fell = true; break; }   // hurt: lets go
                    if (!GameManager.IsGamePaused) feet = Vector3.MoveTowards(feet, target, Speed * Time.deltaTime);
                    var w = transform.TransformPoint(feet); e.transform.position = new Vector3(w.x, w.y + footOffset, w.z);
                    if (unit != null) unit.ChangeEnemyState(MobileStates.Move);
                    yield return null;
                }
                if (fell) break;
            }
            if (e != null) { cc.enabled = true; motor.enabled = true; }   // a faller drops under the motor's own gravity
            Climber = null;
        }
        // 0.9.21 (owner: an orc sank into the snow at a ladder's foot): the ground in front of the ladder may lie above its base.
        float Ground(float z)
        {
            RaycastHit hit;
            if (!Physics.Raycast(transform.TransformPoint(new Vector3(0, 1.5f, z)), Vector3.down, out hit, 3f, ~0, QueryTriggerInteraction.Ignore)) return 0;
            return Mathf.Max(0, transform.InverseTransformPoint(hit.point).y + 0.02f);
        }
        void OnDisable() { if (Climber != null) { var cc = Climber.GetComponent<CharacterController>(); var m = Climber.GetComponent<EnemyMotor>(); if (cc != null) cc.enabled = true; if (m != null) m.enabled = true; Climber = null; } }
    }
}
