using System;
using System.Collections.Generic;
using System.Linq;
using FullSerializer;
using UnityEngine;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;

namespace FortsOfDaggerfall
{
    // A fort taken for a region in a Marshal's conquest quest (saved per fort in FortSave.Holds).
    [Serializable] public class FortHold
    {
        public string Region;    // the region that holds it
        public ulong TakenAt;    // classic game minutes
        public bool Raider;      // it was a bandit or orc fort (its old band may take it back)
        public bool Cleared;     // the old garrison and noble have been retired
    }

    // 0.23.0 (owner, 2026-11-17/18; QUEST_DESIGN.md "Conquest"): the Marshal asks the player to take a fort for his region - a bandit
    // or orc fort (kill its lord) or another region's town fort (beat its noble until he yields; killing him is no murder, but
    // costs more standing). A few days on (setting SettleDays) the region's soldiers and a noble of its own move in, under its
    // banners. Every 30 days an ex-raider fort may fall back to its old band (setting RetakeChance). A held fort changes hands
    // again only through another Marshal's conquest.
    public static class FortConquest
    {
        public const string Quest = "FODMCQ01";
        internal static int RetakeOneIn = 3;   // 0 = never
        internal static int SettleDays = 3;
        const ulong Month = 30 * 1440;
        static ulong Now { get { return DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime(); } }
        static Dictionary<int, FortHold> Holds { get { var d = FortMod.Instance.Data; return d.Holds ?? (d.Holds = new Dictionary<int, FortHold>()); } }

        internal static void Init() { QuestMachine.Instance.RegisterAction(new FortConquered(null)); }

        // Who holds the fort now (null = its own people). Retakes are worked out when asked, the same whenever that is: each 30-day
        // period since the conquest rolls a fixed die for that fort.
        internal static FortHold Holder(int fort)
        {
            if (FortMod.Instance == null) return null;
            FortHold h;
            if (!Holds.TryGetValue(fort, out h)) return null;
            if (h.Raider && RetakeOneIn > 0)
                for (ulong k = 1, periods = (Now - Math.Min(Now, h.TakenAt)) / Month; k <= periods; k++)
                    if (Roll(fort, h.TakenAt, k) % (uint)RetakeOneIn == 0) { Retake(fort, h.TakenAt + k * Month); return null; }
            return h;
        }
        static uint Roll(int fort, ulong takenAt, ulong period) { unchecked { return (uint)(fort * 73856093) ^ (uint)(takenAt * 19349663UL) ^ (uint)(period * 83492791UL); } }
        static void Retake(int fort, ulong at)
        {
            Holds.Remove(fort);
            var state = FortMod.Instance.Population(fort);
            // The band's lord counts as slain a month before the retake, so the fort is re-garrisoned on the next visit (FortLevel.Regarrison).
            state.LeaderSlain = true; state.LeaderSlainAt = at - Month;
            Debug.Log("[Forts] Conquest: " + FortMod.SiteName(fort) + " falls back to its old band");
            FortMod.Guard("legends retake", () => FortLegends.Retaken(fort));
        }
        static bool SettledBy(FortHold h) { return Now >= h.TakenAt + (ulong)SettleDays * 1440; }
        // The hold once its region's garrison has moved in (null while the fort stands empty, or is its own people's).
        internal static FortHold Settled(FortLevel level) { var h = Holder(level.LocationId); return h != null && SettledBy(h) ? h : null; }
        internal static bool Vacant(FortLevel level) { var h = Holder(level.LocationId); return h != null && !SettledBy(h); }

        internal static void Take(int fort, string region, bool raider)
        {
            var old = Holder(fort);
            Holds[fort] = new FortHold { Region = region, TakenAt = Now, Raider = raider || (old != null && old.Raider) };
            Debug.Log("[Forts] Conquest: " + FortMod.SiteName(fort) + " taken for " + region);
            bool wasRaider = Holds[fort].Raider; FortMod.Guard("legends conquest", () => FortLegends.Conquered(fort, region, wasRaider));
        }

