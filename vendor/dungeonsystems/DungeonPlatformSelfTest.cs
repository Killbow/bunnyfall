using System;
using System.Collections;
using UnityEngine;
using DaggerfallWorkshop.Game;

namespace DungeonSystems
{
    public static class DungeonPlatformSelfTest
    {
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool,string> check)
        {
            var gm = GameManager.Instance;
            var free = host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            var root = new GameObject("Native platform calibration");
            Vector3 original = gm.PlayerObject.transform.position;
            bool god = gm.PlayerEntity.GodMode, ai = gm.DisableAI;
            try
            {
                gm.DisableAI = true; gm.PlayerEntity.GodMode = false;
                Vector3 origin = original + new Vector3(200,100,0);
                var platform = GameObject.CreatePrimitive(PrimitiveType.Cube);
                platform.transform.SetParent(root.transform, false); platform.transform.localScale = new Vector3(8,0.5f,8);
                var session = host.Open(root, "dungeonsystems-test:platform-calibration");
                var mover = session.AddMover("platform", 0, 8, 2, 0, false,
                    value => { platform.transform.position = origin + Vector3.up * value; Physics.SyncTransforms(); });
                var body = gm.PlayerObject.GetComponent<CharacterController>();
                DungeonDelaySelfTest.Warp(origin + Vector3.up * (0.25f + body.height/2 + 0.1f));
                yield return new WaitForSecondsRealtime(1);
                float feet = body.bounds.min.y; int health = gm.PlayerEntity.CurrentHealth;
                check(Mathf.Abs(feet-origin.y-0.25f)<0.2f, "calibration: native motor settles on a primitive platform");
                mover.MoveTo(8,2); yield return new WaitForSecondsRealtime(4.5f);
                check(Mathf.Abs(body.bounds.min.y-feet-8)<0.2f, "calibration: native adhesion carries an eight-metre ascent");
                mover.MoveTo(0,2); yield return new WaitForSecondsRealtime(4.5f);
                check(Mathf.Abs(body.bounds.min.y-feet)<0.2f && gm.PlayerEntity.CurrentHealth==health,
                    "calibration: native adhesion carries descent without fall damage");
                Debug.Log("[DungeonSystems] Calibration feet="+body.bounds.min.y+", expected="+feet+", hp="+gm.PlayerEntity.CurrentHealth+"/"+health);
            }
            finally
            {
                DungeonDelaySelfTest.Warp(original); gm.PlayerEntity.GodMode=god; gm.DisableAI=ai;
                UnityEngine.Object.Destroy(root); host.StopCoroutine(free);
            }
        }
    }
}
