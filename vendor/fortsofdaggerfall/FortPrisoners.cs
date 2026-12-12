using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // Prisoners (0.9.0, owner design). Dungeon keeps may hold captives in their cages: one roll per fort (Prisoners
    // settings: brigands 90%, orcs 50%, undead 15%; Fort Bodius always), filling one or two cages (Bodius four).
    // Open the cage and the prisoner walks out and wanders nearby; the keep's own creatures ignore her (same team). Talk to
    // her: she thanks you, names an inn in a town of the fort's region (else the nearest town with an inn beyond it), and the
    // notebook records it. Once you leave the fort's map tile (or travel away) she is gone; enter that inn and she is
    // there to thank you again with a reward (setting chances: 10% good, 30% nothing, 10% training, else gold and/or a
    // mid-tier item) and, always, better standing in the region. Kill her after she has told you where she goes and the
    // notebook records the failure.
    [Serializable] public class FortPrisoner
    {
        public const int Caged = 0, Free = 1, Told = 2, AtInn = 3, Rewarded = 4, Failed = 5, Dead = 6;
        public ulong LoadId; public int Fort, State, FortX, FortY; public string Cage, Name;   // FortX/Y: the fort's map pixel
        public int Region, TownMapId, BuildingKey; public string RegionName, Town, Inn, FortName;
        public int Kind;   // 0.9.6: her enemy kind (look); 0 in older saves = the first prisoner
        public Vector3 Position;
        public int Yaw;
        public int Look { get { return Kind == 0 ? FortSoldierRegistry.PrisonerId : Kind; } }
    }

    public partial class FortLevel
    {
        // Places: where prisoners stand (a large cage holds several, up to four; small cages and gibbets one).
        public class CageSpot { public string Id; public Vector3 Floor; public Vector3[] Places; public DungeonSystems.DungeonMover Mover; public float OpenAt; public Vector3[] Exit; }
        public readonly List<CageSpot> CageSpots = new List<CageSpot>();
        public readonly List<FortSoldier> PrisonerWalkers = new List<FortSoldier>();

        // On population: roll this fort's captives once, or re-link the saved ones.
        void LinkPrisoners(FortPopulation state)
        {
            var save = Host.Data; if (save.Prisoners == null) save.Prisoners = new List<FortPrisoner>();
            if (Plan.Town || CageSpots.Count == 0) return;
            if (!FortPrisoners.FortsEnabled)
            {
                var ids = new HashSet<ulong>(save.Prisoners.Where(p => p.Fort == LocationId).Select(p => p.LoadId));
                foreach (var enemy in GetComponentsInChildren<DaggerfallEnemy>(true))
                    if (ids.Contains(enemy.LoadID)) enemy.gameObject.SetActive(false);
                return;
            }
            if (!state.PrisonersRolled)
            {
                state.PrisonersRolled = true;
                var rng = new System.Random((int)(DaggerfallUnity.NextUID % int.MaxValue));
                bool bodius = Plan.Special == "Bodius";
                if (!bodius && rng.Next(100) >= FortPrisoners.Chance(dungeonType)) return;
                int count = Math.Min(CageSpots.Count, bodius ? 4 : 1 + rng.Next(2));
                // Large cages first at Bodius (its pen); a chosen large cage holds 2 to its capacity, a small one 1.
                var chosen = (bodius ? CageSpots.OrderByDescending(c => c.Places.Length).ThenBy(c => rng.Next()) : CageSpots.OrderBy(c => rng.Next())).Take(count);
                foreach (var cage in chosen)
                {
                    int inside = cage.Places.Length > 1 ? 2 + rng.Next(Math.Min(4, cage.Places.Length) - 1) : 1;   // at most four together
                    foreach (var place in cage.Places.OrderBy(x => rng.Next()).Take(inside))
                    {
                        // 0.9.6/0.9.7: one of the captive looks, at random.
                        int kind = FortPrisoners.RollLook(rng); FortSoldierRegistry.Register(kind);
                        var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind,
                            place + Vector3.up, FortPrisoners.GenderOf(kind), transform, MobileReactions.Passive);
                        var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = DaggerfallUnity.NextUID;
                        save.Prisoners.Add(new FortPrisoner { LoadId = e.LoadID, Fort = LocationId, Cage = cage.Id, FortName = name, FortX = MapPixel.x, FortY = MapPixel.y,
                            Name = FortPrisoners.NameFor(kind), Kind = kind });
                    }
                }
            }
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            foreach (var p in save.Prisoners.Where(p => p.Fort == LocationId))
            {
                var e = live.FirstOrDefault(x => x.LoadID == p.LoadId);
                if (e == null) continue;
                if (p.State >= FortPrisoner.AtInn) { Destroy(e.gameObject); continue; }   // she has left (or died)
                AttachPrisoner(e.gameObject, p);
            }
        }
        void AttachPrisoner(GameObject go, FortPrisoner record)
        {
            if (go.GetComponent<FortSoldier>() != null) return;
            FortSoldierRegistry.Register(record.Look);
            var cage = CageSpots.FirstOrDefault(c => c.Id == record.Cage);
            var walker = go.AddComponent<FortSoldier>(); walker.Peaceful = true; walker.Radius = 5; walker.Speed = 1.0f;
            walker.Held = () => record.State == FortPrisoner.Caged;
            walker.Init(go.transform.position);
            // 0.9.1 (owner): a caged prisoner walks out through the door once it opens, then keeps to the open floor outside.
            if (record.State == FortPrisoner.Caged && cage != null && cage.Exit != null)
            {
                foreach (var point in cage.Exit) walker.Route.Enqueue(transform.TransformPoint(point));
                walker.Home = transform.TransformPoint(cage.Exit[cage.Exit.Length - 1]); walker.Radius = 2.5f;
            }
            // The keep's creatures leave her alone: she shares their team (they only fight other teams).
            var enemyType = Plan.Enemies.Length > 0 ? (int)Plan.Enemies[0].Type : (int)MobileTypes.Barbarian;
            walker.SetTeam(EnemyBasics.Enemies.First(e => e.ID == enemyType).Team);
            PrisonerWalkers.Add(walker);
            var talk = go.AddComponent<FortPrisonerTalk>(); talk.Record = record; talk.Level = this; talk.Cage = cage;
            var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity;
            entity.OnDeath += dead => FortPrisoners.Died(record);
        }
    }

    // Talk to her in the fort; watches her cage and her leaving.
    public class FortPrisonerTalk : MonoBehaviour, IPlayerActivable
    {
        public FortPrisoner Record; public FortLevel Level; public FortLevel.CageSpot Cage; public string DungeonRegion;
        void Update()
        {
            if (Record == null || Level == null || GameManager.IsGamePaused) return;
            if (Record.State == FortPrisoner.Caged && (Cage == null || Cage.Mover == null || Cage.Mover.Motion.State.Value >= Cage.OpenAt))
            {
                Record.State = FortPrisoner.Free;
                // 0.9.1: with a way out she stays near the cage door (the distant courtyard drew her straight into walls).
                var walker = GetComponent<FortSoldier>(); if (walker != null && (Cage == null || Cage.Exit == null)) walker.Home = Level.transform.TransformPoint(Level.Courtyard);
            }
            if (Record.State == FortPrisoner.AtInn) Destroy(gameObject);   // FortPrisoners.Watch saw the player leave
        }
        public void Activate(RaycastHit hit)
        {
            if (Record == null || hit.distance > PlayerActivate.MobileNPCActivationDistance ||
                GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0) return;
            if (GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Steal) return;
            if (Level != null) FortPrisoners.TalkInFort(Record, Level);
            else FortPrisoners.Talk(Record, DungeonRegion);
        }
    }

    // The inn: she waits by the door of the named inn, to thank the player once.
    public class FortPrisonerAtInn : MonoBehaviour, IPlayerActivable
    {
        public FortPrisoner Record;
        public void Activate(RaycastHit hit)
        {
            if (Record == null) return;
            if (Record.State == FortPrisoner.Rewarded) { DaggerfallUI.MessageBox(FortPrisoners.Greeting()); return; }   // StayAfterReward
            if (Record.State != FortPrisoner.AtInn) return;
            FortPrisoners.ThankAtInn(Record);
        }
    }

    public static class FortPrisoners
    {
        // Settings (Prisoners section), in percent.
        public static int BanditChance = 90, OrcChance = 50, UndeadChance = 15, GoodReward = 10, NoReward = 30, Training = 10;
        public static bool FortsEnabled = true;
        // 0.20.0 (owner): which captives appear - 0 men only, 1 men and women (default), 2 women only.
        public static int Gender = 1;
        // 0.20.0 (owner): rewarded prisoners stay at their inn (off by default: they are gone once you leave).
        public static bool StayAfterReward;
        // Waits at the inn: until thanked, and afterwards with StayAfterReward (not those who found their own way home: no inn).
        internal static bool WaitsAtInn(FortPrisoner p)
        { return p.State == FortPrisoner.AtInn || (StayAfterReward && p.State == FortPrisoner.Rewarded && p.BuildingKey != 0 && !string.IsNullOrEmpty(p.Inn)); }
        internal static string[] Greeting() { return new[] { string.Format("\"Good to see you, {0}!", GameManager.Instance.PlayerEntity.Name), "Thank you again for saving me.\"" }; }
        internal static int RollLook(System.Random rng)
        {
            bool male = Gender == 0 || (Gender == 1 && rng.Next(2) == 0);
            var looks = male ? FortSoldierRegistry.MalePrisonerKinds : FortSoldierRegistry.FemalePrisonerKinds;
            return looks[rng.Next(looks.Length)];
        }
        internal static bool IsMale(int look) { return FortSoldierRegistry.MalePrisonerKinds.Contains(look); }
        internal static MobileGender GenderOf(int look) { return IsMale(look) ? MobileGender.Male : MobileGender.Female; }
        // A name to suit the look (the women keep the Breton names they always had).
        internal static string NameFor(int look)
        {
            var bank = look == 1269 || look == 1270 ? NameHelper.BankTypes.DarkElf : look == 1271 || look == 1272 || look == 1275 ? NameHelper.BankTypes.Khajiit :
                look == 1274 ? NameHelper.BankTypes.WoodElf : NameHelper.BankTypes.Breton;
            return DaggerfallUnity.Instance.NameHelper.FullName(bank, IsMale(look) ? Genders.Male : Genders.Female);
        }
        public static int Chance(DFRegion.DungeonTypes type)
        {
            switch (type)
            {
                case DFRegion.DungeonTypes.HumanStronghold: return BanditChance;
                case DFRegion.DungeonTypes.OrcStronghold: return OrcChance;
                case DFRegion.DungeonTypes.Crypt: case DFRegion.DungeonTypes.VampireHaunt: return UndeadChance;
                default: return 0;
            }
        }
        public static void Init()
        {
            PlayerEnterExit.OnTransitionInterior += args => FortMod.Guard("inn prisoners", () => { if (args.StaticDoor.buildingKey != 0) SpawnAtInn(args.StaticDoor.buildingKey); });
        }
        // Every frame (FortMod): a prisoner who has told you her inn is gone once you are off her fort's map tile, walked
        // away or travelled (the fort itself may already be unloaded), or down in its dungeon.
        public static void Watch(FortMod host)
        {
            if (!FortsEnabled || host.Data.Prisoners == null || !GameManager.HasInstance || GameManager.Instance.PlayerGPS == null) return;
            var gps = GameManager.Instance.PlayerGPS; bool below = GameManager.Instance.PlayerEnterExit.IsPlayerInsideDungeon;
            foreach (var p in host.Data.Prisoners)
                if (p.State == FortPrisoner.Told && (below || gps.CurrentMapPixel.X != p.FortX || gps.CurrentMapPixel.Y != p.FortY)) p.State = FortPrisoner.AtInn;
        }
        static void Note(string text) { GameManager.Instance.PlayerEntity.Notebook.AddNote(text); }

        public static void TalkInFort(FortPrisoner p, FortLevel level)
        {
            Talk(p, level.RegionName);
        }
        internal static void Talk(FortPrisoner p, string regionName)
        {
            if (p.State == FortPrisoner.Caged) { DaggerfallUI.MessageBox(new[] { "\"Please, get me out of this cage!\"" }); return; }
            if (p.State == FortPrisoner.Free && !ChooseInn(p, regionName))
            { DaggerfallUI.MessageBox(new[] { "\"Thank you, stranger. I will find my own way home.\"" }); p.State = FortPrisoner.Rewarded; return; }
            // 0.9.5 (owner): once she has told you, she only reminds you where she will be.
            if (p.State == FortPrisoner.Told)
            {
                DaggerfallUI.MessageBox(new[] { string.Format("\"Thank you again, {0}.", GameManager.Instance.PlayerEntity.Name),
                    string.Format("Like I said, look for me at {0} in {1}.\"", p.Inn, p.Town) });
                return;
            }
            if (p.State == FortPrisoner.Free)
            {
                p.State = FortPrisoner.Told;
                Note(string.Format("{0}, whom I freed from {1}, will wait for me at {2} in {3} ({4}).", p.Name, p.FortName, p.Inn, p.Town, p.RegionName));
            }
            DaggerfallUI.MessageBox(new[] { string.Format("\"Thank you for freeing me! My name is {0}.", p.Name),
                string.Format("I will make my way to {0} in {1}.", p.Inn, p.Town), "Find me there and I will repay you as best I can.\"" });
        }

        // A random inn in a town of the fort's region (not the fort's own location); else the nearest town with an inn.
        static bool ChooseInn(FortPrisoner p, string regionName)
        {
            var maps = DaggerfallUnity.Instance.ContentReader.MapFileReader;
            int home = maps.GetRegionIndex(regionName); var rng = new System.Random(unchecked((int)p.LoadId));
            Func<DFRegion, int, bool> town = (r, i) =>
            {
                var t = r.MapTable[i].LocationType;
                return (t == DFRegion.LocationTypes.TownCity || t == DFRegion.LocationTypes.TownVillage || t == DFRegion.LocationTypes.TownHamlet) && r.MapTable[i].MapId != p.FortY * 1000 + p.FortX;
            };
            // An unknown region name (-1) skips straight to the nearest-town search.
            var region = home >= 0 ? maps.GetRegion(home) : default(DFRegion);
            foreach (int i in Enumerable.Range(0, (int)region.LocationCount).Where(i => town(region, i)).OrderBy(i => rng.Next()).Take(40))
                if (PickInn(p, maps.GetLocation(home, i), rng)) return true;
            // Nearest town with an inn in any other region.
            var near = new List<KeyValuePair<float, KeyValuePair<int, int>>>();
            for (int r = 0; r < maps.RegionCount; r++)
            {
                if (r == home) continue; var reg = maps.GetRegion(r); if (reg.LocationCount == 0) continue;
                for (int i = 0; i < reg.LocationCount; i++)
                    if (town(reg, i)) { int id = reg.MapTable[i].MapId; float d = new Vector2(id % 1000 - p.FortX, id / 1000 - p.FortY).magnitude;
                        near.Add(new KeyValuePair<float, KeyValuePair<int, int>>(d, new KeyValuePair<int, int>(r, i))); }
            }
            foreach (var n in near.OrderBy(n => n.Key).Take(40))
                if (PickInn(p, maps.GetLocation(n.Value.Key, n.Value.Value), rng)) return true;
            return false;
        }
        static bool PickInn(FortPrisoner p, DFLocation location, System.Random rng)
        {
            if (!location.Loaded || location.Exterior.Buildings == null || !location.Exterior.Buildings.Any(b => b.BuildingType == DFLocation.BuildingTypes.Tavern)) return false;
            // DFU's runtime compiler (mcs) cannot pass to these `in` parameters: call them by reflection.
            DFBlock[] blocks; try { blocks = (DFBlock[])typeof(RMBLayout).GetMethod("GetLocationBuildingData").Invoke(null, new object[] { location }); } catch { return false; }
            var getBuildings = typeof(RMBLayout).GetMethod("GetBuildingData");
            int w = location.Exterior.ExteriorData.Width, h = location.Exterior.ExteriorData.Height; var inns = new List<BuildingSummary>();
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++)
                {
                    var b = (BuildingSummary[])getBuildings.Invoke(null, new object[] { blocks[y * w + x], x, y });
                    if (b != null) inns.AddRange(b.Where(s => s.BuildingType == DFLocation.BuildingTypes.Tavern));
                }
            if (inns.Count == 0) return false;
            var inn = inns[rng.Next(inns.Count)];
            p.TownMapId = location.MapTableData.MapId; p.Town = location.Name; p.RegionName = location.RegionName; p.Region = location.RegionIndex;
            p.BuildingKey = inn.buildingKey; p.Inn = BuildingNames.GetName(inn.NameSeed, inn.BuildingType, inn.FactionId, location.Name, location.RegionName);
            return true;
        }

        // Entering her inn: she stands a couple of paces in from the door.
        internal static void SpawnAtInn(int buildingKey)
        {
            var host = FortMod.Instance; if (host == null || host.Data.Prisoners == null) return;
            var gps = GameManager.Instance.PlayerGPS; if (!gps.HasCurrentLocation) return;
            var prisoners = FortsEnabled ? host.Data.Prisoners.AsEnumerable() : Enumerable.Empty<FortPrisoner>();
            if (DungeonPrisoners.Enabled) prisoners = prisoners.Concat(host.Data.DungeonPrisoners.Values.SelectMany(list => list));
            foreach (var p in prisoners.Where(p => WaitsAtInn(p) && p.BuildingKey == buildingKey && p.TownMapId == gps.CurrentLocation.MapTableData.MapId))
            {
                var player = GameManager.Instance.PlayerObject.transform; Vector3 at = player.position + player.forward * 2.2f;
                RaycastHit hit; if (Physics.Raycast(at + Vector3.up, Vector3.down, out hit, 6, ~0, QueryTriggerInteraction.Ignore)) at = hit.point;
                var interior = GameManager.Instance.PlayerEnterExit.Interior;
                var go = GameObjectHelper.CreateDaggerfallBillboardGameObject(FortSoldierRegistry.ArchiveOf(p.Look), 15, interior != null ? interior.transform : null);
                go.name = "Freed prisoner " + p.Name; go.transform.position = at; RMBLayout.AlignBillboardToBase(go);
                if (go.GetComponent<Collider>() == null) go.AddComponent<BoxCollider>();
                go.AddComponent<FortPrisonerAtInn>().Record = p;
                Debug.Log("[Forts] Prisoner " + p.Name + " waits at " + p.Inn + " in " + p.Town);
            }
        }

        public enum RewardKind { Nothing, Training, Normal, Good }
        public static RewardKind RollReward(System.Random rng)
        {
            int r = rng.Next(100);
            if (r < GoodReward) return RewardKind.Good;
            if (r < GoodReward + NoReward) return RewardKind.Nothing;
            if (r < GoodReward + NoReward + Training) return RewardKind.Training;
            return RewardKind.Normal;
        }
        public static void ThankAtInn(FortPrisoner p) { Reward(p, RollReward(new System.Random(unchecked((int)(p.LoadId * 31 + 7))))); }
        // Always better standing in the region; then the reward kind. Returns the lines shown.
        public static string[] Reward(FortPrisoner p, RewardKind kind)
        {
            var player = GameManager.Instance.PlayerEntity; int level = Mathf.Max(1, player.Level); var rng = new System.Random(unchecked((int)p.LoadId));
            var lines = new List<string> { string.Format("\"You came! Thank you again for freeing me from {0}.", p.FortName) };
            switch (kind)
            {
                case RewardKind.Nothing: lines.Add("I am sorry, I have nothing left to give you.\""); break;
                case RewardKind.Training:
                {
                    var skill = (DFCareer.Skills)rng.Next((int)DFCareer.Skills.Count);
                    short now = player.Skills.GetPermanentSkillValue(skill);
                    player.Skills.SetPermanentSkillValue(skill, (short)Mathf.Min(100, now + 1));
                    lines.Add(string.Format("I have no coin, but let me show you what I know of {0}.\"", DaggerfallUnity.Instance.TextProvider.GetSkillName(skill)));
                    lines.Add(string.Format("Your {0} skill rises to {1}.", DaggerfallUnity.Instance.TextProvider.GetSkillName(skill), Mathf.Min(100, now + 1)));
                    break;
                }
                case RewardKind.Good:
                {
                    int gold = 200 + level * 60 + rng.Next(level * 20 + 1);
                    var item = ItemBuilder.CreateRandomMagicItem(level, player.Gender, player.Race);
                    player.GoldPieces += gold; player.Items.AddItem(item);
                    lines.Add(string.Format("My family has been generous: take this {0} and {1} gold.\"", item.LongName, gold));
                    break;
                }
                default:
                {
                    int gold = 20 + level * 10 + rng.Next(30);
                    player.GoldPieces += gold; string text = string.Format("{0} gold", gold);
                    if (rng.Next(2) == 0)
                    {
                        // Mid tier: what a level 1-6 adventurer would find (iron to dwarven), whatever the player's level.
                        var item = rng.Next(2) == 0 ? ItemBuilder.CreateRandomWeapon(Mathf.Clamp(level, 1, 6)) : ItemBuilder.CreateRandomArmor(Mathf.Clamp(level, 1, 6), player.Gender, player.Race);
                        player.Items.AddItem(item); text = item.LongName + " and " + text;
                    }
                    lines.Add(string.Format("It is not much, but please take this {0}.\"", text));
                    break;
                }
            }
            if (p.Region >= 0 && p.Region < player.RegionData.Length)
                player.RegionData[p.Region].LegalRep = (short)Mathf.Min(100, player.RegionData[p.Region].LegalRep + 3);
            lines.Add(string.Format("Your reputation in {0} improves.", p.RegionName));
            string tip = FortDiscovery.PrisonerTip(p); if (tip != null) lines.Insert(lines.Count - 1, tip);   // 0.26.0
            p.State = FortPrisoner.Rewarded;
            Note(string.Format("{0} thanked me at {1} in {2}.", p.Name, p.Inn, p.Town));
            if (DaggerfallUI.Instance != null) DaggerfallUI.MessageBox(lines.ToArray());
            return lines.ToArray();
        }
        public static void Died(FortPrisoner p)
        {
            if (p.State == FortPrisoner.Told)
            {
                p.State = FortPrisoner.Failed;
                string pronoun = IsMale(p.Look) ? "He" : "She";
                Note(string.Format("{0}, whom I freed from {1}, is dead. {4} will never reach {2} in {3}.", p.Name, p.FortName, p.Inn, p.Town, pronoun));
                DaggerfallUI.AddHUDText(p.Name + " is dead. " + pronoun + " will never reach " + p.Inn + ".", 4);
            }
            else if (p.State < FortPrisoner.Told) p.State = FortPrisoner.Dead;
        }
    }
}
