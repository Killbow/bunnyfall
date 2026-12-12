using System;
using System.Collections;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Synthetic 0.7.0 fixture: split door, multiswitch, statues, touchplates, locked lever, secrets,
    // collapsing bridge, fountain, turret and quake. Unattended self-test only.
    public static class DungeonBuildSetSelfTest
    {
        sealed class Fixture
        {
            public GameObject Root, Frame, Top, Bottom, RepeatPlate, OncePlate, Lever, SecretA, SecretB, Bridge, Basin, Wall, TurretMount;
            public GameObject[] Dials = new GameObject[3];
            public Transform[] Statues = new Transform[2];
            public DungeonSession Session;
            public DungeonMover Door;
            public DungeonCombination Combination, Puzzle;
            public DungeonTrigger Repeat, Once, Locked;
            public DungeonCollapse Collapse;
            public DungeonFountain Fountain;
            public DungeonTurret Turret;
            public CharacterController Actor;
            public int CombinationSolved, PuzzleSolved, Repeats, Onces, LeverUses, Refusals, Dried;
            public readonly int[] Shown = new int[3];
            public Fixture(DungeonSystemsMod host, Vector3 origin)
            {
                Root = new GameObject("Synthetic 0.7.0 set"); Root.transform.position = origin;
                Session = host.Open(Root, "dungeonsystems-test:buildset-v1");
                Box(Root.transform, "floor", new Vector3(0, -0.25f, 0), new Vector3(60, 0.5f, 60));
                Box(Root.transform, "pit catch floor", new Vector3(40, -6.25f, 0), new Vector3(12, 0.5f, 12));
                Box(Root.transform, "bridge landing", new Vector3(40, -0.25f, 6), new Vector3(4, 0.5f, 4));

                Frame = new GameObject("teeth door"); Frame.transform.SetParent(Root.transform, false); Frame.transform.localPosition = new Vector3(-20, 0, 0);
                Bottom = Box(Frame.transform, "lower teeth", new Vector3(0, 0.75f, 0), new Vector3(3, 1.5f, 0.2f));
                Top = Box(Frame.transform, "upper teeth", new Vector3(0, 2.25f, 0), new Vector3(3, 1.5f, 0.2f));
                Door = Session.AddSplitDoor("teeth", new[] { Top.transform, Bottom.transform }, new[] { Vector3.up * 1.5f, Vector3.down * 1.5f }, 1.5f, 1);
                Door.enabled = false;

                for (int i = 0; i < 3; i++) Dials[i] = Box(Root.transform, "dial " + i, new Vector3(-10, 1.5f, 5 + i), Vector3.one * 0.5f);
                Combination = Session.AddCombination("vault", Dials, 4, new[] { 1, 2, 3 }, () => CombinationSolved++, (dial, position) => Shown[dial] = position);
                for (int i = 0; i < 2; i++) Statues[i] = Box(Root.transform, "statue " + i, new Vector3(-10, 1, -5 - 2 * i), new Vector3(0.6f, 2, 0.3f)).transform;
                Puzzle = Session.AddStatuePuzzle("statues", Statues, 4, new[] { 2, 1 }, () => PuzzleSolved++);

                RepeatPlate = Box(Root.transform, "repeat plate", new Vector3(0, 0.05f, 0), new Vector3(2, 0.1f, 2));
                OncePlate = Box(Root.transform, "once plate", new Vector3(0, 0.05f, 6), new Vector3(2, 0.1f, 2));
                Repeat = Session.AddTouchplate(RepeatPlate, "repeat-plate", false, () => Repeats++);
                Once = Session.AddTouchplate(OncePlate, "once-plate", true, () => Onces++);
                Lever = Box(Root.transform, "locked lever", new Vector3(5, 1.5f, 0), Vector3.one * 0.5f);
                Locked = Session.AddLockedTrigger(Lever, "vault-lever", false, () => LeverUses++, "The vault lever is locked.");
                Locked.Refused += () => Refusals++;
                SecretA = Box(Root.transform, "secret A", new Vector3(10, 0.05f, 0), new Vector3(2, 0.1f, 2));
                SecretB = Box(Root.transform, "secret B", new Vector3(10, 0.05f, 6), new Vector3(2, 0.1f, 2));
                Session.AddSecret(SecretA, "secret-a"); Session.AddSecret(SecretB, "secret-b");

                Bridge = new GameObject("bridge"); Bridge.transform.SetParent(Root.transform, false); Bridge.transform.localPosition = new Vector3(40, 0, 0);
                Box(Bridge.transform, "plank A", new Vector3(0, -0.25f, -1), new Vector3(3, 0.5f, 2));
                Box(Bridge.transform, "plank B", new Vector3(0, -0.25f, 1), new Vector3(3, 0.5f, 2));
                Collapse = Session.AddCollapsingFloor("bridge", Bridge, 1.5f);

                Basin = Box(Root.transform, "fountain", new Vector3(5, 0.5f, 6), Vector3.one);
                Fountain = Session.AddFountain(Basin, "fountain", 3, 5); Fountain.Dried += () => Dried++;

                TurretMount = new GameObject("turret"); TurretMount.transform.SetParent(Root.transform, false); TurretMount.transform.localPosition = new Vector3(20, 1.2f, -10);
                Turret = TurretMount.AddComponent<DungeonTurret>(); Turret.Configure(4, 20, 30);
                Wall = Box(Root.transform, "turret wall", new Vector3(20, 1.5f, -7.5f), new Vector3(3, 3, 0.3f)); Wall.SetActive(false);

                var actor = new GameObject("synthetic actor"); actor.transform.SetParent(Root.transform, false); actor.transform.localPosition = new Vector3(-20, 1, 10);
                Actor = actor.AddComponent<CharacterController>(); Actor.height = 1.8f; Actor.radius = 0.3f;
                Physics.SyncTransforms();
            }
        }
        static GameObject Box(Transform parent, string name, Vector3 position, Vector3 scale)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = name; go.transform.SetParent(parent, false);
            go.transform.localPosition = position; go.transform.localScale = scale; return go;
        }
        static void Stand(Vector3 top)
        {
            var body = GameManager.Instance.PlayerController;
            DungeonDelaySelfTest.Warp(top + Vector3.up * (0.1f + body.height / 2));
        }
        static void Park(CharacterController actor, Vector3 position) { actor.enabled = false; actor.transform.position = position; actor.enabled = true; Physics.SyncTransforms(); }
        static string Snapshot(DungeonSystemsMod host) { return SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData()); }
        static void Load(DungeonSystemsMod host, string json) { host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType, json)); }
        static bool Throws(Action action) { try { action(); } catch (ArgumentException) { return true; } return false; }

        public static IEnumerator Run(DungeonSystemsMod host, Action<bool, string> check)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var player = gm.PlayerEntity;
            var body = gm.PlayerController; var camera = gm.MainCamera.transform;
            var free = host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            Vector3 original = body.transform.position, origin = original + new Vector3(0, 100, 240);
            bool god = player.GodMode, ai = gm.DisableAI;
            Fixture f = null; GameObject quakeObject = null; int saveKey = -1;
            string saveName = "WadImportTest-BuildSet-" + Guid.NewGuid().ToString("N");
            try
            {
                gm.DisableAI = true; player.GodMode = false; player.SetHealth(player.MaxHealth);
                f = new Fixture(host, origin);
                Vector3 o = f.Root.transform.position;

                // Teeth door: two leaves on one saved motion; an actor in the doorway reverses closing.
                f.Door.Open(); f.Door.Advance(0.5f);
                check(Mathf.Abs(f.Top.transform.localPosition.y - 3) < 0.01f && Mathf.Abs(f.Bottom.transform.localPosition.y) < 0.01f, "split door: both leaves move from one motion");
                string half = Snapshot(host); f.Door.Advance(0.6f);
                check(f.Door.Motion.State.Value == 1, "split door: opens fully");
                Park(f.Actor, o + new Vector3(-20, 1, 0)); f.Door.Advance(1.1f);
                check(f.Door.Motion.State.Value == 1 && f.Door.Motion.State.Target == 1, "split door: actor in the doorway keeps it open");
                Park(f.Actor, o + new Vector3(-20, 1, 10)); f.Door.Advance(1.1f); f.Door.Advance(1);
                check(f.Door.Motion.State.Value == 0 && Mathf.Abs(f.Top.transform.localPosition.y - 2.25f) < 0.01f, "split door: closes once the doorway clears");
                Load(host, half);
                check(Mathf.Abs(f.Door.Motion.State.Value - 0.5f) < 0.01f && Mathf.Abs(f.Top.transform.localPosition.y - 3) < 0.01f, "split door: serializer restores leaves mid-motion");
                check(Throws(() => f.Session.AddSplitDoor("bad", new[] { f.Top.transform }, new[] { Vector3.zero }, 1, 1)), "split door: zero offset rejected");

                // Multiswitch combination.
                var bare = new GameObject("no collider"); bare.transform.SetParent(f.Root.transform, false);
                check(Throws(() => f.Session.AddCombination("bad-start", f.Dials, 4, new[] { 0, 0, 0 }, () => { })), "combination: starting solved rejected");
                check(Throws(() => f.Session.AddCombination("bad-range", f.Dials, 4, new[] { 1, 5, 0 }, () => { })), "combination: out-of-range solution rejected");
                check(Throws(() => f.Session.AddCombination("bad-dial", new[] { bare }, 4, new[] { 1 }, () => { })), "combination: dial without collider rejected");
                f.Combination.Dials[0].TryActivate(); f.Combination.Dials[1].TryActivate(); f.Combination.Dials[1].TryActivate();
                check(f.Shown[0] == 1 && f.Shown[1] == 2 && f.Shown[2] == 0 && !f.Combination.IsSolved, "combination: native Activate advances each dial");
                string partial = Snapshot(host);
                for (int i = 0; i < 3; i++) f.Combination.Dials[2].TryActivate();
                check(f.Combination.IsSolved && f.CombinationSolved == 1, "combination: matching dials solves once");
                check(!f.Combination.Dials[0].TryActivate() && f.Shown[0] == 1, "combination: dials freeze once solved");
                Load(host, partial);
                check(!f.Combination.IsSolved && f.Shown[0] == 1 && f.Shown[1] == 2 && f.Shown[2] == 0 && f.CombinationSolved == 1, "combination: serializer restores dials and reapplies visuals without replaying solve");
                for (int i = 0; i < 3; i++) f.Combination.Dials[2].TryActivate();
                check(f.Combination.IsSolved && f.CombinationSolved == 2, "combination: restored dials can be solved");

                // Statue puzzle.
                var turners = Array.ConvertAll(f.Statues, s => s.GetComponent<DungeonStatueTurner>());
                f.Puzzle.Dials[0].TryActivate();
                string statueMid = Snapshot(host);
                f.Puzzle.Dials[0].TryActivate(); f.Puzzle.Dials[1].TryActivate();
                foreach (var t in turners) t.Advance(2);
                check(f.Puzzle.IsSolved && f.PuzzleSolved == 1, "statues: facing every target solves the puzzle");
                check(Mathf.Abs(Mathf.DeltaAngle(f.Statues[0].localEulerAngles.y, 180)) < 0.5f && Mathf.Abs(Mathf.DeltaAngle(f.Statues[1].localEulerAngles.y, 90)) < 0.5f, "statues: statues turn to their facings");
                Load(host, statueMid);
                check(!f.Puzzle.IsSolved && turners[0].Shown == 90 && turners[1].Shown == 0, "statues: serializer snaps statues to saved facings");
                for (int i = 0; i < 3; i++) f.Puzzle.Dials[1].TryActivate();
                check(turners[1].Target == 270, "statues: turning keeps going forward");
                f.Puzzle.Dials[1].TryActivate(); turners[1].Advance(3);
                check(turners[1].Target == 360 && Mathf.Abs(Mathf.DeltaAngle(f.Statues[1].localEulerAngles.y, 0)) < 0.5f, "statues: wrap from last facing turns forward to the first");

                // Touchplates.
                check(f.RepeatPlate.GetComponent<DungeonTrigger>() == null, "touchplate: plate itself is not an Activate target");
                Stand(o + new Vector3(0, 0, -6)); yield return new WaitForSecondsRealtime(0.6f); // settle after the long warp
                Stand(o + new Vector3(0, 0.1f, 0)); yield return new WaitForSecondsRealtime(0.6f);
                Debug.Log("[DungeonSystems] Touchplate repeats=" + f.Repeats + " grounded=" + gm.PlayerMotor.IsGrounded + " feet=" + (body.bounds.min.y - o.y) + " player=" + (body.transform.position - o));
                check(f.Repeats == 1, "touchplate: standing on the plate fires it");
                yield return new WaitForSecondsRealtime(0.4f);
                check(f.Repeats == 1, "touchplate: standing still does not refire");
                Stand(o + new Vector3(0, 0, -6)); yield return new WaitForSecondsRealtime(0.4f);
                Stand(o + new Vector3(0, 0.1f, 0)); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Repeats == 2, "touchplate: stepping on again refires a repeat plate");
                Stand(o + new Vector3(0, 0.1f, 6)); yield return new WaitForSecondsRealtime(0.6f);
                Stand(o + new Vector3(0, 0, -6)); yield return new WaitForSecondsRealtime(0.4f);
                Stand(o + new Vector3(0, 0.1f, 6)); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Onces == 1 && f.Once.Used, "touchplate: one-use plate fires once");

                // Locked activator.
                check(!f.Locked.TryActivate() && f.Refusals == 1 && f.LeverUses == 0 && f.Locked.Locked, "locked: refused while locked, Refused raised");
                Load(host, Snapshot(host));
                check(f.Locked.Locked, "locked: default lock survives serialization");
                f.Locked.Unlock();
                check(f.Locked.TryActivate() && f.LeverUses == 1, "locked: works after Unlock");
                Load(host, Snapshot(host));
                check(!f.Locked.Locked && f.Locked.TryActivate() && f.LeverUses == 2, "locked: unlock survives serialization");
                f.Locked.Lock(); check(!f.Locked.TryActivate() && f.Refusals == 2, "locked: can be locked again");
                f.Locked.Unlock();
                check(!f.Repeat.Locked, "locked: ordinary triggers stay unlocked");

                // Secrets.
                int seenFound = 0, seenTotal = 0; f.Session.SecretFound += (a, b) => { seenFound = a; seenTotal = b; };
                Stand(o + new Vector3(10, 0.1f, 0)); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Session.SecretsFound == 1 && f.Session.SecretsTotal == 2 && seenFound == 1 && seenTotal == 2, "secrets: stepping into a secret counts 1 of 2");
                Stand(o + new Vector3(0, 0, -6)); yield return new WaitForSecondsRealtime(0.4f);
                Stand(o + new Vector3(10, 0.1f, 0)); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Session.SecretsFound == 1, "secrets: a found secret is not counted twice");
                Load(host, Snapshot(host));
                check(f.Session.SecretsFound == 1, "secrets: count survives serialization");

                // Fountain.
                player.SetHealth(player.MaxHealth); f.Fountain.Trigger.TryActivate();
                check(f.Fountain.Remaining == 3, "fountain: full health spends no charge");
                player.SetHealth(player.MaxHealth - 20); int before = player.CurrentHealth; f.Fountain.Trigger.TryActivate();
                check(player.CurrentHealth == before + 5 && f.Fountain.Remaining == 2, "fountain: drinking heals and spends a charge");
                Load(host, Snapshot(host));
                check(f.Fountain.Remaining == 2, "fountain: charges survive serialization");
                f.Fountain.Trigger.TryActivate(); f.Fountain.Trigger.TryActivate(); before = player.CurrentHealth; f.Fountain.Trigger.TryActivate();
                check(f.Fountain.Remaining == 0 && f.Dried == 1 && player.CurrentHealth == before, "fountain: runs dry and stops healing");
                check(Throws(() => f.Session.AddFountain(f.Lever, "bad-fountain", 0, 5)), "fountain: zero charges rejected");

                // Turret.
                check(Throws(() => f.TurretMount.AddComponent<DungeonTurret>().Configure(0, 10, 10)), "turret: zero damage rejected");
                Stand(o + new Vector3(20, 0, -5)); yield return new WaitForSecondsRealtime(0.4f);
                player.SetHealth(player.MaxHealth); before = player.CurrentHealth;
                var dart = f.Turret.FireAtPlayer(); yield return new WaitForSecondsRealtime(1);
                check(dart == null && player.CurrentHealth == before - 4, "turret: projectile hits the player for its damage");
                f.Wall.SetActive(true); Physics.SyncTransforms(); before = player.CurrentHealth;
                dart = f.Turret.FireAtPlayer(); yield return new WaitForSecondsRealtime(1);
                check(dart == null && player.CurrentHealth == before, "turret: solid wall stops the projectile");
                f.Wall.SetActive(false);

                // Quake.
                quakeObject = new GameObject("synthetic quake"); quakeObject.transform.position = body.bounds.center + Vector3.up * 2.5f;
                var quake = quakeObject.AddComponent<DungeonQuake>(); quake.Configure(new Vector3(0.2f, 1, 0.2f), 2, 0);
                check(Throws(() => quake.Begin(0, 1)), "quake: zero duration rejected");
                Quaternion calm = camera.localRotation; quake.Begin(1, 3);
                bool shook = false;
                for (int i = 0; i < 10; i++) { yield return new WaitForEndOfFrame(); if (Quaternion.Angle(camera.localRotation, calm) > 0.05f) shook = true; }
                check(shook, "quake: camera trembles while active");
                yield return new WaitForSecondsRealtime(1.2f); yield return new WaitForEndOfFrame();
                check(!quake.Active && Quaternion.Angle(camera.localRotation, calm) < 0.05f, "quake: camera returns to rest after the quake");
                player.SetHealth(player.MaxHealth); before = player.CurrentHealth;
                for (int i = 0; i < 3; i++) quake.SpawnDebris();
                yield return new WaitForSecondsRealtime(1.5f);
                check(player.CurrentHealth < before, "quake: falling debris damages the player below");
                quakeObject.transform.position = o + new Vector3(0, 3, -15);
                var rubble = quake.SpawnDebris(); yield return new WaitForSecondsRealtime(1.5f);
                check(rubble != null && rubble.Landed && rubble.transform.position.y < o.y + 0.5f, "quake: debris lands on the floor and lingers");
                yield return new WaitForSecondsRealtime(3.5f);
                check(rubble == null, "quake: landed debris is cleaned up");
                player.SetHealth(player.MaxHealth);

                // Collapsing bridge and a native checkpoint mid-countdown.
                Stand(o + new Vector3(40, 0, 0)); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Collapse.Delay.State.Running && f.Bridge.activeSelf, "collapse: stepping on arms the countdown");
                Stand(o + new Vector3(40, 0, 6)); yield return null;
                float left = f.Collapse.Delay.State.Remaining;
                saves.Save(player.Name, saveName); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
                saveKey = saves.FindSaveFolderByNames(player.Name, saveName);
                check(saveKey >= 0, "native checkpoint during the bridge countdown"); if (saveKey < 0) yield break;
                yield return new WaitForSecondsRealtime(1.5f);
                check(f.Collapse.Collapsed && !f.Bridge.activeSelf, "collapse: bridge falls when the countdown expires");
                UnityEngine.Object.Destroy(f.Root); f = null; yield return null;
                saves.Load(saveKey); float deadline = Time.realtimeSinceStartup + 90;
                do { if (!saves.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); } yield return new WaitForSecondsRealtime(0.25f); }
                while ((saves.LoadInProgress || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
                f = new Fixture(host, origin); o = f.Root.transform.position;
                check(f.Collapse.Delay.State.Running && f.Bridge.activeSelf && f.Collapse.Delay.State.Remaining <= left + 0.01f, "native load: bridge countdown resumes with saved time");
                check(f.Combination.IsSolved && f.Shown[0] == 1 && f.Shown[2] == 3 && !f.Locked.Locked && f.Fountain.Remaining == 0 && f.Session.SecretsFound == 1 && f.Once.Used,
                    "native load: dials, lock, fountain, secrets and plates restore");
                yield return new WaitForSecondsRealtime(2);
                check(f.Collapse.Collapsed && !f.Bridge.activeSelf, "native load: restored countdown collapses the bridge");
                Stand(o + new Vector3(40, 0.5f, 0)); yield return new WaitForSecondsRealtime(1.2f);
                check(body.bounds.min.y < o.y - 4, "collapse: player falls through the collapsed bridge");
                UnityEngine.Object.Destroy(f.Root); f = null; yield return null; f = new Fixture(host, origin);
                check(f.Collapse.Collapsed && !f.Bridge.activeSelf, "collapse: re-entry keeps the bridge collapsed");
                check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "0.7.0 set: unattended fixture leaves mouse free and external input disabled");
            }
            finally
            {
                DungeonDelaySelfTest.Warp(original); player.GodMode = god; gm.DisableAI = ai; gm.PauseGame(false); player.SetHealth(player.MaxHealth);
                if (f != null) UnityEngine.Object.Destroy(f.Root); if (quakeObject != null) UnityEngine.Object.Destroy(quakeObject);
                if (saveKey >= 0) { saves.DeleteSaveFolder(saveKey); saves.EnumerateSaves(); }
                host.StopCoroutine(free);
            }
        }
    }
}
