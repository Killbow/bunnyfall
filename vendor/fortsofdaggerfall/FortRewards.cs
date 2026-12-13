using System;
using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.FallExe;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.MagicAndEffects;
using DaggerfallWorkshop.Game.MagicAndEffects.MagicEffects;
using Wenzil.Console;

namespace FortsOfDaggerfall
{
    // 0.21.2 (owner, 2026-11-17): unique quest rewards. The Sword of Vocco, Duke Vocco's reward in the main quest's Vocco ending
    // (QUEST_DESIGN.md): DFU's ebony shortsword (its vanilla sprite), enchanted for a fire-casting battlemage: casts the strongest
    // fire spell DFU allows on strike, raises Short Blade, regenerates health at all times and weighs next to nothing.
    public static class FortRewards
    {
        public const string VoccoSwordName = "Sword of Vocco";

        internal static void Init()
        {
            ConsoleCommandsDatabase.RegisterCommand("voccosword", "Give the player the Sword of Vocco (Forts of Daggerfall, for testing).", "voccosword",
                args => { GameManager.Instance.PlayerEntity.Items.AddItem(SwordOfVocco()); return "The Sword of Vocco is in your pack."; });
        }

        public static DaggerfallUnityItem SwordOfVocco()
        {
            var sword = ItemBuilder.CreateWeapon(Weapons.Shortsword, WeaponMaterialTypes.Ebony);
            var broker = GameManager.Instance.EntityEffectBroker;
            var enchantments = new List<EnchantmentSettings>();
            // The fire spell: from the spells DFU lets "cast when strikes" carry, the dearest whose name has fire in it.
            var strikes = broker.GetEffectTemplate(CastWhenStrikes.EffectKey).GetEnchantmentSettings()
                .Where(e => (e.SecondaryDisplayName ?? "").IndexOf("fire", StringComparison.OrdinalIgnoreCase) >= 0).OrderByDescending(e => e.EnchantCost).ToArray();
            if (strikes.Length > 0) enchantments.Add(strikes[0]);
            enchantments.Add(Enchantment(EnhancesSkill.EffectKey, (short)DFCareer.Skills.ShortBlade));
            enchantments.Add(Enchantment(RegensHealth.EffectKey, (short)RegensHealth.Params.AllTheTime));
            enchantments.Add(Enchantment(FeatherWeight.EffectKey, -1));
            sword.SetEnchantments(enchantments.Where(e => !string.IsNullOrEmpty(e.EffectKey)).ToArray(), GameManager.Instance.PlayerEntity);
            sword.RenameItem(VoccoSwordName);
            return sword;
        }

        static EnchantmentSettings Enchantment(string key, short classicParam)
        {
            var template = GameManager.Instance.EntityEffectBroker.GetEffectTemplate(key);
            return template == null ? default(EnchantmentSettings) : template.GetEnchantmentSettings().FirstOrDefault(e => e.ClassicParam == classicParam);
        }
    }
}
