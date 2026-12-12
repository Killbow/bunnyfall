using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // The Daggerfall soldier: a custom class enemy (ID 1220; bit 7 set = class, clear of Daggerfall Enemy Expansion's
    // 256-398 and Arena in Daggerfall's 768+). Sprites ship in this mod as texture archives 9340/9341 (HD, corpse) and
    // 9342/9343 (vanilla resolution, Daggerfall palette); the "Soldiers / Sprites" setting picks the set.
    // 0.9.0 variants, same model and setting, four archives each from the first (HD, HD corpse, vanilla, vanilla corpse):
    // Mages Guild soldier 1221 (9344, Mageshold), Garrison soldier 1222 (9348, plain tabard: the backup for regions with no
    // lore crest) and Wayrest soldier 1223 (9352, UESP Daggerfall-era Wayrest crest, yellow tabard). Vocco 1224 (9356, the V of
    // its banner, maroon), Ilessan Hills 1225 (9360), Phrygias 1226 (9364) and Daenia 1227 (9368) carry generated crests in the
    // Daggerfall banner style; all newer soldiers wear their crest on the front only.
    public static class FortSoldierRegistry
    {
        public const int Id = 1220, MagesId = 1221, GarrisonId = 1222, WayrestId = 1223, VoccoId = 1224, IlessanId = 1225, PhrygiasId = 1226, DaeniaId = 1227, PrisonerId = 1228, Prisoner2Id = 1229, Prisoner3Id = 1230, Prisoner4Id = 1231, Prisoner5Id = 1232;
        public const string Name = "Daggerfall Soldier", MagesName = "Mages Guild Soldier";
        public const int FightersId = 1233, PrisonerRedguardId = 1234, RedguardId = 1235, NobleId = 1236;
        public const int KarenOrcId = 1536;
        public const int LadyKarenId = 1237;
        public const int RedNobleId = 1238, YellowNobleId = 1239;
        // Female nobles (owner, 0.16.0): elegantly_dressed_lady_3 in four looks (archives 9424-9439): brown gown and blonde hair,
        // blue and black, crimson and auburn, emerald and brunette; then a High Elf (1244, taller, golden skin, pale-gold bun, teal gown)
        // and a Dark Elf (1245, ashen skin, white bob, violet gown) with FAL TRELLIS heads (build/forts/noble-elves).
        public static readonly int[] LadyNobleIds = { 1240, 1241, 1242, 1243, 1244, 1245 };
        // More lords (0.16.0): the checkered tabard in silver and royal blue (1246) and gold and purple (1247).
        public const int BlueNobleId = 1246, PurpleNobleId = 1247;
        // 0.20.0 (owner, 2026-11-16): Hammerfell's own town nobles, replacing the others in every Hammerfell town fort (not the guild
        // forts). Lords 1408-1412 (knight_in_a_checkered_tabard/redguard_fod_1..5_1), ladies 1413-1418 (elegantly_dressed_lady/
        // fod_redguard_f_1..3_1, the first with darker skin, each in a second attire). Archives 9592-9635 (build/forts/noble-redguard).
        public static readonly int[] HammerfellLordIds = { 1408, 1409, 1410, 1411, 1412 };
        public static readonly int[] HammerfellLadyIds = { 1413, 1414, 1415, 1416, 1417, 1418 };
        // 0.19.0 (owner): guild nobles - Mages Guild forts' Master Wizard (cowled_old_man, golden-and-purple wizard hat) and the
        // Fighters Guild fort's Champion (ob_imperial_iron_guard_1, red guild insignia); Fort Bodius's warlord Bodius Copper-Beard
        // (old_nord_warrior/bodius_warlord1.blend); the kennel hound (an_timber_wolf, dark coat; a monster: ID bit 7 clear).
        public const int WizardNobleId = 1248, ChampionNobleId = 1249, BodiusId = 1250, HoundId = 1537;
        // Owner (2026-11-15): Fort Vocco's own noble, Duke Vocco (daggerfall_soldier/LordVocco_1.blend), a swordsman who casts fire.
        public const int VoccoNobleId = 1251;
        // Rendered from the owner's edited master_wizard.blend / fighters_champion.blend (build/forts/features-0.19, 2026-11-15).
        public const bool GuildNoblesReady = true;
        static readonly int[] LordIds = { NobleId, RedNobleId, YellowNobleId, BlueNobleId, PurpleNobleId };
        internal static readonly int[] FemalePrisonerKinds =
            { PrisonerId, Prisoner2Id, Prisoner3Id, Prisoner4Id, Prisoner5Id, PrisonerRedguardId };
        // 0.20.0 (owner): male prisoners from the owner's ANPC models (archives 9548-9575): Dunmer townsman, Dunmer villager,
        // Khajiit citizen (grey, and a brown-furred one in a burgundy shirt), the man in the (now brown) coat, Bosmer storyteller,
        // Khajiit caravan trader. Build: build/forts/leaders (slice.py, recolour.py, pack.sh).
        internal static readonly int[] MalePrisonerKinds = { 1269, 1270, 1271, 1272, 1273, 1274, 1275 };
        internal static readonly int[] PrisonerKinds = FemalePrisonerKinds.Concat(MalePrisonerKinds).ToArray();
        // Owner (2026-11-17): outlaws 1481-1487 (the Marshal's nervous man): the male prisoners' looks, same archives, with a vanilla
        // rogue's class and stats (DFU has no "bandit" enemy; its quests use Rogue/Thief/Burglar) and the prisoners' punch attack.
        internal static readonly int[] OutlawKinds = MalePrisonerKinds.Select(id => id + OutlawOffset).ToArray();
        const int OutlawOffset = 1481 - 1269;
        public static bool IsOutlaw(int id) { return OutlawKinds.Contains(id); }
        public static int PrisonerLookOf(int outlaw) { return outlaw - OutlawOffset; }
        // p_dunmer_villager, p_khajiit_citizen and p_khajiit_brown were packed with five attack frames, the other men with six.
        static bool FiveAttackFrames(int id) { int look = IsOutlaw(id) ? PrisonerLookOf(id) : id; return look >= 1270 && look <= 1272; }
        static readonly Dictionary<int, KeyValuePair<string, int>> kinds = new Dictionary<int, KeyValuePair<string, int>>
        {
            { Id, new KeyValuePair<string, int>(Name, 9340) }, { MagesId, new KeyValuePair<string, int>(MagesName, 9344) },
            { GarrisonId, new KeyValuePair<string, int>("Garrison Soldier", 9348) }, { WayrestId, new KeyValuePair<string, int>("Wayrest Soldier", 9352) },
            { VoccoId, new KeyValuePair<string, int>("Vocco Soldier", 9356) }, { IlessanId, new KeyValuePair<string, int>("Ilessan Hills Soldier", 9360) },
            { PhrygiasId, new KeyValuePair<string, int>("Phrygias Soldier", 9364) }, { DaeniaId, new KeyValuePair<string, int>("Daenia Soldier", 9368) },
            { PrisonerId, new KeyValuePair<string, int>("Prisoner", 9372) },   // 0.9.0 freed captives (FortPrisoners.cs), the ANPC peasant woman
            { Prisoner2Id, new KeyValuePair<string, int>("Prisoner", 9376) },   // 0.9.6 a second captive look (owner model df_sl1_2)
            { Prisoner3Id, new KeyValuePair<string, int>("Prisoner", 9380) },   // 0.9.7 a third captive look (owner model df_sl2_1)
            { Prisoner4Id, new KeyValuePair<string, int>("Prisoner", 9384) },   // 0.9.8 a fourth captive look (owner model df_sl3_1, tanned)
            { Prisoner5Id, new KeyValuePair<string, int>("Prisoner", 9388) },   // 0.9.9 a fifth captive look (owner model df_sl4_1, Dunmer skin)
            { FightersId, new KeyValuePair<string, int>("Fighters Guild Soldier", 9392) },
            { PrisonerRedguardId, new KeyValuePair<string, int>("Prisoner", 9396) },
            { RedguardId, new KeyValuePair<string, int>("Redguard Soldier", 9400) },
            { NobleId, new KeyValuePair<string, int>("Fort Noble", 9404) },
            { KarenOrcId, new KeyValuePair<string, int>("Fort Karis Orc Guard", 9408) },
            { LadyKarenId, new KeyValuePair<string, int>("Lady Karis", 9412) },
            { RedNobleId, new KeyValuePair<string, int>("Fort Noble", 9416) },
            { YellowNobleId, new KeyValuePair<string, int>("Fort Noble", 9420) },
            { 1240, new KeyValuePair<string, int>("Fort Noble", 9424) }, { 1241, new KeyValuePair<string, int>("Fort Noble", 9428) },
            { 1242, new KeyValuePair<string, int>("Fort Noble", 9432) }, { 1243, new KeyValuePair<string, int>("Fort Noble", 9436) },
            { 1244, new KeyValuePair<string, int>("Fort Noble", 9440) }, { 1245, new KeyValuePair<string, int>("Fort Noble", 9444) },
            { BlueNobleId, new KeyValuePair<string, int>("Fort Noble", 9448) }, { PurpleNobleId, new KeyValuePair<string, int>("Fort Noble", 9452) },
            { WizardNobleId, new KeyValuePair<string, int>("Fort Noble", 9460) }, { ChampionNobleId, new KeyValuePair<string, int>("Fort Noble", 9464) },
            { BodiusId, new KeyValuePair<string, int>("Bodius Copper-Beard", 9468) }, { VoccoNobleId, new KeyValuePair<string, int>("Fort Noble", 9476) }, { HoundId, new KeyValuePair<string, int>("Fort Hound", 9472) },
        };
        // 0.20.0: bandit leaders 1252-1268 (archives 9480-9547), male prisoners 1269-1275 (9548-9575), orc warchiefs 1538-1541
        // (9576-9591; monsters like Fort Karis's orc guard). Four archives each in the usual order: HD, HD corpse, vanilla, vanilla corpse.
        // 0.21.0 (owner, 2026-11-16): regional soldiers. High Rock 1420-1434 (archives 9636-9695): the Daggerfall soldier in a
        // tabard matched to its region's crest (front only). Dwynnen wears UESP's Daggerfall-era Dwynnen crest; the others have
        // generated crests (placement/soldier/crests/regions). Hammerfell 1435-1446 (archives 9696-9743): the Redguard soldier
        // with the turban, vest and sash in the region's colour, some in dark brown or black trousers (redguard_variant.py).
        // Build: build/forts/regional-soldiers (variants.txt, run.sh). Orsinium and the Wrothgarian Mountains keep the garrison.
        public static readonly string[] HighRockRegions = { "Dwynnen", "Glenpoint", "Anticlere", "Northmoor", "Menevia", "Alcaire", "Koegria",
            "Bhoriane", "Kambria", "Urvaius", "Ykalon", "Shalgora", "Gavaudon", "Tulune", "Glenumbra Moors" };
        public static readonly string[] HammerfellRegions = { "Sentinel", "Alik'r Desert", "Dragontail Mountains", "Lainlyn", "Abibon-Gora",
            "Tigonus", "Totambu", "Mournoth", "Satakalaam", "Ayasofya", "Bergama", "Antiphyllos" };
        public const int FirstHighRockId = 1420, FirstHammerfellId = 1435;
        public static bool IsRedguard(int id) { return id == RedguardId || (id >= FirstHammerfellId && id < FirstHammerfellId + HammerfellRegions.Length); }
        // The Redguard soldier a Hammerfell region fields: its own colours, else the red-turbaned one.
        public static int RedguardFor(string region)
        {
            int i = Array.IndexOf(HammerfellRegions, region); return i < 0 ? RedguardId : FirstHammerfellId + i;
        }
        // 0.21.0 (owner, 2026-11-17): the palace Marshals (Marshals in TownSoldiers), the owner's marshall_hr_1_1 / marshall_hm_1_1
        // models in the regional soldiers' colours: High Rock 1447-1467 (the first plain red, for regions with no crest; the
        // emblem on the front only), Hammerfell 1468-1480 (the first plain red; tabard border and shoulder sash in a matching trim).
        // Archives 9744-9879. Build: build/forts/marshals (marshals.txt, one.sh), placement/soldier/marshal_variant.py.
        public static readonly string[] MarshalHighRock = { null, "Daggerfall", "Wayrest", "Ilessan Hills", "Phrygias", "Daenia" };
        public const int FirstMarshalId = 1447, FirstHammerfellMarshalId = 1468, LastMarshalId = 1480;
        public static bool IsMarshal(int id) { return id >= FirstMarshalId && id <= LastMarshalId; }
        public static int MarshalFor(string region)
        {
            var highRock = MarshalHighRock.Concat(HighRockRegions).ToList();
            int i = highRock.IndexOf(region); if (i > 0) return FirstMarshalId + i;
            i = Array.IndexOf(HammerfellRegions, region); if (i >= 0) return FirstHammerfellMarshalId + 1 + i;
            int r = Array.IndexOf(MapsFile.RegionNames, region);
            return r >= 0 && r < MapsFile.RegionRaces.Length && MapsFile.RegionRaces[r] == 1 ? FirstHammerfellMarshalId : FirstMarshalId;
        }
        // 1.0.6 (owner, 2026-11-22): archers, the owner's FOD_HR_archer_1_1 / FOD_HF_archer_1_1 models (F:/_Projects/Dagerfall/Models/
        // FOD_Archers): a bow shot from range (the Oblivion bow attack, records 20-24) and a left-hand dagger stab up close. Every
        // fourth soldier of a town garrison or street patrol was its province's archer (1.0.7: walls, keep roofs, bands and cages instead). Archives 9880-9887.
        // Build: build/forts/archers (render.sh, pack.sh).
        public const int HighRockArcherId = 1488, HammerfellArcherId = 1489;
        // 1.0.7 (owner, 2026-11-23): regional archers 1490-1521, one for every soldier kind in its region's colours (ArcherSoldierKinds
        // order = build/forts/archers/archers.txt): the tunic (High Rock) or robe and turban (Hammerfell) in the soldier's colour, the
        // trousers (High Rock) or sash (Hammerfell) in a crest colour, the crest on the chest (archer_variant.py). Sprites 42010-42073, corpses 9900-9963 (11100-11227 until 1.2.0)
        // (11001-11599 is unclaimed in the registry; 10000-11000 is Ninelan's). The plain garrison and the red-turbaned Redguards
        // keep the base archers above. Build: build/forts/archers (archers.txt, regional.sh).
        public const int FirstRegionalArcherId = 1490;
        // 1.0.7 (owner, 2026-11-23): the Fighters Guild's Bounty Warden, one in every guild hall (FortBounty.cs): the owner's four
        // FOD_Bounty looks (F:/_Projects/Dagerfall/Models/FOD_Bounty), melee only. Enemies 1522-1525, sprites 42074-42081, corpses 9964-9971 (11228-11243 until 1.2.0).
        // Build: build/forts/bounty (render.sh).
        public const int FirstBountyWardenId = 1522, BountyWardenLooks = 4;
        public static bool IsBountyWarden(int id) { return id >= FirstBountyWardenId && id < FirstBountyWardenId + BountyWardenLooks; }
        public static readonly int[] ArcherSoldierKinds = new[] { Id, WayrestId, IlessanId, PhrygiasId, DaeniaId }
            .Concat(Enumerable.Range(FirstHighRockId, HighRockRegions.Length)).Concat(Enumerable.Range(FirstHammerfellId, HammerfellRegions.Length)).ToArray();
        static readonly string[] ArcherRegionNames = new[] { "Daggerfall", "Wayrest", "Ilessan Hills", "Phrygias", "Daenia" }
            .Concat(HighRockRegions).Concat(HammerfellRegions).ToArray();
        public static bool IsArcher(int id)
        {
            return id == HighRockArcherId || id == HammerfellArcherId || (id >= FirstRegionalArcherId && id < FirstRegionalArcherId + ArcherSoldierKinds.Length);
        }
        // The archer serving beside this soldier kind; 0 for garrisons that field none (Karis's orcs, the guild forts, Vocco's guard).
        public static int ArcherFor(int soldierKind)
        {
            if (soldierKind == KarenOrcId || soldierKind == FightersId || soldierKind == MagesId || soldierKind == VoccoId || IsArcher(soldierKind)) return 0;
            int i = Array.IndexOf(ArcherSoldierKinds, soldierKind);
            if (i >= 0) return FirstRegionalArcherId + i;
            return IsRedguard(soldierKind) ? HammerfellArcherId : HighRockArcherId;
        }
        // 1.0.7 (owner): archers serve in bands - a quest's soldiers, an army attacking a fort - and in cages, not in the garrisons or
        // street patrols (a fort town's archers are on its walls and keep roof: FortArchers.cs). A band's index-th member: every fourth
        // is an archer.
        public static int BandKind(int soldierKind, int index)
        {
            int archer = ArcherFor(soldierKind); return archer != 0 && index % 4 == 3 ? archer : soldierKind;
        }
        // A cage of captured soldiers: of two or three, the last is an archer.
        public static int[] CageBand(int soldierKind, int count)
        {
            int archer = ArcherFor(soldierKind);
            return Enumerable.Range(0, count).Select(i => archer != 0 && count > 1 && i == count - 1 ? archer : soldierKind).ToArray();
        }
        static FortSoldierRegistry()
        {
            kinds.Add(HighRockArcherId, new KeyValuePair<string, int>("High Rock Archer", 9880));
            kinds.Add(HammerfellArcherId, new KeyValuePair<string, int>("Hammerfell Archer", 9884));
            for (int i = 0; i < ArcherSoldierKinds.Length; i++) { kinds.Add(FirstRegionalArcherId + i, new KeyValuePair<string, int>(ArcherRegionNames[i] + " Archer", SplitSprites + 2 * i)); splitCorpse[FirstRegionalArcherId + i] = SplitCorpses + 2 * i; }
            for (int i = 0; i < BountyWardenLooks; i++) { int k = ArcherSoldierKinds.Length + i; kinds.Add(FirstBountyWardenId + i, new KeyValuePair<string, int>("Bounty Warden", SplitSprites + 2 * k)); splitCorpse[FirstBountyWardenId + i] = SplitCorpses + 2 * k; }
            for (int id = FirstMarshalId; id <= LastMarshalId; id++) kinds.Add(id, new KeyValuePair<string, int>("Marshal", 9744 + 4 * (id - FirstMarshalId)));
            for (int i = 0; i < HighRockRegions.Length; i++) kinds.Add(FirstHighRockId + i, new KeyValuePair<string, int>(HighRockRegions[i] + " Soldier", 9636 + 4 * i));
            for (int i = 0; i < HammerfellRegions.Length; i++) kinds.Add(FirstHammerfellId + i, new KeyValuePair<string, int>(HammerfellRegions[i] + " Soldier", 9696 + 4 * i));
            for (int id = 1252; id <= 1268; id++) kinds.Add(id, new KeyValuePair<string, int>(FortLeaders.BanditName, 9480 + 4 * (id - 1252)));
            foreach (int id in MalePrisonerKinds) kinds.Add(id, new KeyValuePair<string, int>("Prisoner", 9480 + 4 * (id - 1252)));
            foreach (int id in OutlawKinds) kinds.Add(id, new KeyValuePair<string, int>("Outlaw", kinds[PrisonerLookOf(id)].Value));
            for (int id = 1538; id <= 1541; id++) kinds.Add(id, new KeyValuePair<string, int>(FortLeaders.WarchiefName, 9576 + 4 * (id - 1538)));
            for (int id = 1408; id <= 1418; id++) kinds.Add(id, new KeyValuePair<string, int>("Fort Noble", 9592 + 4 * (id - 1408)));
        }
        public static IEnumerable<int> Kinds { get { return kinds.Keys; } }
        public static bool IsPrisoner(int id) { return PrisonerKinds.Contains(id); }
        public static bool IsFemale(int id) { return FemalePrisonerKinds.Contains(id) || id == LadyKarenId || LadyNobleIds.Contains(id) || HammerfellLadyIds.Contains(id) || FortLeaders.IsFemaleLeader(id) || IsBountyWarden(id); }
        public static bool IsNoble(int id) { return LordIds.Contains(id) || HammerfellLordIds.Contains(id) || HammerfellLadyIds.Contains(id) || id == LadyKarenId || LadyNobleIds.Contains(id) || id == WizardNobleId || id == ChampionNobleId || id == VoccoNobleId; }
        // A town fort's court noble: one of the six ladies and five lords by location ID (id % 11 reaches every noble among
        // the 25 town forts: 13 ladies, 12 lords). maleOnly: Fort Vocco's lord.
        public static int NobleFor(int locationId, bool maleOnly = false, bool hammerfell = false)
        {
            if (hammerfell)
            {
                if (maleOnly) return HammerfellLordIds[locationId % HammerfellLordIds.Length];
                int h = locationId % (HammerfellLordIds.Length + HammerfellLadyIds.Length);
                return h < HammerfellLordIds.Length ? HammerfellLordIds[h] : HammerfellLadyIds[h - HammerfellLordIds.Length];
            }
            if (maleOnly) return LordIds[locationId % LordIds.Length];
            int i = locationId % (LadyNobleIds.Length + LordIds.Length);
            return i < LadyNobleIds.Length ? LadyNobleIds[i] : LordIds[i - LadyNobleIds.Length];
        }
        // The soldier a town in this region fields: its own crest where Daggerfall had one, else the plain garrison.
        public static int ForRegion(string region)
        {
            switch (region)
            {
                case "Daggerfall": return Id;
                case "Wayrest": return WayrestId;           // yellow tabard, Daggerfall-era Wayrest crest (front only)
                case "Ilessan Hills": return IlessanId;     // apple tree crest (generated, Daggerfall banner style)
                case "Phrygias": return PhrygiasId;         // pine tree crest
                case "Daenia": return DaeniaId;             // castle tower crest
                default:
                    int i = Array.IndexOf(HighRockRegions, region); if (i >= 0) return FirstHighRockId + i;
                    // Redguard regions without colours of their own (Dak'fron, Kairou, ...) field the red-turbaned soldier.
                    int r = Array.IndexOf(MapsFile.RegionNames, region);
                    return HammerfellRegions.Contains(region) || (r >= 0 && r < MapsFile.RegionRaces.Length && MapsFile.RegionRaces[r] == 1) ? RedguardFor(region) : GarrisonId;
            }
        }
        static bool vanilla = true;   // the setting's default
        public static bool Vanilla { get { return vanilla; } }
        public static int Archive { get { return ArchiveOf(Id); } }
        public static int CorpseArchive { get { return CorpseOf(Id); } }
        // 1.2.0 (owner 2026-11-24): archers' and Bounty Wardens' art is split. Their sprites are in the owner's image block
        // (42010-42081: HD, vanilla per kind; 42000-42001 are the items'), their corpses at 9900-9971 (HD, vanilla): DFU packs a
        // corpse archive as archive << 16 in an int (EnemyBasics.CorpseTexture), so a corpse archive must stay below 32768. Until 1.2.0
        // both lived in 4-archive blocks at 11100-11243 (owner: 11100-11250 no longer used). tools/split-sprite-archives.py.
        public const int SplitSprites = 42010, SplitCorpses = 9900;
        static readonly Dictionary<int, int> splitCorpse = new Dictionary<int, int>();
        public static int ArchiveOf(int id)
        {
            if (splitCorpse.ContainsKey(id)) return kinds[id].Value + (Vanilla ? 1 : 0);
            return kinds[id].Value + ((id == KarenOrcId ? !Vanilla : Vanilla) ? 2 : 0);
        }
        public static int CorpseOf(int id) { int corpse; return splitCorpse.TryGetValue(id, out corpse) ? corpse + (Vanilla ? 1 : 0) : ArchiveOf(id) + 1; }
        public static string NameOf(int id) { return kinds[id].Key; }
        internal static bool IsKind(int id) { return kinds.ContainsKey(id); }

        public static void SetSprites(bool vanilla)
        {
            FortSoldierRegistry.vanilla = vanilla;
            bool inGame = GameManager.HasInstance && GameManager.Instance.IsPlayingGame();
            foreach (int id in kinds.Keys)
            {
                var definition = Register(id);
                if (inGame) GameObjectHelper.EnemyDict[id] = definition;
            }
            // Soldiers already in the world switch at once.
            foreach (var soldier in FortMod.Enemies<FortSoldier>()) soldier.ApplySprites();
            // 0.19.0: the hounds and Bodius Copper-Beard carry no FortSoldier; they switch here.
            foreach (var enemy in FortMod.Enemies<DaggerfallEnemy>())
            {
                if (enemy.MobileUnit == null || enemy.GetComponent<FortSoldier>() != null) continue;
                int id = enemy.MobileUnit.Enemy.ID;
                if (id != HoundId && id != BodiusId && !FortLeaders.IsLeader(id) && !IsOutlaw(id)) continue;
                var motor = enemy.GetComponent<EnemyMotor>();
                var mobile = Register(id); mobile.Gender = IsFemale(id) ? MobileGender.Female : MobileGender.Male;
                enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
                enemy.MobileUnit.SetEnemy(DaggerfallUnity.Instance, mobile, motor != null && motor.IsHostile ? MobileReactions.Hostile : MobileReactions.Passive, 0);
            }
            if (inGame) { FortMod.RefreshKarenCorpses(); FortMod.RefreshFallenSoldiers(); }
        }
        // 0.21.2 fix: every Forts enemy kind in DFU's enemy table before a save is restored. Restored prisoners, captives and other
        // custom enemies were rebuilt before their kind was registered (it was only added in game or lazily), so they came back
        // without an entity and the fort failed to build.
        // Re-adds only the kinds missing from DFU's enemy table (other mods may rebuild it), before a fort restores its enemies.
        internal static void EnsureRegistered()
        {
            foreach (int id in kinds.Keys.ToList())
                if (!GameObjectHelper.EnemyDict.ContainsKey(id))
                    try { GameObjectHelper.EnemyDict[id] = Register(id); }
                    catch (System.Exception e) { Debug.LogWarning("[Forts] Enemy kind " + id + " not registered: " + e.Message); }
        }
        internal static void RegisterAll()
        {
            foreach (int id in kinds.Keys.ToList())
                try { GameObjectHelper.EnemyDict[id] = Register(id); }
                catch (System.Exception e) { Debug.LogWarning("[Forts] Enemy kind " + id + " not registered: " + e.Message); }
        }
        // Idempotent: safe to call again after other mods rebuild the enemy table.
        public static MobileEnemy Register(int id = Id)
        {
            bool orc = id == KarenOrcId, hound = id == HoundId;
            var look = FortLeaders.Look(id);
            var template = look != null ? look.Template : orc ? MobileTypes.Orc : hound ? MobileTypes.SabertoothTiger : IsPrisoner(id) ? MobileTypes.Thief : IsOutlaw(id) ? MobileTypes.Rogue : IsArcher(id) ? MobileTypes.Archer : id == BodiusId ? MobileTypes.Barbarian : MobileTypes.Knight;
            var soldier = EnemyBasics.Enemies.First(e => e.ID == (int)template);
            string name = NameOf(id);
            soldier.ID = id; soldier.MaleTexture = ArchiveOf(id); soldier.FemaleTexture = ArchiveOf(id);
            soldier.CorpseTexture = EnemyBasics.CorpseTexture(CorpseOf(id), 0);
            if (look == null && !IsOutlaw(id)) soldier.Team = MobileTeams.CityWatch;   // outlaws keep the rogue's team   // leaders keep their template's team (FortLevel.LinkLeader sets the fort's)
            soldier.Behaviour = MobileBehaviour.General;
            soldier.HasIdle = true; soldier.HasRangedAttack1 = false; soldier.HasRangedAttack2 = false; soldier.CastsMagic = false;
            if (!orc) soldier.PrimaryAttackAnimFrames = new[] { 0, 1, 2, -1, 3, 4, 5 };
            if (FiveAttackFrames(id)) soldier.PrimaryAttackAnimFrames = new[] { 0, 1, 2, -1, 3, 4 };
            // 1.0.4: one attack animation only. Roleplay & Realism's enemy appearances give the class templates second and third
            // attacks whose frames Forts' sprites do not have.
            soldier.ChanceForAttack2 = soldier.ChanceForAttack3 = soldier.ChanceForAttack4 = soldier.ChanceForAttack5 = 0;
            if (hound)
            {
                // A big guard dog, not a sabertooth: dog-sized health and bite, its bark and growl.
                soldier.Team = MobileTeams.PlayerEnemy; soldier.Behaviour = MobileBehaviour.General;
                soldier.PrimaryAttackAnimFrames = new[] { 0, 1, 2, -1, 3, 4 };   // five rendered bite frames (an_timber_wolf attack_1)
                soldier.MinHealth = 18; soldier.MaxHealth = 32; soldier.MinDamage = 2; soldier.MaxDamage = 7; soldier.MinDamage2 = 0; soldier.MaxDamage2 = 0;
                soldier.MinDamage3 = 0; soldier.MaxDamage3 = 0; soldier.Level = 4; soldier.ArmorValue = 6; soldier.Weight = 400;
                soldier.MoveSound = (int)SoundClips.AnimalDog; soldier.BarkSound = (int)SoundClips.AnimalDog; soldier.AttackSound = (int)SoundClips.EnemyWerewolfAttack;
                soldier.HearingModifier = 4; soldier.SightModifier = 2;
            }
            if (id == WizardNobleId || id == ChampionNobleId) soldier.PrimaryAttackAnimFrames = new[] { 0, 1, 2, -1, 3, 4 };   // five rendered attack frames
            if (id == VoccoNobleId)
            {
                // Fire spells with his cast_1 frames (spell records 20-24).
                soldier.CastsMagic = true; soldier.HasSpellAnimation = true; soldier.SpellAnimFrames = new[] { 0, 1, 2, 3, 4 };
            }
            if (id == WizardNobleId)
            {
                // Owner: hostile spells. Cast frames (cowled_old_man cast_1) are the spell records 20-24.
                soldier.CastsMagic = true; soldier.HasSpellAnimation = true; soldier.SpellAnimFrames = new[] { 0, 1, 2, 3 };
            }
            if (look != null) look.Apply(ref soldier);
            if (IsArcher(id))
            {
                // cast_1 = the bow shot (6 of its 8 frames, records 20-24): the arrow leaves after full draw, before the release frame.
                soldier.HasRangedAttack1 = true; soldier.RangedAttackAnimFrames = new[] { 0, 1, 2, 3, -1, 4, 5 };
            }
            if (id == BodiusId) { soldier.MinHealth = 180; soldier.MaxHealth = 220; soldier.MinDamage = 8; soldier.MaxDamage = 22; soldier.Level = 18; soldier.ArmorValue = 0; }
            if (LadyNobleIds.Contains(id) || IsBountyWarden(id))   // 1.0.7: the Bounty Warden is a woman (owner)
            {
                soldier.BarkSound = (int)SoundClips.EnemyHumanMove;
                soldier.AttackSound = (int)SoundClips.BretonFemalePain1;
            }
            if (id == LadyKarenId)
            {
                soldier.CastsMagic = true;
                soldier.HasSpellAnimation = true;
                soldier.BarkSound = (int)SoundClips.EnemyHumanMove;
                soldier.AttackSound = (int)SoundClips.BretonFemalePain1;
                soldier.PrimaryAttackAnimFrames = Enumerable.Range(0, 14).Take(8).Concat(new[] { -1 }).Concat(Enumerable.Range(8, 6)).ToArray();
                soldier.SpellAnimFrames = Enumerable.Range(0, 8).ToArray();
            }
            var list = new List<MobileEnemy>(EnemyBasics.Enemies); list.RemoveAll(e => e.ID == id); list.Add(soldier); EnemyBasics.Enemies = list.ToArray();
            if (DaggerfallEntity.GetCustomCareerTemplate(id) == null)
            {
                var career = look != null ? look.Career() : orc ? DaggerfallEntity.GetMonsterCareerTemplate(MonsterCareers.Orc) :
                    hound ? DaggerfallEntity.GetMonsterCareerTemplate(MonsterCareers.SabertoothTiger) :
                    id == BodiusId ? DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Barbarian) :
                    id == WizardNobleId ? DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Mage) :
                    id == VoccoNobleId ? DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Spellsword) :
                    IsArcher(id) ? DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Archer) :
                    DaggerfallEntity.GetClassCareerTemplate(IsPrisoner(id) ? ClassCareers.Thief : IsOutlaw(id) ? ClassCareers.Rogue : ClassCareers.Knight);
                if (career != null) { career.Name = name; DaggerfallEntity.RegisterCustomCareerTemplate(id, career); }
            }
            // Quest foe table: quests can name the soldier (added once; Daggerfall Enemy Expansion adds its own rows).
            if (!IsPrisoner(id) && !IsOutlaw(id) && !hound && QuestMachine.Instance != null && QuestMachine.Instance.FoesTable != null && !QuestMachine.Instance.FoesTable.HasValue(name))
                QuestMachine.Instance.FoesTable.AddIntoTable(new[] { id + ", " + name });
            return soldier;
        }
        // Owner (0.19.0): the guild nobles and Bodius are formidable. DFU levels custom class enemies to the player and ignores the
        // definition's health, so they are raised after they are made: well above the player, much tougher, and (the wizard) the
        // ancient lich's spells with a deep pool of magicka. Applied when the actor is first made (saves keep it).
        static readonly byte[] VoccoSpells = { 0x0E, 0x19 };   // fire: as the fire daedra casts
        static readonly byte[] WizardSpells = { 0x08, 0x0A, 0x0E, 0x10, 0x14, 0x19, 0x1D, 0x1F, 0x22, 0x3C };
        // DFU's enemy save data keeps health but not level, stats, skills or spells: re-linked actors are set up again with
        // fresh = false (their saved health stays). 2026-11-16 fix: before, a reloaded noble or Bodius fought at the player's level.
        public static void Empower(GameObject go, int id, bool fresh = true)
        {
            var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity; if (entity == null) return;
            int player = GameManager.Instance.PlayerEntity.Level, level, health;
            if (id == WizardNobleId) { level = Mathf.Max(player + 6, 14); health = 80 + level * 6; }
            else if (id == ChampionNobleId) { level = Mathf.Max(player + 7, 15); health = 150 + level * 9; }
            else if (id == BodiusId) { level = Mathf.Max(player + 8, 16); health = 200 + level * 10; }
            else if (id == VoccoNobleId) { level = Mathf.Max(player + 7, 15); health = 150 + level * 9; }
            else return;
            entity.Level = level; if (fresh) { entity.MaxHealth = health; entity.CurrentHealth = health; }
            var stats = entity.Stats; var skills = entity.Skills;
            System.Action<DFCareer.Stats, int> stat = (s, v) => stats.SetPermanentStatValue(s, Mathf.Max(v, stats.GetPermanentStatValue(s)));
            System.Action<DFCareer.Skills, int> skill = (s, v) => skills.SetPermanentSkillValue(s, (short)Mathf.Max(v, skills.GetPermanentSkillValue(s)));
            if (id == WizardNobleId)
            {
                stat(DFCareer.Stats.Intelligence, 95); stat(DFCareer.Stats.Willpower, 90); stat(DFCareer.Stats.Agility, 60);
                foreach (var s in new[] { DFCareer.Skills.Destruction, DFCareer.Skills.Alteration, DFCareer.Skills.Restoration, DFCareer.Skills.Mysticism,
                    DFCareer.Skills.Illusion, DFCareer.Skills.Thaumaturgy }) skill(s, 95);
                skill(DFCareer.Skills.BluntWeapon, 60); skill(DFCareer.Skills.Dodging, 60);
                for (int i = entity.GetSpells().Length - 1; i >= 0; i--) entity.DeleteSpell(i);
                entity.SetEnemySpells(WizardSpells);
                entity.MaxMagicka = Mathf.Max(entity.MaxMagicka, 400); entity.CurrentMagicka = entity.MaxMagicka;
            }
            else if (id == VoccoNobleId)
            {
                stat(DFCareer.Stats.Strength, 90); stat(DFCareer.Stats.Endurance, 90); stat(DFCareer.Stats.Agility, 80); stat(DFCareer.Stats.Intelligence, 80);
                foreach (var s in new[] { DFCareer.Skills.LongBlade, DFCareer.Skills.ShortBlade, DFCareer.Skills.CriticalStrike, DFCareer.Skills.Dodging }) skill(s, 90);
                skill(DFCareer.Skills.Destruction, 90);
                for (int i = entity.GetSpells().Length - 1; i >= 0; i--) entity.DeleteSpell(i);
                entity.SetEnemySpells(VoccoSpells);
                entity.MaxMagicka = Mathf.Max(entity.MaxMagicka, 250); entity.CurrentMagicka = entity.MaxMagicka;
            }
            else
            {
                stat(DFCareer.Stats.Strength, 95); stat(DFCareer.Stats.Endurance, 95); stat(DFCareer.Stats.Agility, 80); stat(DFCareer.Stats.Speed, 75);
                foreach (var s in new[] { DFCareer.Skills.LongBlade, DFCareer.Skills.BluntWeapon, DFCareer.Skills.Axe, DFCareer.Skills.CriticalStrike,
                    DFCareer.Skills.Dodging, DFCareer.Skills.HandToHand }) skill(s, 92);
            }
        }
        public static bool Registered { get { return EnemyBasics.Enemies.Any(e => e.ID == Id); } }
        public static bool IsSoldier(int id) { return kinds.ContainsKey(id); }
    }

    // Wanders like a townsperson; on the PlayerAlly team it fights monsters it sees with DFU's own combat AI.
    // When the player attacks it, DFU's EnemyMotor makes it hostile and restores its own team; nearby soldiers join in.
    public class FortSoldier : MonoBehaviour
    {
        public Vector3 Home; public float Radius = 6, Speed = 1.3f;
        // 0.9.1: a posted guard (Fort Vocco's keep door) stands at Home facing PostYaw instead of wandering; it still fights.
        public bool Posted; public float PostYaw;
        // 0.9.1: points walked in order before wandering (a freed prisoner's way out of her cage).
        public readonly Queue<Vector3> Route = new Queue<Vector3>();
        float routeStuck;
        public int Kind = FortSoldierRegistry.Id;   // which soldier (Daggerfall or Mages Guild), from its enemy definition
        // 0.9.0 prisoners reuse this walker: Peaceful never fights; while Held() it stands still (in its cage).
        public bool Peaceful; public System.Func<bool> Held;
        // 0.19.0: a freed captive soldier keeps near this (the player) when not fighting.
        public Transform Follow;
        internal FortLevel NobleFort;
        // 1.0.2 (owner playtest): the team a hostile soldier fights on. A palace's or castle's soldiers take its own guards' team
        // (TownSoldiers), or DFU's enemy infighting sets the two against each other instead of against the player.
        internal MobileTeams HostileTeam = MobileTeams.CityWatch;
        int nobleStep = -1;
        bool nobleDaytime;
        public void SetTeam(MobileTeams team) { if (entity == null || entity.Entity == null) { pendingTeam = team; return; } entity.Entity.Team = team; SetDefinitionTeam(team); }
        // 0.21.2 fix: just after a native save load DFU can restore an enemy before its entity exists; Init and SetTeam then wait
        // for it (Update) instead of throwing, which made the whole fort fail to build.
        bool initPending; MobileTeams? pendingTeam;
        public bool Hostile { get { return motor != null && motor.IsHostile; } }
        public bool Wandering { get; private set; }
        EnemyMotor motor; EnemySenses senses; CharacterController body; DaggerfallEnemy enemy; DaggerfallEntityBehaviour entity;
        Vector3 goal, lastPos; float wait, stuck; bool alerted, paused, loading; int frames;
        static readonly System.Reflection.FieldInfo mobileField = typeof(EnemyEntity).GetField("mobileEnemy", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        public string State { get { return "frames=" + frames + " wait=" + wait.ToString("0.0") + " goal=" + Vector3.Distance(goal, transform.position).ToString("0.0") + " motor=" + (motor != null && motor.enabled) + " target=" + (senses != null && senses.Target != null ? senses.Target.name : "none") + " hostile=" + Hostile + " team=" + (entity != null ? entity.Entity.Team.ToString() : "?") + " defTeam=" + DefinitionTeam + " paused=" + paused + " loading=" + loading + " dt=" + Time.deltaTime.ToString("0.000") + " active=" + gameObject.activeInHierarchy + "/" + enabled + " id=" + GetInstanceID(); } }
        MobileTeams DefinitionTeam { get { return entity == null ? MobileTeams.PlayerEnemy : ((EnemyEntity)entity.Entity).MobileEnemy.Team; } }
        // DFU's target selection reads the enemy definition's team: PlayerAlly while peaceful lets the soldier fight monsters
        // without the Enemy Infighting option; once hostile it must not be PlayerAlly or the soldier would never target the player.
        void SetDefinitionTeam(MobileTeams team)
        {
            var e = (EnemyEntity)entity.Entity; if (mobileField == null || e.MobileEnemy.Team == team) return;
            var m = e.MobileEnemy; m.Team = team; mobileField.SetValue(e, m);
        }

        public void Init(Vector3 home)
        {
            Home = home; motor = GetComponent<EnemyMotor>(); senses = GetComponent<EnemySenses>(); body = GetComponent<CharacterController>();
            enemy = GetComponent<DaggerfallEnemy>(); entity = GetComponent<DaggerfallEntityBehaviour>(); if (entity == null || entity.Entity == null) { initPending = true; return; } Kind = ((EnemyEntity)entity.Entity).MobileEnemy.ID;
            if (NobleFort != null) ((EnemyEntity)entity.Entity).SuppressInfighting = true;
            // 0.19.0: DFU sizes the body from the sprite; the Master Wizard's tall hat must not make him too tall for stairs and doors.
            // 1.0.2: Marshals (x1.08) and soldiers (x1.04) were drawn bigger (owner); their bodies keep the same cap.
            if (body.height > 2.05f) { body.center += Vector3.up * ((2.05f - body.height) / 2); body.height = 2.05f; }
            if (!Peaceful && !motor.IsHostile) SetTeam(MobileTeams.PlayerAlly);
            wait = UnityEngine.Random.Range(0.5f, 3f); goal = transform.position; lastPos = goal;
        }
        public void ApplySprites()
        {
            if (enemy == null || enemy.MobileUnit == null) return;
            var mobile = FortSoldierRegistry.Register(Kind); mobile.Gender = FortSoldierRegistry.IsFemale(Kind) ? MobileGender.Female : MobileGender.Male;
            // SetEnemy forces Move but keeps the frame index: a 9-frame idle or 14-frame cast would overflow the 8-frame walk.
            enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
            enemy.MobileUnit.SetEnemy(DaggerfallUnity.Instance, mobile, Hostile ? MobileReactions.Hostile : MobileReactions.Passive, 0);
        }
        void OnDisable()
        {
            // Native EnemyDeath can deactivate the noble before the next Update after a killing blow.
            if (NobleFort != null && NobleFort.isActiveAndEnabled && entity.Entity.CurrentHealth <= 0)
                CheckNobleAttack(GameManager.Instance.PlayerEntityBehaviour);
        }

        internal static void OnNobleDeath(object sender, EventArgs args)
        {
            var noble = ((EnemyDeath)sender).GetComponent<FortSoldier>();
            if (noble == null || noble.NobleFort == null || !noble.Hostile ||
                noble.entity.Entity.Team == MobileTeams.PlayerAlly) return;
            if (FortConquest.KilledInWar(noble.NobleFort)) return;   // 0.23.0: war, not murder (the conquest charges its own cost)

            // DFU's death event has no killer argument. A direct player attack puts the noble into combat with the player.
            var gm = GameManager.Instance;
            if (noble.senses.Target != gm.PlayerEntityBehaviour) return;

            const int loss = 5;
            var player = gm.PlayerEntity;
            switch (noble.NobleFort.Plan.Special)
            {
                case "MagesRetreat":
                    player.FactionData.ChangeReputation(MagesGuild.FactionId, -loss);
                    break;
                case "FightersRetreat":
                    player.FactionData.ChangeReputation(FightersGuild.FactionId, -loss);
                    break;
                default:
                    int region = gm.PlayerGPS.CurrentRegionIndex;
                    if (region >= 0 && region < player.RegionData.Length)
                        player.RegionData[region].LegalRep = (short)Mathf.Max(-100, player.RegionData[region].LegalRep - loss);
                    break;
            }
        }

        void CheckNobleAttack(DaggerfallEntityBehaviour player)
        {
            if (alerted || !Hostile) return;
            if (entity.Entity.Team == MobileTeams.PlayerAlly) return;
            DefendAgainst(player);
            foreach (var guard in NobleFort.Defenders)
                if (guard != null && guard.isActiveAndEnabled && guard.entity.Entity.CurrentHealth > 0)
                    guard.DefendAgainst(player);
        }
        internal void DefendAgainst(DaggerfallEntityBehaviour player)
        {
            alerted = true;
            motor.MakeEnemyHostileToAttacker(player);
            SetTeam(HostileTeam);
            Engage(player);
            motor.enabled = true;
        }
        void Update()
        {
            if (initPending)
            {
                if (entity == null || entity.Entity == null) return;
                initPending = false; Init(Home);
                if (pendingTeam.HasValue) { var team = pendingTeam.Value; pendingTeam = null; SetTeam(team); }
            }
            if (motor == null) return;
            paused = GameManager.IsGamePaused; loading = SaveLoadManager.Instance.LoadInProgress;
            if (Time.deltaTime <= 0) return;   // DFU's pause stops time; no extra pause/load gate needed
            var player = GameManager.Instance.PlayerEntityBehaviour;
            // DFU's area-wide alert only sets IsHostile. A direct attack also removes the target from PlayerAlly.
            if (Hostile && !Peaceful && entity.Entity.Team == MobileTeams.PlayerAlly) motor.IsHostile = false;
            if (NobleFort != null) CheckNobleAttack(player);
            if (Route.Count == 0 && body != null && !body.enabled) body.enabled = true;   // a slip past an obstacle never outlives the route
            if (entity.Entity.CurrentHealth <= 0) { motor.enabled = true; body.enabled = true; Route.Clear(); return; }
            if (Peaceful)
            {
                motor.enabled = false;
                if (Held != null && Held()) { enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle); body.SimpleMove(Vector3.zero); return; }
                Wander(Time.deltaTime); return;
            }
            if (NobleFort != null && !Hostile)
            {
                motor.enabled = false;
                WalkNobleRoute();
                return;
            }
            // 0.19.0 (owner): a freed captive first walks clear of his cage (his Route), then joins the fight.
            if (Route.Count > 0 && !Hostile) { motor.enabled = false; Wander(Time.deltaTime); return; }
            frames++;
            // DFU's ally scan points a peaceful soldier at a comrade the player has angered, and an alerted one can keep that
            // target: a soldier never fights a comrade; seeing one in a fight, it takes on the player instead.
            if (senses.Target != null && senses.Target != player && senses.Target.GetComponent<FortSoldier>() != null)
            {
                if (!Hostile) motor.MakeEnemyHostileToAttacker(player);
                SetDefinitionTeam(HostileTeam); Engage(player);
            }
            if (Hostile && !alerted) { alerted = true; SetDefinitionTeam(HostileTeam); Alert(player); }
            if (Hostile && entity.Entity.Team != MobileTeams.PlayerAlly && entity.Entity.Team != HostileTeam) SetTeam(HostileTeam);
            if (!Hostile && (senses.Target == null || senses.Target == player)) Engage(NearestMonster());
            bool fighting = Hostile || (senses.Target != null && senses.Target != player);
            if (fighting || GameManager.Instance.DisableAI) { if (Wandering) Stop(); motor.enabled = true; return; }
            motor.enabled = false; Wander(Time.deltaTime);
        }
        // A hostile monster within 12 m in plain sight, if any (DFU's own ally scan can take a while to notice one).
        DaggerfallEntityBehaviour NearestMonster()
        {
            if ((frames % 15) != 0) return null;
            DaggerfallEntityBehaviour best = null; float bestD = 12;
            foreach (var m in FortMod.Enemies<EnemyMotor>())
            {
                if (m == motor || !m.IsHostile || m.GetComponent<FortSoldier>() != null) continue;
                var b = m.GetComponent<DaggerfallEntityBehaviour>(); if (b == null || b.Entity == null || b.Entity.CurrentHealth <= 0 || b.Entity.Team == MobileTeams.PlayerAlly) continue;
                float d = Vector3.Distance(b.transform.position, transform.position); if (d >= bestD) continue;
                RaycastHit hit; Vector3 eye = transform.position + Vector3.up * .6f;
                if (Physics.Linecast(eye, b.transform.position, out hit, ~(1 << gameObject.layer), QueryTriggerInteraction.Ignore) && !hit.collider.transform.IsChildOf(b.transform)) continue;
                best = b; bestD = d;
            }
            return best;
        }
        // Point DFU's combat at a monster, as EnemyMotor.MakeEnemyHostileToAttacker does for an attacker.
        void Engage(DaggerfallEntityBehaviour monster)
        {
            if (monster == null) return;
            senses.Target = monster; senses.SecondaryTarget = monster;
            senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = monster.transform.position;
            motor.GiveUpTimer = 200;
        }
        void Alert(DaggerfallEntityBehaviour player)
        {
            foreach (var other in FortMod.Enemies<FortSoldier>())
                if (other != this && !other.Peaceful && other.NobleFort == null && (!other.Hostile || other.entity.Entity.Team == MobileTeams.PlayerAlly) &&
                    Vector3.Distance(other.transform.position, transform.position) < 25)
                {
                    // MakeEnemyHostileToAttacker keeps a target already in sight; point them at the player explicitly.
                    other.motor.MakeEnemyHostileToAttacker(player);
                    other.SetDefinitionTeam(other.HostileTeam);
                    other.Engage(player);
                }
        }
        void WalkNobleRoute()
        {
            var points = NobleFort.NobleRoute;
            var root = NobleFort.transform;
            float feetOffset = body.height / 2 - body.center.y;
            Vector3 feet = root.InverseTransformPoint(transform.position - Vector3.up * feetOffset);
            bool daytime = FortLevel.NobleDaytime;
            int end = daytime ? points.Length - 1 : 0;
            int direction = daytime ? 1 : -1;
            Home = root.TransformPoint(points[end]);
            if (nobleStep < 0 || nobleDaytime != daytime)
            {
                // Saves record the actor's position. Rejoin the closest segment, including on a spiral between landings.
                float best = float.MaxValue;
                for (int i = 0; i < points.Length - 1; i++)
                {
                    Vector3 segment = points[i + 1] - points[i];
                    float fraction = Mathf.Clamp01(Vector3.Dot(feet - points[i], segment) / segment.sqrMagnitude);
                    float distance = (feet - (points[i] + segment * fraction)).sqrMagnitude;
                    if (distance >= best) continue;
                    best = distance;
                    nobleStep = daytime ? i + 1 : i;
                }
                nobleDaytime = daytime;
            }
            Vector3 next = points[nobleStep] - feet;
            float height = next.y;
            next.y = 0;
            if (next.sqrMagnitude < 0.04f && Mathf.Abs(height) < 0.38f)
            {
                if (nobleStep == end)
                {
                    Wandering = false;
                    transform.rotation = Quaternion.Euler(0, PostYaw, 0);
                    enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle);
                    body.SimpleMove(Vector3.zero);
                    return;
                }
                nobleStep += direction;
                next = Vector3.ProjectOnPlane(points[nobleStep] - feet, Vector3.up);
            }
            Vector3 heading = root.TransformDirection(next.normalized);
            Wandering = true;
            if (heading != Vector3.zero) transform.rotation = Quaternion.LookRotation(heading);
            enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
            body.SimpleMove(heading * Speed);
        }
        void Wander(float dt)
        {
            Wandering = true;
            if (Route.Count > 0)
            {
                Vector3 next = Route.Peek() - transform.position; next.y = 0;
                if (next.magnitude < 0.35f) { Route.Dequeue(); wait = Route.Count == 0 ? 0.5f : 0; routeStuck = 0; body.enabled = true; return; }
                transform.rotation = Quaternion.LookRotation(next.normalized); enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
                // Blocked on the way out (the cage bench, a fellow prisoner): she slips past instead of pressing on.
                routeStuck += dt;
                if (routeStuck > 1.2f) { body.enabled = false; transform.position += next.normalized * Speed * dt; }
                else
                {
                    Vector3 before = transform.position; body.SimpleMove(next.normalized * Speed);
                    if ((transform.position - before).magnitude > Speed * dt * 0.5f) routeStuck = 0;
                }
                return;
            }
            if (Follow != null)
            {
                Vector3 lead = Follow.position - transform.position; lead.y = 0; float far = lead.magnitude;
                if (far > 2.6f && far < 40)
                {
                    transform.rotation = Quaternion.LookRotation(lead.normalized); enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
                    body.SimpleMove(lead.normalized * (far > 7 ? 4.0f : 2.4f)); return;
                }
                enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle); body.SimpleMove(Vector3.zero); return;
            }
            if (Posted)
            {
                Vector3 back = Home - transform.position; back.y = 0;
                if (back.magnitude > 0.15f) { transform.rotation = Quaternion.LookRotation(back.normalized); enemy.MobileUnit.ChangeEnemyState(MobileStates.Move); body.SimpleMove(back.normalized * Speed); return; }
                transform.rotation = Quaternion.Euler(0, PostYaw, 0); enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle); body.SimpleMove(Vector3.zero); return;
            }
            if (wait > 0)
            {
                wait -= dt; enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle); body.SimpleMove(Vector3.zero);
                if (wait <= 0) PickGoal();
                return;
            }
            Vector3 to = goal - transform.position; to.y = 0;
            if (to.magnitude < 0.4f) { wait = UnityEngine.Random.Range(2f, 6f); return; }
            Vector3 dir = to.normalized; transform.rotation = Quaternion.LookRotation(dir);
            enemy.MobileUnit.ChangeEnemyState(MobileStates.Move); body.SimpleMove(dir * Speed);
            stuck += dt;
            if (stuck > 1.5f) { if (Vector3.Distance(lastPos, transform.position) < 0.15f) wait = 1; stuck = 0; lastPos = transform.position; }
        }
        void Stop() { Wandering = false; wait = 1; }
        // A reachable point near home: ground below it and a clear line at waist height.
        // 0.21.0: a town street soldier picks his next goal along the city's streets (TownSoldiers, DFU's navgrid).
        public System.Func<Vector3?> Roam;
        void PickGoal()
        {
            for (int i = 0; i < 8; i++)
            {
                Vector2 r = UnityEngine.Random.insideUnitCircle * Radius; Vector3 p = Home + new Vector3(r.x, 0, r.y); RaycastHit hit;
                if (Roam != null) { var street = Roam(); if (!street.HasValue) continue; p = street.Value; }
                if (!Physics.Raycast(p + Vector3.up * 2, Vector3.down, out hit, 4, ~0, QueryTriggerInteraction.Ignore)) continue;
                Vector3 target = hit.point + Vector3.up * 0.9f;
                // 0.9.1: a body-wide path, so a walker does not keep pressing into a wall it would brush past.
                Vector3 path = target - transform.position;
                if (Physics.SphereCast(transform.position, 0.35f, path.normalized, out hit, path.magnitude, ~(1 << gameObject.layer), QueryTriggerInteraction.Ignore) && !hit.collider.transform.IsChildOf(transform)) continue;
                goal = target - Vector3.up * 0.9f; return;
            }
            goal = Home;
        }
    }

    public partial class FortLevel
    {
        public readonly List<FortSoldier> Soldiers = new List<FortSoldier>();
        HashSet<int> soldierSlots;
        // Half of a town's townsfolk become soldiers, taken from the residents (stall keepers keep their stalls).
        // Mageshold (0.9.0): three quarters of its residents are Mages Guild soldiers instead. Other towns field their region's.
        public int SoldierKind { get { return Plan.Special == "Karen" ? FortSoldierRegistry.KarenOrcId : Plan.Special == "FightersRetreat" ? FortSoldierRegistry.FightersId : Plan.Special == "MagesRetreat" ? FortSoldierRegistry.MagesId : Plan.Special == "Civita" ? FortSoldierRegistry.VoccoId : FortSoldierRegistry.ForRegion(RegionName); } }
        public HashSet<int> SoldierSlots()
        {
            if (soldierSlots != null) return soldierSlots;
            soldierSlots = new HashSet<int>();
            // 0.9.0: every town fort has a garrison of its region's soldiers (before, only the Daggerfall region's).
            bool mages = Plan.Special == "MagesRetreat";
            if (!Plan.Town || Plan.Special == "Karen" || Plan.Decorations == null) return soldierSlots;
            var folk = Enumerable.Range(0, Plan.Decorations.Length).Where(i => !Plan.Decorations[i].Civilian &&
                Plan.Decorations[i].Faction != 0 && Plan.Decorations[i].Model == 0 && string.IsNullOrEmpty(Plan.Decorations[i].BannerMaterial)).ToList();
            var residents = folk.Where(i => Plan.Decorations[i].Faction != 510).ToList();   // 510 = The Merchants
            int count = mages ? (residents.Count * 3 + 3) / 4 : Math.Min(residents.Count, (folk.Count + 1) / 2);
            for (int k = 0; k < count; k++) soldierSlots.Add(residents[k * residents.Count / Math.Max(1, count)]);
            return soldierSlots;
        }
        void LinkSoldiers(FortPopulation state)
        {
            // 0.23.0: a conquered fort stands empty until its region's soldiers move in, then fields theirs (a raider fort at its raiders' posts).
            if (FortConquest.Vacant(this)) return;
            var held = FortConquest.Settled(this);
            var homes = held != null && !Plan.Town ? FortConquest.RaiderPosts(this) : Plan.RedguardPatrols ?? SoldierSlots().OrderBy(i => i).Select(i => Plan.Decorations[i].Position).ToArray();
            if (homes.Length == 0) return;
            int kind = held != null ? FortSoldierRegistry.ForRegion(held.Region) : Plan.RedguardPatrols == null ? SoldierKind : FortSoldierRegistry.RedguardFor(RegionName);   // 0.21.0: in the region's colours
            FortSoldierRegistry.Register(kind);
            // 1.0.2 (owner playtest): a garrison gone from the fort's record (it came back empty) musters again.
            if (state.Soldiers != null && !(state.Enemies ?? new EnemyData_v1[0]).Any(e => state.Soldiers.Contains(e.loadID)) &&
                !GetComponentsInChildren<DaggerfallEnemy>(true).Any(e => state.Soldiers.Contains(e.LoadID)))
            {
                Debug.LogWarning("[Forts] " + name + ": its soldiers' record was lost; mustering them again");
                state.Soldiers = null;
            }
            if (state.Soldiers == null || state.Soldiers.Length != homes.Length)
            {
                // A changed slot count respawns the garrison: retire the old soldiers, or they stand idle without a brain.
                if (state.Soldiers != null)
                    foreach (var old in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => x.LoadID != 0 && state.Soldiers.Contains(x.LoadID)))
                    {
                        SaveLoadManager.DeregisterSerializableGameObject(old.GetComponent<SerializableEnemy>());
                        old.LoadID = 0; old.gameObject.SetActive(false); Destroy(old.gameObject);
                    }
                state.Soldiers = new ulong[homes.Length];
                for (int i = 0; i < homes.Length; i++)
                {
                    Vector3 local = homes[i];
                    // 1.0.7 (owner): no archers in the garrison; they hold the walls and the keep roof (FortArchers.cs)
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, local + Vector3.up, MobileGender.Male, transform, MobileReactions.Passive);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = DaggerfallUnity.NextUID; state.Soldiers[i] = e.LoadID;
                    Attach(go, transform.TransformPoint(local));
                }
                return;
            }
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            for (int i = 0; i < homes.Length; i++)
            {
                var e = live.FirstOrDefault(x => x.LoadID == state.Soldiers[i]);
                if (e != null && e.GetComponent<FortSoldier>() == null) Attach(e.gameObject, transform.TransformPoint(homes[i]));
            }
        }
        void Attach(GameObject go, Vector3 home)
        {
            if (Plan.Special == "FightersRetreat" &&
                ((EnemyEntity)go.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.ID == FortSoldierRegistry.GarrisonId)
            {
                // Keep Qorad's existing guard IDs, health, inventory and deaths when upgrading a save.
                var serializable = go.GetComponent<SerializableEnemy>();
                var saved = (EnemyData_v1)serializable.GetSaveData();
                saved.careerIndex = FortSoldierRegistry.FightersId;
                saved.careerName = saved.gameObjectName = FortSoldierRegistry.NameOf(FortSoldierRegistry.FightersId);
                go.GetComponent<SetupDemoEnemy>().ApplyEnemySettings(saved.entityType, saved.careerIndex,
                    saved.mobileGender, saved.isHostile, saved.alliedToPlayer);
                serializable.RestoreSaveData(saved);
            }
            var soldier = go.AddComponent<FortSoldier>();
            soldier.Init(home);
            Soldiers.Add(soldier);
        }
        // Local floor point and facing. A NaN facing lets the guard wander while retaining its slot in FortPopulation.Guards.
        public readonly List<Vector4> GuardPosts = new List<Vector4>();
        void LinkGuards(FortPopulation state)
        {
            if (GuardPosts.Count == 0) return;
            int kind = Plan.RedguardPatrols != null ? FortSoldierRegistry.RedguardFor(RegionName) : SoldierKind;   // 0.20.0: Hammerfell gate guards are Redguards
            var definition = FortSoldierRegistry.Register(kind);
            if (kind == FortSoldierRegistry.KarenOrcId) GameObjectHelper.EnemyDict[kind] = definition;
            if (state.Guards == null || state.Guards.Length < GuardPosts.Count)
                Array.Resize(ref state.Guards, GuardPosts.Count);
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            for (int i = 0; i < GuardPosts.Count; i++)
            {
                Vector3 local = GuardPosts[i]; GameObject go;
                if (state.Guards[i] == 0)
                {
                    go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, local + Vector3.up, MobileGender.Male, transform, MobileReactions.Passive);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = DaggerfallUnity.NextUID; state.Guards[i] = e.LoadID;
                }
                else { var e = live.FirstOrDefault(x => x.LoadID == state.Guards[i]); if (e == null || e.GetComponent<FortSoldier>() != null) continue; go = e.gameObject; }
                Attach(go, transform.TransformPoint(local));
                var s = Soldiers[Soldiers.Count - 1];
                float yaw = GuardPosts[i].w;
                s.Posted = !float.IsNaN(yaw);
                if (s.Posted) s.PostYaw = transform.eulerAngles.y + yaw;
            }
        }
    }
}
