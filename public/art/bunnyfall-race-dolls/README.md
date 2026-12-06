# Bunnyfall race dolls - the extra races' paperdolls

Drawn for Bunnyfall (generated pixel art, in the style of Paperdoll Enhanced), then fitted by hand to Daggerfall's own
body silhouettes so every armour and clothing record still sits on them. `src/characters/raceDolls.js` loads them;
`src/characters/raceDollTable.js` holds each head's place on the 110x184 doll and each face's body.

| file | what |
| --- | --- |
| `<race>-<f\|m>-head<0-9>.png` | the ten faces of a race and sex, with hair, ears and neck |
| `<race>-<f\|m>-body<tone>-1.png` | the body in underclothes (Daggerfall's `BODY..I1`), the size of the borrowed race's body |
| `<race>-<f\|m>-body<tone>-0.png` | the same body without them (`BODY..I0`), drawn under armour |

| race | borrows its body shape (and armour) from | the look |
| --- | --- | --- |
| Lilmothit | Khajiit | red foxes: russet fur, white muzzle and chest, black socks, a bushy white-tipped tail; faces 5-9 a deeper red coat |
| Lungaris | Khajiit | slender, mostly human, long rabbit ears and a tail puff; faces 0-4 pale and silvery, 5-9 wild-hare colours |
| Orc | Redguard | Orsimer: tusks, heavy brows, pointed ears; faces 0-4 grey-green, 5-9 greener |
| Imperial | Breton | a Roman look: olive skin, dark cropped or curled hair; faces 5-9 a darker bronze |

Most races have a body per face, tinted to the face's own neck so the seam does not show.
