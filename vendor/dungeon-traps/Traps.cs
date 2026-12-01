using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Formulas;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.MagicAndEffects;
using DaggerfallWorkshop.Game.MagicAndEffects.MagicEffects;
using DaggerfallWorkshop.Utility;

namespace DungeonTraps
{
    /// <summary>
    /// A pressure plate on the dungeon floor. Anyone alive stepping on it (the player or an enemy) sets it off; it fires
    /// again only after it is free and stepped on anew. The trap hurts whoever it catches, player or enemy.
    /// </summary>
    public abstract class Trap : MonoBehaviour
    {
        public const float PlateSize = 1.6f;
        const float PollInterval = 0.1f;
        /// <summary>Trap visuals: out of every raycast DFU and this mod make against the dungeon.</summary>
        public const int VisualLayer = 2; // Ignore Raycast

        /// <summary>The Default layer holds the dungeon's models.</summary>
        public const int GeometryMask = 1;
        static int entityMask;
        public static int EntityMask
        {
            get
            {
                if (entityMask == 0)
                    entityMask = LayerMask.GetMask("Player", "Enemies");
                return entityMask;
            }
        }

        public abstract TrapKind Kind { get; }
        /// <summary>Width of the square that sets the trap off.</summary>
        public virtual float Size { get { return PlateSize; } }
        /// <summary>Times set off since the dungeon was entered.</summary>
        public int Fired;
        /// <summary>Hits dealt since the dungeon was entered, and the last one ("name -N").</summary>
        public int Hits;
        public string LastHit = "";
        public bool Busy { get; private set; }
        /// <summary>Noticed by the player (always, with Hidden traps off); a hidden trigger is invisible until then.</summary>
        public bool Detected { get; private set; }
        /// <summary>Made safe in steal mode; stays inert until the dungeon is entered again.</summary>
        public bool Disarmed { get; private set; }
        /// <summary>The player already rolled to notice it on this approach (DungeonTrapsMod).</summary>
        public bool RolledNear;
        public string LastInteraction = "";
        /// <summary>What sets the trap off (plate, holes, vent, glyph, wire): hidden until noticed.</summary>
        protected readonly List<Renderer> TriggerRenderers = new List<Renderer>();
        protected Collider Handle;
        /// <summary>False for traps nobody can miss (blades).</summary>
        public virtual bool Hideable { get { return true; } }
        public virtual string TriggerName { get { return "pressure plate"; } }
        public virtual string Description { get { return "A flagstone sits a little loose in the floor."; } }
        /// <summary>The skill a steal-mode disarm rolls against.</summary>
        public virtual DFCareer.Skills DisarmSkill { get { return DFCareer.Skills.Lockpicking; } }

        protected DaggerfallAudioSource audioSource;
        System.Random rng;
        bool occupied;
        bool polled;
        float nextPoll;
        static readonly Collider[] overlaps = new Collider[16];
        readonly List<DaggerfallEntityBehaviour> found = new List<DaggerfallEntityBehaviour>();

        /// <summary>Lays the plate at this object's position (the floor), textured like the floor but darker.</summary>
        protected void SetupPlate(int seed, Material floorMaterial)
        {
            Init(seed);
            GameObject plate = MakeVisual(PrimitiveType.Cube, "Plate", floorMaterial, new Color(0.62f, 0.6f, 0.56f));
            plate.transform.localPosition = new Vector3(0f, 0.015f, 0f);
            plate.transform.localScale = new Vector3(PlateSize, 0.03f, PlateSize);
            TriggerRenderers.Add(plate.GetComponent<Renderer>());
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(Size, 0.2f, Size));
        }

        /// <summary>A click target for DFU's activation ray, which hits triggers on the visual layer (the mod's raycasts do not).</summary>
        protected void AddHandle(Vector3 localCenter, Vector3 size)
        {
            gameObject.layer = VisualLayer;
            BoxCollider box = gameObject.AddComponent<BoxCollider>();
            box.isTrigger = true;
            box.center = localCenter;
            box.size = size;
            Handle = box;
            gameObject.AddComponent<TrapHandle>().Owner = this;
        }

