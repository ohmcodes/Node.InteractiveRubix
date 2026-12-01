# Solving methods

This file describes each method the Learn screen can guide you through. It matches `libs/solver/guide.js`.

Every method starts the same way. If the cube is not already in the right grip (white down, green front), the first stage is **Hold the cube**, with one rotation step. Stages that need no moves are left out.

Each method uses one of two ways to find moves:

- **Search.** The planner searches for the shortest set of moves that solves one group of pieces while keeping the groups already solved. Each stage has a maximum number of moves it will search. Step titles name the piece or the slot.
- **Algorithm recognition.** The planner tries known algorithms, with optional top-layer turns before and after, until the goal for the stage is met. Each step is one algorithm, or one top-layer turn to line the layer up. Step titles give the algorithm name.

The stage names below are the names shown in the app.

## Beginner (layer by layer)

Method id: `beginner`. Name in the app: "Beginner (layer by layer)".

| Stage | How the moves are found | What the step does | Keeps |
| --- | --- | --- | --- |
| White cross | Search, one white edge at a time, all face moves | Each step brings one white edge to its place (front, right, back or left). The planner picks the quickest edge first | Edges already placed |
| White corners | Algorithm recognition: `R U R' U'` repeated 1 to 5 times, from each of the four sides, up to 2 in a row | Each step drops one white corner into place | Cross and placed corners |
| Middle layer | Algorithm recognition: edge to the right, edge to the left, from each of the four sides, up to 2 in a row | Each step moves one top edge into the middle layer | First layer |
| Yellow cross | Algorithm recognition: `F R U R' U' F'`, up to 3 in a row | Makes a yellow cross on top | First two layers |
| Match the top edges | Algorithm recognition: `R U R' U R U2 R'` (Sune), up to 2 | Makes the top edges match their centers | First two layers and top edges |
| Put corners in place | Algorithm recognition: `U R U' L' U R' U' L`, from each of the four sides, up to 2 | Moves the top corners to their places | First two layers and top edges |
| Twist the corners | Algorithm recognition: `R' D' R D` repeated 2 or 4 times, up to 4 in a row | Orients the last corners. Ends with a solved cube | Everything |

Notes:

- Beginner has no search stage after the cross.
- The algorithms come from `ALG_SETS.beginner` in `libs/solver/algsets.js`.

## CFOP: 2-look last layer

Method id: `cfop2`. Name in the app: "CFOP: 2-look last layer".

| Stage | How the moves are found | What the step does |
| --- | --- | --- |
| Cross | Search, all four white edges at once, face moves except D | Makes a white cross on the bottom. Depth limit 9 |
| F2L pairs | Search, one slot at a time, face moves except D | Each step inserts one corner and edge pair. The planner picks the easiest slot first. Depth limit 14 |
| OLL (2-look) | Algorithm recognition | First makes the top edges yellow (Line, L shape, Dot). Then orients the top corners (Sune, Antisune, H, Pi, Headlights, Chameleon, Bowtie) |
| PLL (2-look) | Algorithm recognition | First permutes the top corners (T perm, Y perm). Then permutes the top edges (Ua, Ub, H, Z) |

Face moves except D: U, R, F, L and B, each as a turn, a prime, or a half turn. D is left out so the white cross stays on the bottom.

## CFOP: full OLL and PLL

Method id: `cfop`. Name in the app: "CFOP: full OLL + PLL".

This method uses the same cross and F2L stages as `cfop2`. The last layer is different:

| Stage | How the moves are found | Result |
| --- | --- | --- |
| OLL | Algorithm recognition with one algorithm from the 57-case OLL set, with top turns before it | If one OLL algorithm orients the top layer, that is one step named "OLL n". Otherwise the planner falls back to the 2-look steps above, and the stage name is "OLL" |
| PLL | Algorithm recognition with one algorithm from the 21-case PLL set, with top turns before and after | If one PLL algorithm solves the cube, that is one step. Otherwise the planner falls back to the 2-look PLL steps |

The stage name stays "OLL" or "PLL" for the full method. The name "(2-look)" only appears in `cfop2`, and in the fallback steps the names come from the 2-look algorithms.

## Roux (blocks and M slice)

Method id: `roux`. Name in the app: "Roux (blocks + M slice)".

| Stage | How the moves are found | What the step does |
| --- | --- | --- |
| First block (left) | Search, all face moves | Builds a square of three pieces on the left. Two squares are tried (front or back) and the quicker one is used. Then the last pair is added |
| Second block (right) | Search, only U, R, r and M turns | Builds the matching block on the right without breaking the left block. Same two squares, then the last pair |
| CMLL (top corners) | Algorithm recognition: 2-look corner orientation, then T and Y perms | Solves the four top corners and keeps both blocks |
| Last six edges | Search, only M and U turns | First places UL, UR and the URF corner. Then finishes the middle slice |

Roux stages are searches except for CMLL. The first block uses the left-face pieces DL, FL, BL and corners DLF, DBL. The second block uses the right-face pieces. The "Add the last pair" steps are searches too.

## ZZ (edge orientation first)

Method id: `zz`. Name in the app: "ZZ (edge orientation first)".

| Stage | How the moves are found | What the step does |
| --- | --- | --- |
| Edge orientation | Search, all face moves, stopping when every edge is oriented | Orients all 12 edges. Depth limit 10 |
| Line | Search, U, D, L, R turns and half turns of F and B, keeping edge orientation | Places the white-green and white-blue edges at the bottom front and back |
| Side edges | Search, only U, L and R turns | Places the white-red and white-orange edges. The front and back bottom edges stay |
| F2L pairs | Search, only U, L and R turns, cross kept | Inserts each corner and edge pair |
| OCLL | Algorithm recognition: 2-look corner orientation | Turns the top corners yellow up |
| PLL | Same as the full CFOP PLL stage | Permutes the last layer |

The line stage may use U, D, L, R turns and half turns of F and B. Those keep edges oriented. The side edge and F2L stages use only U, L and R turns, so no edge flips back.

## Fewest moves (computer)

Method id: `fewest`. Name in the app: "Fewest moves (computer solver)" on the Learn screen.

- Not a learning method. It uses the Kociemba two-phase solver from the `cubejs` package. It runs in the web worker.
- The result is near-optimal, not always the shortest possible.
- The steps are groups of five moves each, titled "Moves 1–5", "Moves 6–10", and so on.
- It is not in `METHODS`. The worker builds it in `libs/solver/worker.js`.

## Checking the guides

`test/methods.test.js` solves 25 random scrambles with each method in `METHODS` and checks that the cube ends solved. It also checks that a solved cube needs no steps, and that a half-solved cube finishes with the beginner method.
