# User guide

This guide is for people who use Rubix Interactive to learn to solve a Rubik's cube.

## Start here

1. Open the app. You see seven tabs at the top: Learn, Free play, Build, My cube, Algorithms, Community, Leaderboard.
2. The cube in the middle is your cube. It starts solved.
3. Press the scramble button in Learn or Free play to mix it up.
4. Pick a tab and follow the steps.

Press `?` at any time to see the keyboard keys.

## Holding the cube

Most guides assume you hold the cube this way:

- White center on the bottom.
- Green center facing you.
- Yellow center on top.

The app calls the faces by these names:

| Face | Letter | Color in the standard scheme |
| --- | --- | --- |
| Up (top) | U | Yellow |
| Down (bottom) | D | White |
| Front | F | Green |
| Back | B | Blue |
| Right | R | Orange |
| Left | L | Red |

Other color schemes are in Settings. The letters do not change.

When you paint your cube on the My cube tab, use the same grip. Hold yellow up and green in front.

## Notation in plain words

Each letter turns one face. The arrow shows the direction as you look at that face.

- **R** turns the right face clockwise, as you look at it from the right.
- **R'** (a letter with an apostrophe, the "prime") turns the same face counter-clockwise.
- **R2** turns the face half a turn. The direction does not matter.
- **U**, **D**, **L**, **F**, **B** work the same way for their faces.
- **M** turns the middle slice between L and R. It follows the direction of L.
- **E** turns the middle slice between U and D. It follows the direction of D.
- **S** turns the middle slice between F and B. It follows the direction of F.
- **x**, **y**, **z** turn the whole cube, like R, U and F. They move no layer. Use them to change how you hold the cube.
- **r** and **l**, **u**, **d**, **f**, **b** (lowercase) turn two layers at once. For example, r is R and M' together.

On the keyboard, use the letter key for clockwise, Shift + letter for counter-clockwise, and 2 then a letter for a half turn.

Notes in the guides are short. The step text tells you what to do in plain words, and the chips show the moves.

Each step has a small 🔁 button. Press it to play just that step over and over, to drill one set of moves. Press 🔁 in the player bar to stop. While a step loops, ⏭ / ⏩ (or →) loops the next step and ⏮ (or ←) the previous one; clicking a step loops that step.

Some steps repeat the same few moves, like `( R U R' U' ) ×5`. Do those 4 moves 5 times in a row. As you step through, the highlight goes around the 4 moves again each time, and "round 2 of 5" shows how many times you have done them.

## Getting around the 3D cube

The first time you open the app, a "How to use the cube" card shows over the cube. Close it when you have read it. To see it again, press the 🖱 button at the bottom left of the cube view.

- **Look around.** Drag the empty space around the cube. The view turns freely, even upside down.
- **Turn a layer.** Press a sticker and drag it in the direction you want the layer to turn.
- **Zoom.** Use the mouse wheel, or pinch on a touch screen.
- **Reset the view.** Press ⌖ or V.
- **Keys.** U D L R F B turn a face. Shift turns it the other way. 2 gives a half turn. X Y Z turn the whole cube.
- **Move pad.** Press ⌨ to show the pad for touch screens.
- **Bigger cube.** Press ◧ in the top bar, or P, to hide the side panel. Press ▣ or P again, or pick a tab, to bring it back. The app remembers your choice.
- **Full screen.** Press ⛶ in the top bar. Press it again or Esc to leave. On iPhone the button is hidden, because Safari can't make a page full screen; use Share → Add to Home Screen and open the app from there.

While a guide plays, dragging only looks around. It does not turn a layer.

On a touch screen, the card describes touch gestures instead of the mouse.

## Sound

The app makes a short clack on each turn. When your own turn solves the cube, you hear a rising chime. Guide moves play softer.

- Turn sound off in Settings, or with the 🔊/🔇 button in the top bar.
- Use the Volume slider in Settings to change the loudness.
- Browsers block sound until you first click or press a key. After that, sound works.

