using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Game.Utility;

namespace DungeonSystems
{
    [Serializable]
    public class DungeonRecord
    {
        public string Id;
        public MotionState Motion;
        public DelayState Delay;
        public BreakableState Breakable;
        public CombinationState Combination;
        public ChargeState Charges;
        public LockState Lock;
        public BallistaState Ballista;
        public bool Used;
    }
    [Serializable]
    public class DungeonSessionData
    {
        public string Id;
        public List<DungeonRecord> Records = new List<DungeonRecord>();
    }
    [Serializable]
    public class DungeonSystemsSaveData
    {
        public int Version = 1;
        public DungeonSystemsDemo.DungeonDemoSave Demo;
        public List<DungeonSessionData> Sessions = new List<DungeonSessionData>();
    }

    public class DungeonSystemsMod : MonoBehaviour, IHasModSaveData
    {
        public static DungeonSystemsMod Instance;
        DungeonSystemsSaveData data = new DungeonSystemsSaveData();
        readonly List<DungeonSession> live = new List<DungeonSession>();
        internal static Mod ModAssets; // bundled assets such as the glass shatter sound
        public const string Guid = "3f838d87-9610-46b0-bc96-bd492e27939e";

        [Invoke(StateManager.StateTypes.Start, -20)]
        public static void Init(InitParams args)
        {
            Instance = new GameObject("Dungeon Systems").AddComponent<DungeonSystemsMod>();
            DontDestroyOnLoad(Instance.gameObject);
            args.Mod.SaveDataInterface = Instance; ModAssets = args.Mod;
            args.Mod.LoadSettingsCallback = (settings, change) =>
            {
                DungeonArt.SetResolution(settings.GetValue<int>("Textures", "Resolution") == 1);
                DungeonArt.AnimateBanners = settings.GetValue<bool>("Textures", "AnimateBanners");
                DungeonLadder.SnapChance = settings.GetValue<int>("Ladders", "SnapChance");
            };
            args.Mod.LoadSettings();
            StartGameBehaviour.OnNewGame += Instance.Reset;
            SaveLoadManager.OnStartLoad += save => Instance.Reset();
            DungeonSystemsDemo.DungeonDemoMod.Init(args.Mod);
            DungeonSystemsSelfTest.TryStart(Instance);
            args.Mod.IsReady = true;
            Debug.Log("[DungeonSystems] Ready; optional vanilla demo; no WAD dependency.");
        }
        void Reset() { data = new DungeonSystemsSaveData(); live.RemoveAll(s => s == null); }
        public DungeonSession Open(GameObject owner, string id)
        {
            if (owner == null || string.IsNullOrWhiteSpace(id) || id.Length > 200) throw new ArgumentException("A dungeon session needs an owner and a stable namespaced ID.");
            var session = owner.AddComponent<DungeonSession>();
            session.Configure(id, SessionData(id)); live.Add(session); return session;
        }
        DungeonSessionData SessionData(string id)
        {
            var value = data.Sessions.Find(s => s.Id == id);
            if (value == null)
            {
                if (data.Sessions.Count >= 512) throw new InvalidOperationException("Dungeon Systems session limit reached.");
                value = new DungeonSessionData { Id = id }; data.Sessions.Add(value);
            }
            return value;
        }
        public Type SaveDataType { get { return typeof(DungeonSystemsSaveData); } }
        public object NewSaveData() { return new DungeonSystemsSaveData(); }
        public object GetSaveData() { if(DungeonSystemsDemo.DungeonDemoMod.Instance != null) data.Demo = (DungeonSystemsDemo.DungeonDemoSave)DungeonSystemsDemo.DungeonDemoMod.Instance.GetSaveData(); foreach (var session in live.ToArray()) if (session != null) session.CaptureAttacks(); return data; }
        public void RestoreSaveData(object saved)
        {
            var restored = saved as DungeonSystemsSaveData;
            if (restored == null || restored.Version != 1 || restored.Sessions == null || restored.Sessions.Count > 512) throw new ArgumentException("Unsupported Dungeon Systems save data.");
            var ids = new HashSet<string>();
            foreach (var session in restored.Sessions)
            {
                if (session == null || string.IsNullOrWhiteSpace(session.Id) || !ids.Add(session.Id) || session.Records == null || session.Records.Count > 4096)
                    throw new ArgumentException("Invalid saved dungeon session.");
                var records = new HashSet<string>();
                foreach (var record in session.Records)
                    if (record == null || string.IsNullOrWhiteSpace(record.Id) || !records.Add(record.Id)) throw new ArgumentException("Invalid saved dungeon record.");
            }
            if(DungeonSystemsDemo.DungeonDemoMod.Instance != null) DungeonSystemsDemo.DungeonDemoMod.Instance.RestoreSaveData(restored.Demo ?? new DungeonSystemsDemo.DungeonDemoSave());
            data = restored; live.RemoveAll(s => s == null);
            foreach (var session in live) session.Rebind(SessionData(session.Id));
        }
    }

