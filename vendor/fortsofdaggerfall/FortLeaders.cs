using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 0.20.0 (owner, 2026-11-16): fort lords of the raider forts. Every plain bandit fort has a bandit leader, every plain orc fort a
    // warchief: a named miniboss scaled to the player (a little above), with good loot. Killing it clears the fort: the rest of
    // the garrison is gone when the player comes back. Not in towns or special forts (Bodius has his own warlord).
    // Looks: the owner's ANPC models (build/forts/leaders), enemies 1252-1268 and 1538-1541. Province: 1 = High Rock only,
    // 2 = Hammerfell only, 0 = both. Bow fighters shoot from range and close in with their blade; casters cast from range.
    public enum LeaderStyle { Melee, Bow, Mage, Spellblade, Warchief }
    public class LeaderLook
    {
        public int Id; public bool Female; public int Province; public LeaderStyle Style; public int[] Attack; public int SpellFrames;
        public MobileTypes Template
        {
            get
            {
                switch (Style)
                {
                    case LeaderStyle.Bow: return MobileTypes.Archer;
                    case LeaderStyle.Mage: return MobileTypes.Mage;
                    case LeaderStyle.Spellblade: return MobileTypes.Spellsword;
                    case LeaderStyle.Warchief: return MobileTypes.OrcWarlord;
                    default: return MobileTypes.Warrior;
                }
            }
        }
        public void Apply(ref MobileEnemy m)
        {
            m.PrimaryAttackAnimFrames = Attack;
            if (Style == LeaderStyle.Bow)
            {
                // The bow shot (attack_range, 6 of its 8 frames) is records 20-24; the arrow leaves on its fifth frame.
                m.HasRangedAttack1 = true; m.RangedAttackAnimFrames = new[] { 0, 1, 2, 3, -1, 4, 5 };
            }
            if (Style == LeaderStyle.Mage || Style == LeaderStyle.Spellblade)
            {
                m.CastsMagic = true; m.HasSpellAnimation = true; m.SpellAnimFrames = Enumerable.Range(0, SpellFrames).ToArray();
            }
            if (Female && Style != LeaderStyle.Warchief) { m.BarkSound = (int)SoundClips.EnemyHumanMove; m.AttackSound = (int)SoundClips.BretonFemalePain1; }
        }
        public DFCareer Career()
        {
            switch (Style)
            {
                case LeaderStyle.Bow: return DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Archer);
                case LeaderStyle.Mage: return DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Mage);
                case LeaderStyle.Spellblade: return DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Spellsword);
                case LeaderStyle.Warchief: return DaggerfallEntity.GetMonsterCareerTemplate(MonsterCareers.OrcWarlord);
                default: return DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Warrior);
            }
        }
    }

    public static class FortLeaders
    {
        public const string BanditName = "Bandit Leader", WarchiefName = "Orc Warchief";
        // Attack frames with the blow (-1) before the rendered impact frame.
        static int[] A(int frames, int impact) { return Enumerable.Range(0, impact).Concat(new[] { -1 }).Concat(Enumerable.Range(impact, frames - impact)).ToArray(); }
        static LeaderLook L(int id, bool female, int province, LeaderStyle style, int[] attack, int spellFrames = 0)
        { return new LeaderLook { Id = id, Female = female, Province = province, Style = style, Attack = attack, SpellFrames = spellFrames }; }
        const bool F = true, M = false;
        public static readonly LeaderLook[] Bandits =
        {
            L(1252, F, 0, LeaderStyle.Bow, A(6, 2)),            // ob_khajiit_cutlass_raider_1
            L(1253, F, 2, LeaderStyle.Melee, A(6, 2)),          // ob_redguard_dancer_1
            L(1254, M, 1, LeaderStyle.Melee, A(6, 2)),          // ob_nord_axeman_1
            L(1255, M, 0, LeaderStyle.Melee, A(6, 2)),          // ob_argonian_marsh_sentinel_1
            L(1256, F, 2, LeaderStyle.Melee, A(5, 3)),          // argonian_staff
            L(1257, M, 0, LeaderStyle.Melee, A(5, 3)),          // feline_knight
            L(1258, F, 1, LeaderStyle.Bow, A(6, 2)),            // ob_altmer_mithril_warden_1
            L(1259, M, 0, LeaderStyle.Mage, A(6, 3), 6),        // ob_altmer_staff_scholar_1
            L(1260, F, 0, LeaderStyle.Bow, A(6, 2)),            // ob_bosmer_tracker_1
            L(1261, M, 0, LeaderStyle.Melee, A(6, 2)),          // ob_black_hand_cutlass_rogue_1
            L(1262, F, 0, LeaderStyle.Melee, A(6, 3)),          // redguard_swordswoman
            L(1263, F, 0, LeaderStyle.Melee, A(5, 3)),          // ironclad_rogue
            L(1264, M, 0, LeaderStyle.Melee, A(6, 4)),          // scruffy_looking_sailor (navy clothes, darker skin)
            L(1265, M, 0, LeaderStyle.Melee, A(5, 3)),          // barbarian
            L(1266, M, 0, LeaderStyle.Melee, A(5, 3)),          // dunmer_1 mercenary
            L(1267, M, 0, LeaderStyle.Spellblade, A(5, 3), 4),  // dunmer_1 spellblade
            L(1268, M, 0, LeaderStyle.Melee, A(5, 3)),          // breton_1
        };
        // orc_warchief_1_1 / woman_orc_chief_1, each also in a second look (male: blackened red iron, black boots, crimson loincloth;
        // female: blackened iron, crimson loincloth).
        public static readonly LeaderLook[] Warchiefs =
        {
            L(1538, M, 0, LeaderStyle.Warchief, A(5, 3)), L(1539, M, 0, LeaderStyle.Warchief, A(5, 3)),
            L(1540, F, 0, LeaderStyle.Warchief, A(5, 3)), L(1541, F, 0, LeaderStyle.Warchief, A(5, 3)),
        };
        public static LeaderLook Look(int id) { return Bandits.FirstOrDefault(l => l.Id == id) ?? Warchiefs.FirstOrDefault(l => l.Id == id); }
        public static bool IsLeader(int id) { return Look(id) != null; }
        public static bool IsFemaleLeader(int id) { var l = Look(id); return l != null && l.Female; }

        // Owner: mostly nicknames that fit any race.
        static readonly string[] AnyBandit = { "Cutterface", "Skull-Licker", "Halfhand", "Nine-Fingers", "Crowfeeder", "Rattlebones", "Gutspill",
            "Ashjaw", "Blackbriar", "Knucklebones", "Two-Knives", "Scarneck", "Cinders", "Ironteeth", "the Jackal", "Gallows", "Mudlark", "Saltwound" };
        static readonly string[] MaleBandit = { "Bonebreaker", "Old Grudge", "Ugly Hob", "Barrelgut", "Big Tam", "Throatcutter", "the Hangman",
            "Black Tom", "Gravedigger", "Wolfjaw", "Bull-Neck", "Red-Beard", "One-Eyed Jack" };
        static readonly string[] FemaleBandit = { "Black Widow", "Silk Knife", "Red Vixen", "Mother Crow", "Lady Ashes", "Nightshade", "Hemlock",
            "the Viper", "Mad Meg", "Sister Scar", "Bonny Blades", "the Widowmaker", "Velvet Noose" };
        static readonly string[] MaleOrc = { "Ugluk", "Grommok", "Durzog", "Snagbash", "Morkul", "Gorzath", "Kurdan", "Lurbuk", "Ghamorz", "Yarnag",
            "Brokil", "Mulush", "Skagrot", "Ushnar", "Grashbag" };
        static readonly string[] FemaleOrc = { "Gorsha", "Ghorza", "Bolbra", "Murzga", "Sharka", "Ugruma", "Durgala", "Yazgash", "Agrisha", "Lazgra",
            "Shumba", "Mogra", "Uzra" };

        static System.Random Rng(int locationId, string salt) { return new System.Random(unchecked((int)(FortDeck.Mix("leader-" + salt, locationId) & 0x7fffffff))); }
        // The fort's lord: a fixed look and name per fort (orcs: one of four warchief looks; brigands: by province).
        public static LeaderLook For(int locationId, bool orcs, bool hammerfell)
        {
            var pool = orcs ? Warchiefs : Bandits.Where(l => l.Province == 0 || l.Province == (hammerfell ? 2 : 1)).ToArray();
            return pool[Rng(locationId, "look").Next(pool.Length)];
        }
        public static string NameFor(int locationId, LeaderLook look)
        {
            var rng = Rng(locationId, "name");
            if (look.Style == LeaderStyle.Warchief) { var orc = look.Female ? FemaleOrc : MaleOrc; return "Warchief " + orc[rng.Next(orc.Length)]; }
            var own = look.Female ? FemaleBandit : MaleBandit;
            // Mostly the shared nicknames (owner: mostly not race-specific); one in three from the gendered list.
            return rng.Next(3) == 0 ? own[rng.Next(own.Length)] : AnyBandit[rng.Next(AnyBandit.Length)];
        }

        // 0.21.2: an outlaw for a bounty quest: any bandit leader's look of the shared or this land's province, and a nickname.
        public static LeaderLook OutlawLook(System.Random rng)
        {
            bool hammerfell = GameManager.Instance.PlayerGPS.ClimateSettings.ClimateType == DaggerfallConnect.DFLocation.ClimateBaseType.Desert;
            var pool = Bandits.Where(l => l.Province == 0 || l.Province == (hammerfell ? 2 : 1)).ToArray();
            return pool[rng.Next(pool.Length)];
        }
        public static string OutlawName(LeaderLook look, System.Random rng)
        {
            var own = look.Female ? FemaleBandit : MaleBandit;
            return rng.Next(3) == 0 ? own[rng.Next(own.Length)] : AnyBandit[rng.Next(AnyBandit.Length)];
        }

        // A decent fighter, not overpowering: a few levels above the player, about twice a common foe's health, sharp skills.
        static readonly byte[][] MageTiers = {
            new byte[] { 0x10, 0x14 }, new byte[] { 0x16, 0x17, 0x1F }, new byte[] { 0x06, 0x07, 0x16, 0x19, 0x1F }, new byte[] { 0x08, 0x32 },
            new byte[] { 0x08, 0x0A, 0x0E, 0x3C, 0x43 }, new byte[] { 0x08, 0x0A, 0x0E, 0x22, 0x3C }, new byte[] { 0x08, 0x0A, 0x0E, 0x1D, 0x1F, 0x22, 0x3C } };
        static readonly byte[] SpellbladeSpells = { 0x0E, 0x10, 0x14, 0x19 };   // fire and frost, as the daedra cast them
        // DFU's enemy save data keeps health, items and team but not level, stats, skills or spells: a restored lord is set up again
        // (fresh = false keeps its saved health).
        public static void Empower(GameObject go, LeaderLook look, bool fresh = true)
        {
            var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity; if (entity == null) return;
            bool orc = look.Style == LeaderStyle.Warchief;
            int level = Mathf.Clamp(GameManager.Instance.PlayerEntity.Level + (orc ? 3 : 2), 4, 30);
            int health = Mathf.RoundToInt((30 + level * 10) * (orc ? 1.2f : 1f));
            entity.Level = level; if (fresh) { entity.MaxHealth = health; entity.CurrentHealth = health; }
            var stats = entity.Stats; var skills = entity.Skills;
            int stat = Mathf.Clamp(45 + level * 2, 50, 90), skill = Mathf.Clamp(35 + level * 3, 40, 95);
            foreach (var s in new[] { DFCareer.Stats.Strength, DFCareer.Stats.Endurance, DFCareer.Stats.Agility, DFCareer.Stats.Speed })
                stats.SetPermanentStatValue(s, Mathf.Max(stat, stats.GetPermanentStatValue(s)));
            foreach (var s in new[] { DFCareer.Skills.LongBlade, DFCareer.Skills.ShortBlade, DFCareer.Skills.Axe, DFCareer.Skills.BluntWeapon,
                DFCareer.Skills.Archery, DFCareer.Skills.HandToHand, DFCareer.Skills.CriticalStrike, DFCareer.Skills.Dodging })
                skills.SetPermanentSkillValue(s, (short)Mathf.Max(skill, skills.GetPermanentSkillValue(s)));
            if (look.Style == LeaderStyle.Mage || look.Style == LeaderStyle.Spellblade)
            {
                stats.SetPermanentStatValue(DFCareer.Stats.Intelligence, Mathf.Max(stat + 10, stats.GetPermanentStatValue(DFCareer.Stats.Intelligence)));
                stats.SetPermanentStatValue(DFCareer.Stats.Willpower, Mathf.Max(stat, stats.GetPermanentStatValue(DFCareer.Stats.Willpower)));
                // An assortment: this level's tier of DFU's class spell lists and the one below (re-rolled for the raised level).
                int tier = Mathf.Min(level / 3, MageTiers.Length - 1);
                var spells = look.Style == LeaderStyle.Mage ? MageTiers[tier].Concat(MageTiers[Mathf.Max(0, tier - 1)]).Distinct().ToArray() : SpellbladeSpells;
                for (int i = entity.GetSpells().Length - 1; i >= 0; i--) entity.DeleteSpell(i);
                entity.SetEnemySpells(spells);
            }
        }
        // Loot added when the lord falls (DFU moves the entity's items onto the corpse a frame later). Owner (2026-11-18): a bit less rich -
        // about half the gold, a weapon or armour piece one time in two, and an enchanted item only rarely (MagicItemChance).
        public const float MagicItemChance = 0.12f;
        public static void Loot(EnemyEntity entity)
        {
            var player = GameManager.Instance.PlayerEntity; int level = Mathf.Max(1, entity.Level);
            entity.Items.AddItem(ItemBuilder.CreateGoldPieces(40 + level * 15 + Random.Range(0, level * 8 + 1)));
            if (Random.value < MagicItemChance) entity.Items.AddItem(ItemBuilder.CreateRandomMagicItem(level, player.Gender, player.Race));
            if (Random.Range(0, 2) == 0) entity.Items.AddItem(Random.Range(0, 2) == 0 ? ItemBuilder.CreateRandomWeapon(level) : ItemBuilder.CreateRandomArmor(level, player.Gender, player.Race));
            if (Random.Range(0, 3) == 0) entity.Items.AddItem(ItemBuilder.CreateRandomPotion());
        }
    }

    public partial class FortLevel
    {
        public FortLeader Leader { get; private set; }
        // 0.21.1: whether a fort has a lord (bandit leader or orc warchief), from its plan and surface type alone, so the fort
        // quests can pick one without building it.
        internal static bool PlanHasLord(FortPlan plan, DFRegion.DungeonTypes surface)
        {
            return !plan.Town && string.IsNullOrEmpty(plan.Special) && plan.KeepStyle != "Conjurer" && plan.Enemies != null && plan.Enemies.Length > 0 &&
                (surface == DFRegion.DungeonTypes.OrcStronghold || surface == DFRegion.DungeonTypes.HumanStronghold) && HoldersOf(plan) != Holder.None;
        }
        public LeaderLook LeaderLook { get { return LeaderSlot < 0 ? null : FortLeaders.For(LocationId, Holders == Holder.Orcs, !string.IsNullOrEmpty(Plan.DesertPalette)); } }
        internal MobileTeams RaiderTeam { get { return Holders == Holder.Orcs ? MobileTeams.Orcs : MobileTeams.Criminals; } }
        // The planned inhabitant the lord replaces (so the garrison keeps its size): the highest one inside the keep (else the highest
        // anywhere); -1 = no lord. The lord itself stands on the keep's top storey, like the town nobles (LeaderPost).
        public int LeaderSlot
        {
            get
            {
                if (!PlanHasLord(Plan, dungeonType)) return -1;
                var keep = Plan.Buildings.FirstOrDefault(k => k.Kind == 38);
                System.Func<int, bool> inKeep = i => false;
                if (keep != null)
                {
                    Vector3 p = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f); float hw = keep.Width * S / 2, hd = keep.Depth * S / 2;
                    inKeep = i => Mathf.Abs(Plan.Enemies[i].Position.x - p.x) < hw && Mathf.Abs(Plan.Enemies[i].Position.z - p.z) < hd;
                }
                // 0.21.0: a keep sealed on its monsters (KeepContained) - the lord takes the highest post outside it instead.
                bool sealedKeep = KeepContained;
                return Enumerable.Range(0, Plan.Enemies.Length).OrderByDescending(i => inKeep(i) != sealedKeep).ThenByDescending(i => Plan.Enemies[i].Position.y).First();
            }
        }
        // Owner (2026-11-16): on top of the keep, like the fort lords - the first free spot on the top storey, from its centre outwards
        // (furniture, traps and other inhabitants are avoided; there must be floor underfoot). Else the replaced inhabitant's post.
        public Vector3 LeaderPost
        {
            get
            {
                // 0.21.0: out of a sealed keep: the replaced inhabitant's post, or the courtyard when every one was inside.
                if (KeepContained) return InKeep(Plan.Enemies[LeaderSlot].Position) ? Courtyard : Plan.Enemies[LeaderSlot].Position;
                // Owner (2026-11-16): a warchief holds court before his throne in the orc keep's hall (FortRooms OrcThrone).
                if (Holders == Holder.Orcs && !float.IsNaN(OrcThronePost.x)) return OrcThronePost;
                var keep = Plan.Buildings.FirstOrDefault(k => k.Kind == 38);
                if (keep != null)
                {
                    Vector3 c = Cell(keep.X + keep.Width / 2f, KeepTop.y, keep.Z + keep.Depth / 2f);
                    var tries = new List<Vector3> { c };
                    for (float r = 1.2f; r <= 3.6f; r += 1.2f)
                        for (int a = 0; a < 8; a++) tries.Add(c + Quaternion.Euler(0, a * 45, 0) * Vector3.forward * r);
                    tries.Add(KeepTop);
                    foreach (var at in tries)
                        // Colliders only: after BatchStone the merged masonry renderers span the whole fort (Clear's renderer test).
                        if (!Physics.CheckBox(transform.TransformPoint(at + Vector3.up * 1.05f), new Vector3(0.45f, 0.75f, 0.45f), transform.rotation, ~0, QueryTriggerInteraction.Ignore) &&
                            Physics.Raycast(transform.TransformPoint(at + Vector3.up * 0.5f), Vector3.down, 0.9f, ~0, QueryTriggerInteraction.Ignore))
                            return at;
                }
                return Plan.Enemies[LeaderSlot].Position;
            }
        }
        // The orc keep's throne (FortRooms): the warchief's post in front of it, and the way it faces (down the hall to the door).
        public Vector3 OrcThronePost { get; private set; } = new Vector3(float.NaN, 0, 0);
        public float OrcThroneYaw { get; private set; }
        public GameObject OrcThroneObject { get; private set; }
        void OrcThrone(Vector3 p, float north) { OrcThroneAt(new Vector3(p.x + 0.8f, 0, north - 1.15f), 0); }
        // 1.0.5: anywhere, turned by yaw (0: the back to +z, the warchief before it facing -z) - the orc longhouse's back wall.
        void OrcThroneAt(Vector3 c, float yaw)
        {
            var q = Quaternion.Euler(0, yaw, 0);
            // Against the back wall of the hall: a stone dais, a log seat under a fur, a tall plank back with two great curved tusks,
            // skulls and bones on the dais, and a brazier each side.
            var root = new GameObject("Orc throne"); root.transform.SetParent(transform, false); OrcThroneObject = root;
            System.Func<string, Vector3, Vector3, int, GameObject> box = (n, at, size, surf) => Box(n, c + q * at, size, surf, root.transform, q);
            box("Orc throne dais", new Vector3(0, 0.15f, 0.1f), new Vector3(2.8f, 0.3f, 2.0f), 0);
            box("Orc throne step", new Vector3(0, 0.08f, -1.15f), new Vector3(1.8f, 0.16f, 0.5f), 0);
            box("Orc throne seat", new Vector3(0, 0.55f, 0.25f), new Vector3(1.3f, 0.5f, 0.95f), 2);
            box("Orc throne fur", new Vector3(0, 0.82f, 0.2f), new Vector3(1.38f, 0.06f, 1.0f), 6);
            box("Orc throne back", new Vector3(0, 1.55f, 0.72f), new Vector3(1.35f, 2.1f, 0.25f), 2);
            foreach (float s in new[] { -1f, 1f })
            {
                box("Orc throne arm", new Vector3(s * 0.6f, 1.0f, 0.2f), new Vector3(0.22f, 0.35f, 0.95f), 2);
                // A tusk: three ivory segments curving up and outward from the back's top corner.
                Vector3 a0 = new Vector3(s * 0.55f, 2.5f, 0.72f);
                for (int i = 0; i < 3; i++)
                {
                    Vector3 a1 = a0 + new Vector3(s * (0.22f - i * 0.04f), 0.42f - i * 0.05f, -0.05f - i * 0.06f);
                    var seg = Box("Orc throne tusk", c + q * ((a0 + a1) / 2), new Vector3(0.16f - i * 0.04f, 0.16f - i * 0.04f, Vector3.Distance(a0, a1) + 0.05f), 1, root.transform, q * Quaternion.LookRotation(a1 - a0));
                    seg.GetComponent<Collider>().enabled = false; a0 = a1;
                }
                PlaceFlat("Orc throne brazier", 210, 2, c + q * new Vector3(s * 1.75f, 0.06f, -0.4f), root.transform);
            }
            if (Plan.Scenario != "OrcHold") PlaceFlat("Orc throne skull", 206, 29, c + q * new Vector3(-0.95f, 0.3f, -0.55f), root.transform);   // owner: no skulls in the longhouse strongholds
            PlaceFlat("Orc throne bones", 206, 8, c + q * new Vector3(1.0f, 0.3f, -0.6f), root.transform);
            OrcThronePost = c + q * new Vector3(0, 0.06f, -1.75f); OrcThroneYaw = 180 + yaw;
        }
        // 0.21.1 (owner): about 30 days after its lord fell, a cleared fort is taken over by a new band: the plan's garrison and a new
        // lord (LinkLeader), with fresh ballista crews. Chests, traps, caches and doors keep their state. shortcut: the cages are
        // not refilled (an opened cage stays open); add new captives once cages can be closed again.
        public const int RegarrisonDays = 30;
        public int Regarrisoned { get; private set; }
        void Regarrison(FortPopulation state)
        {
            if (!state.LeaderSlain || LeaderLook == null || FortConquest.Holder(LocationId) != null) return;   // 0.23.0: not while a region holds it
            ulong now = DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime();
            if (state.LeaderSlainAt == 0) { state.LeaderSlainAt = now; return; }
            if (now < state.LeaderSlainAt + (ulong)RegarrisonDays * 1440) return;
            state.LeaderSlain = false; state.Leader = 0; state.LeaderSlainAt = 0; state.BallistaCrew = null;
            ClearTheDead();
            int lord = LeaderSlot;
            for (int i = 0; i < Plan.Enemies.Length; i++)
                if (i != lord) { Inhabitant(i); Regarrisoned++; }
            DaggerfallUI.AddHUDText(string.Format("A new band has taken {0}.", name), 4);
            Debug.Log("[Forts] Regarrisoned " + name + " with " + Regarrisoned);
        }
        // 1.0.2 (code review): the old band's dead and their corpses go first. DFU keeps a dead enemy (inactive) so its state saves,
        // and every new band would otherwise grow the fort's record until FortMod.RestoreSaveData rejected the whole save.
        void ClearTheDead()
        {
            foreach (var dead in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => x.name.EndsWith(" inhabitant")).ToList())
            {
                var body = dead.GetComponent<DaggerfallEntityBehaviour>();
                if (body == null || body.Entity == null || body.Entity.CurrentHealth > 0) continue;
                var saved = dead.GetComponent<DaggerfallWorkshop.Game.Serialization.SerializableEnemy>();
                if (saved != null) DaggerfallWorkshop.Game.Serialization.SaveLoadManager.DeregisterSerializableGameObject(saved);
                dead.LoadID = 0; dead.gameObject.SetActive(false); Destroy(dead.gameObject);
            }
            foreach (var corpse in GetComponentsInChildren<DaggerfallLoot>(true).Where(x => x.ContainerType == LootContainerTypes.CorpseMarker).ToList())
            {
                var saved = corpse.GetComponent<DaggerfallWorkshop.Game.Serialization.SerializableLootContainer>();
                if (saved != null) DaggerfallWorkshop.Game.Serialization.SaveLoadManager.DeregisterSerializableGameObject(saved);
                corpse.LoadID = 0; Destroy(corpse.gameObject);
            }
        }

        // 1.0.9 (user report, owner): a cleared conjurer tower or undead lair (no lord, so no Regarrison) and an emptied cache stayed so
        // for good, and their pool quests could be taken again and finished on arrival. Both refill RegarrisonDays after the player
        // first left them so, or at once when a quest sends him there ("fort restock at _fort_" sets RefillAsked). leaving: only note it.
        internal void Restock(FortPopulation state, bool leaving = false)
        {
            ulong now = DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime(), wait = (ulong)RegarrisonDays * 1440;
            FortQuests.FortFacts facts;
            if (FortQuests.Facts.TryGetValue(LocationId, out facts) && (facts.Lair || facts.Conjurer) && Plan.Enemies.Length > 0 && FortConquest.Holder(LocationId) == null)
            {
                bool foes = GetComponentsInChildren<DaggerfallEnemy>(true).Any(e =>
                {
                    var body = e.GetComponent<DaggerfallEntityBehaviour>();
                    return body != null && body.Entity != null && body.Entity.CurrentHealth > 0 && !Bystander(e);
                });
                if (foes) state.ClearedAt = 0;
                else if (!leaving && (state.RefillAsked || state.ClearedAt != 0 && now >= state.ClearedAt + wait))
                {
                    ClearTheDead();
                    for (int i = 0; i < Plan.Enemies.Length; i++) Inhabitant(i);
                    state.ClearedAt = 0;
                    Debug.Log("[Forts] Restocked " + name + " with " + (facts.Conjurer ? "conjurers" : "its dead") + (state.RefillAsked ? " (a quest)" : ""));
                }
                else if (state.ClearedAt == 0) state.ClearedAt = now;
            }
            var empty = FortCacheTaken.Chests(this).Where(l => l.Items.Count == 0).ToList();
            if (empty.Count == 0) state.CacheTakenAt = 0;
            else if (!leaving && (state.RefillAsked || state.CacheTakenAt != 0 && now >= state.CacheTakenAt + wait))
            {
                var rng = new System.Random();
                foreach (var loot in empty)
                {
                    loot.Items.AddItem(ItemBuilder.CreateGoldPieces(120 + rng.Next(160)));
                    loot.Items.AddItem(ItemBuilder.CreateRandomGem());
                    loot.gameObject.SetActive(true);   // hidden once emptied (FortQuestPools.WatchLoot)
                }
                state.CacheTakenAt = 0;
                Debug.Log("[Forts] Restocked the cache of " + name + " (" + empty.Count + " chests)");
            }
            else if (state.CacheTakenAt == 0) state.CacheTakenAt = now;
            if (!leaving) state.RefillAsked = false;
        }
        void LinkLeader(FortPopulation state)
        {
            var look = LeaderLook; if (look == null) return;
            if (state.LeaderSlain) { Disband(); return; }
            GameObject go;
            if (state.Leader == 0)
            {
                // Placed once; forts visited before 0.20.0 gain their lord on the next visit.
                GameObjectHelper.EnemyDict[look.Id] = FortSoldierRegistry.Register(look.Id);
                go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(look.Id), (MobileTypes)look.Id, LeaderPost + Vector3.up,
                    look.Female ? MobileGender.Female : MobileGender.Male, transform);
                go.GetComponent<DaggerfallEnemy>().LoadID = state.Leader = DaggerfallUnity.NextUID;
                FortLeaders.Empower(go, look);
            }
            else
            {
                var e = GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(x => x.LoadID == state.Leader);
                if (e == null || e.GetComponent<FortLeader>() != null) return;
                go = e.gameObject;
                FortLeaders.Empower(go, look, false);
            }
            var entity = (EnemyEntity)go.GetComponent<DaggerfallEntityBehaviour>().Entity;
            entity.Team = RaiderTeam;
            // DFU puts Warriors and Archers on a different team from Rogues and Barbarians. Reunite the garrison after loading too.
            var garrisonKinds = new HashSet<int>(Plan.Enemies.Select(post => (int)post.Type)) { (int)MobileTypes.Archer, (int)MobileTypes.Orc };
            foreach (var enemy in GetComponentsInChildren<DaggerfallEnemy>(true))
            {
                var member = enemy.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity;
                if (member != null && (enemy.name.StartsWith(name + " inhabitant", System.StringComparison.Ordinal) && garrisonKinds.Contains(member.MobileEnemy.ID) ||
                    state.BallistaCrew != null && state.BallistaCrew.Contains(enemy.LoadID)))
                    member.Team = entity.Team;
            }
            string title = FortLeaders.NameFor(LocationId, look);
            Leader = go.AddComponent<FortLeader>(); Leader.Title = title + ", " + FortSoldierRegistry.NameOf(look.Id);
            if (look.Style == LeaderStyle.Warchief && !float.IsNaN(OrcThronePost.x)) go.transform.rotation = transform.rotation * Quaternion.Euler(0, OrcThroneYaw, 0);   // facing the hall
            go.name = title;
            bool orcs = look.Style == LeaderStyle.Warchief; string fort = name;
            FortLegends.Figure(LocationId, "lord", title, "Outlaw", orcs ? "orc warband" : "brigands");   // 1.0.5: Wayside Legends
            entity.OnDeath += dead =>
            {
                if (state.LeaderSlain) return;
                state.LeaderSlain = true; state.LeaderSlainAt = DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime();
                FortLeaders.Loot(entity);
                entity.Items.AddItem(FortHeads.Make(title, orcs, LocationId));   // 0.21.1: his head, proof for fort quests
                DaggerfallUI.AddHUDText(string.Format("{0} is dead. {1} is clear: the {2} lose heart.", title, fort, orcs ? "orcs" : "brigands"), 5);
                GameManager.Instance.PlayerEntity.Notebook.AddNote(string.Format("I killed {0}, the {1} of {2}. With {3} gone, the fort is clear.",
                    title, orcs ? "warchief" : "bandit leader", fort, look.Female ? "her" : "him"));
                Debug.Log("[Forts] Leader slain: " + title + " at " + fort);
                FortMod.Guard("legends lord slain", () => FortLegends.LordSlain(LocationId, title, orcs));
            };
        }
        // The lord is dead: its garrison has scattered (raiders, archers, ballista crews; not prisoners, captives, hounds or ghosts).
        public int Disbanded { get; private set; }
        void Disband()
        {
            var raiders = new HashSet<int>(Plan.Enemies.Select(e => (int)e.Type)) { (int)MobileTypes.Archer, (int)MobileTypes.Barbarian, (int)MobileTypes.Orc };
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true))
            {
                var behaviour = e.GetComponent<DaggerfallEntityBehaviour>(); var entity = behaviour == null ? null : behaviour.Entity as EnemyEntity;
                if (entity == null) continue;
                int id = entity.MobileEnemy.ID;
                if (raiders.Contains(id) && !FortSoldierRegistry.IsSoldier(id)) { Destroy(e.gameObject); Disbanded++; }
            }
        }
    }

    // The lord's name in Info mode ("Cutterface, Bandit Leader").
    public class FortLeader : MonoBehaviour, IPlayerActivable
    {
        public string Title;
        public void Activate(RaycastHit hit)
        {
            if (GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Info && GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth > 0)
                DaggerfallUI.SetMidScreenText(Title);
        }
    }
}