## Learn

Learn gives you a plan for the cube you have now.

1. Pick a method from the list. See [METHODS.md](METHODS.md) for what each one does.
2. Make the cube you want to solve. Scramble it, or paint your own on My cube, or turn it yourself.
3. Press **Guide me from here** (or G).
4. The plan appears as stages with steps. Each step has moves and a note.

### Watch or do it yourself

Two buttons below the method list choose the mode:

- **Watch.** Press play (Space) to watch the cube solve itself. Use the arrow keys to go move by move. Click a step to jump to it. Click a stage title to hide or show its explanation.
- **Do it myself.** The app waits for you. It highlights the next move. Turn the cube by dragging a sticker or by pressing the move's key. The app checks each move.

In Do it myself mode, Space does not play the guide.

### Off the plan

If you turn the wrong layer, the app says **Off the plan**.

- Undo with Ctrl+Z to go back.
- Or press G to get a new plan from where the cube is now.

If you make a move that is part of a half turn, the app waits for the second quarter turn and says "Half way, once more".

Hints: press H to highlight the layer for the next move. The app also names the move.

The Fewest moves method is different. It uses a computer solver. Its steps are groups of five moves. It is good for checking your work. It is hard to learn from, because no person solves the cube this way.

## Free play

Free play is for practice and timing.

1. Press **Scramble** (or N). Or type your own scramble in the box and press Apply.
2. Turn the cube. The timer starts on your first move.
3. The timer stops when the cube is solved in any position.
4. Your time is added to the list.

### Inspection

With inspection on (the default), the app counts down 15 seconds before the timer starts. Your time starts on your first move. Press Enter to start the timer at once.

Inspection in this version has two limits you should know about:

- After 15 seconds the display shows +2. The app does not add 2 seconds to your time.
- If you have not moved after 17 seconds, the app records the solve as DNF (did not finish).

Turn the inspection checkbox off if you do not want it.

### Stats

- **Best** is your fastest time.
- **Ao5** is the average of the last five times. The best and worst are dropped.
- **Ao12** is the same with the last twelve times.
- The line below shows your last twelve times.

Times are saved in your browser only. Press **Clear** in the stats box to delete them. Other devices do not see them.

### Share

- **Copy link** makes a link with your scramble and your moves. Anyone who opens it gets the same scramble, with your solve loaded in the player bar so they can play it.
- **Share to community** sends the solve to the community. You type a name, a method, and notes. You can add an optional title. The app checks that your solution solves the scramble before it posts it.

## Build

Build is for making your own solve, one named segment at a time. Use it to show how you solve a cube, so that others can follow your steps.

### Pick a scramble

- **🔀 Random scramble** makes a new scramble.
- Type your own scramble in the box and press **Use**. A scramble that leaves the cube solved is refused.
- **📦 Use the cube as it is** starts from the cube on the screen. Use it after you enter a real cube on My cube. Sharing needs a scramble, so the app works out one for this position. It takes the fewest-moves solution and runs it backwards. A solved cube is refused. On My cube, **🧩 Build my own solution** does this for you in one step.

The scramble is shown above the segments. If the build already has moves, the app asks before it replaces them.

### Solve it one segment at a time

- Every turn goes into the current segment, which is the last one in the list. You can turn the cube by dragging a sticker, with the U D L R F B keys, with the move pad, or by typing moves in the **Type moves** box and pressing **Add moves**. Enter also works in that box.
- The status pill shows **Recording: <segment name>** while you work. When the cube is solved, it shows **Solved in N moves ✓**. Whole-cube turns (x, y, z) are not counted.
- The segment names come from the method in the **Method** box. CFOP uses Cross, F2L 1 to 4, OLL, PLL and AUF. Beginner, Roux and ZZ have their own stage names. Changing the method changes the names suggested for new segments. It does not change names you already have.
- Edit any name. Each segment can also have a note for learners, up to 200 characters.
- **+ Next segment** starts a new segment. The current segment needs at least one move first. A build can have up to 30 segments. The button is hidden once the cube is solved.
- **Ctrl+Z** undoes your last move, even if it was in an earlier segment.
- On the last segment, **Clear moves** removes its moves. If the segment is empty, **Remove segment** deletes it. After either one, Ctrl+Z cannot bring the removed moves back.
- **Start over** clears the whole build and sets the cube to solved.

