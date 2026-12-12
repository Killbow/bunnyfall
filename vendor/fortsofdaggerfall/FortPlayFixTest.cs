using System.Collections;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // "fortplayfix" mode (1.0.2, owner playtest 2026-11-19): the routes the owner played. Fast travel to a city fort lands at its
    // gate; a fort noble survives a walk into a capital's castle and fast travel away; the occupied hamlet's band stands in that
    // hamlet; a quest giver's popup comes before any talk window; Marshals are titled "<Region> Marshal".
    public static partial class FortSelfTest
    {
        static bool playFixMode;
        static int SiteNamed(string name) { return FortMod.SiteIds.FirstOrDefault(id => FortMod.SiteName(id) == name); }
        // As DaggerfallTravelPopUp.performFastTravel moves the player, then its OnPostFastTravel event.
        static IEnumerator FastTravel(FortMod host, int mapId)
        {
            var gm = GameManager.Instance;
            gm.StreamingWorld.RestoreWorldCompensationHeight(0);
            gm.StreamingWorld.TeleportToCoordinates(mapId % 1000, mapId / 1000, StreamingWorld.RepositionMethods.DirectionFromStartMarker);
            var post = typeof(DaggerfallTravelPopUp).GetField("OnPostFastTravel", BindingFlags.Static | BindingFlags.NonPublic);
            var handler = post == null ? null : post.GetValue(null) as System.Delegate;
            if (handler != null) handler.DynamicInvoke();
            yield return Wait(host); Run(); yield return new WaitForSecondsRealtime(1.5f);
        }
        // Stand in front of someone, facing them, and let a frame render.
        static IEnumerator LookAt(Transform who, float distance)
        {
            Vector3 p = who.position, eye = p + who.forward * distance;
            FortMod.Warp(new Vector3(eye.x, p.y - 0.9f, eye.z), Mathf.Atan2(p.x - eye.x, p.z - eye.z) * Mathf.Rad2Deg);
            yield return new WaitForSecondsRealtime(0.8f); yield return new WaitForEndOfFrame();
        }
        static IEnumerator ShowOffer(Quest quest, string shot)
        {
            if (quest == null) { Check(false, "playtest: " + shot + " quest parses"); yield break; }
            var box = QuestMachine.Instance.CreateMessagePrompt(quest, (int)QuestMachine.QuestMessages.QuestorOffer);
            string text = string.Join(" ", quest.GetMessage((int)QuestMachine.QuestMessages.QuestorOffer).GetTextTokens().Where(t => t.text != null).Select(t => t.text.Trim()).ToArray());
            Debug.Log("[Forts] playtest: " + quest.QuestName + " offer: " + text);
            if (box != null) { box.Show(); yield return new WaitForSecondsRealtime(0.4f); yield return new WaitForEndOfFrame(); Shot(shot); }
            Run();
        }
        static FortNoble NobleOf(FortLevel level) { return level == null ? null : FortMod.Enemies<FortNoble>().FirstOrDefault(n => n.Fort == level); }

        static IEnumerator ExercisePlayFixes(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance;

            // 6: fast travel to forts (city forts most of all) ends at the fort's own arrival point, as the "fort" command does.
            int daggerfallFort = SiteNamed("Daggerfall Fort");
            Check(daggerfallFort != 0, "play fix: Daggerfall Fort exists");
            foreach (int id in new[] { daggerfallFort, SiteNamed("Wayrest Fort"), SiteNamed("Sentinel Fort"), SiteNamed("Midbury Fort") }.Where(i => i != 0))
            {
                yield return FastTravel(host, FortMod.SiteMapId(id));
                var level = host.GetLevel(id);
                float off = level == null ? -1 : Vector3.Distance(gm.PlayerObject.transform.position, level.transform.TransformPoint(level.TravelArrival));
                Debug.Log("[Forts] play fix: " + FortMod.SiteName(id) + " has " + (level == null ? 0 : level.GetComponentsInChildren<DaggerfallWorkshop.Game.Serialization.SerializableEnemy>(true).Length) + " actors on arrival");
                Check(level != null && off >= 0 && off < 3f, "play fix: fast travel to " + FortMod.SiteName(id) + " ends at its arrival point (" + off.ToString("0.0") + " m off)");
            }

            // 5: the noble of Daggerfall Fort is still there after the player enters Castle Daggerfall, leaves and travels away.
            yield return FastTravel(host, FortMod.SiteMapId(daggerfallFort));
            var fort = host.GetLevel(daggerfallFort);
            var noble = NobleOf(fort);
            int before = fort == null ? 0 : fort.GetComponentsInChildren<DaggerfallWorkshop.Game.Serialization.SerializableEnemy>(true).Length;
            Check(noble != null && before > 0, "play fix: Daggerfall Fort's noble is home (" + (noble == null ? "none" : noble.Title) + ", " + before + " actors)");
            DFLocation city;
            if (DaggerfallUnity.Instance.ContentReader.GetLocation("Daggerfall", "Daggerfall", out city))
            {
                var h = city.Exterior.RecordElement.Header; gm.PlayerEnterExit.RespawnPlayer(h.X, h.Y, false, true); yield return Wait(host); Run();
                for (int i = 0; i < 10 && (TownSoldiers.Instance == null || !TownSoldiers.Instance.Street.Any(x => x != null)); i++) yield return new WaitForSecondsRealtime(0.5f);
                var walker = TownSoldiers.Instance == null ? null : TownSoldiers.Instance.Street.FirstOrDefault(x => x != null);
                if (walker != null) { walker.enabled = false; yield return LookAt(walker.transform, 4f); Shot("pf-street-soldier"); walker.enabled = true; }
                DaggerfallStaticDoors owner = null; StaticDoor castleDoor = new StaticDoor();
                var here = gm.StreamingWorld.CurrentPlayerLocationObject;
                foreach (var d in here == null ? new DaggerfallStaticDoors[0] : here.GetComponentsInChildren<DaggerfallStaticDoors>())
                    foreach (var sd in d.Doors) if (owner == null && sd.doorType == DoorTypes.DungeonEntrance) { owner = d; castleDoor = sd; }
                Check(owner != null, "play fix: Daggerfall has its castle door");
                if (owner != null)
                {
                    gm.PlayerEnterExit.TransitionDungeonInterior(owner.transform, castleDoor, gm.PlayerGPS.CurrentLocation, false); yield return Wait(host); Run();
                    // 4: a quest giver's popup comes first: the Marshal answers a click with the quest's words, not the talk window.
                    var ts = TownSoldiers.Instance; var marshal = ts == null || ts.Marshal == null ? null : ts.Marshal.GetComponent<FortNoble>();
                    Check(marshal != null && marshal.Title == "Daggerfall Marshal", "play fix: the castle's Marshal is titled \"" + (marshal == null ? "?" : marshal.Title) + "\"");
                    if (marshal != null)
                    {
                        qm.LastNPCClicked = marshal.Npc;
                        var quest = FortQuests.FortQuest(FortQuests.Occupied, 0, marshal.Npc.Data.factionID);
                        Check(quest != null, "play fix: the occupied town quest parses");
                        if (quest != null)
                        {
                            var offer = string.Join(" ", quest.GetMessage((int)QuestMachine.QuestMessages.QuestorOffer).GetTextTokens().Select(t => t.text).ToArray());
                            var band = quest.GetFoe(new Symbol("_band_"));
                            Check(!offer.Contains("Knight") && offer.Contains(QuestFort.FoeName(band)), "play fix: the offer names the band's region, not \"Knight\": " + offer);
                            qm.StartQuest(quest); yield return new WaitForSecondsRealtime(1f); Run();
                            gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk, false);
                            marshal.Activate(new RaycastHit { distance = 1 });
                            yield return new WaitForSecondsRealtime(1.2f);
                            var top = DaggerfallUI.UIManager.TopWindow;
                            int windows = DaggerfallUI.UIManager.WindowCount;
                            DaggerfallUI.UIManager.PopWindow(); yield return new WaitForSecondsRealtime(0.8f);
                            var after = DaggerfallUI.UIManager.TopWindow;
                            Check(top is DaggerfallMessageBox && windows <= 2 && !(after is DaggerfallTalkWindow),
                                "play fix: clicking the Marshal mid-quest shows the quest's popup and no talk window (" + (top == null ? "none" : top.GetType().Name) + ", " + windows + " windows, then " + (after == null ? "none" : after.GetType().Name) + ")");
                            Run();

                            // 3: the castle's soldiers stand in its castle blocks, none in its dungeon.
                            var dungeon = gm.PlayerEnterExit.Dungeon;
                            var palace = ts.Inside.Where(x => x != null).Concat(new[] { ts.Marshal }).ToList();
                            Check(dungeon != null && palace.All(x => TownSoldiers.InCastleBlock(dungeon, x.transform.position)),
                                "play fix: all " + palace.Count + " castle soldiers stand in Castle Daggerfall's castle blocks");

                            // Playtest (owner): the Marshal stands a little taller than the castle's own guard.
                            var castleGuard = dungeon.GetComponentsInChildren<EnemyMotor>().FirstOrDefault(x => x.GetComponent<FortSoldier>() == null &&
                                x.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().EntityType == EntityTypes.EnemyClass && TownSoldiers.InCastleBlock(dungeon, x.transform.position));
                            if (castleGuard != null)
                            {
                                var cc = castleGuard.GetComponent<CharacterController>(); cc.enabled = false;
                                castleGuard.transform.position = ts.Marshal.transform.position + ts.Marshal.transform.right * 1.6f; cc.enabled = true; castleGuard.enabled = false;
                                ts.Marshal.enabled = false;
                                Vector3 mid = (ts.Marshal.transform.position + castleGuard.transform.position) / 2;
                                Vector3 side = Vector3.Cross(Vector3.up, castleGuard.transform.position - ts.Marshal.transform.position).normalized, cam = mid + side * 6;
                                foreach (var dir in new[] { side, -side, ts.Marshal.transform.forward, -ts.Marshal.transform.forward })
                                    if (!Physics.Linecast(mid + Vector3.up * 0.5f, mid + dir * 6 + Vector3.up * 0.5f, ~(1 << LayerMask.NameToLayer("Player")), QueryTriggerInteraction.Ignore)) { cam = mid + dir * 6; break; }
                                FortMod.Warp(new Vector3(cam.x, mid.y - 0.9f, cam.z), Mathf.Atan2(mid.x - cam.x, mid.z - cam.z) * Mathf.Rad2Deg);
                                yield return new WaitForSecondsRealtime(0.8f); yield return new WaitForEndOfFrame(); Shot("pf-marshal-and-guard");
                                float mh = ts.Marshal.GetComponentInChildren<MobileUnit>().GetSize().y, gh = castleGuard.GetComponentInChildren<MobileUnit>().GetSize().y;
                                Debug.Log("[Forts] playtest: Marshal sprite " + mh.ToString("0.00") + " m, castle guard sprite " + gh.ToString("0.00") + " m (quads, padding included)");
                                ts.Marshal.enabled = true; castleGuard.enabled = true;
                            }

                            // Playtest: the offers as the player reads them.
                            yield return ShowOffer(quest, "pf-offer-occupied");
                            var lair = FortQuests.Facts.Values.FirstOrDefault(f => f.Lair);
                            if (lair != null) yield return ShowOffer(FortQuests.FortQuest(FortQuests.Beasts[0], lair.Id, marshal.Npc.Data.factionID), "pf-offer-beast");
                            yield return ShowOffer(FortQuests.FortQuest("FODFOB01", 0, marshal.Npc.Data.factionID), "pf-offer-bounty");

                            // 2: the spy hunt works in a castle: the guards can be questioned.
                            qm.LastNPCClicked = marshal.Npc;
                            var spyQuest = FortQuests.FortQuest(FortQuests.Spy, 0, marshal.Npc.Data.factionID);
                            if (spyQuest != null) { qm.StartQuest(spyQuest); yield return new WaitForSecondsRealtime(1.5f); Run(); yield return new WaitForSecondsRealtime(0.5f); }
                            var suspects = ts.Inside.Where(x => x != null && x.GetComponent<FortSuspect>() != null).ToList();
                            Check(spyQuest != null && suspects.Count == ts.Inside.Count(x => x != null) && suspects.Count >= 2 && suspects.Count(x => x.GetComponent<FortSuspect>().IsSpy) == 1,
                                "play fix: in the castle the spy hunt makes " + suspects.Count + " guards questionable, one of them the spy");
                            if (suspects.Count > 0)
                            {
                                suspects[0].GetComponent<FortSuspect>().Activate(new RaycastHit { distance = 1 });
                                Check(DaggerfallUI.UIManager.TopWindow is DaggerfallListPickerWindow, "play fix: talking to a guard offers Question / Accuse");
                                Run();
                            }
                            if (spyQuest != null) qm.TombstoneQuest(spyQuest);

                            // 1 (palace): attacked, the castle's soldiers and its own guards fight the player together, not each other.
                            bool ai = gm.DisableAI, infighting = DaggerfallUnity.Settings.EnemyInfighting;
                            gm.DisableAI = false; DaggerfallUnity.Settings.EnemyInfighting = true;
                            var guards = dungeon.GetComponentsInChildren<EnemySenses>().Where(x => x.GetComponent<FortSoldier>() == null && x.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().EntityType == EntityTypes.EnemyClass
                                && TownSoldiers.InCastleBlock(dungeon, x.transform.position)).ToList();
                            var crime = gm.PlayerEntity.CrimeCommitted;
                            var hit = palace[0].GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>();
                            hit.Entity.DecreaseHealth(1); palace[0].GetComponent<EnemyMotor>().MakeEnemyHostileToAttacker(gm.PlayerEntityBehaviour); gm.MakeEnemiesHostile();
                            yield return new WaitForSecondsRealtime(4f);
                            var soldierSenses = palace.Where(x => x != null).Select(x => x.GetComponent<EnemySenses>()).ToList();
                            bool brawl = soldierSenses.Any(x => x.Target != null && guards.Any(g => g.gameObject == x.Target.gameObject)) ||
                                guards.Any(g => g.Target != null && palace.Any(x => x != null && x.gameObject == g.Target.gameObject));
                            Check(guards.Count > 0 && !brawl && palace.All(x => x == null || x.Hostile),
                                "play fix: attacked, " + palace.Count + " castle soldiers and " + guards.Count + " castle guards turn on the player, not on each other (teams " +
                                string.Join(",", palace.Where(x => x != null).Select(x => x.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().Entity.Team.ToString()).Distinct().ToArray()) + " / " +
                                string.Join(",", guards.Select(g => g.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().Entity.Team.ToString()).Distinct().ToArray()) + ")");
                            gm.DisableAI = ai; DaggerfallUnity.Settings.EnemyInfighting = infighting; gm.PlayerEntity.CrimeCommitted = crime;

                            // 1: the band stands in the hamlet the quest names, reached by fast travel from the castle's city.
                            gm.PlayerEnterExit.TransitionDungeonExterior(); yield return Wait(host); Run();
                            var hamlet = quest.GetPlace(new Symbol("_town_"));
                            int hamletMap = hamlet.SiteDetails.mapId & 0xfffff;
                            yield return FastTravel(host, hamletMap);
                            for (int i = 0; i < 20 && !ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().Any(r => r.QuestUID == quest.UID); i++) yield return new WaitForSecondsRealtime(0.5f);
                            var town = gm.StreamingWorld.CurrentPlayerLocationObject;
                            var men = ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().Where(r => r.QuestUID == quest.UID).ToList();
                            float far = men.Count == 0 ? -1 : men.Max(r => Vector3.Distance(r.transform.position, gm.PlayerObject.transform.position));
                            bool inTown = town != null && (town.Summary.MapID & 0xfffff) == hamletMap && men.All(r => r.transform.IsChildOf(town.transform));
                            Check(men.Count == band.SpawnCount + 1 && inTown && far < 600,
                                "play fix: " + men.Count + " occupiers stand in " + hamlet.SiteDetails.locationName + " (in its location " + inTown + ", farthest " + far.ToString("0") + " m from the player)");
                            Check(men.All(r => r.GetComponent<EnemyMotor>().IsHostile), "play fix: the occupiers are hostile");
                            qm.TombstoneQuest(quest);
                        }
                    }
                    if (gm.PlayerEnterExit.IsPlayerInside) { gm.PlayerEnterExit.TransitionDungeonExterior(); yield return Wait(host); Run(); }
                }
            }
            // The nervous man (owner): in his village the townsfolk can be asked about a "Suspicious Person"; the answers point at him.
            yield return StartQuest(FortQuests.Nervous, 0, gm.PlayerGPS.CurrentRegionIndex, d => { });
            var nervous = qm.GetAllActiveQuests().Select(u => qm.GetQuest(u)).FirstOrDefault(q => q != null && q.QuestName == FortQuests.Nervous);
            Check(nervous != null, "play fix: the nervous man quest starts");
            if (nervous != null)
            {
                var village = nervous.GetPlace(new Symbol("_village_"));
                var rumour = nervous.GetItem(new Symbol("_rumour_"));
                var talkInfo = typeof(TalkManager).GetField("dictQuestInfo", BindingFlags.Instance | BindingFlags.NonPublic);
                System.Func<TalkManager.QuestResourceInfo> topic = () =>
                {
                    var dict = talkInfo.GetValue(gm.TalkManager) as System.Collections.Generic.Dictionary<ulong, TalkManager.QuestResources>;
                    TalkManager.QuestResources res; TalkManager.QuestResourceInfo info;
                    return dict != null && dict.TryGetValue(nervous.UID, out res) && res.resourceInfo.TryGetValue(new Symbol("_rumour_").Name, out info) ? info : null;
                };
                var away = topic();
                Check(away == null || !away.hasEntryInTellMeAbout, "play fix: no \"" + FortHide.TopicName + "\" topic away from the village");
                yield return FastTravel(host, village.SiteDetails.mapId & 0xfffff);
                QuestResourceBehaviour man = null;
                for (int i = 0; i < 20 && man == null; i++)
                {
                    man = ActiveGameObjectDatabase.GetActiveEnemyQuestResourceBehaviours().FirstOrDefault(r => r.QuestUID == nervous.UID);
                    yield return new WaitForSecondsRealtime(0.5f);
                }
                yield return new WaitForSecondsRealtime(1f);
                var info2 = topic();
                string said = info2 == null || info2.anyInfoAnswers == null ? "" : string.Join(" | ", info2.anyInfoAnswers.Select(a => string.Join(" ", a.Where(t => t.text != null).Select(t => t.text).ToArray())).ToArray());
                Vector3 toMan = man == null ? Vector3.zero : man.transform.position - gm.PlayerObject.transform.position; toMan.y = 0;
                string way = toMan.magnitude < 20 ? "not far from here" : FortHide.Compass(toMan) + " of here";
                Check(man != null && info2 != null && info2.hasEntryInTellMeAbout && info2.resourceType == TalkManager.QuestInfoResourceType.Thing && said.Contains(way),
                    "play fix: in " + village.SiteDetails.locationName + " the townsfolk point the way (" + way + "): " + said);
                Check(rumour != null && rumour.DaggerfallUnityItem != null && rumour.DaggerfallUnityItem.ItemName == FortHide.TopicName,
                    "play fix: the topic reads \"" + (rumour == null || rumour.DaggerfallUnityItem == null ? "?" : rumour.DaggerfallUnityItem.ItemName) + "\"");
                // Playtest: ask the village's own folk, through DFU's talk window.
                var folk = Object.FindObjectsOfType<MobilePersonNPC>().Where(x => x.isActiveAndEnabled).OrderBy(x => Vector3.Distance(x.transform.position, gm.PlayerObject.transform.position)).Take(3).ToList();
                int asked = 0, pointed = 0, decidedByDfu = 0;
                foreach (var npc in folk)
                {
                    gm.TalkManager.TalkToMobileNPC(npc); yield return new WaitForSecondsRealtime(0.6f);
                    var talk = DaggerfallUI.UIManager.TopWindow as DaggerfallTalkWindow;
                    int index = gm.TalkManager.ListTopicTellMeAbout.FindIndex(x => x.caption == FortHide.TopicName);
                    if (talk != null && index >= 0)
                    {
                        var entry = gm.TalkManager.ListTopicTellMeAbout[index];
                        bool knows = entry.npcKnowledgeAboutItem == TalkManager.NPCKnowledgeAboutItem.KnowsAboutItem;
                        if (knows != FortHide.Seen(gm.TalkManager.NameNPC)) decidedByDfu++;   // DFU's own roll, not Forts' decision
                        typeof(DaggerfallTalkWindow).GetMethod("SetTalkModeTellMeAbout", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(talk, null);
                        typeof(DaggerfallTalkWindow).GetMethod("SelectTopicFromTopicList", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(talk, new object[] { index, true });
                        yield return new WaitForSecondsRealtime(0.5f); yield return new WaitForEndOfFrame();
                        Shot("pf-talk-answer-" + asked);
                        if (knows) pointed++;
                    }
                    else if (asked == 0) { yield return new WaitForEndOfFrame(); Shot("pf-talk-window"); }
                    asked++; Run(); yield return new WaitForSecondsRealtime(0.3f);
                }
                Check(folk.Count == 0 || gm.TalkManager.ListTopicTellMeAbout != null, "playtest: asked " + asked + " townsfolk; " + pointed + " had seen the " + FortHide.TopicName + " (answers in pf-talk-answer-*.png)");
                // A villager who has seen him and likes the player: the direction itself, as DFU's talk window shows it.
                if (folk.Count > 0)
                {
                    gm.TalkManager.TalkToMobileNPC(folk[0]); yield return new WaitForSecondsRealtime(0.6f);
                    var talk = DaggerfallUI.UIManager.TopWindow as DaggerfallTalkWindow;
                    int index = gm.TalkManager.ListTopicTellMeAbout.FindIndex(x => x.caption == FortHide.TopicName);
                    if (talk != null && index >= 0)
                    {
                        var tm = typeof(TalkManager); var flags = BindingFlags.Instance | BindingFlags.NonPublic;
                        gm.TalkManager.ListTopicTellMeAbout[index].npcKnowledgeAboutItem = TalkManager.NPCKnowledgeAboutItem.KnowsAboutItem;
                        tm.GetField("reactionToPlayer_0_1_2", flags).SetValue(gm.TalkManager, 2);
                        tm.GetField("lastToneIndex", flags).SetValue(gm.TalkManager, DaggerfallTalkWindow.TalkToneToIndex(DaggerfallTalkWindow.TalkTone.Normal));
                        typeof(DaggerfallTalkWindow).GetMethod("SetTalkModeTellMeAbout", flags).Invoke(talk, null);
                        typeof(DaggerfallTalkWindow).GetMethod("SelectTopicFromTopicList", flags).Invoke(talk, new object[] { index, true });
                        yield return new WaitForSecondsRealtime(0.5f); yield return new WaitForEndOfFrame();
                        Shot("pf-talk-answer-friendly");
                    }
                    Run(); yield return new WaitForSecondsRealtime(0.3f);
                }
                Check(asked == 0 || decidedByDfu == 0, "playtest: who has seen him is Forts' decision for every villager asked, not DFU's commoner roll (" + decidedByDfu + " differ)");
                if (man != null)
                {
                    ((DaggerfallWorkshop.Game.Entity.EnemyEntity)man.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                    yield return new WaitForSecondsRealtime(2.5f); Run(); yield return new WaitForSecondsRealtime(1f);
                    var after = topic();
                    Check(after == null || !after.hasEntryInTellMeAbout, "play fix: with him dead the topic is gone");
                }
                qm.TombstoneQuest(nervous);
            }

            // Defence (owner playtest): the garrison fights the attackers, and two more soldiers come out.
            int besieged = FortQuests.Facts.Values.Where(f => f.Town).Select(f => f.Id).FirstOrDefault(id => id != daggerfallFort);
            yield return StartQuest(FortQuests.Defences[0], besieged, gm.PlayerGPS.CurrentRegionIndex, d => { });
            var defence = qm.GetAllActiveQuests().Select(u => qm.GetQuest(u)).FirstOrDefault(q => q != null && q.QuestName == FortQuests.Defences[0]);
            Check(defence != null, "play fix: a defence quest starts for " + FortMod.SiteName(besieged));
            if (defence != null)
            {
                yield return FastTravel(host, FortMod.SiteMapId(QuestFort.Fort(defence, new Symbol("_fort_"))));
                var held = host.GetLevel(QuestFort.Fort(defence, new Symbol("_fort_")));
                yield return new WaitForSecondsRealtime(1.5f);
                var raiders = held == null ? new System.Collections.Generic.List<QuestResourceBehaviour>() : held.GetComponentsInChildren<QuestResourceBehaviour>().Where(r => r.QuestUID == defence.UID).ToList();
                var fight = held == null ? null : held.GetComponents<FortDefence>().FirstOrDefault(d => d.Quest == defence.UID);
                Check(raiders.Count > 0 && raiders.All(r => r.IsAttackableByAI) && fight != null && fight.Extras.Count(x => x != null) == FortPlaceFoe.ExtraDefenders,
                    "play fix: " + raiders.Count + " attackers at " + (held == null ? "?" : held.name) + " can be fought by the garrison; " + (fight == null ? 0 : fight.Extras.Count) + " more soldiers came out");
                bool ai2 = gm.DisableAI; gm.DisableAI = false; gm.PlayerEntity.NoTargetMode = true;
                var defenders = held.Soldiers.Where(x => x != null).Concat(fight == null ? new FortSoldier[0] : fight.Extras.Where(x => x != null)).ToList();
                bool engaged = false;
                for (int i = 0; i < 20 && !engaged; i++)
                {
                    yield return new WaitForSecondsRealtime(0.5f);
                    engaged = defenders.Any(x => { var t = x.GetComponent<EnemySenses>().Target; return t != null && raiders.Any(r => r != null && r.gameObject == t.gameObject); });
                }
                Check(engaged, "play fix: the garrison turns on the attackers");
                gm.DisableAI = ai2; gm.PlayerEntity.NoTargetMode = false;
                qm.TombstoneQuest(defence);
            }

            // Back at Daggerfall Fort by fast travel: the noble and the rest are still there.
            var state = host.Population(daggerfallFort);
            Check(state.Enemies != null && state.Enemies.Length >= before, "play fix: Daggerfall Fort's saved actors survive the trip (" + (state.Enemies == null ? 0 : state.Enemies.Length) + " of " + before + ")");
            yield return FastTravel(host, FortMod.SiteMapId(daggerfallFort));
            fort = host.GetLevel(daggerfallFort); noble = NobleOf(fort);
            Check(noble != null, "play fix: Daggerfall Fort's noble is home after the trip (" + (noble == null ? "none" : noble.Title) + ")");

            // Lost record (an older save): a noble whose saved actor is gone is placed again.
            if (fort != null && noble != null)
            {
                state = host.Population(daggerfallFort); ulong id = state.Noble;
                yield return FastTravel(host, FortMod.SiteMapId(SiteNamed("Midbury Fort")));
                state.Enemies = state.Enemies.Where(e => e.loadID != id).ToArray();
                yield return FastTravel(host, FortMod.SiteMapId(daggerfallFort));
                noble = NobleOf(host.GetLevel(daggerfallFort));
                Check(noble != null, "play fix: a noble lost from an older save is placed again (" + (noble == null ? "none" : noble.Title) + ")");
            }
        }
    }
}
