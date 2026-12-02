using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Utility.AssetInjection;

namespace DungeonTraps
{
    /// <summary>
    /// The mimic: a custom DFU enemy (ID 2848, sprites in texture archive 2848, records 0-4 move, 5-9 bite, 10-14 hurt,
    /// 15-19 idle, 20 corpse). With Daggerfall Enemy Expansion enabled, DEX registers it from the mod's
    /// Mimic/DungeonTrapsMimic.mdb.csv and .cdb.csv (DEX reads those tables from every enabled mod), so DEX's own rules
    /// apply to it; without DEX the mod registers the same values itself. Keep both in step.
    /// </summary>
    public static class Mimic
    {
        /// <summary>Enemy ID and texture archive. Bit 7 clear: a monster, not a class (DaggerfallEntity.IsClassEnemyId).
        /// Clear of DEX's 256-290 and 1500-1708.</summary>
        public const int ID = 2848, Archive = 2848;
        public const int IdleRecord = 15, CorpseRecord = 20;
        /// <summary>The same sprites at three quarters and four times the resolution (MimicTextures setting); XML scale keeps the size.</summary>
        public const int LowArchive = 2851, HDArchive = 2852;

        /// <summary>The sprite set chosen in the settings: 0 low, 1 standard, 2 HD.</summary>
        public static int TextureArchive
        {
            get { return DungeonTrapsMod.MimicTextures == 0 ? LowArchive : DungeonTrapsMod.MimicTextures == 2 ? HDArchive : Archive; }
        }

        /// <summary>World size per texture pixel relative to standard (low pixels are 4/3 as big, HD a quarter).</summary>
        public static float TextureScale
        {
            get { return DungeonTrapsMod.MimicTextures == 0 ? 4f / 3f : DungeonTrapsMod.MimicTextures == 2 ? 0.25f : 1f; }
        }
        const string DexGuid = "76557441-7025-402e-a145-e3e1a28a093d";
        /// <summary>Who registered it: "dungeon traps", "Daggerfall Enemy Expansion" or "" (self-test, log).</summary>
        public static string RegisteredBy = "";

        public static bool DexEnabled
        {
            get
            {
                Mod dex = ModManager.Instance != null ? ModManager.Instance.GetModFromGUID(DexGuid) : null;
                return dex != null && dex.Enabled;
            }
        }

        /// <summary>At mod start, before DFU builds its enemy table: adds the mimic unless DEX will.</summary>
        public static void Register()
        {
            if (DexEnabled)
            {
                RegisteredBy = "Daggerfall Enemy Expansion";
                return;
            }
            foreach (MobileEnemy e in EnemyBasics.Enemies)
                if (e.ID == ID)
                    return;
            List<MobileEnemy> list = new List<MobileEnemy>(EnemyBasics.Enemies);
            list.Add(Enemy());
            EnemyBasics.Enemies = list.ToArray();
            DaggerfallEntity.RegisterCustomCareerTemplate(ID, Career());
            RegisteredBy = "dungeon traps";
        }

        /// <summary>Before spawning one: if nobody registered it after all (DEX failed to read the table), do it now.</summary>
        public static void EnsureRegistered()
        {
            if (!GameObjectHelper.EnemyDict.ContainsKey(ID))
            {
                GameObjectHelper.EnemyDict[ID] = Enemy();
                RegisteredBy = "dungeon traps (late)";
            }
            if (DaggerfallEntity.GetCustomCareerTemplate(ID) == null)
                DaggerfallEntity.RegisterCustomCareerTemplate(ID, Career());
        }