        // Before the fort's soldiers and noble are linked (FortLevel.Populate): a newly taken fort's old garrison and noble are retired;
        // so are a retaken raider fort's regional soldiers.
        internal static void Prepare(FortLevel level, FortPopulation state)
        {
            var h = Holder(level.LocationId);
            bool retire = h != null ? !h.Cleared : !level.Plan.Town && (state.Soldiers != null || state.Noble != 0);
            if (!retire) return;
            var ids = new HashSet<ulong>((state.Soldiers ?? new ulong[0]).Concat(state.Archers ?? new ulong[0]).Concat(new[] { state.Noble }).Where(id => id != 0));
            foreach (var e in level.GetComponentsInChildren<DaggerfallEnemy>(true).Where(e => ids.Contains(e.LoadID)))
            {
                var s = e.GetComponent<SerializableEnemy>(); if (s != null) SaveLoadManager.DeregisterSerializableGameObject(s);
                e.LoadID = 0; e.gameObject.SetActive(false); UnityEngine.Object.Destroy(e.gameObject);
            }
            state.Soldiers = null; state.Archers = null; state.Noble = 0;
            if (h != null) h.Cleared = true;
            AtWar.Remove(level.LocationId); FortConquered.YieldedAt.Remove(level.LocationId);   // the war there is over
        }

        // The posts of a held raider fort's soldiers: its raiders' posts (not its lord's), at most ten.
        internal static Vector3[] RaiderPosts(FortLevel level)
        {
            int lord = level.LeaderSlot;
            var posts = level.Plan.Enemies.Where((e, i) => i != lord).Select(e => e.Position).ToList();
            int step = Math.Max(1, (posts.Count + 9) / 10);
            return posts.Where((p, i) => i % step == 0).Take(10).ToArray();
        }
        // A noble of the holding region, named from its own pool (not the fort's old noble).
        internal static int NobleKind(FortLevel level, FortHold h) { return FortSoldierRegistry.NobleFor(Seed(level, h), false, Hammerfell(h.Region)); }
        internal static string NobleTitle(FortLevel level, FortHold h, int kind) { return FortLevel.NobleTitle(Seed(level, h), kind, Hammerfell(h.Region)); }
        static int Seed(FortLevel level, FortHold h) { return level.LocationId * 31 + h.Region.Length * 7 + h.Region[0]; }
        static bool Hammerfell(string region) { return FortSoldierRegistry.HammerfellRegions.Contains(region); }

        // The region's banner (Dungeon Systems region_<name>_banner); null for a region without one.
        internal static string Banner(string region)
        {
            string key = new string(region.Split(' ')[0].ToLowerInvariant().Where(char.IsLetter).ToArray());
            string art = "region_" + key + "_banner";
            return DungeonSystems.DungeonArt.Texture(art) != null ? art : null;
        }

        // Forts a Marshal of this region can send the player to take: bandit and orc forts with a living lord, and the town forts (and
        // settled holdings) of other regions whose noble lives. Not the special forts, nor anything his region holds.
        internal static IEnumerable<int> Targets(string region)
        {
            foreach (var f in FortQuests.Facts.Values)
            {
                var h = Holder(f.Id);
                if (h != null) { if (h.Region != region && SettledBy(h) && FortMainQuest.NobleAlive(f.Id)) yield return f.Id; continue; }
                if (f.Lord && !FortQuests.LordSlain(f.Id)) yield return f.Id;
                else if (f.Town && FortMod.SiteRegion(f.Id) != region && FortMainQuest.NobleAlive(f.Id)) yield return f.Id;
            }
        }

