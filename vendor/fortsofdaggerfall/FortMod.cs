using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;
using Wenzil.Console;

namespace FortsOfDaggerfall
{
    [Serializable] public class FortPopulation
    {
        public bool Visited;
        // Forts 200 (FortBatch200.cs): a border battle's defenders (LoadIDs; the rivals are plain saved enemies), an invaded town's
        // commander, whether he fell and whether its noble paid the reward. Null/0/false in older saves.
        public ulong[] BattleHome; public ulong Commander; public bool CommanderSlain, InvasionRewarded;
        public EnemyData_v1[] Enemies;
        public LootContainerData_v1[] Loot;
        // Ballista crew LoadIDs by ballista index (0.7.0); null in older saves, which then gain crews on the next visit.
        public ulong[] BallistaCrew;
        // Town soldier LoadIDs by slot (0.7.0); null in older saves, which then gain soldiers on the next visit.
        public ulong[] Soldiers;
        // Prisoners (0.9.0): rolled once per fort on its first visit; the captives themselves live in FortSave.Prisoners.
        public bool PrisonersRolled;
        // 0.9.1: Fort Bodius's throne-room treasure heaps (loot) were placed; false in older saves, which then gain them once.
        public bool ThroneLoot;
        public bool KarenTreasuryLoot;
        // 0.15.7: loot container LoadIDs of the 3D treasure piles; null in older saves, which then gain them once.
        public ulong[] PileLoot;
        // 0.9.2: Fort Bodius's palisade tower archers were placed; false in older saves, which then gain them once.
        public bool PalisadeArchers;
        public bool PalisadeFighters;
        public bool WatergateOpen;
        public bool OssuaryLootPlaced;
        // 0.9.3: Fort Vocco's keep tower chest was placed; false in older saves, which then gain it once.
        public bool TowerChest;
        // 0.9.5: snapped ladders (index in build order) and when (classic minutes); mended after three days.
        public int[] BrokenLadders;
        public long[] BrokenLadderTimes;
        // 0.9.1: posted guard LoadIDs (Fort Vocco's keep door); null in older saves, which then gain them.
        public ulong[] Guards;
        public ulong[] Archers;   // 1.0.7: the wall and keep-roof archers (FortArchers.cs)
        public ulong Noble;
        // 0.19.0 features (FortExtras.cs / FortOutside.cs / FortKennels.cs): LoadIDs of the actors they own; 0/null = not yet placed.
        public ulong Captive, Ghost, Warlord;
        // 1.0.9 (FortLeaders.cs Restock): when a lair or conjurer tower was left cleared and a cache emptied (0 = not); a quest asked a refill.
        public ulong ClearedAt, CacheTakenAt; public bool RefillAsked;
        public ulong[] Hounds, Fish;
        // 1.0.5 (owner): the captive cage may hold up to three soldiers; null in older saves (their one is Captive).
        public ulong[] Captives;
        public bool CaptiveFreed, TreasureDug, HoundsLoose, MazeChest;
        // 0.21.0: hounds freed one by one (their own chain cut), by index in Hounds; null in older saves.
        public bool[] HoundFree;
        // 0.20.0 (FortLeaders.cs): the raider fort's lord (LoadID; 0 = not yet placed) and whether it was killed (the fort is clear).
        public ulong Leader;
        public bool LeaderSlain;
        // 0.21.1 (owner): when the lord died (classic game minutes; 0 in older saves = counted from the next visit). About 30
        // days later a new band moves in (FortLevel.Regarrison).
        public ulong LeaderSlainAt;
        // Unused since the placeholder rescue was removed; kept so existing saves keep their exact shape.
        public int RescueStep;
        public Vector3 RescuePosition;
        // 0.26.0 (FortCages.cs): the keep cage's captive (LoadID, rolled once on a visit), its cage, a bandit or a monster, out of the
        // cage, whether the bandit told of a fort; the DEE beast in its courtyard cage and whether it is loose. 0/false in older saves.
        public bool CageRolled, CageBandit, CageLoose, CageTold, BeastLoose;
        public ulong CageOccupant, Beast;
        public ulong[] Beasts;   // 0.26.0: the beast cage holds 1-3 (Beast: the first, from before)
        public ulong[] Patrol;   // 0.26.0 (FortCityTies.cs): a city fort's two patrol soldiers; null = not yet placed
        public string CageId;
    }
    [Serializable] public class FortSave : FortPopulation
    {
        // Schema 1 keeps Rookwatch at the root so old saves and mechanism IDs still work.
        public int Version = 1;
        public Dictionary<int,FortPopulation> OtherForts = new Dictionary<int,FortPopulation>();
        public List<FortPrisoner> Prisoners = new List<FortPrisoner>();   // 0.9.0; null in older saves
        public Dictionary<int, List<FortPrisoner>> DungeonPrisoners = new Dictionary<int, List<FortPrisoner>>();
        // 1.0.5: beast cages, soldier cages and kennels in regular dungeons (DungeonPens.cs), by dungeon map id; null in older saves.
        public Dictionary<int, List<DungeonPen>> DungeonPens = new Dictionary<int, List<DungeonPen>>();
        public List<int> MapPieces = new List<int>();   // 0.19.0 treasure map scraps found (fort location IDs); null in older saves
        public bool MapNotebookMigrated;
        public List<string> DeadMarshals = new List<string>();   // 0.21.0 slain palace Marshals ("mapId:buildingKey", 0 = castle); null in older saves
        // 0.22.0 main quest (FortMainQuest.cs): the Kambrian tavern rumour was heard; how it ended (0 = not yet, 1 = Vocco, 2 = Karis);
        // the day Karis's weekly allowance was last paid (day of year + year * 360; 0 = not yet).
        public bool MainRumour;
        public int MainEnding, MainAllowanceDay;
        // 0.23.0 conquest (FortConquest.cs): forts held by a region, by fort location ID; null in older saves.
        public Dictionary<int, FortHold> Holds = new Dictionary<int, FortHold>();
    }

