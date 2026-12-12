using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Utility.AssetInjection;

namespace FortsOfDaggerfall
{
    // "fortleaders" mode (0.20.0): bandit leaders, orc warchiefs and the male prisoners - their sprites in both sets, the prisoner
    // gender setting, then a bandit fort and an orc fort: the lord's post, name, strength and side, the live sprite switch, its
    // death (loot, the fort is clear) and the scattered garrison on the next visit.
    public static partial class FortSelfTest
    {
        static bool leaderMode;
        static void CheckRaiderTeams(FortLevel fort)
        {
            var leader = fort.Leader == null ? null : fort.Leader.GetComponent<DaggerfallEntityBehaviour>().Entity;
            var garrison = fort.GetComponentsInChildren<DaggerfallEntityBehaviour>(true).Where(e =>
                e.name.StartsWith(fort.name + " ballista crew") || e.name.StartsWith(fort.name + " inhabitant") && e.Entity is EnemyEntity &&
                fort.Plan.Enemies.Any(post => (int)post.Type == ((EnemyEntity)e.Entity).MobileEnemy.ID)).ToArray();
            Check(leader != null && garrison.Length > 0 && garrison.All(e => e.Entity != null && e.Entity.Team == leader.Team),
                fort.name + ": the lord and all " + garrison.Length + " garrison members share a team for Enemy Infighting");
        }
        static IEnumerator ExerciseLeaders(FortMod host)
        {
            var gm = GameManager.Instance;
            // Sprites: every new kind has its walk, attack, hurt and idle records and a corpse, in HD and vanilla.
            var kinds = FortLeaders.Bandits.Concat(FortLeaders.Warchiefs).Select(l => l.Id).Concat(FortSoldierRegistry.MalePrisonerKinds)
                .Concat(FortSoldierRegistry.HammerfellLordIds).Concat(FortSoldierRegistry.HammerfellLadyIds).ToArray();
            int missing = 0;
            foreach (int id in kinds)
                foreach (bool vanilla in new[] { false, true })
                {
                    FortSoldierRegistry.SetSprites(vanilla);
                    int archive = FortSoldierRegistry.ArchiveOf(id); Texture2D tex;
                    foreach (int record in new[] { 0, 5, 10, 15 })
                        if (!TextureReplacement.TryImportTexture(archive, record, 0, out tex)) { missing++; Debug.Log("[Forts] missing texture " + archive + "_" + record); }
                    if (!TextureReplacement.TryImportTexture(archive + 1, 0, 0, out tex)) missing++;
                    var look = FortLeaders.Look(id);
                    if (look != null && look.Style != LeaderStyle.Melee && look.Style != LeaderStyle.Warchief && !TextureReplacement.TryImportTexture(archive, 20, 0, out tex)) missing++;
                }
            FortSoldierRegistry.SetSprites(true);
            Check(missing == 0, "leaders, warchiefs and male prisoners: every record set and corpse exists in HD and vanilla (" + kinds.Length + " kinds, missing " + missing + ")");
            var bow = FortSoldierRegistry.Register(1252); var mage = FortSoldierRegistry.Register(1259); var orcDef = FortSoldierRegistry.Register(1538);
            Check(bow.HasRangedAttack1 && !bow.CastsMagic && mage.CastsMagic && mage.HasSpellAnimation && (orcDef.ID & 128) == 0 &&
                FortSoldierRegistry.IsFemale(1252) && !FortSoldierRegistry.IsFemale(1259) && FortSoldierRegistry.IsFemale(1540),
                "registry: the khajiit raider shoots a bow, the Altmer scholar casts, warchiefs are monsters; genders as modelled");

            // Prisoner gender setting.
            var rng = new System.Random(7); int saved = FortPrisoners.Gender; var counts = new int[3];
            for (int g = 0; g < 3; g++) { FortPrisoners.Gender = g; for (int i = 0; i < 300; i++) if (FortPrisoners.IsMale(FortPrisoners.RollLook(rng))) counts[g]++; }
            FortPrisoners.Gender = saved;
            Check(counts[0] == 300 && counts[2] == 0 && counts[1] > 100 && counts[1] < 200, "prisoner setting: men only / both / women only (" + counts[0] + ", " + counts[1] + ", " + counts[2] + " men of 300)");
            // Rewarded prisoners stay at their inn only with the setting (and only those who went to an inn).
            bool stay = FortPrisoners.StayAfterReward;
            var thanked = new FortPrisoner { State = FortPrisoner.Rewarded, BuildingKey = 5, Inn = "The Test Inn" };
            var ownWay = new FortPrisoner { State = FortPrisoner.Rewarded };
            FortPrisoners.StayAfterReward = false; bool off = FortPrisoners.WaitsAtInn(thanked);
            FortPrisoners.StayAfterReward = true; bool on = FortPrisoners.WaitsAtInn(thanked), home = FortPrisoners.WaitsAtInn(ownWay);
            FortPrisoners.StayAfterReward = stay;
            var greeting = FortPrisoners.Greeting();
            Check(!off && on && !home && FortPrisoners.WaitsAtInn(new FortPrisoner { State = FortPrisoner.AtInn }) &&
                greeting[0] == "\"Good to see you, " + gm.PlayerEntity.Name + "!" && greeting[1] == "Thank you again for saving me.\"",
                "stay-after-reward setting: a thanked prisoner keeps waiting at the inn only when it is on, and greets you (" + string.Join(" ", greeting) + ")");
            string pname = FortPrisoners.NameFor(1271);
            Check(!string.IsNullOrEmpty(pname), "a male khajiit prisoner gets a khajiit name (" + pname + ")");

            // The forts.
            bool bandit = false, orc = false; int lords = 0, raiderForts = 0;
            for (int id = FortMod.LocationId; id <= 62090 && !(bandit && orc); id++)
            {
                DFLocation location;
                if (!host.Find(out location, id) || !location.HasDungeon) continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id); if (fort == null) continue;
                var look = fort.LeaderLook; if (look == null) continue;
                raiderForts++; if (fort.Leader != null) lords++;
                bool orcs = look.Style == LeaderStyle.Warchief;
                if (orcs ? orc : bandit) continue;
                if (orcs) orc = true; else bandit = true;
                var leader = fort.Leader;
                Check(leader != null, location.Name + ": the " + (orcs ? "warchief" : "bandit leader") + " is there");
                if (leader == null) continue;
                var entity = (EnemyEntity)leader.GetComponent<DaggerfallEntityBehaviour>().Entity;
                var enemy = leader.GetComponent<DaggerfallEnemy>();
                Vector3 local = fort.transform.InverseTransformPoint(leader.transform.position);
                if (orcs && !float.IsNaN(fort.OrcThronePost.x))
                    Check(fort.OrcThroneObject != null && Vector3.Distance(local, fort.OrcThronePost + Vector3.up) < 1.5f,
                        location.Name + ": " + leader.Title + " holds court before the orc throne in the keep's hall (" + local + ")");
                else Check(Mathf.Abs(local.y - fort.KeepTop.y - 1f) < 0.8f && Vector3.Distance(local, fort.LeaderPost + Vector3.up) < 1.5f,
                    location.Name + ": " + leader.Title + " stands on top of the keep (" + local + ", top storey " + fort.KeepTop.y + ")");
                if (orcs && fort.OrcThroneObject != null)
                {
                    Vector3 t = fort.OrcThroneObject.transform.position + fort.transform.rotation * new Vector3(0, 1.7f, -5.5f);
                    yield return Look(t, YawTo(t, fort.OrcThroneObject.transform.position), 8, "leader-orc-throne");
                }
                int player = gm.PlayerEntity.Level;
                Check(entity.Level >= player + 2 && entity.MaxHealth >= 70 && entity.CurrentHealth == entity.MaxHealth && entity.Team == (orcs ? MobileTeams.Orcs : MobileTeams.Criminals),
                    location.Name + ": level " + entity.Level + " (player " + player + "), health " + entity.MaxHealth + ", on the garrison's side");
                CheckRaiderTeams(fort);
                Check(leader.Title.EndsWith(orcs ? FortLeaders.WarchiefName : FortLeaders.BanditName) && (!orcs || leader.Title.StartsWith("Warchief ")), location.Name + ": named " + leader.Title);
                // Live HD/vanilla switch.
                int before = enemy.MobileUnit.Enemy.MaleTexture; FortSoldierRegistry.SetSprites(false); int hd = enemy.MobileUnit.Enemy.MaleTexture; FortSoldierRegistry.SetSprites(true);
                Check(hd == before - 2 && enemy.MobileUnit.Enemy.MaleTexture == before, location.Name + ": the lord switches between vanilla (" + before + ") and HD (" + hd + ") sprites");
                // A look at it.
                Vector3 at = leader.transform.position; Vector3 back = fort.transform.position - at; back.y = 0; back = back.sqrMagnitude > 0.01f ? back.normalized : -fort.transform.forward;
                FortMod.Warp(at + back * 3.5f, 0);
                Vector3 to = at + Vector3.up * 0.4f - gm.MainCamera.transform.position;
                Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                yield return new WaitForSecondsRealtime(.8f); yield return new WaitForEndOfFrame(); Shot(orcs ? "leader-warchief" : "leader-bandit");
                // Its death: loot, the fort is clear.
                var state = host.Population(id);
                at = leader.transform.position;
                entity.SetHealth(0);
                yield return new WaitForSecondsRealtime(1.5f);
                var corpse = Object.FindObjectsOfType<DaggerfallLoot>().Where(l => (l.transform.position - at).sqrMagnitude < 16).OrderBy(l => (l.transform.position - at).sqrMagnitude).FirstOrDefault();
                int items = corpse == null ? 0 : corpse.Items.Count;
                bool gold = corpse != null && Enumerable.Range(0, items).Any(i => corpse.Items.GetItem(i).IsOfTemplate(DaggerfallWorkshop.Game.Items.ItemGroups.Currency, (int)DaggerfallWorkshop.Game.Items.Currency.Gold_pieces));
                Check(state.LeaderSlain && items >= 3 && gold, location.Name + ": the fallen lord leaves gold and good items (" + items + " items) and the fort is clear");
                yield return new WaitForEndOfFrame(); Shot(orcs ? "leader-warchief-dead" : "leader-bandit-dead");
                // Away and back: the garrison has scattered (prisoners stay).
                int other = id == FortMod.LocationId ? FortMod.LocationId + 1 : FortMod.LocationId;
                if (host.Travel(other).StartsWith("Travelling to")) yield return Wait(host);
                if (host.Travel(id).StartsWith("Travelling to")) yield return Wait(host);
                fort = host.GetLevel(id);
                int raiders = fort == null ? -1 : fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e =>
                {
                    var en = e.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity;
                    return en != null && !FortSoldierRegistry.IsSoldier(en.MobileEnemy.ID) && fort.Plan.Enemies.Any(p => (int)p.Type == en.MobileEnemy.ID);
                });
                Check(fort != null && fort.Disbanded > 0 && raiders == 0 && fort.Leader == null, location.Name + ": on the next visit the garrison is gone (" + (fort == null ? 0 : fort.Disbanded) + " scattered, " + raiders + " left)");
            }
            Check(bandit && orc, "found a bandit fort and an orc fort");

