using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect.Utility;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Entity;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 0.21.1 (owner, 2026-11-17): every slain bandit leader or orc warchief leaves his head in a closed, bloodied cloth sack,
    // named after him ("Cutterface's Head", "Warchief Gaznag's Head"); fort quests want it as proof and take it on reward.
    // Custom item 7360 (ItemTemplates.json). Its icon is Dungeon Systems art (head_sack_bandit / head_sack_orc, slim and bulky,
    // FAL-generated), HD or vanilla by Dungeon Systems' Textures / Resolution setting. DFU 1.1.1 has no runtime item-image API,
    // so the icons go into its item-image cache under archive 9888 (Forts' own range; 510 before 1.0.9e), records 100 (bandit)
    // and 101 (orc). Old saves store 510 in the item, but DFU draws InventoryTextureArchive, so their sacks show the new icon.
    public class FortHeadItem : DaggerfallUnityItem
    {
        public const int Template = 42000;   // 7360 until 1.2.0 (owner: template and icon archive share a number)
        public FortHeadItem() : base(ItemGroups.MiscItems, Template) { }
        public bool Orc { get { return typeDependentData == 1; } }
        // The fort whose lord this was (location ID; 0 = not a fort lord).
        public int Fort { get { return message; } }
        public override int InventoryTextureArchive { get { FortHeads.Ensure(); return FortHeads.Archive; } }
        public override int InventoryTextureRecord { get { return Orc ? FortHeads.OrcRecord : FortHeads.BanditRecord; } }
        public override string LongName { get { return ItemName; } }
        public override bool IsStackable() { return false; }
        public override ItemData_v1 GetSaveData() { var data = base.GetSaveData(); data.className = GetType().ToString(); return data; }
    }

    public static class FortHeads
    {
        public const int Archive = 42000, BanditRecord = 100, OrcRecord = 101;   // 9888 until 1.2.0
        static Texture2D bandit, orc, emptyMask;

        internal static void Init()
        {
            DaggerfallUnity.Instance.ItemHelper.RegisterCustomItem(FortHeadItem.Template, ItemGroups.None, typeof(FortHeadItem));
            DungeonArt.Changed += () => { bandit = orc = null; };   // the resolution setting changed: put the other set in
        }

        public static FortHeadItem Make(string owner, bool orcSack, int fort)
        {
            var head = new FortHeadItem { typeDependentData = (byte)(orcSack ? 1 : 0), message = fort };
            head.RenameItem(owner + "'s Head");
            return head;
        }

        // The head of this fort's lord in the player's pack, or null.
        public static FortHeadItem Carried(int fort)
        {
            var items = DaggerfallWorkshop.Game.GameManager.Instance.PlayerEntity.Items;
            for (int i = 0; i < items.Count; i++)
            {
                var head = items.GetItem(i) as FortHeadItem;
                if (head != null && head.Fort == fort && fort != 0) return head;
            }
            return null;
        }

        // A quest foe's head (not a fort lord's) in the player's pack, by its name.
        public static FortHeadItem Carried(string owner)
        {
            var items = DaggerfallWorkshop.Game.GameManager.Instance.PlayerEntity.Items; string name = owner + "'s Head";
            for (int i = 0; i < items.Count; i++)
            {
                var head = items.GetItem(i) as FortHeadItem;
                if (head != null && head.Fort == 0 && head.ItemName == name) return head;
            }
            return null;
        }
        // The bulky sack for orcs, warchiefs and big beasts; the slim one for people.
        public static bool Bulky(MobileTypes type)
        {
            int id = (int)type;
            if (id >= 128) { var look = FortLeaders.Look(id); return look != null && look.Style == LeaderStyle.Warchief; }
            return id != (int)MobileTypes.Nymph && id != (int)MobileTypes.Harpy && id != (int)MobileTypes.Imp && id != (int)MobileTypes.Spriggan;
        }

        internal static void Ensure()
        {
            var b = DungeonArt.Texture("head_sack_bandit"); var o = DungeonArt.Texture("head_sack_orc");
            if (b == bandit && o == orc) return;
            bandit = b; orc = o;
            // Classic-pixel sizes; the HD textures are four times as large and drawn at the same size.
            if (b != null) Put(BanditRecord, b, 30, 34);
            if (o != null) Put(OrcRecord, o, 38, 40);
        }

        static void Put(int record, Texture2D texture, int width, int height)
        {
            var helper = DaggerfallUnity.Instance.ItemHelper;
            var field = typeof(ItemHelper).GetField("itemImages", BindingFlags.Instance | BindingFlags.NonPublic);
            var keyMethod = typeof(ItemHelper).GetMethod("MakeImageKey", BindingFlags.Instance | BindingFlags.NonPublic);
            if (field == null || keyMethod == null) { Debug.LogWarning("[Forts] DFU item-image cache has changed; head sacks have no icon."); return; }
            var cache = (Dictionary<int, ImageData>)field.GetValue(helper);
            if (emptyMask == null) { emptyMask = new Texture2D(1, 1, TextureFormat.ARGB32, false); emptyMask.SetPixel(0, 0, Color.clear); emptyMask.Apply(); }
            var image = new ImageData
            {
                type = ImageTypes.TEXTURE, filename = "TEXTURE." + Archive, record = record, width = width, height = height,
                texture = texture, maskTexture = emptyMask, hasAlpha = true, size = new DFSize(width, height)
            };
            foreach (bool mask in new[] { false, true })
                cache[(int)keyMethod.Invoke(helper, new object[] { (int)DyeColors.Unchanged, Archive, record, mask })] = image;
        }
    }
}
