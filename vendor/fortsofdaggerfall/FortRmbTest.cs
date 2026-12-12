using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortrmb" mode (0.21.0): RMB Resource Pack decor at Fort Karis, Fort Vocco and the few dressed older forts.
    public static partial class FortSelfTest
    {
        static bool rmbMode;
        static IEnumerator ExerciseRmb(FortMod host)
        {
            var gm = GameManager.Instance; gm.PlayerEntity.GodMode = true;
            foreach (var slug in new[] { "karis", "vocco", "gildercross", "amberholt", "harrowmere", "azhad", "qadash", "izdara" })
            {
                yield return Visit(host, slug);
                var fort = Nearest();
                if (fort == null) { Check(false, slug + " streams"); continue; }
                yield return new WaitForSecondsRealtime(1.0f);
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                int models = fort.RmbPieces.Count(p => p != null && p.name.Contains("[Replacement]"));
                Check(models >= 2, slug + ": RMB Resource Pack pieces placed (" + models + " models, " + fort.RmbFolk + " townsfolk)");
                if ((fort.Plan.Town && fort.Plan.Special != "Karen") || fort.Plan.Special == "Civita") Check(fort.RmbFolk >= 2, slug + ": RMB townsfolk stand in the court (" + fort.RmbFolk + ")");
                if (fort.Plan.Special == "Karen")
                {
                    Check(fort.KarisGardenWalled && fort.Maze != null && fort.InKarisGarden(fort.transform.InverseTransformPoint(fort.Maze.position)),
                        "karis: the hedge maze lies inside a walled garden joined to the town wall");
                    if (fort.Maze != null)
                    {
                        DaggerfallUI.Instance.PopToHUD();   // arrival popups (holiday notes) cover the shot
                        Vector3 m = fort.Maze.position, over = m + fort.transform.rotation * new Vector3(14, 26, -18);
                        yield return Look(over, YawTo(over, m), 50, "karis-walled-garden");
                    }
                }
                var piece = fort.RmbPieces.FirstOrDefault(p => p != null);
                if (piece == null) continue;
                Vector3 at = piece.transform.position, view = at + (fort.transform.position - at).normalized * 9 + Vector3.up * 4;
                yield return Look(view, YawTo(view, at), 18, "rmb-" + slug);
                float hx = fort.Plan.Width * fort.Plan.Cell / 2, hz = fort.Plan.Depth * fort.Plan.Cell / 2;
                Vector3 air = fort.Point(hx + 18, 30, -hz - 22), centre = fort.Point(0, 2, 0);
                yield return Look(air, YawTo(air, centre), 32, "rmb-" + slug + "-air");
            }
        }
    }
}