        /// <summary>Last step of every Setup: hidden or shown per the Hidden traps setting.</summary>
        protected void FinishSetup()
        {
            Detected = !Hideable || !DungeonTrapsMod.HiddenTraps;
            ShowTrigger(Detected);
        }

        protected virtual void ShowTrigger(bool visible)
        {
            foreach (Renderer r in TriggerRenderers)
                if (r != null)
                    r.enabled = visible;
            if (Handle != null)
                Handle.enabled = visible;
        }

        /// <summary>The player notices the trap (or it goes off): its trigger shows and can be clicked.</summary>
        public void Reveal()
        {
            if (Detected)
                return;
            Detected = true;
            ShowTrigger(true);
        }

        public void DisarmTrap()
        {
            Disarmed = true;
            OnDisarmed();
        }

        protected virtual void OnDisarmed() { }

        /// <summary>
        /// The player activating a noticed trigger: grab sets it off, steal tries to disarm it (roll: d100 against
        /// DisarmSkill; 96-100 sets it off), info and talk describe it. Returns the message shown, or null.
        /// </summary>
        public virtual string Interact(PlayerActivateModes mode, int roll)
        {
            if (!Detected || Disarmed || Busy)
                return null;
            string message;
            if (mode == PlayerActivateModes.Grab)
            {
                message = "You press the " + TriggerName + ".";
                FireNow();
            }
            else if (mode == PlayerActivateModes.Steal)
            {
                PlayerEntity player = GameManager.Instance.PlayerEntity;
                int skill = player.Skills.GetLiveSkillValue(DisarmSkill);
                player.TallySkill(DisarmSkill, 1);
                DisarmResult result = TrapRules.Disarm(skill, roll);
                if (result == DisarmResult.Disarmed)
                {
                    message = "You disarm the " + TriggerName + ".";
                    DisarmTrap();
                }
                else if (result == DisarmResult.Triggered)
                {
                    message = "You fumble and set off the " + TriggerName + "!";
                    FireNow();
                }
                else
                {
                    message = "You cannot disarm the " + TriggerName + ".";
                }
            }
            else
            {
                message = Description;
            }
            LastInteraction = message;
            DaggerfallUI.AddHUDText(message);
            return message;
        }

        protected void Init(int seed)
        {
            rng = new System.Random(seed);
            audioSource = gameObject.AddComponent<DaggerfallAudioSource>();
        }

        /// <summary>
        /// A primitive child on the visual layer with a tinted copy of the material; solid ones keep their collider
        /// (players and enemies collide with the visual layer, the mod's and DFU's raycasts ignore it).
        /// </summary>
        protected GameObject MakeVisual(PrimitiveType type, string name, Material material, Color tint, bool solid = false)
        {
            GameObject go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.layer = VisualLayer;
            if (!solid)
                Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(transform, false);
            go.GetComponent<MeshRenderer>().sharedMaterial = Tinted(material, tint);
            return go;
        }

        protected static Material Tinted(Material source, Color tint)
        {
            Material m = source != null ? new Material(source) : new Material(Shader.Find("Standard"));
            if (m.HasProperty("_Color"))
                m.color = tint;
            return m;
        }

        protected virtual void Update()
        {
            if (Disarmed || Time.time < nextPoll)
                return;
            nextPoll = Time.time + PollInterval;
            // Up to 0.7 m above the plate: walkers and low flyers, not levitators.
            Vector3 center = transform.position + Vector3.up * 0.35f, half = new Vector3(Size / 2, 0.35f, Size / 2);
            List<DaggerfallEntityBehaviour> on = FindLiving(center, half);
            // A Physical Items item put or thrown onto the plate presses it like a foot.
            bool item = PhysicalItems.AnyIn(center, half, transform.rotation);
            bool now = on.Count > 0 || item;
            // Whoever already stands here when the trap appears (a monster spawned on its marker) must step off first.
            if (now && !occupied && !Busy && polled && (item || SetsOff(on)))
                StartCoroutine(Run());
            occupied = now;
            polled = true;
        }

