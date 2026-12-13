using System;
using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 0.22.0 (owner-approved design, QUEST_DESIGN.md): the main quest "The Duke's Daughter". Five chained QBN quests, each
    // started where its places must be resolved (a "remote tavern" is picked in the region the player stands in):
    //   FODMQ01 (Duke Vocco's Get Quest, Kambria): Tuskhold's caged merchant, Sergeant Vane in a Kambrian tavern, report.
    //   FODMQ02 (from Vocco's report): the random fort noble, Bodius (pay / work / fight), Moatham, Craghold.
    //   FODMQ03 (from Craghold, Koegria): Vocco and the locket, Grusha's tavern in Koegria, Ringmere, Lady Karis, the choice.
    //   FODMQ04 / FODMQ05: the Vocco ending (hold the bridge) or the Karis ending (open the gate at night).
    // FoD's own people (Vocco, Karis, Bodius, the fort nobles, quest figures) are not DFU quest Persons: "fort met ..." listens
    // for a click on them while its task is waiting, and their click handlers ask TryClick first.
    public static class FortMainQuest
    {
        public const string Part1 = "FODMQ01", Part2 = "FODMQ02", Part3 = "FODMQ03", VoccoEnd = "FODMQ04", KarisEnd = "FODMQ05";
        public const int VoccoFort = 62047, TuskFort = 62041, BodiusFort = 62044, MoathamFort = 62115, CragFort = 62120, RingFort = 62117, KarisFort = 62090;
        public const string NobleRow = "FodMqNoble";
        public const int BodiusPrice = 2500;
        public const string LocketName = "Ashley's Locket";
        static readonly KeyValuePair<string, int>[] rows =
        {
            new KeyValuePair<string, int>("FodMqVocco", VoccoFort), new KeyValuePair<string, int>("FodMqTusk", TuskFort),
            new KeyValuePair<string, int>("FodMqBodius", BodiusFort), new KeyValuePair<string, int>("FodMqMoatham", MoathamFort),
            new KeyValuePair<string, int>("FodMqCraghold", CragFort), new KeyValuePair<string, int>("FodMqRingmere", RingFort),
            new KeyValuePair<string, int>("FodMqKaris", KarisFort),
        };

        internal static void Init()
        {
            foreach (var action in new IQuestAction[] { new FortMet(null), new FortRename(null), new FortBegin(null), new FortFigure(null), new FortTruce(null),
                new FortReached(null), new FortBodiusDeal(null), new FortWarlordSlain(null), new FortSacked(null), new FortFallenLady(null),
                new FortSiege(null), new FortStorm(null), new FortMainEnding(null), new FortVoccoSword(null), new FortHandItem(null), new FortDress(null) })
                QuestMachine.Instance.RegisterAction(action);
            // Never throw from DFU events (an exception stops every later handler).
            PlayerEnterExit.OnTransitionInterior += args => { try { Rumour(); } catch (Exception e) { Debug.LogWarning("[Forts] Main quest rumour: " + e.Message); } };
            WorldTime.OnNewDay += () => { try { PayAllowance(); } catch (Exception e) { Debug.LogWarning("[Forts] Karis's allowance: " + e.Message); } };
        }

        internal static int Ending { get { return FortMod.Instance == null || FortMod.Instance.Data == null ? 0 : FortMod.Instance.Data.MainEnding; } }
        internal static bool Running()
        {
            var qm = QuestMachine.Instance;
            return qm != null && qm.GetAllActiveQuests().Select(qm.GetQuest).Any(q => q != null && q.QuestName.StartsWith("FODMQ"));
        }

        // --- clicks on FoD's own people ----------------------------------------------------------------------------------
        static readonly Dictionary<string, float> listening = new Dictionary<string, float>();
        static readonly HashSet<string> clicked = new HashSet<string>();
        // A waiting "fort met" condition calls this every quest tick (ten a second); true once its person was clicked.
        internal static bool Heard(string key) { listening[key] = Time.realtimeSinceStartup; return clicked.Remove(key); }
        internal static bool Listening(string key) { float at; return listening.TryGetValue(key, out at) && Time.realtimeSinceStartup - at < 1.5f; }
        // From the click handlers: true when the main quest takes this click (no talk menu then).
        internal static bool TryClick(string key)
        {
            if (!Listening(key)) return false;
            clicked.Add(key);
            return true;
        }
        internal static string NobleKey(int fort) { return "noble:" + fort; }

        // A fort noble's click: Duke Vocco, Lady Karis, or the noble of a town fort.
        internal static bool TryNoble(FortNoble noble)
        {
            if (noble == null || noble.Soldier == null || noble.Marshal) return false;
            if (noble.Soldier.Kind == FortSoldierRegistry.VoccoNobleId) return TryClick("vocco");
            if (noble.Soldier.Kind == FortSoldierRegistry.LadyKarenId) return TryClick("karis");
            return noble.Fort != null && TryClick(NobleKey(noble.Fort.LocationId));
        }

        // Duke Vocco's Get Quest: the main quest, once. Returns the offer window (null when he only answers).
        internal static MarshalQuestWindow VoccoGetQuest(IUserInterfaceManager ui, FortNoble vocco)
        {
            if (Ending == 1) { FortText.Box("\"My daughter is home, and she complains about everything. The gods be thanked. I have no other work for you.\""); return null; }
            if (Ending == 2) { FortText.Box("\"Work? I am a prisoner in my own tower, thanks to you. Get out.\""); return null; }
            if (Running()) { FortText.Box("\"You have your task. Find my daughter.\""); return null; }
            var window = new MarshalQuestWindow(ui, vocco.Npc.Data, "\"I have nothing for you.\"", faction => { SetRows(); return FortQuests.FortQuest(Part1, 0, 0); });   // no faction: DFU would dock its reputation when a part ends
            ui.PushWindow(window);
            return window;
        }

        // --- the rumour (stop 0) ----------------------------------------------------------------------------------------
        static void Rumour()
        {
            var gm = GameManager.Instance; var host = FortMod.Instance;
            if (host == null || !gm.IsPlayingGame() || host.Data.MainRumour || Ending != 0 || Running()) return;
            if (gm.PlayerEnterExit.BuildingType != DFLocation.BuildingTypes.Tavern || gm.PlayerGPS.CurrentRegionName != "Kambria") return;
            host.Data.MainRumour = true;
            DFLocation location;
            if (host.Find(out location, VoccoFort)) gm.PlayerGPS.DiscoverLocation(location.RegionName, location.Name);
            host.StartCoroutine(Later(1f, () => FortText.Box("Over their ale the locals talk of one thing: Duke Vocco of Fort Vocco seeks his missing daughter, Ashley, taken on the road with all her escort. The Duke pays well for news.\n\n(Fort Vocco is marked on your map.)")));
        }
        static System.Collections.IEnumerator Later(float seconds, Action then) { yield return new WaitForSecondsRealtime(seconds); then(); }

        // --- starting the parts -------------------------------------------------------------------------------------
        internal static void SetRows()
        {
            foreach (var row in rows) SetRow(row.Key, row.Value);
        }
        static void SetRow(string row, int fort)
        {
            var places = QuestMachine.Instance.PlacesTable;
            if (places.HasValue(row)) places.SetValue("p1", row, FortMod.DfuId(fort).ToString());
            else places.AddIntoTable(new[] { row + ", " + FortMod.DfuId(fort) + ", 0, 0" });
        }
        internal static Quest Begin(string name)
        {
            SetRows();
            if (name == Part2) SetRow(NobleRow, PickNoble(new System.Random()));
            var quest = FortQuests.FortQuest(name, 0, 0);
            if (quest == null) { Debug.LogWarning("[Forts] Main quest part " + name + " did not parse"); return null; }
            // Grusha's ambush: three of Karis's orc guards (the Fort Karis orc look), with the gold K.
            if (name == Part3) QuestFort.Recast(quest.GetFoe(new Symbol("_korcs_")), FortSoldierRegistry.KarenOrcId, "Orc of the Gold K", 3);
            QuestMachine.Instance.ScheduleQuest(quest);
            Debug.Log("[Forts] Main quest: " + name + " begins");
            return quest;
        }

        // Owner (2026-11-17): the stop-5 noble is drawn when Vocco writes his letter, from the town-fort nobles still alive, favouring
        // the west (nearer Fort Bodius): the western half of them by map position. Vocco, Karis and the guild forts' nobles are not
        // town forts in FortQuests.Facts.
        internal static int PickNoble(System.Random rng)
        {
            var towns = FortQuests.Facts.Values.Where(f => f.Town).Select(f => f.Id).ToList();
            var living = towns.Where(NobleAlive).OrderBy(id => FortMod.SiteMapId(id) % 1000).ToList();
            if (living.Count == 0) living = towns;
            var west = living.Take(Math.Max(1, (living.Count + 1) / 2)).ToList();
            return west[rng.Next(west.Count)];
        }
        internal static bool NobleAlive(int fort)
        {
            var data = FortMod.Instance.Data; FortPopulation state = null;
            if (fort == FortMod.LocationId) state = data;
            else if (data.OtherForts != null) data.OtherForts.TryGetValue(fort, out state);
            if (state == null || state.Noble == 0 || state.Enemies == null) return true;
            var saved = state.Enemies.FirstOrDefault(e => e.loadID == state.Noble);
            return saved == null || (!saved.isDead && saved.currentHealth > 0);
        }

        // --- Bodius's terms (stop 6) ------------------------------------------------------------------------------------
        internal static string Deal;
        internal const string DealKey = "bodius-deal";
        // Bodius clicked while the quest waits on him: a "fort met bodius" first, then his terms (pay, work, or walk away; fight
        // him to take his ledger instead).
        internal static bool TryBodius()
        {
            if (TryClick("bodius")) return true;
            if (!Listening(DealKey)) return false;
            var ui = DaggerfallUI.UIManager;
            var menu = new DaggerfallListPickerWindow(ui);
            menu.ListBox.AddItem("Pay " + BodiusPrice + " gold");
            menu.ListBox.AddItem("Collect his debt");
            menu.ListBox.AddItem("Walk away");
            menu.OnItemPicked += (index, text) =>
            {
                menu.CloseWindow();
                if (index == 0) ChooseDeal("paid");
                else if (index == 1) ChooseDeal("hired");
            };
            ui.PushWindow(menu);
            return true;
        }
        internal static bool ChooseDeal(string deal)
        {
            var player = GameManager.Instance.PlayerEntity;
            if (deal == "paid")
            {
                if (player.GoldPieces < BodiusPrice) { FortText.Box("Bodius laughs in your face: \"That is not " + BodiusPrice + " gold. Come back when you can count, or when you are rich.\""); return false; }
                player.GoldPieces -= BodiusPrice;
            }
            Deal = deal;
            return true;
        }

        // --- the Karis ending's allowance -----------------------------------------------------------------------------
        internal const int AllowanceDays = 7;
        internal static int Allowance { get { return 250 + 50 * GameManager.Instance.PlayerEntity.Level; } }
        static int Today { get { var now = DaggerfallUnity.Instance.WorldTime.Now; return now.DayOfYear + now.Year * 360; } }
        internal static void PayAllowance()
        {
            var host = FortMod.Instance;
            if (host == null || Ending != 2 || !GameManager.Instance.IsPlayingGame()) return;
            if (host.Data.MainAllowanceDay == 0) { host.Data.MainAllowanceDay = Today; return; }   // the first purse a week after the ending
            if (Today - host.Data.MainAllowanceDay < AllowanceDays) return;
            host.Data.MainAllowanceDay = Today;
            int gold = Allowance;
            GameManager.Instance.PlayerEntity.GoldPieces += gold;
            string role = GameManager.Instance.PlayerEntity.Gender == Genders.Male ? "male courtesan" : "business partner";
            FortText.Box("A courier in a pink tabard with a gold K finds you and hands over a heavy purse: " + gold + " gold, your share of the week's plunder.\n\n\"From Lady Karis, to her " + role + ". She says do not spend it all on ugly boots.\"");
        }

        // --- the world after the ending (FortLevel.LinkKeepNoble) -----------------------------------------------------
        // Vocco ending: Karis lives at Fort Vocco beside her father's throne, so not at Fort Karis. Karis ending: Vocco is locked
        // in his keep tower; Fort Karis's orcs leave the player be.
        internal static bool KarisAway(FortLevel level) { return level.Plan.Special == "Karen" && Ending == 1; }
        internal static bool VoccoJailed(FortLevel level) { return level.Plan.Special == "Civita" && Ending == 2 && level.TowerChestSpot.HasValue; }
        internal static void AfterNoble(FortLevel level, Vector3 throne)
        {
            if (level.Plan.Special == "Civita" && Ending == 1)
            {
                var go = QuestFort.Unsaved(FortSoldierRegistry.LadyKarenId, "Lady Karis", level.transform.TransformPoint(throne + Vector3.right * 1.6f) + Vector3.up * 1.1f,
                    MobileGender.Female, level.transform, MobileReactions.Passive);
                go.AddComponent<FortUnharmed>();
                go.AddComponent<FortFigureBody>().Init(null, "Lady Karis", "\"Father says I must learn the ledgers before he lets me near an army again. Ledgers! Me!\"");
            }
            if (level.Plan.Special == "Karen" && Ending == 2 && level.GetComponent<FortTruceKeeper>() == null)
                level.gameObject.AddComponent<FortTruceKeeper>().Permanent = true;
        }
    }

    static partial class QuestFort
    {
        // An actor the fort never saves (placed again on each visit), at a world position.
        internal static GameObject Unsaved(int kind, string name, Vector3 world, MobileGender gender, Transform parent, MobileReactions reaction)
        {
            if (kind >= 1024) GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            var go = GameObjectHelper.CreateEnemy(name, (MobileTypes)kind, world, gender, null, reaction);
            go.transform.SetParent(parent, true);
            var serializable = go.GetComponent<SerializableEnemy>();
            if (serializable != null) UnityEngine.Object.Destroy(serializable);   // LoadID 0: never registered for saving
            return go;
        }
        // The ground under a world point (the point itself if nothing is there).
        internal static Vector3 Ground(Vector3 world)
        {
            RaycastHit hit;
            return Physics.Raycast(world + Vector3.up * 20, Vector3.down, out hit, 60, ~(1 << LayerMask.NameToLayer("Player")), QueryTriggerInteraction.Ignore) ? hit.point : world;
        }
        // The garrison leaves this actor be (its own team).
        internal static void GarrisonTeam(FortLevel level, GameObject go)
        {
            int team = level.Plan.Enemies.Length > 0 ? (int)level.Plan.Enemies[0].Type : (int)MobileTypes.Barbarian;
            go.GetComponent<DaggerfallEntityBehaviour>().Entity.Team = EnemyBasics.Enemies.First(x => x.ID == team).Team;
        }
        // A hostile actor that comes straight for the player.
        internal static void Charge(GameObject go, DaggerfallEntityBehaviour player)
        {
            var motor = go.GetComponent<EnemyMotor>(); var senses = go.GetComponent<EnemySenses>();
            motor.MakeEnemyHostileToAttacker(player);
            senses.Target = player; senses.SecondaryTarget = player;
            senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = player.transform.position;
            motor.GiveUpTimer = 200;
        }
        // Soldiers on the player's side, walking with him (as the Marshal's men of "Open the gates").
        internal static void Allies(FortLevel level, int[] kinds, Vector3 local)
        {
            var player = GameManager.Instance.PlayerObject.transform;
            for (int i = 0; i < kinds.Length; i++)
            {
                Vector3 at = Ground(level.transform.TransformPoint(local + Quaternion.Euler(0, i * 90, 0) * Vector3.forward * 1.5f)) + Vector3.up * 1.1f;
                var go = Unsaved(kinds[i], FortSoldierRegistry.NameOf(kinds[i]), at, MobileGender.Male, level.transform.parent, MobileReactions.Passive);
                var soldier = go.AddComponent<FortSoldier>();
                soldier.Peaceful = false; soldier.Radius = 4; soldier.Speed = 1.6f;
                soldier.Init(at);
                soldier.SetTeam(MobileTeams.PlayerAlly);
                soldier.Follow = player;
            }
        }
        // Allies without FortSoldier's comrade rules (Karis's orcs fight Vocco's soldiers, who are FortSoldiers): DFU's own ally AI,
        // which goes for anything hostile to the player.
        static readonly System.Reflection.FieldInfo mobileField = typeof(EnemyEntity).GetField("mobileEnemy", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        internal static List<GameObject> PlainAllies(FortLevel level, int[] kinds, Vector3 local, string name = "Orc of the Gold K")
        {
            var made = new List<GameObject>();
            for (int i = 0; i < kinds.Length; i++)
            {
                Vector3 at = Ground(level.transform.TransformPoint(local + Quaternion.Euler(0, i * 60, 0) * Vector3.forward * 2f)) + Vector3.up * 1.1f;
                var go = Unsaved(kinds[i], name ?? FortSoldierRegistry.NameOf(kinds[i]), at, MobileGender.Male, level.transform.parent, MobileReactions.Passive);
                var e = (EnemyEntity)go.GetComponent<DaggerfallEntityBehaviour>().Entity;
                e.Team = MobileTeams.PlayerAlly;
                if (mobileField != null) { var m = e.MobileEnemy; m.Team = MobileTeams.PlayerAlly; mobileField.SetValue(e, m); }
                made.Add(go);
            }
            return made;
        }
    }

    // A quest condition or action that can wait for another task ("after _task_") and stop once a later one is done ("until _task_").
    public abstract class FortGated : ActionTemplate
    {
        protected Symbol after, until;
        protected const string Gates = @"( after (?<after>[a-zA-Z0-9_.-]+))?( until (?<until>[a-zA-Z0-9_.-]+))?";
        protected FortGated(Quest parentQuest) : base(parentQuest) { }
        protected void ReadGates(System.Text.RegularExpressions.Match match)
        {
            if (match.Groups["after"].Success) after = new Symbol(match.Groups["after"].Value);
            if (match.Groups["until"].Success) until = new Symbol(match.Groups["until"].Value);
        }
        protected bool Open()
        {
            if (after != null) { var t = ParentQuest.GetTask(after); if (t == null || !t.IsTriggered) return false; }
            if (until != null) { var t = ParentQuest.GetTask(until); if (t != null && t.IsTriggered) return false; }
            return true;
        }
    }

    // "fort met vocco|karis|bodius|noble|_figure_ [at _fort_] [holding locket] [after _task_] [until _task_]": the player clicked that
    // person (the click is taken from the talk menu while this waits).
    public class FortMet : FortGated
    {
        string who, thing; Symbol place;
        public override string Pattern { get { return @"fort met (?<who>[a-zA-Z0-9_.-]+)( at (?<aPlace>[a-zA-Z0-9_.-]+))?( holding (?<thing>[a-z]+))?" + Gates; } }
        public FortMet(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var met = new FortMet(parentQuest) { who = match.Groups["who"].Value, thing = match.Groups["thing"].Success ? match.Groups["thing"].Value : null };
            if (match.Groups["aPlace"].Success) met.place = new Symbol(match.Groups["aPlace"].Value);
            met.ReadGates(match);
            return met;
        }
        internal string Key
        {
            get
            {
                if (who == "noble") return FortMainQuest.NobleKey(QuestFort.Fort(ParentQuest, place));
                return who.StartsWith("_") ? FortFigure.Key(ParentQuest, new Symbol(who)) : who;
            }
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            if (!Open()) return false;
            if (thing == "locket" && !GameManager.Instance.PlayerEntity.Items.SearchItems(DaggerfallWorkshop.Game.Items.ItemGroups.Jewellery).Any(i => i.ItemName == FortMainQuest.LocketName)) return false;
            return FortMainQuest.Heard(Key);
        }
        [fsObject("v1")] public struct SaveData_v1 { public string who, thing; public Symbol place, after, until; }
        public override object GetSaveData() { return new SaveData_v1 { who = who, thing = thing, place = place, after = after, until = until }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; who = d.who; thing = d.thing; place = d.place; after = d.after; until = d.until; }
    }

    // "fort rename _symbol_ as Some Name": a quest item, person or foe gets a fixed name (Sergeant Edric Vane, Ashley's Locket).
    public class FortRename : ActionTemplate
    {
        Symbol target; string name;
        static readonly System.Reflection.FieldInfo personName = typeof(Person).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        static readonly System.Reflection.FieldInfo foeName = typeof(Foe).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        public override string Pattern { get { return @"fort rename (?<target>[a-zA-Z0-9_.-]+) as (?<name>.+)$"; } }
        public FortRename(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortRename(parentQuest) { target = new Symbol(match.Groups["target"].Value), name = match.Groups["name"].Value.Trim() };
        }
        public override void Update(Task caller)
        {
            var item = ParentQuest.GetItem(target); var person = ParentQuest.GetPerson(target); var foe = ParentQuest.GetFoe(target);
            if (item != null && item.DaggerfallUnityItem != null) item.DaggerfallUnityItem.RenameItem(name);
            if (person != null && personName != null) personName.SetValue(person, name);
            if (foe != null && foeName != null) foeName.SetValue(foe, name);
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol target; public string name; }
        public override object GetSaveData() { return new SaveData_v1 { target = target, name = name }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; target = d.target; name = d.name; }
    }

    // "fort begin quest FODMQnn": the next part of the main quest (DFU's own "start quest" finds only listed loose quests).
    public class FortBegin : ActionTemplate
    {
        string name;
        public override string Pattern { get { return @"fort begin quest (?<name>FODMQ\d\d)"; } }
        public FortBegin(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortBegin(parentQuest) { name = match.Groups["name"].Value };
        }
        public override void Update(Task caller) { FortMainQuest.Begin(name); SetComplete(); }
        [fsObject("v1")] public struct SaveData_v1 { public string name; }
        public override object GetSaveData() { return new SaveData_v1 { name = name }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; name = ((SaveData_v1)dataIn).name; }
    }

    // "fort figure _person_ at _fort_ as orc|survivor": while the player is at the fort, that person stands near its courtyard,
    // harmless and unhurtable, until the quest ends (placed again on each visit, never saved). Click to talk ("fort met _person_").
    public class FortFigure : ActionTemplate
    {
        Symbol person, place; string look;
        GameObject body;
        public override string Pattern { get { return @"fort figure (?<anNPC>[a-zA-Z0-9_.-]+) at (?<aPlace>[a-zA-Z0-9_.-]+) as (?<look>orc|survivor)"; } }
        public FortFigure(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortFigure(parentQuest) { person = new Symbol(match.Groups["anNPC"].Value), place = new Symbol(match.Groups["aPlace"].Value), look = match.Groups["look"].Value };
        }
        internal static string Key(Quest quest, Symbol person) { return "figure:" + quest.UID + ":" + person.Name; }
        internal GameObject Body { get { return body; } }
        static readonly Dictionary<string, FortFigure> live = new Dictionary<string, FortFigure>();
        internal static FortFigure Of(Quest quest, string person) { FortFigure f; return live.TryGetValue(Key(quest, new Symbol(person)), out f) ? f : null; }
        public override void Update(Task caller)
        {
            live[Key(ParentQuest, person)] = this;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { body = null; return; }
            if (body != null) return;
            var who = ParentQuest.GetPerson(person);
            bool orc = look == "orc";
            string name = who != null ? who.DisplayName : orc ? "Old orc" : "Survivor";
            int kind = orc ? (int)MobileTypes.Orc : FortSoldierRegistry.OutlawKinds[(int)(ParentQuest.UID % (ulong)FortSoldierRegistry.OutlawKinds.Length)];
            Vector3 local = level.Courtyard + Quaternion.Euler(0, orc ? 40 : -40, 0) * Vector3.forward * 4f;
            Vector3 world = QuestFort.Ground(level.transform.TransformPoint(local)) + Vector3.up * 1.1f;
            body = QuestFort.Unsaved(kind, name, world, MobileGender.Male, level.transform, MobileReactions.Passive);
            QuestFort.GarrisonTeam(level, body);
            body.AddComponent<FortUnharmed>();
            body.AddComponent<FortFigureBody>().Init(Key(ParentQuest, person), name, orc
                ? "The old orc squints at you: \"Speak, if you've come to speak.\""
                : "\"Are they gone? The orcs - are they gone?\" He will not stop shaking.");
            Debug.Log("[Forts] Main quest figure " + name + " waits at " + level.name);
        }
        public override void Dispose() { if (body != null) UnityEngine.Object.Destroy(body); base.Dispose(); }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol person, place; public string look; }
        public override object GetSaveData() { return new SaveData_v1 { person = person, place = place, look = look }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; person = d.person; place = d.place; look = d.look; }
    }

    // A quest figure (or the Karis of the Vocco ending): Info shows the name; a click goes to the main quest if it is waiting for one,
    // else the figure says its line.
    public class FortFigureBody : MonoBehaviour, IPlayerActivable
    {
        string key, title, line;
        public FortFigureBody Init(string questKey, string name, string idle) { key = questKey; title = name; line = idle; return this; }
        public void Activate(RaycastHit hit)
        {
            var mode = GameManager.Instance.PlayerActivate.CurrentMode;
            if (mode == PlayerActivateModes.Info) { DaggerfallUI.SetMidScreenText(title); return; }
            if (mode == PlayerActivateModes.Steal) return;
            if (key != null && FortMainQuest.TryClick(key)) return;
            FortText.Box(line);
        }
    }

    // "fort truce at _fort_": while its task runs, the fort's garrison holds its fire (the player is expected). Striking any of
    // them ends it for this visit, and the whole fort fights.
    public class FortTruce : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort truce at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortTruce(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortTruce(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override void Update(Task caller)
        {
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) return;
            var keeper = level.GetComponent<FortTruceKeeper>() ?? level.gameObject.AddComponent<FortTruceKeeper>();
            keeper.Until = Time.realtimeSinceStartup + 2f;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    // Keeps a fort's garrison calm (as FortRansom's parley does) until one of them is struck; dropped once its quest stops renewing
    // it (unless permanent: Fort Karis after the Karis ending).
    public class FortTruceKeeper : MonoBehaviour
    {
        internal float Until; internal bool Permanent, Broken; bool calmed;
        // 0.23.1 (owner): opening a cage that holds a prisoner breaks the truce too (at Fort Bodius: his "stock").
        List<FortLevel.CageSpot> guarded;
        internal List<EnemyMotor> Garrison
        {
            get { return GetComponentsInChildren<EnemyMotor>().Where(m => m.GetComponent<FortUnharmed>() == null && m.GetComponent<FortSoldier>() == null && m.GetComponent<FortYield>() == null).ToList(); }
        }
        void Update()
        {
            if (!Permanent && Time.realtimeSinceStartup > Until) { Destroy(this); return; }
            if (Broken || Time.deltaTime <= 0) return;
            var level = GetComponent<FortLevel>();
            if (guarded == null && level != null)
            {
                var data = FortMod.Instance.Data;
                var held = new HashSet<string>(data.Prisoners == null ? new string[0] :
                    data.Prisoners.Where(p => p.Fort == level.LocationId && p.State == FortPrisoner.Caged).Select(p => p.Cage));
                guarded = level.CageSpots.Where(c => held.Contains(c.Id) && c.Mover != null && c.Mover.Motion.State.Value < c.OpenAt).ToList();
            }
            if (guarded != null && guarded.Any(c => c.Mover != null && c.Mover.Motion.State.Value >= c.OpenAt))
            {
                Broken = true; GameManager.Instance.MakeEnemiesHostile();
                if (level != null && level.Warlord != null) level.Warlord.Rouse("freed");
                else DaggerfallUI.AddHUDText("You opened a prisoner's cage. The truce is broken!");
                return;
            }
            var garrison = Garrison;
            // DFU turns a passive enemy hostile when the player hits it; only one that has lost health counts as struck (a garrison
            // fresh from its saved state may read hostile for a frame).
            if (calmed && garrison.Any(m => m.IsHostile && Struck(m)))
            {
                Broken = true; GameManager.Instance.MakeEnemiesHostile(); DaggerfallUI.AddHUDText("The truce is broken!");
                return;
            }
            foreach (var m in garrison) m.IsHostile = false;
            calmed = true;
        }
        static bool Struck(EnemyMotor m)
        {
            var b = m.GetComponent<DaggerfallEntityBehaviour>();
            return b != null && b.Entity != null && b.Entity.CurrentHealth > 0 && b.Entity.CurrentHealth < b.Entity.MaxHealth;
        }
    }

    // "fort reached _fort_ [after _task_]": the player is at that fort (outdoors, the fort built around him).
    public class FortReached : FortGated
    {
        Symbol place;
        public override string Pattern { get { return @"fort reached (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortReached(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortReached(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) }; a.ReadGates(match); return a;
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            return Open() && QuestFort.Level(QuestFort.Fort(ParentQuest, place)) != null;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, after, until; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, after = after, until = until }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; after = d.after; until = d.until; }
    }

    // "fort bodius deal paid|hired [after _task_] [until _task_]": the player paid Bodius's price or agreed to collect his debt
    // (click him while this waits: FortMainQuest.TryBodius).
    public class FortBodiusDeal : FortGated
    {
        string deal;
        public override string Pattern { get { return @"fort bodius deal (?<deal>paid|hired)" + Gates; } }
        public FortBodiusDeal(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortBodiusDeal(parentQuest) { deal = match.Groups["deal"].Value }; a.ReadGates(match); return a;
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            if (!Open()) return false;
            FortMainQuest.Heard(FortMainQuest.DealKey);
            if (FortMainQuest.Deal != deal) return false;
            FortMainQuest.Deal = null;
            return true;
        }
        [fsObject("v1")] public struct SaveData_v1 { public string deal; public Symbol after, until; }
        public override object GetSaveData() { return new SaveData_v1 { deal = deal, after = after, until = until }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; deal = d.deal; after = d.after; until = d.until; }
    }

    // "fort warlord slain at _fort_ [after _task_]": Bodius Copper-Beard is dead, and the player is in his fort.
    public class FortWarlordSlain : FortGated
    {
        Symbol place;
        public override string Pattern { get { return @"fort warlord slain at (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortWarlordSlain(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortWarlordSlain(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) }; a.ReadGates(match); return a;
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            if (!Open()) return false;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null || float.IsNaN(level.WarlordSpot.x)) return false;
            var w = level.Warlord;
            if (w != null) { var e = w.GetComponent<DaggerfallEntityBehaviour>().Entity; return e == null || e.CurrentHealth <= 0; }
            return FortMod.Instance.Population(level.LocationId).Warlord != 0;   // placed once, and not there now: dead
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, after, until; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, after = after, until = until }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; after = d.after; until = d.until; }
    }

    // "fort sacked _fort_ [after _task_]": on the player's first visit after the task, the fort has been sacked: everyone in its
    // garrison lies dead (Ringmere's orcs raided it). True from then on.
    public class FortSacked : FortGated
    {
        Symbol place; bool sacked; float firstSweep = -1; int dead;
        public override string Pattern { get { return @"fort sacked (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortSacked(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortSacked(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) }; a.ReadGates(match); return a;
        }
        public override bool CheckTrigger(Task caller)
        {
            if (sacked || caller.IsTriggered) return true;
            if (!Open()) return false;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { firstSweep = -1; return false; }
            // Sweep for two seconds: the fort's lord can be linked a little after its garrison.
            if (firstSweep < 0) firstSweep = Time.realtimeSinceStartup;
            int killed = 0;
            foreach (var e in level.GetComponentsInChildren<DaggerfallEnemy>())
            {
                var body = e.GetComponent<DaggerfallEntityBehaviour>();
                if (body == null || body.Entity == null || body.Entity.CurrentHealth <= 0) continue;
                // Not IsSoldier: that counts every FoD kind, the fort's lord too.
                if (level.Bystander(e)) continue;
                ((EnemyEntity)body.Entity).SetHealth(0); killed++;
            }
            dead += killed;
            if (killed > 0 || Time.realtimeSinceStartup - firstSweep < 2f) return false;
            Debug.Log("[Forts] Main quest: " + level.name + " sacked (" + dead + " of its garrison lie dead)");
            return sacked = true;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, after, until; public bool sacked; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, after = after, until = until, sacked = sacked }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; after = d.after; until = d.until; sacked = d.sacked; }
    }

    // "fort fallen lady with _item_ and _item_ at _fort_ [after _task_]": a dead woman lies in the fort's courtyard, the two quest
    // items on her body (placed again on each visit until taken; never saved). True once the player carries both.
    public class FortFallenLady : FortGated
    {
        Symbol first, second, place;
        DaggerfallLoot corpse;
        public override string Pattern { get { return @"fort fallen lady with (?<first>[a-zA-Z0-9_.-]+) and (?<second>[a-zA-Z0-9_.-]+) at (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortFallenLady(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortFallenLady(parentQuest) { first = new Symbol(match.Groups["first"].Value), second = new Symbol(match.Groups["second"].Value), place = new Symbol(match.Groups["aPlace"].Value) };
            a.ReadGates(match); return a;
        }
        internal DaggerfallLoot Corpse { get { return corpse; } }
        static readonly Dictionary<ulong, FortFallenLady> live = new Dictionary<ulong, FortFallenLady>();
        internal static FortFallenLady Of(ulong quest) { FortFallenLady f; return live.TryGetValue(quest, out f) ? f : null; }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            live[ParentQuest.UID] = this;
            if (!Open()) return false;
            var a = ParentQuest.GetItem(first); var b = ParentQuest.GetItem(second); var items = GameManager.Instance.PlayerEntity.Items;
            if (a == null || b == null) return false;
            if (items.Contains(a) && items.Contains(b)) return true;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { corpse = null; return false; }
            if (corpse != null) return false;
            int lady = FortSoldierRegistry.LadyNobleIds[0];
            GameObjectHelper.EnemyDict[lady] = FortSoldierRegistry.Register(lady);
            Vector3 world = QuestFort.Ground(level.transform.TransformPoint(level.Courtyard + Vector3.right * 2.5f));
            corpse = GameObjectHelper.CreateLootContainer(LootContainerTypes.CorpseMarker, InventoryContainerImages.Corpse2, world, level.transform,
                FortSoldierRegistry.CorpseOf(lady), 0, 0, null, true);
            corpse.name = "Woman in a noble gown";
            foreach (var item in new[] { a, b }) if (!items.Contains(item)) corpse.Items.AddItem(item.DaggerfallUnityItem);
            Debug.Log("[Forts] Main quest: the woman in Ashley's gown lies at " + level.name);
            return false;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol first, second, place, after, until; }
        public override object GetSaveData() { return new SaveData_v1 { first = first, second = second, place = place, after = after, until = until }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; first = d.first; second = d.second; place = d.place; after = d.after; until = d.until; }
    }

    // An actor that gives up instead of dying: below a share of its health it stops fighting and can no longer be hurt.
    public class FortYield : MonoBehaviour
    {
        internal float At = 0.5f; internal string Line; internal bool Yielded;
        internal bool Spare = true;   // false (0.23.0 conquest): after yielding he can still be killed
        DaggerfallEntityBehaviour body;
        void Start() { body = GetComponent<DaggerfallEntityBehaviour>(); }
        void Update()
        {
            if (Yielded || body == null || body.Entity == null) return;
            var e = body.Entity;
            if (e.CurrentHealth <= 0 || e.CurrentHealth > e.MaxHealth * At) return;
            Yielded = true;
            var motor = GetComponent<EnemyMotor>(); if (motor != null) motor.IsHostile = false;
            var senses = GetComponent<EnemySenses>(); if (senses != null) senses.Target = null;
            if (Spare) gameObject.AddComponent<FortUnharmed>();
            if (!string.IsNullOrEmpty(Line)) DaggerfallUI.AddHUDText(Line, 5);
        }
    }

    // "fort siege at _fort_ [after _task_]" (Vocco ending): Karis's warband storms up the bridge to the gate - eight of her orc
    // guards and Karis herself - while the Marshal of Kambria and Vocco soldiers stand with the player inside the gate. True once
    // every orc is dead and Karis has yielded (taken alive). Not saved: a visit cut short starts the fight again.
    public class FortSiege : FortGated
    {
        Symbol place; bool won;
        List<DaggerfallEntityBehaviour> attackers; FortYield karis;
        public override string Pattern { get { return @"fort siege at (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortSiege(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortSiege(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) }; a.ReadGates(match); return a;
        }
        static readonly Dictionary<ulong, FortSiege> live = new Dictionary<ulong, FortSiege>();
        internal static FortSiege Of(ulong quest) { FortSiege s; return live.TryGetValue(quest, out s) ? s : null; }
        internal List<DaggerfallEntityBehaviour> Attackers { get { return attackers; } }
        internal FortYield Karis { get { return karis; } }
        public override bool CheckTrigger(Task caller)
        {
            if (won || caller.IsTriggered) return true;
            live[ParentQuest.UID] = this;
            if (!Open()) return false;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { attackers = null; karis = null; return false; }
            if (attackers == null) Muster(level);
            bool orcsDown = attackers.All(a => a == null || a.Entity == null || a.Entity.CurrentHealth <= 0);
            bool karisDown = karis == null || karis.Yielded || karis.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0;
            return won = orcsDown && karisDown;
        }
        void Muster(FortLevel level)
        {
            var player = GameManager.Instance.PlayerEntityBehaviour;
            Vector3 outward = level.Arrival - level.Courtyard; outward.y = 0; outward.Normalize();
            Vector3 side = Vector3.Cross(Vector3.up, outward);
            attackers = new List<DaggerfallEntityBehaviour>();
            for (int i = 0; i < 8; i++)
            {
                Vector3 local = level.Arrival + outward * (16 + (i / 2) * 3f) + side * ((i % 2) * 2 - 1) * 0.9f;
                var go = QuestFort.Unsaved(FortSoldierRegistry.KarenOrcId, "Orc of the Gold K", QuestFort.Ground(level.transform.TransformPoint(local)) + Vector3.up * 1.1f,
                    MobileGender.Male, level.transform.parent, MobileReactions.Hostile);
                QuestFort.Charge(go, player);
                attackers.Add(go.GetComponent<DaggerfallEntityBehaviour>());
            }
            var k = QuestFort.Unsaved(FortSoldierRegistry.LadyKarenId, "Lady Karis", QuestFort.Ground(level.transform.TransformPoint(level.Arrival + outward * 30)) + Vector3.up * 1.1f,
                MobileGender.Female, level.transform.parent, MobileReactions.Hostile);
            FortSoldierRegistry.Empower(k, FortSoldierRegistry.LadyKarenId);
            k.AddComponent<LadyKarenMagic>().Init();
            karis = k.AddComponent<FortYield>();
            karis.Line = "Lady Karis throws down her blade: \"Fine! FINE! I yield! Don't you dare touch my hair!\"";
            QuestFort.Charge(k, player);
            // The defenders: the Marshal of Kambria and three of Vocco's soldiers, just inside the gate.
            QuestFort.Allies(level, new[] { FortSoldierRegistry.MarshalFor("Kambria"), FortSoldierRegistry.VoccoId, FortSoldierRegistry.VoccoId, FortSoldierRegistry.VoccoId }, level.Courtyard);
            DaggerfallUI.AddHUDText("Pink banners on the bridge! Karis's warband is coming!", 5);
            Debug.Log("[Forts] Main quest: Karis's warband (8 orcs and Karis) storms the bridge at " + level.name);
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, after, until; public bool won; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, after = after, until = until, won = won }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; after = d.after; until = d.until; won = d.won; }
    }

    // "fort storm at _fort_ [after _task_]" (Karis ending): the gate's portcullis raised at night lets six of Karis's orcs in; Vocco
    // and his soldiers turn on the player. True once Vocco has yielded (he cannot be killed, only beaten).
    public class FortStorm : FortGated
    {
        Symbol place; bool done;
        FortYield vocco; bool stormed;
        public override string Pattern { get { return @"fort storm at (?<aPlace>[a-zA-Z0-9_.-]+)" + Gates; } }
        public FortStorm(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var a = new FortStorm(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) }; a.ReadGates(match); return a;
        }
        static readonly Dictionary<ulong, FortStorm> live = new Dictionary<ulong, FortStorm>();
        internal static FortStorm Of(ulong quest) { FortStorm s; return live.TryGetValue(quest, out s) ? s : null; }
        internal bool Stormed { get { return stormed; } }
        internal FortYield Vocco { get { return vocco; } }
        internal List<GameObject> Orcs { get; private set; }
        public override bool CheckTrigger(Task caller)
        {
            if (done || caller.IsTriggered) return true;
            live[ParentQuest.UID] = this;
            if (!Open()) return false;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { stormed = false; vocco = null; return false; }
            if (!stormed)
            {
                // Raised by the player: up and meant to stay up (at dusk it is still up while it winds down).
                if (level.Gate == null || level.Gate.Motion.State.Value < 3f || level.Gate.Motion.State.Target < 3f || !DaggerfallUnity.Instance.WorldTime.Now.IsNight) return false;
                Storm(level);
            }
            var body = vocco == null ? null : vocco.GetComponent<DaggerfallEntityBehaviour>();
            if (vocco == null || !(vocco.Yielded || body.Entity.CurrentHealth <= 0)) return false;
            // He yields: his soldiers lower their blades.
            foreach (var s in level.Defenders) if (s != null) { var m = s.GetComponent<EnemyMotor>(); if (m != null) m.IsHostile = false; }
            return done = true;
        }
        void Storm(FortLevel level)
        {
            stormed = true;
            var player = GameManager.Instance.PlayerEntityBehaviour;
            Orcs = QuestFort.PlainAllies(level, Enumerable.Repeat(FortSoldierRegistry.KarenOrcId, 6).ToArray(), level.Courtyard);
            foreach (var s in level.Defenders) if (s != null && s.isActiveAndEnabled) s.DefendAgainst(player);
            var noble = level.GetComponentsInChildren<FortNoble>(true).FirstOrDefault(n => n.Soldier != null && n.Soldier.Kind == FortSoldierRegistry.VoccoNobleId);
            if (noble != null)
            {
                vocco = noble.GetComponent<FortYield>() ?? noble.gameObject.AddComponent<FortYield>();
                vocco.At = 0.4f;
                vocco.Line = "Duke Vocco lowers his sword: \"Enough. Enough! Tell my daughter... tell Ashley she has won.\"";
                noble.Soldier.DefendAgainst(player);
            }
            DaggerfallUI.AddHUDText("The portcullis is up - Karis's orcs pour into Fort Vocco!", 5);
            Debug.Log("[Forts] Main quest: Karis's orcs storm " + level.name + (noble == null ? " (Vocco not found!)" : ""));
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, after, until; public bool done; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, after = after, until = until, done = done }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; after = d.after; until = d.until; done = d.done; }
    }

    // "fort main ending vocco|karis": how the main quest ended (saved by Forts; it changes Fort Vocco and Fort Karis for good).
    public class FortMainEnding : ActionTemplate
    {
        int ending;
        public override string Pattern { get { return @"fort main ending (?<who>vocco|karis)"; } }
        public FortMainEnding(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortMainEnding(parentQuest) { ending = match.Groups["who"].Value == "vocco" ? 1 : 2 };
        }
        public override void Update(Task caller)
        {
            var data = FortMod.Instance.Data;
            data.MainEnding = ending;
            data.MainAllowanceDay = 0;   // Karis ending: the first purse a week on (FortMainQuest.PayAllowance)
            Debug.Log("[Forts] Main quest ended: " + (ending == 1 ? "Vocco" : "Karis"));
            FortMod.Guard("legends main quest", () => FortLegends.MainQuestEnded(ending));
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public int ending; }
        public override object GetSaveData() { return new SaveData_v1 { ending = ending }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; ending = ((SaveData_v1)dataIn).ending; }
    }

    // "fort hand _item_ to pc": the quest item goes straight into the pack. DFU's plain "give pc" offers it as a quest reward
    // (QuestComplete popup and a loot window); "give pc ... notify/silently" waits for the player to be outdoors in a town by day.
    public class FortHandItem : ActionTemplate
    {
        Symbol item;
        public override string Pattern { get { return @"fort hand (?<anItem>[a-zA-Z0-9_.-]+) to pc"; } }
        public FortHandItem(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortHandItem(parentQuest) { item = new Symbol(match.Groups["anItem"].Value) };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetItem(item);
            if (resource != null && resource.DaggerfallUnityItem != null)
            {
                GameManager.Instance.PlayerEntity.Items.AddItem(resource.DaggerfallUnityItem, DaggerfallWorkshop.Game.Items.ItemCollection.AddPosition.Front);
                DaggerfallUI.AddHUDText("You receive " + resource.DaggerfallUnityItem.ItemName + ".", 3);
            }
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol item; }
        public override object GetSaveData() { return new SaveData_v1 { item = item }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; item = ((SaveData_v1)dataIn).item; }
    }

    // "fort dress _person_ as vocco soldier" (owner, 0.23.1: Sergeant Vane): while the quest Person's NPC stands somewhere, its
    // billboard is hidden and a Vocco Soldier stands in its place (passive, unhurtable, facing the player); clicking him clicks the
    // Person. Gone when the quest hides the Person. Never saved: put back whenever the NPC is.
    public class FortDress : ActionTemplate
    {
        Symbol person; GameObject look; GameObject npc;
        public override string Pattern { get { return @"fort dress (?<anNPC>[a-zA-Z0-9_.-]+) as vocco soldier"; } }
        public FortDress(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortDress(parentQuest) { person = new Symbol(match.Groups["anNPC"].Value) };
        }
        internal GameObject Look { get { return look; } }
        static readonly Dictionary<ulong, FortDress> live = new Dictionary<ulong, FortDress>();
        internal static FortDress Of(ulong quest) { FortDress d; return live.TryGetValue(quest, out d) ? d : null; }
        public override void Update(Task caller)
        {
            live[ParentQuest.UID] = this;
            var who = ParentQuest.GetPerson(person);
            if (who == null) return;
            if (who.IsHidden || npc == null || !npc.activeInHierarchy)
            {
                if (look != null) UnityEngine.Object.Destroy(look);
                look = null; npc = null;
                if (who.IsHidden) return;
                npc = FortMod.QuestResources().Where(q => q.QuestUID == ParentQuest.UID && q.TargetSymbol != null && q.TargetSymbol.Equals(person))
                    .Select(q => q.gameObject).FirstOrDefault(g => g.activeInHierarchy && g.GetComponent<DaggerfallEnemy>() == null);
                if (npc == null) return;
            }
            if (look != null) return;
            // Feet on the floor under the NPC (indoors: never cast down from above the ceiling).
            RaycastHit hit; Vector3 at = npc.transform.position;
            if (Physics.Raycast(at + Vector3.up * 0.5f, Vector3.down, out hit, 4f, ~(1 << LayerMask.NameToLayer("Player")), QueryTriggerInteraction.Ignore)) at = hit.point;
            foreach (var r in npc.GetComponentsInChildren<Renderer>()) r.enabled = false;
            look = QuestFort.Unsaved(FortSoldierRegistry.VoccoId, who.DisplayName, at + Vector3.up * 1.0f, MobileGender.Male, npc.transform.parent, MobileReactions.Passive);
            look.AddComponent<FortUnharmed>();
            look.AddComponent<FortDressBody>().Init(who, npc);
        }
        public override void Dispose() { if (look != null) UnityEngine.Object.Destroy(look); base.Dispose(); }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol person; }
        public override object GetSaveData() { return new SaveData_v1 { person = person }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; person = ((SaveData_v1)dataIn).person; }
    }

    // The soldier standing in for a quest Person: faces the player; a click is the Person's click.
    public class FortDressBody : MonoBehaviour, IPlayerActivable
    {
        Person who; GameObject npc;
        public FortDressBody Init(Person person, GameObject npcObject) { who = person; npc = npcObject; return this; }
        void Update()
        {
            if (npc == null || !npc.activeInHierarchy || (who != null && who.IsHidden)) { Destroy(gameObject); return; }
            var to = GameManager.Instance.PlayerObject.transform.position - transform.position; to.y = 0;
            if (to.sqrMagnitude > 0.01f) transform.rotation = Quaternion.LookRotation(to);
        }
        public void Activate(RaycastHit hit)
        {
            var mode = GameManager.Instance.PlayerActivate.CurrentMode;
            if (who == null || mode == PlayerActivateModes.Steal) return;
            if (mode == PlayerActivateModes.Info) { DaggerfallUI.SetMidScreenText(who.DisplayName); return; }
            who.SetPlayerClicked();
        }
    }

    // "fort reward sword of vocco": the Duke's reward in the Vocco ending (FortRewards.SwordOfVocco). Not "give pc ...": DFU's
    // give action matches any line containing those words.
    public class FortVoccoSword : ActionTemplate
    {
        public override string Pattern { get { return @"fort reward sword of vocco"; } }
        public FortVoccoSword(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest) { return Test(source).Success ? new FortVoccoSword(parentQuest) : null; }
        public override void Update(Task caller)
        {
            GameManager.Instance.PlayerEntity.Items.AddItem(FortRewards.SwordOfVocco());
            DaggerfallUI.AddHUDText("You receive the " + FortRewards.VoccoSwordName + ".", 4);
            SetComplete();
        }
        public override object GetSaveData() { return null; }
        public override void RestoreSaveData(object dataIn) { }
    }
}
