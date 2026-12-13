using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 0.21.2 batch 2 (QUEST_DESIGN.md): the noble's daughter and the ransomed soldier (quest captives in a fort cage), the
    // ransom parley, the deserter and the nervous man (outlaw hiding behind a house in a village).

    // "fort captive _person_ at _fort_ as lady|soldier": while the player is at the fort, the captive sits in one of its cages (a
    // free one, else in place of the prisoner there). True once the cage is open (or the ransom paid). The captive lives only
    // in this action's save data: it is placed again on each visit and never saved with the fort, so nothing doubles. Owner:
    // enemies leave her be and nothing but the player can harm her - she simply cannot be hurt.
    public class FortQuestCaptive : ActionTemplate
    {
        Symbol person, place; bool lady, commoner, witness, freed; string cageId; int kind;
        GameObject body;
        static readonly Dictionary<ulong, FortQuestCaptive> live = new Dictionary<ulong, FortQuestCaptive>();
        public override string Pattern { get { return @"fort captive (?<anNPC>[a-zA-Z0-9_.-]+) at (?<aPlace>[a-zA-Z0-9_.-]+) as (?<kind>lady|soldier|prisoner|witness)"; } }
        public FortQuestCaptive(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortQuestCaptive(parentQuest) { person = new Symbol(match.Groups["anNPC"].Value), place = new Symbol(match.Groups["aPlace"].Value),
                lady = match.Groups["kind"].Value == "lady", commoner = match.Groups["kind"].Value == "prisoner" || match.Groups["kind"].Value == "witness",
                witness = match.Groups["kind"].Value == "witness" };
        }
        internal static FortQuestCaptive Of(ulong quest) { FortQuestCaptive c; return live.TryGetValue(quest, out c) ? c : null; }
        internal GameObject Body { get { return body; } }
        // 1.0.3: the player opened her cage (not a ransom paid, nor walking up to a cage-less captive).
        internal bool FreedFromCage { get; private set; }
        public override bool CheckTrigger(Task caller)
        {
            if (freed) return true;
            live[ParentQuest.UID] = this;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { body = null; return false; }
            if (body == null) Place(level);
            if (body == null) return false;
            var cage = level.CageSpots.FirstOrDefault(c => c.Id == cageId);
            bool open = cage != null ? cage.Mover != null && cage.Mover.Motion.State.Value >= cage.OpenAt
                : Vector3.Distance(GameManager.Instance.PlayerObject.transform.position, body.transform.position) < 2.5f;
            if (open) { FreedFromCage = cage != null; Free(); }
            return freed;
        }
        internal void Free()
        {
            if (freed) return;
            freed = true;
            if (witness) return;   // 0.22.0 (main quest): the quest tells what the freed witness says
            var who = ParentQuest.GetPerson(person);
            string name = who != null ? who.DisplayName : (lady ? "The lady" : "The soldier");
            FortText.Box(commoner
                ? "\"Bless you! I'll make my own way home - thank the temple for me.\"\r\r- " + name
                : lady
                ? "\"Thank you! Oh, thank the gods. My family's entourage will come for me soon - you need not see me home. Go, tell the Marshal I am safe.\"\r\r- " + name
                : "\"Free! I owe you my life. I can find my own way home from here - tell the Marshal I'm coming.\"\r\r- " + name);
        }
        void Place(FortLevel level)
        {
            if (kind == 0)
            {
                var rng = new System.Random(unchecked((int)ParentQuest.UID));
                kind = lady ? FortSoldierRegistry.LadyNobleIds[rng.Next(FortSoldierRegistry.LadyNobleIds.Length)]
                    : commoner ? FortPrisoners.RollLook(rng) : FortSoldierRegistry.ForRegion(GameManager.Instance.PlayerGPS.CurrentRegionName);
            }
            var save = FortMod.Instance.Data;
            var held = new HashSet<string>(save.Prisoners == null ? new string[0] : save.Prisoners.Where(p => p.Fort == level.LocationId && p.State == FortPrisoner.Caged).Select(p => p.Cage));
            var cage = level.CageSpots.FirstOrDefault(c => c.Id == cageId) ?? level.CageSpots.FirstOrDefault(c => !held.Contains(c.Id)) ?? level.CageSpots.FirstOrDefault();
            Vector3 at;
            if (cage != null)
            {
                cageId = cage.Id;
                // No free cage: the captive takes the place of the prisoner there (owner).
                if (held.Contains(cage.Id))
                    foreach (var p in save.Prisoners.Where(p => p.Fort == level.LocationId && p.Cage == cage.Id && p.State == FortPrisoner.Caged).ToList())
                    {
                        var e = level.GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(x => x.LoadID == p.LoadId);
                        if (e != null) Object.Destroy(e.gameObject);
                        save.Prisoners.Remove(p);
                    }
                at = cage.Places[0];
            }
            else at = level.KeepTop;   // a fort without cages: she waits on the top of the keep
            GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            // 0.22.0 fix: CreateEnemy takes a position local to its parent; made parentless at the world point, then parented.
            var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, level.transform.TransformPoint(at) + Vector3.up,
                lady ? MobileGender.Female : commoner ? FortPrisoners.GenderOf(kind) : MobileGender.Male,
                null, MobileReactions.Passive);
            go.transform.SetParent(level.transform.parent, true);
            // Never saved: this action places her on each visit.
            var serializable = go.GetComponent<SerializableEnemy>();
            if (serializable != null) Object.Destroy(serializable);   // LoadID 0: never registered for saving (deregistering it throws)
            var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity;
            int team = level.Plan.Enemies.Length > 0 ? (int)level.Plan.Enemies[0].Type : (int)MobileTypes.Barbarian;
            entity.Team = EnemyBasics.Enemies.First(x => x.ID == team).Team;   // the garrison leaves her be
            go.AddComponent<FortUnharmed>();
            body = go;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol person, place; public bool lady, commoner, witness, freed; public string cageId; public int kind; }
        public override object GetSaveData() { return new SaveData_v1 { person = person, place = place, lady = lady, commoner = commoner, witness = witness, freed = freed, cageId = cageId, kind = kind }; }
        public override void RestoreSaveData(object dataIn)
        {
            if (dataIn == null) return;
            var d = (SaveData_v1)dataIn; person = d.person; place = d.place; lady = d.lady; commoner = d.commoner; witness = d.witness; freed = d.freed; cageId = d.cageId; kind = d.kind;
        }
    }

    // A quest captive cannot be hurt (owner: only the player could fail the rescue, so none can) and never wakes up hostile.
    public class FortUnharmed : MonoBehaviour
    {
        DaggerfallEntityBehaviour body; EnemyMotor motor;
        void Start() { body = GetComponent<DaggerfallEntityBehaviour>(); motor = GetComponent<EnemyMotor>(); }
        void Update()
        {
            if (body != null && body.Entity != null && body.Entity.CurrentHealth < body.Entity.MaxHealth) body.Entity.CurrentHealth = body.Entity.MaxHealth;
            if (motor != null) { motor.IsHostile = false; motor.enabled = false; }
        }
    }

    // "fort ransom _purse_ for _person_ at _fort_": the fort's garrison holds its fire while the player parleys; its lord takes the
    // purse for the captive (click him). True once paid. Striking anyone in the fort ends the parley (it becomes a fight; freeing
    // the captive from the cage still works).
    public class FortRansom : ActionTemplate
    {
        Symbol purse, person, place; bool paid, broken; bool calmed;
        public override string Pattern { get { return @"fort ransom (?<anItem>[a-zA-Z0-9_.-]+) for (?<anNPC>[a-zA-Z0-9_.-]+) at (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortRansom(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortRansom(parentQuest) { purse = new Symbol(match.Groups["anItem"].Value), person = new Symbol(match.Groups["anNPC"].Value), place = new Symbol(match.Groups["aPlace"].Value) };
        }
        int Price { get { var item = ParentQuest.GetItem(purse); return item == null || item.DaggerfallUnityItem == null ? 300 : Mathf.Max(1, item.DaggerfallUnityItem.stackCount); } }
        public override bool CheckTrigger(Task caller)
        {
            if (paid) return true;
            var level = QuestFort.Level(QuestFort.Fort(ParentQuest, place));
            if (level == null) { calmed = false; return false; }
            var garrison = level.GetComponentsInChildren<EnemyMotor>().Where(m => m.GetComponent<FortUnharmed>() == null && m.GetComponent<FortSoldier>() == null).ToList();
            if (!broken)
            {
                // 1.0.3 (owner playtest): opening the cage before the lord has his gold is no parley either.
                var captive = FortQuestCaptive.Of(ParentQuest.UID);
                if (captive != null && captive.FreedFromCage) { broken = true; GameManager.Instance.MakeEnemiesHostile(); DaggerfallUI.AddHUDText("\"Thief! Kill them!\" The parley is over!", 4); }
                else if (calmed && garrison.Any(m => m.IsHostile)) { broken = true; GameManager.Instance.MakeEnemiesHostile(); DaggerfallUI.AddHUDText("The parley is over!"); }
                else
                {
                    // 1.0.3 (owner playtest): the bandits expect the Marshal's purse; the gate stands open for its bearer on arrival.
                    if (!calmed && level.Gate != null && level.Gate.Motion.State.Target < 3f) level.Gate.Open();
                    foreach (var m in garrison) m.IsHostile = false; calmed = true;
                }
            }
            // 1.0.3: a later ransom at the same fort takes over the lord's parley (it kept the first, paid one).
            if (!broken && level.Leader != null)
                (level.Leader.GetComponent<FortParley>() ?? level.Leader.gameObject.AddComponent<FortParley>()).Ransom = this;
            return false;
        }
        internal bool Broken { get { return broken; } }
        internal void Offer(string lord)
        {
            if (paid || broken) return;
            int price = Price;
            var box = new DaggerfallMessageBox(DaggerfallUI.UIManager, DaggerfallUI.UIManager.TopWindow);
            box.SetText(FortText.Rows(lord + " weighs you up: \"So the Marshal wants his man back. " + price + " gold, and he walks.\"\n\nPay the ransom?"));
            box.AddButton(DaggerfallMessageBox.MessageBoxButtons.Yes); box.AddButton(DaggerfallMessageBox.MessageBoxButtons.No);
            box.OnButtonClick += (sender, button) =>
            {
                sender.CloseWindow();
                if (button != DaggerfallMessageBox.MessageBoxButtons.Yes) return;
                Pay(lord);
            };
            box.Show();
        }
        internal bool Pay(string lord)
        {
            int price = Price; var player = GameManager.Instance.PlayerEntity;
            if (paid || broken) return false;
            if (player.GoldPieces < price) { FortText.Box("\"That is not " + price + " gold. Come back when you can count.\""); return false; }
            player.GoldPieces -= price; paid = true;
            var captive = FortQuestCaptive.Of(ParentQuest.UID); if (captive != null) captive.Free();
            DaggerfallUI.AddHUDText(lord + " counts the coin: \"Take him and go.\"", 4);
            return true;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol purse, person, place; public bool paid, broken; }
        public override object GetSaveData() { return new SaveData_v1 { purse = purse, person = person, place = place, paid = paid, broken = broken }; }
        public override void RestoreSaveData(object dataIn)
        {
            if (dataIn == null) return;
            var d = (SaveData_v1)dataIn; purse = d.purse; person = d.person; place = d.place; paid = d.paid; broken = d.broken;
        }
    }

    // Talking to the bandit lord during a ransom parley.
    public class FortParley : MonoBehaviour, IPlayerActivable
    {
        internal FortRansom Ransom;
        public void Activate(RaycastHit hit)
        {
            if (Ransom == null || GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Steal) return;
            if (Ransom.Broken) { DaggerfallUI.AddHUDText("The parley is over - there will be no deal now."); return; }   // 1.0.5: say so, not silence
            var leader = GetComponent<FortLeader>();
            Ransom.Offer(leader != null && !string.IsNullOrEmpty(leader.Title) ? leader.Title.Split(',')[0] : "The bandit lord");
        }
    }

    // "fort deserter _foe_ as _person_": the foe becomes the deserter: a soldier of the Marshal's region, with the person's name.
    public class FortDeserter : ActionTemplate
    {
        Symbol foe, person;
        static readonly System.Reflection.FieldInfo typeField = typeof(Foe).GetField("foeType", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        static readonly System.Reflection.FieldInfo nameField = typeof(Foe).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        public override string Pattern { get { return @"fort deserter (?<aFoe>[a-zA-Z0-9_.-]+) as (?<anNPC>[a-zA-Z0-9_.-]+)"; } }
        public FortDeserter(Quest parentQuest) : base(parentQuest) { }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortDeserter(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value), person = new Symbol(match.Groups["anNPC"].Value) };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetFoe(foe); var who = ParentQuest.GetPerson(person);
            if (resource != null && typeField != null && nameField != null)
            {
                int kind = FortSoldierRegistry.ForRegion(GameManager.Instance.PlayerGPS.CurrentRegionName);
                GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
                typeField.SetValue(resource, (MobileTypes)kind);
                if (who != null) nameField.SetValue(resource, who.DisplayName);
            }
            SetComplete();
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe, person; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe, person = person }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; foe = d.foe; person = d.person; }
    }

    // "fort skulk _foe_ in _town_" (not "fort hide": DFU's HideNpc pattern "hide <npc>" is unanchored and took the line): the nervous man. While the player is outdoors in that town, the outlaw stands out of sight behind a
    // house, harmless, until the player comes within a few paces: "You'll never take me alive!" and he attacks.
    public class FortHide : ActionTemplate
    {
        Symbol foe, place, topic; bool warned; string lastWhy;
        void Why(string reason) { if (reason == lastWhy) return; lastWhy = reason; Debug.Log("[Forts] The nervous man waits: " + reason); }
        // No spot behind a house (an odd town layout): open ground some way from the player.
        static bool AwayFromPlayer(out Vector3 spot)
        {
            spot = Vector3.zero; var player = GameManager.Instance.PlayerObject.transform.position; RaycastHit hit;
            for (int i = 0; i < 16; i++)
            {
                Vector3 at = player + Quaternion.Euler(0, i * 47, 0) * Vector3.forward * (20 + i);
                if (!Physics.Raycast(at + Vector3.up * 30, Vector3.down, out hit, 60, ~0, QueryTriggerInteraction.Ignore)) continue;
                if (Physics.CheckCapsule(hit.point + Vector3.up * 0.5f, hit.point + Vector3.up * 1.6f, 0.4f, ~0, QueryTriggerInteraction.Ignore)) continue;
                spot = hit.point; return true;
            }
            return false;
        }
        // 1.0.2: "... asked about as _item_" names the quest item that carries the townsfolk's "Suspicious Person" topic.
        public override string Pattern { get { return @"fort skulk (?<aFoe>[a-zA-Z0-9_.-]+) in (?<aPlace>[a-zA-Z0-9_.-]+)( asked about as (?<aTopic>[a-zA-Z0-9_.-]+))?"; } }
        public FortHide(Quest parentQuest) : base(parentQuest) { HookTalk(); }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var t = match.Groups["aTopic"];
            return new FortHide(parentQuest) { foe = new Symbol(match.Groups["aFoe"].Value), place = new Symbol(match.Groups["aPlace"].Value), topic = t.Success ? new Symbol(t.Value) : null };
        }
        public override void Update(Task caller)
        {
            var resource = ParentQuest.GetFoe(foe); var site = ParentQuest.GetPlace(place);
            if (resource == null || site == null) return;
            if (resource.KillCount >= resource.SpawnCount) { Topic(null, null); SetComplete(); return; }
            var gm = GameManager.Instance;
            // Map IDs carry flag bits above the map pixel number.
            if (gm.PlayerEnterExit.IsPlayerInside || (gm.PlayerGPS.CurrentMapID & 0xfffff) != (site.SiteDetails.mapId & 0xfffff)) { if (!gm.PlayerEnterExit.IsPlayerInside) Topic(null, null); Why("not outdoors in " + site.SiteDetails.locationName + " (GPS map " + (gm.PlayerGPS.CurrentMapID & 0xfffff) + ", quest map " + (site.SiteDetails.mapId & 0xfffff) + ")"); return; }
            var town = FortMod.LocationAt(site.SiteDetails.mapId & 0xfffff);
            if (town == null) { Why("no location object for " + site.SiteDetails.locationName); return; }
            foreach (var linked in ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().ToList())
                if (linked.QuestUID == ParentQuest.UID && linked.TargetSymbol != null && linked.TargetSymbol.Equals(foe))
                {
                    var motor = linked.GetComponent<EnemyMotor>();
                    if (linked.GetComponent<FortNervous>() == null && motor != null && !motor.IsHostile) linked.gameObject.AddComponent<FortNervous>();
                    Topic(town, linked.transform);
                    return;
                }
            Vector3 spot;
            hideBuilding = 0;
            if (!BehindAHouse(town, new System.Random(unchecked((int)ParentQuest.UID)), out spot, out hideBuilding) && !AwayFromPlayer(out spot))
            {
                if (!warned) { warned = true; Debug.LogWarning("[Forts] The nervous man found no spot to hide in " + site.SiteDetails.locationName); }
                return;
            }
            var gos = GameObjectHelper.CreateFoeGameObjects(spot + Vector3.up, resource.FoeType, 1, MobileReactions.Passive, resource);
            if (gos.Length == 0) return;
            gos[0].transform.SetParent(town.transform, true);
            GameObjectHelper.AlignControllerToGround(gos[0].GetComponent<CharacterController>());
            gos[0].SetActive(true);
            gos[0].AddComponent<FortNervous>();
            Debug.Log("[Forts] The nervous man " + QuestFort.FoeName(resource) + " hides in " + site.SiteDetails.locationName + " at " + spot);
        }
        // A spot just behind a building: from far behind its door, back toward the door, the first wall hit; a pace beyond it.
        internal static bool BehindAHouse(DaggerfallLocation town, System.Random rng, out Vector3 spot, out int building)
        {
            spot = Vector3.zero; building = 0;
            var doors = new List<KeyValuePair<Vector3, Vector3>>(); var keys = new List<int>();
            foreach (var group in town.GetComponentsInChildren<DaggerfallStaticDoors>())
                for (int i = 0; group.Doors != null && i < group.Doors.Length; i++)
                    if (group.Doors[i].doorType == DoorTypes.Building) { doors.Add(new KeyValuePair<Vector3, Vector3>(group.GetDoorPosition(i), group.GetDoorNormal(i))); keys.Add(group.Doors[i].buildingKey); }
            foreach (int k in Enumerable.Range(0, doors.Count).OrderBy(d => rng.Next()).Take(24))
            {
                var door = doors[k];
                Vector3 normal = door.Value; normal.y = 0; if (normal.sqrMagnitude < 0.01f) continue; normal.Normalize();
                Vector3 from = door.Key + Vector3.up * 1.2f - normal * 40f;
                RaycastHit hit;
                if (!Physics.Raycast(from, normal, out hit, 40f, ~0, QueryTriggerInteraction.Ignore)) continue;
                Vector3 behind = hit.point - normal * 1.3f;
                if (!Physics.Raycast(behind + Vector3.up * 2f, Vector3.down, out hit, 6f, ~0, QueryTriggerInteraction.Ignore)) continue;
                Vector3 ground = hit.point;
                if (Physics.CheckCapsule(ground + Vector3.up * 0.5f, ground + Vector3.up * 1.6f, 0.4f, ~0, QueryTriggerInteraction.Ignore)) continue;
                spot = ground; building = keys[k]; return true;
            }
            return false;
        }

        // 1.0.2 (owner): "Suspicious Person" under Tell Me About while the player is outdoors in the village and the outlaw lives. The
        // answers point the way from where the player stands and name the house he hides behind; DFU's own chance that an NPC
        // knows nothing, or has said enough, still applies. The topic is the quest item _topic_, renamed (DFU gives foes no topic).
        // Refreshed twice a second while shown: the quest machine stops while the talk window is open.
        public const string TopicName = "Suspicious Person";
        // 1.0.4: every Forts ask-around topic (the occupied town's soldiers too) gets the same knowledge roll.
        internal static readonly HashSet<string> TopicNames = new HashSet<string> { TopicName, FortOccupy.TopicName };
        // DFU rolls an NPC's knowledge of a quest item topic from classic's table: a commoner knows one time in seven (playtest: three
        // villagers in a row knew nothing). DFU keeps the roll on the topic's list entry once made, so it is made here first, when the
        // talk window opens: two villagers in three have seen him, the same answer each time for the same person. DFU's own
        // reaction to the player ("Why would I help you?") and its answers-per-person limit still apply.
        static bool talkHooked;
        internal static void HookTalk()
        {
            if (talkHooked) return; talkHooked = true;
            DaggerfallUI.UIManager.OnWindowChange += (sender, args) =>
            {
                if (DaggerfallUI.UIManager.TopWindow is DaggerfallWorkshop.Game.UserInterface.DaggerfallTalkWindow && FortMod.Instance != null)
                    FortMod.Instance.StartCoroutine(Decide());
            };
        }
        // A frame on: the talk window's push (StartNewConversation) rebuilds the topic lists after this event, with fresh entries.
        static System.Collections.IEnumerator Decide()
        {
            yield return null;
            var talk = GameManager.Instance.TalkManager; var list = talk.ListTopicTellMeAbout;
            var item = list == null ? null : list.FirstOrDefault(x => TopicNames.Contains(x.caption));
            if (item == null || item.npcKnowledgeAboutItem != TalkManager.NPCKnowledgeAboutItem.NotSet) yield break;
            item.npcKnowledgeAboutItem = Seen(talk.NameNPC) ? TalkManager.NPCKnowledgeAboutItem.KnowsAboutItem : TalkManager.NPCKnowledgeAboutItem.DoesNotKnowAboutItem;
        }
        internal static bool Seen(string person) { return (unchecked(person.GetHashCode() * 31 + GameManager.Instance.PlayerGPS.CurrentMapID) & 0x7fffffff) % 3 != 0; }
        static readonly System.Reflection.FieldInfo questInfo = typeof(TalkManager).GetField("dictQuestInfo", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        int hideBuilding; float nextTalk;
        internal string[] Said { get; private set; }   // the current answers (self-test)
        internal TalkManager.QuestResourceInfo TopicInfo() { return TopicInfo(ParentQuest, topic); }
        internal static TalkManager.QuestResourceInfo TopicInfo(Quest quest, Symbol topic)
        {
            var dict = questInfo == null || topic == null ? null : questInfo.GetValue(GameManager.Instance.TalkManager) as Dictionary<ulong, TalkManager.QuestResources>;
            TalkManager.QuestResources res; TalkManager.QuestResourceInfo info;
            return dict != null && dict.TryGetValue(quest.UID, out res) && res.resourceInfo != null && res.resourceInfo.TryGetValue(topic.Name, out info) ? info : null;
        }
        void Topic(DaggerfallLocation town, Transform man)
        {
            if (topic == null) return;
            if (town == null || man == null) { HideTopic(ParentQuest, topic); return; }
            if (!TopicDue(ParentQuest, topic, ref nextTalk)) return;
            Said = Answers(town, man.position);
            ShowTopic(ParentQuest, topic, TopicName, Said);
        }
        // 1.0.4: shared with the occupied town (FortOccupy). The topic is a quest item renamed; its answers are rewritten twice a second
        // while shown (the quest machine stops while the talk window is open, so they must be current when it opens).
        internal static void HideTopic(Quest quest, Symbol topic) { var info = TopicInfo(quest, topic); if (info != null) info.hasEntryInTellMeAbout = false; }
        internal static bool TopicDue(Quest quest, Symbol topic, ref float nextTalk)
        {
            var info = TopicInfo(quest, topic);
            if (info != null && info.anyInfoAnswers != null && Time.realtimeSinceStartup < nextTalk) { info.hasEntryInTellMeAbout = true; return false; }
            nextTalk = Time.realtimeSinceStartup + 0.5f;
            return true;
        }
        internal static void ShowTopic(Quest quest, Symbol topic, string caption, string[] answers)
        {
            var item = quest.GetItem(topic);
            if (item == null) return;
            if (item.DaggerfallUnityItem != null) item.DaggerfallUnityItem.shortName = caption;
            var tokens = answers.Select(a => Lines(a)).ToList();
            GameManager.Instance.TalkManager.AddQuestTopicWithInfoAndRumors(quest.UID, item, topic.Name, TalkManager.QuestInfoResourceType.Thing, tokens, null);
            var info = TopicInfo(quest, topic); if (info != null) { info.hasEntryInTellMeAbout = true; info.availableForDialog = true; }
        }
        // One text token: DFU expands a known answer through its quest macros (QuestMacroHelper.GetWords), which throws on the null
        // text of a NewLine token; the talk window wraps the answer itself.
        static DaggerfallConnect.Arena2.TextFile.Token[] Lines(string text) { return new[] { DaggerfallConnect.Arena2.TextFile.CreateTextToken(text) }; }
        internal static string Compass(Vector3 d)
        {
            string[] names = { "north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west" };
            float a = Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg;
            return names[Mathf.RoundToInt((a + 360f) % 360f / 45f) % 8];
        }
        string House(DaggerfallLocation town)
        {
            BuildingSummary s; var dir = hideBuilding == 0 ? null : town.GetComponent<BuildingDirectory>();
            if (dir == null || !dir.GetBuildingSummary(hideBuilding, out s)) return null;
            var loc = town.Summary.LegacyLocation;
            string name = BuildingNames.GetName(s.NameSeed, s.BuildingType, s.FactionId, loc.Name, loc.RegionName);
            if (string.IsNullOrEmpty(name)) return null;
            return name.StartsWith("The ") ? "the " + name.Substring(4) : name;
        }
        string[] Answers(DaggerfallLocation town, Vector3 man)
        {
            Vector3 d = man - GameManager.Instance.PlayerObject.transform.position; d.y = 0;
            string where = d.magnitude < 20 ? "not far from here" : Compass(d) + " of here";
            string house = House(town);
            string back = house != null ? "the back of " + house : "the back of one of the houses";
            return new[]
            {
                "A shifty sort? Aye, I saw one. He slipped round " + back + ", " + where + ", and kept looking over his shoulder.",
                "Someone's been skulking about " + where + ", keeping behind the houses. Up to no good, if you ask me.",
                "That nervous fellow? Last I saw he was lurking round " + back + ", " + where + ". I'd steer clear of him.",
            };
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol foe, place, topic; }
        public override object GetSaveData() { return new SaveData_v1 { foe = foe, place = place, topic = topic }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; foe = d.foe; place = d.place; topic = d.topic; }
    }

    // The nervous man waits, harmless, until the player is within a few paces (or strikes him), then attacks.
    public class FortNervous : MonoBehaviour
    {
        EnemyMotor motor; EnemySenses senses; bool sprung;
        void Start() { motor = GetComponent<EnemyMotor>(); senses = GetComponent<EnemySenses>(); }
        void Update()
        {
            if (motor == null || sprung) return;
            var player = GameManager.Instance.PlayerEntityBehaviour;
            if (!motor.IsHostile && Vector3.Distance(player.transform.position, transform.position) > 3.5f) return;
            sprung = true;
            motor.MakeEnemyHostileToAttacker(player);
            if (senses != null) senses.Target = player;
            DaggerfallUI.AddHUDText("\"You'll never take me alive!\"", 3);
        }
    }
}