        /// <summary>Sets the trap off now unless it is still busy (self-test and console).</summary>
        public void FireNow()
        {
            if (!Busy)
                StartCoroutine(Run());
        }

        IEnumerator Run()
        {
            Busy = true;
            Fired++;
            Reveal(); // a sprung trap is no secret
            audioSource.PlayOneShot(SoundClips.ActivateLockUnlock, 1f, 0.8f);
            yield return StartCoroutine(Fire());
            Busy = false;
        }

        protected abstract IEnumerator Fire();

        /// <summary>
        /// Whether these, newly on the trigger, set it off: the player always; followers per FollowersTrigger; monsters
        /// per EnemyTriggers. Occupancy still counts everyone, so one that stepped on unnoticed must step off first.
        /// </summary>
        protected bool SetsOff(List<DaggerfallEntityBehaviour> on)
        {
            GameObject player = GameManager.Instance.PlayerObject;
            foreach (DaggerfallEntityBehaviour e in on)
                if (e == GameManager.Instance.PlayerEntityBehaviour ||
                    (IsFollower(e) ? DungeonTrapsMod.FollowersTrigger : player != null &&
                        TrapRules.EnemySetsOff(DungeonTrapsMod.EnemyTriggers, Vector3.Distance(transform.position, player.transform.position))))
                    return true;
            return false;
        }

        /// <summary>On the player's side: DFU's ally team, used by summons, charm and follower mods.</summary>
        public static bool IsFollower(DaggerfallEntityBehaviour e)
        {
            return e != GameManager.Instance.PlayerEntityBehaviour && e.Entity != null && e.Entity.Team == MobileTeams.PlayerAlly;
        }

        /// <summary>Whether traps may harm this one: the player always; followers and monsters per their settings.</summary>
        public static bool Harms(DaggerfallEntityBehaviour e)
        {
            if (e == GameManager.Instance.PlayerEntityBehaviour)
                return true;
            return IsFollower(e) ? DungeonTrapsMod.FollowersHurt : DungeonTrapsMod.EnemiesHurt;
        }

        /// <summary>Living players and enemies whose colliders touch the box.</summary>
        protected List<DaggerfallEntityBehaviour> FindLiving(Vector3 center, Vector3 halfExtents)
        {
            return FindLiving(center, halfExtents, transform.rotation);
        }

        protected List<DaggerfallEntityBehaviour> FindLiving(Vector3 center, Vector3 halfExtents, Quaternion rotation)
        {
            found.Clear();
            int n = Physics.OverlapBoxNonAlloc(center, halfExtents, overlaps, rotation, EntityMask, QueryTriggerInteraction.Ignore);
            for (int i = 0; i < n; i++)
            {
                DaggerfallEntityBehaviour e = overlaps[i].GetComponentInParent<DaggerfallEntityBehaviour>();
                if (e != null && e.Entity != null && e.Entity.CurrentHealth > 0 && !found.Contains(e))
                    found.Add(e);
            }
            return found;
        }

        /// <summary>Health damage to a player or enemy, with blood on enemies. No attacker: nobody turns hostile.</summary>
        public void Hurt(DaggerfallEntityBehaviour target, Vector3 at)
        {
            Hurt(target, at, 100);
        }

        /// <summary>Fire: the hit scaled by the target's saving throw against fire (resistance, immunity, racial traits).</summary>
        public void Burn(DaggerfallEntityBehaviour target, Vector3 at)
        {
            if (!Harms(target))
                return;
            int percent = FormulaHelper.SavingThrow(DFCareer.Elements.Fire, DFCareer.EffectFlags.Fire, target.Entity, 0);
            if (percent <= 0)
            {
                Hits++;
                LastHit = target.name + " resisted fire";
                return;
            }
            Hurt(target, at, percent);
        }