        public static MobileEnemy Enemy()
        {
            MobileEnemy e = new MobileEnemy();
            e.ID = ID;
            e.Behaviour = MobileBehaviour.General;
            e.Affinity = MobileAffinity.Darkness;
            e.Team = MobileTeams.Magic;
            e.MaleTexture = Archive;
            e.FemaleTexture = Archive;
            e.CorpseTexture = EnemyBasics.CorpseTexture(Archive, CorpseRecord);
            e.HasIdle = true;
            e.CanOpenDoors = false;
            e.MoveSound = (int)SoundClips.EnemySpiderMove;
            e.BarkSound = MimicVoice.MainSound;
            e.AttackSound = (int)SoundClips.EnemyBearAttack;
            e.ParrySounds = false;
            e.MinMetalToHit = WeaponMaterialTypes.None;
            e.MinDamage = 6;
            e.MaxDamage = 18;
            e.MinHealth = 40;
            e.MaxHealth = 90;
            e.Level = 8;
            e.ArmorValue = 4;
            e.MapChance = 0;
            // Its own loot is small: the treasure it sat on (less than an untouched chest's) is the reward.
            e.LootTableKey = "";
            e.Weight = 400;
            e.SoulPts = 3000;
            e.PrimaryAttackAnimFrames = new int[] { 0, 1, 2, -1, 3, 4 };
            return e;
        }

        public static DFCareer Career()
        {
            DFCareer c = new DFCareer();
            c.Name = "Mimic";
            c.HitPointsPerLevel = 10;
            c.Strength = 75;
            c.Intelligence = 20;
            c.Willpower = 60;
            c.Agility = 35;
            c.Endurance = 80;
            c.Personality = 10;
            c.Speed = 45;
            c.Luck = 50;
            c.Paralysis = DFCareer.Tolerance.Immune; // it waits for days without moving
            c.Poison = DFCareer.Tolerance.Resistant;
            return c;
        }

        /// <summary>A hostile mimic standing here.</summary>
        public static GameObject Spawn(Vector3 floor, Transform parent)
        {
            EnsureRegistered();
            // The sprite set chosen now (registered by this mod or by DEX, the enemy data is shared).
            MobileEnemy data = GameObjectHelper.EnemyDict[ID];
            data.MaleTexture = data.FemaleTexture = TextureArchive;
            data.CorpseTexture = EnemyBasics.CorpseTexture(TextureArchive, CorpseRecord);
            GameObjectHelper.EnemyDict[ID] = data;
            GameObject go = GameObjectHelper.CreateEnemy("Mimic", (MobileTypes)ID, Vector3.zero, MobileGender.Unspecified, parent, MobileReactions.Hostile);
            go.AddComponent<MimicVoice>();
            CharacterController cc = go.GetComponent<CharacterController>();
            float half = cc != null ? cc.height / 2f : 0.8f;
            if (cc != null)
                cc.enabled = false;
            go.transform.position = floor + Vector3.up * (half + 0.05f);
            if (cc != null)
                cc.enabled = true;
            return go;
        }
    }

    /// <summary>
    /// The MimicSounds setting can switch to DFU's own creature sounds (a bear's bark, no hurt or death cry) instead.
    /// The mimic's own voice, recorded for the mod, as new DFU sound numbers (Sounds/2848-2850.wav: DFU's sound reader
    /// finds a mod sound named after its number, as Daggerfall Enemy Expansion does for its own): 2848 its cry, also its
    /// bark while it hunts; 2849 hurt; 2850 death. DFU has no hurt or death slot for monsters, so those two play here.
    /// </summary>
    public class MimicVoice : MonoBehaviour
    {
        public const int MainSound = 2848, HurtSound = 2849, DeathSound = 2850;
        /// <summary>Cries played (self-test): wake, hurt, death.</summary>
        public static int Mains, Hurts, Deaths;
        DaggerfallEntityBehaviour entity;
        DaggerfallAudioSource voice;
        int lastHealth;
        float nextHurt;
        bool dead, barkSet;
        bool vanilla;

        void Start()
        {
            entity = GetComponent<DaggerfallEntityBehaviour>();
            voice = GetComponent<DaggerfallAudioSource>();
            vanilla = DungeonTrapsMod.MimicVanillaSounds;
            lastHealth = entity != null && entity.Entity != null ? entity.Entity.CurrentHealth : 0;
            if (voice != null)
                voice.PlayOneShot(vanilla ? (int)SoundClips.EnemyBearBark : MainSound, 1f, 1f);
            Mains++;
        }

