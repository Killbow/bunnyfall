using System;
using System.Collections.Generic;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // Owner (2026-11-17): pop-ups must never run off the edge of the box. Forts' own message boxes go through here: each
    // paragraph (paragraphs are separated by a blank line, "\n\n") is word-wrapped into rows of about 44 characters, so names
    // filled in at run time still fit.
    internal static class FortText
    {
        internal const int Width = 44;

        internal static string[] Rows(string text)
        {
            var rows = new List<string>();
            string[] paragraphs = text.Replace("\r", "\n").Split(new[] { "\n\n" }, StringSplitOptions.None);
            foreach (var paragraph in paragraphs)
            {
                if (rows.Count > 0) rows.Add("");
                string line = "";
                foreach (var word in paragraph.Replace("\n", " ").Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    if (line.Length > 0 && line.Length + 1 + word.Length > Width) { rows.Add(line); line = word; }
                    else line = line.Length == 0 ? word : line + " " + word;
                }
                if (line.Length > 0) rows.Add(line);
            }
            return rows.ToArray();
        }

        internal static void Box(string text) { DaggerfallUI.MessageBox(Rows(text)); }
    }
}
