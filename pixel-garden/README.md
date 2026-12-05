# Pixel Garden

A 16-bit garden where every Schoology assignment gets its own raised bed: a cottage, a well, a river with bridges and a ring of trees around it. The scene follows the time of day, with lit windows and fireflies at night.

- **One plant per assignment.** Paste your Schoology calendar (iCal) link and every assignment becomes a seed. Each gets one of 10 plants at random: sunflower, tulip, cactus, rose, lavender, fern, daisy, bluebell, flytrap or pumpkin.
- **Grows toward the due date.** A seed is planted 14 days out, sprouts at 10, grows at 7, buds at 3 and blooms on the due day. Smaller companion crops fill the bed as it grows. A flashing sign means it is due within 24 hours.
- **Late means it explodes.** When an assignment goes overdue, a cutscene plays that you have to watch to the end before you can close it. The bed stays charred and smoking until you clear it.
- **Harvest when done.** Click a plant, then **DONE! HARVEST**. It moves to the **Harvest Log**, a jungle where everything you finished stays in full bloom: mossy stone terraces along an earthen path from a waterfall and an overgrown temple down to a glowing spring, with palms, parrots, a toucan, hummingbirds and a capybara. A gardener, an explorer and a kid with a butterfly net walk around. Hover a flower to see the assignment. Month tags show where each month starts. The small **STATS** button opens totals, on-time rate, a day-by-day grid, harvests per month, your collection and the full list.

## Play it online

https://couchcat.github.io/random/

**Sync across devices, automatically.** Follow the [setup guide](https://couchcat.github.io/random/pixel-garden/setup.html) once (about 5 minutes). It puts a small free script ([`apps-script/Code.gs`](apps-script/Code.gs)) in your own Google account. That script stores one shared copy of your garden and reads your Schoology calendar for the site, which browsers can't do on their own. After that, every device you connect sees the same garden, and the feed syncs whenever the garden is open (and every 30 minutes while it stays open). Nothing needs to stay running on your computer.

Without the script, the web version can't read Schoology by itself: download the `.ics` file (the garden gives you a link) and press **UPLOAD .ICS**.

## Old local mode

`start-garden.bat` / `serve.py` still work if you prefer to run it on your own computer at `http://localhost:8642`, but you no longer need them.

## Notes

- Assignments already past due before your first sync are not planted, so you don't get a dozen explosions on day one.
- If a teacher moves a due date later after a plant exploded, the plant grows back.
- Your garden is saved in the browser and, once connected, in your Google sync script. **DOWNLOAD BACKUP** on the log page still works as an extra copy.
- Schoology's feed doesn't include class names, so you can type the class on each plant.
