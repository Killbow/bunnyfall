using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.UserInterfaceWindows;

namespace DungeonSystems
{
    // Synthetic opt-in fixture, reached only through the independent unattended test flag.
    public static class DungeonDelaySelfTest
    {
        sealed class Fixture
        {
            public GameObject Root, Barrier, Switch;
            public DungeonSession Session;
            public DungeonDelay Delay;
            public DungeonTrigger Release, Lever;
            public Fixture(DungeonSystemsMod host, Vector3 origin)
            {
                Root = new GameObject("Synthetic delayed barrier"); Root.transform.position = origin;
                Session = host.Open(Root, "dungeonsystems-test:delay-v1");
                Cube("floor", new Vector3(0,-0.25f,0), new Vector3(8,0.5f,12));
                Barrier = Cube("barrier", new Vector3(0,2,1), new Vector3(6,4,0.3f));
                Release = Session.AddTrigger(Root, "release", true, () => Barrier.SetActive(false));
                Barrier.SetActive(!Release.Used);
                Delay = Session.AddDelay("delay", 10, () => Release.TryActivate()); Delay.enabled = false;
                Switch = Cube("switch", new Vector3(-2,1.5f,-2), Vector3.one * 0.5f);
                Lever = Session.AddTrigger(Switch, "lever", false, () => Delay.StartCountdown());
                Physics.SyncTransforms();
            }
            GameObject Cube(string name, Vector3 position, Vector3 scale)
            {
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = name;
                go.transform.SetParent(Root.transform, false); go.transform.localPosition = position; go.transform.localScale = scale;
                return go;
            }
        }
        internal static IEnumerator FreeMouse()
        {
            while (true)
            {
                InputManager.Instance.enabled = false; InputManager.Instance.ClearAllActions();
                var look = GameManager.Instance.PlayerMouseLook;
                look.ForceHideCursor(false); look.cursorActive = true; look.lockCursor = false;
                Cursor.lockState = CursorLockMode.None;
                yield return null;
            }
        }
        internal static void Warp(Vector3 position)
        {
            var gm = GameManager.Instance; var controller = gm.PlayerObject.GetComponent<CharacterController>();
            controller.enabled = false; controller.transform.position = position; controller.enabled = true;
            gm.PlayerMotor.CancelMovement = true;
            gm.PlayerObject.GetComponent<PlayerGroundMotor>().ClearActivePlatform(); gm.AcrobatMotor.ClearFallingDamage();
            gm.PlayerMouseLook.SetFacing(0,0); gm.PlayerObject.transform.rotation = Quaternion.identity;
            gm.MainCamera.transform.rotation = Quaternion.identity;
            Physics.SyncTransforms();
        }
        internal static void Capture(string name, Action<bool,string> check)
        {
            var shot = ScreenCapture.CaptureScreenshotAsTexture();
            bool visible = shot.GetPixels32().Any(p => p.r > 24 || p.g > 24 || p.b > 24);
            check(visible, "rendered nonblack synthetic fixture: " + name);
            if (!visible) { UnityEngine.Object.Destroy(shot); throw new InvalidOperationException("Black fixture frame; stop background test."); }
            string output = Path.Combine(DaggerfallUnity.Settings.PersistentDataPath,"DungeonSystemsSelfTest"); Directory.CreateDirectory(output);
            File.WriteAllBytes(Path.Combine(output,name + ".png"),shot.EncodeToPNG());
            UnityEngine.Object.Destroy(shot);
        }
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool,string> check)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance;
            var freeMouse = host.StartCoroutine(FreeMouse());
            Fixture fixture = null; GameObject controls = null; int saveKey = -1;
            string saveName = "WadImportTest-DungeonDelay-" + Guid.NewGuid().ToString("N");
            bool oldAI = gm.DisableAI; bool motorEnabled = gm.PlayerMotor.enabled;
            try
            {
                controls = new GameObject("Delay transition tests");
                var session = host.Open(controls, "dungeonsystems-test:transitions");
                int fired = 0;
                var timer = session.AddDelay("timer", 2, () => fired++); timer.enabled = false;
                timer.Advance(10); check(fired == 0, "unarmed delay is inert");
                timer.StartCountdown(); timer.Advance(0.75f); timer.StartCountdown();
                check(timer.State.Remaining == 1.25f, "repeated arming does not postpone the original deadline");
                timer.Cancel(); timer.Advance(10);
                check(fired == 0 && !timer.State.Running && timer.State.Remaining == 0, "cancel stops without releasing the action");
                timer.StartCountdown(); timer.Advance(1); timer.Advance(1); timer.Advance(10);
                check(fired == 1 && !timer.State.Running, "delay releases exactly once at the deadline");
                timer.StartCountdown(); timer.Advance(20); check(fired == 2, "completed delay can be armed again and clamps a large delta");
                foreach (float invalid in new[] { -1f, float.NaN, float.PositiveInfinity })
                {
                    bool rejected = false; try { timer.Advance(invalid); } catch (ArgumentException) { rejected = true; }
                    check(rejected && fired == 2, "invalid delay delta preserves state: " + invalid);
                }
                foreach (float invalid in new[] { 0f, -1f, float.NaN, float.PositiveInfinity })
                {
                    bool rejected = false; try { session.AddDelay("bad", invalid, () => { }); } catch (ArgumentException) { rejected = true; }
                    check(rejected, "invalid delay duration rejected before registration: " + invalid);
                }
                bool duplicate = false; try { session.AddDelay("timer", 2, () => { }); } catch (ArgumentException) { duplicate = true; }
                check(duplicate, "duplicate live delay identity rejected");
                DungeonDelay chained = null;
                chained = session.AddDelay("chain", 1, () => { fired++; chained.StartCountdown(); }); chained.enabled = false;
                chained.StartCountdown(); chained.Advance(10);
                check(fired == 3 && chained.State.Running && chained.State.Remaining == 1, "callback can rearm without recursive firing or lost state");
                chained.Cancel();
                var next = session.AddDelay("next", 1, () => fired++); next.enabled = false;
                var first = session.AddDelay("first", 1, () => next.StartCountdown()); first.enabled = false;
                first.StartCountdown(); first.Advance(1); next.Advance(0.5f);
                check(fired == 3 && next.State.Remaining == 0.5f, "consumer callbacks chain independent saved delays");
                string json = SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData());
                next.Advance(1); host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType, json));
                check(next.State.Remaining == 0.5f && next.State.Running, "native serializer rebinds a running downstream delay without firing");
                next.Advance(0.5f); check(fired == 5, "restored downstream delay releases once");
                json = "{\"Version\":1,\"Sessions\":[{\"Id\":\"dungeonsystems-test:transitions\",\"Records\":[{\"Id\":\"timer\"}]}]}";
                host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType, json));
                check(!timer.State.Running && timer.State.Remaining == 0, "schema-1 record without Delay defaults to an unarmed timer");
                var record = ((DungeonSystemsSaveData)host.GetSaveData()).Sessions.First(s => s.Id == session.Id).Records.First(r => r.Id == "timer");
                foreach (var invalid in new[] { new DelayState { Running=true, Remaining=3 }, new DelayState { Running=true },
                    new DelayState { Remaining=1 }, new DelayState { Remaining=float.NaN }, new DelayState { Remaining=-1 } })
                {
                    var valid = record.Delay; record.Delay = invalid;
                    bool rejected = false; try { timer.Restore(record); } catch (ArgumentException) { rejected = true; }
                    record.Delay = valid;
                    check(rejected && timer.State == valid, "invalid saved countdown rejected before replacing live state");
                }
                session.Record("bad-saved").Delay = new DelayState { Running = true, Remaining = 3 };
                bool badSave = false; try { session.AddDelay("bad-saved", 2, () => { }); } catch (ArgumentException) { badSave = true; }
                check(badSave && session.GetComponentsInChildren<DungeonDelay>().All(d => d.Id != "bad-saved"),
                    "rejected saved countdown leaves no active partially configured component");
                UnityEngine.Object.Destroy(controls); controls = null;
                yield return null;

                float deadline = Time.realtimeSinceStartup + 60;
                while (!saves.IsReady() && Time.realtimeSinceStartup < deadline) yield return new WaitForSecondsRealtime(0.5f);
                yield return new WaitForSecondsRealtime(2);
                gm.StartGameBehaviour.CharacterDocument = null;
                gm.StartGameBehaviour.StartMethod = StartGameBehaviour.StartMethods.NewCharacter;
                deadline = Time.realtimeSinceStartup + 150;
                while ((!gm.PlayerEnterExit.IsPlayerInsideDungeon || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline)
                {
                    var video = DaggerfallUI.UIManager.TopWindow as DaggerfallVidPlayerWindow;
                    if (video != null)
                    {
                        typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoFinishedHandler", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(video, null);
                        typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoEndGlobalEvent", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(video, null);
                        video.CloseWindow(); gm.PlayerMouseLook.ForceHideCursor(false);
                    }
                    DaggerfallUI.Instance.PopToHUD(); yield return new WaitForSecondsRealtime(0.5f);
                }
                DaggerfallUI.Instance.PopToHUD(); DaggerfallUI.Instance.FadeBehaviour.ClearFade(); gm.PauseGame(false);
                yield return new WaitForSecondsRealtime(2);
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                check(gm.IsPlayingGame() && gm.PlayerEnterExit.IsPlayerInsideDungeon, "independent fixture starts a new disposable native game");
                if (!gm.IsPlayingGame()) yield break;
                gm.DisableAI = true;
                if (gm.PlayerEntity.BackStory == null) gm.PlayerEntity.BackStory = new List<string>();
                Vector3 original = gm.PlayerObject.transform.position, origin = original + new Vector3(200,100,0);
                fixture = new Fixture(host, origin);
                var actorObject = new GameObject("Synthetic collision actor"); actorObject.transform.SetParent(fixture.Root.transform, false);
                var actor = actorObject.AddComponent<CharacterController>(); actor.height = 1.8f; actor.radius = 0.3f;
                actor.transform.position = origin + new Vector3(0,1,-2); actor.Move(Vector3.forward * 5);
                check(actor.transform.position.z < origin.z + 1, "synthetic actor is physically blocked before delayed release");
                gm.PlayerMotor.enabled = false;
                Warp(origin + new Vector3(0,2,-2));
                var player = gm.PlayerObject.GetComponent<CharacterController>(); player.Move(Vector3.forward * 5);
                check(player.transform.position.z < origin.z + 1, "native player collision blocks passage before release");
                RaycastHit hit;
                bool aimed = Physics.Raycast(fixture.Switch.transform.position - Vector3.forward * 2, Vector3.forward, out hit, 3) && hit.transform == fixture.Switch.transform;
                if (aimed) hit.transform.GetComponent<IPlayerActivable>().Activate(hit);
                check(aimed && fixture.Delay.State.Running && fixture.Lever.Used, "native DFU activable ray arms the delayed barrier");
                fixture.Delay.Advance(3);
                check(fixture.Barrier.activeSelf && fixture.Delay.State.Remaining == 7, "solid barrier remains closed during countdown");
                yield return new WaitForEndOfFrame(); Capture("delay-armed", check);
                Warp(original); gm.PlayerMotor.enabled = motorEnabled;
                saves.Save(gm.PlayerEntity.Name, saveName);
                yield return new WaitForSecondsRealtime(2);
                saves.EnumerateSaves(); saveKey = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, saveName);
                check(saveKey >= 0, "mid-countdown checkpoint written through native SaveLoadManager");
                if (saveKey < 0) yield break;
                string nativeSave = File.ReadAllText(Path.Combine(saves.GetSaveFolder(saveKey), "mod_dungeonsystems.txt"));
                check(nativeSave.Contains("\"Delay\"") && nativeSave.Contains("\"Remaining\""), "native dependency save contains the countdown record");
                fixture.Delay.Cancel(); UnityEngine.Object.Destroy(fixture.Root); fixture = null;
                yield return new WaitForSecondsRealtime(0.5f);
                fixture = new Fixture(host, origin);
                check(!fixture.Delay.State.Running, "unloading and rebinding retains cancelled state without arming");
                UnityEngine.Object.Destroy(fixture.Root); fixture = null; yield return null;
                saves.Load(saveKey); deadline = Time.realtimeSinceStartup + 90;
                do
                {
                    if (!saves.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); }
                    yield return new WaitForSecondsRealtime(0.25f);
                } while ((saves.LoadInProgress || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
                fixture = new Fixture(host, origin);
                check(fixture.Delay.State.Running && fixture.Delay.State.Remaining == 7 && fixture.Barrier.activeSelf,
                    "native load and rebuilt geometry restore exact pending delay without offline elapsed time");
                fixture.Delay.enabled = true;
                gm.PauseGame(true); float remaining = fixture.Delay.State.Remaining;
                yield return new WaitForSecondsRealtime(0.4f);
                check(fixture.Delay.State.Remaining == remaining, "automatic countdown freezes while game is paused");
                gm.PauseGame(false); yield return new WaitForSecondsRealtime(0.3f);
                fixture.Delay.enabled = false;
                check(fixture.Delay.State.Remaining < remaining && fixture.Barrier.activeSelf, "automatic countdown resumes during native play");
                fixture.Delay.Advance(20);
                check(fixture.Release.Used && !fixture.Barrier.activeSelf && !fixture.Release.TryActivate(), "elapsed action releases barrier once through the saved one-use trigger");
                gm.PlayerMotor.enabled = false; Warp(origin + new Vector3(0,2,-2));
                player.Move(Vector3.forward * 5);
                check(player.transform.position.z > origin.z + 1.5f, "native player collision permits passage after release");
                Warp(origin + new Vector3(0,2,-2));
                yield return new WaitForEndOfFrame(); Capture("delay-released", check);
                Warp(original); gm.PlayerMotor.enabled = motorEnabled;
                UnityEngine.Object.Destroy(fixture.Root); fixture = null; yield return null;
                fixture = new Fixture(host, origin);
                check(!fixture.Barrier.activeSelf && fixture.Release.Used && !fixture.Delay.State.Running, "re-entry reapplies terminal geometry without replaying the action");
                fixture.Lever.TryActivate(); fixture.Delay.Advance(20);
                check(!fixture.Barrier.activeSelf && !fixture.Delay.State.Running, "repeat switch can rearm but cannot repeat a one-use release");
                var once = fixture.Session.AddTrigger(fixture.Switch, "once", true, () => fixture.Delay.StartCountdown());
                check(once.TryActivate() && !once.TryActivate(), "existing one-use switch can arm a delay only once");
                fixture.Delay.Cancel();
                check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "native tests leave unattended input disabled and cursor released");
            }
            finally
            {
                if (fixture != null) UnityEngine.Object.Destroy(fixture.Root);
                if (controls != null) UnityEngine.Object.Destroy(controls);
                if (saveKey >= 0) { saves.DeleteSaveFolder(saveKey); saves.EnumerateSaves(); }
                gm.DisableAI = oldAI; gm.PlayerMotor.enabled = motorEnabled; gm.PauseGame(false);
                host.StopCoroutine(freeMouse);
            }
        }
    }
}
