using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortcages" mode (FortCages.cs, 0.26.0): a friendly keep's gibbet holds a peaceful bandit who walks out, thanks the player and
    // marks an enemy fort; another holds a monster who walks out and turns hostile, and a soldier who sees the opening calls it a crime;
    // with DEE, an enemy fort's courtyard cage holds an ogre or minotaur who walks out and fights. Shots: FortsSelfTest/cages-*.png.
    public static partial class FortSelfTest
    {
        static bool cagesMode;
        static FortCaged Occupant(FortLevel f, bool beast)
        {
            var cage = beast ? f.BeastCage : f.TownCage;
            return cage == null ? null : f.GetComponentsInChildren<FortCaged>().FirstOrDefault(c => FromCage(f, cage, c) < 4.5f);
        }
        static float FromCage(FortLevel f, FortLevel.CageSpot cage, Component who)
        {
            Vector3 d = who.transform.position - f.transform.TransformPoint(cage.Floor); d.y = 0; return d.magnitude;
        }
        static IEnumerator ShootCage(FortLevel f, FortLevel.CageSpot cage, string shot, float back)
        {
            Vector3 at = f.transform.TransformPoint(cage.Floor), outward = (f.transform.TransformPoint(cage.Exit[1]) - f.transform.TransformPoint(cage.Exit[0])).normalized;
            Vector3 eye = at + outward * back + Vector3.up * 1.2f;
            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);   // no festival or arrival popup over the shot
            yield return Look(eye, YawTo(eye, at), 4, shot);
        }
        // 0.26.0 items 6 and 7: rumours, maps, prisoner tips; a city fort's patrol walking toward its city.
        static IEnumerator ExerciseDiscovery(FortMod host)
        {
            var gm = GameManager.Instance;
            var hidden = FortQuests.Facts.Values.Where(x => x.Enemy && !FortDiscovery.Known(x.Id)).Select(x => x.Id).ToList();
            int heardOf = hidden[0];
            Check(FortDiscovery.Heard("They say a band holds " + FortMod.SiteName(heardOf) + ", north of here.") == 1 && FortDiscovery.Known(heardOf),
                "discovery: hearing a rumour of " + FortMod.SiteName(heardOf) + " marks it");
            string region = FortMod.SiteRegion(hidden[1]);
            int before = FortMod.SiteIds.Count(id => FortMod.SiteRegion(id) == region && !FortDiscovery.Known(id));
            var map = FortMapItem.For(DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionIndex(region)); gm.PlayerEntity.Items.AddItem(map);
            map.UseItem(gm.PlayerEntity.Items); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            int after = FortMod.SiteIds.Count(id => FortMod.SiteRegion(id) == region && !FortDiscovery.Known(id));
            Check(before - after == Mathf.Min(3, before) && !gm.PlayerEntity.Items.Contains(map), "discovery: " + map.LongName + " marks " + (before - after) + " of " + before + " hidden forts and is used up");
            FortDiscovery.PrisonerTips = 100;
            var tip = FortDiscovery.PrisonerTip(new FortPrisoner { LoadId = 77, Name = "Test", RegionName = region, TownMapId = FortMod.SiteMapId(hidden[1]) });
            Check(tip != null && tip.Contains(" Fort ") || tip != null && tip.Contains("Fort"), "discovery: a thankful prisoner names a fort (" + tip + ")");

            int city = FortMod.SiteIds.First(id => FortMod.SiteAsset(id) == "newingfort.json");
            yield return Visit(host, "newingfort"); var f = host.GetLevel(city); yield return new WaitForSecondsRealtime(2f);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            Check(f != null && f.Patrols.Count == 2, "patrol: Newing Fort sends two soldiers toward its city (" + (f == null ? 0 : f.Patrols.Count) + ")");
            if (f == null || f.Patrols.Count == 0) yield break;
            var walker = f.Patrols.First(); var start = walker.transform.position;
            FortMod.Warp(f.transform.TransformPoint(f.Arrival) + Vector3.up * 30, 0);   // out of their way, the tile still streamed
            yield return new WaitForSecondsRealtime(25);
            var ground = gm.StreamingWorld.GetTerrainFromPixel(f.MapPixel.x, f.MapPixel.y).GetComponent<Terrain>();
            float above = walker.transform.position.y - (ground.transform.position.y + ground.SampleHeight(walker.transform.position));
            Check(Vector3.Distance(walker.transform.position, start) > 12 && walker.GetComponent<FortPatrol>().Leg > 0 && Mathf.Abs(above) < 2.5f,
                "patrol: a soldier walks his round (" + Vector3.Distance(walker.transform.position, start).ToString("0") + " m, leg " + walker.GetComponent<FortPatrol>().Leg + ", " + above.ToString("0.0") + " m above the ground)");
        }
        static IEnumerator ExerciseCages(FortMod host)
        {
            var gm = GameManager.Instance; gm.PlayerEntity.GodMode = true;
            // DFU's language pacification (Orcish, Giantish, ...) may calm a loosed creature: vanilla behaviour, but not under test.
            foreach (var language in new[] { DaggerfallConnect.DFCareer.Skills.Orcish, DaggerfallConnect.DFCareer.Skills.Giantish, DaggerfallConnect.DFCareer.Skills.Centaurian })
                gm.PlayerEntity.Skills.SetPermanentSkillValue(language, 0);
            FortCages.TownChance = 100; FortCages.BeastChance = 100;
            yield return ExerciseDiscovery(host);

            // A bandit in a friendly keep's gibbet.
            FortCages.BanditChance = 100;
            int hiddenBefore = FortQuests.Facts.Values.Count(x => x.Enemy && !gm.PlayerGPS.HasDiscoveredLocation(FortMod.SiteMapId(x.Id)));
            yield return Visit(host, "amberholt"); var f = Nearest(); yield return new WaitForSecondsRealtime(1.5f);
            var bandit = f == null ? null : Occupant(f, false);
            Check(bandit != null && bandit.Bandit && !bandit.GetComponent<EnemyMotor>().IsHostile && FromCage(f, f.TownCage, bandit) < 0.6f,
                "cages: Amberholt's keep gibbet holds a peaceful bandit" + (bandit == null ? "" : " (" + FromCage(f, f.TownCage, bandit).ToString("0.00") + " m from its middle)"));
            if (bandit == null) yield break;
            yield return ShootCage(f, f.TownCage, "cages-bandit-caged", 2.6f);
            var state = host.Population(f.LocationId);
            foreach (var s in f.Soldiers.Where(s => s != null)) s.transform.position = f.transform.TransformPoint(f.Courtyard) + Vector3.up;   // nobody upstairs sees this one
            Vector3 side = Vector3.Cross(Vector3.up, f.transform.TransformDirection(f.TownCage.Exit[1] - f.TownCage.Exit[0]).normalized);
            FortMod.Warp(f.transform.TransformPoint(f.TownCage.Exit[1]) + side * 1.4f + Vector3.up * 0.2f, 0);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);   // a festival popup pauses the game
            f.TownCage.Mover.Toggle(); yield return new WaitForSecondsRealtime(7);
            bool told = state.CageTold; DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            int hiddenAfter = FortQuests.Facts.Values.Count(x => x.Enemy && !gm.PlayerGPS.HasDiscoveredLocation(FortMod.SiteMapId(x.Id)));
            Check(state.CageLoose && told && FromCage(f, f.TownCage, bandit) > 0.9f && !bandit.GetComponent<EnemyMotor>().IsHostile,
                "cages: opened, the bandit walks out, stays peaceful and thanks the player (" + FromCage(f, f.TownCage, bandit).ToString("0.0") + " m out)");
            Check(hiddenAfter == hiddenBefore - 1, "cages: the bandit marks one hidden enemy fort on the map (" + hiddenBefore + " hidden, now " + hiddenAfter + ")");
            Check(gm.PlayerEntity.CrimeCommitted == PlayerEntity.Crimes.None, "cages: unseen, opening the cage is no crime");
            yield return ShootCage(f, f.TownCage, "cages-bandit-out", 3.4f);

            // A monster in another friendly keep; a soldier on the same storey watches.
            FortCages.BanditChance = 0;
            yield return Visit(host, "alcairefort"); f = Nearest(); yield return new WaitForSecondsRealtime(1.5f);
            var monster = f == null ? null : Occupant(f, false);
            Check(monster != null && !monster.Bandit && !monster.GetComponent<EnemyMotor>().IsHostile, "cages: Alcaire Fort's keep gibbet holds a peaceful monster" +
                (monster == null ? "" : " (" + monster.name + ")"));
            if (monster == null) yield break;
            yield return ShootCage(f, f.TownCage, "cages-monster-caged", 2.6f);
            Check(!FortCages.HasBeast(f.LocationId) || f.BeastCage != null && Occupant(f, true) != null, "cages: a friendly fort can have a beast cage too (cage " + (f.BeastCage != null) + ", beast " + (f.BeastCage != null && Occupant(f, true) != null) + ")");
            Vector3 outward = f.transform.TransformPoint(f.TownCage.Exit[1]) - f.transform.TransformPoint(f.TownCage.Exit[0]); outward.y = 0; outward.Normalize();
            Vector3 stand = f.transform.TransformPoint(f.TownCage.Exit[1]) + Vector3.Cross(Vector3.up, outward) * 1.4f + Vector3.up * 0.2f;   // beside the way out
            var witness = f.Soldiers.FirstOrDefault(s => s != null && s.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth > 0);
            Check(witness != null, "cages: Alcaire Fort has a soldier to watch");
            if (witness == null) yield break;
            witness.transform.position = stand + outward * 2.0f + Vector3.up * 0.8f;
            FortMod.Warp(stand, 0); yield return new WaitForSecondsRealtime(0.5f);
            var watch = f.GetComponent<FortCageWatch>();
            Check(watch != null && watch.Witness(f.transform.TransformPoint(f.TownCage.Floor) + Vector3.up) == witness, "cages: the soldier on the cage's storey can see the player");
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            f.TownCage.Mover.Toggle(); yield return new WaitForSecondsRealtime(0.5f);
            Check(witness.Hostile && gm.PlayerEntity.CrimeCommitted == PlayerEntity.Crimes.Criminal_Conspiracy, "cages: seen opening it, the soldier turns hostile and it is a crime");
            yield return new WaitForSecondsRealtime(9);
            var motor = monster.GetComponent<EnemyMotor>();
            Check(host.Population(f.LocationId).CageLoose && motor.IsHostile && motor.enabled && monster.GetComponent<FortLooseBeast>() != null &&
                FromCage(f, f.TownCage, monster) > 0.9f, "cages: the monster walks out, then turns hostile (" + FromCage(f, f.TownCage, monster).ToString("0.0") + " m out; loose " +
                host.Population(f.LocationId).CageLoose + ", hostile " + motor.IsHostile + ", motor " + motor.enabled + ", fights " + (monster.GetComponent<FortLooseBeast>() != null) + ")");
            var target = monster.GetComponent<EnemySenses>().Target;
            Debug.Log("[Forts] Cage monster target: " + (target == null ? "none" : target.name));
            gm.PlayerEntity.CrimeCommitted = PlayerEntity.Crimes.None;

            // 1.0.5: a courtyard beast (bears, tigers or a nymph; with DEE also ogres and minotaurs).
            FortCaged beast = null;
            foreach (string slug in new[] { "amberholt", "abhar", "ahzira", "rookwatch" })   // Amberholt: two ogres (a friendly fort; its soldiers join in)
            {
                yield return Visit(host, slug); f = Nearest(); yield return new WaitForSecondsRealtime(1.5f);
                beast = f == null ? null : Occupant(f, true);
                if (beast != null) break;
            }
            var body = beast == null ? null : beast.GetComponent<CharacterController>();
            Check(beast != null && !beast.GetComponent<EnemyMotor>().IsHostile && FromCage(f, f.BeastCage, beast) < 3.5f, "cages: " + (f == null ? "a raider fort" : f.name) + "'s courtyard cage holds a peaceful beast" +
                (beast == null ? "" : " (" + beast.name + ", body " + body.height.ToString("0.00") + " m tall, radius " + body.radius.ToString("0.00") + ")"));
            if (beast == null) yield break;
            Check(body.height < FortCages.BeastCageHeight - 0.1f, "cages: the beast fits under the cage roof");
            var herd = f.GetComponentsInChildren<FortCaged>().Where(c => FromCage(f, f.BeastCage, c) < 3.5f).ToList();
            int expected = FortCages.BeastKinds(f.LocationId).Length;
            var kinds = FortCages.BeastKinds(f.LocationId);
            Check(kinds.All(k => k == (int)MobileTypes.Nymph) ? kinds.Length == 1 : kinds.All(k => k == FortCages.DeeOgre || k == FortCages.DeeMinotaur ||
                k == (FortSoldierRegistry.HammerfellRegions.Contains(FortMod.SiteRegion(f.LocationId)) ? (int)MobileTypes.SabertoothTiger : (int)MobileTypes.GrizzlyBear)),
                "cages: the beasts suit the province (" + string.Join(", ", kinds.Select(FortCages.Kind).ToArray()) + ")");
            Check(herd.Count == expected && expected >= 1 && expected <= 3, "cages: the beast cage holds " + herd.Count + " of 1-3 (" + string.Join(", ", herd.Select(h => h.name).ToArray()) + ")");
            yield return ShootCage(f, f.BeastCage, "cages-beast-caged", 5.5f);
            FortMod.Warp(f.transform.TransformPoint(f.BeastCage.Exit[1]) + Vector3.up * 0.2f + Vector3.left * 6, 0);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            f.BeastCage.Mover.Toggle(); yield return new WaitForSecondsRealtime(14);   // up to three in single file
            motor = beast.GetComponent<EnemyMotor>();
            Check(herd.All(h => h == null || h.Loose && h.GetComponent<EnemyMotor>().IsHostile) && host.Population(f.LocationId).BeastLoose && motor.IsHostile && FromCage(f, f.BeastCage, beast) > 2.4f,
                "cages: opened, the beast walks out, then turns hostile (" + FromCage(f, f.BeastCage, beast).ToString("0.0") + " m out; loose " +
                host.Population(f.LocationId).BeastLoose + ", hostile " + motor.IsHostile + ")");
            target = beast.GetComponent<EnemySenses>().Target;
            Check(target != null, "cages: the loose beast has picked a foe (" + (target == null ? "none" : target.name) + ")");
            yield return ShootCage(f, f.BeastCage, "cages-beast-out", 8f);
            // DEE removed later: the saved beasts must not come back as broken enemies (simulated: the fort drops them).
            var held = host.Population(f.LocationId); host.Capture(f); var ids = held.Beasts.ToArray();
            bool deeHerd = kinds.Any(k => k == FortCages.DeeOgre || k == FortCages.DeeMinotaur);
            f.DropBeasts(held);
            if (deeHerd) Check(held.Beasts == null && !held.BeastLoose && (held.Enemies == null || !held.Enemies.Any(e => ids.Contains(e.loadID))) &&
                !Object.FindObjectsOfType<DaggerfallEnemy>().Any(e => ids.Contains(e.LoadID)), "cages: without DEE the saved DEE beasts are dropped (" + ids.Length + ")");
            else Check(held.Beasts != null && held.Beasts.Length == ids.Length, "cages: vanilla beasts stay when DEE is missing (" + ids.Length + ")");
        }
    }
}
