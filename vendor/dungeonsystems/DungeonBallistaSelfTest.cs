using System;
using System.Collections;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;

namespace DungeonSystems
{
    // Synthetic ballista fixture: a crewed ballista engages, respects cover and arc, loses its crew, then the player mounts it.
    public static class DungeonBallistaSelfTest
    {
        sealed class Fixture
        {
            public GameObject Root, Wall;
            public DungeonSession Session;
            public DungeonBallista Ballista;
            public Fixture(DungeonSystemsMod host, Vector3 origin, bool spawnCrew)
            {
                Root = new GameObject("Synthetic ballista"); Root.transform.position = origin;
                Session = host.Open(Root, "dungeonsystems-test:ballista-v1");
                var floor = GameObject.CreatePrimitive(PrimitiveType.Cube); floor.transform.SetParent(Root.transform, false);
                floor.transform.localPosition = new Vector3(0, -0.25f, 10); floor.transform.localScale = new Vector3(80, 0.5f, 80);
                Wall = GameObject.CreatePrimitive(PrimitiveType.Cube); Wall.transform.SetParent(Root.transform, false);
                Wall.transform.localPosition = new Vector3(0, 2, 10); Wall.transform.localScale = new Vector3(20, 4, 0.5f); Wall.SetActive(false);
                Ballista = Session.AddBallista("tower-ballista", Root.transform, Vector3.zero, 0, true);
                if (spawnCrew && !Ballista.State.Unmanned)
                {
                    var crew = GameObjectHelper.CreateEnemy("Ballista crew", MobileTypes.Orc, new Vector3(0, 1, -2), parent: Root.transform);
                    Ballista.SetCrew(crew.GetComponent<DaggerfallEntityBehaviour>());
                }
                Physics.SyncTransforms();
            }
        }
        static readonly FieldInfo hidden = typeof(PlayerMouseLook).GetField("forceHideCursor", BindingFlags.Instance | BindingFlags.NonPublic);
        static void Stand(Vector3 floor, float yaw = 0)
        {
            var body = GameManager.Instance.PlayerController;
            DungeonDelaySelfTest.Warp(floor + Vector3.up * (0.1f + body.height / 2));
            GameManager.Instance.PlayerMouseLook.SetFacing(yaw, 0);
        }
        // Unattended tests release the cursor, so mouse look does not rewrite the camera; turn both explicitly.
        static void Look(float yaw, float pitch = 0)
        {
            var gm = GameManager.Instance; gm.PlayerMouseLook.SetFacing(yaw, pitch); gm.MainCamera.transform.rotation = Quaternion.Euler(pitch, yaw, 0);
        }
        static void Look(Vector3 direction) { var e = Quaternion.LookRotation(direction).eulerAngles; Look(e.y, e.x > 180 ? e.x - 360 : e.x); }
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool, string> check)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var player = gm.PlayerEntity; var look = gm.PlayerMouseLook;
            var free = host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            Vector3 original = gm.PlayerController.transform.position, origin = original + new Vector3(-240, 100, 0);
            bool god = player.GodMode, ai = gm.DisableAI, sheathed = gm.WeaponManager.Sheathed;
            Fixture f = null; GameObject target = null; int saveKey = -1;
            string saveName = "WadImportTest-Ballista-" + Guid.NewGuid().ToString("N");
            try
            {
                gm.DisableAI = true; player.GodMode = false; player.SetHealth(player.MaxHealth);
                f = new Fixture(host, origin, true); Vector3 o = f.Root.transform.position;
                int shots = 0; f.Ballista.Fired += p => shots++;
                check(f.Ballista.CrewAlive && !f.Ballista.State.Unmanned && !f.Ballista.CanMount, "ballista: crewed ballista starts manned and refuses the player");

                // Engage a visible player in front.
                Stand(o + new Vector3(4, 0, 20)); int health = player.CurrentHealth;
                float deadline = Time.realtimeSinceStartup + 6;
                while (shots == 0 && Time.realtimeSinceStartup < deadline) yield return null;
                yield return new WaitForSecondsRealtime(1.2f);
                Debug.Log("[DungeonSystems] Ballista engage shots=" + shots + " health " + health + "->" + player.CurrentHealth + " yaw=" + f.Ballista.State.Yaw + " pitch=" + f.Ballista.State.Pitch);
                check(shots == 1 && player.CurrentHealth == health - f.Ballista.Damage, "ballista: crew turns, telegraphs and hits a standing player once per reload");
                check(Mathf.Abs(f.Ballista.State.Yaw - Mathf.Atan2(4, 20) * Mathf.Rad2Deg) < 3, "ballista: head yaws toward the target");

                // Cover and arc.
                f.Wall.SetActive(true); Physics.SyncTransforms(); shots = 0; yield return new WaitForSecondsRealtime(4.5f);
                check(shots == 0, "ballista: no shot without line of sight");
                f.Wall.SetActive(false); Stand(o + new Vector3(0, 0, -15)); Physics.SyncTransforms(); yield return new WaitForSecondsRealtime(4);
                check(shots == 0, "ballista: no shot outside its arc");
                f.Wall.SetActive(true); Physics.SyncTransforms();

                // Serializer roundtrip keeps aim.
                f.Ballista.State.Yaw = 20; string mid = SaveLoadManager.Serialize(host.SaveDataType, host.GetSaveData()); f.Ballista.State.Yaw = -10;
                host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType, mid));
                check(f.Ballista.State.Yaw == 20 && !f.Ballista.State.Unmanned, "ballista: serializer restores aim and crewed state");

                // Wounds (0.9.1): from afar the crewman keeps cranking; struck close by he leaves the ballista, which is then free.
                var crewman = f.Ballista.Crew; Stand(o + new Vector3(0, 0, 20)); yield return new WaitForSecondsRealtime(0.3f);
                crewman.Entity.DecreaseHealth(1); yield return new WaitForSecondsRealtime(0.3f);
                check(f.Ballista.Crew == crewman && !f.Ballista.State.Unmanned, "ballista: a wound from afar keeps the crew at the crank");
                bool left = false; f.Ballista.CrewDisengaged += () => left = true;
                Stand(crewman.transform.position + crewman.transform.right * 1.5f); yield return new WaitForSecondsRealtime(0.3f);
                crewman.Entity.DecreaseHealth(1); yield return new WaitForSecondsRealtime(0.3f);
                check(left && f.Ballista.Crew == null && f.Ballista.State.Unmanned && crewman.Entity.CurrentHealth > 0, "ballista: a crewman struck close by leaves the ballista to fight");
                f.Ballista.State.Unmanned = false; f.Ballista.SetCrew(crewman);   // re-man it for the checks below

                // Kill the crew.
                bool lost = false; f.Ballista.CrewLost += () => lost = true;
                f.Ballista.Crew.Entity.SetHealth(0); yield return new WaitForSecondsRealtime(1.5f);
                check(lost && f.Ballista.State.Unmanned && !f.Ballista.CrewAlive, "ballista: killing the crew leaves it unmanned");
                shots = 0; f.Wall.SetActive(false); Stand(o + new Vector3(0, 0, 20)); Physics.SyncTransforms(); yield return new WaitForSecondsRealtime(3);
                check(shots == 0, "ballista: an unmanned ballista never fires on its own");
                check(Mathf.Abs(f.Ballista.State.Yaw) < 0.5f, "ballista: unmanned head returns to rest");

                // Mount, aim, fire at a target, reload, dismount.
                target = GameObjectHelper.CreateEnemy("Ballista target", MobileTypes.Orc, new Vector3(0, 1, 25), parent: f.Root.transform);
                var targetBody = target.GetComponent<DaggerfallEntityBehaviour>();
                Stand(o + new Vector3(0, 0, 8)); yield return new WaitForSecondsRealtime(0.3f);
                check(!f.Ballista.CanMount && !f.Ballista.Use.TryActivate() && !f.Ballista.Mounted, "ballista: too far away to mount");
                bool hiddenBefore = (bool)hidden.GetValue(look), inputBefore = InputManager.Instance.enabled, lookBefore = look.enableMouseLook;
                gm.WeaponManager.Sheathed = false;
                Stand(o + new Vector3(0, 0, -2.5f)); yield return new WaitForSecondsRealtime(0.4f);
                check(f.Ballista.Use.TryActivate() && f.Ballista.Mounted && gm.WeaponManager.Sheathed, "ballista: native Activate mounts the unmanned ballista and sheathes weapons");
                yield return new WaitForSecondsRealtime(0.5f);
                Vector3 seat = f.Root.transform.TransformPoint(new Vector3(0, 0, -2));
                check(Vector2.Distance(new Vector2(gm.PlayerController.transform.position.x, gm.PlayerController.transform.position.z), new Vector2(seat.x, seat.z)) < 0.2f && gm.PlayerMotor.FreezeMotor > 0,
                    "ballista: mounted player is held behind the stock");
                Look(30); yield return new WaitForSecondsRealtime(0.5f);
                check(Mathf.Abs(f.Ballista.State.Yaw - 30) < 1.5f, "ballista: mouse look turns the mounted ballista");
                Look(100); yield return new WaitForSecondsRealtime(0.5f);
                check(Mathf.Abs(f.Ballista.State.Yaw - 60) < 1.5f && Mathf.Abs(Mathf.DeltaAngle(look.Yaw, 60)) < 2, "ballista: aim and view stop at the arc limit");
                // Looking up past the elevation limit holds the view at the limit (DFU's SetFacing(Vector3) used to flip it straight down).
                Look(30, -50); yield return new WaitForSecondsRealtime(0.5f);
                Debug.Log("[DungeonSystems] Look-up hold: view pitch=" + look.Pitch + " ballista pitch=" + f.Ballista.State.Pitch);
                check(Mathf.Abs(f.Ballista.State.Pitch - f.Ballista.MaxPitch) < 1.5f && Mathf.Abs(look.Pitch + f.Ballista.MaxPitch) < 2, "ballista: looking up stops the view at the elevation limit");
                Look(30, 0); yield return new WaitForSecondsRealtime(0.3f);
                // The seat follows the head, so re-aim from where the camera settles.
                for (int i = 0; i < 3; i++) { Look(f.Root.transform.TransformPoint(new Vector3(0, 1.2f, 25)) - gm.MainCamera.transform.position); yield return new WaitForSecondsRealtime(0.4f); }
                int targetHealth = targetBody.Entity.CurrentHealth; var bolt = f.Ballista.FireFromPlayer();
                Debug.Log("[DungeonSystems] Player aim yaw=" + f.Ballista.State.Yaw + " pitch=" + f.Ballista.State.Pitch + " camera=" + gm.MainCamera.transform.forward + " cameraPos=" + gm.MainCamera.transform.position + " target=" + target.transform.position + " bolt=" + (bolt != null ? bolt.transform.position + " v=" + bolt.Velocity : "none"));
                if (bolt != null) bolt.HitActor += a => Debug.Log("[DungeonSystems] Player bolt hit " + a.name);
                check(bolt != null && bolt.Source == gm.PlayerEntityBehaviour && f.Ballista.FireFromPlayer() == null, "ballista: player fires a bolt, then must wait for the reload");
                yield return new WaitForSecondsRealtime(1.2f);
                Debug.Log("[DungeonSystems] Player bolt target health " + targetHealth + "->" + targetBody.Entity.CurrentHealth);
                check(targetBody.Entity.CurrentHealth == Mathf.Max(0, targetHealth - f.Ballista.Damage), "ballista: player's bolt hits an enemy for the ballista's damage");
                yield return new WaitForSecondsRealtime(2.5f);
                check(f.Ballista.Loaded, "ballista: reload completes and a new bolt is laid");
                // 0.9.15 (owner): a bolt sets off an attack trigger it lands on (Forts' hanging logs and powder kegs).
                UnityEngine.Object.Destroy(target); target = GameObject.CreatePrimitive(PrimitiveType.Cube); target.name = "Ballista attack target";
                target.transform.SetParent(f.Root.transform, false); target.transform.localPosition = new Vector3(0, 1.2f, 25); target.transform.localScale = new Vector3(1.6f, 1.8f, 0.8f);
                Physics.SyncTransforms();
                bool struck = false; f.Session.AddAttackTrigger(target, "ballista-struck-target", true, () => struck = true);
                check(f.Ballista.FireFromPlayer() != null, "ballista: fires at a trap target");
                yield return new WaitForSecondsRealtime(1.2f);
                check(struck, "ballista: a bolt sets off an attack trigger it hits");
                yield return new WaitForSecondsRealtime(2.5f);
                f.Ballista.Dismount(); yield return new WaitForSecondsRealtime(0.3f);
                check(!f.Ballista.Mounted && !gm.WeaponManager.Sheathed && gm.PlayerMotor.FreezeMotor == 0, "ballista: dismount restores the weapon state and frees movement");
                check((bool)hidden.GetValue(look) == hiddenBefore && InputManager.Instance.enabled == inputBefore && look.enableMouseLook == lookBefore,
                    "ballista: mounting never changes forceHideCursor, InputManager or mouse look");
                check(!f.Ballista.CanMount, "ballista: a short pause prevents the dismount press from remounting");

                // Native save while mounted loads dismounted and free to move.
                yield return new WaitForSecondsRealtime(0.5f); f.Ballista.Use.TryActivate(); Look(20); yield return new WaitForSecondsRealtime(0.5f);
                check(f.Ballista.Mounted, "ballista: remounts after the pause");
                saves.Save(player.Name, saveName); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
                saveKey = saves.FindSaveFolderByNames(player.Name, saveName);
                check(saveKey >= 0, "ballista: native checkpoint while mounted"); if (saveKey < 0) yield break;
                UnityEngine.Object.Destroy(f.Root); f = null; target = null; yield return null;
                check(gm.PlayerMotor.FreezeMotor <= 0.25f, "ballista: destroying a mounted ballista releases the player");
                saves.Load(saveKey); deadline = Time.realtimeSinceStartup + 90;
                do { if (!saves.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); } yield return new WaitForSecondsRealtime(0.25f); }
                while ((saves.LoadInProgress || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
                f = new Fixture(host, origin, true);
                check(f.Ballista.State.Unmanned && !f.Ballista.Mounted && f.Ballista.Crew == null && Mathf.Abs(f.Ballista.State.Yaw - 20) < 2,
                    "ballista: native load rebuilds it unmanned, dismounted, with its saved aim");
                yield return new WaitForSecondsRealtime(1.5f);
                check(Mathf.Abs(f.Ballista.State.Yaw) < 0.5f, "ballista: a loaded unmanned ballista swings back to rest");
                check(gm.PlayerMotor.FreezeMotor == 0, "ballista: player is free to move after loading a mounted save");
                var record = ((DungeonSystemsSaveData)host.GetSaveData()).Sessions.Find(s => s.Id == f.Session.Id).Records.Find(r => r.Id == "tower-ballista");
                var valid = record.Ballista; record.Ballista = new BallistaState { Initialized = true, Unmanned = true, Yaw = 170 };
                bool rejected = false; try { f.Ballista.Restore(record); } catch (ArgumentException) { rejected = true; }
                record.Ballista = valid;
                check(rejected, "ballista: saved aim outside the arc is rejected");
                check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "ballista: unattended fixture leaves mouse free and external input disabled");
            }
            finally
            {
                if (f != null && f.Ballista != null) f.Ballista.Dismount();
                DungeonDelaySelfTest.Warp(original); player.GodMode = god; gm.DisableAI = ai; gm.PauseGame(false); player.SetHealth(player.MaxHealth);
                gm.WeaponManager.Sheathed = sheathed;
                if (f != null) UnityEngine.Object.Destroy(f.Root); if (target != null) UnityEngine.Object.Destroy(target);
                if (saveKey >= 0) { saves.DeleteSaveFolder(saveKey); saves.EnumerateSaves(); }
                host.StopCoroutine(free);
            }
        }
    }
}