### Play and share

- **▶ Play** on a segment jumps to that segment and plays it. The segments before it are already applied.
- **▶ Replay all** plays the whole solve from the scramble.
- **⬆ Share as algorithm** on a segment opens the algorithm form with that segment's name, moves and note filled in. See [Sharing an algorithm](#sharing-an-algorithm) below.
- **⬆ Share to community** shares the whole solve with its segments. The cube must end solved. If it does not, the app tells you to finish the solve first. The share form lists your segments and has an optional title.

Press **N** for a new random scramble. The app asks first if the build has moves.

The build is saved in your browser after every change. It is still there after a reload.

## My cube

Use My cube to enter a real cube you are holding.

1. Hold the cube with yellow up and green in front.
2. Pick a color from the row of colors.
3. Click a sticker on the flat map or on the 3D cube. It takes the picked color.
4. Use the eraser (⌫) to clear a sticker.
5. Repeat until all 54 stickers are painted.

The six centers are fixed. You do not paint them.

Tips:

- Turn the 3D view to reach the back of the cube. Drag the background to turn the view.
- Press **Copy the 3D cube** to start from what is shown on the 3D cube.

### Saved cubes

You can keep several cubes and come back to them.

1. Paint a cube.
2. Type a name under **Saved cubes**, then press **Save**. Saving with a name you already used asks before it replaces that cube.
3. Press **Load** on a saved cube to paint it again. Press 🗑 to delete it.

Saved cubes stay in this browser. They are not sent to the server.
- Press **Clear** to start again.
- Press **Check** to see if the paint describes a real cube.

### Common errors

The Check button lists problems in plain words:

- **"There are 8 white stickers (need 9)"**: you painted one sticker the wrong color, or missed one. Count each color again.
- **"One corner is twisted in place."**: one corner is turned in place. Pull it out and turn it, then put it back.
- **"One edge is flipped in place."**: one edge is turned in place. Turn it over.
- **"Two pieces are swapped."**: two pieces trade places. This cube can't be solved without taking it apart. Check your paint first. If the paint is right, take the cube apart and fix it.
- **"No real corner has the colors ..."** or **"No real edge has the colors ..."**: the colors on one piece do not match any real piece. Check the sticker colors near that spot.
- **"... appears twice"**: the same piece shows up twice. Check that you did not paint one piece's colors on two places.

When Check passes, press **Use this cube & guide me**. The app opens Learn with your cube.

## Algorithms

The Algorithms tab is a library of short move sequences.

- Choose a set from the list at the top.
- Each card shows the case as a top view, the algorithm text, and a note.
- **Watch** plays the algorithm on that case. It repeats until you stop it.
- **Practice** scrambles the case with a random turn of the top layer. Solve it with the algorithm. The app says "Case solved" when the case is done.
- Tick **Learned** on a card to track your progress. The bar at the top shows how many you have learned.

OLL sets show only the top face. The top must be yellow. The first two layers must stay solved.

### My algorithms

Use My algorithms to keep your own moves next to the library.

1. Open the **★ My algorithms** set in the Algorithms tab.
2. Fill in the form at the top: a name, the moves, a category, and an optional note. Press **+ Save algorithm**.
3. Each card has these buttons:
   - **▶ Watch** and **Practice**, as for the other sets.
   - **✎ Edit** opens the form to change the name, moves, category or note.
   - **⬆ Share** posts it to Community as an algorithm.
   - **🗑 Delete** removes it after you confirm.