        void Hurt(DaggerfallEntityBehaviour target, Vector3 at, int percent)
        {
            if (!Harms(target))
                return;
            int amount = Mathf.Max(1, TrapRules.Damage(Kind, GameManager.Instance.PlayerEntity.Level, DungeonTrapsMod.DamagePercent, rng) * percent / 100);
            int before = target.Entity.CurrentHealth;
            target.DamageHealthFromSource((DaggerfallEntityBehaviour)null, amount, true, at);
            Hits++;
            LastHit = target.name + " -" + amount;
            if (target.Entity.CurrentHealth >= before)
                return; // no harm done (god mode): no grunt, no flash
            if (target == GameManager.Instance.PlayerEntityBehaviour)
            {
                // As an opponent's blow: a thud, a grunt and a red flash.
                GameManager.Instance.PlayerObject.SendMessage("PlayWeaponHitSound", SendMessageOptions.DontRequireReceiver);
                PlayPainVoice(amount);
                DungeonTrapsMod.Instance.Flash((float)amount / Mathf.Max(1, GameManager.Instance.PlayerEntity.MaxHealth));
            }
            else
            {
                EnemyReacts(target, amount);
            }
        }

        /// <summary>
        /// What an arrow, a target spell or a thrown Physical Items item can strike to set this trap off (trip wires,
        /// room trap levers), in world space; false if nothing (plates are too heavy for a shot).
        /// </summary>
        public virtual bool ShotTarget(out Bounds bounds)
        {
            bounds = new Bounds();
            return false;
        }

        /// <summary>Struck by a shot or a thrown item (ShotTracker).</summary>
        public virtual void Shot(bool byPlayer) { }

        /// <summary>World bounds of a wire: its middle, its length along dir, its thickness.</summary>
        protected static Bounds BoxAlong(Vector3 middle, Vector3 dir, float length, float thickness)
        {
            Bounds b = new Bounds(middle, Vector3.one * thickness);
            b.Encapsulate(middle + dir.normalized * (length / 2f));
            b.Encapsulate(middle - dir.normalized * (length / 2f));
            return b;
        }

        /// <summary>After an arrow or dart of this trap hit someone (darts poison).</summary>
        public virtual void OnArrowHit(DaggerfallEntityBehaviour target) { }

        /// <summary>Held entities and when each hold ends (bear traps, nets).</summary>
        static readonly Dictionary<DaggerfallEntityBehaviour, float> holds = new Dictionary<DaggerfallEntityBehaviour, float>();

        /// <summary>
        /// Holds someone in place for a few seconds (DFU's paralysis flag: no moving or attacking; the player can still
        /// look around). DFU clears the flag at the start of each entity's effect Update and lets live effects set it
        /// again; Release sets it again every frame after Update, so the movement of the next physics steps sees it.
        /// shortcut: the player's weapon reads it in Update and may still swing; a custom DFU effect would close that.
        /// </summary>
        public void Hold(DaggerfallEntityBehaviour target, float seconds)
        {
            if (target == null || target.Entity == null || !Harms(target))
                return;
            float until = Time.time + seconds, old;
            if (holds.TryGetValue(target, out old) && old >= until)
                return;
            bool fresh = !holds.ContainsKey(target);
            holds[target] = until;
            target.Entity.IsParalyzed = true;
            if (fresh)
                DungeonTrapsMod.Instance.StartCoroutine(Release(target));
        }

        public static bool IsHeld(DaggerfallEntityBehaviour target)
        {
            return target != null && holds.ContainsKey(target);
        }

        static IEnumerator Release(DaggerfallEntityBehaviour target)
        {
            float until;
            while (target != null && target.Entity != null && holds.TryGetValue(target, out until) && Time.time < until)
            {
                target.Entity.IsParalyzed = true;
                yield return null;
            }
            holds.Remove(target);
            if (target == null || target.Entity == null)
                yield break;
            EntityEffectManager effects = target.GetComponent<EntityEffectManager>();
            if (effects == null || effects.FindIncumbentEffect<Paralyze>() == null)
                target.Entity.IsParalyzed = false;
        }