        // --- the war at a town fort ---------------------------------------------------------------------------------------
        internal static readonly HashSet<int> AtWar = new HashSet<int>();
        public const int YieldCourt = 5, YieldLegal = 5, KillCourt = 15, KillLegal = 10;
        // Standing lost with the region whose fort was taken: its court (reputation) and its law (legal reputation).
        internal static void WarCost(int fort, int court, int legal)
        {
            var player = GameManager.Instance.PlayerEntity;
            int region = DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionIndex(FortMod.SiteRegion(fort));
            if (region < 0) return;
            var factions = player.FactionData;
            var found = factions.FindFactions((int)FactionFile.FactionTypes.Courts, (int)FactionFile.SocialGroups.Nobility, (int)FactionFile.GuildGroups.Region, region).FirstOrDefault();
            if (found.id == 0) factions.GetRegionFaction(region, out found);
            // 1.0.4: the court alone. DFU's propagation also charges its "allies" half each, and some regions' courts list themselves
            // (test: Wayrest and Ilessan Hills lost double the owner's costs).
            if (found.id != 0) factions.ChangeReputation(found.id, -court, false);
            player.RegionData[region].LegalRep = (short)Mathf.Max(-100, player.RegionData[region].LegalRep - legal);
        }
        // FortSoldier.OnNobleDeath: a noble killed in a conquest war is no murder. Killed before he yielded, the conquest charges the
        // killing; killed after, the difference is charged here.
        internal static bool KilledInWar(FortLevel fort)
        {
            if (fort == null || !AtWar.Contains(fort.LocationId)) return false;
            // 1.0.2 (code review): AtWar is not saved or cleared when a conquest fails or another game is loaded; a killing counts as
            // war only while a conquest of this fort is running.
            var qm = QuestMachine.Instance;
            if (!qm.GetAllActiveQuests().Select(qm.GetQuest).Any(q => q != null && q.QuestName == Quest && !q.QuestComplete && QuestFort.Fort(q, new Symbol("_fort_")) == fort.LocationId))
            {
                AtWar.Remove(fort.LocationId); FortConquered.YieldedAt.Remove(fort.LocationId);
                return false;
            }
            if (FortConquered.YieldedAt.Remove(fort.LocationId)) WarCost(fort.LocationId, KillCourt - YieldCourt, KillLegal - YieldLegal);
            return true;
        }
    }