            // 0.20.0: Hammerfell town forts field Hammerfell's own nobles, with Redguard names.
            bool hammerTown = false;
            for (int id = FortMod.LocationId; id <= 62090 && !hammerTown; id++)
            {
                DFLocation location;
                if (!host.Find(out location, id) || location.HasDungeon) continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id);
                if (fort == null || !fort.Plan.Town || string.IsNullOrEmpty(fort.Plan.DesertPalette) || fort.Plan.Special == "MagesRetreat" || fort.Plan.Special == "FightersRetreat") continue;
                var noble = fort.GetComponentInChildren<FortNoble>(); if (noble == null) continue;
                hammerTown = true;
                int kind = noble.Soldier.Kind;
                bool lady = FortSoldierRegistry.HammerfellLadyIds.Contains(kind), lord = FortSoldierRegistry.HammerfellLordIds.Contains(kind);
                Check((lady || lord) && noble.Title.StartsWith(lady ? "Lady " : "Lord ") && noble.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.MaleTexture == FortSoldierRegistry.ArchiveOf(kind),
                    location.Name + ": a Hammerfell noble holds the court (" + noble.Title + ", kind " + kind + ")");
                Vector3 at = noble.transform.position; Vector3 back = fort.transform.position - at; back.y = 0; back = back.sqrMagnitude > 0.01f ? back.normalized : -fort.transform.forward;
                FortMod.Warp(at + back * 3f, 0); Vector3 to = at + Vector3.up * 0.3f - gm.MainCamera.transform.position;
                Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                yield return new WaitForSecondsRealtime(.8f); yield return new WaitForEndOfFrame(); Shot("noble-hammerfell");
            }
            Check(hammerTown, "found a Hammerfell town fort with a noble");

            // Save gap fix: a guild noble keeps its raised level after the fort is left and restored.
            for (int id = FortMod.LocationId; id <= 62090; id++)
            {
                DFLocation location;
                if (!host.Find(out location, id) || location.HasDungeon) continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id);
                if (fort == null || fort.Plan.Special != "MagesRetreat") continue;
                var noble = fort.GetComponentInChildren<FortNoble>(); if (noble == null) break;
                int first = noble.GetComponent<DaggerfallEntityBehaviour>().Entity.Level;
                int other = id == FortMod.LocationId ? FortMod.LocationId + 1 : FortMod.LocationId;
                if (host.Travel(other).StartsWith("Travelling to")) yield return Wait(host);
                if (host.Travel(id).StartsWith("Travelling to")) yield return Wait(host);
                fort = host.GetLevel(id); noble = fort == null ? null : fort.GetComponentInChildren<FortNoble>();
                int again = noble == null ? -1 : noble.GetComponent<DaggerfallEntityBehaviour>().Entity.Level;
                Check(first >= gm.PlayerEntity.Level + 6 && again == first, location.Name + ": the Master Wizard keeps level " + first + " after the fort is restored (" + again + ")");
                break;
            }
            Check(lords == raiderForts, "every raider fort visited has its lord (" + lords + "/" + raiderForts + ")");
        }
    }
}
