using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    [Serializable]
    public class BallistaState
    {
        public bool Initialized, Unmanned;
        public float Yaw, Pitch;
    }

    public partial class DungeonSession
    {
        readonly List<DungeonBallista> ballistas = new List<DungeonBallista>();
        // A tripod bolt-thrower at localPosition on parent; its rest direction is parent-local yaw. Unmanned ones wait for the player.
        // arc is the total traverse in degrees around the rest direction; 360 turns all the way round.
        public DungeonBallista AddBallista(string id, Transform parent, Vector3 localPosition, float localYaw, bool manned, float arc = 120)
        {
            if (parent == null || !DungeonMotion.Finite(localYaw)) throw new ArgumentException("A ballista needs a parent and a finite yaw.");
            if (!(arc > 0 && arc <= 360)) throw new ArgumentException("A ballista arc must be above 0 and at most 360 degrees.");
            if (ballistas.Exists(b => b != null && b.Id == id)) throw new ArgumentException("Duplicate ballista ID: " + id);
            var root = new GameObject("Ballista " + id); root.transform.SetParent(parent, false);
            root.transform.localPosition = localPosition; root.transform.localRotation = Quaternion.Euler(0, localYaw, 0);
            var ballista = root.AddComponent<DungeonBallista>(); ballista.Arc = arc;
            try { ballista.Configure(id, Record(id), !manned); }
            catch { root.SetActive(false); Destroy(root); throw; }
            ballista.Use = AddTrigger(ballista.Stock, id + "/use", false, ballista.Mount, () => ballista.CanMount);
            ballista.Use.Refused += () => { if (ballista.CrewAlive && DaggerfallUI.Instance != null) DaggerfallUI.AddHUDText("The ballista is manned."); };
            ballistas.Add(ballista); return ballista;
        }
        void RebindBallistas() { foreach (var b in ballistas) if (b != null) b.Restore(Record(b.Id)); }
    }

    // Manned: the crew's ballista sweeps its arc, locks on to a visible player, telegraphs, fires a heavy bolt, reloads.
    // Unmanned (crew dead or never assigned): Activate mounts it; mouse look aims, attack fires, Use or Jump dismounts.
    // Mounting only freezes the motor, pins the player behind the stock and sheathes weapons. It never touches input or the cursor.
    public class DungeonBallista : MonoBehaviour
    {
        public int Damage = 15;
        public float BoltSpeed = 35, BoltGravity = 1.5f, Range = 60, Arc = 120, MinPitch = -35, MaxPitch = 15;
        public float TurnSpeed = 45, LockSeconds = 0.8f, ReloadSeconds = 3, SeatDistance = 2;
        public string Id { get; private set; }
        public BallistaState State { get; private set; }
        public DaggerfallEntityBehaviour Crew { get; private set; }
        public bool Mounted { get; private set; }
        public bool Loaded { get { return reload <= 0; } }
        public bool CrewAlive { get { return Crew != null && Crew.Entity != null && Crew.Entity.CurrentHealth > 0 && Crew.gameObject.activeInHierarchy; } }
        public bool CanMount { get { return State.Unmanned && !Mounted && Time.unscaledTime - dismountedAt > 0.4f && PlayerNear(SeatDistance + 1.5f); } }
        public event Action<DungeonProjectile> Fired;
        public event Action CrewLost;
        public DungeonTrigger Use { get; internal set; }
        public GameObject Stock { get; private set; }
        Transform head, cradle, nut, crank, muzzle; GameObject bolt; readonly Transform[] strings = new Transform[2]; readonly Vector3[] tips = new Vector3[2];
        DaggerfallAudioSource sound; float reload, locked, sweep, mountedAt, dismountedAt = -10; bool wasSheathed, creaked;
        const float NutLoaded = -0.55f, NutFired = 0.62f;

        internal void Configure(string id, DungeonRecord record, bool unmanned)
        {
            Id = id; BuildModel();
            var state = record.Ballista;
            if (state == null || !state.Initialized) record.Ballista = new BallistaState { Initialized = true, Unmanned = unmanned };
            Restore(record);
        }
        internal void Restore(DungeonRecord record)
        {
            var state = record.Ballista;
            if (state == null || !DungeonMotion.Finite(state.Yaw) || !DungeonMotion.Finite(state.Pitch) || Mathf.Abs(state.Yaw) > Arc / 2 + 0.01f || state.Pitch < MinPitch - 0.01f || state.Pitch > MaxPitch + 0.01f)
                throw new ArgumentException("Saved ballista aim is outside its configured arc.");
            State = state; Dismount(); reload = 0; locked = 0; ApplyPose(); SetNut(NutLoaded); bolt.SetActive(true);
        }
        public void SetCrew(DaggerfallEntityBehaviour crew) { if (!State.Unmanned) { Crew = crew; crewHealth = crew != null && crew.Entity != null ? crew.Entity.CurrentHealth : 0; } }
        // 0.9.1 (owner): a crewman wounded while the player stands close leaves the ballista and fights normally; a wound from
        // afar (arrows, spells) keeps him at the crank. The ballista is then free for the player.
        public float DisengageRange = 4;
        int crewHealth;
        public event Action CrewDisengaged;
        void CheckWound()
        {
            int health = Crew.Entity.CurrentHealth; bool wounded = health < crewHealth; crewHealth = health;
            if (!wounded || !PlayerNear(DisengageRange, Crew.transform.position)) return;
            Crew = null; State.Unmanned = true; locked = 0; creaked = false;
            if (CrewDisengaged != null) CrewDisengaged();
        }
        public void MarkUnmanned() { Crew = null; if (!State.Unmanned) { State.Unmanned = true; if (CrewLost != null) CrewLost(); } }

        void Update()
        {
            if (GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress) || !GameManager.HasInstance) return;
            float dt = Time.deltaTime;
            if (Mounted) PlayerControl(dt);
            else if (!State.Unmanned && Crew != null && !CrewAlive) MarkUnmanned();
            else if (CrewAlive) { CheckWound(); if (Crew != null) CrewControl(dt); }
            else TurnToward(0, 0, TurnSpeed * dt);
            Reload(dt);
        }
        void LateUpdate()
        {
            // The crew stays at the crank; native AI may still melee a player who comes adjacent.
            if (!Mounted && CrewAlive) Pin(Crew.GetComponent<CharacterController>(), false);
        }

        void CrewControl(float dt)
        {
            // A crew that is not hostile (a parley, a pacified crew) holds its fire and turns the bow back to rest (Forts 1.0.5).
            var motor = Crew.GetComponent<EnemyMotor>();
            if (motor != null && !motor.IsHostile) { locked = 0; TurnToward(0, 0, TurnSpeed * dt); return; }
            Vector3 target = GameManager.Instance.PlayerController.bounds.center; float yaw, pitch;
            if (GameManager.Instance.PlayerEntity.CurrentHealth > 0 && Visible(target, out yaw, out pitch))
            {
                bool onTarget = TurnToward(yaw, pitch, TurnSpeed * dt);
                if (onTarget && Loaded)
                {
                    if (!creaked) { Play((SoundClips)452, 0.8f); creaked = true; } // a creak warns before the shot
                    locked += dt;
                    if (locked >= LockSeconds) { Fire(Crew); locked = 0; creaked = false; }
                }
                else { locked = 0; creaked = false; }
            }
            else
            {
                locked = 0; creaked = false; sweep += dt;
                TurnToward(Mathf.Sin(sweep * 0.35f) * Arc / 3, 0, TurnSpeed * 0.35f * dt);
            }
        }
        bool Visible(Vector3 target, out float yaw, out float pitch)
        {
            Aim(target, out yaw, out pitch);
            if (Vector3.Distance(muzzle.position, target) > Range || Mathf.Abs(yaw) > Arc / 2 || pitch < MinPitch || pitch > MaxPitch) return false;
            Vector3 delta = target - muzzle.position; float nearest = float.MaxValue; Collider first = null;
            foreach (var hit in Physics.RaycastAll(muzzle.position, delta.normalized, delta.magnitude + 0.5f, ~0, QueryTriggerInteraction.Ignore))
            {
                if (hit.collider.transform.IsChildOf(transform) || (Crew != null && hit.collider.transform.IsChildOf(Crew.transform))) continue;
                if (hit.distance < nearest) { nearest = hit.distance; first = hit.collider; }
            }
            return first != null && first.transform.IsChildOf(GameManager.Instance.PlayerObject.transform);
        }
        // Root-local yaw and up-positive pitch from the cradle pivot to a point, raised to allow for bolt drop.
        void Aim(Vector3 target, out float yaw, out float pitch)
        {
            Vector3 local = transform.InverseTransformDirection(target - cradle.position);
            float flat = new Vector2(local.x, local.z).magnitude, time = flat / BoltSpeed;
            yaw = Mathf.Atan2(local.x, local.z) * Mathf.Rad2Deg;
            pitch = Mathf.Atan2(local.y + 0.5f * BoltGravity * time * time, flat) * Mathf.Rad2Deg;
        }
        bool FullCircle { get { return Arc >= 360; } }
        bool TurnToward(float yaw, float pitch, float step)
        {
            pitch = Mathf.Clamp(pitch, MinPitch, MaxPitch);
            if (FullCircle) State.Yaw = Mathf.DeltaAngle(0, Mathf.MoveTowardsAngle(State.Yaw, yaw, step));   // shortest way round, kept in -180..180
            else { yaw = Mathf.Clamp(yaw, -Arc / 2, Arc / 2); State.Yaw = Mathf.MoveTowards(State.Yaw, yaw, step); }
            State.Pitch = Mathf.MoveTowards(State.Pitch, pitch, step);
            ApplyPose();
            return Mathf.Abs(Mathf.DeltaAngle(State.Yaw, yaw)) < 1.5f && Mathf.Abs(State.Pitch - pitch) < 1.5f;
        }
        void ApplyPose() { head.localRotation = Quaternion.Euler(0, State.Yaw, 0); cradle.localRotation = Quaternion.Euler(-State.Pitch, 0, 0); }

        public DungeonProjectile Fire(DaggerfallEntityBehaviour source)
        {
            if (!Loaded) return null;
            var go = DungeonProjectile.Visual(bolt, PrimitiveType.Cube, Vector3.one, null); go.name = "ballista bolt";
            go.transform.SetPositionAndRotation(muzzle.position, cradle.rotation); go.transform.localScale = bolt.transform.lossyScale;
            var projectile = go.AddComponent<DungeonProjectile>();
            projectile.Configure(cradle.forward * BoltSpeed, BoltGravity, 0.1f, Damage, Range / BoltSpeed * 1.5f, 0, transform, source);
            projectile.AlignToVelocity = true; projectile.StrikesTargets = true;
            bolt.SetActive(false); reload = ReloadSeconds; SetNut(NutFired); Play(SoundClips.ArrowShoot, 1);
            if (Fired != null) Fired(projectile);
            return projectile;
        }
        void Reload(float dt)
        {
            if (reload <= 0) return;
            float before = reload; reload = Mathf.Max(0, reload - dt);
            SetNut(Mathf.Lerp(NutLoaded, NutFired, reload / ReloadSeconds));
            crank.localRotation = Quaternion.Euler(reload * 240, 0, 0);
            if (Mathf.FloorToInt(before) != Mathf.FloorToInt(reload)) Play(SoundClips.ActivateRatchet, 0.6f);
            if (reload == 0) bolt.SetActive(true);
        }

        // --- Player turret mode ---
        public void Mount()
        {
            if (!CanMount) return;
            var gm = GameManager.Instance; Mounted = true; locked = 0; mountedAt = Time.unscaledTime;
            wasSheathed = gm.WeaponManager.Sheathed; gm.WeaponManager.SheathWeapons();
            FacePlayer(State.Yaw, State.Pitch);
            Pin(gm.PlayerController, true);
            var input = InputManager.Instance;
            string attack = ControlLabel(input, InputManager.Actions.SwingWeapon, "Swing Weapon");
            string interact = ControlLabel(input, InputManager.Actions.ActivateCenterObject, "Activate Center Object");
            string jump = ControlLabel(input, InputManager.Actions.Jump, "Jump");
            DaggerfallUI.AddHUDText("Aim with the mouse. Fire with " + attack + ".", 5);
            DaggerfallUI.AddHUDText("Step away with " + interact + " or " + jump + ".", 5);
        }
        static string ControlLabel(InputManager input, InputManager.Actions action, string fallback)
        {
            var key = input.GetBinding(action);
            return key == KeyCode.None ? fallback : input.GetKeyString(key);
        }
        public void Dismount()
        {
            if (!Mounted) return;
            Mounted = false; dismountedAt = Time.unscaledTime;
            if (!GameManager.HasInstance) return;
            var gm = GameManager.Instance;
            if (!wasSheathed && gm.WeaponManager.Sheathed) gm.WeaponManager.Sheathed = false;
            gm.PlayerMotor.FreezeMotor = 0; gm.PlayerMotor.CancelMovement = true;
        }
        public DungeonProjectile FireFromPlayer() { return Mounted ? Fire(GameManager.Instance.PlayerEntityBehaviour) : null; }
        void PlayerControl(float dt)
        {
            var gm = GameManager.Instance; var input = InputManager.Instance;
            if (gm.PlayerEntity.CurrentHealth <= 0 || !State.Unmanned) { Dismount(); return; }
            if (input.ActionStarted(InputManager.Actions.Jump) || (input.ActionStarted(InputManager.Actions.ActivateCenterObject) && Time.unscaledTime - mountedAt > 0.3f)) { Dismount(); return; }
            gm.WeaponManager.Sheathed = true;
            Vector3 local = transform.InverseTransformDirection(gm.MainCamera.transform.forward);
            float yaw = Mathf.Atan2(local.x, local.z) * Mathf.Rad2Deg, pitch = Mathf.Asin(Mathf.Clamp(local.y, -1, 1)) * Mathf.Rad2Deg;
            float clampedYaw = FullCircle ? yaw : Mathf.Clamp(yaw, -Arc / 2, Arc / 2), clampedPitch = Mathf.Clamp(pitch, MinPitch, MaxPitch);
            if (clampedYaw != yaw || clampedPitch != pitch) FacePlayer(clampedYaw, clampedPitch);
            TurnToward(clampedYaw, clampedPitch, 240 * dt);
            Pin(gm.PlayerController, true);
            if (input.ActionStarted(InputManager.Actions.SwingWeapon)) FireFromPlayer();
        }
        // Root-local yaw and up-positive pitch to the camera. DFU's SetFacing(Vector3) passes the raw 0-360 Euler pitch, which
        // its clamp turns into straight down for any upward look, so pass yaw and a signed pitch instead.
        void FacePlayer(float yaw, float pitch)
        {
            Vector3 euler = Quaternion.LookRotation(transform.TransformDirection(Quaternion.Euler(-pitch, yaw, 0) * Vector3.forward)).eulerAngles;
            GameManager.Instance.PlayerMouseLook.SetFacing(euler.y, Mathf.DeltaAngle(0, euler.x));
        }
        void OnDisable() { Dismount(); }

        // Behind the stock, following the head's yaw; only horizontal, so a raised ballista keeps its crew on the deck.
        void Pin(CharacterController body, bool player)
        {
            if (body == null) return;
            Vector3 seat = transform.TransformPoint(Quaternion.Euler(0, State.Yaw, 0) * new Vector3(0, 0, -SeatDistance));
            Vector3 feet = new Vector3(body.bounds.center.x, body.bounds.min.y, body.bounds.center.z), delta = seat - feet; delta.y = 0; // height stays with the deck under the crew or player
            if (player) GameManager.Instance.PlayerMotor.FreezeMotor = 0.25f;
            if (delta.sqrMagnitude < 0.0004f) return;
            // An enabled CharacterController keeps its own position; teleport with it switched off.
            bool on = body.enabled; body.enabled = false; body.transform.position += delta; body.enabled = on;
            Physics.SyncTransforms();
        }
        // Why the crew does or does not see the player, for consumer tests and logs.
        public string Diagnose()
        {
            if (!GameManager.HasInstance) return "no game";
            Vector3 target = GameManager.Instance.PlayerController.bounds.center; float yaw, pitch; Aim(target, out yaw, out pitch);
            Vector3 delta = target - muzzle.position; string first = "nothing";
            float nearest = float.MaxValue;
            foreach (var hit in Physics.RaycastAll(muzzle.position, delta.normalized, delta.magnitude + 0.5f, ~0, QueryTriggerInteraction.Ignore))
                if (!hit.collider.transform.IsChildOf(transform) && !(Crew != null && hit.collider.transform.IsChildOf(Crew.transform)) && hit.distance < nearest) { nearest = hit.distance; first = hit.collider.name + "@" + hit.distance.ToString("0.0"); }
            var body = Crew != null ? Crew.GetComponent<CharacterController>() : null;
            Vector3 seat = transform.TransformPoint(Quaternion.Euler(0, State.Yaw, 0) * new Vector3(0, 0, -SeatDistance));
            return "range=" + delta.magnitude.ToString("0.0") + " aim=" + yaw.ToString("0") + "/" + pitch.ToString("0") + " first=" + first + " crewCC=" + (body != null) +
                (body != null ? " crewFeet=" + new Vector3(body.bounds.center.x, body.bounds.min.y, body.bounds.center.z) + " seat=" + seat + " ccEnabled=" + body.enabled : "");
        }
        bool PlayerNear(float metres) { return PlayerNear(metres, head.position); }
        bool PlayerNear(float metres, Vector3 from)
        {
            return GameManager.HasInstance && Vector3.Distance(GameManager.Instance.PlayerController.bounds.center, from) <= metres;
        }
        void Play(SoundClips clip, float volume) { if (sound != null) sound.PlayOneShot(clip, 1, volume); }

        // --- Model after the classical scorpion, about turret size: tripod, bearing and post; a head that yaws; a cradle that
        // pitches with the stock, ratchet, torsion frame, curved arms, string, slider, bolt and rear crank.
        static readonly Dictionary<string, Material> materials = new Dictionary<string, Material>();
        static Material Native(int archive, int record, Color tint)
        {
            string key = archive + "/" + record + "/" + tint; Material material;
            if (materials.TryGetValue(key, out material) && material != null) return material;
            material = new Material(Shader.Find("Daggerfall/Default"));
            var texture = DungeonArt.Vanilla(archive, record);
            if (texture != null) material.mainTexture = texture;
            material.color = tint;
            return materials[key] = material;
        }
        GameObject Part(string name, Transform parent, PrimitiveType shape, Vector3 position, Vector3 scale, Material material, bool solid = false)
        {
            var go = GameObject.CreatePrimitive(shape); go.name = name; go.transform.SetParent(parent, false);
            go.transform.localPosition = position; go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = material;
            if (!solid) { var c = go.GetComponent<Collider>(); c.enabled = false; Destroy(c); }
            return go;
        }
        void Beam(string name, Transform parent, Vector3 a, Vector3 b, float thickness, Material material)
        {
            Part(name, parent, PrimitiveType.Cube, (a + b) / 2, new Vector3(thickness, thickness, Vector3.Distance(a, b)), material).transform.localRotation = Quaternion.LookRotation(b - a);
        }
        void BuildModel()
        {
            Material wood = Native(171, 0, Color.white), dark = Native(171, 0, new Color(0.55f, 0.45f, 0.35f)), iron = Native(119, 0, Color.white), cord = Native(171, 0, new Color(0.35f, 0.3f, 0.22f));
            for (int i = 0; i < 3; i++)
            {
                Quaternion around = Quaternion.Euler(0, 180 + 120 * i, 0);
                Vector3 foot = around * new Vector3(0, 0.03f, 0.8f), knee = around * new Vector3(0, 0.12f, 0.45f);
                Beam("Tripod leg", transform, new Vector3(0, 0.45f, 0), foot, 0.09f, wood);
                Beam("Tripod brace", transform, knee, Quaternion.Euler(0, 120, 0) * knee, 0.05f, dark);
                Part("Tripod shoe", transform, PrimitiveType.Cube, foot, new Vector3(0.12f, 0.06f, 0.18f), iron).transform.localRotation = around;
            }
            Part("Bearing", transform, PrimitiveType.Cylinder, new Vector3(0, 0.45f, 0), new Vector3(0.36f, 0.06f, 0.36f), dark);
            Part("Post", transform, PrimitiveType.Cylinder, new Vector3(0, 0.72f, 0), new Vector3(0.18f, 0.3f, 0.18f), wood, true);
            head = new GameObject("Head").transform; head.SetParent(transform, false); head.localPosition = new Vector3(0, 1.02f, 0);
            Part("Pivot block", head, PrimitiveType.Cube, new Vector3(0, 0.12f, 0), new Vector3(0.3f, 0.26f, 0.3f), dark);
            cradle = new GameObject("Cradle").transform; cradle.SetParent(head, false); cradle.localPosition = new Vector3(0, 0.3f, 0);
            Stock = Part("Ballista stock", cradle, PrimitiveType.Cube, new Vector3(0, 0, -0.3f), new Vector3(0.18f, 0.12f, 2.4f), wood, true);
            for (int i = 0; i < 8; i++) Part("Ratchet tooth", cradle, PrimitiveType.Cube, new Vector3(0, 0.07f, -1.35f + 0.13f * i), new Vector3(0.12f, 0.03f, 0.05f), iron);
            Part("Torsion frame", cradle, PrimitiveType.Cube, new Vector3(0, 0.04f, 0.8f), new Vector3(0.9f, 0.3f, 0.2f), dark);
            for (int side = 0; side < 2; side++)
            {
                float s = side == 0 ? -1 : 1;
                Part("Torsion spring", cradle, PrimitiveType.Cylinder, new Vector3(0.3f * s, 0.04f, 0.8f), new Vector3(0.14f, 0.2f, 0.14f), cord);
                var points = new[] { new Vector3(0.38f * s, 0.04f, 0.86f), new Vector3(0.58f * s, 0.04f, 0.76f), new Vector3(0.74f * s, 0.04f, 0.56f), new Vector3(0.8f * s, 0.04f, 0.3f) };
                for (int i = 0; i + 1 < points.Length; i++) Beam("Bow arm", cradle, points[i], points[i + 1], 0.07f - 0.012f * i, wood);
                Part("Arm tip", cradle, PrimitiveType.Sphere, points[3], Vector3.one * 0.07f, iron);
                tips[side] = points[3];
                strings[side] = Part("Bowstring", cradle, PrimitiveType.Cube, Vector3.zero, Vector3.one * 0.015f, cord).transform;
            }
            nut = Part("Slider", cradle, PrimitiveType.Cube, Vector3.zero, new Vector3(0.16f, 0.08f, 0.12f), dark).transform;
            bolt = Part("Loaded bolt", cradle, PrimitiveType.Cube, Vector3.zero, new Vector3(0.035f, 0.035f, 1.25f), wood);
            Part("Bolt head", bolt.transform, PrimitiveType.Cube, new Vector3(0, 0, 0.53f), new Vector3(2.2f, 2.2f, 0.07f), iron);
            Part("Bolt fletching", bolt.transform, PrimitiveType.Cube, new Vector3(0, 0, -0.45f), new Vector3(4, 0.4f, 0.12f), cord);
            crank = new GameObject("Crank").transform; crank.SetParent(cradle, false); crank.localPosition = new Vector3(0, 0, -1.45f);
            Part("Crank axle", crank, PrimitiveType.Cylinder, Vector3.zero, new Vector3(0.04f, 0.16f, 0.04f), iron).transform.localRotation = Quaternion.Euler(0, 0, 90);
            foreach (float s in new[] { -1f, 1f }) Part("Crank handle", crank, PrimitiveType.Cube, new Vector3(0.16f * s, 0.06f * s, 0), new Vector3(0.03f, 0.13f, 0.03f), wood);
            muzzle = new GameObject("Muzzle").transform; muzzle.SetParent(cradle, false); muzzle.localPosition = new Vector3(0, 0.08f, 1.0f);
            gameObject.AddComponent<AudioSource>().spatialBlend = 1; sound = gameObject.AddComponent<DaggerfallAudioSource>();
        }
        void SetNut(float z)
        {
            nut.localPosition = new Vector3(0, 0.1f, z);
            bolt.transform.localPosition = new Vector3(0, 0.1f, z + 0.66f);
            for (int side = 0; side < 2; side++)
            {
                Vector3 a = tips[side], b = nut.localPosition;
                strings[side].localPosition = (a + b) / 2; strings[side].localRotation = Quaternion.LookRotation(b - a);
                strings[side].localScale = new Vector3(0.015f, 0.015f, Vector3.Distance(a, b));
            }
        }
    }
}