    public partial class DungeonSession : MonoBehaviour
    {
        public string Id { get; private set; }
        DungeonSessionData data;
        readonly List<DungeonMover> movers = new List<DungeonMover>();
        readonly List<DungeonTrigger> triggers = new List<DungeonTrigger>();
        readonly List<DungeonDelay> delays = new List<DungeonDelay>();
        readonly List<DungeonPlatform> platforms = new List<DungeonPlatform>();
        readonly List<DungeonBreakable> breakables = new List<DungeonBreakable>();
        readonly List<DungeonAttackRelay> attacks = new List<DungeonAttackRelay>();
        internal void Configure(string id, DungeonSessionData saved) { Id = id; data = saved; }
        internal DungeonRecord Record(string id)
        {
            if (string.IsNullOrWhiteSpace(id) || id.Length > 120) throw new ArgumentException("A mechanism needs a stable ID.");
            var record = data.Records.Find(r => r.Id == id);
            if (record == null)
            {
                if (data.Records.Count >= 4096) throw new InvalidOperationException("Dungeon mechanism limit reached.");
                record = new DungeonRecord { Id = id }; data.Records.Add(record);
            }
            return record;
        }
        internal void Rebind(DungeonSessionData saved)
        {
            data = saved;
            foreach (var mover in movers) if (mover != null) mover.Restore(Record(mover.Id));
            foreach (var trigger in triggers) if (trigger != null) trigger.Restore(Record(trigger.Id));
            foreach (var delay in delays) if (delay != null) delay.Restore(Record(delay.Id));
            foreach (var platform in platforms) if (platform != null) platform.Restore(Record(platform.Id));
            foreach (var broken in breakables) if (broken != null) broken.Restore(Record(broken.Id));
            foreach (var attack in attacks) if (attack != null) attack.DiscardPending();
            RebindBuild();
        }
        internal void CaptureAttacks() { foreach (var attack in attacks.ToArray()) if (attack != null) attack.Flush(); }
        public DungeonTrigger AddAttackTrigger(GameObject owner, string id, bool once, Action action, Func<bool> condition = null)
        {
            DungeonAttackRelay.Validate(owner);
            if (owner.GetComponent<IPlayerActivable>() != null) throw new ArgumentException("Attack trigger needs an owner without another Activate handler.");
            var trigger = AddTrigger(owner,id,once,action,condition);
            var relay = owner.AddComponent<DungeonAttackRelay>(); relay.Configure(() => { trigger.ByAttack = true; try { trigger.TryActivate(); } finally { trigger.ByAttack = false; } }); attacks.Add(relay);
            return trigger;
        }
        public DungeonBreakable AddBreakable(GameObject intact, string id, int durability)
        {
            DungeonAttackRelay.Validate(intact);
            if (durability <= 0) throw new ArgumentException("Breakable durability must be positive.");
            if (breakables.Exists(b => b != null && b.Id == id)) throw new ArgumentException("Duplicate breakable ID: " + id);
            var record = Record(id); var go = new GameObject(id); go.transform.SetParent(transform,false);
            var broken = go.AddComponent<DungeonBreakable>();
            try { broken.Configure(id,intact,durability,record); }
            catch { go.SetActive(false); Destroy(go); throw; }
            var relay = intact.AddComponent<DungeonAttackRelay>(); relay.Configure(() => broken.Damage()); attacks.Add(relay);
            breakables.Add(broken); return broken;
        }
        public DungeonPlatform AddPlatform(string id, Transform geometry, Vector3 displacement, float speed)
        {
            DungeonPlatform.Validate(geometry, displacement, speed);
            if (platforms.Exists(p => p != null && p.Id == id)) throw new ArgumentException("Duplicate platform ID: " + id);
            var record = Record(id);
            var go = new GameObject(id); go.transform.SetParent(transform, false);
            var platform = go.AddComponent<DungeonPlatform>();
            try { platform.Configure(id, geometry, displacement, speed, record); }
            catch { go.SetActive(false); Destroy(go); throw; }
            platforms.Add(platform); return platform;
        }
        // Yaw about the group's own origin (world up); degrees sign sets direction. Same box/rider rules as AddPlatform.
        public DungeonPlatform AddRotatingPlatform(string id, Transform geometry, float degrees, float speed)
        {
            DungeonPlatform.ValidateYaw(geometry, degrees, speed);
            if (platforms.Exists(p => p != null && p.Id == id)) throw new ArgumentException("Duplicate platform ID: " + id);
            var record = Record(id);
            var go = new GameObject(id); go.transform.SetParent(transform, false);
            var platform = go.AddComponent<DungeonPlatform>();
            try { platform.ConfigureYaw(id, geometry, degrees, speed, record); }
            catch { go.SetActive(false); Destroy(go); throw; }
            platforms.Add(platform); return platform;
        }
        public DungeonDelay AddDelay(string id, float seconds, Action action)
        {
            if (!DungeonMotion.Finite(seconds) || seconds <= 0 || action == null)
                throw new ArgumentException("A delay needs positive finite seconds and an action.");
            if (delays.Exists(d => d != null && d.Id == id)) throw new ArgumentException("Duplicate delay ID: " + id);
            var record = Record(id);
            var go = new GameObject(id); go.transform.SetParent(transform, false);
            var delay = go.AddComponent<DungeonDelay>();
            try { delay.Configure(id, seconds, record, action); }
            catch { go.SetActive(false); Destroy(go); throw; }
            delays.Add(delay); return delay;
        }
        public DungeonMover AddMover(string id, float start, float end, float speed, float hold, bool autoReturn, Action<float> apply, Func<bool> blocked = null, bool initiallyAtEnd = false)
        {
            if (movers.Exists(m => m.Id == id)) throw new ArgumentException("Duplicate mover ID: " + id);
            var go = new GameObject(id); go.transform.SetParent(transform, false);
            var mover = go.AddComponent<DungeonMover>(); mover.Configure(id, start, end, speed, hold, autoReturn, Record(id), apply, blocked, initiallyAtEnd);
            movers.Add(mover); return mover;
        }
        public DungeonTrigger AddTrigger(GameObject owner, string id, bool once, Action action, Func<bool> condition = null)
        {
            if (triggers.Exists(t => t.Id == id)) throw new ArgumentException("Duplicate trigger ID: " + id);
            var trigger = owner.AddComponent<DungeonTrigger>(); trigger.Configure(id, once, Record(id), action, condition);
            triggers.Add(trigger); return trigger;
        }
    }

