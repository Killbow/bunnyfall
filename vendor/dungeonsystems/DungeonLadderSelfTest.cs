using System;
using System.Collections;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Synthetic ladder fixture: a 4 m ladder against a block whose top is the landing. Unattended self-test only.
    public static class DungeonLadderSelfTest
    {
        sealed class Fixture
        {
            public GameObject Root; public DungeonLadder Ladder;
            public Fixture(Vector3 origin)
            {
                Root = new GameObject("Synthetic ladder"); Root.transform.position = origin;
                Box(Root.transform, new Vector3(0, -0.25f, 0), new Vector3(20, 0.5f, 20));
                Box(Root.transform, new Vector3(0, 2, 2), new Vector3(4, 4, 3)); // faces z = 0.5; its top (y 4) is the landing
                Ladder = DungeonLadder.Create(Root.transform, new Vector3(0, 0, 0.46f), 4, 180);
                Physics.SyncTransforms();
            }
        }
        static void Box(Transform parent, Vector3 position, Vector3 scale)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.transform.SetParent(parent, false); go.transform.localPosition = position; go.transform.localScale = scale;
        }
        static float Feet() { return GameManager.Instance.PlayerController.bounds.min.y; }
        static void Stand(Vector3 floor, float yaw, float pitch = 0)
        {
            var gm = GameManager.Instance; var body = gm.PlayerController;
            DungeonDelaySelfTest.Warp(floor + Vector3.up * (0.1f + body.height / 2));
            gm.PlayerMouseLook.SetFacing(yaw, pitch); gm.PlayerObject.transform.rotation = Quaternion.Euler(0, yaw, 0); gm.MainCamera.transform.rotation = Quaternion.Euler(pitch, yaw, 0);
        }
        static void Look(float yaw, float pitch) { var gm = GameManager.Instance; gm.PlayerMouseLook.SetFacing(yaw, pitch); gm.MainCamera.transform.rotation = Quaternion.Euler(pitch, yaw, 0); }
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool, string> check)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var look = gm.PlayerMouseLook;
            var hidden = typeof(PlayerMouseLook).GetField("forceHideCursor", BindingFlags.Instance | BindingFlags.NonPublic);
            var free = host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            var driver = host.gameObject.AddComponent<DungeonPlatformTestInput>();
            Vector3 original = gm.PlayerController.transform.position, origin = original + new Vector3(0, 100, -240);
            Fixture f = null; int saveKey = -1; string saveName = "WadImportTest-Ladder-" + Guid.NewGuid().ToString("N");
            try
            {
                bool rejected = false; try { DungeonLadder.Create(host.transform, Vector3.zero, 0.1f, 0); } catch (ArgumentException) { rejected = true; }
                check(rejected, "ladder: a ladder shorter than 0.6 m is rejected");
                f = new Fixture(origin); Vector3 o = f.Root.transform.position;
                bool hiddenBefore = (bool)hidden.GetValue(look), inputBefore = InputManager.Instance.enabled, lookBefore = look.enableMouseLook;

                // Walking into it: not before half a second, then on.
                Stand(o + new Vector3(0, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.4f);
                driver.Walk = 1; yield return new WaitForSecondsRealtime(0.3f);
                check(!f.Ladder.Attached, "ladder: walking into it briefly does not grab it");
                yield return new WaitForSecondsRealtime(0.5f);
                check(f.Ladder.Attached && gm.PlayerMotor.FreezeMotor > 0, "ladder: walking into it for half a second grabs it");

                // Forward while looking level climbs up and steps off onto the landing.
                float deadline = Time.realtimeSinceStartup + 5;
                while (f.Ladder.Attached && Time.realtimeSinceStartup < deadline) yield return null;
                driver.Walk = 0; yield return new WaitForSecondsRealtime(0.5f);
                Vector3 local = f.Root.transform.InverseTransformPoint(gm.PlayerController.transform.position);
                Debug.Log("[DungeonSystems] Ladder top exit feet=" + (Feet() - o.y) + " local=" + local);
                check(!f.Ladder.Attached && Mathf.Abs(Feet() - o.y - 4) < 0.2f && local.z > 0.8f, "ladder: climbing up steps off onto the landing at the top");
                // 0.9.2: a ladder standing 1.15 m above its landing (a hand hold, as forts build them) still sets you on the landing.
                var tall = DungeonLadder.Create(f.Root.transform, new Vector3(1.4f, 0, 0.46f), 5.15f, 180); Physics.SyncTransforms();
                Stand(o + new Vector3(1.4f, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.4f);
                check(tall.Use() && tall.Attached, "ladder: Use at the bottom of a taller ladder gets on");
                tall.Climb(1, false, 3); yield return new WaitForSecondsRealtime(0.3f);
                Debug.Log("[DungeonSystems] Tall ladder top exit feet=" + (Feet() - o.y));
                check(!tall.Attached && Mathf.Abs(Feet() - o.y - 4) < 0.2f, "ladder: a ladder taller than its landing steps off onto the landing, not above it");
                UnityEngine.Object.Destroy(tall.gameObject); yield return null;

                // 0.9.3: snapping. At 100% a snappable ladder gives way between 60% and 95% of its height, in half.
                int chance = DungeonLadder.SnapChance; DungeonLadder.SnapChance = 100;
                try
                {
                    var snappy = DungeonLadder.Create(f.Root.transform, new Vector3(-1.4f, 0, 0.46f), 4, 180); snappy.Snappable = true;
                    bool fired = false; snappy.Snapped += () => fired = true; Physics.SyncTransforms();
                    Stand(o + new Vector3(-1.4f, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.4f);
                    check(snappy.Use() && snappy.Attached, "ladder: Use at the bottom of a snappable ladder gets on");
                    float peak = 0;
                    for (int i = 0; i < 80 && snappy.Attached; i++) { snappy.Climb(1, false, 0.05f); peak = Mathf.Max(peak, Feet() - o.y); }
                    Debug.Log("[DungeonSystems] Ladder snapped at feet=" + peak);
                    check(fired && snappy.Broken && !snappy.Attached && Mathf.Abs(snappy.Height - 2) < 0.01f && peak > 4 * 0.6f - 0.15f && peak < 4 * 0.95f + 0.15f,
                        "ladder: it snaps between 60% and 95% of its height, in half, and lets the climber go (" + peak.ToString("0.00") + " m)");
                    yield return new WaitForSecondsRealtime(0.1f);
                    check(f.Root.GetComponentsInChildren<DungeonDebris>().Length > 0, "ladder: the upper half falls away as debris");
                    yield return new WaitForSecondsRealtime(1.5f);
                    check(Feet() - o.y < 0.2f, "ladder: the climber falls to the ground");
                    Stand(o + new Vector3(-1.4f, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.4f);
                    check(snappy.Use() && snappy.Attached, "ladder: the stump can be grabbed again");
                    snappy.Climb(1, false, 3); float stump = Feet() - o.y;
                    check(snappy.Attached && stump > 1.6f && stump < 2.2f, "ladder: the stump climbs to its top and no further (" + stump.ToString("0.00") + " m)");
                    snappy.Detach(false); UnityEngine.Object.Destroy(snappy.gameObject); yield return new WaitForSecondsRealtime(1.0f);
                    // A ladder its owner vetoes (the last way up) or never marks snappable does not break.
                    var sound = DungeonLadder.Create(f.Root.transform, new Vector3(-1.4f, 0, 0.46f), 4, 180); sound.Snappable = true; sound.MaySnap = () => false; Physics.SyncTransforms();
                    Stand(o + new Vector3(-1.4f, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.4f);
                    sound.Use(); for (int i = 0; i < 80 && sound.Attached; i++) sound.Climb(1, false, 0.05f);
                    yield return new WaitForSecondsRealtime(0.3f);
                    check(!sound.Broken && Mathf.Abs(Feet() - o.y - 4) < 0.2f, "ladder: a vetoed ladder holds and steps off at the top");
                    UnityEngine.Object.Destroy(sound.gameObject); yield return null;
                }
                finally { DungeonLadder.SnapChance = chance; }

                // Use from the landing, look down, forward descends and lets go on the ground.
                Stand(o + new Vector3(0, 4, 1.3f), 180); yield return new WaitForSecondsRealtime(0.4f);
                check(f.Ladder.Use() && f.Ladder.Attached, "ladder: Use from the landing gets on at the top");
                Look(180, 60); driver.Walk = 1;
                deadline = Time.realtimeSinceStartup + 5;
                while (f.Ladder.Attached && Time.realtimeSinceStartup < deadline) yield return null;
                driver.Walk = 0; yield return new WaitForSecondsRealtime(0.5f);
                check(!f.Ladder.Attached && Mathf.Abs(Feet() - o.y) < 0.2f, "ladder: looking down, forward climbs down and lets go at the bottom");

                // Back reverses; Jump pushes off; Use lets go; out of reach refuses.
                Stand(o + new Vector3(0, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.6f);
                check(f.Ladder.Use() && f.Ladder.Attached, "ladder: Use at the bottom gets on");
                f.Ladder.Climb(1, false, 0.8f); float high = Feet() - o.y; f.Ladder.Climb(-1, false, 0.2f);
                check(high > 1.9f && Feet() - o.y < high - 0.4f, "ladder: back climbs down while looking level");
                f.Ladder.Detach(true); yield return new WaitForSecondsRealtime(0.3f); // the Jump key maps here; unattended input is cleared every frame
                check(!f.Ladder.Attached && f.Root.transform.InverseTransformPoint(gm.PlayerController.transform.position).z < -0.6f, "ladder: Jump pushes off backwards");
                yield return new WaitForSecondsRealtime(1.5f);
                check(Feet() - o.y < 0.2f && gm.PlayerMotor.FreezeMotor == 0, "ladder: after pushing off the player falls to the ground and moves freely");
                Stand(o + new Vector3(0, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.6f); // pushing off leaves you out of reach
                check(f.Ladder.Use() && f.Ladder.Attached && f.Ladder.Use() && !f.Ladder.Attached, "ladder: Use gets on and Use lets go");
                Stand(o + new Vector3(0, 0, -3), 0); yield return new WaitForSecondsRealtime(0.4f);
                check(!f.Ladder.Use() && !f.Ladder.Attached, "ladder: too far away to grab");
                check((bool)hidden.GetValue(look) == hiddenBefore && InputManager.Instance.enabled == inputBefore && look.enableMouseLook == lookBefore,
                    "ladder: climbing never changes forceHideCursor, InputManager or mouse look");

                // Saving half way up loads standing, free to move.
                Stand(o + new Vector3(0, 0, -0.4f), 0); yield return new WaitForSecondsRealtime(0.6f);
                f.Ladder.Use(); f.Ladder.Climb(1, false, 0.8f);
                saves.Save(gm.PlayerEntity.Name, saveName); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
                saveKey = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, saveName);
                check(saveKey >= 0, "ladder: native checkpoint while on the ladder"); if (saveKey < 0) yield break;
                UnityEngine.Object.Destroy(f.Root); f = null; yield return null;
                saves.Load(saveKey); deadline = Time.realtimeSinceStartup + 90;
                do { if (!saves.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); } yield return new WaitForSecondsRealtime(0.25f); }
                while ((saves.LoadInProgress || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
                f = new Fixture(origin); yield return new WaitForSecondsRealtime(0.6f);
                check(!f.Ladder.Attached && gm.PlayerMotor.FreezeMotor == 0, "ladder: loading a save made on the ladder leaves the player free");
                check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "ladder: unattended fixture leaves mouse free and external input disabled");
            }
            finally
            {
                driver.Walk = 0; driver.Jump = false; InputManager.Instance.ClearAllActions();
                if (f != null) { f.Ladder.Detach(false); UnityEngine.Object.Destroy(f.Root); }
                DungeonDelaySelfTest.Warp(original); gm.PauseGame(false);
                if (saveKey >= 0) { saves.DeleteSaveFolder(saveKey); saves.EnumerateSaves(); }
                UnityEngine.Object.Destroy(driver); host.StopCoroutine(free);
            }
        }
    }
}