    public class FortMod : MonoBehaviour, IHasModSaveData
    {
        public const int LocationId = 62010;
        public const int BriarhookId = 62011;
        internal const int CampaignFirstId = 62016, CampaignLastId = 62037;
        internal const int HighRockFirstId = 62038, HighRockLastId = 62043, HighRockTowns = 3;
        internal const int SpecialFirstId = 62044, SpecialLastId = 62047, SpecialTowns = 3;
        sealed class Site
        {
            public readonly string Name, Asset, Command, Region;
            public readonly int MapId;
            public Site(string command,string name,int mapId,string region="Daggerfall",string asset=null) { Command=command;Name=name;Asset=(asset??command)+".json";MapId=mapId;Region=region; }
        }
        static readonly Dictionary<int,Site> sites = new Dictionary<int,Site>
        {
            { LocationId, new Site("rookwatch","Fort Rookwatch",151230) },
            { BriarhookId, new Site("briarhook","Fort Briarhook",170253) },
            { 62012, new Site("saltwatch","Fort Saltwatch",145235) },
            { 62013, new Site("fenward","Fort Fenward",189257) },
            { 62014, new Site("brackenford","Fort Brackenford",191225) },
            { 62015, new Site("highcross","Fort Highcross",152246) },
            { 62016, new Site("ashgate","Fort Ashgate",153243) },
            { 62017, new Site("rushwater","Fort Rushwater",182100) },
            { 62018, new Site("rimebank","Fort Rimebank",155169) },
            { 62019, new Site("redoubt","Fort Redoubt",152263) },
            { 62020, new Site("sablemere","Fort Sablemere",186120) },
            { 62021, new Site("greenmantle","Fort Greenmantle",203159) },
            { 62022, new Site("gildercross","Fort Gildercross",163203) },
            { 62023, new Site("cinderkeep","Fort Cinderkeep",142235) },
            { 62024, new Site("marshglass","Fort Marshglass",192234) },
            { 62025, new Site("foxbarrow","Fort Foxbarrow",194264) },
            { 62026, new Site("heatherward","Fort Heatherward",202191) },
            { 62027, new Site("amberholt","Fort Amberholt",176145) },
            { 62028, new Site("greycliff","Fort Greycliff",134266) },
            { 62029, new Site("lanternbridge","Fort Lanternbridge",180295) },
            { 62030, new Site("willowmarch","Fort Willowmarch",207296) },
            { 62031, new Site("duskfall","Fort Duskfall",191214) },
            { 62032, new Site("wrenhold","Fort Wrenhold",146258) },
            { 62033, new Site("thornmere","Fort Thornmere",196103) },
            { 62034, new Site("ravenscar","Fort Ravenscar",157157) },
            { 62035, new Site("mistvale","Fort Mistvale",185123) },
            { 62036, new Site("hollowmere","Fort Hollowmere",189170) },
            { 62037, new Site("cobbleford","Fort Cobbleford",156179) },
            // 0.8.0: High Rock forts outside the Daggerfall region (tools/prepare-high-rock-forts.py).
            { 62038, new Site("harrowmere","Fort Harrowmere",238895,"Wayrest") },
            { 62039, new Site("blackmoor","Fort Blackmoor",41146,"Northmoor") },
            { 62040, new Site("stonecroft","Fort Stonecroft",112157,"Glenpoint") },
            { 62041, new Site("tuskhold","Fort Tuskhold",99573,"Kambria") },
            { 62042, new Site("applewick","Fort Applewick",78239,"Ilessan Hills") },
            { 62043, new Site("pinewatch","Fort Pinewatch",4543,"Phrygias") },
            // 0.8.0: special forts after the owner's reference images (tools/prepare-special-forts.py).
            { 62044, new Site("bodius","Fort Bodius",102336,"Shalgora") },
            { 62045, new Site("rochemont","Fort Rochemont",86366,"Daenia") },
            { 62046, new Site("mageshold","Fort Mageshold",165845,"Menevia") },
            { 62047, new Site("vocco","Fort Vocco",87614,"Kambria","civita") },   // owner renamed Fort Civita (0.9.0); blueprint keeps its file
            { 62048, new Site("divia","Fort Divia",205916,"Wayrest") },
            { 62049, new Site("rosencourt","Fort Rosencourt",225938,"Wayrest") },
            { 62063, new Site("azhad","Fort Azhad",405434,"Sentinel","saffronwatch") },
            { 62064, new Site("nayira","Fort Nayira",401509,"Alik'r Desert","duneglass") },
            { 62065, new Site("samyad","Fort Samyad",436295,"Myrkwasa","saltveil") },
            { 62066, new Site("rashem","Fort Rashem",389469,"Ayasofya","copperwind") },
            { 62067, new Site("dazir","Fort Dazir",451352,"Alik'r Desert","marrowring") },
            { 62068, new Site("kavarad","Fort Kavarad",474558,"Dak'fron","redscar") },
            { 62069, new Site("namar","Fort Namar",460439,"Bergama","jarwatch") },
            { 62070, new Site("ardas","Fort Ardas",436475,"Antiphyllos","emberspire") },
            { 62071, new Site("tazrun","Fort Tazrun",483480,"Dak'fron","sunkensteps") },
            { 62072, new Site("qadash","Fort Qadash",426316,"Myrkwasa","whitesalt") },
            { 62073, new Site("maraz","Fort Maraz",412455,"Ayasofya","twinminaret") },
            { 62074, new Site("zahrun","Fort Zahrun",436446,"Antiphyllos","goldenapse") },
            { 62075, new Site("hasrad","Fort Hasrad",479246,"Alik'r Desert","suncairn") },
            { 62076, new Site("izdara","Fort Izdara",398436,"Sentinel","claythrone") },
            { 62077, new Site("orzahd","Fort Orzahd",462509,"Dak'fron","hollowviga") },
            { 62078, new Site("seyaz","Fort Seyaz",487431,"Alik'r Desert","siroccostep") },
            { 62079, new Site("qorad","Fort Qorad",469414,"Bergama","qorad") },
            { 62080, new Site("shazir","Fort Shazir",399543,"Alik'r Desert","shazir") },
            { 62081, new Site("zarakh","Fort Zarakh",428306,"Myrkwasa","zarakh") },
            { 62082, new Site("kasura","Fort Kasura",482495,"Dak'fron","kasura") },
            { 62083, new Site("nuhad","Fort Nuhad",428421,"Antiphyllos","nuhad") },
            { 62084, new Site("duskhar","Fort Duskhar",466545,"Dak'fron") },
            { 62085, new Site("kharef","Fort Kharef",440293,"Myrkwasa") },
            { 62086, new Site("azmir","Fort Azmir",397458,"Ayasofya") },
            { 62087, new Site("veyzhar","Fort Veyzhar",445458,"Antiphyllos") },
            { 62088, new Site("neral","Fort Neral",480256,"Alik'r Desert") },
            { 62089, new Site("zalath","Fort Zalath",426312,"Myrkwasa") },
            { 62090, new Site("karis","Fort Karis",130719,"Alcaire","karen") },   // owner 2026-11-15: renamed from Fort Karen (her lady became Lady Karis (2026-11-17); internal names keep "karen")
            // 0.20.0 (owner 2026-11-16): second Hammerfell batch, biome-matched (tools/prepare-hammerfell-forts-2.py).
            { 62091, new Site("masrah","Fort Masrah",429463,"Antiphyllos") },   // Desert/Nature_Desert
            { 62092, new Site("qirat","Fort Qirat",489459,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62093, new Site("hasal","Fort Hasal",292637,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62094, new Site("kharana","Fort Kharana",389484,"Ayasofya") },   // Desert/Nature_Desert
            { 62095, new Site("tawrit","Fort Tawrit",441589,"Dak'fron") },   // Desert/Nature_Desert
            { 62096, new Site("hasaliya","Fort Hasaliya",383430,"Sentinel") },   // Desert/Nature_SubTropical
            { 62097, new Site("anqar","Fort Anqar",424658,"Santaki") },   // Mountain/Nature_Mountains
            { 62098, new Site("siwar","Fort Siwar",333709,"Kozanset") },   // Swamp/Nature_RainForest
            { 62099, new Site("dakhar","Fort Dakhar",318604,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62100, new Site("khanazir","Fort Khanazir",494243,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62101, new Site("wahat","Fort Wahat",437303,"Myrkwasa") },   // Desert/Nature_Desert
            { 62102, new Site("mangrove","Fort Mangrove",317536,"Tigonus") },   // Swamp/Nature_Swamp
            { 62103, new Site("nekrat","Fort Nekrat",494409,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62104, new Site("burjal","Fort Burjal",421649,"Santaki") },   // Mountain/Nature_Mountains
            { 62105, new Site("sahra","Fort Sahra",478698,"Dak'fron") },   // Desert/Nature_Desert
            { 62106, new Site("qasab","Fort Qasab",461651,"Dak'fron") },   // Desert/Nature_Desert
            // 0.20.0 (owner 2026-11-16): second High Rock batch across many regions (tools/prepare-highrock-forts-2.py).
            { 62107, new Site("thornridge","Fort Thornridge",183998,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62108, new Site("calnic","Fort Calnic",53621,"Kambria") },   // Temperate/Nature_TemperateWoodland
            { 62109, new Site("castrum","Fort Castrum",172107,"Daggerfall") },   // Temperate/Nature_TemperateWoodland
            { 62110, new Site("saltmarch","Fort Saltmarch",234966,"Wayrest") },   // Temperate/Nature_TemperateWoodland
            { 62111, new Site("oakpale","Fort Oakpale",98110,"Glenumbra Moors") },   // Temperate/Nature_TemperateWoodland
            { 62112, new Site("trellisgate","Fort Trellisgate",68314,"Ilessan Hills") },   // Temperate/Nature_TemperateWoodland
            { 62113, new Site("drumhill","Fort Drumhill",183332,"Shalgora") },   // Temperate/Nature_TemperateWoodland
            { 62114, new Site("greyspire","Fort Greyspire",58368,"Daenia") },   // Temperate/Nature_TemperateWoodland
            { 62115, new Site("moatham","Fort Moatham",127397,"Anticlere") },   // Temperate/Nature_TemperateWoodland
            { 62116, new Site("hollowchapel","Fort Hollowchapel",5499,"Phrygias") },   // Temperate/Nature_TemperateWoodland
            { 62117, new Site("ringmere","Fort Ringmere",115690,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 62118, new Site("conehill","Fort Conehill",110476,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 62119, new Site("ivyring","Fort Ivyring",9296,"Ykalon") },   // Temperate/Nature_HauntedWoodlands
            { 62120, new Site("craghold","Fort Craghold",61684,"Koegria") },   // Mountain/Nature_Mountains
            { 62121, new Site("drumplateau","Fort Drumplateau",3614,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62122, new Site("pikewatch","Fort Pikewatch",54118,"Glenumbra Moors") },   // Temperate/Nature_TemperateWoodland
            // Forts 200 (owner 2026-11-18, tools/prepare-forts-200.py): city forts "<City> Fort" beside the regional seats and large cities
            // (51521-51590; 0.25.0: hugging the city - an off-centre fort block in a location of blank blocks), then orc strongholds, Daedric ruins,
            // border battles, invaded towns, beast forts and 5 general forts (62365-62409); 0.25.0: 40 enemy forts in random regions (62410-62449),
            // the Fighters Guild's Fort Saifhar and Fort Brandhelm and the Mages Guild's Fort Wyrdhall (62450-62452).
            { 51521, new Site("alikrafort","Alik'ra Fort",442401,"Alik'r Desert") },   // Desert/Nature_Desert
            { 51522, new Site("berbaaqniafort","Berbaaqnia Fort",395552,"Alik'r Desert") },   // Desert/Nature_Desert
            { 51523, new Site("dragontailfort","Dragontail Fort",486856,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 51524, new Site("buboguregfort","Bubogureg Fort",315609,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 51525, new Site("mesajerfort","Mesajer Fort",379718,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 51526, new Site("sentinelfort","Sentinel Fort",344398,"Sentinel") },   // Desert/Nature_SubTropical
            { 51527, new Site("khajoharetfort","Khajoharet Fort",386325,"Sentinel") },   // Desert/Nature_SubTropical
            { 51528, new Site("umbaaqwanfort","Umbaaqwan Fort",383440,"Sentinel") },   // Desert/Nature_SubTropical
            { 51529, new Site("lainlynfort","Lainlyn Fort",289738,"Lainlyn") },   // Swamp/Nature_RainForest
            { 51530, new Site("sedenahassifort","Sedena-Hassi Fort",291692,"Lainlyn") },   // Swamp/Nature_RainForest
            { 51531, new Site("abibongorafort","Abibon-gora Fort",474206,"Abibon-Gora") },   // Desert/Nature_SubTropical
            { 51532, new Site("kairoufort","Kairou Fort",460220,"Kairou") },   // Desert/Nature_SubTropical
            { 51533, new Site("pothagofort","Pothago Fort",408248,"Pothago") },   // Desert/Nature_SubTropical
            { 51534, new Site("myrkwasafort","Myrkwasa Fort",417291,"Myrkwasa") },   // Desert/Nature_SubTropical
            { 51535, new Site("ayasofyafort","Ayasofya Fort",402452,"Ayasofya") },   // Desert/Nature_Desert
            { 51536, new Site("tigonusfort","Tigonus Fort",316549,"Tigonus") },   // Swamp/Nature_Swamp
            { 51537, new Site("kalaanfort","Kalaan Fort",372586,"Tigonus") },   // Desert/Nature_SubTropical
            { 51538, new Site("wadijuthuafort","Wadijuthua Fort",352535,"Tigonus") },   // Desert/Nature_SubTropical
            { 51539, new Site("kozansetfort","Kozanset Fort",337703,"Kozanset") },   // Swamp/Nature_RainForest
            { 51540, new Site("satakalaamfort","Satakalaam Fort",303839,"Satakalaam") },   // Swamp/Nature_RainForest
            { 51541, new Site("totambufort","Totambu Fort",365868,"Totambu") },   // Swamp/Nature_RainForest
            { 51542, new Site("penofort","Peno Fort",363733,"Totambu") },   // Swamp/Nature_RainForest
            { 51543, new Site("umbumbaofort","Umbumbao Fort",371749,"Totambu") },   // Swamp/Nature_RainForest
            { 51544, new Site("mournothfort","Mournoth Fort",323981,"Mournoth") },   // Swamp/Nature_RainForest
            { 51545, new Site("sedajusfort","Sedajus Fort",318893,"Mournoth") },   // Swamp/Nature_RainForest
            { 51546, new Site("ephesusfort","Ephesus Fort",469890,"Ephesus") },   // Mountain/Nature_Mountains
            { 51547, new Site("santakifort","Santaki Fort",437652,"Santaki") },   // Desert/Nature_Desert
            { 51548, new Site("antyphyllosfort","Antyphyllos Fort",447471,"Antiphyllos") },   // Desert/Nature_Desert
            { 51549, new Site("bergamafort","Bergama Fort",473431,"Bergama") },   // Desert/Nature_Desert
            { 51550, new Site("dwynnenfort","Dwynnen Fort",85496,"Dwynnen") },   // Temperate/Nature_TemperateWoodland
            { 51551, new Site("gallomorefort","Gallomore Fort",22528,"Dwynnen") },   // Temperate/Nature_TemperateWoodland
            { 51552, new Site("tunheadfort","Tunhead Fort",17512,"Dwynnen") },   // Temperate/Nature_TemperateWoodland
            { 51553, new Site("wrothgariafort","Wrothgaria Fort",21764,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 51554, new Site("reycesterfort","Reycester Fort",126954,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 51555, new Site("newingfort","Newing Fort",29748,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 51556, new Site("daggerfallfort","Daggerfall Fort",212208,"Daggerfall") },   // Temperate/Nature_TemperateWoodland
            { 51557, new Site("midburyfort","Midbury Fort",170139,"Daggerfall") },   // Temperate/Nature_TemperateWoodland
            { 51558, new Site("chartonfort","Charton Fort",139249,"Daggerfall") },   // Temperate/Nature_WoodlandHills
            { 51559, new Site("glenpointfort","Glenpoint Fort",110167,"Glenpoint") },   // Temperate/Nature_WoodlandHills
            { 51560, new Site("oxtownfort","Oxtown Fort",136193,"Glenpoint") },   // Temperate/Nature_WoodlandHills
            { 51561, new Site("anticlerefort","Anticlere Fort",167357,"Anticlere") },   // Temperate/Nature_TemperateWoodland
            { 51562, new Site("aldingbornecommonsfort","Aldingborne Commons Fort",139445,"Anticlere") },   // Temperate/Nature_TemperateWoodland
            { 51563, new Site("charbornewoodfort","Charborne Wood Fort",139370,"Anticlere") },   // Temperate/Nature_TemperateWoodland
            { 51564, new Site("wayrestfort","Wayrest Fort",243858,"Wayrest") },   // Temperate/Nature_TemperateWoodland
            { 51565, new Site("eastbronefort","Eastbrone Fort",265980,"Wayrest") },   // Temperate/Nature_TemperateWoodland
            { 51566, new Site("oxvaleboroughfort","Oxvale Borough Fort",216959,"Wayrest") },   // Temperate/Nature_WoodlandHills
            { 51567, new Site("northmoorfort","Northmoor Fort",48219,"Northmoor") },   // Temperate/Nature_TemperateWoodland
            { 51568, new Site("cathwychfort","Cathwych Fort",15230,"Northmoor") },   // Temperate/Nature_TemperateWoodland
            { 51569, new Site("meneviafort","Menevia Fort",187806,"Menevia") },   // Temperate/Nature_TemperateWoodland
            { 51570, new Site("aldingburyfort","Aldingbury Fort",205819,"Menevia") },   // Temperate/Nature_TemperateWoodland
            { 51571, new Site("alcairefort","Alcaire Fort",111707,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 51572, new Site("koegriafort","Koegria Fort",83669,"Koegria") },   // Temperate/Nature_TemperateWoodland
            { 51573, new Site("bhorianefort","Bhoriane Fort",118574,"Bhoriane") },   // Temperate/Nature_TemperateWoodland
            { 51574, new Site("kambriafort","Kambria Fort",55637,"Kambria") },   // Mountain/Nature_Mountains
            { 51575, new Site("grimtrygardenfort","Grimtry Garden Fort",80650,"Kambria") },   // Temperate/Nature_TemperateWoodland
            { 51576, new Site("phrygiasfort","Phrygias Fort",35450,"Phrygias") },   // Temperate/Nature_TemperateWoodland
            { 51577, new Site("urvaiusfort","Urvaius Fort",130449,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 51578, new Site("knightsgatefort","Knightsgate Fort",44421,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 51579, new Site("ykalonfort","Ykalon Fort",28347,"Ykalon") },   // Temperate/Nature_TemperateWoodland
            { 51580, new Site("gothbronehallfort","Gothbrone Hall Fort",41324,"Ykalon") },   // Temperate/Nature_TemperateWoodland
            { 51581, new Site("wilderwoodfort","Wilderwood Fort",44289,"Ykalon") },   // Temperate/Nature_TemperateWoodland
            { 51582, new Site("daeniafort","Daenia Fort",70406,"Daenia") },   // Temperate/Nature_TemperateWoodland
            { 51583, new Site("shalgorafort","Shalgora Fort",160306,"Shalgora") },   // Temperate/Nature_TemperateWoodland
            { 51584, new Site("westwellfort","Westwell Fort",113340,"Shalgora") },   // Temperate/Nature_TemperateWoodland
            { 51585, new Site("gavaudonfort","Gavaudon Fort",216966,"Gavaudon") },   // Temperate/Nature_WoodlandHills
            { 51586, new Site("tulunefort","Tulune Fort",123072,"Tulune") },   // Temperate/Nature_TemperateWoodland
            { 51587, new Site("glenumbrafort","Glenumbra Fort",84136,"Glenumbra Moors") },   // Temperate/Nature_TemperateWoodland
            { 51588, new Site("ilessanhillsfort","Ilessan Hills Fort",85218,"Ilessan Hills") },   // Temperate/Nature_WoodlandHills
            { 51589, new Site("kirkbronefort","Kirkbrone Fort",114255,"Ilessan Hills") },   // Temperate/Nature_WoodlandHills
            { 51590, new Site("holmontfort","Holmont Fort",108245,"Ilessan Hills") },   // Temperate/Nature_WoodlandHills
            { 62365, new Site("ahzira","Fort Ahzira",414418,"Sentinel") },   // Desert/Nature_Desert
            { 62366, new Site("baqran","Fort Baqran",438599,"Dak'fron") },   // Desert/Nature_Desert
            { 62367, new Site("dumayl","Fort Dumayl",414353,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62368, new Site("farasan","Fort Farasan",384517,"Ayasofya") },   // Desert/Nature_SubTropical
            { 62369, new Site("ghazir","Fort Ghazir",425450,"Antiphyllos") },   // Desert/Nature_Desert
            { 62370, new Site("haddar","Fort Haddar",443330,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62371, new Site("jibrin","Fort Jibrin",359484,"Tigonus") },   // Desert/Nature_SubTropical
            { 62372, new Site("laqit","Fort Laqit",439753,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62373, new Site("rasad","Fort Rasad",285621,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62374, new Site("nizwar","Fort Nizwar",469680,"Dak'fron") },   // Desert/Nature_Desert
            { 62375, new Site("assurnabit","Fort Assurnabit",483258,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62376, new Site("kushimmu","Fort Kushimmu",453986,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62377, new Site("yasharnu","Fort Yasharnu",496683,"Dak'fron") },   // Desert/Nature_Desert
            { 62378, new Site("zergashar","Fort Zergashar",485457,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62379, new Site("balishur","Fort Bal Ishur",406640,"Dragontail Mountains") },   // Mountain/Nature_Mountains
            { 62380, new Site("aldvaranis","Fort Ald Varanis",293581,"Tigonus") },   // Desert/Nature_SubTropical
            { 62381, new Site("ashunammu","Fort Ashunammu",406490,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62382, new Site("dushgor","Fort Dushgor",36603,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62383, new Site("largash","Fort Largash",38690,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62384, new Site("morbagol","Fort Mor Bagol",4713,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62385, new Site("narzug","Fort Narzug",129764,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62386, new Site("gularzob","Fort Gularzob",180901,"Orsinium Area") },   // Temperate/Nature_WoodlandHills
            { 62387, new Site("ugrash","Fort Ugrash",156995,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62388, new Site("bolgakh","Fort Bolgakh",73764,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62389, new Site("shatul","Fort Shatul",170870,"Orsinium Area") },   // Temperate/Nature_WoodlandHills
            { 62390, new Site("kharzog","Fort Kharzog",124819,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62391, new Site("urbul","Fort Urbul",149792,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62392, new Site("gorzash","Fort Gorzash",150894,"Orsinium Area") },   // Temperate/Nature_WoodlandHills
            { 62393, new Site("yashnag","Fort Yashnag",187978,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62394, new Site("bagrakh","Fort Bagrakh",61737,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62395, new Site("lurbuk","Fort Lurbuk",170851,"Orsinium Area") },   // Temperate/Nature_TemperateWoodland
            { 62396, new Site("mogrol","Fort Mogrol",188935,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62397, new Site("maelkadab","Fort Maelkadab",20662,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62398, new Site("ularnibi","Fort Ularnibi",3932,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62399, new Site("dushnamub","Fort Dushnamub",3611,"Wrothgarian Mountains") },   // Mountain/Nature_Mountains
            { 62400, new Site("ashcombe","Fort Ashcombe",137120,"Tulune") },   // Temperate/Nature_TemperateWoodland
            { 62401, new Site("bramblehold","Fort Bramblehold",71703,"Koegria") },   // Mountain/Nature_Mountains
            { 62402, new Site("coldharrow","Fort Coldharrow",6548,"Phrygias") },   // Temperate/Nature_TemperateWoodland
            { 62403, new Site("dunmarrow","Fort Dunmarrow",68462,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 62404, new Site("elmscar","Fort Elmscar",152057,"Tulune") },   // Temperate/Nature_TemperateWoodland
            { 62405, new Site("fallowmere","Fort Fallowmere",93604,"Bhoriane") },   // Temperate/Nature_TemperateWoodland
            { 62406, new Site("glenfold","Fort Glenfold",187326,"Shalgora") },   // Temperate/Nature_TemperateWoodland
            { 62407, new Site("hartsend","Fort Hartsend",110098,"Tulune") },   // Temperate/Nature_TemperateWoodland
            { 62408, new Site("kestrelcrag","Fort Kestrelcrag",112497,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 62409, new Site("valewatch","Fort Valewatch",110675,"Koegria") },   // Temperate/Nature_TemperateWoodland
            { 62410, new Site("murqab","Fort Murqab",453438,"Bergama") },   // Desert/Nature_Desert
            { 62411, new Site("salwan","Fort Salwan",408434,"Sentinel") },   // Desert/Nature_Desert
            { 62412, new Site("uzair","Fort Uzair",392469,"Ayasofya") },   // Desert/Nature_Desert
            { 62413, new Site("wadiyan","Fort Wadiyan",398624,"Alik'r Desert") },   // Mountain/Nature_Mountains
            { 62414, new Site("yafran","Fort Yafran",443296,"Myrkwasa") },   // Desert/Nature_Desert
            { 62415, new Site("zubair","Fort Zubair",477404,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62416, new Site("abhar","Fort Abhar",282876,"Mournoth") },   // Swamp/Nature_RainForest
            { 62417, new Site("busaya","Fort Busaya",401435,"Sentinel") },   // Desert/Nature_Desert
            { 62418, new Site("dhuha","Fort Dhuha",424328,"Myrkwasa") },   // Desert/Nature_Desert
            { 62419, new Site("hijar","Fort Hijar",430303,"Myrkwasa") },   // Desert/Nature_Desert
            { 62420, new Site("ibrah","Fort Ibrah",433293,"Myrkwasa") },   // Desert/Nature_Desert
            { 62421, new Site("khazmir","Fort Khazmir",477716,"Dak'fron") },   // Mountain/Nature_Mountains
            { 62422, new Site("lubna","Fort Lubna",392484,"Ayasofya") },   // Desert/Nature_Desert
            { 62423, new Site("zarqan","Fort Zarqan",407470,"Ayasofya") },   // Desert/Nature_Desert
            { 62424, new Site("ashqar","Fort Ashqar",406629,"Alik'r Desert") },   // Mountain/Nature_Mountains
            { 62425, new Site("dirar","Fort Dirar",411583,"Alik'r Desert") },   // Desert/Nature_Desert
            { 62426, new Site("fajir","Fort Fajir",466916,"Ephesus") },   // Mountain/Nature_Mountains
            { 62427, new Site("jalam","Fort Jalam",427478,"Antiphyllos") },   // Desert/Nature_Desert
            { 62428, new Site("kaffar","Fort Kaffar",450627,"Dak'fron") },   // Desert/Nature_Desert
            { 62429, new Site("masfut","Fort Masfut",429319,"Myrkwasa") },   // Desert/Nature_Desert
            { 62430, new Site("qalhar","Fort Qalhar",277590,"Tigonus") },   // Mountain/Nature_Mountains
            { 62431, new Site("rummar","Fort Rummar",429640,"Santaki") },   // Desert/Nature_Desert
            { 62432, new Site("sabkha","Fort Sabkha",431622,"Dak'fron") },   // Desert/Nature_Desert
            { 62433, new Site("qasrun","Fort Qasrun",435429,"Antiphyllos") },   // Desert/Nature_Desert
            { 62434, new Site("ironbrook","Fort Ironbrook",119729,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 62435, new Site("mossgate","Fort Mossgate",87341,"Ilessan Hills") },   // Temperate/Nature_TemperateWoodland
            { 62436, new Site("oxbarrow","Fort Oxbarrow",3451,"Phrygias") },   // Temperate/Nature_HauntedWoodlands
            { 62437, new Site("pellwick","Fort Pellwick",102195,"Glenpoint") },   // Temperate/Nature_WoodlandHills
            { 62438, new Site("quarrystone","Fort Quarrystone",150397,"Anticlere") },   // Temperate/Nature_TemperateWoodland
            { 62439, new Site("ravenmoor","Fort Ravenmoor",177883,"Orsinium Area") },   // Temperate/Nature_WoodlandHills
            { 62440, new Site("thistlewood","Fort Thistlewood",88432,"Urvaius") },   // Temperate/Nature_TemperateWoodland
            { 62441, new Site("wolfden","Fort Wolfden",91703,"Koegria") },   // Temperate/Nature_TemperateWoodland
            { 62442, new Site("ambercross","Fort Ambercross",129699,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 62443, new Site("birchmantle","Fort Birchmantle",127172,"Glenpoint") },   // Temperate/Nature_WoodlandHills
            { 62444, new Site("cindermoor","Fort Cindermoor",150086,"Tulune") },   // Temperate/Nature_TemperateWoodland
            { 62445, new Site("edgecliff","Fort Edgecliff",56377,"Daenia") },   // Temperate/Nature_TemperateWoodland
            { 62446, new Site("greywater","Fort Greywater",102688,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 62447, new Site("highbarrow","Fort Highbarrow",232993,"Gavaudon") },   // Temperate/Nature_TemperateWoodland
            { 62448, new Site("lindenmoor","Fort Lindenmoor",114694,"Alcaire") },   // Temperate/Nature_TemperateWoodland
            { 62449, new Site("blackfen","Fort Blackfen",167889,"Orsinium Area") },   // Temperate/Nature_WoodlandHills
            { 62450, new Site("saifhar","Fort Saifhar",441300,"Myrkwasa") },   // Desert/Nature_Desert
            { 62451, new Site("wyrdhall","Fort Wyrdhall",34466,"Phrygias") },   // Temperate/Nature_TemperateWoodland
            { 62452, new Site("brandhelm","Fort Brandhelm",125547,"Bhoriane") },   // Temperate/Nature_TemperateWoodland
        };
        internal static IEnumerable<string> PlanAssets { get { return sites.Values.Select(s=>s.Asset); } }
        internal static bool IsFortLocation(int id) { return sites.ContainsKey(id); }
        // 1.2.0 (owner 2026-11-24): the DFU location IDs of the sites once at 62010-62049, 62063-62122 and 62365-62452 moved to
        // 47000-47187 (the owner's free block; 62000s crowd Dungeons of Daggerfall's scattered IDs). Forts' own fort keys (this site
        // table, saves, seeds, quest facts, Legends ids) keep the old numbers, so no fort changes: DFU sees DfuId(key), and an ID
        // from DFU (a location header, a quest place) becomes a key through FortKey. 51521-51590 did not move.
        internal static int DfuId(int key)
        {
            if (key >= 62010 && key <= 62049) return key - 62010 + 47000;
            if (key >= 62063 && key <= 62122) return key - 62063 + 47040;
            if (key >= 62365 && key <= 62452) return key - 62365 + 47100;
            return key;
        }
        internal static int FortKey(int dfuId)
        {
            if (dfuId >= 47000 && dfuId <= 47039) return dfuId - 47000 + 62010;
            if (dfuId >= 47040 && dfuId <= 47099) return dfuId - 47040 + 62063;
            if (dfuId >= 47100 && dfuId <= 47187) return dfuId - 47100 + 62365;
            if (DfuId(dfuId) != dfuId) return -1;   // an old Forts number in DFU is another mod's location now
            return dfuId;
        }
        // 1.2.0 save migration: quests saved before 1.2.0 keep a moved site's old location ID in their places. DFU finds a quest
        // place by its map ID and region, so they work either way; the saved ID is brought to the new one, only where the place's
        // map ID is that fort's (another mod may use the old number now). Returns how many places changed.
        // 1.2.0 (owner 2026-11-24): the archers' and Bounty Wardens' corpses moved from 11100-11243 (4-archive blocks: HD sprite, HD
        // corpse, vanilla sprite, vanilla corpse per kind) to 9900-9971 (HD, vanilla corpse per kind; FortSoldierRegistry). Corpses in
        // saves made before keep the old number: those in the scene now and those in DFU's scene cache (scenes left earlier, restored
        // on return) get the new one on load. Returns how many corpses changed.
        internal static int NewCorpseArchive(int old)
        {
            if (old < 11100 || old > 11243) return -1;
            int k = (old - 11100) / 4, part = (old - 11100) % 4;
            return part == 1 ? FortSoldierRegistry.SplitCorpses + 2 * k : part == 3 ? FortSoldierRegistry.SplitCorpses + 2 * k + 1 : -1;
        }
        // The old corpse archive of a new one (the self-test writes an old save with it).
        internal static int OldCorpseArchive(int corpse) { int k = (corpse - FortSoldierRegistry.SplitCorpses) / 2; return 11100 + 4 * k + ((corpse - FortSoldierRegistry.SplitCorpses) % 2 == 1 ? 3 : 1); }
        static Dictionary<string, List<object[]>> SceneCache()
        {
            var field = typeof(SerializableStateManager).GetField("sceneDataCache", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
            return field == null ? null : field.GetValue(SaveLoadManager.StateManager) as Dictionary<string, List<object[]>>;
        }
        static IEnumerable<LootContainerData_v1> CachedLoot()
        {
            var cache = SceneCache(); int slot = (int)StatefulGameObjectTypes.LootContainer;
            if (cache == null) yield break;
            foreach (var scene in cache.Values)
                if (scene != null && scene.Count > slot && scene[slot] != null)
                    foreach (var entry in scene[slot]) { var data = entry as LootContainerData_v1; if (data != null) yield return data; }
        }
        // The scene being loaded: its corpses are drawn while DFU restores the save, before OnLoad, and an archive that no longer
        // exists throws there; so they are renumbered in the save data (OnStartLoad). Scenes left earlier wait in the scene cache.
        internal static int MigrateSavedCorpses(SaveData_v1 save)
        {
            int moved = 0;
            if (save != null && save.lootContainers != null)
                foreach (var data in save.lootContainers)
                {
                    int archive = data == null ? -1 : NewCorpseArchive(data.textureArchive);
                    if (archive >= 0) { data.textureArchive = archive; moved++; }
                }
            if (moved > 0) Debug.Log("[Forts] 1.2.0 save migration: " + moved + " archer/warden corpse(s) in the loading scene moved to archives 9900-9971");
            return moved;
        }
        internal static int MigrateCorpses()
        {
            int moved = 0;
            foreach (var loot in Loot<DaggerfallLoot>())
            {
                var board = loot.GetComponentInChildren<DaggerfallBillboard>(); int archive = board == null ? -1 : NewCorpseArchive(board.Summary.Archive);
                if (archive < 0) continue;
                board.SetMaterial(archive, board.Summary.Record); moved++;
            }
            foreach (var data in CachedLoot())
            {
                int archive = NewCorpseArchive(data.textureArchive);
                if (archive >= 0) { data.textureArchive = archive; moved++; }
            }
            if (moved > 0) Debug.Log("[Forts] 1.2.0 save migration: " + moved + " archer/warden corpse(s) moved to archives 9900-9971");
            return moved;
        }
        // 1.2.0: the head sack (template 7360, icon 9888) became 42000/42000 and the fort map 7361 became 42001 (owner: an item's
        // template and its icon archive share a number). Custom items keep their template as their group index; heads and maps in
        // saves made before are renumbered on load wherever they lie: the player's bags, wagon and other items, loot piles and corpses
        // in the scene and in DFU's scene cache, and quest items. Set directly: SetItem would reset the lord's name on the sack.
        static readonly System.Reflection.FieldInfo GroupIndex = typeof(DaggerfallUnityItem).GetField("groupIndex", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic),
            PlayerArchive = typeof(DaggerfallUnityItem).GetField("playerTextureArchive", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic),
            WorldArchive = typeof(DaggerfallUnityItem).GetField("worldTextureArchive", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        internal static int NewItemTemplate(int old) { return old == 7360 ? FortHeadItem.Template : old == 7361 ? FortMapItem.Template : -1; }
        static bool MigrateItem(DaggerfallUnityItem item)
        {
            if (item == null || GroupIndex == null) return false;
            int template = NewItemTemplate((int)GroupIndex.GetValue(item));
            if (template < 0) return false;
            GroupIndex.SetValue(item, template);
            if (PlayerArchive != null && (int)PlayerArchive.GetValue(item) == 9888) PlayerArchive.SetValue(item, FortHeads.Archive);
            if (WorldArchive != null && (int)WorldArchive.GetValue(item) == 9888) WorldArchive.SetValue(item, FortHeads.Archive);
            return true;
        }
        static int MigrateItems(ItemCollection items)
        {
            int moved = 0;
            if (items != null) for (int i = 0; i < items.Count; i++) if (MigrateItem(items.GetItem(i))) moved++;
            return moved;
        }
        internal static int MigrateItemTemplates()
        {
            var player = GameManager.Instance.PlayerEntity; int moved = 0;
            moved += MigrateItems(player.Items) + MigrateItems(player.WagonItems) + MigrateItems(player.OtherItems);
            foreach (var loot in Loot<DaggerfallLoot>()) moved += MigrateItems(loot.Items);
            foreach (var data in CachedLoot())
                if (data.items != null)
                    foreach (var item in data.items)
                    {
                        int template = NewItemTemplate(item.groupIndex);
                        if (template < 0) continue;
                        item.groupIndex = template; moved++;
                        if (item.playerTextureArchive == 9888) item.playerTextureArchive = FortHeads.Archive;
                        if (item.worldTextureArchive == 9888) item.worldTextureArchive = FortHeads.Archive;
                    }
            if (QuestMachine.Instance != null)
                foreach (ulong uid in QuestMachine.Instance.GetAllActiveQuests())
                {
                    var quest = QuestMachine.Instance.GetQuest(uid); var items = quest == null ? null : quest.GetAllResources(typeof(Item));
                    if (items != null) foreach (Item resource in items) if (MigrateItem(resource.DaggerfallUnityItem)) moved++;
                }
            if (moved > 0) Debug.Log("[Forts] 1.2.0 save migration: " + moved + " head sack(s) / fort map(s) moved to item templates 42000-42001");
            return moved;
        }
        internal static int MigrateQuestPlaces()
        {
            var field = typeof(DaggerfallWorkshop.Game.Questing.Place).GetField("siteDetails", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
            if (field == null || QuestMachine.Instance == null) return 0;
            int moved = 0;
            foreach (ulong uid in QuestMachine.Instance.GetAllActiveQuests())
            {
                var quest = QuestMachine.Instance.GetQuest(uid); var places = quest == null ? null : quest.GetAllResources(typeof(DaggerfallWorkshop.Game.Questing.Place));
                if (places == null) continue;
                foreach (DaggerfallWorkshop.Game.Questing.Place place in places)
                {
                    var site = place.SiteDetails; int key = (int)site.locationId, dfu = DfuId(key); Site fort;
                    if (dfu == key || !sites.TryGetValue(key, out fort) || (site.mapId & 0xfffff) != fort.MapId) continue;
                    site.locationId = (uint)dfu; field.SetValue(place, site); moved++;
                }
            }
            if (moved > 0) Debug.Log("[Forts] 1.2.0 save migration: " + moved + " quest place(s) moved to the new fort location IDs");
            return moved;
        }
        internal static IEnumerable<int> SiteIds { get { return sites.Keys; } }
        internal static string SiteName(int id) { Site site; return sites.TryGetValue(id, out site) ? site.Name : "a fort"; }
        internal static string SiteAsset(int id) { Site site; return sites.TryGetValue(id, out site) ? site.Asset : null; }
        // 0.21.1 (fort quests): a site's map ID and region, and the fort at a map ID (0 = none).
        internal static int SiteMapId(int id) { Site site; return sites.TryGetValue(id, out site) ? site.MapId : 0; }
        internal static string SiteRegion(int id) { Site site; return sites.TryGetValue(id, out site) ? site.Region : null; }
        // Map IDs from DFU (quest sites, the GPS) may carry flag bits above the map pixel number (town locations do).
        internal static int SiteAtMap(int mapId) { mapId &= 0xfffff; return sites.Where(s => s.Value.MapId == mapId).Select(s => s.Key).FirstOrDefault(); }
        readonly Dictionary<int,FortLevel> levels = new Dictionary<int,FortLevel>();
        public static FortMod Instance;
        // 1.0.1 crash fix (owner's travel/talk crashes, 4 dumps): Unity's FindObjectsOfType crashed natively in GameObject::IsActive on a
        // half-destroyed object. DFU 1.1 dropped FindObjectsOfType for the same crashes; use its registry (DaggerfallEnemy, DaggerfallLoot
        // and StaticNPC register themselves) instead.
        internal static IEnumerable<T> Enemies<T>() where T : Component { return ActiveGameObjectDatabase.GetActiveEnemyObjects().Select(g => g.GetComponent<T>()).Where(c => c != null); }
        internal static IEnumerable<T> Loot<T>() where T : Component { return ActiveGameObjectDatabase.GetActiveLootObjects().Select(g => g.GetComponent<T>()).Where(c => c != null); }
        internal static IEnumerable<QuestResourceBehaviour> QuestResources() { return ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().Concat(ActiveGameObjectDatabase.GetActiveStaticNPCQuestResourceBehaviours()); }
        // 1.0.2 (owner playtest): DFU sets CurrentPlayerLocationObject only once the terrain around a new map pixel is ready, so
        // right after fast travel it can still be the town left behind: use it only when it is the map asked for.
        internal static DaggerfallLocation LocationAt(int map)
        {
            var world = GameManager.Instance.StreamingWorld; var here = world.CurrentPlayerLocationObject;
            if (here != null && (here.Summary.MapID & 0xfffff) == map) return here;
            return world.StreamingTarget.GetComponentsInChildren<DaggerfallLocation>().FirstOrDefault(l => (l.Summary.MapID & 0xfffff) == map);
        }
        public Mod Assets, Det;
        public FortLevel Level { get { return GetLevel(LocationId); } }
        public FortSave Data = new FortSave();
        public bool Loading, Travelling;
        static bool quitting;

        internal static void Guard(string what, Action action)
        {
            try { action(); } catch (Exception e) { Debug.LogError("[Forts] " + what + " failed: " + e); }
        }
        [Invoke(StateManager.StateTypes.Start, -5)]
        public static void Init(InitParams args)
        {
            Instance = new GameObject("Forts of Daggerfall").AddComponent<FortMod>();
            DontDestroyOnLoad(Instance.gameObject);
            Instance.Assets = args.Mod;
            Instance.Det = ModManager.Instance.GetMod("daggerfall expanded textures");
            args.Mod.SaveDataInterface = Instance;
            StreamingWorld.OnCreateLocationGameObject += Instance.OnCreate;
            // 1.0.5: every Forts handler on a DFU event is guarded (Guard): a throw would stop DFU's later handlers for that event.
            StreamingWorld.OnUpdateLocationGameObject += (go, allowYield) => Guard("location update", () => Instance.OnUpdateLocation(go, allowYield));
            PlayerEnterExit.OnTransitionExterior += transition => Guard("exterior population", () => Instance.RegisterExteriorPopulation(transition));
            DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallTravelPopUp.OnPostFastTravel += () => Guard("fast travel arrival", Instance.AfterFastTravel);   // 1.0.2
            EnemyDeath.OnEnemyDeath += (sender, e) => Guard("noble death", () => FortSoldier.OnNobleDeath(sender, e));
            EnemyDeath.OnEnemyDeath += (sender, e) => Guard("questor death", () => FortNoble.OnQuestorDeath(sender, e));   // 1.0.3
            TownSoldiers.Init();   // 0.21.0: soldiers in DFU's cities, palaces and guild halls
            FortHeads.Init();   // 0.21.1: fort lords' heads (custom item 7360)
            FortQuests.Init();   // 0.21.1: the Marshals' fort quests
            FortCrashTrail.Init();   // 0.23.1: breadcrumbs around travel and fort teardown (native crash hunt)
            FortTerrainStitch.Init();   // 0.23.1: fort tiles meet their neighbours at the edges (see-through slits)
            FortRewards.Init();   // 0.21.2: unique quest rewards (the Sword of Vocco)
            FortLso.Init();   // 1.0.9d: Language Skills Overhaul leaves Forts' own characters alone
            FortWayside.Init(Instance);   // 1.1.0: Forts soldiers in Wayside Politics' armies (Living World)
            FortLivingGuards.Init(Instance);   // 1.1.1: Settlements and Structures leave Forts' sites alone
            DaggerfallWorkshop.Game.Questing.QuestMachine.OnQuestStarted += quest => Guard("questor title", () => FortLevel.TitleQuestor(quest));
            StartGameBehaviour.OnNewGame += () => { Instance.Data = new FortSave(); Instance.levels.Clear(); };
            SaveLoadManager.OnStartLoad += a => { MigrateSavedCorpses(a); Instance.Loading = true; Instance.levels.Clear(); FortSoldierRegistry.RegisterAll(); };
            SaveLoadManager.OnLoad += a => { Instance.Loading = false; MigrateQuestPlaces(); MigrateCorpses(); MigrateItemTemplates(); Instance.StartCoroutine(Instance.RestoreAfterLoad()); };
            ConsoleCommandsDatabase.RegisterCommand("fort", "Travel outdoors to a fort, or list them all (fort list).", "fort [name|list]", Instance.TravelCommand);
            // Fort levels capture their population when disabled; at quit DFU's world objects are already gone.
            Application.quitting += () => quitting = true;
            args.Mod.LoadSettingsCallback = (settings, change) =>
            {
                ballistaDamage = settings.GetValue<int>("Ballistas", "Damage"); ballistaScales = settings.GetValue<bool>("Ballistas", "ScaleWithLevel");
                foreach (var level in Instance.levels.Values) if (level != null) foreach (var b in level.Ballistas) if (b != null) b.Damage = BallistaDamage();
                FortSoldierRegistry.SetSprites(settings.GetValue<int>("Graphics", "Sprites") == 1);
                TownSoldiers.Enabled = settings.GetValue<bool>("Soldiers", "TownSoldiers");
                DungeonSystems.DungeonTouchplate.EnemiesTrigger = settings.GetValue<bool>("Gimmicks", "EnemiesSetOffTraps");   // 1.0.5 (owner)
                FortLevel.KegsEnabled = settings.GetValue<bool>("Gimmicks", "PowderKegs"); FortLevel.LogsEnabled = settings.GetValue<bool>("Gimmicks", "HangingLogs"); FortLevel.DartsEnabled = settings.GetValue<bool>("Gimmicks", "DartTrap");
                foreach (var feature in FortDeck.Enabled.Keys.ToArray()) FortDeck.Enabled[feature] = settings.GetValue<bool>("Gimmicks", feature);
                FortDeck.CaptiveChance = settings.GetValue<int>("Soldiers", "CapturedSoldierChance");
                FortPrisoners.BanditChance=settings.GetValue<int>("Prisoners","BanditChance");FortPrisoners.OrcChance=settings.GetValue<int>("Prisoners","OrcChance");
                FortPrisoners.UndeadChance=settings.GetValue<int>("Prisoners","UndeadChance");FortPrisoners.GoodReward=settings.GetValue<int>("Prisoners","GoodReward");
                FortConquest.RetakeOneIn = new[] { 1, 2, 3, 4, 5, 0 }[Mathf.Clamp(settings.GetValue<int>("Conquest", "RetakeChance"), 0, 5)];   // 0.23.0; last option: never
                FortConquest.SettleDays = settings.GetValue<int>("Conquest", "SettleDays");
                FortPrisoners.NoReward=settings.GetValue<int>("Prisoners","NoReward");FortPrisoners.Training=settings.GetValue<int>("Prisoners","Training");
                FortPrisoners.FortsEnabled = settings.GetValue<bool>("Prisoners", "FortsEnabled");
                FortPrisoners.Gender = settings.GetValue<int>("Prisoners", "Gender");
                FortPrisoners.StayAfterReward = settings.GetValue<bool>("Prisoners", "StayAfterReward");
                DungeonPrisoners.Enabled = settings.GetValue<bool>("Prisoners", "DungeonsEnabled");
                DungeonPrisoners.Chance = settings.GetValue<int>("Prisoners", "DungeonChance");
                DungeonPrisoners.Maximum = settings.GetValue<int>("Prisoners", "DungeonMaximum");
                DungeonPens.Enabled = settings.GetValue<bool>("Cages", "DungeonsEnabled"); DungeonPens.BeastChance = settings.GetValue<int>("Cages", "DungeonBeastChance");
                DungeonPens.SoldierChance = settings.GetValue<int>("Cages", "DungeonSoldierChance"); DungeonPens.KennelChance = settings.GetValue<int>("Cages", "DungeonKennelChance");
                FortCages.TownChance = settings.GetValue<int>("Cages", "TownCageChance"); FortCages.BanditChance = settings.GetValue<int>("Cages", "TownCageBandit");
                FortCages.BeastChance = settings.GetValue<int>("Cages", "BeastCageChance");
                FortDiscovery.Sightings = settings.GetValue<bool>("Discovery", "Sightings"); FortDiscovery.Maps = settings.GetValue<bool>("Discovery", "FortMaps");
                FortDiscovery.Rumours = settings.GetValue<bool>("Discovery", "Rumours"); FortDiscovery.PrisonerTips = settings.GetValue<int>("Discovery", "PrisonerTips");
                FortLevel.CityPatrols = settings.GetValue<bool>("Soldiers", "CityPatrols");
                FortWayside.Soldiers = settings.GetValue<bool>("LivingWorld", "ArmySoldiers"); FortWayside.Marshals = settings.GetValue<bool>("LivingWorld", "ArmyMarshals");   // 1.1.0
            };
            args.Mod.LoadSettings();
            FortPrisoners.Init();
            FortDiscovery.Init();   // 0.26.0
            FortWatergate.Init();
            DungeonPrisoners.Init();
            DungeonPens.Init();   // 1.0.5
            FortSelfTest.TryStart(Instance);
            args.Mod.IsReady = true;
            Debug.Log("[Forts] Ready "+args.Mod.ModInfo.ModVersion+" ("+sites.Count+" forts).");
        }

        void Update() { if(!Loading && !Travelling){FortPrisoners.Watch(this);FortDiscovery.Watch();} }
        internal static void RefreshKarenCorpses()
        {
            foreach (var corpse in Loot<DaggerfallLoot>())
            {
                int original = corpse.TextureArchive;
                int kind = original == 9409 || original == 9411 ? FortSoldierRegistry.KarenOrcId :
                    original == 9413 || original == 9415 ? FortSoldierRegistry.LadyKarenId : 0;
                if (kind == 0) continue;
                int archive = FortSoldierRegistry.CorpseOf(kind);
                if (original == archive) continue;
                var billboard = corpse.GetComponent<DaggerfallBillboard>();
                if (billboard == null) continue;
                float oldHeight = billboard.Summary.Size.y;
                billboard.SetMaterial(archive, corpse.TextureRecord);
                corpse.transform.position += Vector3.up * (billboard.Summary.Size.y - oldHeight) / 2;
                corpse.TextureArchive = archive;
            }
        }
        // Fallen soldiers in conquered orc keeps (0.17.2): "Fallen soldier <HD archive> <record>" billboards follow Soldiers / Sprites.
        internal static void RefreshFallenSoldiers()
        {
            foreach (var corpse in Instance.levels.Values.Where(l => l != null).SelectMany(l => l.GetComponentsInChildren<DaggerfallBillboard>()))
            {
                if (!corpse.name.StartsWith("Fallen soldier ")) continue;
                var parts = corpse.name.Substring(15).Split(' '); int hd, record;
                if (parts.Length != 2 || !int.TryParse(parts[0], out hd) || !int.TryParse(parts[1], out record)) continue;
                int archive = FortLevel.FallenArchive(hd);
                if (corpse.Summary.Archive == archive) continue;
                float oldHeight = corpse.Summary.Size.y;
                corpse.SetMaterial(archive, record);
                // Lying corpses keep their base on the ground; the hanged man keeps his rope's top at the gibbet arm.
                float shift = (corpse.Summary.Size.y - oldHeight) / 2;
                corpse.transform.position += Vector3.up * (record == FortLevel.FallenHanged ? -shift : shift);
            }
        }
        static int ballistaDamage = 15; static bool ballistaScales;
        // Fixed by default; the ScaleWithLevel setting adds 10% per player level above 1.
        public static int BallistaDamage()
        {
            int level = GameManager.HasInstance && GameManager.Instance.PlayerEntity != null ? Mathf.Max(1, GameManager.Instance.PlayerEntity.Level) : 1;
            return ballistaScales ? Mathf.RoundToInt(ballistaDamage * (1 + 0.1f * (level - 1))) : ballistaDamage;
        }
        public FortLevel GetLevel(int id)
        {
            FortLevel level;
            return levels.TryGetValue(id,out level) ? level : null;
        }
        public bool Find(out DFLocation location,int id=LocationId)
        {
            location=default(DFLocation);
            Site site;
            if(!sites.TryGetValue(id,out site))return false;
            var reader = DaggerfallUnity.Instance.ContentReader;
            return reader.GetLocation(site.Region,site.Name,out location) &&
                location.Exterior.RecordElement.Header.LocationId==DfuId(id) && location.MapTableData.MapId==site.MapId &&
                reader.LocationIdToMapId(DfuId(id))==site.MapId;
        }
        void OnCreate(DaggerfallLocation location)
        {
            var legacy=location.Summary.LegacyLocation;
            int id=FortKey(legacy.Exterior.RecordElement.Header.LocationId);
            Site site;
            if(!sites.TryGetValue(id,out site) || legacy.MapTableData.MapId!=site.MapId || legacy.Name!=site.Name)return;
            var old=GetLevel(id);
            if(old!=null && old.transform.parent==location.transform)return;
            if (DungeonSystems.DungeonSystemsMod.Instance == null || Det == null)
                throw new InvalidOperationException("Forts require Dungeon Systems and Daggerfall Expanded Textures.");
            var root = new GameObject(site.Name); root.transform.SetParent(location.transform, false);
            root.transform.localPosition = BlockCentre(legacy) + Vector3.up * 2 * MeshReader.GlobalScale;
            if (legacy.Exterior.ExteriorData.Width * legacy.Exterior.ExteriorData.Height > 1) SeatOnFortBlock(location, root.transform.position);
            try
            {
                var level=root.AddComponent<FortLevel>();level.Build(this,location,site.Asset);
                if(old!=null && old.isActiveAndEnabled)Capture(old);
                levels[id]=level;
                if (!Loading && !SaveLoadManager.Instance.LoadInProgress) level.Populate();
                if(!level.Plan.Town)
                {
                    location.gameObject.AddComponent<FortExteriorHider>();
                    // The keep cellar is the only dungeon entrance; DFU's exit placement uses the lowest active one.
                    foreach(var doors in location.GetComponentsInChildren<DaggerfallStaticDoors>(true))
                        if(!doors.transform.IsChildOf(root.transform))doors.gameObject.SetActive(false);
                }
            }
            catch(Exception e)
            {
                levels.Remove(id);Destroy(root);Debug.LogError("[Forts] Fort build failed; preserving the native exterior: "+e);
            }
        }
        // 0.25.0 (city forts hug their city): a fort's block may sit off its tile's centre in a W x H location of blank filler blocks
        // (BlankBlock: blend-space ground, so DFU flattens and tiles the fort block alone). 1x1 forts keep the centre (409.6, 409.6).
        public const string BlankBlock = "FOD_BLANK.RMB";
        public static Vector2Int FortBlock(DFLocation location)
        {
            var names = location.Exterior.ExteriorData.BlockNames; int w = Math.Max(1, (int)location.Exterior.ExteriorData.Width);
            for (int i = 0; names != null && i < names.Length; i++) if (names[i] != BlankBlock) return new Vector2Int(i % w, i / w);
            return Vector2Int.zero;
        }
        // The fort block's first ground tile (of 128 per terrain side) and its centre in the location's local space.
        public static Vector2Int FortTile(DFLocation location)
        {
            var origin = TerrainHelper.GetLocationTerrainTileOrigin(location); var block = FortBlock(location);
            return new Vector2Int(origin.X + block.x * RMBLayout.RMBTilesPerBlock, origin.Y + block.y * RMBLayout.RMBTilesPerBlock);
        }
        public static Vector3 BlockCentre(DFLocation location)
        {
            var tile = FortTile(location); float half = RMBLayout.RMBTilesPerBlock / 2f;
            return new Vector3((tile.x + half) * RMBLayout.RMBTileSide, 0, (tile.y + half) * RMBLayout.RMBTileSide);
        }
        // DFU sets a location's height from the terrain at 55% across its tile, which an off-centre fort block does not cover: seat the
        // location (and its RMB buildings) on the fort block's flattened ground instead.
        static void SeatOnFortBlock(DaggerfallLocation location, Vector3 centre)
        {
            var terrainObject = GameManager.Instance.StreamingWorld.GetTerrainFromPixel(location.Summary.MapPixelX, location.Summary.MapPixelY);
            var ground = terrainObject == null ? null : terrainObject.GetComponent<Terrain>(); if (ground == null) return;
            var p = location.transform.position; p.y = ground.transform.position.y + ground.SampleHeight(centre);
            location.transform.position = p;
        }
        void OnUpdateLocation(GameObject go, bool allowYield)
        {
            var location = go.GetComponent<DaggerfallLocation>();
            if(location==null)return;
            var level=GetLevel(FortKey(location.Summary.LegacyLocation.Exterior.RecordElement.Header.LocationId));
            if(level==null || level.transform.parent!=go.transform)return;
            // 1.0.2: DFU finishes a location's update over several frames; travelled away meanwhile, its terrain tile is already gone.
            if(GameManager.Instance.StreamingWorld.GetTerrainFromPixel(location.Summary.MapPixelX,location.Summary.MapPixelY)==null)return;
            level.MatchGround(location);
            foreach (var marker in go.GetComponentsInChildren<Billboard>(true))
                if(marker.Summary.FlatType==FlatTypes.Editor && marker.Summary.EditorFlatType==EditorFlatTypes.Start)
                {
                    marker.transform.SetParent(level.transform,true);
                    marker.transform.position=level.transform.TransformPoint(level.TravelArrival + Vector3.up * 0.2f);
                    marker.gameObject.SetActive(true);var renderer=marker.GetComponent<Renderer>();if(renderer!=null)renderer.enabled=false;
                }
            location.EnumerateStartMarkers();
            if(level.Plan.Town)return;
            FortExteriorHider.Hide(go.transform);
            // Native template doors stay off; keeps supply their own cellar entrance.
            foreach (var doors in go.GetComponentsInChildren<DaggerfallStaticDoors>(true))
                if (!doors.transform.IsChildOf(level.transform)) doors.gameObject.SetActive(false);
        }
        IEnumerator RestoreAfterLoad()
        {
            yield return null;
            if (!Data.MapNotebookMigrated && FortDeck.On(FortDeck.TreasureMap))
            {
                var sets = Data.MapPieces.Select(id => FortDeck.MapSet(this, id)).Where(set => set != null).Distinct();
                foreach (var set in sets)
                    FortLevel.UpdateTreasureMapNote(Data, set, Population(set[0]).TreasureDug);
                Data.MapNotebookMigrated = true;
            }
            foreach(var level in levels.Values.ToArray())
                if(level!=null && level.isActiveAndEnabled)level.Populate(true);
        }
        void RegisterExteriorPopulation(PlayerEnterExit.TransitionEventArgs args)
        {
            if(Loading || SaveLoadManager.Instance.LoadInProgress)return;
            // Fort children survive building transitions, but DFU clears their registrations before entering.
            var state=SaveLoadManager.StateManager;
            var registeredLoot=new HashSet<ulong>(state.GetLootContainerData().Select(l=>l.loadID));
            foreach(var level in levels.Values)
            {
                if(level==null || !level.isActiveAndEnabled || !level.Populated)continue;
                foreach(var loot in level.GetComponentsInChildren<SerializableLootContainer>())
                    if(loot.LoadID!=0 && registeredLoot.Add(loot.LoadID))
                        SaveLoadManager.RegisterSerializableGameObject(loot);
                foreach(var enemy in level.GetComponentsInChildren<SerializableEnemy>())
                    if(enemy.LoadID!=0 && !state.ContainsEnemy(enemy.LoadID))
                        SaveLoadManager.RegisterSerializableGameObject(enemy);
            }
        }
        public string TravelCommand(string[] args)
        {
            if(args.Length==0)return Travel();
            if(args.Length==1 && args[0].Equals("list",StringComparison.OrdinalIgnoreCase))return ListForts();
            if(args.Length==1)
                foreach(var site in sites)
                    if(args[0].Equals(site.Value.Command,StringComparison.OrdinalIgnoreCase))return Travel(site.Key);
            // Owner playtest 2026-11-18 ("fort daggerfall"): a unique start of a command or of a fort's name also travels.
            string typed=string.Concat(args).Replace("'","").ToLowerInvariant();
            var matches=sites.Where(s=>s.Value.Command.StartsWith(typed) || s.Value.Name.Replace(" ","").Replace("'","").ToLowerInvariant().StartsWith(typed)).ToList();
            if(typed.Length>0 && matches.Count==1)return Travel(matches[0].Key);
            return "Usage: fort ["+string.Join("|",sites.Values.Select(s=>s.Command).ToArray())+"]";
        }
        // "fort list" (owner 2026-11-22): every fort by province and kind, each section sorted by region, then name.
        string ListForts()
        {
            var text=new System.Text.StringBuilder();
            foreach(bool hammerfell in new[]{false,true})
                foreach(bool town in new[]{true,false})
                {
                    var forts=sites.Where(s=>FortSoldierRegistry.HammerfellRegions.Contains(s.Value.Region)==hammerfell &&
                        (FortQuests.Facts.ContainsKey(s.Key) && FortQuests.Facts[s.Key].Town)==town).Select(s=>s.Value).OrderBy(s=>s.Region).ThenBy(s=>s.Name).ToList();
                    text.Append(text.Length>0?"\n":"").Append("# "+(hammerfell?"Hammerfell":"High Rock")+" Forts ("+(town?"Towns":"Hostile")+"): "+forts.Count+"\n");
                    foreach(var f in forts)text.Append("* "+f.Name+" - "+f.Region+"\n");
                }
            return text.ToString();
        }
        public string Travel(int id=LocationId)
        {
            var gm = GameManager.Instance; DFLocation location;
            if (Travelling || !gm.StateManager.GameInProgress || SaveLoadManager.Instance.LoadInProgress || gm.PlayerEnterExit.IsPlayerInside)
                return "Visit a fort while standing outdoors.";
            if (!Find(out location,id)) return "Fort unavailable. Check for a conflicting world location.";
            FortCrashTrail.Fort(SiteName(id), "fort travel begins"); Capture(); Travelling = true;
            var h = location.Exterior.RecordElement.Header;
            gm.PlayerEnterExit.RespawnPlayer(h.X, h.Y, false, true);
            StartCoroutine(FinishTravel(id)); return "Travelling to "+location.Name+".";
        }
        IEnumerator FinishTravel(int id)
        {
            float deadline = Time.realtimeSinceStartup + 90;
            do { yield return null; } while (GameManager.Instance.PlayerEnterExit.IsRespawning && Time.realtimeSinceStartup < deadline);
            ArriveAt(id);
            Travelling = false;
            // Playtest 2026-11-15 crashed (native fault in the Mono GC) on the 27th fort teleport: free what earlier forts left behind.
            Resources.UnloadUnusedAssets();
        }
        // The fort's arrival point, before its main gate.
        void ArriveAt(int id)
        {
            var level=GetLevel(id);
            if (level==null || !level.isActiveAndEnabled) return;
            Vector3 floor=level.transform.TransformPoint(level.TravelArrival + Vector3.up * 0.2f);
            int mapId=sites[id].MapId;
            var terrainObject=GameManager.Instance.StreamingWorld.GetTerrainFromPixel(mapId%1000,mapId/1000);
            if(terrainObject!=null)
            {
                var ground=terrainObject.GetComponent<Terrain>();
                floor.y=Mathf.Max(floor.y,ground.SampleHeight(floor)+ground.transform.position.y+0.2f);
            }
            Warp(floor,level.ArrivalYaw);
            DaggerfallUI.AddHUDText(sites[id].Name,5);
        }
        // 1.0.2 (owner playtest): DFU's fast travel sets the player at a random edge of the destination location (start markers count
        // only in cities). A city fort's location is a field of blank blocks with the fort off-centre, so that edge can be a long walk
        // from the fort: arrive where the "fort" command does instead, once DFU has placed the player.
        static readonly System.Reflection.FieldInfo autoReposition = typeof(StreamingWorld).GetField("autoRepositionMethod", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        void AfterFastTravel()
        {
            var pixel = GameManager.Instance.PlayerGPS.CurrentMapPixel;
            int id = SiteAtMap(pixel.Y * 1000 + pixel.X);
            if (id != 0 && !Travelling) StartCoroutine(ArriveAfterFastTravel(id));
        }
        IEnumerator ArriveAfterFastTravel(int id)
        {
            var world = GameManager.Instance.StreamingWorld; float deadline = Time.realtimeSinceStartup + 90;
            System.Func<bool> placing = () => world.IsInit || (autoReposition != null && (StreamingWorld.RepositionMethods)autoReposition.GetValue(world) != StreamingWorld.RepositionMethods.None);
            do { yield return null; } while ((placing() || GetLevel(id) == null) && Time.realtimeSinceStartup < deadline);
            yield return null;
            if (!placing() && !GameManager.Instance.PlayerEnterExit.IsPlayerInside) ArriveAt(id);
        }
        public static void Warp(Vector3 floor, float yaw)
        {
            var gm = GameManager.Instance; var body = gm.PlayerObject.GetComponent<CharacterController>();
            body.enabled = false; body.transform.position = floor + Vector3.up * (body.height/2 - body.center.y + 0.1f); body.enabled = true;
            gm.PlayerMotor.CancelMovement = true; gm.PlayerMotor.FreezeMotor = 0.1f;
            gm.PlayerObject.GetComponent<PlayerGroundMotor>().ClearActivePlatform(); gm.AcrobatMotor.ClearFallingDamage();
            gm.PlayerMouseLook.SetFacing(yaw, 0); gm.PlayerObject.transform.rotation = Quaternion.Euler(0, yaw, 0);
            gm.MainCamera.transform.rotation = Quaternion.Euler(0, yaw, 0); Physics.SyncTransforms();
        }
        public void Capture()
        {
            foreach(var level in levels.Values)
                if(level!=null && level.isActiveAndEnabled)Capture(level);
        }
        public void Capture(FortLevel level)
        {
            if(quitting || Loading || !level.Populated || GetLevel(level.LocationId)!=level)return;
            var state=Population(level.LocationId);
            // 0.21.2: an enemy without its entity (DFU never set it up) cannot be saved; skip it rather than lose the whole save.
            state.Enemies=level.GetComponentsInChildren<SerializableEnemy>(true).Where(e=>{var b=e.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>();return b!=null && b.Entity!=null;}).Select(e=>(EnemyData_v1)e.GetSaveData()).Where(e=>e!=null).ToArray();
            foreach(var enemy in state.Enemies)enemy.localPosition=level.transform.InverseTransformPoint(enemy.currentPosition);
            Debug.Log("[Forts] Captured "+level.name+": "+state.Enemies.Length+" of "+level.GetComponentsInChildren<SerializableEnemy>(true).Length+" actors");
            // OnDisable can run after the fort's child objects have become inactive.
            state.Loot=level.GetComponentsInChildren<SerializableLootContainer>(true)
                .Union(Loot<SerializableLootContainer>()).Select(l=>(LootContainerData_v1)l.GetSaveData())
                .Where(l=>l!=null && l.worldContext==WorldContext.Exterior && level.Contains(l.currentPosition)).ToArray();
            foreach(var loot in state.Loot)loot.localPosition=level.transform.InverseTransformPoint(loot.currentPosition);
            Guard("restock note",()=>level.Restock(state,true));
        }
        public FortPopulation Population(int id)
        {
            if(id==LocationId)return Data;
            FortPopulation state;
            if(!Data.OtherForts.TryGetValue(id,out state))
                Data.OtherForts.Add(id,state=new FortPopulation());
            return state;
        }
        public Type SaveDataType { get { return typeof(FortSave); } }
        public object NewSaveData() { return new FortSave(); }
        public object GetSaveData() { Capture(); return Data; }
        public void RestoreSaveData(object saved)
        {
            var data = saved as FortSave;
            if(data==null || data.Version!=1)
                throw new ArgumentException("Invalid Forts of Daggerfall save.");
            if(data.OtherForts==null)data.OtherForts=new Dictionary<int,FortPopulation>();
            if(data.Prisoners==null)data.Prisoners=new List<FortPrisoner>();
            if(data.MapPieces==null)data.MapPieces=new List<int>();
            if(data.DungeonPrisoners==null)data.DungeonPrisoners=new Dictionary<int,List<FortPrisoner>>();
            if(data.DungeonPens==null)data.DungeonPens=new Dictionary<int,List<DungeonPen>>();
            if(data.DungeonPrisoners.Count>16000 || data.DungeonPrisoners.Values.Any(list => list == null || list.Count > 8 ||
                list.Any(p => p == null || p.LoadId == 0 || p.State < 0 || p.State > FortPrisoner.Dead ||
                    !(p.Position.sqrMagnitude < 8192f * 8192f) || p.Yaw < 0 || p.Yaw > 3)))
                throw new ArgumentException("Invalid dungeon prisoners in save.");
            if(data.Prisoners.Count>512 || data.Prisoners.Any(p=>p==null || p.State<0 || p.State>FortPrisoner.Dead))
                throw new ArgumentException("Invalid fort prisoners in save.");
            if(data.OtherForts.Keys.Any(id=>id==LocationId || !sites.ContainsKey(id)))
                throw new ArgumentException("Unrecognised fort in save.");
            var enemyIds=new HashSet<ulong>();var lootIds=new HashSet<ulong>();
            foreach(var state in data.OtherForts.Values.Concat(new FortPopulation[]{data}))
            {
                // 1.0.2: sanity caps only (a corrupt save), well above any fort's real count.
                if(state==null || (state.Enemies!=null && state.Enemies.Length>256) || (state.Loot!=null && state.Loot.Length>1024))
                    throw new ArgumentException("Invalid fort population in save.");
                if(state.RescueStep<0 || state.RescueStep>32 ||
                    !(state.RescuePosition.sqrMagnitude<=64*64))
                    throw new ArgumentException("Invalid fort rescue in save.");
                if(state.Enemies!=null)foreach(var enemy in state.Enemies)
                    if(enemy==null || enemy.loadID==0 || !enemyIds.Add(enemy.loadID))throw new ArgumentException("Invalid or duplicate fort enemy identity.");
                if(state.Loot!=null)foreach(var loot in state.Loot)
                    if(loot==null || loot.loadID==0 || !lootIds.Add(loot.loadID))throw new ArgumentException("Invalid or duplicate fort loot identity.");
            }
            Data=data;
        }
    }

    public class FortExteriorHider : MonoBehaviour
    {
        public static void Hide(Transform root)
        {
            foreach (Transform child in root)
                if (child.gameObject.activeSelf && (child.GetComponent<DaggerfallRMBBlock>() != null || child.GetComponent<DaggerfallBillboardBatch>() != null))
                    child.gameObject.SetActive(false);
        }
        // shortcut: the local automap retains its native template, add a matching layout when building town forts.
        void LateUpdate() { Hide(transform); }
    }
}
