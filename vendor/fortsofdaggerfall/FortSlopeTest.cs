using System.Collections;
using UnityEngine;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortslope" mode (owner 2026-11-23, Fort Nizwar "a large flat plain resting atop a hill"): the five Mesa forts seen as the owner
    // saw Nizwar - from 45 m above the land, 260 m out - for a look at their hills (pad-<fort>-<yaw>.png). The shape itself is checked
    // in forthammerfell2.
    public static partial class FortSelfTest
    {
        static bool slopeMode;
        static IEnumerator ExerciseSlopes(FortMod host)
        {
            var gm = GameManager.Instance; var levitate = gm.PlayerObject.GetComponent<LevitateMotor>();
            foreach (var fortName in new[] { "nizwar", "qasab", "drumplateau", "murqab", "quarrystone" })
            {
                Check(host.TravelCommand(new[] { fortName }).StartsWith("Travelling to"), "slope: travel to " + fortName);
                yield return Wait(host); Run(); yield return new WaitForSecondsRealtime(3);
                var ground = gm.StreamingWorld.GetTerrainFromPixel(gm.PlayerGPS.CurrentMapPixel.X, gm.PlayerGPS.CurrentMapPixel.Y).GetComponent<Terrain>();
                var location = gm.StreamingWorld.CurrentPlayerLocationObject; var fort = location == null ? null : location.GetComponentInChildren<FortLevel>();
                if (fort == null) { Check(false, "slope: " + fortName + " built"); continue; }
                Vector3 c = fort.transform.position;
                foreach (float bearing in new[] { 0f, 45f, 90f, 135f, 180f, 225f, 270f, 315f })
                {
                    var row = new System.Text.StringBuilder(); Vector3 dir = Quaternion.Euler(0, bearing, 0) * Vector3.forward;
                    float edge = Mathf.Min(Mathf.Abs(dir.x) > 0.01f ? fort.HalfX / Mathf.Abs(dir.x) : 999, Mathf.Abs(dir.z) > 0.01f ? fort.HalfZ / Mathf.Abs(dir.z) : 999);
                    for (float r = 0; r <= 80; r += 5) { Vector3 w = fort.transform.TransformPoint(dir * (edge + r)); row.Append((ground.SampleHeight(w) + ground.transform.position.y - c.y).ToString("0.0")).Append(' '); }
                    Debug.Log("[Forts] slope " + fortName + " (" + fort.Scenario + ") bearing " + bearing + " from the wall: " + row);
                }
                levitate.IsLevitating = true;
                foreach (float yaw in new[] { 45f, 225f })
                {
                    Vector3 at = c - Quaternion.Euler(0, yaw, 0) * Vector3.forward * 260; at.y = Mathf.Max(ground.SampleHeight(at) + ground.transform.position.y, c.y) + 45;
                    FortMod.Warp(at, yaw); Vector3 to = c - gm.MainCamera.transform.position;
                    Face(yaw, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(1.2f); yield return new WaitForEndOfFrame();
                    Shot("pad-" + fortName + "-" + (int)yaw);
                }
                levitate.IsLevitating = false;
            }
        }
    }
}