        /// <summary>The bark DFU calls out with while it hunts, per the setting; its cached clip is cleared to reload.</summary>
        void SetBark()
        {
            barkSet = true;
            EnemySounds sounds = GetComponent<EnemySounds>();
            if (sounds == null)
                return;
            sounds.BarkSound = vanilla ? SoundClips.EnemyBearBark : (SoundClips)MainSound;
            FieldInfo cached = typeof(EnemySounds).GetField("barkClip", BindingFlags.Instance | BindingFlags.NonPublic);
            if (cached != null)
                cached.SetValue(sounds, null);
        }

        void Update()
        {
            if (!barkSet)
                SetBark(); // after every Start, so EnemySounds has taken its sounds from the enemy data
            if (dead || entity == null || entity.Entity == null || vanilla)
                return;
            int health = entity.Entity.CurrentHealth;
            if (health <= 0)
            {
                Die();
                return;
            }
            if (health < lastHealth && Time.time >= nextHurt && voice != null)
            {
                voice.PlayOneShot(HurtSound, 1f, 1f);
                Hurts++;
                nextHurt = Time.time + 0.6f;
            }
            lastHealth = health;
        }

        // DFU takes a dead monster out of the scene at once, often before Update sees its health at 0.
        void OnDisable()
        {
            if (entity != null && entity.Entity != null && entity.Entity.CurrentHealth <= 0)
                Die();
        }

        void OnDestroy()
        {
            OnDisable();
        }

        void Die()
        {
            if (dead || vanilla)
                return;
            dead = true;
            AudioClip death = voice != null ? voice.GetAudioClip(DeathSound) : null;
            if (death != null)
                AudioSource.PlayClipAtPoint(death, transform.position, DaggerfallUnity.Settings.SoundVolume);
            Deaths++;
        }

        /// <summary>The recorded cries load (self-test).</summary>
        public static bool SoundsFound()
        {
            SoundReader reader = DaggerfallUnity.Instance.SoundReader;
            return reader.GetAudioClip(MainSound) != null && reader.GetAudioClip(HurtSound) != null && reader.GetAudioClip(DeathSound) != null;
        }
    }

    /// <summary>
    /// A chest standing on one of the dungeon's own treasure piles (hidden until the chest is open). Opening it springs
    /// its trap: a cloud of gas, a gout of flame or, now and then, the chest is a mimic and bites. Steal mode disarms an
    /// ordinary chest's trap (Lockpicking) and opens it safely; a mimic only wakes up. A noticed chest says what it is.
    /// Monsters leave it alone.
    /// </summary>
    public class ChestTrap : Trap
    {
        public static readonly string[] OutcomeNames = { "gas", "fire", "mimic", "plain" };
        public const int Mimicry = 2, Plain = 3;
        /// <summary>Share of a dead mimic's treasure pile left (gold kept, other items each kept at this chance), percent.</summary>
        public const int MimicTreasurePercent = 60;
        /// <summary>Index into OutcomeNames (an int: DFU cannot load fields of the mod's own enums).</summary>
        public int Outcome;
        public DaggerfallLoot Loot;
        /// <summary>The woken mimic, if any (self-test).</summary>
        public GameObject MimicObject;
        public bool Opened;
        Transform billboard;
        bool sprite;
        int gas;

        public override TrapKind Kind { get { return TrapKind.Chest; } }
        public override string TriggerName { get { return Outcome == Mimicry ? "mimic" : "trapped chest"; } }
        /// <summary>A plain chest has nothing to notice.</summary>
        public override bool Hideable { get { return Outcome != Plain; } }
        public override string Description
        {
            get
            {
                if (!Detected || Outcome == Plain)
                    return "A sturdy chest, bound in iron.";
                return Outcome == Mimicry ? "The chest's lid twitches. Something inside it is breathing." :
                    "A fine wire runs from the lid into the lock: the chest is trapped.";
            }
        }

        int Seed;

