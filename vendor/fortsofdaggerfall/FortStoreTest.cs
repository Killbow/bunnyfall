using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // "fortstore" mode (0.9.1 playtest round): the owner's playtest crashed entering Gildercross's general store after
    // talking to a stall keeper, so every building of every town fort is entered and left; plus this round's changes:
    // stall menus without Room, side gatehouses, Fort Vocco's guards and bell ladder, Fort Bodius's rooms, prisoner exit,
    // planks falling past the player.
    public static partial class FortSelfTest
    {
        static bool storeMode, guardMode;
        static readonly string[] townSlugs = { "gildercross", "pinewatch", "amberholt", "applewick", "brackenford", "vocco", "cobbleford", "greenmantle",
            "harrowmere", "heatherward", "highcross", "lanternbridge", "mageshold", "mistvale", "rochemont", "rushwater", "thornmere", "willowmarch" };
        static readonly string[] keepSlugs = { "rookwatch", "briarhook", "saltwatch", "fenward", "ashgate", "rimebank", "redoubt", "sablemere", "cinderkeep",
            "marshglass", "foxbarrow", "greycliff", "duskfall", "wrenhold", "ravenscar", "hollowmere", "blackmoor", "stonecroft", "tuskhold", "bodius" };
        static IEnumerator ShowGate(FortLevel f, FortLevel.SideGateInfo g, string label)
        {
            FortMod.Warp(f.transform.TransformPoint(g.Centre + g.Inside * 7) + Vector3.up * 0.2f, Mathf.Atan2(-g.Inside.x, -g.Inside.z) * Mathf.Rad2Deg);
            yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot(label + "-inside");
            FortMod.Warp(f.transform.TransformPoint(g.Centre - g.Inside * 7) + Vector3.up * 0.2f, Mathf.Atan2(g.Inside.x, g.Inside.z) * Mathf.Rad2Deg);
            yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot(label + "-outside");
        }
        static IEnumerator ExerciseStores(FortMod host)
        {
            var gm = GameManager.Instance; var enter = typeof(PlayerActivate).GetMethod("TransitionInterior", BindingFlags.Instance | BindingFlags.NonPublic);
            int townGates = 0, shut = 0, barred = 0; bool shownTown = false, shownShut = false, shownBarred = false;
            foreach (var slug in guardMode ? new[] { "vocco" } : townSlugs)
            {
                yield return Visit(host, slug); var f = Nearest(); Run();
                Check(f != null && f.Plan.Town, "store: " + slug + " streams as a town"); if (f == null) continue;
                // Stall keepers: DFU's click does not see their data; our menu has no Room.
                var keepers = f.GetComponentsInChildren<FortStallKeeper>();
                Check(keepers.All(k => k.GetComponent<StaticNPC>() == null && k.Npc != null && k.Npc.Data.factionID == 510), "store: " + slug + " has " + keepers.Length + " stall keepers with their own menu");
                if (keepers.Length > 0)
                {
                    keepers[0].Activate(new RaycastHit()); yield return null;
                    var top = DaggerfallUI.UIManager.TopWindow as FortStallWindow;
                    Check(top != null, "store: " + slug + " stall keeper opens the street stall menu (no Room)");
                    if (top != null && slug == "gildercross") { yield return new WaitForEndOfFrame(); Shot("store-stall-menu"); }
                    Run();
                }
                if (slug == "gildercross")
                    Check(f.GetComponentsInChildren<DaggerfallBillboard>(true).Any(b => b.Summary.Archive == 182 && b.Summary.Record == 20 && b.GetComponent<FortStallKeeper>() != null) &&
                        !f.GetComponentsInChildren<DaggerfallBillboard>(true).Any(b => b.Summary.Archive == 10014 && b.Summary.Record == 1),
                        "store: Gildercross's kneeling Argonian stall keeper is now the vanilla tavern woman 182/20");
                foreach (var g in f.SideGates)
                {
                    townGates++; Check(g.Kind == FortLevel.SideGateTown && g.Mover != null && g.Ladder != null, "gate: " + slug + " side gatehouse is a town gate with a ladder");
                    if (!shownTown) { shownTown = true; yield return ShowGate(f, g, "gate-town-" + slug); }
                }
                var doors = f.transform.parent.GetComponentInChildren<DaggerfallStaticDoors>();
                if (doors == null) continue;
                foreach (int key in doors.Doors.Select(d => d.buildingKey).Distinct().ToList())
                {
                    int index = Array.FindIndex(doors.Doors, d => d.buildingKey == key);
                    gm.PlayerGPS.DiscoverBuilding(key);
                    Debug.Log("[Forts] store: entering " + slug + " building " + key);
                    enter.Invoke(gm.PlayerActivate, new object[] { doors.transform, doors.Doors[index], false });
                    yield return Wait(host);
                    Check(gm.PlayerEnterExit.IsPlayerInsideBuilding, "store: " + slug + " " + gm.PlayerEnterExit.BuildingType + " (" + key + ") entered");
                    if (gm.PlayerEnterExit.IsPlayerInsideBuilding) { gm.PlayerEnterExit.TransitionExterior(); yield return Wait(host); }
                    f = Nearest(); doors = f != null ? f.transform.parent.GetComponentInChildren<DaggerfallStaticDoors>() : null; if (doors == null) break;
                }
                if (slug == "vocco" && f != null)
                {
                    var guards = f.Soldiers.Where(s => s != null && s.Posted).ToList();
                    Check(guards.Count == 2, "vocco: two posted soldiers guard the keep door");
                    bool ai = gm.DisableAI; gm.DisableAI = false; yield return new WaitForSecondsRealtime(3);   // guards act only with AI on, as in play
                    foreach (var g in guards) { RaycastHit bh; bool wall = Physics.Raycast(g.transform.position, -g.transform.forward, out bh, 0.9f, ~(1 << g.gameObject.layer), QueryTriggerInteraction.Ignore);
                        Debug.Log("[Forts] guard pos=" + f.transform.InverseTransformPoint(g.transform.position) + " home=" + f.transform.InverseTransformPoint(g.Home) + " yaw=" + g.transform.eulerAngles.y + " post=" + g.PostYaw + " fortYaw=" + f.transform.eulerAngles.y + " wall=" + (wall ? bh.collider.name + "@" + bh.distance.ToString("0.00") : "none") + " " + g.State); }
                    yield return new WaitForSecondsRealtime(3);
                    foreach (var g in guards) Debug.Log("[Forts] guard after pos=" + f.transform.InverseTransformPoint(g.transform.position) + " home=" + f.transform.InverseTransformPoint(g.Home) + " yaw=" + g.transform.eulerAngles.y + " post=" + g.PostYaw + " " + g.State);   // diagnostic: shows why the stand-still check below fails when it does
                    Check(guards.All(s => s != null && new Vector2(s.transform.position.x - s.Home.x, s.transform.position.z - s.Home.z).magnitude < 0.3f &&
                        Mathf.Abs(Mathf.DeltaAngle(s.transform.eulerAngles.y, s.PostYaw)) < 2 &&
                        Physics.Raycast(s.transform.position, -s.transform.forward, 0.9f, ~(1 << s.gameObject.layer), QueryTriggerInteraction.Ignore)),
                        "vocco: the door guards stand still, backs to the keep wall, facing out");
                    gm.DisableAI = ai;
                    Check(f.BellLadder != null, "vocco: a ladder climbs the bell tower to the belfry");
                    var throne = f.GetComponentsInChildren<Transform>().FirstOrDefault(t => t.name == "Lord's throne");
                    var keep = f.Plan.Buildings.Single(b => b.Kind == 38);
                    float keepX = (keep.X + keep.Width / 2f) * f.Plan.Cell - f.Plan.Width * f.Plan.Cell / 2;
                    Check(throne != null && Mathf.Abs(throne.localPosition.x - keepX) < 0.05f, "vocco: the throne faces the keep door on its axis");
                    if (guards.Count > 0) { var s = guards[0]; FortMod.Warp(s.transform.position + s.transform.forward * 5 + Vector3.down * .9f, s.PostYaw + 180); yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("vocco-door-guards"); }
                    if (f.BellLadder != null) { var l = f.BellLadder.transform; FortMod.Warp(l.position + l.forward * 3 + Vector3.up * 0.1f, Mathf.Atan2(-l.forward.x, -l.forward.z) * Mathf.Rad2Deg); yield return new WaitForSecondsRealtime(.6f); Face(Mathf.Atan2(-l.forward.x, -l.forward.z) * Mathf.Rad2Deg, -35); yield return new WaitForEndOfFrame(); Shot("vocco-bell-ladder"); }
                }
            }
            if (!guardMode) Check(townGates > 0, "gate: " + townGates + " walled side gatehouses in towns became town gates");
            if (guardMode) yield break;
            foreach (var slug in keepSlugs)
            {
                yield return Visit(host, slug); var f = Nearest(); Run(); if (f == null) continue;
                foreach (var g in f.SideGates)
                {
                    Check((g.Kind == FortLevel.SideGatePortcullis && g.Mover != null && g.Mover.Motion.State.Value < 0.01f) || (g.Kind == FortLevel.SideGateBarrier && g.Barrier != null && !g.Barrier.IsBroken),
                        "gate: " + slug + " side gatehouse is " + (g.Kind == FortLevel.SideGatePortcullis ? "a shut portcullis" : "barred by a nailed barrier"));
                    if (g.Kind == FortLevel.SideGatePortcullis) { shut++; if (!shownShut) { shownShut = true; yield return ShowGate(f, g, "gate-shut-" + slug); } }
                    else
                    {
                        barred++;
                        if (!shownBarred)
                        {
                            shownBarred = true; yield return ShowGate(f, g, "gate-barrier-" + slug);
                            int hits = 0; g.Barrier.Hit += () => hits++;
                            for (int i = 0; i < 7; i++) g.Barrier.Damage();
                            Check(hits == 7 && !g.Barrier.IsBroken, "gate: seven blows sound on the barrier and it holds");
                            g.Barrier.Damage(); yield return new WaitForSecondsRealtime(2.5f);
                            Check(g.Barrier.IsBroken, "gate: the eighth blow breaks the barrier");
                            yield return new WaitForEndOfFrame(); Shot("gate-barrier-broken");
                        }
                    }
                }
                if (slug == "sablemere" && f.OuterBarricade != null)
                {
                    // Planks broken with the player right in front of them land on the ground, not on the player.
                    var planks = f.transform.Find("Outer winch planks"); Vector3 at = planks.position;
                    FortMod.Warp(at - planks.forward * 0.9f + Vector3.down * 1.3f, Mathf.Atan2(planks.forward.x, planks.forward.z) * Mathf.Rad2Deg); yield return new WaitForSecondsRealtime(.3f);
                    for (int i = 0; i < 4; i++) f.OuterBarricade.Damage();
                    var falling = f.GetComponentsInChildren<DungeonDebris>().ToList(); yield return new WaitForSecondsRealtime(3f);
                    Check(falling.Count >= 3 && falling.All(d => d != null && d.transform.position.y < at.y - 0.8f), "planks: boards broken in the player's face still fall to the ground");
                }
                if (slug == "bodius")
                {
                    var heaps = f.GetComponentsInChildren<DaggerfallLoot>().Where(l => l.name.StartsWith("Warlord's coin heap")).ToList();
                    Check(heaps.Count == 4 && heaps.All(h => h.Items.Count > 0), "bodius: four lootable coin heaps in the throne room");
                    Check(f.Companions.Count == 8 && !f.Companions.Any(c => c.GetComponent<DaggerfallBillboard>().Summary.Archive == 184 && c.GetComponent<DaggerfallBillboard>().Summary.Record == 27), "bodius: eight companions, the seated one removed");
                    var big = f.Companions.Where(c => c.GetComponent<DaggerfallBillboard>().Summary.Archive == 186).ToList();
                    Check(big.All(c => c.GetComponent<Renderer>().bounds.size.y < 2.3f), "bodius: the 186 companions are of normal size (" + string.Join(",", big.Select(c => c.GetComponent<Renderer>().bounds.size.y.ToString("0.00")).ToArray()) + " m)");
                    if (heaps.Count > 0) { FortMod.Warp(f.Throne.transform.position + f.Throne.transform.forward * 6 + Vector3.up * 0.1f, f.Throne.transform.eulerAngles.y + 180); yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("bodius-throne-room"); }
                    var w = f.PrisonerWalkers.FirstOrDefault(x => x != null && x.Route.Count > 0);
                    if (w != null)
                    {
                        var talk = w.GetComponent<FortPrisonerTalk>(); Vector3 exit = w.Route.Last(); float height = w.GetComponent<CharacterController>().height;
                        talk.Cage.Mover.Toggle(); yield return new WaitForSecondsRealtime(14);
                        float dist = Vector3.Distance(new Vector3(w.transform.position.x, 0, w.transform.position.z), new Vector3(exit.x, 0, exit.z));
                        Check(dist < 2.95f && w.Route.Count == 0, "prisoner: she walks out through the cage door (" + dist.ToString("0.0") + " m from the way out), stands " + height.ToString("0.00") + " m");
                        FortMod.Warp(w.transform.position + Vector3.back * 3.5f + Vector3.down * .5f, 0); yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("prisoner-freed");
                    }
                }
            }
            Check(shut + barred > 0, "gate: dungeon forts' walled side gatehouses: " + shut + " shut portcullises, " + barred + " barriers");
            var townsfolk = UnityEngine.Object.FindObjectsOfType<MobilePersonNPC>().Select(n => n.GetComponentInChildren<Renderer>()).Where(r => r != null).Select(r => r.bounds.size.y).ToList();
            Debug.Log("[Forts] walking townsfolk heights here: " + string.Join(",", townsfolk.Select(h => h.ToString("0.00")).ToArray()));
            Check(InputManager.Instance.enabled == false, "unattended test kept hardware input disabled");
        }
    }
}