    // "fort conquered _fort_": the player takes the fort for the region the quest was given in. On arrival a band of that region's
    // soldiers is already fighting there; at a town fort its soldiers and noble defend it (war, not crime). True once the lord is dead
    // (bandit or orc fort) or the noble has yielded or fallen (town fort or another region's holding); the fort is then the region's.
    public class FortConquered : ActionTemplate
    {
        Symbol place; string region; bool won, arrived, town;
        internal static readonly HashSet<int> YieldedAt = new HashSet<int>();
        FortYield noble; DaggerfallEntityBehaviour nobleBody;
        public override string Pattern { get { return @"fort conquered (?<aPlace>[a-zA-Z0-9_.-]+)"; } }
        public FortConquered(Quest parentQuest) : base(parentQuest) { IsTriggerCondition = true; }
        public override IQuestAction CreateNew(string source, Quest parentQuest)
        {
            var match = Test(source);
            if (!match.Success) return null;
            return new FortConquered(parentQuest) { place = new Symbol(match.Groups["aPlace"].Value), region = GameManager.Instance.PlayerGPS.CurrentRegionName };
        }
        internal string Region { get { return region; } }
        internal bool Town { get { return town; } }
        internal FortYield Noble { get { return noble; } }
        static readonly Dictionary<ulong, FortConquered> live = new Dictionary<ulong, FortConquered>();
        internal static FortConquered Of(ulong quest) { FortConquered c; return live.TryGetValue(quest, out c) ? c : null; }
        public override bool CheckTrigger(Task caller)
        {
            if (won || caller.IsTriggered) return true;
            live[ParentQuest.UID] = this;
            int fort = QuestFort.Fort(ParentQuest, place);
            var level = QuestFort.Level(fort);
            if (level == null) { arrived = false; noble = null; nobleBody = null; return false; }
            if (!arrived) Arrive(level);
            bool done = !town ? FortQuests.LordSlain(fort)
                : nobleBody == null || nobleBody.Entity == null || nobleBody.Entity.CurrentHealth <= 0 || (noble != null && noble.Yielded);
            if (!done)
            {
                // 1.0.4 (test: a town fort's soldiers stayed calm): a soldier who was not yet active on arrival takes up arms when he is.
                if (town) foreach (var s in level.Defenders) if (s != null && s.isActiveAndEnabled && !s.Hostile) s.DefendAgainst(GameManager.Instance.PlayerEntityBehaviour);
                return false;
            }
            if (town)
            {
                bool yielded = noble != null && noble.Yielded && nobleBody != null && nobleBody.Entity != null && nobleBody.Entity.CurrentHealth > 0;
                if (yielded) { YieldedAt.Add(fort); FortConquest.WarCost(fort, FortConquest.YieldCourt, FortConquest.YieldLegal); }
                else FortConquest.WarCost(fort, FortConquest.KillCourt, FortConquest.KillLegal);
                foreach (var s in level.Defenders) if (s != null) { var m = s.GetComponent<EnemyMotor>(); if (m != null) m.IsHostile = false; }
            }
            FortConquest.Take(fort, region, !town);
            DaggerfallUI.AddHUDText(FortMod.SiteName(fort) + " is taken for " + region + "!", 5);
            return won = true;
        }
        void Arrive(FortLevel level)
        {
            arrived = true;
            var player = GameManager.Instance.PlayerEntityBehaviour;
            int kind = FortSoldierRegistry.ForRegion(region); var band = Enumerable.Range(0, 4).Select(i => FortSoldierRegistry.BandKind(kind, i)).ToArray();   // 1.0.7: one an archer
            town = level.Plan.Town || FortConquest.Settled(level) != null;
            // 1.0.3 (owner): the region's men already inside have got the main gate open for the player (and the town gate's
            // day/night clock no longer winds it shut this visit).
            foreach (var clock in level.GetComponents<FortGateClock>()) if (clock.Mover == null) clock.enabled = false;
            if (level.Gate != null && level.Gate.Motion.State.Target < 3f) level.Gate.Open();
            // Against raiders the band walks with the player as FortSoldiers; against another region's soldiers (FortSoldiers too, whose
            // comrade rule would turn them on the player) they fight with DFU's own ally AI.
            if (!town) { QuestFort.Allies(level, band, level.Courtyard); DaggerfallUI.AddHUDText("Soldiers of " + region + " are already fighting here!", 4); return; }
            QuestFort.PlainAllies(level, band, level.Courtyard, null);
            // War: the defenders fight, and their noble yields when beaten (he can still be killed: FortYield.Spare off).
            FortConquest.AtWar.Add(level.LocationId);
            foreach (var s in level.Defenders) if (s != null && s.isActiveAndEnabled) s.DefendAgainst(player);
            var n = level.GetComponentsInChildren<FortNoble>(true).FirstOrDefault(x => x.Soldier != null && x.Fort == level);
            if (n != null)
            {
                nobleBody = n.GetComponent<DaggerfallEntityBehaviour>();
                noble = n.GetComponent<FortYield>() ?? n.gameObject.AddComponent<FortYield>();
                noble.At = 0.4f; noble.Spare = false;
                noble.Line = n.Title + " throws down the sword: \"Enough! The fort is yours. I yield!\"";
                n.Soldier.DefendAgainst(player);
            }
            DaggerfallUI.AddHUDText("War! The garrison of " + FortMod.SiteName(level.LocationId) + " takes up arms.", 4);
        }
        [fsObject("v1")] public struct SaveData_v1 { public Symbol place; public string region; public bool won; }
        public override object GetSaveData() { return new SaveData_v1 { place = place, region = region, won = won }; }
        public override void RestoreSaveData(object dataIn) { if (dataIn == null) return; var d = (SaveData_v1)dataIn; place = d.place; region = d.region; won = d.won; }
    }
}