4. Tick **Learned** to track your progress, as for the other sets.

You can keep up to 200 algorithms. The app refuses moves that do not change the cube.

On the Build tab, each segment has **★ Save as my algorithm**. It saves that segment's name, moves and note.

My algorithms are kept in your browser.

## Leaderboard

The Leaderboard tab shows the best time of each player. It has three ranked modes. A ranked time is checked on the server, so it must be a real solve.

### Free play (speed)

1. Open Free play. The server must be reachable.
2. Press **🔀 Scramble**. The scramble line shows **🏁 Ranked**.
3. Solve the cube. The timer stops when it is solved.
4. You are offered to post the time.

Custom scrambles, Reset and shared links are not ranked.

### Guided

1. Open Learn. Pick a method, other than **Fewest moves**.
2. Press **Do it myself**.
3. Press **🔀 Scramble** (**🏁 Ranked**), then make every move yourself.
4. The clock starts on your first turn. Press G for a guide if you need one.

If you use Watch, ▶ or → to move the cube with the guide, the run is no longer ranked.

### Algorithm drills

1. Open Algorithms and pick a set.
2. Press **🏁 Ranked drill**. The server picks a random case and a random turn of the top layer.
3. The clock starts on your first turn.
4. The drill is done when the set's goal is met. For OLL sets, the top must be yellow and the first two layers must be solved. For other sets, the cube must be solved. A final top-layer turn is allowed.

My algorithms cannot be used for ranked drills.

### Posting a time

Set when ranked times are posted in **Settings**, under **Post ranked times to the leaderboard**:

- **Ask each time.** The dialog asks, with **Post**, **Always post** and **Not now**.
- **Always post.** Times are posted at once.
- **Never post.** Times are not posted.

After a post, a message shows your rank. "🏆 New best!" means your best time has changed.

### Reading the board

- Choose a mode: **Free play**, **Guided**, or **Algorithm drills**.
- Guided has a method filter, and it includes **All methods**. Drills have a set filter.
- Choose a period: **All time**, **This week**, or **Today**.
- Each player has one row, with their best time. The fastest time is listed first. Players with the same time share a rank.
- Your row is highlighted. If you are not in the top 50, your best time is shown below the list.
- Times show as seconds with hundredths (for example 12.34 s), or as minutes and seconds (for example 1:05.67).

### Your name and signing in

Guests get a random name, such as "Swift Otter 482". To change it, edit the name on the Leaderboard tab, or change the display name in Settings.

To sign in with itch.io, press **Sign in with itch.io** on the Leaderboard tab. A popup opens for itch.io. When it says you are signed in, the popup closes. Your posts and ratings then use your itch.io name, shown as "<name> (itch.io)". Press **Sign out** to end the session on this device.

## Community

The Community tab shows solves that other people shared.

- **Sort** by top rated, newest, or fewest moves.
- **Show** limits the list to solves, to algorithms, or shows both.
- **Method** limits the list to one method. When Show is set to algorithms, it lists the algorithm categories instead.
- **Search** finds names, titles or notes that match your text.
- Click a solve to open it. The solve loads into the player bar below the cube.

On an open solve:

- **Play** plays it from the scramble.
- **Loop** repeats it. In a guide, Loop repeats only the stage you're on (for example Middle layer), so you can watch it again and again while you learn it. Turn this off in Settings to loop the whole solve.
- The player bar has play, pause, step, back, a progress bar, and a speed slider.
- **Link** copies a link to this solve.
- Click a star to rate it from one to five. Rating again changes your rating.

A solve built on the Build tab shows its segments under the card. Click a segment to jump to it.

### Sharing a solve

To share your own solve, press **⬆ Share a solve** on the Community tab, or **Share to community** in Free play or Build. Give your name, the method, an optional title, the scramble, your solution, and optional notes. The app posts the solve only if the solution solves the scramble.

### Sharing an algorithm

