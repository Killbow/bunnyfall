using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;

namespace FortsOfDaggerfall
{
    // "fortconquest" mode (0.23.0): the Marshal's conquest. The settings' defaults; the targets; a bandit or orc fort taken (the
    // Marshal's band there, the lord killed, the report), standing empty, then settled (regional soldiers, a noble of the region, its
    // banner); a forced retake by the old band; two town forts of other regions taken in war - one lord yields, one is killed
    // (no murder; the war's cost in standing) - and settled with a noble of the conquering region.
    public static partial class FortSelfTest
    {
        static bool conquestMode;

        static int CourtRep(string region)
        {
            var factions = GameManager.Instance.PlayerEntity.FactionData;
            int index = DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionIndex(region);
            var court = factions.FindFactions((int)FactionFile.FactionTypes.Courts, (int)FactionFile.SocialGroups.Nobility, (int)FactionFile.GuildGroups.Region, index).FirstOrDefault();
            if (court.id == 0) factions.GetRegionFaction(index, out court);
            return factions.GetReputation(court.id);
        }
        static int LegalRep(string region) { return GameManager.Instance.PlayerEntity.RegionData[DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionIndex(region)].LegalRep; }
        static void Later(int days) { DaggerfallUnity.Instance.WorldTime.Now.RaiseTime(days * 86400 + 3600); }
        static IEnumerator Revisit(FortMod host, int fort)
        {
            int other = FortMainQuest.VoccoFort == fort ? FortMainQuest.TuskFort : FortMainQuest.VoccoFort;
            yield return Go(host, other); yield return Go(host, fort);
        }

        // Every banner spot of a held fort (a decoration with banner cloth) shows the region's banner.
        static IEnumerator CheckBanners(FortLevel level, string banner)
        {
            int spots = level.Plan.Decorations == null ? 0 : level.Plan.Decorations.Count(d => !string.IsNullOrEmpty(d.BannerMaterial));
            int hung = level.ArtHangings.Count(a => a.Value == banner);
            Check(banner != null && (spots == 0 || hung > 0) && level.ArtHangings.All(a => a.Value == banner),
                "conquest: " + level.name + " flies " + banner + " (" + hung + " of " + spots + " banner spots)");
            yield break;
        }

