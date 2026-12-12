using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // "fortballista" mode: tower ballistas in an orc keep, a brigand keep and a town, through travel and native save/load.
    public static partial class FortSelfTest
    {
        static bool ballistaMode, ballistaControlsOnly;
        static FortLevel Nearest()
        {
            var player = GameManager.Instance.PlayerObject.transform.position;
            return Object.FindObjectsOfType<FortLevel>().Where(l => l.isActiveAndEnabled).OrderBy(l => Vector3.Distance(l.transform.position, player)).FirstOrDefault();
        }
        static IEnumerator Visit(FortMod host, string slug)
        {
            var gm = GameManager.Instance; string said = host.TravelCommand(new[] { slug });
            Check(said.StartsWith("Travelling to"), "ballista: travel to " + slug + (said.StartsWith("Travelling to") ? "" : " (refused: \"" + said + "\"; in game " + gm.StateManager.GameInProgress +
                ", inside " + gm.PlayerEnterExit.IsPlayerInside + ", health " + gm.PlayerEntity.CurrentHealth + ", state " + gm.StateManager.CurrentState + ")"));
            yield return Wait(host); yield return new WaitForSecondsRealtime(1);
        }
        static void StandOn(Vector3 point)
        {
            RaycastHit hit;
            if (Physics.Raycast(point + Vector3.up * 40, Vector3.down, out hit, 80, ~(1 << LayerMask.NameToLayer("Player")), QueryTriggerInteraction.Ignore)) point = hit.point;
            FortMod.Warp(point + Vector3.up * 0.1f, 0);
        }
        static void PressBallistaKey(DungeonBallista ballista, InputManager.Actions action)
        {
            // Poll one synthetic key through DFU's bindings while hardware input stays disabled.
            var input = InputManager.Instance;
            var actions = (InputManager.Actions[])System.Enum.GetValues(typeof(InputManager.Actions));
            var bound = new HashSet<KeyCode>(actions.SelectMany(a => new[] { input.GetBinding(a, true), input.GetBinding(a, false) }));
            var key = new[] { KeyCode.F7, KeyCode.F10, KeyCode.J, KeyCode.K }.First(k => !bound.Contains(k));
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
            var heldKeys = (KeyCode[])typeof(InputManager).GetField("heldKeys", flags).GetValue(input);
            var count = typeof(InputManager).GetField("heldKeyCounter", flags);
            var savedKey = heldKeys[0]; var savedCount = count.GetValue(input);
            var original = input.GetBinding(action, true);
            var refreshBindings = typeof(InputManager).GetMethod("UpdateBindingCache", flags);
            try
            {
                input.ClearAllActions();
                input.SetBinding(key, action); refreshBindings.Invoke(input, null);
                heldKeys[0] = key; count.SetValue(input, 1);
                typeof(InputManager).GetMethod("FindKeyboardActions", flags).Invoke(input, null);
                typeof(DungeonBallista).GetMethod("Update", flags).Invoke(ballista, null);
            }
            finally
            {
                input.SetBinding(original, action); refreshBindings.Invoke(input, null);
                heldKeys[0] = savedKey; count.SetValue(input, savedCount); input.ClearAllActions();
            }
        }
        static IEnumerator ExerciseBallistaControls(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            foreach (var slug in new[] { "rookwatch", "briarhook" })
            {
                yield return Visit(host, slug);
                var raiderFort = Nearest();
                Check(raiderFort != null, "garrison: found " + slug);
                if (raiderFort == null) continue;
                CheckRaiderTeams(raiderFort);
                Check(raiderFort.Ballistas.Count == 2 && raiderFort.Ballistas.All(b => b.CrewAlive), slug + ": both ballista crews are present");
            }
            yield return Visit(host, "gildercross");
            var fort = Nearest();
            var ballista = fort == null ? null : fort.Ballistas.FirstOrDefault(b => b.State.Unmanned);
            Check(ballista != null, "ballista controls: Gildercross has an unmanned ballista");
            if (ballista == null) yield break;

            var gm = GameManager.Instance;
            var hidden = typeof(PlayerMouseLook).GetField("forceHideCursor", BindingFlags.Instance | BindingFlags.NonPublic);
            bool hiddenBefore = (bool)hidden.GetValue(gm.PlayerMouseLook), lookBefore = gm.PlayerMouseLook.enableMouseLook;
            FortMod.Warp(ballista.transform.TransformPoint(0, 0.1f, -ballista.SeatDistance - 0.4f), ballista.transform.eulerAngles.y);
            yield return new WaitForSecondsRealtime(0.5f);
            Check(ballista.Use.TryActivate() && ballista.Mounted, "ballista controls: the player mounts the ballista");
            yield return new WaitForSecondsRealtime(0.5f);
            yield return new WaitForEndOfFrame(); Shot("ballista-bound-controls");
            int shots = 0; ballista.Fired += p => shots++;
            PressBallistaKey(ballista, InputManager.Actions.SwingWeapon);
            Check(shots == 1, "ballista: the rebound Swing Weapon key fires a bolt");
            PressBallistaKey(ballista, InputManager.Actions.ActivateCenterObject);
            Check(!ballista.Mounted && gm.PlayerMotor.FreezeMotor == 0 && (bool)hidden.GetValue(gm.PlayerMouseLook) == hiddenBefore &&
                gm.PlayerMouseLook.enableMouseLook == lookBefore, "ballista: the rebound Activate Center Object key dismounts and frees movement without touching the mouse");

            int saltwatch = FortMod.SiteIds.First(id => FortMod.SiteName(id) == "Fort Saltwatch");
            var saltwatchSet = FortDeck.MapSet(host, saltwatch);
            var olderMap = FortMod.SiteIds.Select(id => FortDeck.MapSet(host, id)).First(set => set != null && set != saltwatchSet);
            host.Data.MapPieces.Add(olderMap[0]);
            host.Data.MapNotebookMigrated = false;
            string checkpoint = unique + "-map-note";
            saves.Save(gm.PlayerEntity.Name, checkpoint);
            yield return new WaitForSecondsRealtime(2);
            saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, checkpoint);
            Check(key >= 0, "treasure map: native checkpoint with an already-collected scrap");
            if (key < 0) yield break;
            keys.Add(key);
            saves.Load(key); yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
            var restoredNotes = MapNotes(FortMod.SiteName(olderMap[0])).ToArray();
            Check(host.Data.MapNotebookMigrated && restoredNotes.Length == 1 && restoredNotes[0].Contains("1 of 3"),
                "treasure map: native load restores an already-collected clue to the Notebook");

            yield return Visit(host, "saltwatch");
            var mapFort = Nearest();
            Check(mapFort != null && mapFort.MapScrap != null, "treasure map: Saltwatch has a collectible map scrap");
            if (mapFort == null || mapFort.MapScrap == null) yield break;
            var exercised = new HashSet<string>();
            yield return ExerciseFortFeatures(host, mapFort, mapFort.name, exercised);
            Check(exercised.Contains("treasure"), "treasure map: exercised the pickup and cairn route");
        }
        static IEnumerator ExerciseBallistas(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance; var player = gm.PlayerEntity;
            var hidden = typeof(PlayerMouseLook).GetField("forceHideCursor", BindingFlags.Instance | BindingFlags.NonPublic);
            Check(FortMod.BallistaDamage() == 15, "ballista: default bolt damage is a fixed 15");
            var goblin = FortLevel.CrewType(FortLevel.Holder.Orcs);
            Debug.Log("[Forts] Orc crew type " + (int)goblin + " " + TextManager.Instance.GetLocalizedEnemyName((int)goblin));
            var deeMod = ModManager.Instance.GetModFromGUID(FortLevel.DeeGuid);
            Check(deeMod != null && deeMod.Enabled ? (int)goblin == 256 : goblin != MobileTypes.Barbarian, "ballista: orc crews use DEE's Goblin when installed, then Arena's, then Orc");

            yield return Visit(host, "rookwatch"); var fort = Nearest();
            Check(fort != null && fort.Holders == FortLevel.Holder.Orcs && fort.Ballistas.Count == 2, "ballista: Rookwatch (orcs) has two tower ballistas");
            if (fort == null || fort.Ballistas.Count != 2) yield break;
            yield return new WaitForSecondsRealtime(1);
            Check(fort.Ballistas.All(b => b.CrewAlive && b.Crew.Entity is EnemyEntity && ((EnemyEntity)b.Crew.Entity).MobileEnemy.ID == (int)goblin), "ballista: each Rookwatch ballista has a goblin-chain crew (" +
                string.Join(", ", fort.Ballistas.Select(b => b.Crew == null ? "no crew" : b.CrewAlive ? b.Crew.Entity is EnemyEntity ? ((EnemyEntity)b.Crew.Entity).MobileEnemy.ID.ToString() : "no entity" : "dead").ToArray()) + ")");
            foreach (var b in fort.Ballistas)
                Debug.Log("[Forts] Ballista " + b.Id + " active=" + b.isActiveAndEnabled + " crewAlive=" + b.CrewAlive + " crew=" + (b.Crew != null ? b.Crew.transform.position.ToString() : "none") +
                    " seat=" + b.transform.TransformPoint(0, 0, -b.SeatDistance) + " yaw=" + b.State.Yaw + " root=" + b.transform.position + " paused=" + GameManager.IsGamePaused + " t=" + Time.timeScale);
            System.Func<DungeonBallista, Vector3> seatOf = b => b.transform.TransformPoint(Quaternion.Euler(0, b.State.Yaw, 0) * new Vector3(0, 0, -b.SeatDistance));
            Check(fort.Ballistas.All(b => Vector2.Distance(new Vector2(b.Crew.transform.position.x, b.Crew.transform.position.z), new Vector2(seatOf(b).x, seatOf(b).z)) < 0.3f), "ballista: crews stand at the crank");
            Check(fort.Ballistas.All(b => Mathf.Abs(fort.transform.InverseTransformPoint(b.transform.position).y - 6.4f) < 0.01f), "ballista: ballistas stand on firing steps on the tower decks");

            // Every ballista tower has a ladder up from the yard; climbing one reaches the tower deck.
            Debug.Log("[Forts] Rookwatch ladders=" + fort.Ladders.Count);
            // 1.0.5: most towers have ladders now; each ballista still has one at its own tower, on a side face (not across its inward aim).
            Check(fort.Ballistas.All(b => fort.Ladders.Any(l => { if (l == null) return false; var d = l.transform.position - b.transform.position; d.y = 0; return d.magnitude < 6f; })),
                "ballista: each ballista tower has a ladder from the yard (" + fort.Ladders.Count(l => l != null) + " ladders, " + fort.Ballistas.Count + " ballistas)");
            // The ladder rails never pass through a tower's string course (it is cut open where a ladder climbs).
            var courses = fort.GetComponentsInChildren<Renderer>(true).Where(r => r.name == "Tower string course").Select(r => r.bounds).ToList();
            bool clash = fort.Ladders.Any(l => l.GetComponentsInChildren<Renderer>(true).Any(r => courses.Any(c => c.Intersects(r.bounds))));
            Check(courses.Count > 0 && !clash, "ballista: tower ladders pass the string course through a gap");
            if (fort.Ladders.Count > 0)
            {
                var ladder = fort.Ladders[0]; ladder.ClimbSpeed = 2.5f;
                FortMod.Warp(ladder.transform.TransformPoint(0, 0.1f, 0.6f), ladder.transform.eulerAngles.y + 180); yield return new WaitForSecondsRealtime(0.6f);
                Check(ladder.Use() && ladder.Attached, "ballista: Use gets on the tower ladder");
                for (int i = 0; i < 40 && ladder.Attached; i++) { ladder.Climb(1, false, 0.1f); yield return null; }
                yield return new WaitForSecondsRealtime(1.2f);
                float deck = fort.transform.InverseTransformPoint(gm.PlayerController.bounds.min).y;
                Debug.Log("[Forts] Ladder arrival feet=" + deck);
                Check(!ladder.Attached && deck > 5.9f && deck < 6.6f, "ballista: the ladder delivers the player onto the tower deck");
                yield return new WaitForEndOfFrame(); Shot("ballista-ladder-top");
            }

            // A crew engages the player standing outside, in front of its tower.
            var shooter = fort.Ballistas[1]; int shots = 0; shooter.Fired += p => shots++;
            player.GodMode = false; player.SetHealth(player.MaxHealth); int health = player.CurrentHealth;
StandOn(shooter.transform.position + shooter.transform.forward * 40);
            float until = Time.realtimeSinceStartup + 10;
            float report = 0;
            while (shots == 0 && Time.realtimeSinceStartup < until) { if (Time.realtimeSinceStartup > report) { report = Time.realtimeSinceStartup + 2; Debug.Log("[Forts] Ballista view " + shooter.Diagnose()); } yield return null; }
            yield return new WaitForSecondsRealtime(1.5f);
            Debug.Log("[Forts] Ballista engage shots=" + shots + " health " + health + "->" + player.CurrentHealth);
            Check(shots >= 1, "ballista: a fort crew fires at a visible player in front of its tower");
            Check(player.CurrentHealth < health, "ballista: the bolt hits the player");
            player.SetHealth(player.MaxHealth); FortMod.Warp(fort.Arrival, fort.ArrivalYaw);
            yield return new WaitForEndOfFrame(); Shot("ballista-rookwatch");

            // Kill one crew; it stays unmanned through travel, revisits and a native save.
            fort.Ballistas[0].Crew.Entity.SetHealth(0); yield return new WaitForSecondsRealtime(1.5f);
            Check(fort.Ballistas[0].State.Unmanned && fort.Ballistas[1].CrewAlive, "ballista: killing one crew leaves only that ballista unmanned");
            yield return Visit(host, "briarhook"); var brigands = Nearest();
            Check(brigands != null && brigands.Holders == FortLevel.Holder.Brigands && brigands.Ballistas.Count == 2 &&
                brigands.Ballistas.All(b => b.CrewAlive && ((EnemyEntity)b.Crew.Entity).MobileEnemy.ID == (int)MobileTypes.Barbarian), "ballista: Briarhook (brigands) has two Barbarian crews");
            yield return Visit(host, "rookwatch"); fort = Nearest();
            Check(fort.Ballistas[0].State.Unmanned && fort.Ballistas[0].Crew == null && fort.Ballistas[1].CrewAlive &&
                fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e => e.name.Contains("ballista crew") && e.isActiveAndEnabled) == 1, "ballista: a revisit keeps the dead crew dead and relinks the living one");

            // Mount the unmanned ballista on its tower and step away again.
            var free = fort.Ballistas[0]; bool hiddenBefore = (bool)hidden.GetValue(gm.PlayerMouseLook), inputBefore = InputManager.Instance.enabled, lookBefore = gm.PlayerMouseLook.enableMouseLook;
            FortMod.Warp(free.transform.TransformPoint(0, 0.1f, -free.SeatDistance - 0.4f), free.transform.eulerAngles.y); yield return new WaitForSecondsRealtime(0.5f);
            Check(free.Use.TryActivate() && free.Mounted, "ballista: the player mounts an unmanned tower ballista");
            yield return new WaitForSecondsRealtime(0.5f); yield return new WaitForEndOfFrame(); Shot("ballista-mounted");
            Check(free.FireFromPlayer() != null, "ballista: the player can fire from a fort tower");
            // Full traverse: turn to face back into the yard; the seat circles the ballista and stays on the tower deck.
            float back = free.transform.eulerAngles.y + 180;
            for (int i = 0; i < 8; i++) { gm.PlayerMouseLook.SetFacing(back, 0); gm.MainCamera.transform.rotation = Quaternion.Euler(0, back, 0); yield return new WaitForSecondsRealtime(0.25f); }
            Vector3 feet = gm.PlayerController.bounds.center; RaycastHit under;
            bool onDeck = Physics.Raycast(feet, Vector3.down, out under, 3, ~0, QueryTriggerInteraction.Ignore) && under.point.y > free.transform.position.y - 0.6f;
            Debug.Log("[Forts] Ballista turned round: yaw=" + free.State.Yaw + " feet=" + feet + " under=" + under.point + " " + (under.collider != null ? under.collider.name : "none"));
            Check(Mathf.Abs(Mathf.Abs(free.State.Yaw) - 180) < 2 && onDeck, "ballista: turns all the way round with the player still on the tower deck");
            yield return new WaitForEndOfFrame(); Shot("ballista-turned");
            free.Dismount(); yield return new WaitForSecondsRealtime(0.3f);
            Check(!free.Mounted && gm.PlayerMotor.FreezeMotor == 0 && (bool)hidden.GetValue(gm.PlayerMouseLook) == hiddenBefore &&
                InputManager.Instance.enabled == inputBefore && gm.PlayerMouseLook.enableMouseLook == lookBefore, "ballista: dismounting frees movement; cursor, input and mouse look unchanged");

            saves.Save(player.Name, unique + "-ballista"); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(player.Name, unique + "-ballista");
            Check(key >= 0, "ballista: native checkpoint in Rookwatch"); if (key < 0) yield break; keys.Add(key);
            saves.Load(key); yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f); fort = Nearest();
            Check(fort != null && fort.Ballistas[0].State.Unmanned && fort.Ballistas[1].CrewAlive, "ballista: native load keeps one ballista unmanned and relinks the other crew");
            Check(gm.PlayerMotor.FreezeMotor == 0, "ballista: player is free to move after loading");

            yield return Visit(host, "gildercross"); var town = Nearest();
            Check(town != null && town.Plan.Town && town.Ballistas.Count == 1 && town.Ballistas[0].State.Unmanned && town.Ballistas[0].Crew == null,
                "ballista: Gildercross (town) has one unmanned ballista");
            if (town != null && town.Ballistas.Count > 0)
            {
                FortMod.Warp(town.Ballistas[0].transform.TransformPoint(0, 0.1f, -4), town.Ballistas[0].transform.eulerAngles.y); yield return new WaitForSecondsRealtime(0.5f);
                yield return new WaitForEndOfFrame(); Shot("ballista-town");
            }
        }
    }
}
