using System;
using System.Collections;
using System.IO;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    public static class DungeonSystemsSelfTest
    {
        static int checks, failures;
        static void Check(bool ok, string message)
        {
            checks++; if (!ok) failures++;
            Debug.Log("[DungeonSystems] SELFTEST " + (ok ? "PASS " : "FAIL ") + message);
        }
        public static void TryStart(DungeonSystemsMod host)
        {
            string flag = Path.Combine(Application.streamingAssetsPath, "ArenaImport/selftest-autorun.txt");
            if (!File.Exists(flag) || !File.ReadAllLines(flag).Contains("dungeonsystemstest")) return;
            File.Delete(flag); host.StartCoroutine(Run(host));
        }
        static IEnumerator Run(DungeonSystemsMod host)
        {
            Application.runInBackground = true;
            yield return null;
            InputManager.Instance.enabled = false; InputManager.Instance.ClearAllActions();
            if (GameManager.HasInstance && GameManager.Instance.PlayerMouseLook != null)
            {
                var look = GameManager.Instance.PlayerMouseLook;
                look.ForceHideCursor(false); look.cursorActive = true; look.lockCursor = false;
            }
            Cursor.lockState = CursorLockMode.None;
            GameObject room = new GameObject("Dungeon Systems independent test");
            try
            {
                var session = host.Open(room, "independent-test:room");
                float height = 0;
                var door = session.AddMover("door", 0, 4, 2, 2, true, value => height = value);
                door.enabled = false;
                int fired = 0;
                var lever = session.AddTrigger(room, "lever", true, () => { fired++; door.Open(); });
                Check(lever.TryActivate() && !lever.TryActivate() && fired == 1, "one-use switch executes exactly once without WAD Import");
                door.Advance(1);
                Check(height == 2, "generic motion callback drives consumer geometry");
                string json = SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData());
                var saved = SaveLoadManager.Deserialize(host.SaveDataType, json);
                door.Advance(1); host.RestoreSaveData(saved);
                Check(height == 2 && lever.Used && !lever.TryActivate(), "native serializer roundtrip restores moving door and used switch");
                door.Advance(1);
                Check(height == 4, "restored motion continues to destination");
                door.OpenPermanently();
                saved = SaveLoadManager.Deserialize(host.SaveDataType, SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData()));
                host.RestoreSaveData(saved); door.Advance(20);
                Check(height == 4 && door.Motion.State.StayOpen, "permanent opening survives native serialization without WAD Import");
                float floorHeight = 0; bool floorBlocked = false;
                var floor = session.AddMover("floor", 72, -200, 35, 0, false, value => floorHeight = value, () => floorBlocked);
                floor.enabled = false; floor.MoveTo(-200, 140); floor.Advance(0.25f);
                Check(floorHeight == 37, "explicit consumer floor starts at upper height and lowers at commanded speed");
                saved = SaveLoadManager.Deserialize(host.SaveDataType, SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData()));
                floor.Advance(1); host.RestoreSaveData(saved);
                Check(floorHeight == 37 && floor.Motion.State.MoveSpeed == 140, "native serializer rebinds explicit target speed and intermediate position");
                floor.Advance(10); floor.MoveTo(72, 35); floorBlocked = true; floor.Advance(1);
                Check(floorHeight == -200 && floor.Motion.State.Target == 72, "obstructed explicit target waits without reversing");
                floorBlocked = false; floor.Advance(10);
                Check(floorHeight == 72, "explicit floor resumes towards upper bound after obstruction clears");
                var second = host.Open(new GameObject("Independent second dungeon"), "another-mod:room");
                var secondLever = second.AddTrigger(second.gameObject, "lever", true, () => fired++);
                Check(secondLever.TryActivate() && fired == 2, "mechanism IDs are isolated by namespaced dungeon session");
                int damage = 0; bool exposed = true;
                var hazard = room.AddComponent<DungeonHazard>(); hazard.enabled = false;
                hazard.Configure(1, () => exposed, () => damage += 5);
                hazard.Advance(0.5f); Check(damage == 0, "hazard respects its interval");
                hazard.Advance(0.5f); Check(damage == 5, "hazard invokes consumer damage");
                exposed = false; hazard.Advance(2); Check(damage == 5, "hazard stops outside its exposure region");
                Vector3 displacement = Vector3.zero;
                var flow = room.AddComponent<DungeonFlow>(); flow.enabled = false;
                flow.Configure(Vector3.left * 2, () => exposed, delta => displacement += delta);
                flow.Advance(1); Check(displacement == Vector3.zero, "generic flow stays inactive outside its exposure region");
                exposed = true; flow.Advance(0.25f);
                Check(displacement == Vector3.left * 0.5f, "generic flow applies configured velocity through consumer movement");
                flow.Advance(0.75f); Check(displacement == Vector3.left * 2, "flow displacement is independent of interval subdivision");
                bool rejected = false;
                try { flow.Configure(new Vector3(float.NaN,0,0), () => true, delta => { }); } catch (ArgumentException) { rejected = true; }
                Check(rejected, "flow rejects non-finite velocity without replacing valid configuration");
                rejected = false; try { flow.Advance(-1); } catch (ArgumentException) { rejected = true; }
                Check(rejected, "flow rejects negative elapsed time");
                UnityEngine.Object.Destroy(second.gameObject);
                Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "independent unattended test keeps input disabled and mouse free");
            }
            catch (Exception ex) { Check(false, ex.ToString()); }
            UnityEngine.Object.Destroy(room);
            foreach (var delayed in new[] { DungeonDelaySelfTest.Run(host, Check), DungeonPlatformSelfTest.Run(host, Check), DungeonPlatformFixture.Run(host, Check), DungeonRotationSelfTest.Run(host, Check), DungeonBreakableSelfTest.Run(host, Check), DungeonBuildSetSelfTest.Run(host, Check), DungeonBallistaSelfTest.Run(host, Check), DungeonLadderSelfTest.Run(host, Check) })
            {
                while (true)
                {
                    bool more = false;
                    try { more = delayed.MoveNext(); }
                    catch (Exception ex) { Check(false, ex.ToString()); }
                    if (!more) break;
                    yield return delayed.Current;
                }
                ((IDisposable)delayed).Dispose();
            }
            Debug.Log("[DungeonSystems] SELFTEST DONE with " + failures + " failure(s), " + checks + " checks.");
            Debug.Log("[ArenaImport] SELFTEST DONE with " + failures + " failure(s) (Dungeon Systems).");
            yield return new WaitForSecondsRealtime(1);
            Application.Quit();
        }
    }
}
