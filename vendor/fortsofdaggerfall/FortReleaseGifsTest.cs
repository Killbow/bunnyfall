using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Weather;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // "fortreleasegifs" mode (owner, release page): traps, gimmicks and the ballista in action. Each clip is recorded with the game slowed
    // (Time.timeScale 0.4) so capture keeps up; frames go to FortsSelfTest/gif-<name>/ with their game times, and tools/make-gifs.py turns
    // them into real-speed GIFs.
    public static partial class FortSelfTest
    {
        static bool releaseGifsMode;
        // A camera of its own (not the player's eyes), for a view from the side; DFU's sky camera does not draw for it, so it clears to sky blue.
        static Camera SideCamera(Vector3 at, Vector3 look)
        {
            var main = GameManager.Instance.MainCamera; var cam = new GameObject("Release side camera").AddComponent<Camera>();
            cam.CopyFrom(main); cam.enabled = false; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(0.62f, 0.72f, 0.86f);
            cam.transform.position = at; cam.transform.rotation = Quaternion.LookRotation(look - at); cam.aspect = 16f / 9f;
            return cam;
        }
        static IEnumerator Record(string name, float seconds, System.Action start = null, Camera view = null, System.Func<bool> done = null)
        {
            string dir = Path.Combine(DaggerfallUnity.Settings.PersistentDataPath, "FortsSelfTest", "gif-" + name); Directory.CreateDirectory(dir);
            foreach (var old in Directory.GetFiles(dir)) File.Delete(old);
            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
            float scale = Time.timeScale; Time.timeScale = 0.4f;
            var times = new List<string>(); float t0 = Time.time; int n = 0;
            var small = new Texture2D(640, 360, TextureFormat.RGB24, false); var rt = RenderTexture.GetTemporary(640, 360);
            while (Time.time - t0 < seconds)
            {
                yield return new WaitForEndOfFrame();
                if (n == 1 && start != null) start();   // one frame of the still scene first
                var was = RenderTexture.active;
                if (view != null) { view.targetTexture = rt; view.Render(); view.targetTexture = null; }
                else { var shot = ScreenCapture.CaptureScreenshotAsTexture(); Graphics.Blit(shot, rt); Object.Destroy(shot); }
                RenderTexture.active = rt; small.ReadPixels(new Rect(0, 0, 640, 360), 0, 0); small.Apply(); RenderTexture.active = was;
                if (done != null && done() && seconds > Time.time - t0 + 1.5f) seconds = Time.time - t0 + 1.5f;   // the action is over: a moment more
                File.WriteAllBytes(Path.Combine(dir, n.ToString("000") + ".png"), small.EncodeToPNG());
                times.Add((Time.time - t0).ToString("0.000", System.Globalization.CultureInfo.InvariantCulture)); n++;
                if (DaggerfallUI.UIManager.TopWindow is DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallMessageBox) { DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); Time.timeScale = 0.4f; }
                yield return null;
            }
            Time.timeScale = scale; RenderTexture.ReleaseTemporary(rt); Object.Destroy(small); if (view != null) Object.Destroy(view.gameObject);
            File.WriteAllLines(Path.Combine(dir, "times.txt"), times.ToArray());
            Check(n > 10, "gif " + name + ": " + n + " frames over " + seconds + " s");
        }
        // FORTS_GIFS_ONLY=ballista,murder,... re-records only those clips.
        static bool Want(string clip) { var only = System.Environment.GetEnvironmentVariable("FORTS_GIFS_ONLY"); return string.IsNullOrEmpty(only) || only.Split(',').Contains(clip); }
        static IEnumerator Scene(FortMod host, string slug)
        {
            var gm = GameManager.Instance;
            yield return Visit(host, slug); yield return new WaitForSecondsRealtime(2f);
            EnsureDaylight(); gm.WeatherManager.SetWeather(WeatherType.Sunny);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1.5f);
        }
        static IEnumerator ExerciseReleaseGifs(FortMod host)
        {
            var gm = GameManager.Instance; var hud = DaggerfallUI.Instance.DaggerfallHUD; var player = gm.PlayerEntity;
            player.GodMode = true; gm.WeaponManager.Sheathed = true;
            hud.ShowPopupText = hud.ShowMidScreenText = hud.ShowVitals = hud.ShowCompass = hud.ShowInteractionModeIcon = hud.ShowCrosshair = false;
            FortCages.BeastChance = 100;

            // The ballista: a crew fires at the player in front of its tower; then the player fires from the other tower.
            FortLevel fort = null;
            if (Want("ballista")) { yield return Scene(host, "rookwatch"); fort = FortOf(host, "rookwatch"); }
            if (fort != null && fort.Ballistas.Count == 2)
            {
                var shooter = fort.Ballistas[1]; int shots = 0; shooter.Fired += p => shots++;
                StandOn(shooter.transform.position + shooter.transform.forward * 30); yield return new WaitForSecondsRealtime(0.3f);
                Vector3 at = shooter.transform.position, side = Vector3.Cross(Vector3.up, shooter.transform.forward);
                var cam = SideCamera(at + shooter.transform.forward * 12 + side * 9 + Vector3.up * 1.5f, at + shooter.transform.forward * 6);
                yield return Record("ballista-crew-fires", 12f, null, cam, () => shots > 0);
                var free = fort.Ballistas[0]; if (free.Crew != null) free.Crew.Entity.SetHealth(0); yield return new WaitForSecondsRealtime(1.5f);
                FortMod.Warp(free.transform.TransformPoint(0, 0.1f, -free.SeatDistance - 0.4f), free.transform.eulerAngles.y); yield return new WaitForSecondsRealtime(0.5f);
                if (free.Use.TryActivate())
                {
                    yield return new WaitForSecondsRealtime(0.5f);
                    Vector3 b = free.transform.position, ahead = free.transform.forward, across = Vector3.Cross(Vector3.up, ahead);
                    var cam2 = SideCamera(b - ahead * 2.5f + across * 4.5f + Vector3.up * 2.2f, b + ahead * 14);
                    yield return Record("ballista-player-fires", 3f, () => free.FireFromPlayer(), cam2);
                }
            }

            // Powder kegs and hanging logs: the first dungeon forts that have them.
            bool kegs = !Want("kegs"), logs = !Want("logs");
            for (int id = FortMod.LocationId; id <= 62090 && !(kegs && logs); id++)
            {
                DFLocation location; if (!host.Find(out location, id) || !location.HasDungeon || !host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host); var f = host.GetLevel(id); if (f == null) continue;
                EnsureDaylight(); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                if (f.KegBlast != null && !kegs)
                {
                    kegs = true; Vector3 k = f.KegStack.transform.position;
                    GameObjectHelper.CreateEnemy("Keg victim", MobileTypes.Orc, f.transform.InverseTransformPoint(k - f.transform.forward * 1.6f) + Vector3.up, MobileGender.Male, f.transform);
                    FortMod.Warp(k - f.transform.forward * 7f, f.transform.eulerAngles.y); Face(f.transform.eulerAngles.y, -5); yield return new WaitForSecondsRealtime(0.5f);
                    yield return Record("powder-kegs", 2.6f, () => f.KegShot.TryActivate());
                }
                if (f.LogDrop != null && !logs)
                {
                    logs = true;
                    GameObjectHelper.CreateEnemy("Log trap victim", MobileTypes.Orc, f.LogLandingPoint + Vector3.up, MobileGender.Male, f.transform);
                    FortMod.Warp(f.transform.TransformPoint(f.LogLandingPoint) - f.transform.forward * 6f, f.transform.eulerAngles.y); Face(f.transform.eulerAngles.y, -12);
                    yield return new WaitForSecondsRealtime(0.5f);
                    var grab = f.GetComponentsInChildren<DungeonSystems.DungeonTrigger>().First(t => t.Id == "gimmick-logs-part-0");
                    yield return Record("hanging-logs", 2.4f, () => grab.TryActivate());
                }
            }

            // Rolling barrels down the wall stair (Fenward), the collapsing rampart and murder holes (Duskfall), the spike pit (Anqar).
            fort = null; if (Want("barrels")) { yield return Scene(host, "fenward"); fort = FortOf(host, "fenward"); }
            if (fort != null && fort.BarrelPlate != null)
            {
                var t = fort.transform; Vector3 up = t.TransformDirection(Vector3.ProjectOnPlane(fort.StairTop - fort.StairFoot, Vector3.up)).normalized;
                float yaw = Mathf.Atan2(up.x, up.z) * Mathf.Rad2Deg;
                FortMod.Warp(t.TransformPoint(fort.StairFoot) - up * 4f + Vector3.up * 0.3f, yaw); Face(yaw, 18); yield return new WaitForSecondsRealtime(0.4f);
                yield return Record("rolling-barrels", 4.5f, () => fort.BarrelPlate.TryActivate());
            }
            fort = null; if (Want("rampart") || Want("murder")) { yield return Scene(host, "duskfall"); fort = FortOf(host, "duskfall"); }
            if (fort != null && fort.RampartTimbers != null && Want("rampart"))
            {
                var top = fort.RampartTimbers.transform.position; float yaw = fort.transform.eulerAngles.y;
                FortMod.Warp(top - fort.transform.forward * 3.5f + Vector3.up * 0.1f, yaw); Face(yaw, 25); yield return new WaitForSecondsRealtime(0.4f);
                yield return Record("collapsing-rampart", 3.5f, () => FortMod.Warp(top + Vector3.up * 0.05f, yaw));
            }
            if (fort != null && fort.MurderPlate != null && Want("murder"))
            {
                if (fort.Gate != null) fort.Gate.OpenPermanently(); yield return new WaitForSecondsRealtime(3.2f);
                float yaw = fort.transform.eulerAngles.y; var floor = fort.transform.TransformPoint(fort.MurderFloor);
                FortMod.Warp(floor - fort.transform.forward * 2.5f, yaw); Face(yaw, -35); yield return new WaitForSecondsRealtime(0.3f);
                yield return Record("murder-holes", 3f, () => { FortMod.Warp(floor, yaw); Face(yaw, -60); });
            }
            fort = null; if (Want("pit")) { yield return Scene(host, "anqar"); fort = FortOf(host, "anqar"); }
            if (fort != null && fort.PitTile != null)
            {
                var tile = fort.PitTileObject.transform.position; Vector3 back = fort.transform.TransformDirection(fort.Arrival - fort.Courtyard); back.y = 0; back.Normalize();
                FortMod.Warp(tile + back * 5f, YawTo(tile + back * 5f, tile)); Face(YawTo(tile + back * 5f, tile), 20); yield return new WaitForSecondsRealtime(0.4f);
                yield return Record("spike-pit", 3f, () => FortMod.Warp(tile + Vector3.up * 0.1f, YawTo(tile + back * 5f, tile)));
            }

            // Ogres out of their cage (a friendly fort: its soldiers meet them).
            fort = null; if (Want("beast")) { yield return Scene(host, "amberholt"); fort = FortOf(host, "amberholt"); }
            if (fort != null && fort.BeastCage != null)
            {
                Vector3 c = fort.transform.TransformPoint(fort.BeastCage.Floor), outward = (fort.transform.TransformPoint(fort.BeastCage.Exit[1]) - fort.transform.TransformPoint(fort.BeastCage.Exit[0])).normalized;
                Vector3 eye = c + outward * 9 + Vector3.Cross(Vector3.up, outward) * 5 + Vector3.up * 2.5f;
                FortMod.Warp(eye, YawTo(eye, c)); Face(YawTo(eye, c), 8); yield return new WaitForSecondsRealtime(0.4f);
                var cage = fort.BeastCage; yield return Record("beast-cage", 8f, () => cage.Mover.Toggle());
            }
            Check(true, "gifs: recorded");
        }
    }
}
