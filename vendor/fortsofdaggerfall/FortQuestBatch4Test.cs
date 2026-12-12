using System.Collections;
using System.Linq;
using System.Reflection;
using DaggerfallConnect;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;

namespace FortsOfDaggerfall
{
    // "fortquests" mode, batch 4 (0.21.2): fort quests from vanilla quest-givers - the pool rows, every pool quest parsing from
    // DFU's own lists, and the new conditions played at real forts (cleared, cache taken, dispatch delivered).
    public static partial class FortSelfTest
    {
        // 1.0.9: the fort's living foes (not its soldiers, captives or prisoners), and killing them all.
        static bool Foes(FortLevel level)
        {
            return level.GetComponentsInChildren<DaggerfallEnemy>().Any(e => { var b = e.GetComponent<DaggerfallEntityBehaviour>(); return b != null && b.Entity != null && b.Entity.CurrentHealth > 0 && !level.Bystander(e); });
        }
        static void Slay(FortLevel level)
        {
            if (level != null) foreach (var e in level.GetComponentsInChildren<DaggerfallEntityBehaviour>()) if (e.Entity is EnemyEntity && !level.Bystander(e.GetComponent<DaggerfallEnemy>())) ((EnemyEntity)e.Entity).SetHealth(0);
        }
        // Empties a chest the way a player does: in the loot window, which DFU closes by removing an empty chest.
        static IEnumerator LootAll(DaggerfallLoot chest)
        {
            var ui = DaggerfallUI.Instance; ui.InventoryWindow.LootTarget = chest; DaggerfallUI.UIManager.PushWindow(ui.InventoryWindow);
            yield return new WaitForSecondsRealtime(1f);
            while (chest.Items.Count > 0) { var item = chest.Items.GetItem(0); chest.Items.RemoveItem(item); GameManager.Instance.PlayerEntity.Items.AddItem(item); }
            ui.InventoryWindow.CloseWindow(); yield return new WaitForSecondsRealtime(0.5f);
            ui.PopToHUD(); GameManager.Instance.PauseGame(false); yield return new WaitForSecondsRealtime(2f);
        }
        // To a town fort and back; whileAway sees the fort's record once the player has left.
        static IEnumerator AwayAndBack(FortMod host, int fort, System.Action<FortPopulation> whileAway)
        {
            int away = FortQuests.Facts.Values.Where(f => f.Town && f.Id != fort).Select(f => f.Id).First();
            host.Travel(away); yield return Wait(host);
            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
            whileAway(host.Population(fort));
            host.Travel(fort); yield return Wait(host);
            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); yield return new WaitForSecondsRealtime(2.5f);
        }

        static IEnumerator ExerciseBatch4(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; int region = gm.PlayerGPS.CurrentRegionIndex;
            System.Func<string, Quest> running = name => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name);
            var questor = default(StaticNPC.NPCData);
            FortQuestPools.Refresh();
            var rows = new[] { FortQuestPools.LordRow, FortQuestPools.LairRow, FortQuestPools.ConjurerRow, FortQuestPools.TownRow, FortQuestPools.CityRow };
            Check(rows.All(r => qm.PlacesTable.HasValue(r)), "pools: the fort rows for vanilla quest-givers are ready");
            foreach (var row in rows)
                try { var probe = new Place(new Quest(), "Place _fort_ permanent " + row); Debug.Log("[Forts] pool row " + row + " = " + qm.PlacesTable.GetValue("p1", row) + " -> " + probe.SiteDetails.locationName); }
                catch (System.Exception e) { Debug.Log("[Forts] pool row " + row + " = " + qm.PlacesTable.GetValue("p1", row) + " failed: " + e); }
            var pool = new[] { "FODGWB01", "FODKWB01", "FODDBC01", "FODTRC01", "FODTUD01", "FODGCJ01", "FODTCC01", "FODNSG01", "FODCSF01", "FODCOR01", "FODCRA01" };
            var parsed = pool.Where(n => gm.QuestListsManager.GetQuest(n) != null).ToArray();
            Check(parsed.Length == pool.Length, "pools: every quest is in DFU's lists and parses (" + parsed.Length + "/" + pool.Length + ")");