Press **⬆ Share an algorithm** on the Community tab. Give your name, a name for the algorithm, a category (F2L, OLL, PLL, CMLL, COLL, ZBLL, LSE, Trigger or Other), the moves, and optional notes.

- The preview shows the case. The case is your algorithm run backwards from solved. Other people start from that case.
- The app does not post an algorithm that has no name, that has moves it cannot read, that has more than 80 moves, or that does not change the cube.

Shared algorithms appear in the same list as solves. Use **Show** to see only algorithms.

Names are saved in your browser. Set your display name in Settings.

## Player bar

The bar under the cube controls any guide, algorithm, or solve:

| Button | Action | Key |
| --- | --- | --- |
| ⟲ | Back to the start | Home |
| ⏮ | Previous move | ← |
| ▶ / ❚❚ | Play or pause | Space |
| ⏭ | Next move | → |
| ⏩ | Play the rest of this step | ↓ |
| 🔁 | Loop. Hover it to pick This step, This stage or Whole solve. | |
| Turn | How fast each turn animates, 0.25x to 3x | [ and ] |
| Pause | Wait between moves while playing, none to 2 s | |
| ⌖ | Reset the view | V |
| F (in a box) | Show the face names on the cube: Top U, Down D, Front F, Back B, Left L, Right R. The sides facing you are bright; the sides facing away show faded through the cube. The app remembers your choice. | K |
| ⌨ | Show the move pad | |

The "now" card in the corner shows the next move and what it does.

If playback is hard to follow, lower **Turn** and set **Pause** to 0.6 s or 1 s. Both are also in Settings.

While a guide plays, dragging anywhere on the cube only turns the view, so you can look around without breaking the solve. If you turn a layer yourself (a key or the move pad), playback pauses and the card says the cube is off the guide. Press ▶ or → to put it back and go on, or G to plan again from where it is now.

To look at any face, drag the background. The view turns freely, so you can flip the cube to see the white bottom face on top.

## Touch screens

- Drag a sticker to turn its layer.
- Drag the background, or use one finger, to look around the cube.
- Pinch to zoom.
- On a phone, the cube is on top and the panel below it (side by side when you hold the phone sideways). The panel scrolls on its own. Press ◧ in the top bar to hide the panel and give the cube the whole screen.
- Press ⌨ in the player bar to show the move pad. The pad has the face moves, their primes, M, x, y, z, and undo (↶).

## Settings

Open Settings with the gear icon at the top right.

- **Theme.** System, Dark, or Light.
- **Accent.** The highlight color for buttons and tabs.
- **Cube colors.** Standard, Bright, Pastel, or Color-blind friendly.
- **Your display name.** Used for community solves and the leaderboard.
- **Highlight the layer for the next move.** Turns the hint highlight on or off.
- **Outline the pieces that just moved.** After each turn, the pieces of that layer get an outline and colored grooves in your accent color, so you can see what moved. Turning the whole cube (x y z) doesn't outline anything.
- **Loop (🔁) in a guide repeats.** The current step, the current stage (the default, for example Middle layer), or the whole solve. You can also pick this by hovering the Loop button in the player bar (tap it on a touch screen): **This step** (loop with a 1), **This stage** (loop with stacked bars) or **Whole solve** (loop with ∞). Picking one turns Loop on. The button shows the icon of the mode in use.
- **Sound effects for turns and solves.** Turns the sounds on or off. **Volume** sets the loudness.
- **Post ranked times to the leaderboard.** Ask each time, Always post, or Never post.

Settings are saved in your browser.

## Data and privacy

- Your scramble, times, settings, learned algorithms, paint, and Build are saved in your browser.
- Community solves, names, and ratings are saved on the server. The app sends a random id that your browser made. You do not need an account to post.
- Ranked times are saved on the server, with your guest name or your itch.io name.
- Signing in with itch.io is optional. The app does not ask for a password or an email. Signing in is done on itch.io, and the app never sees your itch.io password.
