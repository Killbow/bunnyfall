using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;

namespace FortsOfDaggerfall
{
    // 0.21.2 batch 4 (QUEST_DESIGN.md): fort quests from vanilla quest-givers (QuestList-FortsOfDaggerfall.txt). DFU picks and parses
    // these itself, so their forts come from place rows kept ready: one per kind of fort, refreshed (near the player, not
    // already named by a running fort quest) whenever the player enters a building, where quest-givers wait.
    public static class FortQuestPools
    {
        public const string LordRow = "FodLordFort", LairRow = "FodLairFort", ConjurerRow = "FodConjurerFort", TownRow = "FodTownFort", CityRow = "FodCityFort";

        internal static void Init()
        {
            PlayerEnterExit.OnTransitionInterior += args => Refresh();
            DaggerfallUI.UIManager.OnWindowChange += (sender, args) => FortMod.Guard("fort chest loot", WatchLoot);
        }

        // 1.0.9: DFU destroys a custom-drop treasure chest emptied in the loot window as the window closes, and quests do not tick while
        // it is open (paused), so "fort cache taken" never saw it empty. While a fort's chest is the loot target it is no custom drop:
        // DFU hides it instead (it still saves; Restock fills and shows it again).
        static DaggerfallLoot looted;
        static void WatchLoot()
        {
            var inventory = DaggerfallUI.Instance.InventoryWindow;
            var loot = inventory != null && DaggerfallUI.UIManager.ContainsWindow(inventory) ? inventory.LootTarget : null;
            if (loot == looted) return;
            if (looted != null) looted.customDrop = true;
            looted = loot != null && loot.customDrop && loot.ContainerType == LootContainerTypes.RandomTreasure && loot.GetComponentInParent<FortLevel>() != null ? loot : null;
            if (looted != null) looted.customDrop = false;
        }

        // Never throws: it runs from DFU events, where an exception would stop every later handler (0.21.2 fix: run from the new-game
        // event at the title menu, before the world data was ready, it broke the game's start).
        internal static void Refresh()
        {
            if (QuestMachine.Instance == null || FortMod.Instance == null || !GameManager.Instance.IsPlayingGame()) return;
            try { RefreshRows(); }
            catch (System.Exception e) { Debug.LogWarning("[Forts] Quest fort rows not refreshed: " + e.Message); }
        }
        static void RefreshRows()
        {
            var gps = GameManager.Instance.PlayerGPS; var rng = new System.Random();
            var facts = FortQuests.Facts.Values;
            // 1.0.3 (owner playtest): never the fort the player stands in. Its own noble sent him back to it, even to himself.
            int here = Here();
            Set(LordRow, FortQuests.PickFort(FortQuests.LordForts.Where(id => id != here && !FortQuests.LordSlain(id)), gps.CurrentRegionName, gps.CurrentMapPixel, rng));
            Set(LairRow, FortQuests.PickFort(facts.Where(f => f.Lair && f.Id != here).Select(f => f.Id), gps.CurrentRegionName, gps.CurrentMapPixel, rng));
            Set(ConjurerRow, FortQuests.PickFort(facts.Where(f => f.Conjurer && f.Id != here).Select(f => f.Id), gps.CurrentRegionName, gps.CurrentMapPixel, rng));
            Set(TownRow, FortQuests.PickFort(facts.Where(f => f.Town && f.Id != here).Select(f => f.Id), gps.CurrentRegionName, gps.CurrentMapPixel, rng));
            Set(CityRow, NearestCityFort());   // 0.26.0: in a city with a fort, its own (FortCityTies.cs quests)
        }
        static int Here() { var px = GameManager.Instance.PlayerGPS.CurrentMapPixel; return FortMod.SiteAtMap(px.Y * 1000 + px.X); }