        /// <summary>Times a poison got through (gas, darts; self-test).</summary>
        public static int Poisonings;

        /// <summary>
        /// DFU's poisoning (FormulaHelper.InflictPoison) without its classic quirk that spares anyone of level 1:
        /// immunity, racial immunity, a saving throw against poison, then the poison itself. True if it took.
        /// </summary>
        public bool Poison(DaggerfallEntityBehaviour target, Poisons poison, bool skipSave)
        {
            if (!Harms(target))
                return false;
            DaggerfallEntity entity = target.Entity;
            EntityEffectManager effects = target.GetComponent<EntityEffectManager>();
            if (effects == null || entity.Career.Poison == DFCareer.Tolerance.Immune)
                return false;
            PlayerEntity player = entity as PlayerEntity;
            if (player != null && (player.GetLiveRaceTemplate().ImmunityFlags & DFCareer.EffectFlags.Poison) == DFCareer.EffectFlags.Poison)
                return false;
            if (!skipSave && FormulaHelper.SavingThrow(DFCareer.Elements.DiseaseOrPoison, DFCareer.EffectFlags.Poison, entity, 0) == 0)
                return false; // resisted
            effects.AssignBundle(effects.CreatePoison(poison), AssignBundleFlags.BypassSavingThrows);
            Poisonings++;
            return true;
        }

        /// <summary>Breaths of gas taken, and those that got through saving throws (self-test).</summary>
        public int Breaths, Poisoned;
        const float CloudRadius = 2.2f, CloudSeconds = 6f;

