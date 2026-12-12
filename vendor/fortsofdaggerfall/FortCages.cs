using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // Occupied cages (0.26.0, owner design).
    // - A friendly fort's keep cage may hold a captive (Cages/TownCageChance, 50%): a human bandit (TownCageBandit, 50%) or a monster.
    //   Both are peaceful while caged. Opened, they walk out first. The monster then fights everyone: the player, the soldiers, the
    //   noble and any other creature. The bandit thanks the player, names an enemy fort not yet found (in this region if one is left,
    //   else anywhere) and marks it on the map, and slips away once the player has left.
    // - Any fort may have a large courtyard cage (BeastCageChance), loosed the same way. 1.0.5 (owner): one to three grizzly bears
    //   (High Rock) or sabretooth tigers (Hammerfell), rarely a single nymph; with Daggerfall Enemy Expansion, ogres and minotaurs too.
    // - In a friendly fort, a soldier on the cage's level who sees the player open an occupied cage counts it a crime and turns hostile.
    public static class FortCages
    {
        public static int TownChance = 50, BanditChance = 50, BeastChance = 20;
        public const int DeeMinotaur = 269, DeeOgre = 282;
        public const float BeastCageHeight = 4.2f;
        // Creatures that fit a keep's hanging cage (1.4 m across).
        static readonly MobileTypes[] Weak = { MobileTypes.Rat, MobileTypes.Orc };
        static readonly MobileTypes[] Strong = { MobileTypes.OrcSergeant, MobileTypes.OrcShaman, MobileTypes.Wereboar, MobileTypes.Werewolf };
        internal static MobileTypes Monster(System.Random rng)
        {
            var pool = GameManager.Instance.PlayerEntity.Level < 5 ? Weak : Weak.Concat(Strong).ToArray();
            return pool[rng.Next(pool.Length)];
        }
        internal static bool HasBeast(int id) { return FortDeck.Mix("BeastCage", id) % 100 < BeastChance; }
        public const int NymphPercent = 8;
        // DFU spawns (and restores) an enemy from GameObjectHelper.EnemyDict and silently leaves it without an entity or sprite when its
        // kind is missing; DEE's kinds can be absent from it.
        internal static void Ensure(int id)
        {
            if (GameObjectHelper.EnemyDict.ContainsKey(id)) return;
            var definition = EnemyBasics.Enemies.FirstOrDefault(e => e.ID == id);
            if (definition.ID == id) GameObjectHelper.EnemyDict[id] = definition;
        }
        // Owner: the big cage holds one nymph (rare, any province), or one to three of the province's beast (grizzly bears in High Rock,
        // sabretooth tigers in Hammerfell), or with DEE as often one to three ogres and minotaurs.
        internal static int[] BeastKinds(int fort)
        {
            var rng = new System.Random(fort * 7 + 1);
            if (rng.Next(100) < NymphPercent) return new[] { (int)MobileTypes.Nymph };
            bool dee = FortLevel.DeeBeasts && rng.Next(2) == 0;
            int animal = FortSoldierRegistry.HammerfellRegions.Contains(FortMod.SiteRegion(fort)) ? (int)MobileTypes.SabertoothTiger : (int)MobileTypes.GrizzlyBear;
            return Enumerable.Range(0, 1 + rng.Next(3)).Select(i => dee ? (rng.Next(2) == 0 ? DeeOgre : DeeMinotaur) : animal).ToArray();
        }
        internal static string Kind(int id) { return id == DeeOgre ? "ogre" : id == DeeMinotaur ? "minotaur" : TextManager.Instance.GetLocalizedEnemyName(id).ToLower(); }

        // An enemy fort the player has not found: in this region first, else any. Marks it on the map; null when every one is known.
        internal static string RevealEnemyFort(string region, Vector2Int from, out string where)
        {
            var gps = GameManager.Instance.PlayerGPS; where = null;
            var hidden = FortQuests.Facts.Values.Where(f => f.Enemy && FortConquest.Holder(f.Id) == null && !gps.HasDiscoveredLocation(FortMod.SiteMapId(f.Id)))
                .Select(f => f.Id).ToList();
            var near = hidden.Where(id => FortMod.SiteRegion(id) == region).ToList();
            var pool = near.Count > 0 ? near : hidden;
            DFLocation location;
            if (pool.Count == 0 || !FortMod.Instance.Find(out location, pool[Random.Range(0, pool.Count)])) return null;
            gps.DiscoverLocation(location.RegionName, location.Name);
            int map = location.MapTableData.MapId & 0x000fffff;
            where = string.Format("{0}, in {1}", Of(Direction(map % 1000 - from.x, map / 1000 - from.y), "here"), location.RegionName);
            return location.Name;
        }
        // Map rows run south: a larger y is further south.
        // "north of here", or "close by" (same map tile); place other than "here": "close to <place>".
        internal static string Of(string direction, string place)
        {
            if (direction != "close by") return direction + " of " + place;
            return place == "here" ? "close by" : "close to " + place;
        }
        internal static string Direction(int dx, int dy)
        {
            if (dx == 0 && dy == 0) return "close by";
            string[] names = { "east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east" };
            float angle = Mathf.Atan2(-dy, dx) * Mathf.Rad2Deg;
            return names[Mathf.RoundToInt((angle + 360) % 360 / 45) % 8];
        }
    }

    public partial class FortLevel
    {
        // The occupied keep cage (null if none) and the DEE beast's courtyard cage (null if this fort has none).
        public CageSpot TownCage { get; private set; }
        public CageSpot BeastCage { get; private set; }
        internal static bool DeeBeasts { get { return Enabled(DeeGuid) && EnemyBasics.Enemies.Any(e => e.ID == FortCages.DeeOgre) && EnemyBasics.Enemies.Any(e => e.ID == FortCages.DeeMinotaur); } }
        internal bool Friendly { get { return Plan.Town || FortConquest.Settled(this) != null; } }

        // Build: the beast's large cage in the open courtyard, after the gimmicks so it keeps clear of them.
        void BeastCageIn()
        {
            if (Plan.Special == "Karen" || Plan.Special == "Bodius" || !FortCages.HasBeast(LocationId)) return;
            FortCages.Ensure(FortCages.DeeOgre); FortCages.Ensure(FortCages.DeeMinotaur);   // before Populate restores a saved beast
            var rng = new System.Random(LocationId * 41 + 3);
            var taken = CageSpots.Select(c => c.Floor).Concat(CaptiveCage != null ? new[] { CaptiveCage.Floor } : new Vector3[0]).ToList();
            System.Func<float, List<Vector3>> free = clear => YardSpots(clear, 1.2f).Where(s => (s - Courtyard).sqrMagnitude > 64 && taken.All(c => (s - c).sqrMagnitude > 64)).ToList();
            var spots = free(4.4f); if (spots.Count == 0) spots = free(3.9f);   // 3.9 m still clears the cage's corners (2.4 x 3.0 m)
            if (spots.Count == 0) { Debug.Log("[Forts] " + Plan.Source + ": no yard ground for the beast cage"); return; }
            Cage(41, spots[rng.Next(spots.Count)], 2.4f, 3.0f, FortCages.BeastCageHeight);
            Debug.Log("[Forts] " + Plan.Source + ": beast cage (" + string.Join(", ", FortCages.BeastKinds(LocationId).Select(FortCages.Kind).ToArray()) + "; " + spots.Count + " yard spots)");
            BeastCage = CageSpots[CageSpots.Count - 1]; CageSpots.RemoveAt(CageSpots.Count - 1);   // never a prisoner's cage
        }

        // Without DEE its ogres and minotaurs cannot be rebuilt (no definition): forget them, saved and restored alike. With DEE back the
        // cage rolls new ones. 1.0.5: bears, tigers and nymphs are vanilla and stay (the save names each beast's kind).
        internal void DropBeasts(FortPopulation state)
        {
            if (state.Beasts == null && state.Beast == 0) return;
            var all = new HashSet<ulong>(state.Beasts ?? new[] { state.Beast });
            var ids = new HashSet<ulong>(state.Enemies == null ? all : state.Enemies.Where(e => all.Contains(e.loadID) &&
                (e.careerIndex == FortCages.DeeOgre || e.careerIndex == FortCages.DeeMinotaur)).Select(e => e.loadID));
            if (ids.Count == 0) return;
            if (state.Enemies != null) state.Enemies = state.Enemies.Where(e => !ids.Contains(e.loadID)).ToArray();
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true).Concat(FortMod.Enemies<DaggerfallEnemy>()).Distinct().Where(x => x != null && ids.Contains(x.LoadID)).ToList())
            {
                var saved = e.GetComponent<DaggerfallWorkshop.Game.Serialization.SerializableEnemy>();
                if (saved != null) DaggerfallWorkshop.Game.Serialization.SaveLoadManager.DeregisterSerializableGameObject(saved);
                e.LoadID = 0; e.gameObject.SetActive(false); Destroy(e.gameObject);
            }
            var left = all.Where(id => !ids.Contains(id)).ToArray();
            if (left.Length > 0) { state.Beasts = left; state.Beast = left[0]; }
            else { state.Beasts = null; state.Beast = 0; state.BeastLoose = false; }
            Debug.Log("[Forts] " + name + ": Daggerfall Enemy Expansion is missing; its " + ids.Count + " caged beast(s) are gone");
        }

        void LinkCages(FortPopulation state)
        {
            var watched = new List<CageSpot>();
            if (LinkTownCage(state)) watched.Add(TownCage);
            if (LinkBeast(state)) watched.Add(BeastCage);
            if (watched.Count > 0 && Friendly) { var watch = gameObject.GetComponent<FortCageWatch>() ?? gameObject.AddComponent<FortCageWatch>(); watch.Level = this; watch.Cages = watched; }
        }
        bool LinkTownCage(FortPopulation state)
        {
            if (!Plan.Town || !string.IsNullOrEmpty(Plan.Special) && Plan.Special != "MagesRetreat" && Plan.Special != "FightersRetreat") return false;
            if (!state.CageRolled)
            {
                state.CageRolled = true;
                var rng = new System.Random((int)(DaggerfallUnity.NextUID % int.MaxValue));
                var shut = CageSpots.Where(c => c.Mover != null && c.Exit != null && c.Mover.Motion.State.Value < c.OpenAt).ToList();   // lever cages one can walk out of
                if (shut.Count == 0 || rng.Next(100) >= FortCages.TownChance) return false;
                var cage = shut[rng.Next(shut.Count)];
                state.CageId = cage.Id; state.CageBandit = rng.Next(100) < FortCages.BanditChance;
                GameObject made;
                if (state.CageBandit)
                {
                    bool male = FortPrisoners.Gender == 0 || (FortPrisoners.Gender == 1 && rng.Next(2) == 0);
                    var type = new[] { MobileTypes.Rogue, MobileTypes.Thief, MobileTypes.Burglar }[rng.Next(3)];
                    made = GameObjectHelper.CreateEnemy("Caged bandit", type, cage.Places[0] + Vector3.up, male ? MobileGender.Male : MobileGender.Female, transform, MobileReactions.Passive);
                }
                else
                {
                    var type = FortCages.Monster(rng);
                    made = GameObjectHelper.CreateEnemy("Caged " + FortCages.Kind((int)type), type, cage.Places[0] + Vector3.up, parent: transform, mobileReaction: MobileReactions.Passive);
                }
                var e = made.GetComponent<DaggerfallEnemy>(); e.LoadID = state.CageOccupant = DaggerfallUnity.NextUID;
            }
            if (state.CageOccupant == 0) return false;
            TownCage = CageSpots.FirstOrDefault(c => c.Id == state.CageId);
            var occupant = GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(x => x.LoadID == state.CageOccupant);
            if (occupant == null || TownCage == null) return false;
            if (state.CageBandit && state.CageTold) { Destroy(occupant.gameObject); return false; }   // he slipped away once the player left
            if (occupant.GetComponent<FortCaged>() == null) occupant.gameObject.AddComponent<FortCaged>().Init(this, TownCage, state, false, state.CageBandit);
            return !state.CageLoose;
        }
        bool LinkBeast(FortPopulation state)
        {
            if (BeastCage == null) return false;
            if (state.Beasts == null && state.Beast != 0) state.Beasts = new[] { state.Beast };   // a 0.26.0 test save's single beast
            if (state.Beasts == null)
            {
                var kinds = FortCages.BeastKinds(LocationId);
                // Spread over the cage floor: its places, farthest apart first.
                var places = BeastCage.Places.OrderBy(p => (p - BeastCage.Floor).sqrMagnitude).ToList();
                var picked = new List<Vector3> { places[0] };
                while (picked.Count < kinds.Length && picked.Count < places.Count) picked.Add(places.Except(picked).OrderByDescending(p => picked.Min(q => (p - q).sqrMagnitude)).First());
                state.Beasts = new ulong[picked.Count];
                for (int i = 0; i < picked.Count; i++)
                {
                    var go = GameObjectHelper.CreateEnemy("Caged " + FortCages.Kind(kinds[i]), (MobileTypes)kinds[i], picked[i] + Vector3.up * 1.5f, parent: transform, mobileReaction: MobileReactions.Passive);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Beasts[i] = DaggerfallUnity.NextUID;
                }
                state.Beast = state.Beasts[0];
            }
            bool any = false;
            foreach (var beast in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => state.Beasts.Contains(x.LoadID)))
            {
                any = true;
                if (beast.GetComponent<FortCaged>() == null) beast.gameObject.AddComponent<FortCaged>().Init(this, BeastCage, state, true, false);
            }
            return any && !state.BeastLoose;
        }
    }

    // A caged occupant: still while the cage is shut; once it opens, walks out through the door, then a monster is loosed and a bandit
    // waits to thank the player.
    public class FortCaged : MonoBehaviour, IPlayerActivable
    {
        FortLevel level; FortLevel.CageSpot cage; FortPopulation state; bool beast, bandit;
        Queue<Vector3> route; float stepTime, stuck, lastLeft = float.MaxValue;
        EnemyMotor motor; CharacterController body; DaggerfallEnemy enemy; DaggerfallEntityBehaviour entity;
        bool freed;   // each beast its own: the first out must not stop the others walking
        public bool Loose { get { return beast ? freed : state.CageLoose; } private set { if (beast) { freed = value; if (value) state.BeastLoose = true; } else state.CageLoose = value; } }
        public bool Bandit { get { return bandit; } }
        public FortCaged Init(FortLevel fort, FortLevel.CageSpot spot, FortPopulation population, bool isBeast, bool isBandit)
        {
            level = fort; cage = spot; state = population; beast = isBeast; bandit = isBandit; freed = beast && state.BeastLoose;
            motor = GetComponent<EnemyMotor>(); body = GetComponent<CharacterController>(); enemy = GetComponent<DaggerfallEnemy>(); entity = GetComponent<DaggerfallEntityBehaviour>();
            if (Loose) { route = new Queue<Vector3>(); if (!bandit) Unleash(false); return this; }
            motor.enabled = false;
            // The garrison of an enemy fort leaves its caged beast alone (one team) when Enemy Infighting is on.
            if (entity.Entity != null && !level.Friendly && level.Plan.Enemies.Length > 0)
                entity.Entity.Team = level.Leader != null ? level.RaiderTeam : EnemyBasics.Enemies.First(x => x.ID == (int)level.Plan.Enemies[0].Type).Team;
            return this;
        }
        bool Open { get { return cage.Mover == null || cage.Mover.Motion.State.Value >= cage.OpenAt; } }
        void Update()
        {
            if (level == null || entity == null || entity.Entity == null || Time.deltaTime <= 0) return;
            if (entity.Entity.CurrentHealth <= 0) { enabled = false; return; }
            if (Loose && !bandit) return;   // FortLooseBeast does the fighting
            if (route == null)
            {
                if (!Open) { Stand(); return; }
                // Through the doorway, then on past the second exit point by the beast's own size.
                var exit = cage.Exit.Select(p => level.transform.TransformPoint(p)).ToList();
                exit.Add(exit[1] + (exit[1] - exit[0]).normalized * (beast ? 2.5f : 0.8f));
                route = new Queue<Vector3>(exit); stepTime = 0;
            }
            if (route.Count > 0) { Walk(); return; }
            if (!bandit) { Unleash(true); return; }
            Loose = true; Stand();
            if (!state.CageTold && Vector3.Distance(GameManager.Instance.PlayerObject.transform.position, transform.position) < 6) Thank();
        }
        void Stand()
        {
            if (enemy.MobileUnit != null) enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle);
            if (body != null && body.enabled) body.SimpleMove(Vector3.zero);
        }
        void Walk()
        {
            Vector3 to = route.Peek() - transform.position; to.y = 0; stepTime += Time.deltaTime;
            if (to.magnitude < 0.35f || stepTime > 8) { route.Dequeue(); stepTime = 0; body.enabled = true; lastLeft = float.MaxValue; return; }   // a blocked step is given up, never a stuck walk
            transform.rotation = Quaternion.LookRotation(to);
            if (enemy.MobileUnit != null) enemy.MobileUnit.ChangeEnemyState(MobileStates.Move);
            // Hemmed in by the swung door leaf or a bystander: slip through, as FortSoldier's routes do.
            float speed = beast ? 1.6f : 1.2f;
            // No headway toward the next point (stopped, or pushed along a bar or a bystander): slip through.
            float left = to.magnitude; stuck = lastLeft - left < speed * Time.deltaTime * 0.3f ? stuck + Time.deltaTime : 0; lastLeft = left;
            if (stuck > 0.6f) body.enabled = false;
            if (body.enabled) body.SimpleMove(to.normalized * speed); else transform.position += to.normalized * speed * Time.deltaTime;
        }
        void Unleash(bool fresh)
        {
            Loose = true;
            var e = (EnemyEntity)entity.Entity;
            e.Team = EnemyBasics.Enemies.First(x => x.ID == e.MobileEnemy.ID).Team;   // its own kind's team, never the garrison's
            motor.IsHostile = true; motor.enabled = true;
            if (GetComponent<FortLooseBeast>() == null) gameObject.AddComponent<FortLooseBeast>();
            if (fresh) DaggerfallUI.AddHUDText("The " + FortCages.Kind(e.MobileEnemy.ID) + " is loose!", 3);
        }
        void Thank()
        {
            state.CageTold = true;
            string where, fort = FortCages.RevealEnemyFort(level.RegionName, level.MapPixel, out where);
            var lines = new List<string> { "\"Thank you, friend! I will slip away once the coast is clear." };
            if (fort == null) lines.Add("I wish I could repay you, but I know of no hideout you have not found.\"");
            else
            {
                lines.Add(string.Format("Here is something for your trouble: {0} lies {1}.", fort, where));
                lines.Add("Its band would pay to keep that quiet. I will not tell them it was me.\"");
                lines.Add(fort + " is now marked on your map.");
                GameManager.Instance.PlayerEntity.Notebook.AddNote(string.Format("A bandit I freed from {0} told me of {1}, {2}.", level.name, fort, where));
            }
            DaggerfallUI.MessageBox(lines.ToArray());
        }
        public void Activate(RaycastHit hit)
        {
            if (!bandit || hit.distance > PlayerActivate.MobileNPCActivationDistance || entity.Entity.CurrentHealth <= 0) return;
            if (GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Steal) return;
            if (!Open) { DaggerfallUI.MessageBox(new[] { "\"Psst! Open this cage before the guards come back.\"" }); return; }
            if (!state.CageTold) { if (route != null && route.Count == 0) Thank(); return; }
            DaggerfallUI.MessageBox(new[] { "\"Go on, go. I will be gone once nobody is looking.\"" });
        }
    }

    // A loosed beast fights whatever is nearest in sight: the player, soldiers, the noble or other creatures. DFU's own targeting only
    // picks the player and its own attackers unless Enemy Infighting is on.
    public class FortLooseBeast : MonoBehaviour
    {
        EnemySenses senses; EnemyMotor motor; DaggerfallEntityBehaviour self; float next, grace = 1;
        void Start() { senses = GetComponent<EnemySenses>(); motor = GetComponent<EnemyMotor>(); self = GetComponent<DaggerfallEntityBehaviour>(); }
        void Update()
        {
            if (self == null || self.Entity == null || self.Entity.CurrentHealth <= 0 || Time.deltaTime <= 0) return;
            // EnemyMotor.Start (first run once the cage opens, the motor was off until then) resets IsHostile from the Passive spawn.
            if (grace > 0) { grace -= Time.deltaTime; motor.IsHostile = true; }
            if ((next -= Time.deltaTime) > 0) return; next = 0.5f;
            var current = senses.Target;
            // In reach of a living foe: keep at it.
            if (current != null && current.Entity != null && current.Entity.CurrentHealth > 0 && Vector3.Distance(current.transform.position, transform.position) < 4) return;
            DaggerfallEntityBehaviour best = null; float bestD = 25;
            foreach (var b in ActiveGameObjectDatabase.GetActiveEnemyBehaviours().Concat(new[] { GameManager.Instance.PlayerEntityBehaviour }))
            {
                if (b == null || b == self || b.Entity == null || b.Entity.CurrentHealth <= 0 || b.GetComponent<FortCaged>() != null && !b.GetComponent<FortCaged>().Loose || b.GetComponent<FortLooseBeast>() != null) continue;   // nor a fellow beast
                float d = Vector3.Distance(b.transform.position, transform.position);
                if (d < bestD && Sees(b)) { best = b; bestD = d; }
            }
            if (best == null || best == current) return;
            senses.Target = best; senses.SecondaryTarget = best;
            senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = best.transform.position;
            motor.GiveUpTimer = 200;
        }
        bool Sees(DaggerfallEntityBehaviour b)
        {
            RaycastHit hit; Vector3 eye = transform.position + Vector3.up * 0.6f, them = b.transform.position + Vector3.up * 0.4f;
            return !Physics.Linecast(eye, them, out hit, ~0, QueryTriggerInteraction.Ignore) || hit.collider.transform.IsChildOf(b.transform) || hit.collider.transform.IsChildOf(transform);
        }
    }

    // A friendly fort's occupied cages: a soldier on the cage's level who sees the player open one calls it a crime and turns hostile
    // (his comrades nearby join him, FortSoldier.Alert).
    public class FortCageWatch : MonoBehaviour
    {
        public FortLevel Level; public List<FortLevel.CageSpot> Cages = new List<FortLevel.CageSpot>();
        float[] last;
        void Update()
        {
            if (Level == null || Time.deltaTime <= 0) return;
            if (last == null || last.Length != Cages.Count) { last = Cages.Select(c => c.Mover.Motion.State.Target).ToArray(); return; }   // a restored state is no opening
            for (int i = 0; i < Cages.Count; i++)
            {
                float target = Cages[i].Mover.Motion.State.Target;
                if (target > last[i] + 0.01f) Opened(Cages[i]);
                last[i] = target;
            }
        }
        internal FortSoldier Witness(Vector3 cageAt)
        {
            var player = GameManager.Instance.PlayerObject.transform.position;
            foreach (var s in Level.GetComponentsInChildren<FortSoldier>())
            {
                var body = s.GetComponent<DaggerfallEntityBehaviour>();
                if (s.Peaceful || s.NobleFort != null || s.Follow != null || s.Hostile || body == null || body.Entity == null || body.Entity.CurrentHealth <= 0) continue;
                if (Mathf.Abs(s.transform.position.y - cageAt.y) > 2.2f || Vector3.Distance(s.transform.position, player) > 25) continue;   // another storey, or too far
                RaycastHit hit; Vector3 eye = s.transform.position + Vector3.up * 0.6f, them = player + Vector3.up * 0.6f;
                if (Physics.Linecast(eye, them, out hit, ~(1 << s.gameObject.layer), QueryTriggerInteraction.Ignore) && !hit.collider.transform.IsChildOf(GameManager.Instance.PlayerObject.transform)) continue;
                return s;
            }
            return null;
        }
        void Opened(FortLevel.CageSpot cage)
        {
            var at = Level.transform.TransformPoint(cage.Floor);
            if (Vector3.Distance(GameManager.Instance.PlayerObject.transform.position, at) > 6) return;   // not the player's hand
            var witness = Witness(at + Vector3.up);
            if (witness == null) return;
            var pe = GameManager.Instance.PlayerEntity;
            if (pe.CrimeCommitted == PlayerEntity.Crimes.None) pe.CrimeCommitted = PlayerEntity.Crimes.Criminal_Conspiracy;
            witness.GetComponent<EnemyMotor>().MakeEnemyHostileToAttacker(GameManager.Instance.PlayerEntityBehaviour);
            DaggerfallUI.AddHUDText("A guard saw you open the cage!", 3);
            Debug.Log("[Forts] Cage opened in sight of " + witness.name + " at " + Level.name);
        }
    }
}
