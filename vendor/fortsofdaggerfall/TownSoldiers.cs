using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Utility;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.21.0 (owner, 2026-11-16; setting Town Soldiers / Enabled): soldiers of the region walk the streets of DFU's cities (the
    // TownCity locations), a few stand watch in palaces, and Mages and Fighters Guild halls may hold one or two of their guild's
    // soldiers; in a city of 16 blocks or more up to two guild soldiers walk the streets too. They use the forts' soldier brain
    // (FortSoldier): they walk about, fight monsters and turn on the player only when attacked, calling comrades within 25 m.
    // They are not saved (LoadID 0): a city or hall gets them anew each time it is loaded. Rolls are fixed per location (or
    // building) and day, so leaving and coming back the same day finds the same watch. Not in Orsinium or in the forts' own towns.
    public partial class TownSoldiers : MonoBehaviour
    {
        public static bool Enabled = true;
        public static TownSoldiers Instance { get; private set; }
        public readonly List<FortSoldier> Street = new List<FortSoldier>(), Inside = new List<FortSoldier>();
        DaggerfallLocation streetTown;   // the city whose streets have been manned
        Component hall;                   // the interior or castle that has been manned (DaggerfallInterior / DaggerfallDungeon)
        public FortSoldier Marshal { get; private set; }   // 0.21.0: the palace's Marshal (Marshals below), when in one
        float nextCheck;

        internal static void Init()
        {
            Instance = new GameObject("Forts town soldiers").AddComponent<TownSoldiers>();
            DontDestroyOnLoad(Instance.gameObject);
        }

        // Polled: covers travel, streaming, interior transitions and loads alike, whatever their event order.
        void Update()
        {
            if (Time.realtimeSinceStartup < nextCheck || !GameManager.HasInstance || !GameManager.Instance.IsPlayingGame()) return;
            nextCheck = Time.realtimeSinceStartup + 1.5f;
            if (FortMod.Instance == null || FortMod.Instance.Loading) return;
            var enterExit = GameManager.Instance.PlayerEnterExit;
            if (!Enabled) { Clear(Street); streetTown = null; }
            // Palaces and castles always get their Marshal; the soldiers follow the setting.
            if (enterExit.IsPlayerInsideBuilding) ManInterior(enterExit, enterExit.Interior);
            else if (enterExit.IsPlayerInsideDungeonCastle) ManInterior(enterExit, enterExit.Dungeon);
            if (hall != null) HallTeam(hall is DaggerfallDungeon);
            else
            {
                if (hall != null) LeaveHall();
                if (Enabled && !enterExit.IsPlayerInside) ManStreets();
            }
        }

        static void Clear(List<FortSoldier> list)
        {
            foreach (var s in list) if (s != null) Destroy(s.gameObject);
            list.Clear();
        }

        static bool Eligible(DFLocation location)
        {
            return location.Loaded && location.MapTableData.LocationType == DFRegion.LocationTypes.TownCity && location.RegionName != "Orsinium Area" &&
                !FortMod.IsFortLocation(FortMod.FortKey(location.Exterior.RecordElement.Header.LocationId));
        }
        static int DaySeed(int key)
        {
            var now = DaggerfallUnity.Instance.WorldTime.Now;
            return unchecked(key * 486187739 + now.DayOfYear * 7919 + now.Year * 31);
        }
        static IEnumerable<int> Guilds(DFLocation location)
        {
            var halls = location.Exterior.Buildings.Where(b => b.BuildingType == DFLocation.BuildingTypes.GuildHall).Select(b => (int)b.FactionId).ToList();
            if (halls.Contains(MagesGuild.FactionId)) yield return FortSoldierRegistry.MagesId;
            if (halls.Contains(FightersGuild.FactionId)) yield return FortSoldierRegistry.FightersId;
        }
        public static int StreetCount(DFLocation location)
        {
            int blocks = location.Exterior.ExteriorData.Width * location.Exterior.ExteriorData.Height;
            return Mathf.Clamp(2 + blocks / 6, 3, 10);
        }

        // --- Streets ------------------------------------------------------------------------------------------------------------
        DaggerfallLocation seenTown;
        void ManStreets()
        {
            var world = GameManager.Instance.StreamingWorld;
            var town = world.CurrentPlayerLocationObject;
            if (town == streetTown && Street.Any(s => s != null)) return;
            if (town != streetTown) { Clear(Street); streetTown = null; }
            if (town == null || !GameManager.Instance.PlayerGPS.IsPlayerInLocationRect || !Eligible(town.Summary.LegacyLocation)) return;
            // 0.23.1 fix: a town met this frame (fast travel) has a CityNavigation whose Start has not yet peered it to its location,
            // and every navigation call throws; wait a frame (Unity runs new components' Start before the next Updates).
            if (town != seenTown) { seenTown = town; return; }
            var nav = town.GetComponent<CityNavigation>(); if (nav == null) return;
            var location = town.Summary.LegacyLocation;
            streetTown = town;
            var rng = new System.Random(DaySeed(location.MapTableData.MapId));
            int regional = FortSoldierRegistry.ForRegion(location.RegionName);
            var kinds = Enumerable.Repeat(regional, StreetCount(location)).ToList();   // 1.0.7 (owner): no archers in street patrols
            var guilds = Guilds(location).ToList();
            if (guilds.Count > 0 && location.Exterior.ExteriorData.Width * location.Exterior.ExteriorData.Height >= 16)
            {
                int roll = rng.Next(10), extra = roll < 4 ? 0 : roll < 8 ? 1 : 2;   // owner: two at most
                for (int i = 0; i < extra; i++) kinds.Add(guilds[rng.Next(guilds.Count)]);
            }
            int width = location.Exterior.ExteriorData.Width * 64, height = location.Exterior.ExteriorData.Height * 64;   // navgrid tiles
            var centre = new DFPosition(width / 2, height / 2);
            foreach (int kind in kinds)
            {
                DFPosition tile;
                if (!nav.GetRandomSpawnPosition(centre, out tile, Mathf.Max(width, height) / 2, 40)) continue;
                Vector3 at = nav.WorldToScenePosition(nav.NavGridToWorldPosition(tile));
                var soldier = Spawn(kind, at, town.transform);
                if (soldier == null) continue;
                soldier.Radius = 14;
                soldier.Roam = () =>
                {
                    DFPosition here = nav.WorldToNavGridPosition(nav.SceneToWorldPosition(soldier.transform.position)), next;
                    if (!nav.GetRandomSpawnPosition(here, out next, 10, 12)) return null;
                    return nav.WorldToScenePosition(nav.NavGridToWorldPosition(next));
                };
                Street.Add(soldier);
            }
            Debug.Log("[Forts] Town soldiers: " + Street.Count + " on the streets of " + location.Name + " (" + location.RegionName + ")");
        }

        // --- Palaces, castles and guild halls -------------------------------------------------------------------------------------
        void LeaveHall()
        {
            hallTeam = null;
            Clear(Inside); hall = null;
            if (Marshal != null) Destroy(Marshal.gameObject);
            Marshal = null;
            if (BountyWarden != null) Destroy(BountyWarden.gameObject);
            BountyWarden = null;
        }
        void ManInterior(PlayerEnterExit enterExit, Component place)
        {
            if (place == null || place == hall) return;
            LeaveHall(); hall = place;
            var location = GameManager.Instance.PlayerGPS.CurrentLocation;
            if (!location.Loaded || location.RegionName == "Orsinium Area") return;
            // 1.0.8 (owner: Fort Qorad's guild had no warden): a fort town's own buildings get no soldiers or Marshal, but its Fighters
            // Guild (an RMB building DFU may type as a Temple, faction 41) still has its Bounty Warden.
            bool fortTown = FortMod.IsFortLocation(FortMod.FortKey(location.Exterior.RecordElement.Header.LocationId));
            bool castle = place is DaggerfallDungeon;
            var building = enterExit.BuildingDiscoveryData;
            int key = castle ? 0 : building.buildingKey;
            bool palace = !fortTown && (castle || enterExit.BuildingType == DFLocation.BuildingTypes.Palace);
            bool city = !fortTown && location.MapTableData.LocationType == DFRegion.LocationTypes.TownCity;
            var rng = new System.Random(DaySeed(location.MapTableData.MapId * 31 + key));
            int kind = 0, count = 0;
            if (Enabled && city && palace) { kind = FortSoldierRegistry.ForRegion(location.RegionName); count = 2 + rng.Next(2); }
            else if (Enabled && city && !castle && enterExit.BuildingType == DFLocation.BuildingTypes.GuildHall &&
                (building.factionID == MagesGuild.FactionId || building.factionID == FightersGuild.FactionId) && rng.Next(100) < 50)   // owner: a chance of one or two
            {
                kind = building.factionID == MagesGuild.FactionId ? FortSoldierRegistry.MagesId : FortSoldierRegistry.FightersId;
                count = 1 + rng.Next(2);
            }
            // 1.0.7 (owner): every Fighters Guild hall has its Bounty Warden (FortBounty.cs), whatever the soldiers setting.
            bool fighters = !castle && building.factionID == FightersGuild.FactionId;
            if (!palace && !fighters && count == 0) return;
            Vector3 player = GameManager.Instance.PlayerObject.transform.position;
            var spots = Spots(place, player, rng, castle);
            if (palace) ManMarshal(location, castle, key, place.transform, spots, player);
            if (fighters) ManBountyWarden(location, key, place.transform, spots, player);
            foreach (var p in spots)
            {
                if (Inside.Count >= count) break;
                if (Inside.Any(s => Vector3.Distance(s.Home, p) < 2.5f) || (Marshal != null && Vector3.Distance(Marshal.Home, p) < 2.5f) ||
                    (BountyWarden != null && Vector3.Distance(BountyWarden.Home, p) < 2.5f)) continue;
                var soldier = Spawn(kind, p, place.transform);
                if (soldier == null) continue;
                soldier.Radius = 2.5f;
                Inside.Add(soldier);
            }
            HallTeam(castle);
            Debug.Log("[Forts] Town soldiers: " + Inside.Count + " in " + (castle ? "castle" : enterExit.BuildingType.ToString()) + " of " + location.Name + (Marshal != null ? ", with its Marshal" : ""));
        }
        static string lastBlocker;   // diagnostics: what last stood in the way of a spot
        internal static int LastSpotCount;
        // Standing room: rest and quest markers in a building, editor flats in a castle (its guard posts, quest spots), then open
        // floor with head room; never within 3 m of the player (the door he came in by). Nearest first.
        static List<Vector3> Spots(Component place, Vector3 player, System.Random rng, bool castle)
        {
            var raw = new List<Vector3>();
            var interior = place as DaggerfallInterior;
            if (interior != null)
                raw.AddRange(interior.FindMarkers(DaggerfallInterior.InteriorMarkerTypes.Treasure).Concat(interior.FindMarkers(DaggerfallInterior.InteriorMarkerTypes.Rest)));
            else raw.AddRange(place.GetComponentsInChildren<DaggerfallBillboard>(true).Where(b => b.Summary.FlatType == FlatTypes.Editor).Select(b => b.transform.position)
                .Where(p => Vector3.Distance(p, player) < 25));
            var renderers = place.GetComponentsInChildren<Renderer>();
            if (renderers.Length > 0)
            {
                // A capital's gatehouse (a building palace with no markers) or a sparse castle hall: open floor. 1.0.7 fix (owner: the
                // Bounty Warden only once): a building's samples spread evenly over it - clamping player +-1000 m to its bounds put
                // nearly all on the bounds' edges, and a Fighters Guild hall (two markers) was left with one spot or none.
                var b = renderers[0].bounds; foreach (var r in renderers) b.Encapsulate(r.bounds);
                if (castle) b = new Bounds(player, new Vector3(28, 0, 28));
                for (int i = 0; i < 160; i++)
                    raw.Add(new Vector3(Mathf.Lerp(b.min.x, b.max.x, (float)rng.NextDouble()), player.y + 1.5f, Mathf.Lerp(b.min.z, b.max.z, (float)rng.NextDouble())));
            }
            var spots = new List<Vector3>(); int noFloor = 0, near = 0, blocked = 0;
            foreach (var p in raw)
            {
                RaycastHit hit;   // markers can sit above the floor (on a bed or a table): stand on the floor beneath
                if (!Physics.Raycast(p + Vector3.up * 0.3f, Vector3.down, out hit, 4, ~0, QueryTriggerInteraction.Ignore) || hit.normal.y < 0.9f) { noFloor++; continue; }
                Vector3 f = hit.point;
                if (castle && !InCastleBlock((DaggerfallDungeon)place, f)) continue;   // 1.0.2 (owner): not in the castle's dungeon
                if (Vector3.Distance(f, player) < 3 || Mathf.Abs(f.y - (player.y - 0.9f)) > 6) { near++; continue; }
                Collider blocker = Physics.OverlapCapsule(f + Vector3.up * 0.45f, f + Vector3.up * 1.7f, 0.35f, ~0, QueryTriggerInteraction.Ignore).FirstOrDefault();
                if (blocker != null) { blocked++; lastBlocker = blocker.name; continue; }
                spots.Add(f);
            }
            LastSpotCount = spots.Count;
            if (spots.Count < 3) Debug.Log("[Forts] Hall spots: " + spots.Count + " of " + raw.Count + " (no floor " + noFloor + ", near/far " + near + ", blocked " + blocked + " last by '" + lastBlocker + "') at " + player);
            return spots.OrderBy(p => Vector3.Distance(p, player) + (float)rng.NextDouble()).ToList();
        }

        // 1.0.2 (owner playtest): turned hostile, the hall's soldiers fight beside its own guards, not against them. Looked for on every
        // check while in the hall: a castle's guards may not be up yet when its soldiers are placed.
        MobileTeams? hallTeam;
        void HallTeam(bool castle)
        {
            if (hall == null) { hallTeam = null; return; }
            if (!hallTeam.HasValue)
            {
                var guards = hall.GetComponentsInChildren<DaggerfallEntityBehaviour>().Where(b => b.EntityType == EntityTypes.EnemyClass && b.Entity != null &&
                    b.GetComponent<FortSoldier>() == null && b.GetComponent<EnemyMotor>() != null && (!castle || InCastleBlock((DaggerfallDungeon)hall, b.transform.position))).ToList();
                var guard = guards.FirstOrDefault(b => !b.GetComponent<EnemyMotor>().IsHostile) ?? guards.FirstOrDefault();   // already roused by a crime: still the guard
                if (guard == null) return;
                hallTeam = guard.Entity.Team;
            }
            foreach (var s in Inside.Concat(new[] { Marshal, BountyWarden })) if (s != null) s.HostileTeam = hallTeam.Value;
        }
        internal static bool InCastleBlock(DaggerfallDungeon dungeon, Vector3 at)
        {
            int i = dungeon.GetPlayerBlockIndex(at); DFLocation.DungeonBlock block;
            return i >= 0 && dungeon.GetBlockData(i, out block) && block.CastleBlock;
        }
        static FortSoldier Spawn(int kind, Vector3 feet, Transform parent)
        {
            FortSoldierRegistry.Register(kind);
            var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, parent.InverseTransformPoint(feet) + Vector3.up,
                FortSoldierRegistry.IsFemale(kind) ? MobileGender.Female : MobileGender.Male, parent, MobileReactions.Passive);
            if (go == null) return null;
            go.transform.position = feet + Vector3.up;   // world placement, whatever the parent's scale or rotation
            var soldier = go.AddComponent<FortSoldier>();
            soldier.Init(feet + Vector3.up * 0.9f);
            return soldier;
        }
    }
}
