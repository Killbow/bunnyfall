using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Weather;

namespace FortsOfDaggerfall
{
    // "fortreleaseshots" mode (owner, 0.26.0 release page): panoramas and feature shots in daylight and clear weather with the HUD, popups
    // and weapon hidden. Shots: FortsSelfTest/release-*.png.
    public static partial class FortSelfTest
    {
        static bool releaseShotsMode;
        static IEnumerator Arrive(FortMod host, string slug)
        {
            var gm = GameManager.Instance;
            yield return Visit(host, slug); yield return new WaitForSecondsRealtime(3f);
            EnsureDaylight(); gm.WeatherManager.SetWeather(WeatherType.Sunny);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(4f);   // the city streams in
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
        }
        static FortLevel FortOf(FortMod host, string slug) { int id = FortMod.SiteIds.FirstOrDefault(i => FortMod.SiteAsset(i) == slug + ".json"); return id == 0 ? null : host.GetLevel(id); }
        // A view from `back` metres behind the fort's arrival side (turned by `turn` degrees), `up` metres high, aimed at the fort's middle.
        static IEnumerator Over(FortLevel f, string shot, float turn, float back, float up, float aimUp = 2)
        {
            Vector3 centre = f.transform.TransformPoint(f.Courtyard) + Vector3.up * aimUp;
            Vector3 dir = f.transform.TransformDirection(f.Arrival - f.Courtyard); dir.y = 0; dir = Quaternion.Euler(0, turn, 0) * dir.normalized;
            Vector3 eye = centre + dir * back + Vector3.up * up;
            float pitch = Mathf.Atan2(eye.y - centre.y, (eye - centre - Vector3.up * (eye.y - centre.y)).magnitude) * Mathf.Rad2Deg;
            DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
            yield return Look(eye, YawTo(eye, centre), pitch, "release-" + shot);
        }
        static IEnumerator ExerciseReleaseShots(FortMod host)
        {
            var gm = GameManager.Instance; var hud = DaggerfallUI.Instance.DaggerfallHUD;
            gm.PlayerEntity.GodMode = true; gm.WeaponManager.Sheathed = true;
            hud.ShowPopupText = hud.ShowMidScreenText = hud.ShowVitals = hud.ShowCompass = hud.ShowInteractionModeIcon = hud.ShowCrosshair = false;
            FortCages.TownChance = 100; FortCages.BanditChance = 100; FortCages.BeastChance = 100;

            // Panoramas: city forts beside their cities, an orc hold, a desert fort, a moated fort, Rookwatch.
            foreach (string slug in new[] { "daggerfallfort", "koegriafort", "wayrestfort", "sentinelfort" })
            {
                yield return Arrive(host, slug); var f = FortOf(host, slug); DFLocation location;
                if (f == null || !host.Find(out location, f.LocationId)) { Check(false, "release: " + slug + " streams"); continue; }
                yield return CityShots(host, f.LocationId, location, slug);
                hud.ShowPopupText = hud.ShowMidScreenText = hud.ShowVitals = hud.ShowCompass = hud.ShowInteractionModeIcon = hud.ShowCrosshair = false;
            }
            foreach (var view in new[] { new { Slug = "dushgor", Turn = 35f }, new { Slug = "zarqan", Turn = -30f }, new { Slug = "birchmantle", Turn = 25f }, new { Slug = "rookwatch", Turn = 40f } })
            {
                yield return Arrive(host, view.Slug); var f = FortOf(host, view.Slug);
                if (f == null) { Check(false, "release: " + view.Slug + " streams"); continue; }
                yield return Over(f, view.Slug + "-panorama", view.Turn, 70, 45);
                yield return Over(f, view.Slug + "-approach", view.Turn * 0.3f, 34, 4, 4);
            }

            // Features.
            yield return Arrive(host, "amberholt"); var a = FortOf(host, "amberholt");
            if (a != null && a.TownCage != null) yield return ShootCage(a, a.TownCage, "release-caged-bandit", 2.4f);
            if (a != null && a.BeastCage != null) yield return ShootCage(a, a.BeastCage, "release-beast-cage", 7.5f);
            if (a != null) yield return Over(a, "amberholt-courtyard", 180, 14, 3, 1.5f);   // the yard and its soldiers from inside
            yield return Arrive(host, "wayrestfort"); var w = FortOf(host, "wayrestfort");
            if (w != null)
            {
                Vector3 gate = w.transform.TransformPoint(w.Arrival), outward = w.transform.TransformDirection(w.Arrival - w.Courtyard); outward.y = 0; outward.Normalize();
                Vector3 eye = gate + outward * 16 + Vector3.Cross(Vector3.up, outward) * 5 + Vector3.up * 2.2f;
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                yield return Look(eye, YawTo(eye, gate), -8, "release-city-flags");
            }
            yield return Arrive(host, "dushgor"); var d = FortOf(host, "dushgor");
            if (d != null && d.Longhouse != null)
            {
                Vector3 house = d.Longhouse.transform.position, eye = house - d.transform.forward * 18 + Vector3.up * 4;
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                yield return Look(eye, YawTo(eye, house + Vector3.up * 5), 8, "release-orc-longhouse");
            }
            yield return Arrive(host, "rookwatch"); var r = FortOf(host, "rookwatch");
            if (r != null && r.Ballistas.Count > 0)
            {
                var b = r.Ballistas[0]; Vector3 at = b.transform.position, eye = at + (r.transform.TransformPoint(r.Courtyard) - at).normalized * 6 + Vector3.up * 2.5f;
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                yield return Look(eye, YawTo(eye, at), 14, "release-ballista");
            }
            Check(true, "release: shots taken");
        }
    }
}
