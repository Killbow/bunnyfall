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
    public class CombinationState
    {
        public int[] Positions;
        public bool Solved;
    }
    [Serializable]
    public class ChargeState
    {
        public bool Initialized;
        public int Remaining;
    }
    [Serializable]
    public class LockState
    {
        public bool Locked;
    }

    // 0.7.0 Build-inspired helpers (Duke 3D split doors, multiswitches, touchplates, locked activators, secrets)
    // plus collapsing floors, statue puzzles and fountains. All are composed from existing saved records.
    public partial class DungeonSession
    {
        readonly List<DungeonCombination> combinations = new List<DungeonCombination>();
        readonly List<DungeonFountain> fountains = new List<DungeonFountain>();
        readonly List<DungeonCollapse> collapses = new List<DungeonCollapse>();
        readonly List<DungeonTrigger> secrets = new List<DungeonTrigger>();
        public int SecretsFound { get { return secrets.FindAll(s => s != null && s.Used).Count; } }
        public int SecretsTotal { get { return secrets.Count; } }
        public event Action<int, int> SecretFound;

        void RebindBuild()
        {
            foreach (var combination in combinations) if (combination != null) combination.Restore(Record(combination.Id));
            foreach (var fountain in fountains) if (fountain != null) fountain.Restore(Record(fountain.Id));
            foreach (var collapse in collapses) if (collapse != null) collapse.Refresh();
            RebindBallistas();
        }
        GameObject Child(string id) { var go = new GameObject(id); go.transform.SetParent(transform, false); return go; }
        static void NeedsCollider(GameObject owner, string what)
        {
            if (owner == null || owner.GetComponent<Collider>() == null) throw new ArgumentException(what + " needs its own collider for native Activate.");
        }

        // Several leaves share one saved 0..1 motion; offsets are parent-local. Closing reverses while an actor is in the doorway.
        public DungeonMover AddSplitDoor(string id, Transform[] leaves, Vector3[] openOffsets, float metresPerSecond, float hold, bool autoReturn = true)
        {
            if (leaves == null || openOffsets == null || leaves.Length == 0 || leaves.Length > 16 || leaves.Length != openOffsets.Length || leaves[0] == null)
                throw new ArgumentException("A split door needs 1-16 leaves with one open offset each.");
            Transform space = leaves[0].parent; float longest = 0;
            var closed = new Vector3[leaves.Length]; var doorway = new Bounds(); bool any = false;
            for (int i = 0; i < leaves.Length; i++)
            {
                Vector3 o = openOffsets[i];
                if (leaves[i] == null || leaves[i].parent != space || !DungeonMotion.Finite(o.x) || !DungeonMotion.Finite(o.y) || !DungeonMotion.Finite(o.z))
                    throw new ArgumentException("Split door leaves need one shared parent and finite offsets.");
                longest = Mathf.Max(longest, o.magnitude); closed[i] = leaves[i].localPosition;
                foreach (var c in leaves[i].GetComponentsInChildren<Collider>())
                    foreach (var corner in Corners(c.bounds))
                    {
                        Vector3 p = space != null ? space.InverseTransformPoint(corner) : corner;
                        if (any) doorway.Encapsulate(p); else { doorway = new Bounds(p, Vector3.zero); any = true; }
                    }
            }
            if (!any || longest <= 0 || !DungeonMotion.Finite(metresPerSecond) || metresPerSecond <= 0)
                throw new ArgumentException("A split door needs solid leaves, a nonzero offset and positive speed.");
            DungeonMover mover = null;
            Func<bool> occupied = () =>
            {
                if (mover == null || mover.Motion.State.Value <= 0) return false; // closed doors skip the overlap query
                Vector3 centre = space != null ? space.TransformPoint(doorway.center) : doorway.center;
                Vector3 scale = space != null ? space.lossyScale : Vector3.one;
                Vector3 half = Vector3.Scale(doorway.extents, new Vector3(Mathf.Abs(scale.x), Mathf.Abs(scale.y), Mathf.Abs(scale.z))) - Vector3.one * 0.02f;
                foreach (var c in Physics.OverlapBox(centre, Vector3.Max(half, Vector3.one * 0.01f), space != null ? space.rotation : Quaternion.identity, ~0, QueryTriggerInteraction.Ignore))
                    if (c is CharacterController) return true;
                return false;
            };
            mover = AddMover(id, 0, 1, metresPerSecond / longest, hold, autoReturn, v =>
            {
                for (int i = 0; i < leaves.Length; i++) if (leaves[i] != null) leaves[i].localPosition = closed[i] + openOffsets[i] * v;
                Physics.SyncTransforms();
            }, occupied);
            return mover;
        }
        static IEnumerable<Vector3> Corners(Bounds b)
        {
            for (int i = 0; i < 8; i++)
                yield return b.center + Vector3.Scale(b.extents, new Vector3((i & 1) == 0 ? -1 : 1, (i & 2) == 0 ? -1 : 1, (i & 4) == 0 ? -1 : 1));
        }

        // Duke-style multiswitch: each Activate advances one dial; matching every dial solves once and freezes the dials.
        public DungeonCombination AddCombination(string id, GameObject[] dials, int positions, int[] solution, Action solved, Action<int, int> turned = null, int[] start = null)
        {
            if (dials == null || dials.Length == 0 || dials.Length > 16) throw new ArgumentException("A combination needs 1-16 dials.");
            foreach (var dial in dials) NeedsCollider(dial, "A combination dial");
            if (combinations.Exists(c => c != null && c.Id == id)) throw new ArgumentException("Duplicate combination ID: " + id);
            var go = Child(id); var combination = go.AddComponent<DungeonCombination>();
            try { combination.Configure(id, dials.Length, positions, solution, start, solved, turned, Record(id)); }
            catch { go.SetActive(false); Destroy(go); throw; }
            for (int i = 0; i < dials.Length; i++)
            {
                int dial = i;
                combination.Dials.Add(AddTrigger(dials[i], id + "/dial" + i, false, () => combination.Turn(dial), () => !combination.IsSolved));
            }
            combinations.Add(combination); return combination;
        }

        // Each statue yaws by 360/facings per Activate (smoothly); the combination is solved when all face their targets.
        public DungeonCombination AddStatuePuzzle(string id, Transform[] statues, int facings, int[] solution, Action solved, int[] start = null)
        {
            if (statues == null || Array.Exists(statues, s => s == null)) throw new ArgumentException("A statue puzzle needs statues.");
            var turners = new DungeonStatueTurner[statues.Length];
            for (int i = 0; i < statues.Length; i++) turners[i] = statues[i].gameObject.GetComponent<DungeonStatueTurner>() ?? statues[i].gameObject.AddComponent<DungeonStatueTurner>();
            DungeonCombination combination = null;
            try
            {
                combination = AddCombination(id, Array.ConvertAll(statues, s => s.gameObject), facings, solution, solved,
                    (dial, position) =>
                    {
                        bool restoring = combination == null || combination.Restoring;
                        turners[dial].Face(position * 360f / facings, restoring);
                        if (restoring) return;
                        // 0.9.11 (owner): every interactive piece answers with a sound; a statue grinds round on its base.
                        var source = statues[dial].GetComponent<DaggerfallWorkshop.DaggerfallAudioSource>();
                        if (source == null) source = statues[dial].gameObject.AddComponent<DaggerfallWorkshop.DaggerfallAudioSource>();
                        source.PlayOneShot(DaggerfallWorkshop.SoundClips.ActivateGrind);
                    }, start);
            }
            catch { foreach (var t in turners) Destroy(t); throw; }
            return combination;
        }

        // Standing on the plate (native grounding over its colliders) fires the action; the plate itself is not activatable.
        public DungeonTrigger AddTouchplate(GameObject plate, string id, bool once, Action action, Func<bool> condition = null)
        {
            if (plate == null || plate.GetComponentInChildren<Collider>() == null) throw new ArgumentException("A touchplate needs solid plate geometry.");
            var go = Child(id); var trigger = AddTrigger(go, id, once, action, condition);
            go.AddComponent<DungeonTouchplate>().Configure(plate.transform, trigger);
            return trigger;
        }

        // Duke's locked activator: refused until Unlock(); lock state is saved. A message shows on refusal.
        public DungeonTrigger AddLockedTrigger(GameObject owner, string id, bool once, Action action, string lockedMessage = "It is locked.", Func<bool> condition = null)
        {
            var trigger = AddTrigger(owner, id, once, action, condition);
            trigger.LockedByDefault = true; trigger.RefusedMessage = lockedMessage;
            return trigger;
        }

        // A one-use touchplate counted by SecretsFound/SecretsTotal; {0} and {1} format found and total.
        public DungeonTrigger AddSecret(GameObject floor, string id, string message = "You found a secret place! ({0} of {1})")
        {
            var trigger = AddTouchplate(floor, id, true, () =>
            {
                int found = SecretsFound + 1; // this trigger's Used flag is set after its action returns
                if (!string.IsNullOrEmpty(message) && DaggerfallUI.Instance != null) DaggerfallUI.AddHUDText(string.Format(message, found, SecretsTotal));
                if (SecretFound != null) SecretFound(found, SecretsTotal);
            });
            secrets.Add(trigger); return trigger;
        }

        // Stepping on the floor arms a saved delay; at expiry the floor's geometry is hidden (saved) and visual pieces fall.
        public DungeonCollapse AddCollapsingFloor(string id, GameObject floor, float seconds)
        {
            if (floor == null || floor.GetComponentInChildren<Collider>() == null) throw new ArgumentException("A collapsing floor needs solid geometry.");
            if (!DungeonMotion.Finite(seconds) || seconds <= 0) throw new ArgumentException("A collapsing floor needs a positive delay.");
            if (collapses.Exists(c => c != null && c.Id == id)) throw new ArgumentException("Duplicate collapsing floor ID: " + id);
            var go = Child(id); var collapse = go.AddComponent<DungeonCollapse>();
            collapse.Configure(id, floor);
            collapse.Fallen = AddTrigger(go, id, true, collapse.Fall);
            collapse.Delay = AddDelay(id + "/delay", seconds, () => collapse.Fallen.TryActivate());
            collapse.Plate = AddTouchplate(floor, id + "/plate", true, () => collapse.Delay.StartCountdown());
            collapse.Refresh(); collapses.Add(collapse); return collapse;
        }

        // Activate heals the player; positive saved charges, none spent at full health.
        public DungeonFountain AddFountain(GameObject basin, string id, int charges, int healPerUse)
        {
            NeedsCollider(basin, "A fountain");
            if (charges <= 0 || healPerUse <= 0) throw new ArgumentException("A fountain needs positive charges and healing.");
            if (fountains.Exists(f => f != null && f.Id == id)) throw new ArgumentException("Duplicate fountain ID: " + id);
            var go = Child(id); var fountain = go.AddComponent<DungeonFountain>();
            try { fountain.Configure(id, charges, healPerUse, Record(id)); }
            catch { go.SetActive(false); Destroy(go); throw; }
            fountain.Trigger = AddTrigger(basin, id, false, fountain.Drink);
            fountains.Add(fountain); return fountain;
        }
    }

    public class DungeonCombination : MonoBehaviour
    {
        public string Id { get; private set; }
        public CombinationState State { get; private set; }
        public int Positions { get; private set; }
        public bool IsSolved { get { return State.Solved; } }
        public readonly List<DungeonTrigger> Dials = new List<DungeonTrigger>();
        internal bool Restoring { get; private set; }
        int[] solution, start;
        Action solved;
        Action<int, int> turned;
        internal void Configure(string id, int dials, int positions, int[] answer, int[] initial, Action onSolved, Action<int, int> onTurned, DungeonRecord record)
        {
            if (positions < 2 || positions > 360 || onSolved == null || answer == null || answer.Length != dials || (initial != null && initial.Length != dials))
                throw new ArgumentException("A combination needs 2-360 positions, a solved action and one solution entry per dial.");
            initial = initial ?? new int[dials];
            foreach (int p in answer) if (p < 0 || p >= positions) throw new ArgumentException("Combination solution is out of range.");
            foreach (int p in initial) if (p < 0 || p >= positions) throw new ArgumentException("Combination start is out of range.");
            if (Matches(initial, answer)) throw new ArgumentException("A combination must not start solved.");
            Id = id; Positions = positions; solution = (int[])answer.Clone(); start = (int[])initial.Clone(); solved = onSolved; turned = onTurned;
            Restore(record);
        }
        static bool Matches(int[] a, int[] b) { for (int i = 0; i < a.Length; i++) if (a[i] != b[i]) return false; return true; }
        internal void Restore(DungeonRecord record)
        {
            var state = record.Combination ?? new CombinationState { Positions = (int[])start.Clone() };
            if (state.Positions == null || state.Positions.Length != solution.Length || Array.Exists(state.Positions, p => p < 0 || p >= Positions) ||
                state.Solved != Matches(state.Positions, solution))
                throw new ArgumentException("Saved combination is outside its configured range.");
            State = state; record.Combination = state;
            Restoring = true;
            try { if (turned != null) for (int i = 0; i < state.Positions.Length; i++) turned(i, state.Positions[i]); }
            finally { Restoring = false; }
        }
        public bool Turn(int dial)
        {
            if (dial < 0 || dial >= State.Positions.Length) throw new ArgumentOutOfRangeException("dial");
            if (State.Solved) return false;
            State.Positions[dial] = (State.Positions[dial] + 1) % Positions;
            if (turned != null) turned(dial, State.Positions[dial]);
            if (Matches(State.Positions, solution)) { State.Solved = true; solved(); }
            return true;
        }
    }

    // Visual yaw for a puzzle statue; always turns forward, snaps when restored.
    public class DungeonStatueTurner : MonoBehaviour
    {
        public float DegreesPerSecond = 180;
        Quaternion authored; float shown, target; bool ready;
        public float Target { get { return target; } }
        public float Shown { get { return shown; } }
        internal void Face(float degrees, bool snap)
        {
            if (!ready) { authored = transform.localRotation; ready = true; }
            if (snap) { shown = target = degrees; Apply(); return; }
            target += Mathf.Repeat(degrees - target, 360);
        }
        void Update()
        {
            if (!ready || shown == target || GameManager.IsGamePaused) return;
            Advance(Time.deltaTime);
        }
        public void Advance(float seconds) { shown = Mathf.MoveTowards(shown, target, DegreesPerSecond * seconds); Apply(); }
        void Apply() { transform.localRotation = authored * Quaternion.AngleAxis(shown, Vector3.up); Physics.SyncTransforms(); }
    }

    // Polls whether the grounded native player stands on the plate's colliders; fires on each step on.
    public class DungeonTouchplate : MonoBehaviour
    {
        Transform plate; DungeonTrigger trigger; bool standing, primed;
        public bool PlayerOnPlate { get { return standing; } }
        internal void Configure(Transform geometry, DungeonTrigger owner) { plate = geometry; trigger = owner; }
        void Update()
        {
            if (plate == null || GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress)) return;
            Poll();
        }
        public void Poll()
        {
            bool now = Standing();
            if (now && !standing && primed) { LastActor = on; trigger.TryActivate(); }
            standing = now; primed = true; // the first poll after creation only observes, so a load onto a plate does not fire
        }
        // Forts 1.0.5 (owner): enemies set plates off too (collapsing walks, plate traps); Forts' "Enemies set off traps" setting.
        public static bool EnemiesTrigger = true;
        // Who set the last plate off (the player's or an enemy's entity), for a trap that hurts whoever trod on it.
        public static DaggerfallEntityBehaviour LastActor { get; private set; }
        public bool PlayerOnly;   // a puzzle plate (a seal, a lock) answers to the player alone
        DaggerfallEntityBehaviour on;
        bool Standing()
        {
            on = null;
            if (!GameManager.HasInstance || !plate.gameObject.activeInHierarchy) return false;
            var body = GameManager.Instance.PlayerController;
            if (body != null && body.enabled && GameManager.Instance.PlayerMotor.IsGrounded && On(body)) { on = GameManager.Instance.PlayerEntityBehaviour; return true; }
            if (!EnemiesTrigger || PlayerOnly) return false;
            foreach (var enemy in ActiveGameObjectDatabase.GetActiveEnemyObjects())
            {
                if (enemy == null || (enemy.transform.position - plate.position).sqrMagnitude > 100) continue;   // only those within 10 m
                var controller = enemy.GetComponent<CharacterController>();
                var entity = enemy.GetComponent<DaggerfallEntityBehaviour>();
                if (controller != null && controller.enabled && (entity == null || entity.Entity == null || entity.Entity.CurrentHealth > 0) && On(controller)) { on = entity; return true; }
            }
            return false;
        }
        bool On(CharacterController body)
        {
            float radius = body.radius * 0.9f; Vector3 centre = body.bounds.center;
            foreach (var hit in Physics.SphereCastAll(centre, radius, Vector3.down, body.bounds.extents.y - radius + 0.3f, ~0, QueryTriggerInteraction.Ignore))
                if (hit.collider.transform == plate || hit.collider.transform.IsChildOf(plate)) return true;
            return false;
        }
    }

    public class DungeonCollapse : MonoBehaviour
    {
        public string Id { get; private set; }
        public GameObject Floor { get; private set; }
        public DungeonTrigger Fallen { get; internal set; }
        public DungeonTrigger Plate { get; internal set; }
        public DungeonDelay Delay { get; internal set; }
        public bool Collapsed { get { return Fallen != null && Fallen.Used; } }
        public event Action Collapsing;
        Vector3 rest;
        internal void Configure(string id, GameObject floor) { Id = id; Floor = floor; rest = floor.transform.localPosition; }
        internal void Refresh() { Floor.transform.localPosition = rest; Floor.SetActive(!Collapsed); Physics.SyncTransforms(); }
        void Update()
        {
            if (Floor == null || Delay == null || GameManager.IsGamePaused) return;
            // Visual warning tremble while the countdown runs.
            Floor.transform.localPosition = Delay.State.Running ? rest + UnityEngine.Random.insideUnitSphere * 0.03f : rest;
        }
        internal void Fall()
        {
            Floor.transform.localPosition = rest;
            foreach (var r in Floor.GetComponentsInChildren<MeshRenderer>())
            {
                var filter = r.GetComponent<MeshFilter>(); if (filter == null || filter.sharedMesh == null) continue;
                var piece = new GameObject("falling " + r.name);
                piece.transform.SetPositionAndRotation(r.transform.position, r.transform.rotation); piece.transform.localScale = r.transform.lossyScale;
                piece.AddComponent<MeshFilter>().sharedMesh = filter.sharedMesh; piece.AddComponent<MeshRenderer>().sharedMaterials = r.sharedMaterials;
                piece.AddComponent<Rigidbody>().angularVelocity = UnityEngine.Random.insideUnitSphere * 2; // no collider: visual only
                Destroy(piece, 4);
            }
            Floor.SetActive(false); Physics.SyncTransforms();
            if (Collapsing != null) Collapsing();
        }
    }

    public class DungeonFountain : MonoBehaviour
    {
        public string Id { get; private set; }
        public ChargeState State { get; private set; }
        public int Remaining { get { return State.Remaining; } }
        public DungeonTrigger Trigger { get; internal set; }
        public string DrinkMessage = "You drink from the fountain and feel refreshed.";
        public string FullMessage = "You are not thirsty.";
        public string DryMessage = "The fountain is dry.";
        public event Action Dried;
        int charges, heal;
        internal void Configure(string id, int uses, int amount, DungeonRecord record) { Id = id; charges = uses; heal = amount; Restore(record); }
        internal void Restore(DungeonRecord record)
        {
            var state = record.Charges;
            if (state == null || !state.Initialized) state = new ChargeState { Initialized = true, Remaining = charges };
            if (state.Remaining < 0 || state.Remaining > charges) throw new ArgumentException("Saved fountain charges are outside their configured range.");
            State = state; record.Charges = state;
        }
        static void Say(string text) { if (!string.IsNullOrEmpty(text) && DaggerfallUI.Instance != null) DaggerfallUI.AddHUDText(text); }
        internal void Drink()
        {
            var player = GameManager.Instance.PlayerEntity;
            if (State.Remaining == 0) { Say(DryMessage); return; }
            if (player.CurrentHealth >= player.MaxHealth) { Say(FullMessage); return; }
            player.IncreaseHealth(heal); State.Remaining--;
            Say(DrinkMessage);
            if (State.Remaining == 0 && Dried != null) Dried();
        }
    }
}
