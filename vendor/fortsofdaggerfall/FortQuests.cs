using System;
using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Utility;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 0.21.1 (owner, 2026-11-17; QUEST_DESIGN.md): fort quests. The first is the palace Marshal's "Break the warband"
    // (Quests/FODMWB01.txt): kill the lord of a bandit or orc fort that still has one, then report back to the Marshal.
    // The Marshal picks a fort in his own region, else the nearest fitting fort anywhere. Two bridges into DFU's quest system:
    // the quest's fort is the fixed place FodQuestFort, pointed at the chosen fort just before the quest is parsed, and the
    // trigger condition "fort lord slain at _place_" reads the fort's saved LeaderSlain.
    public static class FortQuests
    {
        public const string Warband = "FODMWB01", PlaceName = "FodQuestFort";
        static List<int> lordForts;

        internal static void Init()
        {
            QuestMachine.Instance.RegisterAction(new FortLordSlain(null));
            QuestMachine.Instance.RegisterAction(new FortHeadGiven(null));
            QuestMachine.Instance.RegisterAction(new FortHeadTaken(null));
            foreach (var action in new IQuestAction[] { new FortPlaceFoe(null), new FortFoeHead(null), new FortFoeHeadGiven(null), new FortFoeHeadTaken(null),
                new FortOutlaw(null), new FortNickname(null), new FortBallistasSilenced(null), new FortScouted(null),
                new FortQuestCaptive(null), new FortRansom(null), new FortDeserter(null), new FortHide(null),
                new FortCleared(null), new FortCacheTaken(null), new FortRestock(null), new FortDispatchDelivered(null),
                new FortGateOpened(null), new FortSpy(null), new FortSpyOutcome(null), new FortPayGold(null), new FortOccupy(null), new FortRouted(null) })
                QuestMachine.Instance.RegisterAction(action);
            // The vanilla-pool quests (QuestList-FortsOfDaggerfall.txt); reload, as DFU may have read its lists before this mod started.
            if (QuestListsManager.RegisterQuestList("FortsOfDaggerfall") && GameManager.Instance.QuestListsManager != null)
                GameManager.Instance.QuestListsManager.LoadQuestLists();
            RegisterOutlawKinds();
            // The vanilla quest-givers' fort rows (FortQuestPools): ready before a pool quest can be offered.
            FortQuestPools.Init();
            FortMainQuest.Init();   // 0.22.0: the main quest, "The Duke's Daughter"
            FortConquest.Init();   // 0.23.0: the Marshals' conquest quest
            SaveLoadManager.OnLoad += data => FortQuestPools.Refresh();
        }

        // What the quests need to know about each fort without building it, read once from its plan (shortcut: about a second on
        // the first Get Quest; precompute at build time if that hitch shows).
        internal sealed class FortFacts { public int Id; public bool Lord, Orcs, Timber, Lair, Town, Conjurer, Enemy; }
        static Dictionary<int, FortFacts> facts;
        internal static Dictionary<int, FortFacts> Facts
        {
            get
            {
                if (facts != null) return facts;
                var host = FortMod.Instance; var all = new Dictionary<int, FortFacts>();
                foreach (int id in FortMod.SiteIds)
                {
                    DFLocation location;
                    if (!host.Find(out location, id)) continue;
                    var plan = (FortPlan)SaveLoadManager.Deserialize(typeof(FortPlan), host.Assets.GetAsset<TextAsset>(FortMod.SiteAsset(id)).text);
                    var surface = location.MapTableData.DungeonType;
                    if (!string.IsNullOrEmpty(plan.SurfaceType)) surface = (DFRegion.DungeonTypes)Enum.Parse(typeof(DFRegion.DungeonTypes), plan.SurfaceType);
                    bool undead = surface == DFRegion.DungeonTypes.Crypt || surface == DFRegion.DungeonTypes.VampireHaunt;
                    all[id] = new FortFacts
                    {
                        Id = id, Lord = FortLevel.PlanHasLord(plan, surface), Orcs = FortLevel.HoldersOf(plan) == FortLevel.Holder.Orcs, Timber = plan.Scenario == "Timber" || plan.Scenario == "OrcHold",
                        // A beast's lair: a ruined or undead fort (not a town, not a special or conjurer fort).
                        Lair = !plan.Town && string.IsNullOrEmpty(plan.Special) && plan.KeepStyle != "Conjurer" && (undead || plan.Ruin || plan.DesertRuin),
                        Town = plan.Town && string.IsNullOrEmpty(plan.Special),   // a friendly town fort (not the guild or special forts)
                        Conjurer = plan.KeepStyle == "Conjurer",   // the Hammerfell conjurer towers
                        Enemy = !plan.Town   // 0.26.0: held by its own band (FortCages: a freed bandit names one)
                    };
                }
                return facts = all;
            }
        }
        internal static List<int> LordForts { get { return Facts.Values.Where(f => f.Lord).Select(f => f.Id).ToList(); } }

        // The saved state only, so an unvisited fort gains no entry (its lord is alive).
        internal static bool LordSlain(int id)
        {
            var data = FortMod.Instance.Data; FortPopulation state;
            if (id == FortMod.LocationId) return data.LeaderSlain;
            return data.OtherForts != null && data.OtherForts.TryGetValue(id, out state) && state.LeaderSlain;
        }

        // Forts already named by a running Marshal quest.
        static HashSet<int> Taken()
        {
            var taken = new HashSet<int>();
            foreach (ulong uid in QuestMachine.Instance.GetAllActiveQuests())
            {
                var quest = QuestMachine.Instance.GetQuest(uid);
                if (quest == null || !quest.QuestName.StartsWith("FOD")) continue;
                var place = quest.GetPlace(new Symbol("_fort_"));
                if (place != null) taken.Add(FortMod.SiteAtMap(place.SiteDetails.mapId));
            }
            return taken;
        }

        // A fort with a living lord: in the Marshal's region if he has one, else the nearest anywhere; 0 = none left.
        internal static int PickWarbandFort(string region, DFPosition pixel, System.Random rng)
        {
            return PickFort(LordForts.Where(id => !LordSlain(id)), region, pixel, rng);
        }
        // Any fitting fort not already named by a running Marshal quest: the Marshal's own region first, else the nearest.
        internal static int PickFort(IEnumerable<int> fitting, string region, DFPosition pixel, System.Random rng)
        {
            var taken = Taken();
            var open = fitting.Where(id => !taken.Contains(id)).ToList();
            var local = open.Where(id => FortMod.SiteRegion(id) == region).ToList();
            if (local.Count > 0) return local[rng.Next(local.Count)];
            if (open.Count == 0) return 0;
            return open.OrderBy(id => { int map = FortMod.SiteMapId(id); int dx = map % 1000 - pixel.X, dy = map / 1000 - pixel.Y; return dx * dx + dy * dy; }).First();
        }

        // A fort quest for the chosen fort, its place row set first (the place is resolved while the quest is parsed).
        internal static Quest FortQuest(string name, int fort, int factionId)
        {
            var places = QuestMachine.Instance.PlacesTable;
            // A fort-less quest (the deserter, the nervous man) passes 0: its places are its own.
            if (fort > 0)
            {
                string p1 = FortMod.DfuId(fort).ToString();
                if (places.HasValue(PlaceName)) places.SetValue("p1", PlaceName, p1);
                else places.AddIntoTable(new[] { PlaceName + ", " + p1 + ", 0, 0" });
            }
            // LoadQuest, not GetQuest: GetQuest only finds mod quests listed in the manifest's LooseQuestsList (set by DFU's own mod
            // builder); LoadQuest finds the bundled quest text by asset name.
            var quest = GameManager.Instance.QuestListsManager.LoadQuest(new QuestData { name = name, path = "" }, factionId);
            // 1.0.3: 114 town forts are hamlets and villages to DFU, so a fort-less quest's "remote hamlet/village" could name one
            // (the occupied town test landed in Fort Gildercross). Parse again (unstarted quests are simply dropped).
            for (int tries = 0; fort == 0 && tries < 8 && NamesFort(quest); tries++)
                quest = GameManager.Instance.QuestListsManager.LoadQuest(new QuestData { name = name, path = "" }, factionId);
            Prepare(quest);
            return quest;
        }
        internal static bool NamesFort(Quest quest)
        {
            return quest != null && quest.GetAllResources(typeof(Place)).Cast<Place>().Any(p => p.SiteDetails.mapId != 0 && FortMod.SiteAtMap(p.SiteDetails.mapId) != 0);
        }
        // Foes recast before the offer is shown, so the offer, the journal and the spawned foes agree.
        static void Prepare(Quest quest)
        {
            if (quest == null) return;
            var rng = new System.Random(unchecked((int)quest.UID));
            if (quest.QuestName == Nervous)
            {
                // Owner (2026-11-17): a man in a male prisoner's look with a vanilla rogue's stats, named for his look's race.
                int kind = FortSoldierRegistry.OutlawKinds[rng.Next(FortSoldierRegistry.OutlawKinds.Length)];
                QuestFort.Recast(quest.GetFoe(new Symbol("_outlaw_")), kind, FortPrisoners.NameFor(FortSoldierRegistry.PrisonerLookOf(kind)));
            }
            else if (quest.QuestName == Occupied) FortOccupation.Muster(quest, rng);
        }
        internal static Quest WarbandQuest(int fort, int factionId) { return FortQuest(Warband, fort, factionId); }

        // The Marshal's quests (QUEST_DESIGN.md, batch 1): each picks its own kind of fort; he offers one of those that can be
        // given, at random.
        public const string Ballistas = "FODMBL01", Scout = "FODMSC01";
        internal static string OnlyKind;
        public static readonly string[] Beasts = { "FODMHB01", "FODMHB02", "FODMHB03" };   // giant, centaur, sabretooth tiger
        // Batch 2.
        public const string Deserter = "FODMDS01", Nervous = "FODMNM01", Ransom = "FODMRS01", Daughter = "FODMND01";
        public static readonly string[] Defences = { "FODMDF01", "FODMDF02", "FODMDF03", "FODMDF04" };   // bandits, orcs, giants, centaurs
        // Batch 3.
        public const string OpenGates = "FODMOG01", Spy = "FODMSP01";
        // Owner (2026-11-17): a hamlet held by another region's soldiers (FortQuestOccupation.cs).
        public const string Occupied = "FODMOC01";
        internal static Quest OfferMarshal(int factionId, System.Random rng = null)
        {
            rng = rng ?? new System.Random();
            var gps = GameManager.Instance.PlayerGPS; string region = gps.CurrentRegionName; var pixel = gps.CurrentMapPixel;
            var living = LordForts.Where(id => !LordSlain(id)).ToList();
            var kinds = new List<KeyValuePair<string, Func<int>>>
            {
                new KeyValuePair<string, Func<int>>(Warband, () => PickFort(living, region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Ballistas, () => PickFort(living.Where(id => !Facts[id].Timber), region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Scout, () => PickFort(living, region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Beasts[rng.Next(Beasts.Length)], () => PickFort(Facts.Values.Where(f => f.Lair).Select(f => f.Id), region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Deserter, () => -1),
                new KeyValuePair<string, Func<int>>(Nervous, () => -1),
                new KeyValuePair<string, Func<int>>(Occupied, () => -1),
                new KeyValuePair<string, Func<int>>(Ransom, () => PickFort(living, region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Daughter, () => PickFort(living, region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(Defences[rng.Next(Defences.Length)], () => PickFort(Facts.Values.Where(f => f.Town).Select(f => f.Id), region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(OpenGates, () => PickFort(living, region, pixel, rng)),
                new KeyValuePair<string, Func<int>>(FortConquest.Quest, () => PickFort(FortConquest.Targets(region), region, pixel, rng)),   // 0.23.0
                // The spy hides among the palace's guards: only when town soldiers stand in palaces (Town Soldiers setting).
                new KeyValuePair<string, Func<int>>(Spy, () => TownSoldiers.Enabled && TownSoldiers.Instance != null && TownSoldiers.Instance.Inside.Count(g => g != null && g != TownSoldiers.Instance.Marshal && !g.Hostile) >= 2 ? -1 : 0),
            };
            // OnlyKind (self-test only): offer just that quest, so a test can play one kind through the real offer window.
            foreach (var kind in kinds.Where(k => OnlyKind == null || k.Key == OnlyKind).OrderBy(k => rng.Next()))
            {
                int fort = kind.Value();
                if (fort == 0) continue;
                var quest = FortQuest(kind.Key, Math.Max(fort, 0), factionId);   // -1: a quest without a fort
                if (quest != null) return quest;   // null: DFU could not place it here (no hamlet in this region): try another kind
            }
            return null;
        }

        // Bandit-leader looks for outlaws (the Fighters Guild bounty, later the nervous man), registered before any save restores one.
        internal static void RegisterOutlawKinds()
        {
            foreach (var look in FortLeaders.Bandits.Concat(FortLeaders.Warchiefs)) GameObjectHelper.EnemyDict[look.Id] = FortSoldierRegistry.Register(look.Id);
        }
    }

    // Get Quest from a Marshal: DFU's own offer (accept/refuse, questor, journal), with the fort quest instead of a pool quest.
    public class MarshalQuestWindow : DaggerfallQuestOfferWindow
    {
        readonly string noWork; readonly Func<int, Quest> offer;
        // offer (0.22.0): another quest than the Marshal's (Duke Vocco offers the main quest through this window too).
        public MarshalQuestWindow(IUserInterfaceManager ui, StaticNPC.NPCData npc, string noWork, Func<int, Quest> offer = null)
            : base(ui, npc, DaggerfallConnect.Arena2.FactionFile.SocialGroups.Nobility, false) { this.noWork = noWork; this.offer = offer; }
        protected override void GetQuest()
        {
            if (QuestMachine.Instance.IsLastNPCClickedAnActiveQuestor()) return;
            offeredQuest = offer != null ? offer(questorNPC.factionID) : FortQuests.OfferMarshal(questorNPC.factionID);
            if (offeredQuest == null) { FortText.Box(noWork); return; }
            var box = QuestMachine.Instance.CreateMessagePrompt(offeredQuest, (int)QuestMachine.QuestMessages.QuestorOffer);
            if (box == null) return;
            box.OnButtonClick += OfferQuest_OnButtonClick;
            box.Show();
        }
    }

    // Quest condition "fort lord slain at _place_": true once the bandit leader or orc warchief of that fort is dead.
    public class FortLordSlain : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort lord slain at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortLordSlain(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortLordSlain(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var site = ParentQuest.GetPlace(place);
            if (site == null || FortMod.Instance == null) return false;
            int fort = FortMod.SiteAtMap(site.SiteDetails.mapId);
            return fort != 0 && FortQuests.LordSlain(fort);
        }

        [fsObject("v1")]
        public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn)
        {
            if (dataIn == null) return;
            place = ((SaveData_v1)dataIn).place;
        }
    }

    // Quest condition "toting fort head for _place_ and _person_ clicked": the player brings the head of that fort's lord to the
    // questor. Like DFU's "toting item and person clicked": the click is spent only when the head is there, so a task
    // waiting on a plain click (the "not yet" answer) still gets it otherwise.
    public class FortHeadGiven : ActionTemplate
    {
        Symbol place, person;
        public override string Pattern { get { return @"toting fort head for (?<aPlace>[a-zA-Z0-9_.-]+) and (?<anNPC>[a-zA-Z0-9_.-]+) clicked"; } }
        public FortHeadGiven(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        internal Symbol Place { get { return place; } }   // 1.0.7: the Bounty Warden leaves this fort's head to the quest
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortHeadGiven(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value), person = new Symbol(match.Groups["anNPC"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            var who = ParentQuest.GetPerson(person); var site = ParentQuest.GetPlace(place);
            if (who == null || site == null || !who.HasPlayerClicked) return false;
            int fort = FortMod.SiteAtMap(site.SiteDetails.mapId);
            // 1.0.9: the lord must be dead now. An older lord's head, kept until the fort was regarrisoned, does not do the job.
            if (FortHeads.Carried(fort) == null || !FortQuests.LordSlain(fort)) return false;
            ParentQuest.ScheduleClickRearm(who);
            return true;
        }
        [fsObject("v1")]
        public struct SaveData_v1 { public Symbol place, person; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, person = person }; }
        public override void RestoreSaveData(object dataIn)
        {
            if (dataIn == null) return;
            var data = (SaveData_v1)dataIn; place = data.place; person = data.person;
        }
    }

    // Quest action "take fort head for _place_": the questor keeps the head.
    public class FortHeadTaken : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"take fort head for (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortHeadTaken(Quest parentQuest) : base(parentQuest) { }
        internal Symbol Place { get { return place; } }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortHeadTaken(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override void Update(Task caller)
        {
            var site = ParentQuest.GetPlace(place);
            var head = site == null ? null : FortHeads.Carried(FortMod.SiteAtMap(site.SiteDetails.mapId));
            if (head != null) GameManager.Instance.PlayerEntity.Items.RemoveItem(head);
            SetComplete();
        }
        [fsObject("v1")]
        public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn)
        {
            if (dataIn == null) return;
            place = ((SaveData_v1)dataIn).place;
        }
    }
}
