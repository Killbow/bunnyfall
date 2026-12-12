using System;
using System.Collections;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Synthetic yaw fixture: a turntable with riders and a hinged door with obstructions. Unattended self-test only.
    public static class DungeonRotationSelfTest
    {
        sealed class Fixture
        {
            public GameObject Root, Table, Hinge;
            public DungeonSession Session;
            public DungeonPlatform Turntable, Door;
            public CharacterController Actor;
            public Fixture(DungeonSystemsMod host, Vector3 origin)
            {
                Root = new GameObject("Synthetic yaw rotation"); Root.transform.position = origin;
                Session = host.Open(Root, "dungeonsystems-test:rotation-v1");
                Box(Root.transform, "catch floor", new Vector3(0, -6.25f, 10), new Vector3(80, 0.5f, 80));
                Box(Root.transform, "door floor", new Vector3(0, 0, 20), new Vector3(8, 0.5f, 8));
                Table = new GameObject("turntable"); Table.transform.SetParent(Root.transform, false);
                Box(Table.transform, "deck", Vector3.zero, new Vector3(8, 0.5f, 8));
                Box(Table.transform, "rail", new Vector3(-3.5f, 0.75f, 0), new Vector3(0.5f, 1, 8));
                Hinge = new GameObject("hinge"); Hinge.transform.SetParent(Root.transform, false);
                Hinge.transform.localPosition = new Vector3(-1.2f, 1.5f, 20);
                Box(Hinge.transform, "leaf", new Vector3(1.2f, 0, 0), new Vector3(2.4f, 2.5f, 0.2f));
                Turntable = Session.AddRotatingPlatform("turntable", Table.transform, 90, 45);
                Door = Session.AddRotatingPlatform("door", Hinge.transform, 90, 45);
                Turntable.enabled = false; Door.enabled = false;
                var actor = new GameObject("Synthetic rider"); actor.transform.SetParent(Root.transform, false); actor.transform.localPosition = new Vector3(20, 2, 0); // clear of all fixture geometry until placed
                Actor = actor.AddComponent<CharacterController>(); Actor.height = 1.8f; Actor.radius = 0.3f;
                Physics.SyncTransforms();
            }
        }
        static GameObject Box(Transform parent, string name, Vector3 position, Vector3 scale)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = name; go.transform.SetParent(parent, false);
            go.transform.localPosition = position; go.transform.localScale = scale; return go;
        }
        static void Put(CharacterController body, Vector3 top)
        {
            body.enabled = false; body.transform.position = top + Vector3.up * (body.height / 2 - body.center.y + 0.1f); body.enabled = true;
            body.Move(Vector3.down * 0.2f); Physics.SyncTransforms();
        }
        static float Flat(Vector3 a, Vector3 b) { a.y = 0; b.y = 0; return Vector3.Distance(a, b); }
        static float YawOf(Transform t) { return t.rotation.eulerAngles.y; }
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool, string> check)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var look = gm.PlayerMouseLook;
            var body = gm.PlayerObject.GetComponent<CharacterController>();
            var free = host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            var driver = host.gameObject.AddComponent<DungeonPlatformTestInput>();
            var falls = gm.PlayerObject.AddComponent<DungeonPlatformFallProbe>();
            Vector3 original = body.transform.position, origin = original + new Vector3(240, 100, 0);
            bool god = gm.PlayerEntity.GodMode, ai = gm.DisableAI, motor = gm.PlayerMotor.enabled;
            Fixture f = null; GameObject obstacle = null; int saveKey = -1;
            string saveName = "WadImportTest-Rotation-" + Guid.NewGuid().ToString("N");
            try
            {
                gm.DisableAI = true; gm.PlayerEntity.GodMode = false; gm.PlayerEntity.SetHealth(gm.PlayerEntity.MaxHealth);
                f = new Fixture(host, origin);
                foreach (float degrees in new[] { 0f, float.NaN, 361f })
                {
                    bool rejected = false; try { f.Session.AddRotatingPlatform("invalid", f.Table.transform, degrees, 10); } catch (ArgumentException) { rejected = true; }
                    check(rejected, "rotation: invalid turn " + degrees + " rejected before registration");
                }
                bool refused = false; try { f.Session.AddRotatingPlatform("invalid", f.Table.transform, 90, 0); } catch (ArgumentException) { refused = true; }
                check(refused, "rotation: zero speed rejected");
                refused = false; try { f.Session.AddRotatingPlatform("turntable", f.Table.transform, 90, 10); } catch (ArgumentException) { refused = true; }
                check(refused, "rotation: duplicate live identity rejected");

                // Turntable: native player and a registered actor ride a 90 degree turn outside god mode.
                Vector3 pivot = f.Table.transform.position, deckTop = pivot + Vector3.up * 0.25f;
                DungeonDelaySelfTest.Warp(deckTop + Vector3.right * 2 + Vector3.up * (0.1f + body.height / 2));
                Put(f.Actor, deckTop + Vector3.forward * 2); f.Turntable.AddRider(f.Actor);
                yield return new WaitForSecondsRealtime(0.8f);
                float yaw = look.Yaw, actorYaw = YawOf(f.Actor.transform), feet = body.bounds.min.y; int health = gm.PlayerEntity.CurrentHealth;
                Quaternion quarter = Quaternion.AngleAxis(90, Vector3.up);
                f.Turntable.Motion.Open(); f.Turntable.enabled = true; yield return new WaitForSecondsRealtime(2.6f); f.Turntable.enabled = false;
                yield return new WaitForSecondsRealtime(0.2f);
                Debug.Log("[DungeonSystems] Turntable value=" + f.Turntable.Motion.State.Value + " player=" + (body.transform.position - pivot) + " yaw " + yaw + "->" + look.Yaw + " actor=" + (f.Actor.transform.position - pivot));
                check(Mathf.Abs(f.Turntable.Motion.State.Value - 90) < 0.01f && Mathf.Abs(Mathf.DeltaAngle(YawOf(f.Table.transform), 90)) < 0.1f, "rotation: group reaches its saved yaw");
                check(Flat(body.transform.position, pivot + quarter * (Vector3.right * 2)) < 0.3f && Mathf.Abs(body.bounds.min.y - feet) < 0.2f,
                    "rotation: native adhesion orbits the player with the deck");
                check(Mathf.Abs(Mathf.DeltaAngle(yaw + 90, look.Yaw)) < 3, "rotation: player view turns with the deck once");
                check(Flat(f.Actor.transform.position, pivot + quarter * (Vector3.forward * 2)) < 0.15f && Mathf.Abs(Mathf.DeltaAngle(actorYaw + 90, YawOf(f.Actor.transform))) < 0.5f,
                    "rotation: registered actor orbits and turns through collision Move");
                check(gm.PlayerEntity.CurrentHealth == health && falls.Falls == 0, "rotation: riding keeps native grounding and health");
                yield return new WaitForEndOfFrame(); DungeonDelaySelfTest.Capture("rotation-turntable", check);

                // Jump detaches, landing re-attaches, pause freezes the turn.
                f.Turntable.Motion.Toggle(); f.Turntable.enabled = true; yield return new WaitForSecondsRealtime(0.4f);
                driver.Jump = true; yield return new WaitForSecondsRealtime(0.15f);
                Vector3 air = body.transform.position; yield return new WaitForSecondsRealtime(0.15f);
                check(Flat(body.transform.position, air) < 0.08f, "rotation: jumping detaches the player from the turn");
                yield return new WaitForSecondsRealtime(0.7f); Vector3 landed = body.transform.position; yield return new WaitForSecondsRealtime(0.3f);
                check(Flat(body.transform.position, landed) > 0.1f, "rotation: landing re-establishes native adhesion");
                gm.PauseGame(true); float progress = f.Turntable.Motion.State.Value; yield return new WaitForSecondsRealtime(0.3f);
                check(f.Turntable.Motion.State.Value == progress, "rotation: native pause freezes the turn"); gm.PauseGame(false);
                yield return new WaitForSecondsRealtime(2.5f); f.Turntable.enabled = false;
                check(f.Turntable.Motion.State.Value == 0, "rotation: reversed turn returns to the authored yaw");
                health = gm.PlayerEntity.CurrentHealth; driver.Walk = 1; yield return new WaitForSecondsRealtime(3); driver.Walk = 0; yield return new WaitForSecondsRealtime(0.5f);
                check(body.bounds.min.y < origin.y - 5.5f && falls.Falls > 0 && gm.PlayerEntity.CurrentHealth < health, "rotation: walking off still falls with native damage");

                // Hinged door: a box and the player obstruct the swing; progress waits and resumes.
                Vector3 hinge = f.Hinge.transform.position;
                obstacle = Box(f.Root.transform, "swing obstruction", f.Root.transform.InverseTransformPoint(hinge + Quaternion.AngleAxis(45, Vector3.up) * Vector3.right * 1.1f), Vector3.one * 0.3f);
                Physics.SyncTransforms(); f.Door.Motion.Open(); f.Door.Advance(1);
                check(f.Door.Motion.State.Value == 0 && f.Door.Motion.State.Target == 90, "rotation: swept swing refuses to pass a solid obstruction");
                obstacle.SetActive(false); f.Door.Advance(1);
                check(Mathf.Abs(f.Door.Motion.State.Value - 45) < 0.01f, "rotation: pending swing resumes after the obstruction clears");
                DungeonDelaySelfTest.Warp(hinge + Quaternion.AngleAxis(70, Vector3.up) * Vector3.right * 1.0f + Vector3.down * (1.25f - 0.1f - body.height / 2));
                yield return new WaitForSecondsRealtime(0.5f); f.Door.Advance(0.5f);
                check(Mathf.Abs(f.Door.Motion.State.Value - 45) < 0.01f, "rotation: a standing player blocks the swing instead of being pushed");
                DungeonDelaySelfTest.Warp(original); yield return null; f.Door.Advance(1);
                check(Mathf.Abs(f.Door.Motion.State.Value - 90) < 0.01f && Mathf.Abs(Mathf.DeltaAngle(YawOf(f.Hinge.transform), 90)) < 0.1f, "rotation: door completes its swing once clear");
                f.Door.Motion.MoveTo(0, 90); f.Door.Advance(1);
                check(f.Door.Motion.State.Value == 0, "rotation: command closes the door again");

                // Serializer rebind and native mid-turn checkpoint.
                f.Turntable.Motion.MoveTo(90, 30); f.Turntable.Advance(1);
                string mid = SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData()); f.Turntable.Advance(1);
                host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType, mid));
                check(Mathf.Abs(f.Turntable.Motion.State.Value - 30) < 0.01f && Mathf.Abs(Mathf.DeltaAngle(YawOf(f.Table.transform), 30)) < 0.1f,
                    "rotation: serializer rebinding reinstalls the intermediate yaw");
                DungeonDelaySelfTest.Warp(f.Table.transform.position + Vector3.up * (0.35f + body.height / 2) + f.Table.transform.right * 2);
                yield return new WaitForSecondsRealtime(0.6f);
                Vector3 savedPlayer = body.transform.position;
                saves.Save(gm.PlayerEntity.Name, saveName); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
                saveKey = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, saveName);
                check(saveKey >= 0, "rotation: native checkpoint mid-turn with a rider"); if (saveKey < 0) yield break;
                gm.PlayerMotor.enabled = false; UnityEngine.Object.Destroy(f.Root); f = null; yield return null;
                saves.Load(saveKey); float deadline = Time.realtimeSinceStartup + 90;
                do { if (!saves.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); } yield return new WaitForSecondsRealtime(0.25f); }
                while ((saves.LoadInProgress || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
                f = new Fixture(host, origin);
                check(Mathf.Abs(f.Turntable.Motion.State.Value - 30) < 0.01f && f.Turntable.Motion.State.Target == 90 && f.Turntable.Motion.State.MoveSpeed == 30 &&
                    Mathf.Abs(Mathf.DeltaAngle(YawOf(f.Table.transform), 30)) < 0.1f, "rotation: native load rebuilds exact yaw, target and speed");
                check(Vector3.Distance(body.transform.position, savedPlayer) < 0.15f, "rotation: load restores rider position without carrying during restore");
                gm.PlayerMotor.enabled = motor; yaw = look.Yaw; f.Turntable.enabled = true; yield return new WaitForSecondsRealtime(2.5f); f.Turntable.enabled = false;
                Debug.Log("[DungeonSystems] Loaded turn value=" + f.Turntable.Motion.State.Value + " moving=" + f.Turntable.Motion.State.Moving + " feet=" + body.bounds.min.y + " deck=" + f.Table.transform.position.y + " yaw " + yaw + "->" + look.Yaw + " paused=" + GameManager.IsGamePaused + " player=" + body.transform.position + " pivot=" + f.Table.transform.position);
                check(f.Turntable.Motion.State.Value == 90 && Mathf.Abs(body.bounds.min.y - f.Table.transform.position.y - 0.25f) < 0.2f && Mathf.Abs(Mathf.DeltaAngle(yaw + 60, look.Yaw)) < 3,
                    "rotation: loaded turn continues with its rider to the endpoint");
                DungeonDelaySelfTest.Warp(original); UnityEngine.Object.Destroy(f.Root); f = null; yield return null; f = new Fixture(host, origin);
                check(f.Turntable.Motion.State.Value == 90 && Mathf.Abs(Mathf.DeltaAngle(YawOf(f.Table.transform), 90)) < 0.1f, "rotation: unloading and re-entry preserve terminal yaw");
                check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "rotation: unattended fixture leaves mouse free and external input disabled");
            }
            finally
            {
                driver.Walk = 0; driver.Jump = false; InputManager.Instance.ClearAllActions();
                gm.PlayerMotor.enabled = motor; DungeonDelaySelfTest.Warp(original); gm.PlayerEntity.GodMode = god; gm.DisableAI = ai; gm.PauseGame(false);
                if (f != null) UnityEngine.Object.Destroy(f.Root); if (obstacle != null) UnityEngine.Object.Destroy(obstacle);
                if (saveKey >= 0) { saves.DeleteSaveFolder(saveKey); saves.EnumerateSaves(); }
                UnityEngine.Object.Destroy(driver); UnityEngine.Object.Destroy(falls); host.StopCoroutine(free);
            }
        }
    }
}
