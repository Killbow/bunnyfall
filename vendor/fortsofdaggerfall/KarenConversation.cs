using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using UnityEngine;

namespace FortsOfDaggerfall
{
    static class KarenConversation
    {
        static readonly FieldInfo npcData = typeof(StaticNPC).GetField("npcData", BindingFlags.Instance | BindingFlags.NonPublic);
        static readonly FieldInfo name = typeof(TalkManager).GetField("nameNPC", BindingFlags.Instance | BindingFlags.NonPublic);
        static readonly FieldInfo portrait = typeof(DaggerfallTalkWindow).GetField("texturePortrait", BindingFlags.Instance | BindingFlags.NonPublic);
        static readonly FieldInfo panel = typeof(DaggerfallTalkWindow).GetField("panelPortrait", BindingFlags.Instance | BindingFlags.NonPublic);

        internal static void SetFemale(StaticNPC npc)
        {
            var data = npc.Data;
            data.flags |= 32;
            data.gender = Genders.Female;
            npcData.SetValue(npc, data);
        }

        // The talk window's name line (every fort noble's title) and, for FoD's own characters, their own portrait.
        internal static void Show(string title, int kind)
        {
            var ui = DaggerfallUI.Instance;
            var talk = ui.TalkWindow;
            if (DaggerfallUI.UIManager.TopWindow != talk) return;
            name.SetValue(TalkManager.Instance, title);
            talk.UpdateNameNPC();
            int record;
            if (VanillaFaces.TryGetValue(Look(kind), out record)) { talk.SetNPCPortrait(DaggerfallTalkWindow.FacePortraitArchive.CommonFaces, record); return; }
            var texture = PortraitFor(kind);
            if (texture != null)
            {
                portrait.SetValue(talk, texture);
                var face = panel.GetValue(talk) as Panel;
                if (face != null) face.BackgroundTexture = texture;
            }
        }

        // 0.23.2 (owner's picks, placement/portraits/cand_*.png): talk portraits by look. Vanilla Daggerfall faces (TFAC00I0.RCI records)
        // and faces from Daggerfall Expanded Textures and the RMB Resource Pack (both required by this mod). The Redguard ladies wear
        // each head in two attires; every High Rock and Hammerfell Marshal shares his side's portrait.
        const int HighRockMarshal = -1, HammerfellMarshal = -2;
        static int Look(int kind)
        {
            if (kind >= FortSoldierRegistry.FirstHammerfellMarshalId && kind <= FortSoldierRegistry.LastMarshalId) return HammerfellMarshal;
            if (kind >= FortSoldierRegistry.FirstMarshalId && kind < FortSoldierRegistry.FirstHammerfellMarshalId) return HighRockMarshal;
            return kind == 1414 ? 1413 : kind == 1416 ? 1415 : kind == 1418 ? 1417 : kind;
        }
        static readonly Dictionary<int, int> VanillaFaces = new Dictionary<int, int>
        {
            { 1240, 433 }, { 1241, 368 }, { 1242, 370 }, { 1243, 424 },   // High Rock ladies: blonde, black-haired, auburn, brunette
            { 1410, 471 }, { 1415, 144 }, { HighRockMarshal, 364 },
        };
        const string Det = "daggerfall expanded textures", Rmb = "rmb resource pack";
        static readonly Dictionary<int, KeyValuePair<string, string>> ModFaces = new Dictionary<int, KeyValuePair<string, string>>
        {
            { 1244, new KeyValuePair<string, string>(Det, "tfac00i0.rci_10012013-0.png") },   // High Elf lady (D21)
            { 1245, new KeyValuePair<string, string>(Det, "tfac00i0.rci_10011004-0.png") },   // Dark Elf lady (D4)
            { 1408, new KeyValuePair<string, string>(Rmb, "tfac00i0.rci_1200022-0.png") },    // Redguard lords (R122, R102, R104, D35)
            { 1409, new KeyValuePair<string, string>(Rmb, "tfac00i0.rci_1200002-0.png") },
            { 1411, new KeyValuePair<string, string>(Rmb, "tfac00i0.rci_1200004-0.png") },
            { 1412, new KeyValuePair<string, string>(Det, "tfac00i0.rci_10014003-0.png") },
            { 1413, new KeyValuePair<string, string>(Rmb, "tfac00i0.rci_1200003-0.png") },    // Redguard ladies (R103, D42)
            { 1417, new KeyValuePair<string, string>(Det, "tfac00i0.rci_10014010-0.png") },
            { HammerfellMarshal, new KeyValuePair<string, string>(Rmb, "tfac00i0.rci_1200002-0.png") },   // R102
        };
        internal static int VanillaFaceFor(int kind) { int f; return VanillaFaces.TryGetValue(Look(kind), out f) ? f : -1; }

        // 0.23.2 (owner): Duke Vocco's and Lady Karis's portraits, HD (512 px, BC7) or vanilla (64 px, Daggerfall's portrait palette)
        // as the Graphics > Sprites setting says. Null: DFU's own portrait from the NPC's flat stays.
        internal static Texture2D PortraitFor(int kind)
        {
            KeyValuePair<string, string> other;
            if (ModFaces.TryGetValue(Look(kind), out other))
            {
                // By file name or title, any case: RMB's title ("RMB Resource Pack") is not its file name ("rmb resource pack").
                var source = ModManager.Instance.GetAllMods().FirstOrDefault(m => string.Equals(m.FileName, other.Key, System.StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(m.Title, other.Key, System.StringComparison.OrdinalIgnoreCase));
                return source == null ? null : source.GetAsset<Texture2D>(other.Value);
            }
            string asset = kind == FortSoldierRegistry.LadyKarenId ? "karen_portrait" : kind == FortSoldierRegistry.VoccoNobleId ? "vocco_portrait" : null;
            if (asset == null) return null;
            var mod = FortMod.Instance.Assets;
            var texture = FortSoldierRegistry.Vanilla ? null : mod.GetAsset<Texture2D>(asset + "_hd.png");
            if (texture == null) texture = mod.GetAsset<Texture2D>(asset + ".png");
            if (texture != null) texture.filterMode = FortSoldierRegistry.Vanilla ? FilterMode.Point : FilterMode.Bilinear;
            return texture;
        }
    }
}