        internal static int NearestCityFort()
        {
            var here = GameManager.Instance.PlayerGPS.CurrentMapPixel; var p = new Vector2Int(here.X, here.Y); int at = Here();
            return FortMod.SiteIds.Where(id => id >= FortLevel.FirstCityFortId && id <= FortLevel.LastCityFortId && id != at && FortConquest.Holder(id) == null)
                .OrderBy(id => (FortDiscovery.Pixel(id) - p).sqrMagnitude).FirstOrDefault();
        }
        // A row always names some fort, so a quest from the pools parses even when every fitting fort is taken.
        static void Set(string row, int fort)
        {
            var places = QuestMachine.Instance.PlacesTable;
            if (fort == 0) { if (places.HasValue(row)) return; fort = FortQuests.Facts.Keys.First(); }
            if (places.HasValue(row)) places.SetValue("p1", row, FortMod.DfuId(fort).ToString());
            else places.AddIntoTable(new[] { row + ", " + FortMod.DfuId(fort) + ", 0, 0" });
        }
    }

    // "fort cleared at _fort_": nothing hostile is left alive in the fort (its garrison, its keep's monsters, the conjurers and
    // their daedra); soldiers, prisoners and quest captives do not count.
    public class FortCleared : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort cleared at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortCleared(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortCleared(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) return false;
            return !level.GetComponentsInChildren<DaggerfallEnemy>().Any(e =>
            {
                var body = e.GetComponent<DaggerfallEntityBehaviour>();
                if (body == null || body.Entity == null || body.Entity.CurrentHealth <= 0) return false;
                // 0.22.0 fix: not IsSoldier (it counts every FoD kind: the lord, outlaws, hounds).
                return !level.Bystander(e);
            });
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    // "fort restock at _fort_" (1.0.9): a cleared conjurer tower or lair, or an emptied cache, fills again before the player gets there.
    public class FortRestock : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort restock at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortRestock(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortRestock(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override void Update(Task caller)
        {
            int fort = QuestFort.Fort(ParentQuest, place);
            if (fort != 0)
            {
                var state = FortMod.Instance.Population(fort); state.RefillAsked = true;
                var level = FortMod.Instance.GetLevel(fort);
                if (level != null && level.Populated) level.Restock(state);   // else on arrival (Populate)
            }
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    // "fort cache taken at _fort_": the fort's hidden cache or sconce niche chest is emptied (any treasure chest of the fort, if it
    // has neither).
    public class FortCacheTaken : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort cache taken at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortCacheTaken(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortCacheTaken(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) return false;
            return Chests(level).Any(l => l.Items.Count == 0);
        }
        internal static System.Collections.Generic.List<DaggerfallLoot> Chests(FortLevel level)
        {
            var chests = level.GetComponentsInChildren<DaggerfallLoot>(true).Where(l => l.name == "Hidden cache chest" || l.name == "Sconce niche chest").ToList();
            if (chests.Count == 0) chests = level.GetComponentsInChildren<DaggerfallLoot>(true).Where(l => l.ContainerType == LootContainerTypes.RandomTreasure).ToList();
            return chests;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    // "toting _item_ to fort noble at _fort_": the player hands the item to the noble of that town fort (talks to him with it).
    public class FortDispatchDelivered : ActionTemplate
    {
        Symbol item, place; string lastWhy;
        void Why(string reason) { if (reason == lastWhy) return; lastWhy = reason; Debug.Log("[Forts] Dispatches not delivered: " + reason); }
        public override string Pattern { get { return @"toting (?<anItem>[a-zA-Z0-9_.-]+) to fort noble at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortDispatchDelivered(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortDispatchDelivered(parentQuest) { item = new Symbol(match.Groups["anItem"].Value), place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            var noble = FortNoble.LastClicked;
            if (noble == null || Time.realtimeSinceStartup - FortNoble.LastClickedAt > 10f || noble.Fort == null) return false;
            int fort = QuestFort.Fort(ParentQuest, place);
            if (noble.Fort.LocationId != fort) { Why("noble of " + noble.Fort.LocationId + ", quest fort " + fort); return false; }
            var carried = ParentQuest.GetItem(item);
            if (carried == null || !GameManager.Instance.PlayerEntity.Items.Contains(carried)) { Why(carried == null ? "no quest item" : "dispatches not carried"); return false; }
            GameManager.Instance.PlayerEntity.ReleaseQuestItemForReoffer(ParentQuest.UID, carried);
            FortNoble.LastClicked = null;
            return true;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol item, place; }
        public override object GetSaveData() { return new SaveData_v1 { item = item, place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; item = d.item; place = d.place; }
    }
}
