using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortsize" mode (0.9.6, owner: is the new prisoner the right size?): Daggerfall city's female townspeople against both
    // prisoner looks, standing side by side; logs every on-screen height and takes a screenshot.
    public static partial class FortSelfTest
    {
        static bool sizeMode;
        static IEnumerator ExerciseSize(FortMod host)
        {
            var gm = GameManager.Instance;
            // DFU's own wandering townspeople: Daggerfall city at midday (fort towns have static residents only).
            DaggerfallConnect.DFLocation city;
            Check(DaggerfallUnity.Instance.ContentReader.GetLocation("Daggerfall", "Daggerfall", out city), "size: Daggerfall city found");
            var hdr = city.Exterior.RecordElement.Header; gm.PlayerEnterExit.RespawnPlayer(hdr.X, hdr.Y, false, true); yield return Wait(host);
            var noon = DaggerfallUnity.Instance.WorldTime.Now; noon.Hour = 12; Run();
            System.Collections.Generic.List<MobilePersonNPC> women = null;
            for (int i = 0; i < 30; i++)
            {
                yield return new WaitForSecondsRealtime(1);
                women = Object.FindObjectsOfType<MobilePersonNPC>().Where(n => n.isActiveAndEnabled && n.Gender == Genders.Female).ToList();
                if (women.Count >= 3) break;
            }
            var heights = women.Select(n => n.GetComponentsInChildren<Renderer>().Where(r => r.enabled).Select(r => r.bounds.size.y).DefaultIfEmpty(0).Max()).Where(h => h > 0.5f).ToList();
            Debug.Log("[Forts] Size: " + heights.Count + " female townspeople, heights " + string.Join(", ", heights.Select(h => h.ToString("0.00")).ToArray()));
            Check(heights.Count > 0, "size: female townspeople found");
            // Stand the prisoner variants beside the first townswoman.
            var woman = women.FirstOrDefault(); if (woman == null) yield break;
            woman.Motor.enabled = false;   // she stands still for the picture
            var player = gm.PlayerObject.transform; Vector3 at = woman.transform.position;
            Vector3 right = Vector3.Cross(Vector3.up, (at - player.position).normalized); right.y = 0; right.Normalize();
            for (int i = 0; i < FortSoldierRegistry.PrisonerKinds.Length; i++)
            {
                int kind = FortSoldierRegistry.PrisonerKinds[i];
                FortSoldierRegistry.Register(kind);
                var go = GameObjectHelper.CreateEnemy("Size " + kind, (MobileTypes)kind, at + right * (1.4f * (i + 1)) + Vector3.up, MobileGender.Female, null, MobileReactions.Passive);
                yield return new WaitForSecondsRealtime(0.3f);
                float sprite = go.GetComponentsInChildren<Renderer>().Where(r => r.enabled).Select(r => r.bounds.size.y).DefaultIfEmpty(0).Max();
                float body = go.GetComponent<CharacterController>().height;
                Debug.Log("[Forts] Size: prisoner " + kind + " sprite " + sprite.ToString("0.00") + " m, controller " + body.ToString("0.00") + " m");
                Check(sprite > 0.5f, "size: prisoner " + kind + " stands " + sprite.ToString("0.00") + " m on screen (townswomen " + (heights.Count > 0 ? heights.Average().ToString("0.00") : "?") + " m)");
            }
            Vector3 toward = Vector3.Cross(right, Vector3.up); Vector3 mid = at + right * 4.2f; Vector3 eye = mid - toward * 8f;
            FortMod.Warp(new Vector3(eye.x, at.y - 0.9f, eye.z), Mathf.Atan2(mid.x - eye.x, mid.z - eye.z) * Mathf.Rad2Deg);
            yield return new WaitForSecondsRealtime(.8f); yield return new WaitForEndOfFrame(); Shot("size-townswoman-prisoners");
        }
    }
}
