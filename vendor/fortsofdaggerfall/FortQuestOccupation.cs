using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // Owner (2026-11-17): the Marshal's "Occupied town" (Quests/FODMOC01.txt). A band of 4-7 soldiers from one region, picked at
    // random from High Rock and Hammerfell, holds a hamlet; their captain wears that region's Marshal look. Rout them all, then
    // report to the Marshal.
    public static class FortOccupation
    {
        // Every region with its own soldiers and Marshal (same colours and insignia for the band and its captain).
        static readonly string[] Regions = FortSoldierRegistry.MarshalHighRock.Skip(1).Concat(FortSoldierRegistry.HighRockRegions)
            .Concat(FortSoldierRegistry.HammerfellRegions).ToArray();

        // Before the offer, so the Marshal's words, the journal and the spawned band agree: _band_'s name is the region ("a band of
        // _band_ soldiers"), _leader_ is their captain.
        internal static void Muster(Quest quest, System.Random rng)
        {
            string home = GameManager.Instance.PlayerGPS.CurrentRegionName;
            var pool = Regions.Where(r => r != home).ToArray();
            string region = pool[rng.Next(pool.Length)];
            bool redguard = FortSoldierRegistry.HammerfellRegions.Contains(region);
            string captain = "Captain " + DaggerfallUnity.Instance.NameHelper.FullName(redguard ? NameHelper.BankTypes.Redguard : NameHelper.BankTypes.Breton, Genders.Male);
            QuestFort.Recast(quest.GetFoe(new Symbol("_band_")), FortSoldierRegistry.ForRegion(region), region, rng.Next(4, 8));
            QuestFort.Recast(quest.GetFoe(new Symbol("_leader_")), FortSoldierRegistry.MarshalFor(region), captain);
        }

        // Spots on the streets: a few paces out from the town's building doors, on clear ground.
        internal static List<Vector3> StreetSpots(DaggerfallLocation town, System.Random rng, int wanted)
        {
            var spots = new List<Vector3>();
            foreach (var group in town.GetComponentsInChildren<DaggerfallStaticDoors>())
                for (int i = 0; group.Doors != null && i < group.Doors.Length && spots.Count < wanted * 4; i++)
                {
                    if (group.Doors[i].doorType != DoorTypes.Building) continue;
                    Vector3 normal = group.GetDoorNormal(i); normal.y = 0; if (normal.sqrMagnitude < 0.01f) continue;
                    Vector3 at = group.GetDoorPosition(i) + normal.normalized * 4f; RaycastHit hit;
                    if (!Physics.Raycast(at + Vector3.up * 3f, Vector3.down, out hit, 8f, ~0, QueryTriggerInteraction.Ignore)) continue;
                    if (Physics.CheckCapsule(hit.point + Vector3.up * 0.5f, hit.point + Vector3.up * 1.6f, 0.4f, ~0, QueryTriggerInteraction.Ignore)) continue;
                    spots.Add(hit.point);
                }
            return spots.OrderBy(s => rng.Next()).Take(wanted).ToList();
        }
    }

    // "fort occupy _town_ with _band_ under _leader_": while the player is outdoors in that town, the band and its captain hold its
    // streets, hostile; the dead stay dead (DFU counts the kills on the quest foes).
    public class FortOccupy : ActionTemplate
    {
        Symbol place, band, leader, topic; bool warned, rallied; float nextTalk;
        // 1.0.4 (owner: the captain could not be found): "... asked about as _item_" gives the townsfolk an "Occupying Soldiers" topic
        // (Tell Me About) that points the way to the captain, or to his nearest man once he is dead. Same machinery as the nervous man.
        public const string TopicName = "Occupying Soldiers";
        internal string[] Said { get; private set; }   // the current answers (self-test)
        static readonly Dictionary<ulong, FortOccupy> live = new Dictionary<ulong, FortOccupy>();
        internal static FortOccupy Of(ulong quest) { FortOccupy o; return live.TryGetValue(quest, out o) ? o : null; }
        public override string Pattern { get { return @"fort occupy (?<aPlace>[a-zA-Z0-9_.-]+) with (?<aBand>[a-zA-Z0-9_.-]+) under (?<aLeader>[a-zA-Z0-9_.-]+)( asked about as (?<aTopic>[a-zA-Z0-9_.-]+))?"; } }
        public FortOccupy(Quest parentQuest) : base(parentQuest) { FortHide.HookTalk(); }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            var t = match.Groups["aTopic"];
            return new FortOccupy(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value), band = new Symbol(match.Groups["aBand"].Value), leader = new Symbol(match.Groups["aLeader"].Value),
                topic = t.Success ? new Symbol(t.Value) : null };
        }
        // Still alive and not standing in the town right now.
        int Missing(Foe foe)
        {
            int present = ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().Count(r => r.QuestUID == ParentQuest.UID && r.TargetSymbol != null && r.TargetSymbol.Equals(foe.Symbol) && r.GetComponent<EnemyMotor>() != null);
            return Mathf.Max(0, foe.SpawnCount - foe.KillCount - present);
        }
        public override void Update(Task caller)
        {
            live[ParentQuest.UID] = this;
            var site = ParentQuest.GetPlace(place); var men = ParentQuest.GetFoe(band); var captain = ParentQuest.GetFoe(leader);
            if (site == null || men == null || captain == null) return;
            if (men.KillCount >= men.SpawnCount && captain.KillCount >= captain.SpawnCount) { if (topic != null) FortHide.HideTopic(ParentQuest, topic); SetComplete(); return; }
            var gm = GameManager.Instance; int map = site.SiteDetails.mapId & 0xfffff;   // map IDs carry flag bits above the pixel number
            bool outdoorsHere = !gm.PlayerEnterExit.IsPlayerInside && (gm.PlayerGPS.CurrentMapID & 0xfffff) == map;
            if (!outdoorsHere) { if (topic != null && !gm.PlayerEnterExit.IsPlayerInside) FortHide.HideTopic(ParentQuest, topic); return; }
            var town = FortMod.LocationAt(map);
            if (town == null) return;
            if (men.KillCount >= men.SpawnCount) Rally(captain, town);
            AskAround(captain, men);
            int menMissing = Missing(men), captainMissing = Missing(captain);
            if (menMissing + captainMissing == 0) return;
            var spots = FortOccupation.StreetSpots(town, new System.Random(unchecked((int)ParentQuest.UID)), menMissing + captainMissing);
            if (spots.Count == 0)
            {
                if (!warned) { warned = true; Debug.LogWarning("[Forts] Occupied town: no street spot in " + site.SiteDetails.locationName); }
                return;
            }
            // One per spot; a small town with few clear doorsteps gets a second man a pace and a half off.
            // 1.0.7 (owner): every fourth man of the band is its region's archer (still one of the band's foes, counted by "routed").
            int bow = FortSoldierRegistry.ArcherFor((int)men.FoeType);
            if (bow != 0) GameObjectHelper.EnemyDict[bow] = FortSoldierRegistry.Register(bow);
            for (int i = 0; i < captainMissing + menMissing; i++)
                Spawn(i < captainMissing ? captain : men, spots[i % spots.Count] + (i < spots.Count ? Vector3.zero : Quaternion.Euler(0, i * 67, 0) * Vector3.forward * 1.5f), town,
                    i < captainMissing ? captain.FoeType : (MobileTypes)FortSoldierRegistry.BandKind((int)men.FoeType, men.SpawnCount - menMissing + i - captainMissing));
            Debug.Log("[Forts] Occupied town " + site.SiteDetails.locationName + ": " + menMissing + " " + QuestFort.FoeName(men) + " soldiers (" + men.FoeType + ")" +
                (captainMissing > 0 ? " under " + QuestFort.FoeName(captain) + " (" + captain.FoeType + ")" : "") + " at " + spots.Count + " spots");
        }
        // 1.0.3 (owner playtest: the captain was never found): once his men are dead, a captain out of sight comes to the player,
        // to a clear street spot about 15 m off. Once per game session.
        void Rally(Foe captain, DaggerfallLocation town)
        {
            if (rallied || captain.KillCount >= captain.SpawnCount) return;
            var body = ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().FirstOrDefault(r => r.QuestUID == ParentQuest.UID && r.TargetSymbol != null && r.TargetSymbol.Equals(captain.Symbol) && r.GetComponent<EnemyMotor>() != null);
            if (body == null) return;
            rallied = true;
            Vector3 player = GameManager.Instance.PlayerObject.transform.position;
            if (Vector3.Distance(body.transform.position, player) < 20f) return;
            // Open ground about 15 m off first (a hamlet's nearest clear doorstep can be 50 m away), else the best doorstep.
            Vector3 spot = Vector3.zero; bool found = false; RaycastHit hit;
            for (int i = 0; i < 16 && !found; i++)
            {
                Vector3 at = player + Quaternion.Euler(0, i * 22.5f, 0) * Vector3.forward * 15f;
                if (!Physics.Raycast(at + Vector3.up * 20f, Vector3.down, out hit, 40f, ~0, QueryTriggerInteraction.Ignore) || hit.normal.y < 0.8f || Mathf.Abs(hit.point.y - player.y) > 4f) continue;
                if (Physics.CheckCapsule(hit.point + Vector3.up * 0.5f, hit.point + Vector3.up * 1.6f, 0.4f, ~0, QueryTriggerInteraction.Ignore)) continue;
                spot = hit.point; found = true;
            }
            if (!found)
            {
                var spots = FortOccupation.StreetSpots(town, new System.Random(), 40);
                if (spots.Count == 0) return;
                spot = spots.OrderBy(s => Mathf.Abs(Vector3.Distance(s, player) - 15f)).First();
            }
            var controller = body.GetComponent<CharacterController>();
            if (controller != null) controller.enabled = false;
            body.transform.position = spot + Vector3.up;
            if (controller != null) { controller.enabled = true; GameObjectHelper.AlignControllerToGround(controller); }
            body.GetComponent<EnemyMotor>().IsHostile = true;
            DaggerfallUI.AddHUDText(QuestFort.FoeName(captain) + " comes out to face you!", 4);
            Debug.Log("[Forts] Occupied town: " + QuestFort.FoeName(captain) + " rallies " + Mathf.RoundToInt(Vector3.Distance(spot, player)) + " m from the player");
        }
        QuestResourceBehaviour Body(Foe foe, Vector3 near)
        {
            return ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().Where(r => r.QuestUID == ParentQuest.UID && r.TargetSymbol != null && r.TargetSymbol.Equals(foe.Symbol) && r.GetComponent<EnemyMotor>() != null)
                .OrderBy(r => Vector3.Distance(r.transform.position, near)).FirstOrDefault();
        }
        void AskAround(Foe captain, Foe men)
        {
            if (topic == null) return;
            Vector3 player = GameManager.Instance.PlayerObject.transform.position;
            var target = captain.KillCount < captain.SpawnCount ? Body(captain, player) : null;
            bool chief = target != null;
            if (target == null) target = Body(men, player);
            if (target == null) { FortHide.HideTopic(ParentQuest, topic); return; }
            if (!FortHide.TopicDue(ParentQuest, topic, ref nextTalk)) return;
            Vector3 d = target.transform.position - player; d.y = 0;
            string where = d.magnitude < 20 ? "not far from here" : FortHide.Compass(d) + " of here";
            string who = chief ? QuestFort.FoeName(captain) : "one of " + QuestFort.FoeName(captain) + "'s men";
            int left = Mathf.Max(0, men.SpawnCount - men.KillCount);
            Said = new[]
            {
                "Those " + QuestFort.FoeName(men) + " soldiers? " + (chief ? "Their captain, " + who + ", was " : "Their captain's dead, but I saw " + who + " ") + where + ".",
                "Keep your voice down. " + (chief ? who + " has his men all over the village. Last I saw him he was " : "I saw " + who + " ") + where + ".",
                (left > 0 ? left + " of them still swagger about like they own the place. " : "") + "Try " + where + (chief ? " - that's where their captain was." : "."),
            };
            FortHide.ShowTopic(ParentQuest, topic, TopicName, Said);
        }
        static void Spawn(Foe foe, Vector3 spot, DaggerfallLocation town, MobileTypes type)
        {
            foreach (var go in GameObjectHelper.CreateFoeGameObjects(spot + Vector3.up, type, 1, MobileReactions.Hostile, foe))
            {
                go.transform.SetParent(town.transform, true);
                GameObjectHelper.AlignControllerToGround(go.GetComponent<CharacterController>());
                go.SetActive(true);
            }
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place, band, leader, topic; }   // topic: 1.0.4 (absent in older saves: no topic)
        public override object GetSaveData() { return new SaveData_v1 { place = place, band = band, leader = leader, topic = topic }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; band = d.band; leader = d.leader; topic = d.topic; }
    }

    // "fort routed _band_ and _leader_": every soldier of the band and its captain is dead (the band's size is set at the offer, so
    // DFU's fixed "killed N _foe_" cannot count it).
    public class FortRouted : ActionTemplate
    {
        Symbol band, leader;
        public override string Pattern { get { return @"fort routed (?<aBand>[a-zA-Z0-9_.-]+) and (?<aLeader>[a-zA-Z0-9_.-]+)"; } }
        public FortRouted(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortRouted(parentQuest) { band = new Symbol(match.Groups["aBand"].Value), leader = new Symbol(match.Groups["aLeader"].Value) };
        }
        public override bool CheckTrigger(Task caller)
        {
            var men = ParentQuest.GetFoe(band); var captain = ParentQuest.GetFoe(leader);
            return men != null && captain != null && men.KillCount >= men.SpawnCount && captain.KillCount >= captain.SpawnCount;
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol band, leader; }
        public override object GetSaveData() { return new SaveData_v1 { band = band, leader = leader }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; band = d.band; leader = d.leader; }
    }
}
