using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortreleasecast" mode (owner, release page): in-game portraits of the new characters where they live: nobles in their keeps,
    // soldiers in their forts, bandit leaders and orc warchiefs in their keeps, and an assortment (Bodius, Lady Karis, prisoners, Vocco).
    // AI is off and each sitter turns to face the camera in its idle pose. Shots: FortsSelfTest/cast-*.png.
    public static partial class FortSelfTest
    {
        static bool releaseCastMode;
        static IEnumerator Portrait(Component who, string shot, float dist = 3.4f)
        {
            if (who == null) { Check(false, "cast: " + shot + " has a sitter"); yield break; }
            var gm = GameManager.Instance; gm.DisableAI = true;
            var scripts = who.GetComponents<MonoBehaviour>().Where(m => m is FortSoldier || m is FortLeader || m is FortCaged || m is FortPatrol).ToList();
            foreach (var m in scripts) m.enabled = false;   // nobody walks off mid-shot
            var unit = who.GetComponent<DaggerfallEnemy>(); if (unit != null && unit.MobileUnit != null) unit.MobileUnit.ChangeEnemyState(MobileStates.Idle);
            Vector3 p = who.transform.position; Vector3 eye = Vector3.zero; bool clear = false; RaycastHit hit;
            foreach (float d in new[] { dist, dist * 0.75f, dist * 1.3f })
            {
                for (int a = 0; a < 360 && !clear; a += 30)
                {
                    Vector3 dir = Quaternion.Euler(0, a, 0) * who.transform.forward; Vector3 at = p + dir * d + Vector3.up * 0.45f;
                    if (Physics.CheckSphere(at, 0.35f, ~0, QueryTriggerInteraction.Ignore)) continue;   // no room to stand
                    if (Physics.Linecast(at, p + Vector3.up * 0.3f, out hit, ~0, QueryTriggerInteraction.Ignore) && !hit.collider.transform.IsChildOf(who.transform)) continue;
                    eye = at; clear = true;
                }
                if (clear) break;
            }
            if (!clear) { Check(false, "cast: " + shot + " has a clear view"); foreach (var m in scripts) m.enabled = true; gm.DisableAI = false; yield break; }
            Vector3 flat = eye - p; flat.y = 0; who.transform.rotation = Quaternion.LookRotation(flat);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            yield return Look(eye, YawTo(eye, p), Mathf.Atan2(eye.y - p.y - 0.15f, flat.magnitude) * Mathf.Rad2Deg, "cast-" + shot);
            foreach (var m in scripts) m.enabled = true;
            gm.DisableAI = false;
        }
        static DaggerfallEnemy Kind(FortLevel f, int id) { return f == null ? null : f.GetComponentsInChildren<DaggerfallEnemy>().FirstOrDefault(e => e.MobileUnit != null && e.MobileUnit.Enemy.ID == id); }
        static FortSoldier NobleIn(FortLevel f) { return f == null ? null : f.GetComponentsInChildren<FortSoldier>().FirstOrDefault(s => s.NobleFort != null); }
        static IEnumerator ExerciseReleaseCast(FortMod host)
        {
            var gm = GameManager.Instance; var hud = DaggerfallUI.Instance.DaggerfallHUD;
            gm.PlayerEntity.GodMode = true; gm.WeaponManager.Sheathed = true;
            hud.ShowPopupText = hud.ShowMidScreenText = hud.ShowVitals = hud.ShowCompass = hud.ShowInteractionModeIcon = hud.ShowCrosshair = false;

            // Nobles in their keeps.
            foreach (string slug in new[] { "mageshold", "qorad", "amberholt", "daggerfallfort", "sentinelfort", "wayrestfort" })
            {
                yield return Arrive(host, slug); var f = FortOf(host, slug);
                var noble = NobleIn(f);
                // Inside the keep: the start of the noble's walk (by day it ends on the keep roof).
                if (noble != null && f.NobleRoute != null) { noble.enabled = false; noble.transform.position = f.transform.TransformPoint(f.NobleRoute[0]) + Vector3.up * 1.0f; yield return new WaitForSecondsRealtime(0.3f); }
                yield return Portrait(noble, "noble-" + slug);
            }
            // Soldiers in their forts.
            foreach (string slug in new[] { "daggerfallfort", "koegriafort", "sentinelfort", "mageshold", "qorad", "alikrafort" })
            {
                yield return Arrive(host, slug); var f = FortOf(host, slug);
                var soldier = f == null ? null : f.GetComponentsInChildren<FortSoldier>().FirstOrDefault(s => s.isActiveAndEnabled && !s.Peaceful && s.NobleFort == null && s.Follow == null && s.GetComponent<FortPatrol>() == null);
                if (soldier != null) Debug.Log("[Forts] CAST soldier at " + slug + ": " + soldier.name + " (region " + f.RegionName + ")");
                yield return Portrait(soldier, "soldier-" + slug);
            }
            // Bandit leaders and orc warchiefs in their keeps.
            foreach (string slug in new[] { "briarhook", "ashgate", "redoubt", "rookwatch", "dushgor", "abhar" })
            {
                yield return Arrive(host, slug); var f = FortOf(host, slug);
                yield return Portrait(f == null ? null : f.Leader, "leader-" + slug);
            }
            // An assortment: Bodius and his captives, Lady Karis and her orc guard, Duke Vocco and his soldier.
            yield return Arrive(host, "bodius"); var b = FortOf(host, "bodius");
            yield return Portrait(Kind(b, FortSoldierRegistry.BodiusId), "bodius");
            if (b != null) yield return Portrait(b.PrisonerWalkers.FirstOrDefault(w => w != null), "prisoner");
            yield return Arrive(host, "karis"); var k = FortOf(host, "karen");
            yield return Portrait(Kind(k, FortSoldierRegistry.LadyKarenId), "lady-karis");
            yield return Portrait(Kind(k, FortSoldierRegistry.KarenOrcId), "karis-orc-guard");
            yield return Arrive(host, "vocco"); var c = FortOf(host, "civita");
            yield return Portrait(Kind(c, FortSoldierRegistry.VoccoNobleId), "duke-vocco");
            yield return Portrait(Kind(c, FortSoldierRegistry.VoccoId), "vocco-soldier");
            Check(true, "cast: shots taken");
        }
    }
}