        static IEnumerator ExerciseConquest(FortMod host)
        {
            var gm = GameManager.Instance; var player = gm.PlayerEntity; player.GodMode = true;
            string region = gm.PlayerGPS.CurrentRegionName; int regionIndex = gm.PlayerGPS.CurrentRegionIndex;
            Check(FortConquest.RetakeOneIn == 3 && FortConquest.SettleDays == 3, "conquest: settings default to a 1 in 3 retake and 3 days to settle");
            var targets = FortConquest.Targets(region).ToList();
            Check(targets.Count > 10 && !targets.Intersect(new[] { 62044, 62047, 62090, 62046, 62079 }).Any() &&
                targets.All(id => FortQuests.Facts[id].Lord || FortMod.SiteRegion(id) != region),
                "conquest: a Marshal of " + region + " may send the player to " + targets.Count + " forts (raider forts, other realms' towns; no special forts)");

            // The Marshal offers it.
            FortQuests.OnlyKind = FortConquest.Quest;
            var offered = FortQuests.OfferMarshal(0, new System.Random(3));
            FortQuests.OnlyKind = null;
            Check(offered != null && offered.QuestName == FortConquest.Quest, "conquest: the Marshal offers The Conquest");

            // A raider fort: the band is there; the lord dies; the fort is the region's.
            int raider = targets.First(id => FortQuests.Facts[id].Lord);
            StaticNPC.NPCData questor = default(StaticNPC.NPCData);
            yield return StartQuest(FortConquest.Quest, raider, regionIndex, d => questor = d);
            var q = Part(FortConquest.Quest);
            Check(q != null, "conquest: taking " + FortMod.SiteName(raider) + " for " + region);
            if (q == null) yield break;
            yield return Go(host, raider);
            var level = host.GetLevel(raider);
            int home = FortSoldierRegistry.ForRegion(region);   // 1.0.7: the band's fourth man is its archer
            int band = Object.FindObjectsOfType<FortSoldier>().Count(s => s.Follow == gm.PlayerObject.transform && (s.Kind == home || s.Kind == FortSoldierRegistry.ArcherFor(home)));
            Check(band >= 4, "conquest: " + band + " soldiers of " + region + " are fighting there");
            Check(level.Gate == null || level.Gate.Motion.State.Target > 3f, "conquest: the soldiers inside have the gate open");
            if (level.Leader != null) ((EnemyEntity)level.Leader.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
            yield return Settle();
            var hold = FortConquest.Holder(raider);
            Check(Done(q, "_taken_") && hold != null && hold.Region == region && hold.Raider, "conquest: the lord dead, " + FortMod.SiteName(raider) + " is " + region + "'s");
            yield return Report(questor); yield return Settle();
            Check(Part(FortConquest.Quest) == null, "conquest: the Marshal pays for it");
            // Empty until the region's soldiers move in.
            yield return Revisit(host, raider);
            level = host.GetLevel(raider);
            Check(level.Soldiers.Count == 0 && level.Leader == null, "conquest: before the soldiers come the fort stands empty");
            Later(FortConquest.SettleDays);
            yield return Revisit(host, raider);
            level = host.GetLevel(raider);
            var soldiers = level.Soldiers.Where(s => s != null).ToList();
            var noble = level.GetComponentsInChildren<FortNoble>(true).FirstOrDefault();
            string banner = FortConquest.Banner(region);
            Check(soldiers.Count > 0 && soldiers.All(s => (s.Kind == FortSoldierRegistry.ForRegion(region) || s.Kind == FortSoldierRegistry.ArcherFor(FortSoldierRegistry.ForRegion(region))) && !s.Hostile) && level.Leader == null,
                "conquest: " + soldiers.Count + " soldiers of " + region + " hold it, at peace with the player");
            Check(noble != null && noble.Soldier.Kind == FortConquest.NobleKind(level, hold), "conquest: " + (noble == null ? "no noble" : noble.Title) + ", a noble of " + region + ", holds the keep");
            yield return CheckBanners(level, banner);
            // The old band takes it back (forced: one in one).
            FortConquest.RetakeOneIn = 1; Later(31);
            Check(FortConquest.Holder(raider) == null, "conquest: after a month the old band takes it back");
            yield return Revisit(host, raider);
            level = host.GetLevel(raider);
            Check(level.Leader != null && level.Soldiers.Count(s => s != null) == 0, "conquest: a new lord and his band hold it again, the region's soldiers gone");
            FortConquest.RetakeOneIn = 3;

            // Town forts of another region: one lord yields, one is killed.
            var towns = targets.Where(id => FortQuests.Facts[id].Town && FortConquest.Holder(id) == null).Take(2).ToList();
            for (int t = 0; t < towns.Count; t++)
            {
                int town = towns[t]; string theirs = FortMod.SiteRegion(town); bool kill = t == 1;
                int court = CourtRep(theirs), legal = LegalRep(theirs);
                yield return Go(host, raider);   // the Marshal gives it in his own realm (the quest takes the region it is given in)
                yield return StartQuest(FortConquest.Quest, town, regionIndex, d => questor = d);
                q = Part(FortConquest.Quest);
                yield return Go(host, town);
                FortConquered war = null; level = host.GetLevel(town);
                System.Func<bool> armed = () => war != null && war.Town && war.Noble != null && level.Soldiers.Where(s => s != null && s.isActiveAndEnabled).All(s => s.Hostile);
                for (int w = 0; w < 12 && !armed(); w++) { yield return new WaitForSecondsRealtime(0.25f); war = q == null ? null : FortConquered.Of(q.UID); level = host.GetLevel(town); }
                Check(armed(), "conquest: war at " + FortMod.SiteName(town) + " (" + theirs + "): its soldiers and noble take up arms (war " + (war != null) +
                    ", noble " + (war != null && war.Noble != null) + ", " + level.Soldiers.Count(s => s != null && s.isActiveAndEnabled && s.Hostile) + " of " + level.Soldiers.Count(s => s != null && s.isActiveAndEnabled) + " soldiers armed)");
                Check(level.Gate == null || level.Gate.Motion.State.Target > 3f, "conquest: at " + FortMod.SiteName(town) + " the gate stands open");
                if (war == null || war.Noble == null) continue;
                var body = war.Noble.GetComponent<DaggerfallEntityBehaviour>().Entity;
                if (kill) ((EnemyEntity)body).SetHealth(0); else body.CurrentHealth = body.MaxHealth / 4;
                yield return Settle();
                int c = kill ? FortConquest.KillCourt : FortConquest.YieldCourt, l = kill ? FortConquest.KillLegal : FortConquest.YieldLegal;
                Check(Done(q, "_taken_") && FortConquest.Holder(town) != null && FortConquest.Holder(town).Region == region && (kill ? !war.Noble.Yielded : war.Noble.Yielded && body.CurrentHealth > 0),
                    "conquest: " + (kill ? "its noble killed" : "its noble yields") + ", " + FortMod.SiteName(town) + " is " + region + "'s");
                Check(CourtRep(theirs) == court - c && LegalRep(theirs) == Mathf.Max(-100, legal - l),
                    "conquest: " + theirs + " court " + court + " -> " + CourtRep(theirs) + ", legal " + legal + " -> " + LegalRep(theirs) + (kill ? " (no murder charge on top)" : ""));
                yield return Report(questor); yield return Settle();
            }
            if (towns.Count > 0)
            {
                Later(FortConquest.SettleDays);
                yield return Revisit(host, towns[0]);
                level = host.GetLevel(towns[0]); var h = FortConquest.Holder(towns[0]);
                var lord = level.GetComponentsInChildren<FortNoble>(true).FirstOrDefault();
                yield return CheckBanners(level, FortConquest.Banner(region));
                Check(h != null && lord != null && lord.Soldier.Kind == FortConquest.NobleKind(level, h) && level.Soldiers.Where(s => s != null).All(s => (s.Kind == FortSoldierRegistry.ForRegion(region) || s.Kind == FortSoldierRegistry.ArcherFor(FortSoldierRegistry.ForRegion(region))) && !s.Hostile),
                    "conquest: " + FortMod.SiteName(towns[0]) + " now has " + (lord == null ? "no noble" : lord.Title) + " and soldiers of " + region);
            }
            player.GodMode = false;
        }
    }
}
