using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortlwguards" mode (1.1.1): with Living World installed, Wayside Settlements' new-game re-plan leaves every Forts site as
    // Forts built it, and Wayside Structures raises no camp beside Forts' town soldiers (the first town is visited with the guard
    // off at the first two, to see whether Structures acts there at all).
    public static partial class FortSelfTest
    {
        static bool lwGuardsMode;

        static object StructuresField(string name)
        {
            Type type = null;
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies()) if (type == null) type = assembly.GetType("WaysideLifeStructuresMod.WaysideLifeStructures");
            var instance = type == null ? null : type.GetProperty("Instance").GetValue(null, null);
            return instance == null ? null : type.GetField(name, BindingFlags.Instance | BindingFlags.NonPublic).GetValue(instance);
        }
        static int StructuresBuilt()
        {
            var interceptor = StructuresField("spawnInterceptor");
            return interceptor == null ? -1 : (int)interceptor.GetType().GetField("builtSites", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(interceptor);
        }
        static string StructuresNear(float metres)
        {
            var director = StructuresField("placementDirector"); if (director == null) return "no Structures";
            var active = director.GetType().GetField("active", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(director) as IEnumerable;
            var at = GameManager.Instance.PlayerObject.transform.position; var near = new List<string>();
            foreach (var site in active)
            {
                var archetype = site.GetType().GetField("Archetype").GetValue(site); var root = site.GetType().GetField("Root").GetValue(site) as GameObject;
                if (root != null && (root.transform.position - at).magnitude < metres) near.Add(archetype.GetType().GetField("Key").GetValue(archetype) as string);
            }
            return near.Count == 0 ? "none" : string.Join(", ", near.ToArray());
        }

        static IEnumerator ExerciseLivingGuards(FortMod host)
        {
            float until = Time.realtimeSinceStartup + 20;
            while (!FortLivingGuards.Armed && Time.realtimeSinceStartup < until) yield return new WaitForSecondsRealtime(0.5f);
            Check(FortLivingGuards.Armed, "lw guards: armed with Living World loaded");
            Debug.Log("[Forts] lw guards: Settlements had re-planned " + FortLivingGuards.Restored + " Forts sites this new game; Forts put them back");
            Check(FortLivingGuards.Changed() == 0, "lw guards: every Forts site keeps Forts' own layout after Settlements' new-game pass (" + FortLivingGuards.Changed() + " changed)");

            // a keep Settlements had re-planned builds as Forts' fort
            int keep = FortMod.SiteIds.OrderBy(id => id).FirstOrDefault(id => { DFLocation l; return host.Find(out l, id) && l.MapTableData.LocationType == DFRegion.LocationTypes.DungeonKeep; });
            Debug.Log("[Forts] lw guards: " + host.Travel(keep));
            yield return Wait(host); yield return WaysideRun(4);
            var keepLevel = host.GetLevel(keep);
            Check(keepLevel != null, "lw guards: " + FortMod.SiteName(keep) + " (a keep Settlements re-plans) builds as a Forts fort");
            Shot("lwguards-keep");
            var towns = FortMod.SiteIds.OrderBy(id => id).Where(id =>
            {
                DFLocation l; return host.Find(out l, id) && (l.MapTableData.LocationType == DFRegion.LocationTypes.TownVillage || l.MapTableData.LocationType == DFRegion.LocationTypes.TownHamlet);
            }).Take(3).ToList();
            Check(towns.Count == 3, "lw guards: three Forts towns to visit");
            int before = StructuresBuilt(); float firstBuild = Time.time; int unguarded = 0;
            for (int i = 0; i < towns.Count; i++)
            {
                FortLivingGuards.GuardStructures = i > 1;
                if (i == 2 && unguarded > 0) yield return WaysideRun(Mathf.Max(0, 185 - (Time.time - firstBuild)));   // Structures' build cooldown (at least 180 s) has passed
                int hidden = FortLivingGuards.Hidden;
                Debug.Log("[Forts] lw guards: " + host.Travel(towns[i]) + " (guard " + (i > 1 ? "on" : "off") + ")");
                yield return Wait(host); yield return WaysideRun(12);
                int built = StructuresBuilt();
                Debug.Log("[Forts] lw guards: " + FortMod.SiteName(towns[i]) + ": Structures built " + (built - before) + " here; sites within 150 m: " + StructuresNear(150) + "; Forts spawns hidden " + (FortLivingGuards.Hidden - hidden));
                if (i < 2) { unguarded += built - before; Shot("lwguards-unguarded-" + i); }
                else
                {
                    Check(built == before && FortLivingGuards.Hidden > hidden, "lw guards: no Structures camp raised beside " + FortMod.SiteName(towns[i]) + "'s soldiers with the guard on (" + (built - before) + " built, " + (FortLivingGuards.Hidden - hidden) + " Forts spawns hidden)");
                    Shot("lwguards-guarded-" + i);
                }
                before = built;
            }
            Debug.Log("[Forts] lw guards: unguarded, Structures raised " + unguarded + " camp(s) at two Forts towns");
            FortLivingGuards.GuardStructures = true;
        }
    }
}
