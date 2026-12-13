using System;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game.UserInterfaceWindows;

namespace FortsOfDaggerfall
{
    // 0.23.1 (owner: native crashes when fast-travelling away from a fort; the dumps show a fault in the Mono GC with no managed
    // trace): a breadcrumb trail in Player.log around travel, terrain streaming and fort teardown, so the next crash's last line
    // shows which step it died in. Log lines only; never throws.
    static class FortCrashTrail
    {
        static float trailUntil; static int promoted;
        static bool Trailing { get { return Time.realtimeSinceStartup < trailUntil; } }
        static void Crumb(string what)
        {
            try { Debug.Log("[Forts] TRAIL " + what + " (mono " + GC.GetTotalMemory(false) / 1048576 + " MB, frame " + Time.frameCount + ")"); }
            catch { }
        }
        internal static void Init()
        {
            DaggerfallTravelPopUp.OnPreFastTravel += w => { trailUntil = Time.realtimeSinceStartup + 30; Crumb("fast travel begins"); };
            DaggerfallTravelPopUp.OnPostFastTravel += () => Crumb("fast travel window closed");
            StreamingWorld.OnTeleportToCoordinates += pos => { trailUntil = Time.realtimeSinceStartup + 30; Crumb("teleport to " + pos.X + "," + pos.Y); };
            // 1.0.4: the crash's cause was found (1.0.1), so the tiles are counted, not logged one line each (~1000 lines a session).
            StreamingWorld.OnUpdateTerrainsEnd += () => { if (Trailing) Crumb("terrain update done (" + promoted + " tiles promoted)"); promoted = 0; };
            DaggerfallTerrain.OnPromoteTerrainData += (terrain, data) => { if (Trailing && terrain != null) promoted++; };
        }
        internal static void Fort(string fort, string step) { Crumb(fort + " " + step); }
    }
}
