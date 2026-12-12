using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // "fortfeatures" mode (0.19.0): visits every fort, records its dealt features, checks the spread is varied, and exercises each
    // feature once where it first turns up (screenshots: feature-*).
    public static partial class FortSelfTest
    {
        static bool featureMode;
        static IEnumerable<string> MapNotes(string place)
        {
            string title = "Treasure map for " + place + ". ";
            return GameManager.Instance.PlayerEntity.Notebook.GetNotes().Select(note => string.Join(" ", note.Skip(2)
                .Where(token => !string.IsNullOrEmpty(token.text)).Select(token => token.text.Trim())))
                .Where(note => note.StartsWith(title, System.StringComparison.Ordinal));
        }
        static void Heal() { var p = GameManager.Instance.PlayerEntity; p.GodMode = false; p.MaxHealth = 400; p.CurrentHealth = p.MaxHealth; }   // traps must hurt, never kill the run
        static IEnumerator Settle(float seconds) { yield return new WaitForSecondsRealtime(seconds); }
        static IEnumerator Snap(string name) { yield return new WaitForSecondsRealtime(.5f); yield return new WaitForEndOfFrame(); Shot(name); }
        // 1.0.4: hopping through ~60 forts leaves DFU's streaming world a backlog of location builds (each yields per block), and
        // frames run seconds long until it drains - movers and physics then barely step. Wait for normal frames (at most 3 min).
        static IEnumerator Calm()
        {
            float until = Time.realtimeSinceStartup + 180; int fast = 0;
            while (fast < 30 && Time.realtimeSinceStartup < until) { yield return null; fast = Time.unscaledDeltaTime < 0.25f ? fast + 1 : 0; }
            if (fast < 30) Debug.Log("[Forts] features: frames still slow after 3 min (" + Time.unscaledDeltaTime.ToString("0.00") + " s)");
        }
        static IEnumerator ExerciseFeatures(FortMod host)
        {
            var gm = GameManager.Instance;
            var sets = new Dictionary<int, string>(); var done = new HashSet<string>(); var counts = FortDeck.Features.ToDictionary(f => f, f => 0);
            int captives = 0;
            bool all = string.IsNullOrEmpty(OnlySites);
            foreach (int id in FortMod.SiteIds.OrderBy(i => i).ToArray())
            {
                if (!Only(id)) continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id); if (fort == null) continue;
                var t = fort.transform; string name = FortMod.SiteName(id);
                foreach (var f in fort.Features) counts[f]++;
                if (fort.Features.Count > 0) sets[id] = string.Join(",", fort.Features.OrderBy(f => f).ToArray());
                if (fort.CaptiveCage != null) captives++;
                Debug.Log("[Forts] FEATURES " + name + ": " + (sets.ContainsKey(id) ? sets[id] : "-") + (fort.CaptiveCage != null ? " +captive" : ""));
                if (fort.Features.Count > 0 || fort.CaptiveCage != null) yield return Calm();
                yield return ExerciseFortFeatures(host, fort, name, done);
                if (fort.Plan.Special == "Karen" && done.Add("maze"))
                {
                    Check(fort.Maze != null && fort.Maze.GetComponentsInChildren<Renderer>().Length > 40, name + ": the garden maze stands outside the walls");
                    var chest = fort.GetComponentsInChildren<DaggerfallLoot>(true).FirstOrDefault(l => l.name == "Garden maze chest");
                    Check(chest != null && chest.Items.Count >= 3, name + ": the gazebo holds a chest");
                    if (fort.Maze != null)
                    {
                        Vector3 view = fort.MazeLawn - fort.MazeEntrance; view.y = 0;
                        FortMod.Warp(fort.MazeEntrance - view.normalized * 6f, Quaternion.LookRotation(view).eulerAngles.y); Face(Quaternion.LookRotation(view).eulerAngles.y, 12);
                        yield return Snap("feature-karen-maze");
                        FortMod.Warp(fort.MazeLawn - view.normalized * 2.6f, Quaternion.LookRotation(view).eulerAngles.y); Face(Quaternion.LookRotation(view).eulerAngles.y, 8);
                        yield return Snap("feature-karen-gazebo");
                    }
                }
                if ((fort.Plan.Special == "MagesRetreat" || fort.Plan.Special == "FightersRetreat") && fort.Plan.Town)
                {
                    bool mages = fort.Plan.Special == "MagesRetreat"; done.Add(mages ? "wizard" : "champion");
                    var noble = fort.GetComponentsInChildren<FortNoble>(true).FirstOrDefault();
                    int want = mages ? FortSoldierRegistry.WizardNobleId : FortSoldierRegistry.ChampionNobleId;
                    Check(noble != null, name + ": the guild fort has its noble");
                    if (noble != null)
                    {
                        var e = noble.GetComponent<DaggerfallEnemy>();
                        Check(e.MobileUnit.Enemy.ID == want && noble.Title.StartsWith(mages ? "Master Wizard " : "Champion "), name + ": the noble is " + noble.Title + " (" + e.MobileUnit.Enemy.ID + ")");
                        FortMod.Warp(noble.transform.position + noble.transform.forward * 3.0f + Vector3.down * 1.0f, noble.transform.eulerAngles.y + 180);
                        Face(noble.transform.eulerAngles.y + 180, 3);
                        yield return Snap("feature-noble-" + (mages ? "wizard-" : "champion-") + id);
                        // 1.0.5 (owner): the master is the guild's quest giver: a click opens DFU's guild window.
                        Check(noble.GuildNpc != null && noble.GuildNpc.Data.factionID == (mages ? 63 : 851), name + ": the " + (mages ? "Master Wizard" : "Champion") + " is the guild's quest giver");
                        if (noble.GuildNpc != null)
                        {
                            var ui = DaggerfallUI.UIManager; GameManager.Instance.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk);
                            RaycastHit click = new RaycastHit(); noble.Activate(click); yield return new WaitForSecondsRealtime(1.0f);
                            Check(ui.TopWindow is DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallGuildServicePopupWindow, name + ": clicking the master opens the guild window (" + ui.TopWindow.GetType().Name + ")");
                            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Grab);
                        }
                    }
                }
                if (fort.Plan.Special == "Bodius" && done.Add("warlord"))
                {
                    var w = fort.Warlord;
                    Check(w != null && !w.Roused && w.Watched >= 2, name + ": Bodius Copper-Beard stands calm before his throne, watching " + (w != null ? w.Watched : 0) + " hoards");
                    if (w != null)
                    {
                        FortMod.Warp(w.transform.position - t.right * 3.2f + Vector3.down * 1.0f, t.eulerAngles.y + 90); Face(t.eulerAngles.y + 90, 4);
                        yield return Settle(1.5f);
                        Check(!w.Roused, name + ": he leaves an onlooker be");
                        yield return Snap("feature-bodius-warlord");
                        var heap = fort.GetComponentsInChildren<DaggerfallLoot>().FirstOrDefault(l => l.name.StartsWith("Warlord's coin heap") && l.Items.Count > 0);
                        if (heap != null) heap.Items.RemoveItem(heap.Items.GetItem(0));
                        yield return Settle(0.8f);
                        Check(w.Roused && w.RousedBy == "looted", name + ": taking from his hoard rouses him (" + w.RousedBy + ")");
                    }
                }
            }
            if (!all) { Check(sets.Count > 0, "FORTS_TEST_SITES=" + OnlySites + ": " + sets.Count + " featured forts exercised"); yield break; }   // spread needs every fort
            // The spread (owner: random and varied).
            foreach (var pair in counts)
                Check(pair.Value >= (pair.Key == FortDeck.Slaughterfish || pair.Key == FortDeck.Kennels ? 1 : 3), "feature " + pair.Key + " is dealt to " + pair.Value + " forts");
            int distinct = sets.Values.Distinct().Count();
            Check(distinct >= sets.Count * 0.7f, "forts' feature mixes are varied: " + distinct + " different mixes among " + sets.Count + " forts");
            Check(captives >= 2, "captured soldiers turn up in " + captives + " forts");
            foreach (var f in FortDeck.Features.Concat(new[] { "captive", "treasure", "maze", "warlord", "wizard", "champion" }))
                Check(done.Contains(f), "exercised: " + f);
            Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "unattended test kept hardware input disabled and mouse released");
        }

        static IEnumerator ExerciseFortFeatures(FortMod host, FortLevel fort, string name, HashSet<string> done)
        {
            var gm = GameManager.Instance; var player = gm.PlayerEntity; var t = fort.transform; float yaw = t.eulerAngles.y;
            System.Func<string, bool> first = f => fort.Features.Contains(f) && done.Add(f);
            if (first(FortDeck.MurderHoles))
            {
                Heal(); int before = player.CurrentHealth;
                Check(fort.MurderPlate != null, name + ": murder holes over the gate passage");
                if (fort.MurderPlate != null)
                {
                    if (fort.Gate != null) fort.Gate.OpenPermanently();
                    yield return Settle(3.2f);
                    FortMod.Warp(t.TransformPoint(fort.MurderFloor), yaw); Face(yaw, -60);
                    yield return Settle(1.6f);
                    Check(fort.MurderPlate.Used && fort.MurderHits >= 1 && player.CurrentHealth < before, name + ": stones fall through the murder holes (" + before + " -> " + player.CurrentHealth + ")");
                    yield return Snap("feature-murder-holes");
                }
            }
            if (first(FortDeck.Rampart))
            {
                Heal();
                Check(fort.RampartTimbers != null, name + ": a rotten stretch of wall walk");
                if (fort.RampartTimbers != null)
                {
                    var top = fort.RampartTimbers.transform.position;
                    FortMod.Warp(top - t.forward * 3.5f + Vector3.up * 0.1f, yaw); Face(yaw, 20);
                    yield return Snap("feature-rampart-timbers");
                    FortMod.Warp(top + Vector3.up * 0.05f, yaw);
                    yield return Settle(2.4f);
                    Check(fort.RampartCollapse.Collapsed && gm.PlayerObject.transform.position.y < top.y - 2.5f, name + ": the timbers give way and drop the player (" + (top.y - gm.PlayerObject.transform.position.y).ToString("0.0") + " m)");
                }
            }
            if (first(FortDeck.Barricades))
            {
                Check(fort.KeepBarricade != null && !fort.KeepBarricade.IsBroken, name + ": planks barricade the keep");
                if (fort.KeepBarricade != null)
                {
                    var b = fort.KeepBarricadeObject.transform.position;
                    FortMod.Warp(b - t.forward * 2.5f + Vector3.down * 1.3f, yaw); Face(yaw, 0);
                    yield return Snap("feature-barricade");
                    var archer = float.IsNaN(fort.BarricadeArcher.x) ? null : fort.GetComponentsInChildren<DaggerfallEnemy>().FirstOrDefault(e => Vector3.Distance(e.transform.position, t.TransformPoint(fort.BarricadeArcher)) < 3f);
                    Check(float.IsNaN(fort.BarricadeArcher.x) || archer != null, name + ": an archer waits behind the barricade");
                    if (fort.KeepContained)
                    {
                        // 0.21.0: an orc or brigand keep sealed on monsters; its lord is posted outside the keep.
                        // Deep inside (1.5 m in from the walls: a guard outside the planks can stand on the door threshold); the fort's
                        // own walkers (prisoners, captive) are not the keep's inhabitants.
                        var inside = fort.GetComponentsInChildren<DaggerfallEnemy>().Where(e => e.GetComponent<FortLeader>() == null && e.GetComponent<FortSoldier>() == null &&
                            new[] { Vector3.zero, Vector3.right, Vector3.left, Vector3.forward, Vector3.back }.All(o => fort.InKeep(t.InverseTransformPoint(e.transform.position) + o * 1.5f))).ToArray();
                        System.Func<DaggerfallEnemy, bool> person = e => { var m = e.MobileUnit.Enemy.ID; return m >= 128 || m == (int)MobileTypes.Orc || m == (int)MobileTypes.OrcSergeant || m == (int)MobileTypes.OrcShaman || m == (int)MobileTypes.OrcWarlord; };
                        int people = inside.Count(person);
                        Check(inside.Length > 0 && people == 0, name + ": monsters are shut in the sealed keep (" + inside.Length + " inside, " + people + " people: " +
                            string.Join(", ", inside.Where(person).Select(e => e.name).ToArray()) + ")");
                        Check(fort.Leader == null || !fort.InKeep(t.InverseTransformPoint(fort.Leader.transform.position)), name + ": the fort's lord is outside the sealed keep");
                    }
                    fort.KeepBarricade.Damage(fort.KeepBarricade.State.Remaining);
                    yield return Settle(0.5f);
                    Check(fort.KeepBarricade.IsBroken, name + ": the barricade can be broken");
                }
            }
            if (first(FortDeck.Caltrops))
            {
                Heal(); int before = player.CurrentHealth;
                Check(fort.CaltropPatch != null, name + ": caltrops on the keep floor");
                if (fort.CaltropPatch != null)
                {
                    var rs = fort.CaltropPatch.GetComponentsInChildren<Renderer>();
                    var c = rs.Select(r => r.bounds.center).Aggregate(Vector3.zero, (a, b) => a + b) / rs.Length;
                    FortMod.Warp(c - t.forward * 2.6f, yaw); Face(yaw, 30);
                    yield return Snap("feature-caltrops");
                    FortMod.Warp(c, yaw);
                    yield return Settle(2.0f);
                    Check(fort.CaltropWounds > 0 && player.CurrentHealth < before, name + ": the caltrops wound (" + fort.CaltropWounds + ")");
                }
            }
            if (first(FortDeck.Barrels))
            {
                Heal(); int before = player.CurrentHealth;
                Check(fort.BarrelPlate != null && fort.BarrelSentinel != null, name + ": barrels on the wall stair, one standing at its head");
                // 1.0.5 (owner, asked twice): the standing barrel is its own pieces, not merged into the masonry - else hiding it left
                // the merged copy standing.
                if (fort.BarrelSentinel != null) Check(fort.BarrelSentinel.GetComponentsInChildren<Renderer>().Length > 0 && fort.BarrelSentinel.GetComponentsInChildren<Renderer>().All(r => r.enabled), name + ": the stair-head barrel is drawn by its own pieces (not batched)");
                if (fort.BarrelPlate != null)
                {
                    Vector3 up = t.TransformDirection(Vector3.ProjectOnPlane(fort.StairTop - fort.StairFoot, Vector3.up)).normalized;
                    float upYaw = Mathf.Atan2(up.x, up.z) * Mathf.Rad2Deg;
                    FortMod.Warp(t.TransformPoint(fort.StairFoot) - up * 1.2f + Vector3.up * 0.3f, upYaw); Face(upYaw, 20);
                    yield return Settle(0.4f);
                    fort.BarrelPlate.TryActivate();
                    yield return Settle(1.6f); yield return Snap("feature-rolling-barrels");
                    Check(fort.BarrelSentinel == null || !fort.BarrelSentinel.activeSelf, name + ": the barrel at the stair head is gone once the barrels roll");
                    yield return Settle(2.5f);
                    int pieces = fort.GetComponentsInChildren<Transform>().Count(c => c.name == "Barrel stave" || c.name == "Keg shrapnel");
                    Check(fort.BarrelsRolled == 3 && fort.BarrelBlasts >= 1 && fort.BarrelBlasts + fort.BarrelSmashes == 3 && pieces > 0,
                        name + ": three barrels roll down the wall stair and break apart, kegs blow up (" + fort.BarrelsRolled + " rolled, " + fort.BarrelSmashes + " smashed, " +
                        fort.BarrelBlasts + " blown, " + pieces + " pieces, health " + before + " -> " + player.CurrentHealth + ")");
                    Check(fort.BarrelFarthest > Vector3.ProjectOnPlane(fort.StairTop - fort.StairFoot, Vector3.up).magnitude * 0.6f,
                        name + ": the barrels come most of the way down before they hit something (" + fort.BarrelFarthest.ToString("0.0") + " m)");
                }
            }
            if (first(FortDeck.RottenFloor))
            {
                Heal();
                if (fort.RottenFloorCollapse == null) Check(fort.RottenPatch != null, name + ": rotten floorboards (left solid: furniture over them)");
                else
                {
                    var at = fort.RottenPatch.transform.position;
                    FortMod.Warp(at - t.forward * 2.8f + Vector3.up * 0.05f, yaw); Face(yaw, 35);
                    yield return Snap("feature-rotten-floor");
                    FortMod.Warp(at + Vector3.up * 0.05f, yaw);
                    yield return Settle(2.0f);
                    Check(fort.RottenFloorCollapse.Collapsed && gm.PlayerObject.transform.position.y < at.y - 2.5f, name + ": the rotten boards break under the player");
                }
            }
            if (first(FortDeck.SpikePit))
            {
                Heal(); int before = player.CurrentHealth;
                Check(fort.PitTile != null, name + ": a spike pit on the approach");
                if (fort.PitTile != null)
                {
                    var tile = fort.PitTileObject.transform.position;
                    FortMod.Warp(tile + t.forward * 3.4f + Vector3.up * 0.05f, yaw + 180); Face(yaw + 180, 30);
                    yield return Snap("feature-spike-pit-cover");
                    FortMod.Warp(tile + Vector3.up * 0.05f, yaw);
                    yield return Settle(2.5f);
                    Check(fort.PitTile.Collapsed && fort.PitWounds == 1 && player.CurrentHealth < before, name + ": the ground gives way onto stakes (" + before + " -> " + player.CurrentHealth + ")");
                    Face(yaw, -70); yield return Snap("feature-spike-pit-inside");
                    Check(fort.PitLadder != null, name + ": a ladder leads out of the pit");
                }
            }
            if (first(FortDeck.Slaughterfish))
            {
                Heal();
                Check(fort.MoatFish.Count >= 2, name + ": slaughterfish in the moat (" + fort.MoatFish.Count + ")");
                if (fort.MoatFish.Count > 0)
                {
                    var fish = fort.MoatFish[0].transform.position; Vector3 swim = fish;
                    for (int a = 0; a < 16; a++) { var p = fish + Quaternion.Euler(0, a * 22.5f, 0) * Vector3.forward * 4f; if (fort.IsMoat(p)) { swim = p; break; } }
                    FortMod.Warp(swim + Vector3.down * 0.9f, yaw);
                    Face(Quaternion.LookRotation(fish - gm.PlayerObject.transform.position).eulerAngles.y, 10);
                    yield return Settle(2.5f);
                    Check(fort.MoatFish.Any(f => f.Chasing), name + ": a slaughterfish goes for the swimmer");
                    yield return Snap("feature-slaughterfish");
                }
            }
            if (first(FortDeck.Tunnel))
            {
                Check(fort.TunnelHatch != null && fort.TunnelWell != null, name + ": a trapdoor in the keep and a well outside");
                if (fort.TunnelHatchUse != null && fort.TunnelWellUse != null)
                {
                    Check(!fort.TunnelWellPadlock.IsBroken && fort.TunnelWellCover.Motion.State.Value < 0.01f && !fort.TunnelWellUse.TryActivate(),
                        name + ": the well starts under a padlocked cover and cannot be climbed down");
                    var wellAudio = fort.TunnelWell.GetComponent<DaggerfallAudioSource>();
                    fort.TunnelWellPadlock.Damage(1);
                    Check(!fort.TunnelWellPadlock.IsBroken && wellAudio != null && wellAudio.AudioSource.isPlaying, name + ": a blow on the padlock thuds");
                    fort.TunnelHatchUse.TryActivate(); yield return Settle(2.5f);
                    Check(fort.TunnelWellPadlock.IsBroken && fort.TunnelWellCover.Motion.State.Value > 0.95f, name + ": coming up the tunnel forces the well cover open");
                    Check(Vector3.Distance(gm.PlayerObject.transform.position, fort.TunnelWell.position) < 3.5f, name + ": the trapdoor leads out to the well");
                    Face(fort.TunnelWell.eulerAngles.y + 180, 15); yield return Snap("feature-tunnel-well");
                    fort.TunnelWellUse.TryActivate(); yield return Settle(2.5f);
                    Check(Vector3.Distance(gm.PlayerObject.transform.position, fort.TunnelHatch.transform.position) < 2.5f, name + ": the well leads back into the keep");
                }
            }
            if (first(FortDeck.LeverPuzzle))
            {
                Check(fort.Sconces.Count == 3 && fort.NichePanel != null, name + ": three sconces and a niche in the keep");
                System.Func<bool> seated = () => fort.SconceTorches.Count == 3 && fort.SconceTorches.Select((x, i) => x.position - fort.Sconces[i].transform.position)
                    .All(g => g.y > 0 && g.y < 1.2f && new Vector2(g.x, g.z).magnitude < 0.2f);
                Check(seated(), name + ": each sconce holds its torch upright (none loose in the courtyard)");
                if (fort.NichePanel != null)
                {
                    FortMod.Warp(t.TransformPoint(fort.NicheFloor) - t.forward * 3.0f, yaw); Face(yaw, 10);
                    int wrong = (fort.SconceOrder[0] + 1) % 3;
                    fort.TurnSconce(wrong, fort.Sconces[wrong].transform.parent); yield return Settle(0.8f);
                    Check(fort.NichePanel.Motion.State.Value < 0.01f, name + ": a wrong sconce resets the puzzle");
                    foreach (int i in fort.SconceOrder) { fort.TurnSconce(i, fort.Sconces[i].transform.parent); yield return Settle(0.3f); }
                    Check(seated(), name + ": turned sconces keep their torches over the cups");
                    yield return Settle(2.6f);
                    var chest = fort.GetComponentsInChildren<DaggerfallLoot>(true).FirstOrDefault(l => l.name == "Sconce niche chest");
                    Check(fort.NichePanel.Motion.State.Value > 1.3f && chest != null, name + ": the right order opens the niche with a chest");
                    yield return Snap("feature-sconce-niche");
                    Check(fort.LeverNoteObject != null || fort.EpitaphHint == fort.LeverHint, name + ": the clue is in the keep or on a gravestone");
                }
            }
            if (first(FortDeck.Graveyard))
            {
                Check(fort.Graveyard != null && fort.Headstones.Count == 8, name + ": a graveyard behind the fort");
                if (fort.Graveyard != null)
                {
                    var g = fort.Graveyard;
                    FortMod.Warp(g.position - g.forward * 7f + Vector3.up * 0.2f, g.eulerAngles.y); Face(g.eulerAngles.y, 10);
                    yield return Snap("feature-graveyard");
                    Check(host.Population(fort.LocationId).Ghost != 0, name + ": a ghost haunts the graveyard");
                }
            }
            // 1.0.5: a yard with no room inside its walls (Redoubt) builds no kennel; test the first fort that has one.
            if (!float.IsNaN(fort.KennelStake.x) && first(FortDeck.Kennels))
            {
                Check(fort.Hounds.Count == 2, name + ": two chained hounds by a kennel (" + fort.Hounds.Count + ")");
                if (fort.Hounds.Count > 0)
                {
                    var stake = t.TransformPoint(fort.KennelStake);
                    // 1.0.5: stand on a side the hounds can see (yard groups may now stand beside the kennel).
                    Vector3 view = stake - t.forward * 6f;
                    foreach (var d in new[] { -t.forward, t.right, -t.right, t.forward })
                    {
                        Vector3 at = stake + d * 6f + Vector3.up * 0.9f;
                        if (!Physics.Linecast(stake + Vector3.up * 0.8f, at, ~(1 << LayerMask.NameToLayer("Enemies")), QueryTriggerInteraction.Ignore)) { view = stake + d * 6f; break; }
                    }
                    FortMod.Warp(view, Quaternion.LookRotation(stake - view).eulerAngles.y); Face(Quaternion.LookRotation(stake - view).eulerAngles.y, 8);
                    yield return Settle(3.0f);
                    string seen = string.Join("; ", fort.Hounds.Where(h => h != null).Select(h =>
                    {
                        RaycastHit hit; var eye = h.transform.position + Vector3.up * 0.3f; var pp = GameManager.Instance.PlayerObject.transform.position;
                        bool blocked = Physics.Linecast(eye, pp, out hit, ~(1 << h.gameObject.layer), QueryTriggerInteraction.Ignore) && hit.collider.GetComponentInParent<PlayerEnterExit>() == null;
                        return t.InverseTransformPoint(h.transform.position).ToString("F1") + " " + Vector3.Distance(eye, pp).ToString("F1") + " m" + (blocked ? " blocked by " + hit.collider.name : " clear") +
                            " hp " + h.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>().Entity.CurrentHealth + " loose " + h.Loose;
                    }).ToArray());
                    Check(fort.Hounds.Sum(h => h.Barks) > 0 && fort.Alarms > 0, name + ": the hounds bark and raise the alarm (player " + t.InverseTransformPoint(GameManager.Instance.PlayerObject.transform.position).ToString("F1") +
                        ", sneaking " + GameManager.Instance.SpeedChanger.isSneaking + "; " + seen + ")");
                    yield return Snap("feature-kennel");
                    foreach (var h in fort.Hounds)
                        Check(Vector2.Distance(new Vector2(h.transform.position.x, h.transform.position.z), new Vector2(stake.x, stake.z)) <= FortHound.Leash + 0.3f, name + ": a chained hound stays on its leash");
                    // 0.21.0: each hound wears its own visible chain, and cutting one frees that hound alone.
                    var leashes = fort.Leashes;
                    Check(leashes.Count == 2 && leashes.All(l => l.Hound != null && l.Shown), name + ": each hound is on a visible chain (" + leashes.Count(l => l.Shown) + ")");
                    foreach (var l in leashes.Where(l => l.Hound != null))
                    {
                        float reach = Vector3.Distance(l.Beads[l.Beads.Count - 1].position, l.Collar());
                        float lowest = l.Beads.Min(b => b.position.y), floor = stake.y;
                        Check(reach < 0.35f && lowest >= floor, name + ": a chain runs from the stake to its hound's collar, above the ground (" + reach.ToString("0.00") + " m off, " + (lowest - floor).ToString("0.00") + " m up)");
                    }
                    if (leashes.Count == 2 && leashes.All(l => l.Hound != null))
                    {
                        // Moving the hound drags its chain: Chain Chomp style.
                        var h0 = leashes[0].Hound; Vector3 before = leashes[0].Beads[FortLeash.Links / 2].position;
                        var offset = h0.transform.position - stake; offset.y = 0;
                        h0.transform.position = new Vector3(stake.x, h0.transform.position.y, stake.z) - offset.normalized * 2.4f; yield return null; yield return null;
                        Check(Vector3.Distance(before, leashes[0].Beads[FortLeash.Links / 2].position) > 0.4f && Vector3.Distance(leashes[0].Beads[FortLeash.Links - 1].position, leashes[0].Collar()) < 0.35f, name + ": the chain follows its hound");
                        Vector3 mid = leashes[0].Point(0.5f); RaycastHit hit;
                        Check(Physics.Linecast(mid + Vector3.up * 1.2f, mid - Vector3.up * 0.2f, out hit) && hit.collider.gameObject == leashes[0].Grip, name + ": the chain itself can be struck");
                        var action = leashes[0].Grip.GetComponent<DaggerfallAction>();
                        if (action != null) action.Receive(GameManager.Instance.PlayerObject, DaggerfallAction.TriggerTypes.Attack);
                        yield return Settle(0.5f);
                        var free = host.Population(fort.LocationId).HoundFree;
                        Check(leashes[0].Hound.Loose && !leashes[1].Hound.Loose && free != null && free[0] && !free[1] && !host.Population(fort.LocationId).HoundsLoose,
                            name + ": a blow on one chain frees only its hound");
                        Check(!leashes[0].Shown && leashes[1].Shown, name + ": the cut chain is gone, the other stays");
                    }
                    fort.KennelChain.TryActivate(); yield return Settle(0.5f);
                    Check(fort.Hounds.All(h => h.Loose) && host.Population(fort.LocationId).HoundsLoose, name + ": cutting the chain looses them");
                    Check(fort.Leashes.All(l => !l.Shown), name + ": cutting at the stake drops every chain");
                }
            }
            if (fort.CaptiveCage != null && done.Add("captive"))
            {
                var c = fort.Captive;
                Check(c != null && c.Peaceful, name + ": a captured soldier waits in his cage");
                if (c != null)
                {
                    var floor = t.TransformPoint(fort.CaptiveCage.Floor);
                    FortMod.Warp(floor - t.right * 4.2f, yaw + 90); Face(yaw + 90, 5);
                    yield return Snap("feature-captive");
                    fort.CaptiveCage.Mover.Toggle(); yield return Settle(6f);
                    Check(host.Population(fort.LocationId).CaptiveFreed && !c.Peaceful && c.Follow != null, name + ": the opened cage frees him to follow the player");
                    Check(c.Route.Count == 0 && Vector3.Distance(c.transform.position, floor) > 1.5f, name + ": he walks out of the cage first");
                }
            }
            if (fort.MapSetIds != null && fort.MapScrap != null && done.Add("treasure"))
            {
                var save = host.Data; int[] set = fort.MapSetIds;
                string place = FortMod.SiteName(set[0]);
                fort.TakeScrap(fort.MapScrap); yield return Settle(0.3f); DaggerfallUI.Instance.PopToHUD();
                Check(save.MapPieces.Contains(fort.LocationId) && !fort.MapScrap.activeSelf, name + ": the map scrap is taken (set " + string.Join("/", set.Select(i => i.ToString()).ToArray()) + ")");
                var notes = MapNotes(place).ToArray();
                Check(notes.Length == 1 && notes[0].Contains("1 of 3") && set.Where(i => i != fort.LocationId).All(i => notes[0].Contains(FortMod.SiteName(i))),
                    "treasure map: the Notebook records progress and names both forts with missing scraps");
                foreach (int i in set) if (!save.MapPieces.Contains(i)) save.MapPieces.Add(i);   // the other two scraps, as if found
                if (set[0] != fort.LocationId) { host.Travel(set[0]); yield return Wait(host); }
                var cairnFort = host.GetLevel(set[0]);
                Check(cairnFort != null && cairnFort.Cairn != null, FortMod.SiteName(set[0]) + ": a cairn outside the walls");
                if (cairnFort != null && cairnFort.Cairn != null)
                {
                    var earth = cairnFort.Cairn.Find("Cairn earth");
                    FortMod.Warp(cairnFort.Cairn.position - cairnFort.transform.forward * 3f, cairnFort.transform.eulerAngles.y); Face(cairnFort.transform.eulerAngles.y, 15);
                    cairnFort.DigCairn(earth); yield return Settle(0.6f); DaggerfallUI.Instance.PopToHUD();
                    Check(host.Population(set[0]).TreasureDug && cairnFort.GetComponentsInChildren<DaggerfallLoot>(true).Any(l => l.name == "Buried treasure chest"), "with all three scraps the cairn yields a buried chest");
                    notes = MapNotes(place).ToArray();
                    Check(notes.Length == 1 && notes[0].Contains("dug up the chest"), "treasure map: digging updates the existing Notebook entry");
                    yield return Snap("feature-treasure-cairn");
                }
                if (set[0] != fort.LocationId) { host.Travel(fort.LocationId); yield return Wait(host); }
            }
            Heal();
        }
    }
}
