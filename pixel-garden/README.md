# Pixel Garden

A 16-bit garden where every Schoology assignment gets its own raised bed: a cottage, a well, a river with bridges and a ring of trees around it. The scene follows the time of day, with lit windows and fireflies at night.

- **One plant per assignment.** Paste your Schoology calendar (iCal) link and every assignment becomes a seed. Each gets one of 10 plants at random: sunflower, tulip, cactus, rose, lavender, fern, daisy, bluebell, flytrap or pumpkin.
- **Grows toward the due date.** A seed is planted 14 days out, sprouts at 10, grows at 7, buds at 3 and blooms on the due day. Smaller companion crops fill the bed as it grows. A flashing sign means it is due within 24 hours.
- **Late means it explodes.** When an assignment goes overdue, a cutscene plays that you have to watch to the end before you can close it. The bed stays charred and smoking until you clear it.
- **Harvest when done.** Click a plant, then **DONE! HARVEST**. It moves to the **Harvest Log**, a second garden where everything you finished stays in full bloom: stone flower beds along a cobbled path from a gazebo to a fountain, with a koi pond, a greenhouse, cherry trees and lanterns. Hover a flower to see the assignment. Month tags show where each month starts. The small **STATS** button opens totals, on-time rate, a day-by-day grid, harvests per month, your collection and the full list.

## Play it online

https://couchcat.github.io/random/

The web version can't sync your Schoology link by itself, because Schoology doesn't let other websites read its calendar. Download the `.ics` file (the garden gives you a link) and press **UPLOAD .ICS**. For automatic syncing, run it on your computer instead (below). Each copy keeps its own garden in that browser, so use the backup buttons on the log page to move between them.

## Run it on your computer (Windows, syncs automatically)

1. Install Python 3 if you don't have it (python.org, tick "Add to PATH").
2. Double-click `start-garden.bat`. Your browser opens `http://localhost:8642`.
3. In Schoology open **Calendar → Export**, copy the link, paste it into **SEED FEED**, press **SYNC**.

The small local server (`serve.py`) is needed because browsers won't let a page read the Schoology feed directly. It only fetches your calendar link. Without it you can still download the `.ics` file and use **UPLOAD .ICS**.

## Notes

- Assignments already past due before your first sync are not planted, so you don't get a dozen explosions on day one.
- If a teacher moves a due date later after a plant exploded, the plant grows back.
- Your garden is saved in the browser. Use **DOWNLOAD BACKUP** on the log page now and then.
- Schoology's feed doesn't include class names, so you can type the class on each plant.