        public void Setup(int seed, DaggerfallLoot loot, int mimicPercent)
        {
            Init(seed);
            Seed = seed;
            System.Random rng = new System.Random(seed);
            Loot = loot;
            // Mimics at mimicPercent; the other chests half plain, half trapped with gas or fire.
            Outcome = rng.Next(100) < mimicPercent ? Mimicry : rng.Next(2) == 0 ? Plain : rng.Next(2);
            gas = rng.Next(GasVentTrap.Gases.Length);
            if (loot != null)
                loot.gameObject.SetActive(false); // inside the chest until it is open
            Texture2D tex;
            if (TextureReplacement.TryImportTexture(Mimic.TextureArchive, Mimic.IdleRecord, 0, out tex) && tex != null)
            {
                GameObject quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
                quad.name = "Chest";
                quad.layer = VisualLayer;
                Destroy(quad.GetComponent<Collider>());
                quad.transform.SetParent(transform, false);
                float w = tex.width * MeshReader.GlobalScale * Mimic.TextureScale, h = tex.height * MeshReader.GlobalScale * Mimic.TextureScale;
                quad.transform.localScale = new Vector3(w, h, 1f);
                quad.transform.localPosition = new Vector3(0f, h / 2f, 0f);
                tex.filterMode = Mimic.TextureArchive == Mimic.HDArchive ? FilterMode.Bilinear : FilterMode.Point;
                Material m = MaterialReader.CreateBillboardMaterial();
                m.mainTexture = tex;
                quad.GetComponent<Renderer>().sharedMaterial = m;
                billboard = quad.transform;
                sprite = true;
            }
            else
            {
                // No sprite (texture replacement off): a plain box chest.
                GameObject box = MakeVisual(PrimitiveType.Cube, "Chest", null, new Color(0.4f, 0.24f, 0.11f));
                box.transform.localPosition = new Vector3(0f, 0.3f, 0f);
                box.transform.localScale = new Vector3(0.9f, 0.6f, 0.6f);
                billboard = box.transform;
            }
            AddHandle(new Vector3(0f, 0.35f, 0f), new Vector3(1f, 0.7f, 1f));
            FinishSetup();
        }

        public bool HasSprite { get { return sprite; } }

        protected override void ShowTrigger(bool visible)
        {
            // Noticing changes what the chest says, not how it looks; the chest is always there to click.
            if (Handle != null)
                Handle.enabled = !Opened;
        }

        protected override void Update()
        {
            // Only the player opens chests.
        }

        void LateUpdate()
        {
            Camera cam = GameManager.Instance.MainCamera;
            if (!sprite || billboard == null || cam == null)
                return;
            Vector3 look = billboard.position - cam.transform.position;
            look.y = 0f;
            if (look.sqrMagnitude > 0.0001f)
                billboard.rotation = Quaternion.LookRotation(look);
        }