            // Banish the conjurers: nothing hostile left in a conjurer tower.
            // 1.0.9: one with a captured soldier's cage if any (user report: the caged soldier had to die for the tower to be clear).
            int tower = FortQuests.Facts.Values.Where(f => f.Conjurer).Select(f => f.Id).OrderBy(id => FortDeck.HasCaptive(id) ? 0 : 1).FirstOrDefault();
            FortQuestPools.Refresh();
            qm.PlacesTable.SetValue("p1", FortQuestPools.ConjurerRow, FortMod.DfuId(tower).ToString());
            yield return StartQuest("FODGCJ01", 0, region, d => questor = d);
            var conjurers = running("FODGCJ01");
            if (tower != 0 && conjurers != null && host.Travel(tower).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                var level = host.GetLevel(tower);
                Check(level != null && !conjurers.GetTask(new Symbol("_clear_")).IsTriggered, "conjurers: " + FortMod.SiteName(tower) + " is not clear on arrival");
                var caged = level == null ? new System.Collections.Generic.List<DaggerfallEntityBehaviour>() : level.Captives.Where(w => w != null).Select(w => w.GetComponent<DaggerfallEntityBehaviour>()).ToList();
                Debug.Log("[Forts] conjurers: " + FortMod.SiteName(tower) + " captive cage " + FortDeck.HasCaptive(tower) + ", " + caged.Count + " caged");
                foreach (var w in level == null ? new FortSoldier[0] : level.Captives.Where(w => w != null).ToArray()) Object.DestroyImmediate(w);   // as if DFU had rebuilt them
                if (level != null) foreach (var e in level.GetComponentsInChildren<DaggerfallEntityBehaviour>()) if (e.Entity is EnemyEntity && !level.Bystander(e.GetComponent<DaggerfallEnemy>())) ((EnemyEntity)e.Entity).SetHealth(0);
                yield return new WaitForSecondsRealtime(2.5f);
                Check(conjurers.GetTask(new Symbol("_clear_")).IsTriggered, "conjurers: with every conjurer and daedra dead the tower is clear");
                Check(caged.All(c => c != null && c.Entity != null && c.Entity.CurrentHealth > 0), "conjurers: the caged soldiers live and are no quest target (" + caged.Count + ")");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running("FODGCJ01") == null, "conjurers: the Mages Guild pays");
                // 1.0.9 (user report): taken again, the cleared tower fills with new conjurers instead of paying on arrival.
                qm.PlacesTable.SetValue("p1", FortQuestPools.ConjurerRow, FortMod.DfuId(tower).ToString());
                yield return StartQuest("FODGCJ01", 0, region, d => questor = d);
                var again = running("FODGCJ01");
                if (again != null && host.Travel(tower).StartsWith("Travelling to"))
                {
                    yield return Wait(host);
                    yield return new WaitForSecondsRealtime(2.5f);
                    Check(host.GetLevel(tower) != null && !again.GetTask(new Symbol("_clear_")).IsTriggered, "conjurers: taken again, " + FortMod.SiteName(tower) + " has new conjurers");
                }
                else Check(false, "conjurers: the quest can be taken again for the cleared tower");
            }
            else Check(false, "conjurers: the quest starts and a conjurer tower can be reached");

            // Lift the cache: an emptied chest, the lord alive.
            int cacheFort = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id));
            qm.PlacesTable.SetValue("p1", FortQuestPools.LordRow, FortMod.DfuId(cacheFort).ToString());
            yield return StartQuest("FODTCC01", 0, region, d => questor = d);
            var cache = running("FODTCC01");
            if (cache != null && host.Travel(cacheFort).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                var level = host.GetLevel(cacheFort);
                var chest = level == null ? null : level.GetComponentsInChildren<DaggerfallLoot>(true).FirstOrDefault(l => l.name == "Hidden cache chest" || l.name == "Sconce niche chest")
                    ?? level.GetComponentsInChildren<DaggerfallLoot>(true).FirstOrDefault(l => l.ContainerType == LootContainerTypes.RandomTreasure);
                Check(chest != null, "cache: " + FortMod.SiteName(cacheFort) + " has a cache or chest (" + (chest == null ? "none" : chest.name) + ")");
                if (chest != null)
                {
                    yield return LootAll(chest);   // 1.0.9: through the loot window, which used to destroy the emptied chest
                    Check(cache.GetTask(new Symbol("_lifted_")).IsTriggered && !FortQuests.LordSlain(cacheFort), "cache: emptying it, the lord alive, does the job");
                    yield return Report(questor);
                    Check(running("FODTCC01") == null, "cache: the Thieves Guild pays");
                    // 1.0.9 (user report): taken again, the cache is full again; left empty, it fills 30 days on.
                    qm.PlacesTable.SetValue("p1", FortQuestPools.LordRow, FortMod.DfuId(cacheFort).ToString());
                    yield return StartQuest("FODTCC01", 0, region, d => questor = d);
                    var again = running("FODTCC01");
                    yield return new WaitForSecondsRealtime(2.5f);
                    Check(again != null && !again.GetTask(new Symbol("_lifted_")).IsTriggered && chest != null && chest.gameObject.activeSelf && chest.Items.Count > 0,
                        "cache: taken again, the cache is full (" + (chest == null ? "gone" : chest.Items.Count + " items") + ")");
                    if (chest != null) yield return LootAll(chest);
                    Check(again != null && again.GetTask(new Symbol("_lifted_")).IsTriggered, "cache: emptied again, the second job is done");
                    if (again != null) { yield return Report(questor); }
                    bool stamped = false;
                    yield return AwayAndBack(host, cacheFort, s => { stamped = s.CacheTakenAt != 0; if (stamped) s.CacheTakenAt -= 31UL * 1440; });
                    var back = host.GetLevel(cacheFort);
                    var chests = back == null ? null : FortCacheTaken.Chests(back);
                    Check(stamped && chests != null && chests.Count > 0 && chests.All(l => l.Items.Count > 0),
                        "cache: left empty, it is full again 30 days on (noted " + stamped + ", " + (chests == null ? "no fort" : chests.Count + " chests") + ")");
                }
            }

            // 1.0.9 (user report): Cleanse the Dead - a lair cleared, taken again, and its new dead 30 days after it was left cleared.
            int lair = FortQuests.Facts.Values.Where(f => f.Lair && FortConquest.Holder(f.Id) == null).Select(f => f.Id).FirstOrDefault();
            qm.PlacesTable.SetValue("p1", FortQuestPools.LairRow, FortMod.DfuId(lair).ToString());
            yield return StartQuest("FODTUD01", 0, region, d => questor = d);
            var cleanse = running("FODTUD01");
            if (lair != 0 && cleanse != null && host.Travel(lair).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                var level = host.GetLevel(lair);
                Check(level != null && Foes(level) && !cleanse.GetTask(new Symbol("_clear_")).IsTriggered, "lair: " + FortMod.SiteName(lair) + " is not clear on arrival");
                Slay(level); yield return new WaitForSecondsRealtime(2.5f);
                Check(cleanse.GetTask(new Symbol("_clear_")).IsTriggered, "lair: with its dead laid to rest the lair is clear");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running("FODTUD01") == null, "lair: the temple pays");
                qm.PlacesTable.SetValue("p1", FortQuestPools.LairRow, FortMod.DfuId(lair).ToString());
                yield return StartQuest("FODTUD01", 0, region, d => questor = d);
                var again = running("FODTUD01");
                yield return new WaitForSecondsRealtime(2.5f);
                Check(again != null && Foes(level) && !again.GetTask(new Symbol("_clear_")).IsTriggered, "lair: taken again, " + FortMod.SiteName(lair) + " has new dead");
                Slay(level); yield return new WaitForSecondsRealtime(2.5f);
                Check(again != null && again.GetTask(new Symbol("_clear_")).IsTriggered, "lair: cleared again, the second job is done");
                if (again != null) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return Report(questor); }
                bool stamped = false;
                yield return AwayAndBack(host, lair, s => { stamped = s.ClearedAt != 0; if (stamped) s.ClearedAt -= 31UL * 1440; });
                var back = host.GetLevel(lair);
                Check(stamped && back != null && Foes(back), "lair: left cleared, new dead 30 days on (noted " + stamped + ")");
            }
            else Check(false, "lair: the quest starts and a lair can be reached");

            // Supply the garrison: the dispatches handed to a town fort's noble.
            int town = FortQuests.Facts.Values.Where(f => f.Town).Select(f => f.Id).First();
            qm.PlacesTable.SetValue("p1", FortQuestPools.TownRow, FortMod.DfuId(town).ToString());
            yield return StartQuest("FODNSG01", 0, region, d => questor = d);
            var supply = running("FODNSG01");
            if (supply != null && host.Travel(town).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);   // arrival popups pause the quests
                var level = host.GetLevel(town);
                var noble = level == null ? null : level.GetComponentsInChildren<FortNoble>().FirstOrDefault();
                Check(noble != null && noble.Fort == level, "supply: " + FortMod.SiteName(town) + "'s noble is there");
                if (noble != null)
                {
                    FortNoble.LastClicked = noble; FortNoble.LastClickedAt = Time.realtimeSinceStartup;
                    yield return new WaitForSecondsRealtime(1.5f);
                    Check(supply.GetTask(new Symbol("_delivered_")).IsTriggered, "supply: talking to the noble with the dispatches delivers them");
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                    yield return Report(questor);
                    Check(running("FODNSG01") == null, "supply: the noble who sent them pays");
                }
            }
            else Check(false, "supply: the quest starts and its town fort can be reached");

            // 0.26.0: raiders in a city fort's yard (FODCRA01), driven out beside its soldiers.
            int cityFort = FortMod.SiteIds.First(id => id >= FortLevel.FirstCityFortId && id <= FortLevel.LastCityFortId);
            qm.PlacesTable.SetValue("p1", FortQuestPools.CityRow, FortMod.DfuId(cityFort).ToString());
            yield return StartQuest("FODCRA01", 0, region, d => questor = d);
            var raid = running("FODCRA01");
            if (raid != null && host.Travel(cityFort).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(2f);
                var level = host.GetLevel(cityFort);
                var raiders = level == null ? new DaggerfallEntityBehaviour[0] : level.GetComponentsInChildren<DaggerfallEntityBehaviour>()
                    .Where(e => e.GetComponent<QuestResourceBehaviour>() != null).ToArray();
                Check(raiders.Length == 5, "city raiders: five raiders wait in " + FortMod.SiteName(cityFort) + "'s yard (" + raiders.Length + ")");
                foreach (var e in raiders) ((EnemyEntity)e.Entity).SetHealth(0);
                yield return new WaitForSecondsRealtime(2.5f);
                Check(raid.GetTask(new Symbol("_held_")).IsTriggered, "city raiders: with the raiders dead the fort is held");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running("FODCRA01") == null, "city raiders: the noble who sent you pays");
            }
            else Check(false, "city raiders: the quest starts and its city fort can be reached");
        }

        // Batch 3 (0.21.2): Open the gates, played at a real fort at night; the spy quest parses (its hunt needs a palace).
        static IEnumerator ExerciseBatch3(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; int region = gm.PlayerGPS.CurrentRegionIndex;
            System.Func<string, Quest> running = name => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name);
            var questor = default(StaticNPC.NPCData);
            int fort = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id));
            Check(FortQuests.FortQuest(FortQuests.OpenGates, fort, 0) != null && FortQuests.FortQuest(FortQuests.Spy, 0, 0) != null, "batch 3: open the gates and the palace spy parse");
            yield return StartQuest(FortQuests.OpenGates, fort, region, d => questor = d);
            var gates = running(FortQuests.OpenGates);
            if (gates == null || !host.Travel(fort).StartsWith("Travelling to")) { Check(false, "gates: the quest starts and its fort can be reached"); yield break; }
            yield return Wait(host);
            var level = host.GetLevel(fort);
            var now = DaggerfallUnity.Instance.WorldTime.Now;
            now.RaiseTime(((22 - now.Hour + 24) % 24) * 3600);   // night
            level.Gate.Open(); yield return new WaitForSecondsRealtime(5f);
            int allies = Object.FindObjectsOfType<FortSoldier>().Count(s => s.GetComponent<DaggerfallEntityBehaviour>().Entity.Team == MobileTeams.PlayerAlly);
            Check(gates.GetTask(new Symbol("_opened_")).IsTriggered && allies >= 4, "gates: the portcullis raised at night lets in the Marshal's soldiers (" + allies + " allies)");
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            if (level.Leader != null) ((EnemyEntity)level.Leader.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
            yield return new WaitForSecondsRealtime(2.5f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
            Check(gates.GetTask(new Symbol("_taken_")).IsTriggered, "gates: with the lord dead the fort is taken");
            yield return Report(questor);
            Check(running(FortQuests.OpenGates) == null, "gates: the Marshal pays");
            yield return ExerciseSpy(host);
        }

        // The spy in the palace, played in a real palace (the hunt runs only inside the questor's own palace): questioned, the agent
        // slips; accused, he fights and dies, and the Marshal pays. A second hunt: an honest guard accused fails it.
        static IEnumerator ExerciseSpy(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; var ts = TownSoldiers.Instance;
            System.Func<string, Quest> running = name => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name);
            var enter = typeof(PlayerActivate).GetMethod("TransitionInterior", BindingFlags.Instance | BindingFlags.NonPublic);
            bool inPalace = false;
            foreach (var city in new[] { "Dwynnen", "Anticlere", "Shornhelm", "Camlorn", "Northmoor", "Menevia", "Alcaire", "Koegria", "Kambria", "Urvaius", "Ykalon", "Gavaudon", "Tulune", "Glenpoint", "Ilessan Hills", "Phrygias", "Daenia" })
            {
                DFLocation location;
                if (!DaggerfallUnity.Instance.ContentReader.GetLocation(city, city, out location)) continue;
                var hdr = location.Exterior.RecordElement.Header; gm.PlayerEnterExit.RespawnPlayer(hdr.X, hdr.Y, false, true); yield return Wait(host); Run();
                var dir = gm.StreamingWorld.GetCurrentBuildingDirectory(); DaggerfallStaticDoors owner = null; StaticDoor door = new StaticDoor();
                foreach (var d in gm.StreamingWorld.CurrentPlayerLocationObject.GetComponentsInChildren<DaggerfallStaticDoors>())
                    foreach (var sd in d.Doors)
                    {
                        BuildingSummary s;
                        if (owner == null && sd.doorType == DoorTypes.Building && dir != null && dir.GetBuildingSummary(sd.buildingKey, out s) && s.BuildingType == DFLocation.BuildingTypes.Palace) { owner = d; door = sd; }
                    }
                if (owner == null) { Debug.Log("[Forts] spy: " + city + " has no palace building"); continue; }
                gm.PlayerGPS.DiscoverBuilding(door.buildingKey); enter.Invoke(gm.PlayerActivate, new object[] { owner.transform, door, false });
                yield return Wait(host); Run();
                for (int i = 0; i < 10 && (ts.Inside.Count < 2 || ts.Marshal == null); i++) yield return new WaitForSecondsRealtime(0.5f);
                if (ts.Marshal != null && ts.Marshal.GetComponent<FortNoble>() != null && ts.Inside.Count(g => g != null && g != ts.Marshal) >= 2) { inPalace = true; break; }
                Debug.Log("[Forts] spy: " + city + " palace has " + ts.Inside.Count + " soldiers" + (ts.Marshal == null ? ", no Marshal" : ""));
            }
            Check(inPalace, "spy: in a palace with its Marshal and at least two guards");
            if (!inPalace) yield break;

            var npc = ts.Marshal.GetComponent<FortNoble>().Npc; var questor = npc.Data;
            System.Func<Quest> start = () =>
            {
                qm.LastNPCClicked = npc;
                var q = FortQuests.FortQuest(FortQuests.Spy, 0, questor.factionID);
                if (q != null) qm.StartQuest(q);
                return q;
            };
            // First hunt: an honest guard wrongly accused ends it badly (needs the two guards alive).
            var quest = start(); yield return new WaitForSecondsRealtime(1f); Run(); yield return new WaitForSecondsRealtime(1.5f); Run();
            var hunt = quest == null ? null : FortSpy.Of(quest.UID);
            var guards = ts.Inside.Where(g => g != null && g != ts.Marshal).ToList();
            var suspects = guards.Select(g => g.GetComponent<FortSuspect>()).ToList();
            Check(hunt != null && hunt.Agent != null && suspects.All(s => s != null && s.Hunt == hunt) && suspects.Count(s => s.IsSpy) == 1,
                "spy: the hunt is on among " + guards.Count + " palace guards, one of them the agent");
            if (hunt == null || hunt.Agent == null) yield break;
            int spyAt = suspects.FindIndex(s => s.IsSpy);
            string slip = hunt.Answer(true, spyAt);
            Check(slip.Contains("I mean") && !hunt.Answer(false, (spyAt + 1) % guards.Count).Contains("I mean"),
                "spy: questioned, the agent slips (" + slip.Substring(0, Mathf.Min(60, slip.Length)) + "...), an honest guard does not");
            var honest = suspects.First(s => !s.IsSpy);
            int rep = gm.PlayerEntity.FactionData.GetReputation(questor.factionID);
            hunt.Accuse(honest.GetComponent<FortSoldier>(), false); yield return new WaitForSecondsRealtime(1f); Run(); yield return new WaitForSecondsRealtime(1.5f); Run();
            Check(running(FortQuests.Spy) == null && gm.PlayerEntity.FactionData.GetReputation(questor.factionID) < rep, "spy: an honest guard wrongly accused ends the hunt, and the court thinks less of you");

            // Second hunt in the same visit: it takes over the guards; the agent, accused, fights and dies; the Marshal pays.
            quest = start(); yield return new WaitForSecondsRealtime(1f); Run(); yield return new WaitForSecondsRealtime(1.5f); Run();
            hunt = quest == null ? null : FortSpy.Of(quest.UID);
            Check(hunt != null && hunt.Agent != null && hunt.Agent.GetComponent<FortSuspect>() != null && hunt.Agent.GetComponent<FortSuspect>().Hunt == hunt,
                "spy: a second hunt in the same visit takes over the guards");
            if (hunt == null || hunt.Agent == null) yield break;
            hunt.Accuse(hunt.Agent, true); yield return new WaitForSecondsRealtime(1f); Run();
            var motor = hunt.AgentBody == null ? null : hunt.AgentBody.GetComponent<EnemyMotor>();
            Check(motor != null && motor.IsHostile && hunt.AgentBody.GetComponent<FortSoldier>() == null, "spy: accused, the agent draws his blade (his comrades do not take his side)");
            if (hunt.AgentBody != null) ((EnemyEntity)hunt.AgentBody.Entity).SetHealth(0);
            yield return new WaitForSecondsRealtime(2.5f); Run(); yield return new WaitForSecondsRealtime(1f); Run();
            Check(quest.GetTask(new Symbol("_unmasked_")).IsTriggered, "spy: the agent is dead");
            yield return Report(questor); Run(); yield return new WaitForSecondsRealtime(1f);
            // The gold waits in DFU's reward window; the quest's end is the payment, as in the other Marshal checks.
            Check(running(FortQuests.Spy) == null, "spy: the Marshal pays for the agent (qgclicked " + quest.GetTask(new Symbol("_qgclicked_")).IsTriggered + ")");
        }
    }
}
