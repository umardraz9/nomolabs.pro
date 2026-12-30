# Team portrait cutouts

Built-in imagegen edit mode was used separately on each supplied photograph, with transparent_background=true. The selected PNG outputs are retained here; the website serves optimized WebP versions in public/assets/team (about 117–191 KB each), preserving alpha. Originals supplied by the user were not overwritten.

Portraits 1–3 show Uzair Akram, M Umar Hassan and Asghar Abbas.

Prompt for the first three photos

“Use case: background-extraction. Edit target: the attached portrait. Remove the entire background, borders, phone UI, black letterboxing and screenshot artifacts if any. Return only this same person as a clean photographic cutout with actual transparent alpha. Preserve facial identity exactly, natural skin texture, original expression, hairstyle, clothing, pose and visible torso. Do not beautify, redraw, restyle or change age. Keep the entire visible person without cutting hair or shoulders; tight portrait framing. No text, no scenery, no shadow backdrop. This is portrait [1 / 2 / 3] for a team website.”

Portrait 4 shows Malik Arbaz. ImageGen edited his supplied photo to add a navy blazer and an open-collar white shirt, keeping his hairstyle and expression. The cutout has a transparent background.

All four PNGs were inspected visually and alpha ranges verified as 0–255. Website portrait frames are composed in CSS.