    public class DungeonMover : MonoBehaviour
    {
        public string Id { get; private set; }
        public DungeonMotion Motion { get; private set; }
        public event Action Started;
        public event Action Stopped;
        Action<float> apply;
        Func<bool> blocked;
        internal void Configure(string id, float start, float end, float speed, float hold, bool autoReturn, DungeonRecord record, Action<float> callback, Func<bool> obstruction, bool initiallyAtEnd)
        {
            if (callback == null) throw new ArgumentNullException("callback");
            Id = id; apply = callback; blocked = obstruction;
            Motion = new DungeonMotion(start, end, speed, hold, autoReturn, record.Motion, initiallyAtEnd);
            record.Motion = Motion.State; apply(Motion.State.Value);
        }
        internal void Restore(DungeonRecord record) { Motion.Restore(record.Motion); record.Motion = Motion.State; apply(Motion.State.Value); }
        public void Open() { Motion.Open(); if (Started != null) Started(); }
        public void MoveTo(float target, float speed) { Motion.MoveTo(target, speed); if (Started != null) Started(); }
        public void OpenPermanently() { Motion.OpenPermanently(); if (Started != null) Started(); }
        public void Toggle() { Motion.Toggle(); if (Started != null) Started(); }
        void Update()
        {
            if (GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress)) return;
            Advance(Time.deltaTime);
        }
        public void Advance(float seconds)
        {
            bool moving = Motion.State.Moving;
            float target = Motion.State.Target;
            if (Motion.Step(seconds, blocked != null && blocked())) apply(Motion.State.Value);
            if (Started != null && ((!moving && Motion.State.Moving) || (Motion.ReverseOnBlockedOutbound && moving && target != Motion.State.Target))) Started();
            if (moving && !Motion.State.Moving && Stopped != null) Stopped();
        }
    }

    public class DungeonTrigger : MonoBehaviour, IPlayerActivable
    {
        public string Id { get; private set; }
        public bool Used { get { return record.Used; } }
        public bool OnPlayerEnter;
        // 0.9.21: true while an attack trigger runs from a blow or missile (false for a use click), so one trigger can tell them apart.
        public bool ByAttack { get; internal set; }
        // 0.7.0: saved lock (Duke's locked activator) and refusal feedback; defaults keep older triggers unchanged.
        public bool Locked { get { return record.Lock != null ? record.Lock.Locked : LockedByDefault; } }
        public bool LockedByDefault { get; internal set; }
        public string RefusedMessage;
        public event Action Refused;
        public void Lock() { record.Lock = new LockState { Locked = true }; }
        public void Unlock() { record.Lock = new LockState { Locked = false }; }
        bool once;
        DungeonRecord record;
        Action action;
        Func<bool> condition;
        internal void Configure(string id, bool oneUse, DungeonRecord state, Action callback, Func<bool> predicate)
        {
            if (callback == null) throw new ArgumentNullException("callback");
            Id = id; once = oneUse; record = state; action = callback; condition = predicate;
        }
        internal void Restore(DungeonRecord state) { record = state; }
        public bool TryActivate()
        {
            if (!enabled || (once && record.Used)) return false;
            if (Locked || (condition != null && !condition()))
            {
                if (Refused != null) Refused();
                if (!string.IsNullOrEmpty(RefusedMessage) && DaggerfallUI.Instance != null) DaggerfallUI.AddHUDText(RefusedMessage);
                return false;
            }
            action(); record.Used = true; return true;
        }
        public void Activate(RaycastHit hit) { TryActivate(); }
        void OnTriggerEnter(Collider other)
        {
            if (OnPlayerEnter && GameManager.HasInstance && other.GetComponentInParent<PlayerEnterExit>() == GameManager.Instance.PlayerEnterExit) TryActivate();
        }
    }

    public class DungeonHazard : MonoBehaviour
    {
        Func<bool> exposed;
        Action damage;
        float interval, elapsed;
        public void Configure(float seconds, Func<bool> exposure, Action onDamage)
        {
            if (!DungeonMotion.Finite(seconds) || seconds <= 0 || exposure == null || onDamage == null) throw new ArgumentException("A hazard needs a positive interval, exposure check and damage callback.");
            interval = seconds; exposed = exposure; damage = onDamage;
        }
        void Update()
        {
            if (damage != null && !GameManager.IsGamePaused && !SaveLoadManager.Instance.LoadInProgress) Advance(Time.deltaTime);
        }
        public void Advance(float seconds)
        {
            if (!DungeonMotion.Finite(seconds) || seconds < 0) throw new ArgumentException("Invalid hazard delta time.");
            if (!exposed()) { elapsed = 0; return; }
            elapsed += seconds;
            if (elapsed >= interval) { elapsed %= interval; damage(); }
        }
    }
}
