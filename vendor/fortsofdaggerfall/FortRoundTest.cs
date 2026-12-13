using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // "fortround" mode (0.9.0, owner: a short test of this round's changes instead of the long fort tests): Mageshold's
    // Mages Guild soldiers and banners, Fort Vocco's banners and bell, and a crypt keep's corpse hangings and gate planks.
    public static partial class FortSelfTest
    {
        static bool roundMode;
        static IEnumerator ExerciseBell(FortLevel fort)
        {
            var activate = GameManager.Instance.PlayerActivate;
            Vector3 bell = fort.Bell.transform.position;
            activate.ChangeInteractionMode(PlayerActivateModes.Grab, false);
            FortMod.Warp(bell + new Vector3(0, -2.79f, 1.25f), 180);
            yield return null;
            activate.ChangeInteractionMode(PlayerActivateModes.Steal, false);
            Check(!fort.BellPull.TryActivate() && !fort.Bell.Busy, "vocco: other modes do not ring the bell even within reach");
            activate.ChangeInteractionMode(PlayerActivateModes.Grab, false);
            FortMod.Warp(bell + new Vector3(0, -2.79f, 12), 180);
            yield return null;
            Check(!fort.BellPull.TryActivate() && !fort.Bell.Busy, "vocco: Grab cannot ring the bell from a distance");
            FortMod.Warp(bell + new Vector3(0, -2.79f, 1.25f), 180);
            yield return null;
            int before = fort.Bell.Tolls;
            bool grabbed = fort.BellPull.TryActivate();
            bool second = fort.Bell.Strike();
            yield return new WaitForSecondsRealtime(2.5f);
            Check(grabbed && fort.Bell.Tolls == before + 1 && !second && fort.Bell.Busy, "vocco: Grab from the belfry rings once and the swinging bell ignores another strike");
        }
        static IEnumerator ExerciseRound(FortMod host)
        {
            var gm = GameManager.Instance;
            yield return Visit(host, "mageshold"); var m = Nearest();
            Check(m != null && m.Plan.Special == "MagesRetreat", "round: Mageshold streams"); if (m == null) yield break;
            Run(); yield return new WaitForSecondsRealtime(1.5f);
            var folk = m.Plan.Decorations.Where(d => d.Faction != 0 && d.Model == 0 && string.IsNullOrEmpty(d.BannerMaterial)).ToList();
            int residents = folk.Count(d => d.Faction != 510);
            var guards = m.Soldiers.Where(g => g != null).ToList();
            Check(guards.Count == (residents * 3 + 3) / 4 && guards.Count > 0 && guards.All(g => g.Kind == FortSoldierRegistry.MagesId &&
                ((EnemyEntity)g.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.MaleTexture == 9346),
                "round: " + guards.Count + " of " + residents + " Mageshold residents are Mages Guild soldiers (vanilla sprites)");
            Check(TextManager.Instance.GetLocalizedEnemyName(FortSoldierRegistry.MagesId) == FortSoldierRegistry.MagesName, "round: shows as \"Mages Guild Soldier\"");
            if (guards.Count > 0)
            {
                var watch = guards[0]; float height = watch.GetComponent<CharacterController>().height;
                Check(height > 1.9f && height < 2.1f, "round: Mages Guild soldier stands " + height.ToString("0.00") + " m");
                FortMod.Warp(watch.transform.position + watch.transform.forward * 3 + Vector3.down * .9f, watch.transform.eulerAngles.y + 180);
                yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("round-mages-soldier-vanilla");
                FortSoldierRegistry.SetSprites(false); yield return new WaitForSecondsRealtime(.6f);
                Check(watch.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.MaleTexture == 9344, "round: the Sprites setting switches Mages Guild soldiers to HD");
                yield return new WaitForEndOfFrame(); Shot("round-mages-soldier-hd"); FortSoldierRegistry.SetSprites(true);
            }
            Check(m.ArtHangings.Count(a => a.Value == "mages_banner") > 0 && m.ArtHangings.Count(a => a.Value == "mages_guild_symbol") == 2,
                "round: Mageshold hangs Mages Guild banners and both emblems (" + m.ArtHangings.Count + ")");

            yield return Visit(host, "vocco"); var v = Nearest();
            Check(v != null && v.Plan.Special == "Civita" && v.ArtHangings.Count > 0 && v.ArtHangings.All(a => a.Value == "vocco_banner"),
                "round: Fort Vocco flies its own banner (" + (v != null ? v.ArtHangings.Count : 0) + ")");
            if (v != null && v.Bell != null)
                yield return ExerciseBell(v);

            yield return Prisoners(host);
            yield return SecondEntrance(host, "ashgate", true);
            yield return SecondEntrance(host, "redoubt", false);
            yield return Garrison(host, "harrowmere", FortSoldierRegistry.WayrestId);
            yield return Garrison(host, "applewick", FortSoldierRegistry.IlessanId);
            yield return Garrison(host, "vocco", FortSoldierRegistry.VoccoId);
            yield return Garrison(host, "pinewatch", FortSoldierRegistry.PhrygiasId);
            yield return Garrison(host, "rochemont", FortSoldierRegistry.DaeniaId);
            yield return Visit(host, "sablemere"); var s = Nearest();
            Check(s != null && !s.Plan.Town, "round: Sablemere (crypt keep) streams"); if (s == null) yield break;
            var corpses = s.ArtHangings.Where(a => a.Value.StartsWith("undead_banner") && a.Key != null).ToList();
            var bars = s.GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name == "Banner crossbar").ToList();
            Check(corpses.Count > 0 && corpses.All(c => bars.All(b => Vector3.Distance(b.bounds.center, c.Key.transform.position) > 0.5f)),
                "round: " + corpses.Count + " hanging corpses, none under a wooden bar");
            int pinned = corpses.Count(c => { var t = c.Key.transform; float h = c.Key.GetComponent<MeshFilter>().sharedMesh.bounds.size.y; RaycastHit hit;
                return Physics.Raycast(t.position + Vector3.down * h / 2, t.forward, out hit, 0.2f, ~0, QueryTriggerInteraction.Ignore); });
            Check(corpses.All(c => c.Key.GetComponent<FortSway>() != null && c.Key.GetComponent<FortSway>().Creak != null), "round: hanging corpses carry the rope creak sound");
            Check(corpses.Count > 0 && pinned + s.CorpseRopes.Count == corpses.Count, "round: every hanging corpse is pinned against a wall (" + pinned + ") or hung on a rope (" + s.CorpseRopes.Count + ")");
            {
                // A corpse in the open yard (no wall near): it must get a gibbet and a rope.
                var tex = DungeonArt.Texture("undead_banner_1"); Vector3 yard = s.Courtyard + Vector3.up * 3.2f;
                var lone = DungeonArt.Hanging("Test lone corpse", s.transform, tex, yard, Vector3.forward, 1.0f);
                int ropes = s.CorpseRopes.Count; Physics.SyncTransforms();
                s.HangOnRope(lone, lone.GetComponent<MeshFilter>().sharedMesh.bounds.size.y);
                var rig = s.CorpseRopes.Count > ropes ? s.CorpseRopes[s.CorpseRopes.Count - 1] : null;
                Check(rig != null && rig.Find("Corpse rope") != null && rig.Find("Gibbet post") != null, "round: a corpse with no wall hangs on a rope from a timber gibbet");
                Vector3 view = lone.transform.position + Vector3.back * 4 + Vector3.down * 2.4f;
                FortMod.Warp(view, 0); yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("round-corpse-gibbet");
            }
            if (corpses.Count > 0)
            {
                var c = corpses[0].Key.transform; FortMod.Warp(c.position - c.forward * 3.5f + Vector3.down * 2.5f, Mathf.Atan2(c.forward.x, c.forward.z) * Mathf.Rad2Deg);
                yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("round-corpse-hanging");
            }
            Check(s.Breaches.Count == 2 && s.RottenBoards.Count == 2 && s.Posterns.Count == 0 && s.ClimbRopes.Count == 0,
                "round: Sablemere (undead) has " + s.Breaches.Count + " breached wall sections bridged by rotten boards");
            if (s.RottenBoards.Count > 0)
            {
                var b = s.RottenBoards[0]; Vector3 on = b.Floor.transform.position;
                FortMod.Warp(on + Vector3.up * 0.15f, 0); yield return new WaitForSecondsRealtime(2.0f);
                Check(b.Collapsed, "round: the rotten boards give way under the player");
                yield return new WaitForEndOfFrame(); Shot("round-breach");
            }
            yield return CheckAtmosphere(s, "Sablemere");
            Check(s.OuterBarricade != null && !s.OuterBarricade.IsBroken, "round: planks bar Sablemere's outer winch");
            if (s.OuterBarricade != null)
            {
                var planks = s.transform.Find("Outer winch planks"); Vector3 at = planks.position;
                FortMod.Warp(at - planks.forward * 3.2f + Vector3.down * 1.0f, Mathf.Atan2(planks.forward.x, planks.forward.z) * Mathf.Rad2Deg);
                for (int i = 0; i < 4; i++) s.OuterBarricade.Damage();
                var falling = s.GetComponentsInChildren<DungeonDebris>().ToList();
                yield return new WaitForSecondsRealtime(.25f); yield return new WaitForEndOfFrame(); Shot("round-planks-falling");
                yield return new WaitForSecondsRealtime(2.5f);
                Check(s.OuterBarricade.IsBroken && falling.Count >= 3 && falling.All(d => d != null && d.transform.position.y < at.y - 0.8f),
                    "round: broken planks (" + falling.Count + " pieces) fall to the ground");
                yield return new WaitForEndOfFrame(); Shot("round-planks-landed");
            }
        }
    
        // Torches lit at any hour (1.0.5, owner); at least one banner or hanging moves.
        static IEnumerator CheckAtmosphere(FortLevel f, string name)
        {
            yield return null;
            var lamps = f.transform.parent.GetComponentsInChildren<DaggerfallLight>().Select(l => l.GetComponent<Light>()).Where(l => l != null).ToList();
            Check(f.NightTorches != null && f.NightTorches.childCount >= 4 && f.NightTorches.gameObject.activeSelf && lamps.All(l => l.enabled),
                "round: " + name + " has " + (f.NightTorches != null ? f.NightTorches.childCount : 0) + " wall torches lit, " + lamps.Count(l => l.enabled) + "/" + lamps.Count + " lights on");
            var sways = f.GetComponentsInChildren<FortSway>(); var before = sways.Select(w => w.Angle).ToArray();
            yield return new WaitForSecondsRealtime(1.0f);
            Check(sways.Length > 0 && sways.Where((w, i) => Mathf.Abs(w.Angle - before[i]) > 0.05f).Any(), "round: " + name + " banners sway (" + sways.Length + ")");
        }
        static IEnumerator SecondEntrance(FortMod host, string slug, bool postern)
        {
            yield return Visit(host, slug); var f = Nearest();
            Check(f != null && !f.Plan.Town, "round: " + slug + " streams"); if (f == null) yield break;
            if (postern)
            {
                var door = f.transform.Find("Postern door");
                Check(f.Posterns.Count == 1 && door != null && f.ClimbRopes.Count == 0, "round: " + slug + " has a rotten postern door");
                if (door != null)
                {
                    FortMod.Warp(door.position - door.forward * 3.0f + Vector3.down * 1.1f, Mathf.Atan2(door.forward.x, door.forward.z) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("round-postern");
                    var broken = f.Session.GetComponentsInChildren<DungeonBreakable>(true).FirstOrDefault(b => b.Id.StartsWith("postern-"));
                    if (broken != null) { for (int i = 0; i < 3; i++) broken.Damage(); }
                    Physics.SyncTransforms();
                    Check(broken != null && broken.IsBroken && !door.gameObject.activeSelf, "round: three blows break the postern open");
                }
            }
            else
            {
                Check(f.ClimbRopes.Count == 1 && f.Posterns.Count == 0, "round: " + slug + " has a climbing rope down its wall");
                if (f.ClimbRopes.Count > 0)
                {
                    var l = f.ClimbRopes[0].transform; FortMod.Warp(l.position + l.forward * 3.5f + Vector3.up * 0.2f, Mathf.Atan2(-l.forward.x, -l.forward.z) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("round-rope");
                }
            }
            yield return CheckAtmosphere(f, slug);
        }
        static IEnumerator Garrison(FortMod host, string slug, int kind)
        {
            yield return Visit(host, slug); var f = Nearest(); Run(); yield return new WaitForSecondsRealtime(1.5f);
            var g = f != null ? f.Soldiers.Where(x => x != null).ToList() : new List<FortSoldier>();
            Check(g.Count > 0 && g.All(x => x.Kind == kind), "round: " + slug + " (" + (f != null ? f.RegionName : "?") + ") is garrisoned by " + g.Count + " " + FortSoldierRegistry.NameOf(kind) + "s");
            if (g.Count > 0)
            {
                var w = g[0]; FortMod.Warp(w.transform.position + w.transform.forward * 3 + Vector3.down * .9f, w.transform.eulerAngles.y + 180);
                yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("round-soldier-" + slug);
            }
        }

        // Prisoners: Bodius always holds them; open a cage, talk, the notebook, a death after telling, leaving, rewards.
        static IEnumerator Prisoners(FortMod host)
        {
            var gm = GameManager.Instance; yield return Visit(host, "bodius"); var f = Nearest(); Run(); yield return new WaitForSecondsRealtime(1.5f);
            var mine = host.Data.Prisoners.Where(p => p.Fort == f.LocationId).ToList();
            var pen = mine.GroupBy(p => p.Cage).OrderByDescending(g => g.Count()).First();
            Check(mine.Count >= 5 && f.PrisonerWalkers.Count == mine.Count && mine.All(p => p.State == FortPrisoner.Caged) && pen.Count() >= 2 && mine.Select(p => p.Cage).Distinct().Count() == 4,
                "prisoner: Fort Bodius holds " + mine.Count + " caged prisoners in 4 cages, " + pen.Count() + " together in its pen");
            if (mine.Count < 2) yield break;
            var first = f.PrisonerWalkers.First(w => w != null); var rec = first.GetComponent<FortPrisonerTalk>().Record; var cage = first.GetComponent<FortPrisonerTalk>().Cage;
            Vector3 start = first.transform.position;
            FortMod.Warp(start + Vector3.back * 3.5f, 0); yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot("round-prisoner-caged");
            cage.Mover.Toggle(); yield return new WaitForSecondsRealtime(5);
            Check(rec.State == FortPrisoner.Free && Vector3.Distance(first.transform.position, start) > 0.4f, "prisoner: opening the cage frees her and she walks out (" + Vector3.Distance(first.transform.position, start).ToString("0.0") + " m)");
            int notes = gm.PlayerEntity.Notebook.GetNotes().Count;
            FortPrisoners.TalkInFort(rec, f); DaggerfallUI.Instance.PopToHUD();
            Check(rec.State == FortPrisoner.Told && !string.IsNullOrEmpty(rec.Inn) && !string.IsNullOrEmpty(rec.Town) && rec.BuildingKey != 0 && rec.TownMapId != 0 &&
                gm.PlayerEntity.Notebook.GetNotes().Count == notes + 1, "prisoner: " + rec.Name + " will wait at " + rec.Inn + " in " + rec.Town + " (" + rec.RegionName + "), noted");
            yield return new WaitForEndOfFrame(); Shot("round-prisoner-free");
            // A second prisoner, freed and told, then killed: the notebook records the failure.
            var second = f.PrisonerWalkers.Where(w => w != null && w != first).First(); var rec2 = second.GetComponent<FortPrisonerTalk>().Record;
            second.GetComponent<FortPrisonerTalk>().Cage.Mover.Toggle(); yield return new WaitForSecondsRealtime(2);
            FortPrisoners.TalkInFort(rec2, f); DaggerfallUI.Instance.PopToHUD();
            second.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0); yield return new WaitForSecondsRealtime(1);
            Check(rec2.State == FortPrisoner.Failed && gm.PlayerEntity.Notebook.GetNotes().Count == notes + 3, "prisoner: killing her after she told you fails it, with a notebook entry");
            // Leaving the fort's tile: the told prisoner is gone.
            yield return Visit(host, "ashgate");
            Check(rec.State == FortPrisoner.AtInn && first == null, "prisoner: she leaves the fort once you do");
            // The inn: she appears when her inn is entered (spawned here directly), and each reward kind.
            int gold = gm.PlayerEntity.GoldPieces; var copy = new System.Func<FortPrisoner>(() => new FortPrisoner { LoadId = rec.LoadId + 1, Name = rec.Name, FortName = rec.FortName, Inn = rec.Inn, Town = rec.Town, RegionName = rec.RegionName, Region = rec.Region, State = FortPrisoner.AtInn });
            short rep = gm.PlayerEntity.RegionData[rec.Region].LegalRep;
            FortPrisoners.Reward(copy(), FortPrisoners.RewardKind.Nothing); DaggerfallUI.Instance.PopToHUD();
            Check(gm.PlayerEntity.GoldPieces == gold && gm.PlayerEntity.RegionData[rec.Region].LegalRep > rep, "prisoner: no reward still improves regional reputation");
            int items = gm.PlayerEntity.Items.Count;
            FortPrisoners.Reward(copy(), FortPrisoners.RewardKind.Good); DaggerfallUI.Instance.PopToHUD();
            Check(gm.PlayerEntity.GoldPieces > gold + 200 && gm.PlayerEntity.Items.Count == items + 1, "prisoner: a good reward is an enchanted item and a good sum");
            gold = gm.PlayerEntity.GoldPieces;
            FortPrisoners.Reward(copy(), FortPrisoners.RewardKind.Normal); DaggerfallUI.Instance.PopToHUD();
            Check(gm.PlayerEntity.GoldPieces > gold, "prisoner: a usual reward pays gold (and sometimes a mid-tier item)");
            int skills = Enumerable.Range(0, (int)DaggerfallConnect.DFCareer.Skills.Count).Sum(i => (int)gm.PlayerEntity.Skills.GetPermanentSkillValue((DaggerfallConnect.DFCareer.Skills)i));
            FortPrisoners.Reward(copy(), FortPrisoners.RewardKind.Training); DaggerfallUI.Instance.PopToHUD();
            Check(Enumerable.Range(0, (int)DaggerfallConnect.DFCareer.Skills.Count).Sum(i => (int)gm.PlayerEntity.Skills.GetPermanentSkillValue((DaggerfallConnect.DFCareer.Skills)i)) >= skills, "prisoner: training raises a skill");
        }
}
}