        /// <summary>A cloud of GasVentTrap.Gases[gas] round center for a few seconds; everyone in it breathes it once.</summary>
        protected IEnumerator GasCloud(Vector3 center, int gas)
        {
            HashSet<DaggerfallEntityBehaviour> breathed = new HashSet<DaggerfallEntityBehaviour>();
            float nextPuff = 0f, nextBreath = 0f;
            for (float t = 0f; t < CloudSeconds; t += Time.deltaTime)
            {
                if (t >= nextPuff && t < CloudSeconds - 1.5f)
                {
                    DustPuff.Spawn(transform, center + Vector3.up * 0.6f, GasVentTrap.Colors[gas], 4, 1.4f, 0.8f, 2.6f, 2.4f, 0.5f, 0.55f);
                    nextPuff = t + 0.35f;
                }
                if (t >= nextBreath)
                {
                    nextBreath = t + 0.3f;
                    foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                        FindLiving(center + Vector3.up, new Vector3(CloudRadius, 1f, CloudRadius), Quaternion.identity)))
                    {
                        if (breathed.Add(e))
                            Breathe(e, gas);
                    }
                }
                yield return null;
            }
        }

        void Breathe(DaggerfallEntityBehaviour target, int gas)
        {
            if (!Harms(target))
                return;
            bool isPlayer = target == GameManager.Instance.PlayerEntityBehaviour;
            Breaths++;
            if (isPlayer)
                DaggerfallUI.AddHUDText("You breathe in " + GasVentTrap.GasNames[gas] + "!");
            if (!Poison(target, GasVentTrap.Gases[gas], GasVentTrap.TestNoSave))
                return;
            Poisoned++;
            Hits++;
            LastHit = target.name + " " + GasVentTrap.GasNames[gas];
            if (isPlayer)
                PlayPainVoice(1);
            else
                EnemyReacts(target, 1);
        }

        /// <summary>Enemies grunted or growled at a trap hit (self-test).</summary>
        public static int EnemyGrunts;

        /// <summary>
        /// An enemy hit by a trap sounds as when the player hits it: a thud, then a pain voice from people (DFU's
        /// combat voices) or the creature's own growl from monsters, which have no pain voice. Always, not DFU's 40%.
        /// </summary>
        protected static void EnemyReacts(DaggerfallEntityBehaviour target, int amount)
        {
            EnemySounds sounds = target.GetComponent<EnemySounds>();
            if (sounds == null)
                return;
            sounds.PlayHitSound(null);
            if (target.EntityType == EntityTypes.EnemyClass)
            {
                MobileUnit unit = target.GetComponentInChildren<MobileUnit>();
                if (!DaggerfallUnity.Settings.CombatVoices || unit == null)
                    return;
                Genders gender = unit.Enemy.Gender == MobileGender.Male || unit.Enemy.ID == (int)MobileTypes.Knight_CityWatch ? Genders.Male : Genders.Female;
                sounds.PlayCombatVoice(gender, false, amount >= target.Entity.MaxHealth / 4);
                EnemyGrunts++;
            }
            else
            {
                DaggerfallAudioSource voice = target.GetComponent<DaggerfallAudioSource>();
                if (voice == null)
                    return;
                voice.PlayOneShot((int)sounds.BarkSound, 1f, 1f);
                EnemyGrunts++;
            }
        }

        /// <summary>
        /// The player's pain grunt, as when an enemy lands a hit (DFU plays it on 40% of enemy hits; a trap always
        /// gets one). Silent in forms that suppress combat voices.
        /// </summary>
        /// <summary>Pain grunts played since the game started (self-test).</summary>
        public static int PainVoices;

        protected static void PlayPainVoice(int amount)
        {
            PlayerEntity player = GameManager.Instance.PlayerEntity;
            RacialOverrideEffect racialOverride = GameManager.Instance.PlayerEffectManager.GetRacialOverrideEffect();
            DaggerfallAudioSource voice = GameManager.Instance.PlayerObject.GetComponent<DaggerfallAudioSource>();
            if (voice == null || (racialOverride != null && racialOverride.SuppressOptionalCombatVoices))
                return;
            SoundClips sound = DaggerfallEntity.GetRaceGenderPainSound(player.Race, player.Gender, amount >= player.MaxHealth / 4);
            float pitch = voice.AudioSource.pitch;
            voice.AudioSource.pitch = pitch + Random.Range(0f, 0.3f);
            voice.PlayOneShot((int)sound, 0, 1f);
            voice.AudioSource.pitch = pitch;
            PainVoices++;
        }
    }

    /// <summary>Iron spikes shoot up out of black holes in the floor a moment after the click, then sink back.</summary>
    public class SpikeTrap : Trap
    {
        const float Height = 0.75f;
        const float Warning = 0.4f;
        Transform spikes;
        MeshRenderer spikesRenderer;

        public override TrapKind Kind { get { return TrapKind.Spikes; } }

        public void Setup(int seed)
        {
            Init(seed);
            GameObject holes = new GameObject("Holes");
            holes.layer = VisualLayer;
            holes.transform.SetParent(transform, false);
            holes.transform.localPosition = new Vector3(0f, 0.004f, 0f);
            holes.AddComponent<MeshFilter>().sharedMesh = HoleMesh();
            MeshRenderer holeRenderer = holes.AddComponent<MeshRenderer>();
            holeRenderer.sharedMaterial = HoleMaterial();
            TriggerRenderers.Add(holeRenderer);
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(Size, 0.2f, Size));
            GameObject go = new GameObject("Spikes");
            go.layer = VisualLayer;
            go.transform.SetParent(transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = SpikeMesh();
            spikesRenderer = go.AddComponent<MeshRenderer>();
            spikesRenderer.sharedMaterial = Tinted(null, new Color(0.42f, 0.42f, 0.45f));
            spikesRenderer.enabled = false;
            spikes = go.transform;
            spikes.localPosition = new Vector3(0f, -Height, 0f);
            FinishSetup();
        }

        public override string TriggerName { get { return "spike trap"; } }
        public override string Description { get { return "Small round holes pock the floor here."; } }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(Warning);
            spikesRenderer.enabled = true;
            audioSource.PlayOneShot(SoundClips.Parry1, 1f, 1f);
            yield return StartCoroutine(Move(-Height, 0f, 0.08f));
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(transform.position + Vector3.up * 0.6f, new Vector3(PlateSize / 2, 0.6f, PlateSize / 2))))
                Hurt(e, e.transform.position);
            yield return new WaitForSeconds(1.2f);
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 0.6f);
            yield return StartCoroutine(Move(0f, -Height, 0.5f));
            spikesRenderer.enabled = false;
            yield return new WaitForSeconds(1.5f);
        }

        IEnumerator Move(float from, float to, float seconds)
        {
            for (float t = 0f; t < seconds; t += Time.deltaTime)
            {
                spikes.localPosition = new Vector3(0f, Mathf.Lerp(from, to, t / seconds), 0f);
                yield return null;
            }
            spikes.localPosition = new Vector3(0f, to, 0f);
        }

        const int Rows = 4;
        const float Spacing = 0.36f;

        /// <summary>Pure black that dungeon lights do not brighten: unlit if the game has the shader, else lit without shine.</summary>
        static Material HoleMaterial()
        {
            Shader unlit = Shader.Find("Unlit/Color");
            if (unlit != null)
            {
                Material m = new Material(unlit);
                m.color = Color.black;
                return m;
            }
            Material lit = Tinted(null, Color.black);
            lit.SetFloat("_Glossiness", 0f);
            lit.SetFloat("_Metallic", 0f);
            lit.SetFloat("_SpecularHighlights", 0f);
            lit.SetFloat("_GlossyReflections", 0f);
            lit.EnableKeyword("_SPECULARHIGHLIGHTS_OFF");
            lit.EnableKeyword("_GLOSSYREFLECTIONS_OFF");
            return lit;
        }

        /// <summary>A round hole, facing up, under each spike.</summary>
        static Mesh HoleMesh()
        {
            const float radius = 0.095f;
            const int segments = 16;
            List<Vector3> v = new List<Vector3>();
            List<int> tris = new List<int>();
            for (int x = 0; x < Rows; x++)
            {
                for (int z = 0; z < Rows; z++)
                {
                    Vector3 c = new Vector3((x - (Rows - 1) / 2f) * Spacing, 0f, (z - (Rows - 1) / 2f) * Spacing);
                    int center = v.Count;
                    v.Add(c);
                    for (int k = 0; k < segments; k++)
                    {
                        float a = 2f * Mathf.PI * k / segments;
                        v.Add(c + new Vector3(Mathf.Cos(a) * radius, 0f, Mathf.Sin(a) * radius));
                    }
                    for (int k = 0; k < segments; k++)
                    {
                        // Clockwise seen from above, so the disc faces up.
                        tris.Add(center); tris.Add(center + 1 + (k + 1) % segments); tris.Add(center + 1 + k);
                    }
                }
            }
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsSpikeHoles";
            mesh.SetVertices(v);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        /// <summary>A 4 x 4 bed of flat-shaded four-sided spikes, bases at y = 0.</summary>
        static Mesh SpikeMesh()
        {
            const int n = Rows;
            const float spacing = Spacing, half = 0.07f;
            List<Vector3> v = new List<Vector3>();
            List<int> tris = new List<int>();
            for (int x = 0; x < n; x++)
            {
                for (int z = 0; z < n; z++)
                {
                    Vector3 c = new Vector3((x - (n - 1) / 2f) * spacing, 0f, (z - (n - 1) / 2f) * spacing);
                    Vector3 tip = c + Vector3.up * Height;
                    Vector3[] b =
                    {
                        c + new Vector3(-half, 0f, -half), c + new Vector3(-half, 0f, half),
                        c + new Vector3(half, 0f, half), c + new Vector3(half, 0f, -half),
                    };
                    for (int s = 0; s < 4; s++)
                    {
                        tris.Add(v.Count); tris.Add(v.Count + 1); tris.Add(v.Count + 2);
                        v.Add(b[s]); v.Add(tip); v.Add(b[(s + 1) % 4]);
                    }
                }
            }
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsSpikes";
            mesh.SetVertices(v);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }
    }

    /// <summary>A slot in a nearby wall shoots an arrow across the plate at chest height.</summary>
    public class ArrowTrap : Trap
    {
        public const float ShotHeight = 1.1f;
        public Vector3 Launch;
        public Vector3 Direction;

        public override TrapKind Kind { get { return TrapKind.Arrows; } }

        /// <summary>wallPoint: where the wall was hit at ShotHeight; direction: from the wall across the plate.</summary>
        public void Setup(int seed, Material floorMaterial, Vector3 wallPoint, Vector3 direction)
        {
            SetupPlate(seed, floorMaterial);
            Direction = direction.normalized;
            Launch = wallPoint + Direction * 0.3f;
            GameObject slot = MakeVisual(PrimitiveType.Cube, "ArrowSlot", null, new Color(0.05f, 0.05f, 0.05f));
            slot.transform.position = wallPoint + Direction * 0.01f;
            slot.transform.rotation = Quaternion.LookRotation(Direction);
            slot.transform.localScale = new Vector3(0.3f, 0.08f, 0.03f);
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(0.15f);
            audioSource.PlayClipAtPoint(SoundClips.ArrowShoot, Launch, 1f);
            TrapArrow.Shoot(this, Launch, Direction);
            yield return new WaitForSeconds(1.5f);
        }
    }

    /// <summary>An arrow from an arrow trap: hurts the first player or enemy in its way, sticks in walls.</summary>
    public class TrapArrow : MonoBehaviour
    {
        const float Speed = 22f;
        const float Radius = 0.08f;
        const float Range = 30f;
        Trap owner;
        Vector3 direction;
        float travelled;
        bool stopped;

        public static TrapArrow Shoot(Trap owner, Vector3 from, Vector3 direction, float scale = 1f)
        {
            GameObject go = new GameObject("TrapArrow");
            go.layer = Trap.VisualLayer;
            go.transform.SetParent(owner.transform.parent, true);
            go.transform.position = from;
            go.transform.rotation = Quaternion.LookRotation(direction);
            GameObject model = GameObjectHelper.CreateDaggerfallMeshGameObject(99800, go.transform, false, null, true);
            model.layer = Trap.VisualLayer;
            model.transform.localPosition = Vector3.zero;
            model.transform.localRotation = Quaternion.identity;
            model.transform.localScale = Vector3.one * scale;
            TrapArrow arrow = go.AddComponent<TrapArrow>();
            arrow.owner = owner;
            arrow.direction = direction.normalized;
            return arrow;
        }

        void Update()
        {
            if (stopped)
                return;
            float step = Speed * Time.deltaTime;
            RaycastHit hit;
            if (Physics.SphereCast(transform.position, Radius, direction, out hit, step, Trap.GeometryMask | Trap.EntityMask, QueryTriggerInteraction.Ignore))
            {
                DaggerfallEntityBehaviour target = hit.collider.GetComponentInParent<DaggerfallEntityBehaviour>();
                if (target != null && target.Entity != null && target.Entity.CurrentHealth > 0 && owner != null)
                {
                    owner.Hurt(target, hit.point);
                    owner.OnArrowHit(target);
                    DaggerfallUI.Instance.DaggerfallAudioSource.PlayClipAtPoint(SoundClips.ArrowHit, hit.point, 1f);
                    Destroy(gameObject);
                    return;
                }
                // Wall, door or corpse: the arrow sticks there for a while.
                transform.position = hit.point - direction * 0.3f;
                stopped = true;
                DaggerfallUI.Instance.DaggerfallAudioSource.PlayClipAtPoint(SoundClips.ArrowHit, hit.point, 0.5f);
                Destroy(gameObject, 4f);
                return;
            }
            transform.position += direction * step;
            travelled += step;
            if (travelled > Range)
                Destroy(gameObject);
        }
    }
}
