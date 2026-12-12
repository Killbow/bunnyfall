using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 0.21.2 (owner, QUEST_DESIGN.md batch 1): quest actions and conditions shared by the fort quests. Each keeps only its quest
    // symbols in the save; the fort's own state (saved by Forts) answers the conditions.

    static partial class QuestFort
    {
        static readonly System.Reflection.FieldInfo foeName = typeof(Foe).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        // A quest foe's name (DFU keeps it private; its macros show it as _foe_).
        internal static string FoeName(Foe foe) { return foeName == null ? foe.Symbol.Name : foeName.GetValue(foe) as string; }
        static System.Reflection.FieldInfo FoeField(string name) { return typeof(Foe).GetField(name, System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic); }
        static readonly System.Reflection.FieldInfo foeType = FoeField("foeType"), foeGender = FoeField("humanoidGender"), foeCount = FoeField("spawnCount");
        // Recasts a parsed quest foe (DFU keeps these private): a Forts enemy kind, a man, a name; count > 0 also sets how many.
        internal static void Recast(Foe foe, int kind, string name, int count = 0)
        {
            if (foe == null || foeType == null || foeName == null || foeGender == null || foeCount == null) { Debug.LogWarning("[Forts] Quest foe not recast (DFU's Foe changed?)"); return; }
            GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            foeType.SetValue(foe, (MobileTypes)kind);
            foeGender.SetValue(foe, Genders.Male);
            foeName.SetValue(foe, name);
            if (count > 0) foeCount.SetValue(foe, count);
        }
        // The fort a quest place names (0 = none) and its level when it is built and populated around the player.
        internal static int Fort(Quest quest, Symbol place)
        {
            var site = quest.GetPlace(place);
            return site == null ? 0 : FortMod.SiteAtMap(site.SiteDetails.mapId);
        }
        internal static FortLevel Level(int fort)
        {
            var level = fort == 0 || FortMod.Instance == null ? null : FortMod.Instance.GetLevel(fort);
            return level != null && level.Populated && level.isActiveAndEnabled && !GameManager.Instance.PlayerEnterExit.IsPlayerInside ? level : null;
        }
    }

    // "place fort foe _foe_ at _fort_": the foe waits in the fort's courtyard whenever the player is there, until killed. DFU's own
    // quest-foe spawn (linked to the quest, saved with the fort's population, counted by "killed").
    public class FortPlaceFoe : ActionTemplate
    {
        Symbol foe, place;
        public override string Pattern { get { return @"place fort foe (?<aFoe>[a-zA-Z0-9_.-]+) at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortPlaceFoe(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortPlaceFoe(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value), place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetFoe(foe);
            if (resource == null) return;
            int left = resource.SpawnCount - resource.KillCount;
            if (left <= 0) { SetComplete(); return; }
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) return;
            var placed = level.GetComponentsInChildren<QuestResourceBehaviour>(true).Where(r => r.QuestUID == ParentQuest.UID && r.TargetSymbol != null && r.TargetSymbol.Equals(foe)).ToList();
            if (placed.Count > 0) { Rally(level, placed); return; }   // already there
            var gos = GameObjectHelper.CreateFoeGameObjects(Vector3.zero, resource.FoeType, left, MobileReactions.Hostile, resource);
            for (int i = 0; i < gos.Length; i++)
            {
                gos[i].transform.SetParent(level.transform, false);
                gos[i].transform.localPosition = level.Courtyard + Quaternion.Euler(0, i * 72, 0) * Vector3.forward * (i == 0 ? 0 : 1.6f) + Vector3.up * 1.2f;
                GameObjectHelper.AlignControllerToGround(gos[i].GetComponent<CharacterController>());
                gos[i].SetActive(true);
            }
            Debug.Log("[Forts] Quest foe " + QuestFort.FoeName(resource) + " (" + resource.FoeType + " x" + left + ") placed at " + level.name);
        }

        // 1.0.2 (owner playtest: at a fort under attack the soldiers just stood there). DFU's AI never targets a quest foe, and a quest
        // foe targets only the player, unless the foe is marked attackable by AI (core never sets it). At a fort with a garrison (the
        // Marshal's defences, the city fort raid) the attackers are marked so, both sides are pointed at each other (FortBattle), and
        // two more of the fort's soldiers come out to even the fight (owner); they are not saved and come again on each visit.
        internal const int ExtraDefenders = 2;
        void Rally(FortLevel level, List<QuestResourceBehaviour> foes)
        {
            var garrison = level.Soldiers.Where(x => x != null).ToList();
            if (garrison.Count == 0) return;   // a beast's lair: nobody to fight beside
            foreach (var f in foes) f.IsAttackableByAI = true;   // not saved: every tick
            var battle = level.GetComponents<FortDefence>().FirstOrDefault(d => d.Quest == ParentQuest.UID);
            if (battle != null) return;
            battle = level.gameObject.AddComponent<FortDefence>(); battle.Quest = ParentQuest.UID;
            int kind = garrison[0].Kind; GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            Vector3 gate = Vector3.Lerp(level.Courtyard, level.Arrival, 0.5f), across = Vector3.Cross(Vector3.up, (level.Arrival - level.Courtyard).normalized);
            for (int i = 0; i < ExtraDefenders; i++)
            {
                Vector3 at = level.transform.TransformPoint(gate + across * (i == 0 ? -1.5f : 1.5f));
                var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, at + Vector3.up, MobileGender.Male, null, MobileReactions.Passive);
                go.transform.SetParent(level.transform, true);
                var saved = go.GetComponent<DaggerfallWorkshop.Game.Serialization.SerializableEnemy>();
                if (saved != null) Object.Destroy(saved);   // LoadID 0: never saved with the fort
                var soldier = go.AddComponent<FortSoldier>();
                soldier.Peaceful = false; soldier.Radius = 4; soldier.Speed = 1.6f;
                soldier.Init(at + Vector3.up * 0.9f);
                soldier.SetTeam(MobileTeams.PlayerAlly);
                battle.Extras.Add(soldier);
            }
            battle.Init(garrison.Select(x => x.gameObject).Concat(battle.Extras.Select(x => x.gameObject)).ToList(), foes.Select(f => f.gameObject).ToList());
            Debug.Log("[Forts] " + level.name + ": " + garrison.Count + " soldiers and " + ExtraDefenders + " more stand against " + foes.Count + " attackers");
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe, place; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe, place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; foe = d.foe; place = d.place; }
    }

    // "fort outlaw _foe_": the foe becomes an outlaw with a bandit leader's look and nickname (QUEST_DESIGN: a bit weaker than a
    // fort lord, so the plain class enemy at the player's level, not the lords' Empower).
    public class FortOutlaw : ActionTemplate
    {
        Symbol foe;
        static readonly System.Reflection.FieldInfo typeField = typeof(Foe).GetField("foeType", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        static readonly System.Reflection.FieldInfo nameField = typeof(Foe).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        public override string Pattern { get { return @"fort outlaw (?<aFoe>[a-zA-Z0-9_.-]+)"; } }
        public FortOutlaw(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var action = new FortOutlaw(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value) };
            action.Name();   // 1.0.2 (code review): named while the quest is parsed, so the guild's offer already says who he is
            return action;
        }
        void Name()
        {
            var resource = ParentQuest == null ? null : ParentQuest.GetFoe(foe);
            if (resource == null || typeField == null || nameField == null) return;
            var rng = new System.Random(unchecked((int)ParentQuest.UID));
            var look = FortLeaders.OutlawLook(rng);
            GameObjectHelper.EnemyDict[look.Id] = FortSoldierRegistry.Register(look.Id);
            typeField.SetValue(resource, (MobileTypes)look.Id);
            nameField.SetValue(resource, FortLeaders.OutlawName(look, rng));
        }
        public override void Update(Task caller) { Name(); SetComplete(); }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; foe = ((SaveData_v1)dataIn).foe; }
    }

    // The garrison's fight against one quest's attackers at a fort, for this visit (FortPlaceFoe.Rally).
    public class FortDefence : FortBattle
    {
        public ulong Quest;
        public readonly List<FortSoldier> Extras = new List<FortSoldier>();
    }

    // 1.0.2 (code review): "fort nickname _foe_": the hunted beast's name among the locals, given while the quest is parsed so the
    // offer can say it (=foe_); without it the text showed the creature type ("The locals call it Giant").
    public class FortNickname : ActionTemplate
    {
        Symbol foe;
        static readonly System.Reflection.FieldInfo nameField = typeof(Foe).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        internal static readonly string[] Names = { "Old Grim", "Ironhide", "Grey Maw", "Bonecruncher", "Black Tooth", "the Widowmaker",
            "Gristle", "Old Scar", "the Butcher", "Redjaw", "Hollow Eye", "the Mangler" };
        public override string Pattern { get { return @"fort nickname (?<aFoe>[a-zA-Z0-9_.-]+)"; } }
        public FortNickname(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var action = new FortNickname(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value) };
            var resource = parentQuest == null ? null : parentQuest.GetFoe(action.foe);
            if (resource != null && nameField != null) nameField.SetValue(resource, Names[new System.Random(unchecked((int)parentQuest.UID)).Next(Names.Length)]);
            return action;
        }
        public override void Update(Task caller) { SetComplete(); }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; foe = ((SaveData_v1)dataIn).foe; }
    }

    // "fort head of _foe_ to pc": the slain foe's head, in a sack named after it, goes into the player's pack. (Not "give pc ...":
    // DFU's own give action matches any line starting so.)
    public class FortFoeHead : ActionTemplate
    {
        Symbol foe;
        public override string Pattern { get { return @"fort head of (?<aFoe>[a-zA-Z0-9_.-]+) to pc"; } }
        public FortFoeHead(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortFoeHead(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value) };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetFoe(foe);
            if (resource != null)
            {
                var head = FortHeads.Make(QuestFort.FoeName(resource), FortHeads.Bulky(resource.FoeType), 0);
                GameManager.Instance.PlayerEntity.Items.AddItem(head);
                DaggerfallUI.AddHUDText("You take " + head.ItemName + ".", 3);
            }
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; foe = ((SaveData_v1)dataIn).foe; }
    }

    // "toting head of _foe_ and _person_ clicked": the player hands that foe's head to the person (the click is spent only then).
    public class FortFoeHeadGiven : ActionTemplate
    {
        Symbol foe, person;
        public override string Pattern { get { return @"toting head of (?<aFoe>[a-zA-Z0-9_.-]+) and (?<anNPC>[a-zA-Z0-9_.-]+) clicked"; } }
        public FortFoeHeadGiven(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortFoeHeadGiven(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value), person = new Symbol(match.Groups["anNPC"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            var who = ParentQuest.GetPerson(person); var resource = ParentQuest.GetFoe(foe);
            if (who == null || resource == null || !who.HasPlayerClicked || FortHeads.Carried(QuestFort.FoeName(resource)) == null) return false;
            ParentQuest.ScheduleClickRearm(who);
            return true;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe, person; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe, person = person }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; foe = d.foe; person = d.person; }
    }

    // "take head of _foe_": the quest-giver keeps it.
    public class FortFoeHeadTaken : ActionTemplate
    {
        Symbol foe;
        public override string Pattern { get { return @"take head of (?<aFoe>[a-zA-Z0-9_.-]+)"; } }
        public FortFoeHeadTaken(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortFoeHeadTaken(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value) };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetFoe(foe);
            var head = resource == null ? null : FortHeads.Carried(QuestFort.FoeName(resource));
            if (head != null) GameManager.Instance.PlayerEntity.Items.RemoveItem(head);
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; foe = ((SaveData_v1)dataIn).foe; }
    }

    // "fort ballistas silenced at _fort_": every crewed tower ballista of that fort has lost its crew (DS saves Unmanned).
    public class FortBallistasSilenced : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort ballistas silenced at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortBallistasSilenced(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortBallistasSilenced(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            return level != null && level.Ballistas.Count > 0 && level.Ballistas.All(b => b == null || b.State.Unmanned || !b.CrewAlive);
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    // "fort scouted at _fort_": the player stands on the keep's top storey or roof.
    public class FortScouted : ActionTemplate
    {
        Symbol place;
        public override string Pattern { get { return @"fort scouted at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortScouted(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortScouted(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            return level != null && level.OnKeepTop(GameManager.Instance.PlayerObject.transform.position);
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; }
        public override object GetSaveData() { return new SaveData_v1 { place = place }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; place = ((SaveData_v1)dataIn).place; }
    }

    public partial class FortLevel
    {
        // The player's feet inside the keep's footprint, at or above its top storey.
        internal bool OnKeepTop(Vector3 world)
        {
            Vector3 local = transform.InverseTransformPoint(world) - Vector3.up * 0.9f;
            return InKeep(local) && local.y >= KeepTop.y - 0.6f;
        }
    }

    // "fort pay pc _item_ [notify nnnn]": a quest gold item's amount goes straight into the player's purse (DFU's "give pc ... notify"
    // puts a gold item in the pack instead), with an optional message.
    public class FortPayGold : ActionTemplate
    {
        Symbol item; int id;
        public override string Pattern { get { return @"fort pay pc (?<anItem>[a-zA-Z0-9_.-]+)( notify (?<id>\d+))?"; } }
        public FortPayGold(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortPayGold(parentQuest) { item = new Symbol(match.Groups["anItem"].Value), id = Parser.ParseInt(match.Groups["id"].Value) };
        }
        public override void Update(Task caller)
        {
            var gold = ParentQuest.GetItem(item);
            int amount = gold == null || gold.DaggerfallUnityItem == null ? 0 : gold.DaggerfallUnityItem.stackCount;
            GameManager.Instance.PlayerEntity.GoldPieces += amount;
            if (id != 0) ParentQuest.ShowMessagePopup(id);
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol item; public int id; }
        public override object GetSaveData() { return new SaveData_v1 { item = item, id = id }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; item = d.item; id = d.id; }
    }
}