        public override string Interact(PlayerActivateModes mode, int roll)
        {
            if (Opened || Disarmed)
                return null;
            string message;
            if (mode == PlayerActivateModes.Grab)
            {
                if (Outcome == Mimicry)
                {
                    message = "The chest's lid yawns open on rows of teeth!";
                    Awaken();
                }
                else if (Outcome == Plain)
                {
                    message = "You lift the lid.";
                    Open();
                }
                else
                {
                    message = "You lift the lid. Something clicks inside...";
                    FireNow();
                }
            }
            else if (mode == PlayerActivateModes.Steal)
            {
                if (Outcome == Mimicry)
                {
                    message = "As you work at the lock, the lid snaps at your fingers!";
                    Awaken();
                }
                else if (Outcome == Plain)
                {
                    message = "You find no trap on the chest and open it.";
                    Open();
                }
                else
                {
                    PlayerEntity player = GameManager.Instance.PlayerEntity;
                    int skill = player.Skills.GetLiveSkillValue(DisarmSkill);
                    player.TallySkill(DisarmSkill, 1);
                    DisarmResult result = TrapRules.Disarm(skill, roll);
                    if (result == DisarmResult.Disarmed)
                    {
                        message = "You disarm the chest's trap and open it.";
                        Open();
                    }
                    else if (result == DisarmResult.Triggered)
                    {
                        message = "You fumble and set off the chest's trap!";
                        FireNow();
                    }
                    else
                    {
                        message = "You cannot find a way to disarm the chest.";
                    }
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

        protected override IEnumerator Fire()
        {
            if (Outcome == Mimicry)
            {
                Awaken();
                yield break;
            }
            if (Outcome == Plain)
            {
                Open();
                yield break;
            }
            Reveal();
            if (Outcome == 0)
            {
                audioSource.PlayOneShot(SoundClips.SpellImpactPoison, 1f, 1f);
                Open();
                yield return StartCoroutine(GasCloud(transform.position, gas));
            }
            else
            {
                audioSource.PlayOneShot(SoundClips.SpellImpactFire, 1f, 1f);
                DustPuff.Spawn(transform, transform.position + Vector3.up * 0.5f, new Color(1f, 0.55f, 0.15f), 14, 0.8f, 0.5f, 1.8f, 0.8f, 1.4f, 0.9f);
                foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                    FindLiving(transform.position + Vector3.up, new Vector3(1.8f, 1f, 1.8f), Quaternion.identity)))
                    Burn(e, e.transform.position + Vector3.up * 0.5f);
                Open();
            }
        }

        /// <summary>Traps laid again (same dungeon): an unopened chest gives its treasure pile back.</summary>
        public void ReleaseLoot()
        {
            if (!Opened && Loot != null)
                Loot.gameObject.SetActive(true);
        }

        /// <summary>The lid opens on the dungeon's own treasure: the chest gives way to its loot pile.</summary>
        void Open()
        {
            if (Opened)
                return;
            Opened = true;
            if (billboard != null)
                billboard.gameObject.SetActive(false);
            if (Handle != null)
                Handle.enabled = false;
            if (Loot != null)
                Loot.gameObject.SetActive(true);
            audioSource.PlayOneShot(SoundClips.ActivateOpenGate, 1f, 0.6f);
            DisarmTrap();
        }

        /// <summary>The chest was a mimic: it becomes one. Its treasure shows when it dies.</summary>
        public void Awaken()
        {
            if (Opened)
                return;
            Opened = true;
            Fired++;
            Reveal();
            if (billboard != null)
                billboard.gameObject.SetActive(false);
            if (Handle != null)
                Handle.enabled = false;
            MimicObject = Mimic.Spawn(transform.position, transform.parent);
            DisarmTrap();
            DungeonTrapsMod.Instance.StartCoroutine(TreasureWhenDead(MimicObject, Loot, Seed));
        }

        /// <summary>When the mimic dies, the treasure it sat on shows, a little less than an untouched chest holds.</summary>
        static IEnumerator TreasureWhenDead(GameObject mimic, DaggerfallLoot loot, int seed)
        {
            DaggerfallEntityBehaviour b = mimic != null ? mimic.GetComponent<DaggerfallEntityBehaviour>() : null;
            while (b != null && b.Entity != null && b.Entity.CurrentHealth > 0)
                yield return new WaitForSeconds(0.5f);
            if (loot == null)
                yield break;
            Shrink(loot.Items, new System.Random(seed));
            loot.gameObject.SetActive(true);
        }

        /// <summary>Gold cut to MimicTreasurePercent; every other item kept at that chance (some always stays).</summary>
        public static void Shrink(ItemCollection items, System.Random rng)
        {
            for (int i = items.Count - 1; i >= 0; i--)
            {
                DaggerfallUnityItem item = items.GetItem(i);
                if (item.IsOfTemplate(ItemGroups.Currency, (int)Currency.Gold_pieces))
                    item.stackCount = Mathf.Max(1, item.stackCount * MimicTreasurePercent / 100);
                else if (items.Count > 1 && rng.Next(100) >= MimicTreasurePercent)
                    items.RemoveItem(item);
            }
        }
    }
}
