# Bestiary hooks

One file per hook, named for it (`<hookName>.js`), exporting the code a kit file names by `hook`, `drops.hook` or a
boss's `rewards.item`: a boss's exclusive reward item, an odd drop, a fight's one-off rule. `tools/bestiaryCheck.mjs`
refuses a file naming a hook with no file here. Card: tools/codex/cards/bestiary-hidden-bosses.md.
