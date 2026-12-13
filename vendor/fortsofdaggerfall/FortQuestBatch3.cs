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
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Utility;

namespace FortsOfDaggerfall
{
    // 0.21.2 batch 3 (QUEST_DESIGN.md): Open the gates (night) and the spy in the palace.

    // "fort gate opened at _fort_": the fort's main portcullis is up at night. Then a band of the Marshal's soldiers (four, of
    // the region the quest was given in) pours in through the gate and fights beside the player. They are not saved.
    public class FortGateOpened : ActionTemplate
    {
        Symbol place; int region = -1;
        public override string Pattern { get { return @"fort gate opened at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortGateOpened(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortGateOpened(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value), region = GameManager.Instance.PlayerGPS.CurrentRegionIndex };
        }
        public override bool CheckTrigger(Task caller)
        {
            if (caller.IsTriggered) return true;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null || level.Gate == null || level.Gate.Motion.State.Value < 3f || !DaggerfallUnity.Instance.WorldTime.Now.IsNight) return false;
            Allies(level);
            return true;
        }
        internal void Allies(FortLevel level)
        {
            string regionName = region >= 0 ? DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionName(region) : GameManager.Instance.PlayerGPS.CurrentRegionName;
            int band = FortSoldierRegistry.ForRegion(regionName);
            var player = GameManager.Instance.PlayerObject.transform;
            for (int i = 0; i < 4; i++)
            {
                int kind = FortSoldierRegistry.BandKind(band, i);   // 1.0.7 (owner): one of the four an archer
                GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
                Vector3 at = level.transform.TransformPoint(level.Arrival + Quaternion.Euler(0, i * 90, 0) * Vector3.forward * 1.5f);
                var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, at + Vector3.up, MobileGender.Male, null, MobileReactions.Passive);
                go.transform.SetParent(level.transform.parent, true);   // 0.22.0 fix: CreateEnemy's position is local to its parent
                var serializable = go.GetComponent<SerializableEnemy>();
                if (serializable != null) Object.Destroy(serializable);   // LoadID 0: never registered for saving (deregistering it throws)
                var soldier = go.AddComponent<FortSoldier>();
                soldier.Peaceful = false; soldier.Radius = 4; soldier.Speed = 1.6f;
                soldier.Init(at + Vector3.up * 0.9f);
                soldier.SetTeam(MobileTeams.PlayerAlly);
                soldier.Follow = player;
            }
            DaggerfallUI.AddHUDText("The Marshal's soldiers pour in through the open gate!", 4);
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; public int region; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, region = region }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; region = d.region; }
    }

    // "fort spy among guards of _person_": while the player is inside the questor's palace, its guards can be questioned or accused
    // (talk to one). One of them is a rival region's agent: asked where he serves, he slips. Accused, he fights; an honest guard
    // wrongly accused ends the quest.
    public class FortSpy : ActionTemplate
    {
        Symbol person; internal bool Accused, Wrong; string rival;
        static readonly Dictionary<ulong, FortSpy> live = new Dictionary<ulong, FortSpy>();
        public override string Pattern { get { return @"fort spy among guards of (?<anNPC>[a-zA-Z0-9_.-]+)"; } }
        public FortSpy(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortSpy(parentQuest) { person = new Symbol(match.Groups["anNPC"].Value) };
        }
        internal static FortSpy Of(ulong quest) { FortSpy s; return live.TryGetValue(quest, out s) ? s : null; }
        internal FortSoldier Agent { get; private set; }
        internal DaggerfallEntityBehaviour AgentBody;   // the unmasked spy (his soldier component is gone once accused)
        public override void Update(Task caller)
        {
            live[ParentQuest.UID] = this;
            if (Accused || Wrong) return;
            var questor = ParentQuest.GetPerson(person); var gm = GameManager.Instance; var town = TownSoldiers.Instance;
            // 1.0.2 (owner playtest): a capital's palace is its castle, a dungeon.
            bool inside = gm.PlayerEnterExit.IsPlayerInsideBuilding || gm.PlayerEnterExit.IsPlayerInsideDungeonCastle;
            if (questor == null || town == null || !inside || gm.PlayerGPS.CurrentMapID != questor.QuestorData.mapID) return;
            var guards = town.Inside.Where(g => g != null && g != town.Marshal && !g.Hostile).ToList();
            if (guards.Count == 0) return;
            if (rival == null) rival = Rival(new System.Random(unchecked((int)ParentQuest.UID)));
            var agent = guards[(int)(ParentQuest.UID % (ulong)guards.Count)];
            Agent = agent;
            for (int i = 0; i < guards.Count; i++)
            {
                // A later hunt in the same visit takes over the guards (an earlier one left its own suspects).
                var suspect = guards[i].GetComponent<FortSuspect>() ?? guards[i].gameObject.AddComponent<FortSuspect>();
                if (suspect.Hunt != this) suspect.Init(this, guards[i] == agent, i);
            }
        }
        static string Rival(System.Random rng)
        {
            var reader = DaggerfallUnity.Instance.ContentReader.MapFileReader; string own = GameManager.Instance.PlayerGPS.CurrentRegionName;
            var names = Enumerable.Range(0, reader.RegionCount).Select(i => reader.GetRegionName(i)).Where(n => !string.IsNullOrEmpty(n) && n != own && FortSoldierRegistry.ForRegion(n) != FortSoldierRegistry.GarrisonId).ToList();
            return names.Count == 0 ? "Sentinel" : names[rng.Next(names.Count)];
        }
        internal string Answer(bool spy, int index)
        {
            var rng = new System.Random(unchecked((int)ParentQuest.UID) + index * 7919);
            string region = GameManager.Instance.PlayerGPS.CurrentRegionName;
            string name = DaggerfallUnity.Instance.NameHelper.FullName(NameHelper.BankTypes.Breton, Genders.Male);
            int years = 2 + rng.Next(14);
            return spy
                ? "\"" + name + ", at your service. I have served the " + rival + " Marshal... the " + region + " Marshal, I mean. The " + region + " Marshal. These " + years + " years.\" He looks away."
                : "\"" + name + ". I have served the " + region + " Marshal these " + years + " years, and my father before me.\"";
        }
        internal void Accuse(FortSoldier guard, bool spy)
        {
            if (spy)
            {
                Accused = true;
                // No longer one of the palace's soldiers: his comrades do not take his side.
                var player = GameManager.Instance.PlayerEntityBehaviour;
                AgentBody = guard.GetComponent<DaggerfallEntityBehaviour>();
                Object.Destroy(guard.GetComponent<FortSuspect>()); Object.Destroy(guard);
                var motor = guard.GetComponent<EnemyMotor>(); motor.enabled = true; motor.MakeEnemyHostileToAttacker(player);
                var senses = guard.GetComponent<EnemySenses>(); if (senses != null) senses.Target = player;
                DaggerfallUI.AddHUDText("\"Curse you! " + rival + " will hear of this!\" The spy draws his blade.", 4);
            }
            else
            {
                Wrong = true;
                FortText.Box("\"Me? I have served this palace half my life!\" The guards close ranks around him. The Marshal will hear of this.");
            }
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol person; public bool accused, wrong; public string rival; }
        public override object GetSaveData() { return new SaveData_v1 { person = person, accused = Accused, wrong = Wrong, rival = rival }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; person = d.person; Accused = d.accused; Wrong = d.wrong; rival = d.rival; }
    }

    // A palace guard while the spy hunt is on: talk to question him or accuse him.
    public class FortSuspect : MonoBehaviour, IPlayerActivable
    {
        FortSpy hunt; bool spy; int index;
        public FortSuspect Init(FortSpy owner, bool agent, int i) { hunt = owner; spy = agent; index = i; return this; }
        internal bool IsSpy { get { return spy; } }
        internal FortSpy Hunt { get { return hunt; } }
        public void Activate(RaycastHit hit)
        {
            var mode = GameManager.Instance.PlayerActivate.CurrentMode;
            if (hunt == null || hunt.Accused || hunt.Wrong || (mode != PlayerActivateModes.Talk && mode != PlayerActivateModes.Grab)) return;
            var ui = DaggerfallUI.UIManager;
            var menu = new DaggerfallListPickerWindow(ui);
            menu.ListBox.AddItem("Question");
            menu.ListBox.AddItem("Accuse");
            menu.OnItemPicked += (i, text) =>
            {
                menu.CloseWindow();
                if (i == 0) FortText.Box(hunt.Answer(spy, index));
                else hunt.Accuse(GetComponent<FortSoldier>(), spy);
            };
            ui.PushWindow(menu);
        }
    }

    // "fort spy unmasked": the accused spy is dead. "fort spy wrongly accused": an honest guard was accused.
    public class FortSpyOutcome : ActionTemplate
    {
        bool wrong;
        public override string Pattern { get { return @"fort spy (?<what>unmasked|wrongly accused)"; } }
        public FortSpyOutcome(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortSpyOutcome(parentQuest) { wrong = match.Groups["what"].Value == "wrongly accused" };
        }
        public override bool CheckTrigger(Task caller)
        {
            var hunt = FortSpy.Of(ParentQuest.UID);
            if (hunt == null) return false;
            if (wrong) return hunt.Wrong;
            if (!hunt.Accused) return false;
            var body = hunt.AgentBody;
            return body == null || body.Entity == null || body.Entity.CurrentHealth <= 0;
        }
        [fsObject("v1")] public struct SaveData_v1 { public bool wrong; }
        public override object GetSaveData() { return new SaveData_v1 { wrong = wrong }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; wrong = ((SaveData_v1)dataIn).wrong; }
    }
}
