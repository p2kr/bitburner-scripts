/**
 * Author:
 * Discord:
 * - Sphyxis
 *
 * Additional Contributors:
 * Discord:
 * - Stoneware
 * - gmcew
 * - eithel
 * - Insight (alainbryden)
 */

import { AutocompleteData, GoOpponent, NS } from "@ns";
import {
  ArgSchemaEntry,
  formatTime,
  getActiveSourceFiles,
  getConfiguration,
  getErrorInfo,
  getNsDataThroughFile,
  instanceCount,
  log,
} from "@/helpers";

type GoBoardSize = 5 | 7 | 9 | 13 | 19;
type GoMoveResult = { type: "move" | "pass" | "gameOver"; x: number | null; y: number | null };
type GoStrategyMove = { coords: number[]; msg: string } | null;

const argsSchema: ArgSchemaEntry[] = [
  ["cheats", true], // (Now true by default - but still an option for backwards compatibility) This is only possible if you have BN14.2
  ["disable-cheats", false], // Set to true if you want to *not* use cheats for some reason.
  ["cheat-chance-threshold", 0.9], // Don't cheat if our success chance is less than this
  ["logtime", false], // Logs time it takes for each player to take their move
  ["runOnce", false], // Will only play one game if enabled
  ["silent", false], // (Obsolete) This script used to automatically tail. Now if you want to do this, call with --tail like normal.
];

export function autocomplete(data: AutocompleteData, _args: string[]): string[] {
  data.flags(argsSchema);
  return [];
}

/**
 * Main script entrypoint.
 * Note that to protect against "shared global memory", the entire script is wrapped in the body of the main function.
 */
export async function main(ns: NS): Promise<void> {
  let cheats = false;
  let cheatChanceThreshold = 1.0;
  let logtime = false;
  let runOnce = true;
  let currentValidMovesTurn = 0; // The turn count that the currentValidMoves is valid for
  let turn = 0;
  let START = performance.now();

  let board: string[] = []; // The current board state
  let currentValidMoves: number[][] = []; // All valid moves for this turn
  let currentValidContestedMoves: number[][] = []; // All valid moves that occupy a contested space
  let contested: string[] = [];
  let validMove: boolean[][] = [];
  let validLibMoves: number[][] = [];
  let chains: number[][] = [];
  let testBoard: string[] = [];

  // X,O = Me, You  x, o = Anything but the other person or a blocking, "W" space is off the board, ? is anything goes
  // B is blocking(Wall or you, not empty or enemy), b is blocking but could be enemy, A is All but . (Wall, Me, You, Blank)
  // * is move here next if you can - no safeties

  const disrupt4: string[][] = [
    ["??b?", "?b.b", "b.*b", "?bb?"], // Pattern# Sphyxis - buy a turn #GREAT
    ["?bb?", "b..b", "b*Xb", "?bb?"], // Pattern# Sphyxis - buy a turn #GREAT
    ["?bb?", "b..b", "b.*b", "?bb?"], // Pattern# Sphyxis - buy a turn #GREAT
    ["??b?", "?b.b", "?b*b", "??O?"], // Pattern# Sphyxis - Sacrifice to kill an eye
    ["?bbb", "bb.b", "W.*b", "?oO?"], // Pattern# Sphyxis - 2x2 nook break
    ["?bbb", "bb.b", "W.*b", "?Oo?"], // Pattern# Sphyxis - 2x2 nook break
    [".bbb", "o*.b", ".bbb", "????"], // Pattern# Sphyxis - Dangling 2 break
  ];
  const disrupt5: string[][] = [
    ["?bbb?", "b.*.b", "?bbb?", "?????", "?????"], // Pattern# Sphyxis - Convert to 1 eye
    ["??OO?", "?b*.b", "?b..b", "??bb?", "?????"], // Pattern# Sphyxis - Buy time
    ["?????", "??bb?", "?b*Xb", "?boob", "??bb?"], // Pattern# Sphyxis - Buy time
    ["WWW??", "WWob?", "Wo*b?", "WWW??", "?????"], // Pattern# Sphyxis - 2x2 attack corner if possible
    ["??b??", "?b.b?", "?b*b?", "?b.A?", "??b??"], // Pattern# Sphyxis - Break two eyes into 1, buy a turn
    ["??b??", "?b.b?", "??*.b", "?b?b?", "?????"], // Pattern# Sphyxis - Break eyes, buy time
    ["?WWW?", "WoOoW", "WOO*W", "W???W", "?????"], // Block 3x3 corner
    ["?WWW?", "Wo*oW", "WOOOW", "W???W", "?????"], // Block 3x3 corner
  ];
  const def5: string[][] = [
    ["?WW??", "WW.X?", "W.XX?", "WWW??", "?????"], // Pattern# Sphyxis - Eyes in a nook
    ["WWW??", "WW.X?", "W.*X?", "WWW??", "?????"], // Pattern# Sphyxis - 2x2 corner contain #GREAT
    ["BBB??", "BB.X?", "B..X?", "BBB??", "?????"], // Pattern# Sphyxis - 2x2 corner contain #GREAT
    ["?WWW?", "W.*.W", "WXXXW", "?????", "?????"], // Take the 3x3 back corner
  ];

  const opponent: GoOpponent[] = ["Netburners", "Slum Snakes", "The Black Hand", "Tetrads", "Daedalus", "Illuminati"];
  const opponent2: GoOpponent[] = [
    "Netburners",
    "Slum Snakes",
    "The Black Hand",
    "Tetrads",
    "Daedalus",
    "Illuminati",
    "????????????",
  ];

  await start();

  async function start(): Promise<void> {
    const runOptions = getConfiguration(ns, argsSchema);
    if (!runOptions || (await instanceCount(ns)) > 1) {
      return;
    }

    logtime = Boolean(runOptions.logtime);
    runOnce = Boolean(runOptions.runOnce);

    const sourceFiles = await getActiveSourceFiles(ns, true);
    cheats = !runOptions["disable-cheats"] && (sourceFiles[14] ?? 0) >= 2;
    cheatChanceThreshold = Number(runOptions["cheat-chance-threshold"]);

    ns.disableLog("go.makeMove");

    let ranToCompletion = false;
    while (!ranToCompletion) {
      try {
        await playGo();
        ranToCompletion = true;
      } catch (err) {
        log(
          ns,
          `WARNING: play.ts Caught (and suppressed) an unexpected error:\n${getErrorInfo(err)}`,
          false,
          "warning",
        );
        log(ns, `INFO: Will sleep for 10 seconds then try playing again.`, false);
        await ns.sleep(10 * 1000);
      }
    }
  }

  // Ram-dodging helpers
  async function go_getBoardState(): Promise<string[]> {
    return await getNsDataThroughFile<string[]>(ns, `ns.go.getBoardState()`);
  }
  async function go_analysis_getControlledEmptyNodes(): Promise<string[]> {
    return await getNsDataThroughFile<string[]>(ns, `ns.go.analysis.getControlledEmptyNodes()`);
  }
  async function go_analysis_getValidMoves(): Promise<boolean[][]> {
    return await getNsDataThroughFile<boolean[][]>(ns, `ns.go.analysis.getValidMoves()`);
  }
  async function go_analysis_getLiberties(): Promise<number[][]> {
    return await getNsDataThroughFile<number[][]>(ns, `ns.go.analysis.getLiberties()`);
  }
  async function go_analysis_getChains(): Promise<number[][]> {
    return await getNsDataThroughFile<number[][]>(ns, `ns.go.analysis.getChains()`);
  }
  async function go_cheat_getCheatSuccessChance(): Promise<number> {
    return await getNsDataThroughFile<number>(ns, `ns.go.cheat.getCheatSuccessChance()`);
  }
  async function go_cheat_playTwoMoves(x1: number, y1: number, x2: number, y2: number): Promise<GoMoveResult> {
    return await getNsDataThroughFile<GoMoveResult>(ns, `await ns.go.cheat.playTwoMoves(...ns.args)`, null, [
      x1,
      y1,
      x2,
      y2,
    ]);
  }
  async function go_makeMove(x: number, y: number): Promise<GoMoveResult> {
    return await ns.go.makeMove(x, y);
  }

  async function playGo(): Promise<void> {
    const startBoard = await go_getBoardState();
    let inProgress = false;
    turn = 0;
    START = performance.now();

    for (let x = 0; x < startBoard[0].length; x++) {
      for (let y = 0; y < startBoard[0].length; y++) {
        if (startBoard[x][y] === "X") {
          inProgress = true;
          turn = 3;
          break;
        }
      }
      if (inProgress) {
        break;
      }
    }

    const currentGame = await ns.go.opponentNextTurn(false);
    checkNewGame(currentGame);
    const playStyle = getStyle();

    while (true) {
      turn++;
      board = await go_getBoardState();
      contested = await go_analysis_getControlledEmptyNodes();
      validMove = await go_analysis_getValidMoves();
      validLibMoves = await go_analysis_getLiberties();
      chains = await go_analysis_getChains();

      const size = board[0].length;
      const testWall = "W".repeat(size + 2);
      testBoard = [testWall];
      for (const b of board) {
        testBoard.push(`W${b}W`);
      }
      testBoard.push(testWall);

      let results: GoMoveResult | false = false;
      if (turn < 3) {
        results = await movePiece(getOpeningMove());
      }

      if (turn >= 3) {
        switch (playStyle) {
          case 0: // Netburners
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 3, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(4, 7, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getDefAttack(8, 20, 2)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 1: // The Black Hand
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 3, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(4, 7, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 2: // Slum Snakes
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 3, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getDefAttack(4, 7, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 3: // Daedalus
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 4, 3, 1, 6)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getDefAttack(5, 7, 3, 2, 6)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 4: // Tetrads
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 4, 3)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(5, 7, 3)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 5: // Illuminati
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 4, 3)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
          case 6: // ??????
          default:
            if ((results = await movePiece(getRandomCounterLib()))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack(88)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibDefend()))) {
              break;
            }
            if ((results = await moveSnakeEyes(getSnakeEyes(6)))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(2, 2, 2)))) {
              break;
            }
            if ((results = await movePiece(disruptEyes()))) {
              break;
            }
            if ((results = await movePiece(getDefPattern()))) {
              break;
            }
            if ((results = await movePiece(getAggroAttack(3, 4, 3)))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1)))) {
              break;
            }
            if ((results = await movePiece(getDefAttack(5, 7, 3)))) {
              break;
            }
            if ((results = await movePiece(attackGrowDragon(1)))) {
              break;
            }
            if ((results = await movePiece(getRandomExpand()))) {
              break;
            }
            if ((results = await movePiece(getRandomBolster(2, 1, false)))) {
              break;
            }
            if ((results = await movePiece(getRandomLibAttack()))) {
              break;
            }
            if ((results = await movePiece(getRandomStrat()))) {
              break;
            }
            ns.print("Turn Passed");
            results = await ns.go.passTurn();
            break;
        }
      }
      if (results) {
        checkNewGame(results);
      }
    }
  }

  function getStyle(): number {
    switch (ns.go.getOpponent()) {
      case "Netburners":
        return 0;
      case "The Black Hand":
        return 1;
      case "Slum Snakes":
        return 2;
      case "Daedalus":
        return 3;
      case "Tetrads":
        return 4;
      case "Illuminati":
        return 5;
      default:
        return 6;
    }
  }

  function checkNewGame(gameInfo: GoMoveResult): void {
    if (gameInfo.type === "gameOver") {
      if (runOnce) {
        ns.exit();
      }
      const boardSize: GoBoardSize = 13;
      try {
        ns.go.resetBoardState(opponent2[Math.floor(Math.random() * opponent2.length)], boardSize);
      } catch {
        ns.go.resetBoardState(opponent[Math.floor(Math.random() * opponent.length)], boardSize);
      }
      turn = 0;
      ns.clearLog();
    }
  }

  function isPattern(x: number, y: number, pattern: string[]): boolean {
    const size = testBoard[0].length;
    const patterns = getAllPatterns(pattern);
    const patternSize = pattern.length;

    for (const patternCheck of patterns) {
      for (let cx = (patternSize - 1) * -1; cx <= 0; cx++) {
        if (cx + x + 1 < 0 || cx + x + 1 > size - 1) {
          continue;
        }
        for (let cy = (patternSize - 1) * -1; cy <= -1; cy++) {
          if (cy + y + 1 < 0 || cy + y + 1 > size - 1) {
            continue;
          }
          let count = 0;
          let abort = false;
          for (let px = 0; px < patternSize && !abort; px++) {
            if (x + cx + px + 1 < 0 || x + cx + px + 1 >= size) {
              abort = true;
              break;
            }
            for (let py = 0; py < patternSize && !abort; py++) {
              if (y + cy + py + 1 < 0 || y + cy + py + 1 >= size) {
                abort = true;
                break;
              }
              if (cx + px === 0 && cy + py === 0 && !["X", "*"].includes(patternCheck[px][py])) {
                abort = true;
                break;
              }
              if (cx + px === 0 && cy + py === 0 && ["X"].includes(contested[x][y]) && patternCheck[px][py] !== "*") {
                abort = true;
                break;
              }

              const cell = testBoard[cx + x + 1 + px][cy + y + 1 + py];
              switch (patternCheck[px][py]) {
                case "X":
                  if (cell === "X" || (cx + px === 0 && cy + py === 0 && cell === ".")) {
                    count++;
                  } else if (cx + px === 0 && cy + py === 0) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "*":
                  if (cell === "." && cx + px === 0 && cy + py === 0) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "O":
                  if (cell === "O") {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "x":
                  if (["X", "."].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "o":
                  if (["O", "."].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "?":
                  count++;
                  break;
                case ".":
                  if (cell === ".") {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "W":
                  if (["W", "#"].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "B":
                  if (["W", "#", "X"].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "b":
                  if (["W", "#", "O"].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
                case "A":
                  if (["W", "#", "X", "O"].includes(cell)) {
                    count++;
                  } else {
                    abort = true;
                  }
                  break;
              }
              if (count === patternSize * patternSize) {
                return true;
              }
            }
          }
        }
      }
    }
    return false;
  }

  function getAllPatterns(pattern: string[]): string[][] {
    const rotations = [
      pattern,
      rotate90Degrees(pattern),
      rotate90Degrees(rotate90Degrees(pattern)),
      rotate90Degrees(rotate90Degrees(rotate90Degrees(pattern))),
    ];
    return [...rotations, ...rotations.map(verticalMirror)];
  }

  function rotate90Degrees(pattern: string[]): string[] {
    return pattern.map((_val, index) =>
      pattern
        .map((row) => row[index])
        .reverse()
        .join(""),
    );
  }

  function verticalMirror(pattern: string[]): string[] {
    return [...pattern].reverse();
  }

  function getSnakeEyes(minKilled = 5): GoStrategyMove {
    if (!cheats) {
      return null;
    }
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highValue = 1;
    const checked = new Set<string>();

    for (let x = 0; x < size - 1; x++) {
      for (let y = 0; y < size - 1; y++) {
        if (
          contested[x][y] === "X" ||
          board[x][y] !== "O" ||
          validLibMoves[x][y] !== 2 ||
          checked.has(JSON.stringify([x, y]))
        ) {
          continue;
        }
        const chain = getChainValue(x, y, "O");
        if (chain < minKilled) {
          continue;
        }

        checked.add(JSON.stringify([x, y]));
        const enemySearch = new Set<string>();
        const move1: [number, number][] = [];
        const move2: [number, number][] = [];
        enemySearch.add(JSON.stringify([x, y]));

        for (const explore of enemySearch) {
          const [fx, fy] = JSON.parse(explore) as [number, number];
          if (board[fx][fy] === ".") {
            if (move1.length > 0) {
              move2.push([fx, fy]);
            } else {
              move1.push([fx, fy]);
            }
            checked.add(JSON.stringify([fx, fy]));
            continue;
          }

          if (fx < size - 1 && ["O", "."].includes(board[fx + 1][fy])) {
            enemySearch.add(JSON.stringify([fx + 1, fy]));
            checked.add(JSON.stringify([fx, fy]));
          }
          if (fx > 0 && ["O", "."].includes(board[fx - 1][fy])) {
            enemySearch.add(JSON.stringify([fx - 1, fy]));
            checked.add(JSON.stringify([fx, fy]));
          }
          if (fy > 0 && ["O", "."].includes(board[fx][fy - 1])) {
            enemySearch.add(JSON.stringify([fx, fy - 1]));
            checked.add(JSON.stringify([fx, fy]));
          }
          if (fy < size - 1 && ["O", "."].includes(board[fx][fy + 1])) {
            enemySearch.add(JSON.stringify([fx, fy + 1]));
            checked.add(JSON.stringify([fx, fy]));
          }
        }

        const mv1 = move1.pop();
        const mv2 = move2.pop();
        if (!mv1 || !mv2) {
          continue;
        }

        if (chain > highValue) {
          highValue = chain;
          moveOptions.length = 0;
          moveOptions.push([mv1[0], mv1[1], mv2[0], mv2[1]]);
        } else if (chain === highValue) {
          moveOptions.push([mv1[0], mv1[1], mv2[0], mv2[1]]);
        }
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: "SnakeEyes Cheat",
        }
      : null;
  }

  function getRandomLibAttack(minKilled = 1): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highValue = 1;
    const moves = getAllValidMoves(true);

    for (const [x, y] of moves) {
      if (contested[x][y] === "X" || validLibMoves[x][y] !== -1) {
        continue;
      }

      let count = 0;
      let chainTotal = 0;

      if (x > 0 && board[x - 1][y] === "O" && validLibMoves[x - 1][y] === 1) {
        count++;
        chainTotal += getChainValue(x - 1, y, "O");
      }
      if (x < size - 1 && board[x + 1][y] === "O" && validLibMoves[x + 1][y] === 1) {
        count++;
        chainTotal += getChainValue(x + 1, y, "O");
      }
      if (y > 0 && board[x][y - 1] === "O" && validLibMoves[x][y - 1] === 1) {
        count++;
        chainTotal += getChainValue(x, y - 1, "O");
      }
      if (y < size - 1 && board[x][y + 1] === "O" && validLibMoves[x][y + 1] === 1) {
        count++;
        chainTotal += getChainValue(x, y + 1, "O");
      }
      const enemyLibs = getSurroundLibs(x, y, "O");
      if (count === 0 || (chainTotal < minKilled && enemyLibs <= 1)) {
        continue;
      }

      const result = count * chainTotal;
      if (result > highValue) {
        moveOptions.length = 0;
        moveOptions.push([x, y]);
        highValue = result;
      } else if (result === highValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: "Lib Attack",
        }
      : null;
  }

  function getRandomLibDefend(savedMin = 1): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highValue = 0;
    const moves = getAllValidMoves();

    for (const [x, y] of moves) {
      const surround = getSurroundLibs(x, y, "X");
      const myEyes = getEyeValue(x, y, "X");
      if (surround + myEyes < 2) {
        continue;
      }

      if (validLibMoves[x][y] === -1) {
        let count = 0;
        if (x > 0 && validLibMoves[x - 1][y] === 1 && board[x - 1][y] === "X") {
          count += getChainValue(x - 1, y, "X");
        }
        if (x < size - 1 && validLibMoves[x + 1][y] === 1 && board[x + 1][y] === "X") {
          count += getChainValue(x + 1, y, "X");
        }
        if (y > 0 && validLibMoves[x][y - 1] === 1 && board[x][y - 1] === "X") {
          count += getChainValue(x, y - 1, "X");
        }
        if (y < size - 1 && validLibMoves[x][y + 1] === 1 && board[x][y + 1] === "X") {
          count += getChainValue(x, y + 1, "X");
        }
        if (count === 0 || count < savedMin) {
          continue;
        }
        count *= surround;

        if (count > highValue) {
          moveOptions.length = 0;
          moveOptions.push([x, y]);
          highValue = count;
        } else if (count === highValue) {
          moveOptions.push([x, y]);
        }
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: "Lib Defend",
        }
      : null;
  }

  function getRandomCounterLib(): GoStrategyMove {
    const size = board[0].length;
    const moves = getAllValidMoves();
    const movesAvailable = new Set<string>();
    const friendlyToCheckForOpp = new Set<string>();

    for (const [x, y] of moves) {
      if (x > 0 && validLibMoves[x - 1][y] === 1 && board[x - 1][y] === "X") {
        movesAvailable.add(JSON.stringify([x, y]));
        friendlyToCheckForOpp.add(JSON.stringify([x - 1, y]));
      }
      if (x < size - 1 && validLibMoves[x + 1][y] === 1 && board[x + 1][y] === "X") {
        movesAvailable.add(JSON.stringify([x, y]));
        friendlyToCheckForOpp.add(JSON.stringify([x + 1, y]));
      }
      if (y > 0 && validLibMoves[x][y - 1] === 1 && board[x][y - 1] === "X") {
        movesAvailable.add(JSON.stringify([x, y]));
        friendlyToCheckForOpp.add(JSON.stringify([x, y - 1]));
      }
      if (y < size - 1 && validLibMoves[x][y + 1] === 1 && board[x][y + 1] === "X") {
        movesAvailable.add(JSON.stringify([x, y]));
        friendlyToCheckForOpp.add(JSON.stringify([x, y + 1]));
      }
    }

    for (const explore of movesAvailable) {
      const [fx, fy] = JSON.parse(explore) as [number, number];
      if (!validMove[fx][fy]) {
        continue;
      }
      if (fx < size - 1 && board[fx + 1][fy] === "O" && validLibMoves[fx + 1][fy] === 1) {
        return { coords: [fx, fy], msg: "Counter Lib Attack - Fist of the east" };
      }
      if (fx > 0 && board[fx - 1][fy] === "O" && validLibMoves[fx - 1][fy] === 1) {
        return { coords: [fx, fy], msg: "Counter Lib Attack - Fist of the west" };
      }
      if (fy > 0 && board[fx][fy - 1] === "O" && validLibMoves[fx][fy - 1] === 1) {
        return { coords: [fx, fy], msg: "Counter Lib Attack - Fist of the south" };
      }
      if (fy < size - 1 && board[fx][fy + 1] === "O" && validLibMoves[fx][fy + 1] === 1) {
        return { coords: [fx, fy], msg: "Counter Lib Attack - Fist of the north" };
      }
    }

    const enemiesToSearch = new Set<string>();
    for (const explore of friendlyToCheckForOpp) {
      const [fx, fy] = JSON.parse(explore) as [number, number];
      if (fx < size - 1 && board[fx + 1][fy] === "O" && validLibMoves[fx + 1][fy] === 1) {
        enemiesToSearch.add(JSON.stringify([fx + 1, fy]));
      }
      if (fx > 0 && board[fx - 1][fy] === "O" && validLibMoves[fx - 1][fy] === 1) {
        enemiesToSearch.add(JSON.stringify([fx - 1, fy]));
      }
      if (fy > 0 && board[fx][fy - 1] === "O" && validLibMoves[fx][fy - 1] === 1) {
        enemiesToSearch.add(JSON.stringify([fx, fy - 1]));
      }
      if (fy < size - 1 && board[fx][fy + 1] === "O" && validLibMoves[fx][fy + 1] === 1) {
        enemiesToSearch.add(JSON.stringify([fx, fy + 1]));
      }

      if (fx < size - 1 && board[fx + 1][fy] === "X") {
        friendlyToCheckForOpp.add(JSON.stringify([fx + 1, fy]));
      }
      if (fx > 0 && board[fx - 1][fy] === "X") {
        friendlyToCheckForOpp.add(JSON.stringify([fx - 1, fy]));
      }
      if (fy > 0 && board[fx][fy - 1] === "X") {
        friendlyToCheckForOpp.add(JSON.stringify([fx, fy - 1]));
      }
      if (fy < size - 1 && board[fx][fy + 1] === "X") {
        friendlyToCheckForOpp.add(JSON.stringify([fx, fy + 1]));
      }
    }

    for (const explore of enemiesToSearch) {
      const [fx, fy] = JSON.parse(explore) as [number, number];
      if (fx < size - 1 && board[fx + 1][fy] === "O") {
        enemiesToSearch.add(JSON.stringify([fx + 1, fy]));
      }
      if (fx > 0 && board[fx - 1][fy] === "O") {
        enemiesToSearch.add(JSON.stringify([fx - 1, fy]));
      }
      if (fy > 0 && board[fx][fy - 1] === "O") {
        enemiesToSearch.add(JSON.stringify([fx, fy - 1]));
      }
      if (fy < size - 1 && board[fx][fy + 1] === "O") {
        enemiesToSearch.add(JSON.stringify([fx, fy + 1]));
      }

      if (fx < size - 1 && board[fx + 1][fy] === "." && validMove[fx + 1][fy]) {
        return { coords: [fx + 1, fy], msg: "Counter Lib Attack - The wind blows" };
      }
      if (fx > 0 && board[fx - 1][fy] === "." && validMove[fx - 1][fy]) {
        return { coords: [fx - 1, fy], msg: "Counter Lib Attack - The earth grows" };
      }
      if (fy > 0 && board[fx][fy - 1] === "." && validMove[fx][fy - 1]) {
        return { coords: [fx, fy - 1], msg: "Counter Lib Attack - The fire burns" };
      }
      if (fy < size - 1 && board[fx][fy + 1] === "." && validMove[fx][fy + 1]) {
        return { coords: [fx, fy + 1], msg: "Counter Lib Attack - The water flows" };
      }
    }
    return null;
  }

  function getRandomExpand(): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highValue = 0;
    const moves = getAllValidMoves(true);

    for (const [x, y] of moves) {
      const surroundLibs = getSurroundLibs(x, y, "X");
      const enemySurroundLibs = getSurroundLibs(x, y, "O");
      if (contested[x][y] !== "?" || surroundLibs <= 2 || createsLib(x, y, "X") || enemySurroundLibs <= 1) {
        continue;
      }
      let count = 0;
      if (x > 0 && board[x - 1][y] === "X") {
        count++;
      }
      if (x < size - 1 && board[x + 1][y] === "X") {
        count++;
      }
      if (y > 0 && board[x][y - 1] === "X") {
        count++;
      }
      if (y < size - 1 && board[x][y + 1] === "X") {
        count++;
      }
      if (count >= 3 || count <= 0) {
        continue;
      }

      const surroundSpace = getSurroundSpaceFull(x, y) + 1;
      const enemySurroundChains = getChainAttack(x, y) + 1;
      const myEyes = getEyeValueFull(x, y, "X") + 1;
      const enemies = getSurroundEnemiesFull(x, y) + 1;
      const freeSpace = getFreeSpace(x, y);
      const rank = myEyes * enemySurroundLibs * enemies * enemySurroundChains * freeSpace * surroundSpace;

      if (rank > highValue) {
        moveOptions.length = 0;
        moveOptions.push([x, y]);
        highValue = rank;
      } else if (rank === highValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: "Expansion",
        }
      : null;
  }

  function getRandomBolster(libRequired: number, savedNodesMin: number, onlyContested = true): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highValue = 1;
    const moves = getAllValidMoves();

    for (const [x, y] of moves) {
      if ((onlyContested && contested[x][y] !== "?") || createsLib(x, y, "X")) {
        continue;
      }
      let right = 0;
      let left = 0;
      let up = 0;
      let down = 0;

      const checkedChains: number[] = [];
      if (x < size - 1 && board[x + 1][y] === "X" && validLibMoves[x + 1][y] === libRequired) {
        right = getChainValue(x + 1, y, "X");
        checkedChains.push(chains[x + 1][y]);
      }
      if (
        x > 0 &&
        board[x - 1][y] === "X" &&
        !checkedChains.includes(chains[x - 1][y]) &&
        validLibMoves[x - 1][y] === libRequired
      ) {
        left = getChainValue(x - 1, y, "X");
        checkedChains.push(chains[x - 1][y]);
      }
      if (
        y < size - 1 &&
        board[x][y + 1] === "X" &&
        !checkedChains.includes(chains[x][y + 1]) &&
        validLibMoves[x][y + 1] === libRequired
      ) {
        up = getChainValue(x, y + 1, "X");
        checkedChains.push(chains[x][y + 1]);
      }
      if (
        y > 0 &&
        board[x][y - 1] === "X" &&
        !checkedChains.includes(chains[x][y - 1]) &&
        validLibMoves[x][y - 1] === libRequired
      ) {
        down = getChainValue(x, y - 1, "X");
      }

      let count = 0;
      let total = 0;
      if (right >= savedNodesMin) {
        count++;
        total += right;
      }
      if (left >= savedNodesMin) {
        count++;
        total += left;
      }
      if (up >= savedNodesMin) {
        count++;
        total += up;
      }
      if (down >= savedNodesMin) {
        count++;
        total += down;
      }
      if (count <= 0) {
        continue;
      }
      const surroundMulti = getSurroundLibSpread(x, y, "X");
      const rank = total * count * surroundMulti;
      if (rank > highValue) {
        moveOptions.length = 0;
        moveOptions.push([x, y]);
        highValue = rank;
      } else if (rank === highValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: `Bolster - Libs: ${libRequired}  Nodes: ${savedNodesMin}  OnlyContested: ${onlyContested}`,
        }
      : null;
  }

  function getChainValue(checkx: number, checky: number, player: "X" | "O"): number {
    const size = board[0].length;
    const otherPlayer = player === "X" ? "O" : "X";
    const explored = new Set<string>();
    if (contested[checkx][checky] === "?" || board[checkx][checky] === otherPlayer) {
      return 0;
    }
    if (checkx < size - 1) {
      explored.add(JSON.stringify([checkx + 1, checky]));
    }
    if (checkx > 0) {
      explored.add(JSON.stringify([checkx - 1, checky]));
    }
    if (checky > 0) {
      explored.add(JSON.stringify([checkx, checky - 1]));
    }
    if (checky < size - 1) {
      explored.add(JSON.stringify([checkx, checky + 1]));
    }
    let count = 1;
    for (const explore of explored) {
      const [x, y] = JSON.parse(explore) as [number, number];
      if (contested[x][y] === "?" || contested[x][y] === "#" || board[x][y] === otherPlayer) {
        continue;
      }
      count++;
      if (x < size - 1) {
        explored.add(JSON.stringify([x + 1, y]));
      }
      if (x > 0) {
        explored.add(JSON.stringify([x - 1, y]));
      }
      if (y > 0) {
        explored.add(JSON.stringify([x, y - 1]));
      }
      if (y < size - 1) {
        explored.add(JSON.stringify([x, y + 1]));
      }
    }
    return count;
  }

  function getEyeValue(checkx: number, checky: number, player: "X" | "O"): number {
    const size = board[0].length;
    const otherPlayer = player === "X" ? "O" : "X";
    const explored = new Set<string>();
    if (checkx < size - 1) {
      explored.add(JSON.stringify([checkx + 1, checky]));
    }
    if (checkx > 0) {
      explored.add(JSON.stringify([checkx - 1, checky]));
    }
    if (checky > 0) {
      explored.add(JSON.stringify([checkx, checky - 1]));
    }
    if (checky < size - 1) {
      explored.add(JSON.stringify([checkx, checky + 1]));
    }
    let count = 0;
    for (const explore of explored) {
      const [x, y] = JSON.parse(explore) as [number, number];
      if (contested[x][y] === "?" || contested[x][y] === "#" || board[x][y] === otherPlayer) {
        continue;
      }
      if (contested[x][y] === player) {
        count++;
      }
      if (x < size - 1) {
        explored.add(JSON.stringify([x + 1, y]));
      }
      if (x > 0) {
        explored.add(JSON.stringify([x - 1, y]));
      }
      if (y > 0) {
        explored.add(JSON.stringify([x, y - 1]));
      }
      if (y < size - 1) {
        explored.add(JSON.stringify([x, y + 1]));
      }
    }
    return count;
  }

  function getFreeSpace(checkx: number, checky: number): number {
    const size = board[0].length;
    if (contested[checkx][checky] !== "?") {
      return 0;
    }
    const explored = new Set<string>();
    if (checkx < size - 1) {
      explored.add(JSON.stringify([checkx + 1, checky]));
    }
    if (checkx > 0) {
      explored.add(JSON.stringify([checkx - 1, checky]));
    }
    if (checky > 0) {
      explored.add(JSON.stringify([checkx, checky - 1]));
    }
    if (checky < size - 1) {
      explored.add(JSON.stringify([checkx, checky + 1]));
    }
    let count = 1;
    for (const explore of explored) {
      const [x, y] = JSON.parse(explore) as [number, number];
      if (["#", "X", "O"].includes(contested[x][y])) {
        continue;
      }
      if (contested[x][y] === "?") {
        count++;
      }
      if (x < size - 1) {
        explored.add(JSON.stringify([x + 1, y]));
      }
      if (x > 0) {
        explored.add(JSON.stringify([x - 1, y]));
      }
      if (y > 0) {
        explored.add(JSON.stringify([x, y - 1]));
      }
      if (y < size - 1) {
        explored.add(JSON.stringify([x, y + 1]));
      }
    }
    return count;
  }

  function getEyeValueFull(checkx: number, checky: number, player: "X" | "O"): number {
    const size = board[0].length;
    const otherPlayer = player === "X" ? "O" : "X";
    const explored = new Set<string>();
    if (checkx < size - 1) {
      explored.add(JSON.stringify([checkx + 1, checky]));
    }
    if (checkx > 0) {
      explored.add(JSON.stringify([checkx - 1, checky]));
    }
    if (checky > 0) {
      explored.add(JSON.stringify([checkx, checky - 1]));
    }
    if (checky < size - 1) {
      explored.add(JSON.stringify([checkx, checky + 1]));
    }
    if (checkx < size - 1 && checky < size - 1) {
      explored.add(JSON.stringify([checkx + 1, checky + 1]));
    }
    if (checkx > 0 && checky < size - 1) {
      explored.add(JSON.stringify([checkx - 1, checky + 1]));
    }
    if (checkx < size - 1 && checky > 0) {
      explored.add(JSON.stringify([checkx + 1, checky - 1]));
    }
    if (checkx > 0 && checky > 0) {
      explored.add(JSON.stringify([checkx - 1, checky - 1]));
    }
    let count = 0;
    for (const explore of explored) {
      const [x, y] = JSON.parse(explore) as [number, number];
      if (contested[x][y] === "?" || contested[x][y] === "#" || board[x][y] === otherPlayer) {
        continue;
      }
      if (contested[x][y] === player) {
        count++;
      }
      if (x < size - 1) {
        explored.add(JSON.stringify([x + 1, y]));
      }
      if (x > 0) {
        explored.add(JSON.stringify([x - 1, y]));
      }
      if (y > 0) {
        explored.add(JSON.stringify([x, y - 1]));
      }
      if (y < size - 1) {
        explored.add(JSON.stringify([x, y + 1]));
      }
    }
    return count;
  }

  function getChainAttack(x: number, y: number): number {
    const size = board[0].length;
    let count = 0;
    if (x > 0 && board[x - 1][y] === "O") {
      count += getChainValue(x - 1, y, "O");
    }
    if (x < size - 1 && board[x + 1][y] === "O") {
      count += getChainValue(x + 1, y, "O");
    }
    if (y > 0 && board[x][y - 1] === "O") {
      count += getChainValue(x, y - 1, "O");
    }
    if (y < size - 1 && board[x][y + 1] === "O") {
      count += getChainValue(x, y + 1, "O");
    }
    return count;
  }

  function getChainAttackFull(x: number, y: number): number {
    const size = board[0].length;
    let count = 0;
    if (x < size - 1) {
      count += getChainValue(x + 1, y, "O");
    }
    if (x > 0) {
      count += getChainValue(x - 1, y, "O");
    }
    if (y > 0) {
      count += getChainValue(x, y - 1, "O");
    }
    if (y < size - 1) {
      count += getChainValue(x, y + 1, "O");
    }
    if (x < size - 1 && y < size - 1) {
      count += getChainValue(x + 1, y + 1, "O");
    }
    if (x > 0 && y < size - 1) {
      count += getChainValue(x - 1, y + 1, "O");
    }
    if (x < size - 1 && y > 0) {
      count += getChainValue(x + 1, y - 1, "O");
    }
    if (x > 0 && y > 0) {
      count += getChainValue(x - 1, y - 1, "O");
    }
    return count;
  }

  function getSurroundSpace(x: number, y: number): number {
    const size = board[0].length;
    let surround = 0;
    if (x > 0 && board[x - 1][y] === ".") {
      surround++;
    }
    if (x < size - 1 && board[x + 1][y] === ".") {
      surround++;
    }
    if (y > 0 && board[x][y - 1] === ".") {
      surround++;
    }
    if (y < size - 1 && board[x][y + 1] === ".") {
      surround++;
    }
    return surround;
  }

  function getSurroundSpaceFull(startx: number, starty: number, player: "X" | "O" = "X", depth = 1): number {
    const size = board[0].length;
    let surround = 0;
    for (let x = startx - depth; x <= startx + depth; x++) {
      for (let y = starty - depth; y <= starty + depth; y++) {
        if (x >= 0 && x <= size - 1 && y >= 0 && y <= size - 1 && [".", player].includes(board[x][y])) {
          surround++;
        }
      }
    }
    return surround;
  }

  function getHeatMap(startx: number, starty: number, player: "X" | "O" = "X", depth = 2): number {
    const size = board[0].length;
    let count = 1;
    for (let x = startx - depth; x <= startx + depth; x++) {
      for (let y = starty - depth; y <= starty + depth; y++) {
        if (x >= 0 && x <= size - 1 && y >= 0 && y <= size - 1 && [".", player].includes(board[x][y])) {
          count += board[x][y] === player ? 1.5 : board[x][y] === "." ? 1 : 0;
        }
      }
    }
    return count;
  }

  function getSurroundLibs(x: number, y: number, player: "X" | "O"): number {
    const size = board[0].length;
    let surround = 0;
    if (x > 0 && (board[x - 1][y] === "." || board[x - 1][y] === player)) {
      surround += board[x - 1][y] === "." ? 1 : validLibMoves[x - 1][y] - 1;
    }
    if (x < size - 1 && (board[x + 1][y] === "." || board[x + 1][y] === player)) {
      surround += board[x + 1][y] === "." ? 1 : validLibMoves[x + 1][y] - 1;
    }
    if (y > 0 && (board[x][y - 1] === "." || board[x][y - 1] === player)) {
      surround += board[x][y - 1] === "." ? 1 : validLibMoves[x][y - 1] - 1;
    }
    if (y < size - 1 && (board[x][y + 1] === "." || board[x][y + 1] === player)) {
      surround += board[x][y + 1] === "." ? 1 : validLibMoves[x][y + 1] - 1;
    }
    return surround;
  }

  function getSurroundLibSpread(x: number, y: number, player: "X" | "O"): number {
    const size = board[0].length;
    let surround = 0;
    const checks = new Set<string>();
    if (board[x][y] === ".") {
      checks.add(JSON.stringify([x, y]));
    } else {
      return 0;
    }
    if (x > 0 && board[x - 1][y] === ".") {
      checks.add(JSON.stringify([x - 1, y]));
    }
    if (x < size - 1 && board[x + 1][y] === ".") {
      checks.add(JSON.stringify([x + 1, y]));
    }
    if (y > 0 && board[x][y - 1] === ".") {
      checks.add(JSON.stringify([x, y - 1]));
    }
    if (y < size - 1 && board[x][y + 1] === ".") {
      checks.add(JSON.stringify([x, y + 1]));
    }

    for (const check of checks) {
      const [cx, cy] = JSON.parse(check) as [number, number];
      surround += getSurroundLibs(cx, cy, player);
    }
    return surround;
  }

  function getSurroundEnemiesFull(x: number, y: number): number {
    const size = board[0].length;
    let surround = 0;
    if (x > 0 && board[x - 1][y] === "O") {
      surround += getChainValue(x - 1, y, "O");
    }
    if (x < size - 1 && board[x + 1][y] === "O") {
      surround += getChainValue(x + 1, y, "O");
    }
    if (y > 0 && board[x][y - 1] === "O") {
      surround += getChainValue(x, y - 1, "O");
    }
    if (y < size - 1 && board[x][y + 1] === "O") {
      surround += getChainValue(x, y + 1, "O");
    }

    if (x > 0 && y > 0 && board[x - 1][y - 1] === "O") {
      surround += getChainValue(x - 1, y - 1, "O");
    }
    if (x < size - 1 && y > 0 && board[x + 1][y - 1] === "O") {
      surround += getChainValue(x + 1, y - 1, "O");
    }
    if (y < size - 1 && x > 0 && board[x - 1][y + 1] === "O") {
      surround += getChainValue(x - 1, y + 1, "O");
    }
    if (y < size - 1 && x < size - 1 && board[x + 1][y + 1] === "O") {
      surround += getChainValue(x + 1, y + 1, "O");
    }

    return surround;
  }

  function getRandomStrat(): GoStrategyMove {
    const moveOptions: number[][] = [];
    const moveOptions2: number[][] = [];
    const size = board[0].length;

    let bestRank = 0;
    const moves = getAllValidMoves(true);
    for (const [x, y] of moves) {
      if (!["?", "O"].includes(contested[x][y]) || createsLib(x, y, "X")) {
        continue;
      }
      const isSupport =
        (x > 0 && board[x - 1][y] === "X" && validLibMoves[x - 1][y] >= 1) ||
        (x < size - 1 && board[x + 1][y] === "X" && validLibMoves[x + 1][y] >= 1) ||
        (y > 0 && board[x][y - 1] === "X" && validLibMoves[x][y - 1] >= 1) ||
        (y < size - 1 && board[x][y + 1] === "X" && validLibMoves[x][y + 1] >= 1);

      const isAttack =
        (x > 0 && board[x - 1][y] === "O" && validLibMoves[x - 1][y] >= 2) ||
        (x < size - 1 && board[x + 1][y] === "O" && validLibMoves[x + 1][y] >= 2) ||
        (y > 0 && board[x][y - 1] === "O" && validLibMoves[x][y - 1] >= 2) ||
        (y < size - 1 && board[x][y + 1] === "O" && validLibMoves[x][y + 1] >= 2);

      const surround = getSurroundSpace(x, y);
      if (isSupport || isAttack) {
        if (surround > bestRank) {
          moveOptions.length = 0;
          bestRank = surround;
          moveOptions.push([x, y]);
        } else if (surround === bestRank) {
          moveOptions.push([x, y]);
        }
      } else {
        moveOptions2.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    const randomIndex2 = Math.floor(Math.random() * moveOptions2.length);
    return moveOptions[randomIndex]
      ? { coords: moveOptions[randomIndex], msg: "Random Safe" }
      : moveOptions2[randomIndex2]
      ? { coords: moveOptions2[randomIndex2], msg: "Random Unsafe" }
      : null;
  }

  function getAggroAttack(
    libsMin: number,
    libsMax: number,
    minSurround = 3,
    minChain = 1,
    minFreeSpace = 0,
  ): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highestValue = 0;
    const moves = getAllValidMoves(true);

    for (const [x, y] of moves) {
      if (createsLib(x, y, "X")) {
        continue;
      }
      const isAttack =
        (x > 0 &&
          board[x - 1][y] === "O" &&
          validLibMoves[x - 1][y] >= libsMin &&
          validLibMoves[x - 1][y] <= libsMax) ||
        (x < size - 1 &&
          board[x + 1][y] === "O" &&
          validLibMoves[x + 1][y] >= libsMin &&
          validLibMoves[x + 1][y] <= libsMax) ||
        (y > 0 &&
          board[x][y - 1] === "O" &&
          validLibMoves[x][y - 1] >= libsMin &&
          validLibMoves[x][y - 1] <= libsMax) ||
        (y < size - 1 &&
          board[x][y + 1] === "O" &&
          validLibMoves[x][y + 1] >= libsMin &&
          validLibMoves[x][y + 1] <= libsMax);

      const surround = getSurroundLibs(x, y, "X");
      const freeSpace = getFreeSpace(x, y);
      if (freeSpace < minFreeSpace) {
        continue;
      }
      if (!isAttack || surround < minSurround) {
        continue;
      }
      const chainAtk = getChainAttack(x, y);
      if (chainAtk < minChain) {
        continue;
      }

      let lowestLibs = 999;
      if (x > 0 && board[x - 1][y] === "O" && validLibMoves[x - 1][y] < lowestLibs) {
        lowestLibs = validLibMoves[x - 1][y];
      }
      if (x < size - 1 && board[x + 1][y] === "O" && validLibMoves[x + 1][y] < lowestLibs) {
        lowestLibs = validLibMoves[x + 1][y];
      }
      if (y > 0 && board[x][y - 1] === "O" && validLibMoves[x][y - 1] < lowestLibs) {
        lowestLibs = validLibMoves[x][y - 1];
      }
      if (y < size - 1 && board[x][y + 1] === "O" && validLibMoves[x][y + 1] < lowestLibs) {
        lowestLibs = validLibMoves[x][y + 1];
      }

      const enemyLibs = getSurroundLibSpread(x, y, "O");
      const startEyeValue = getEyeValue(x, y, "O");
      const eyeValue = startEyeValue > 1 ? startEyeValue : 1;
      const atk = (((enemyLibs * chainAtk) / eyeValue) * getHeatMap(x, y, "O")) / lowestLibs;
      if (atk > highestValue) {
        highestValue = atk;
        moveOptions.length = 0;
        moveOptions.push([x, y]);
      } else if (atk === highestValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: `Aggro Attack: ${libsMin}/${libsMax}  Surround: ${minSurround}`,
        }
      : null;
  }

  function getDefAttack(
    libsMin: number,
    libsMax: number,
    minSurround = 3,
    minChain = 1,
    minFreeSpace = 0,
  ): GoStrategyMove {
    const moveOptions: number[][] = [];
    const size = board[0].length;
    let highestValue = 0;
    const moves = getAllValidMoves(true);

    for (const [x, y] of moves) {
      if (createsLib(x, y, "X")) {
        continue;
      }
      const isAttack =
        (x > 0 &&
          board[x - 1][y] === "O" &&
          validLibMoves[x - 1][y] >= libsMin &&
          validLibMoves[x - 1][y] <= libsMax) ||
        (x < size - 1 &&
          board[x + 1][y] === "O" &&
          validLibMoves[x + 1][y] >= libsMin &&
          validLibMoves[x + 1][y] <= libsMax) ||
        (y > 0 &&
          board[x][y - 1] === "O" &&
          validLibMoves[x][y - 1] >= libsMin &&
          validLibMoves[x][y - 1] <= libsMax) ||
        (y < size - 1 &&
          board[x][y + 1] === "O" &&
          validLibMoves[x][y + 1] >= libsMin &&
          validLibMoves[x][y + 1] <= libsMax);

      const surround = getSurroundLibs(x, y, "X");
      const freeSpace = getFreeSpace(x, y);
      if (freeSpace < minFreeSpace) {
        continue;
      }
      if (!isAttack || surround < minSurround) {
        continue;
      }
      const chainAtk = getChainAttack(x, y);
      if (chainAtk < minChain) {
        continue;
      }

      let lowestLibs = 999;
      if (x > 0 && board[x - 1][y] === "O" && validLibMoves[x - 1][y] < lowestLibs) {
        lowestLibs = validLibMoves[x - 1][y];
      }
      if (x < size - 1 && board[x + 1][y] === "O" && validLibMoves[x + 1][y] < lowestLibs) {
        lowestLibs = validLibMoves[x + 1][y];
      }
      if (y > 0 && board[x][y - 1] === "O" && validLibMoves[x][y - 1] < lowestLibs) {
        lowestLibs = validLibMoves[x][y - 1];
      }
      if (y < size - 1 && board[x][y + 1] === "O" && validLibMoves[x][y + 1] < lowestLibs) {
        lowestLibs = validLibMoves[x][y + 1];
      }

      const friendlyLibs = getSurroundLibs(x, y, "X");
      const startEyeValue = getEyeValue(x, y, "O");
      const eyeValue = startEyeValue > 1 ? startEyeValue : 1;

      const atk =
        ((((friendlyLibs * chainAtk) / eyeValue) * getHeatMap(x, y, "X")) / lowestLibs) * (getEyeValue(x, y, "X") + 1);

      if (atk > highestValue) {
        highestValue = atk;
        moveOptions.length = 0;
        moveOptions.push([x, y]);
      } else if (atk === highestValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: `Defensive Attack: ${libsMin}/${libsMax}  Surround: ${minSurround}`,
        }
      : null;
  }

  function attackGrowDragon(requiredEyes: number, killLib = false): GoStrategyMove {
    const moveOptions: number[][] = [];
    let highestValue = 0;
    const moves = getAllValidMoves(true);

    for (const [x, y] of moves) {
      if (contested[x][y] !== "?" || createsLib(x, y, "X")) {
        continue;
      }
      const surround = getSurroundEnemiesFull(x, y);
      const myLibs = getSurroundLibs(x, y, "X");
      if (surround < 1 || myLibs < 3) {
        continue;
      }
      const enemyLibs = getSurroundLibs(x, y, "O");
      if (enemyLibs === 1 && !killLib) {
        continue;
      }
      const enemyChains = getChainAttackFull(x, y);
      const myEyes = getEyeValueFull(x, y, "X");
      if (myEyes < requiredEyes) {
        continue;
      }
      const result = enemyLibs * enemyChains;

      if (result > highestValue) {
        highestValue = result;
        moveOptions.length = 0;
        moveOptions.push([x, y]);
      } else if (result === highestValue) {
        moveOptions.push([x, y]);
      }
    }

    const randomIndex = Math.floor(Math.random() * moveOptions.length);
    return moveOptions[randomIndex]
      ? {
          coords: moveOptions[randomIndex],
          msg: `Attack/Grow Dragon: ${requiredEyes}`,
        }
      : null;
  }

  function getDefPattern(): GoStrategyMove {
    const def: string[][] = [...def5];
    const moves = getAllValidMoves();

    for (const [x, y] of moves) {
      for (const pattern of def) {
        if (isPattern(x, y, pattern)) {
          const msg = ns.sprintf("Def Pattern: %s\n%s\n%s", pattern.length, pattern.join("\n"), "---------------");
          return { coords: [x, y], msg };
        }
      }
    }
    return null;
  }

  function disruptEyes(): GoStrategyMove {
    const disrupt: string[][] = [...disrupt4, ...disrupt5];
    const moves = getAllValidMoves();

    for (const [x, y] of moves) {
      for (const pattern of disrupt) {
        if (isPattern(x, y, pattern)) {
          const msg = ns.sprintf("Eye Disruption: %s\n%s\n%s", pattern.length, pattern.join("\n"), "---------------");
          return { coords: [x, y], msg };
        }
      }
    }
    return null;
  }

  async function movePiece(attack: GoStrategyMove): Promise<GoMoveResult | false> {
    if (!attack || attack.coords.length < 2) {
      return false;
    }
    const [x, y] = attack.coords;
    if (x === undefined || y === undefined) {
      return false;
    }
    const mid = performance.now();
    ns.printf("%s", attack.msg);
    const results = await go_makeMove(x, y);
    const END = performance.now();
    if (logtime) {
      ns.printf("Time: Me: %s  Them: %s", formatTime(ns, mid - START, true), formatTime(ns, END - mid, true));
    }
    START = performance.now();
    return results;
  }

  async function moveSnakeEyes(attack: GoStrategyMove): Promise<GoMoveResult | false> {
    if (!attack || attack.coords.length < 4 || !cheats) {
      return false;
    }
    const [s1x, s1y, s2x, s2y] = attack.coords;
    if (s1x === undefined || s1y === undefined || s2x === undefined || s2y === undefined) {
      return false;
    }
    const chance = await go_cheat_getCheatSuccessChance();
    if (chance < cheatChanceThreshold) {
      return false;
    }
    try {
      const mid = performance.now();
      const results = await go_cheat_playTwoMoves(s1x, s1y, s2x, s2y);
      ns.printf("%s  Chance: %.2f%%  Result: %s", attack.msg, chance * 100, results.type);
      const END = performance.now();
      if (logtime) {
        ns.printf("Time: Me: %s  Them: %s", formatTime(ns, mid - START, true), formatTime(ns, END - mid, true));
      }
      START = performance.now();
      return results;
    } catch {
      return false;
    }
  }

  function getAllValidMoves(notMine = false): number[][] {
    if (currentValidMovesTurn === turn) {
      return notMine ? currentValidContestedMoves : currentValidMoves;
    }
    let moves: number[][] = [];
    let contestedMoves: number[][] = [];

    for (let x = 0; x < board[0].length; x++) {
      for (let y = 0; y < board[0].length; y++) {
        if (validMove[x][y]) {
          if (["O", "?"].includes(contested[x][y])) {
            contestedMoves.push([x, y]);
          }
          moves.push([x, y]);
        }
      }
    }

    moves = moves.sort(() => Math.random() - Math.random());
    contestedMoves = contestedMoves.sort(() => Math.random() - Math.random());
    currentValidMoves = moves;
    currentValidContestedMoves = contestedMoves;
    currentValidMovesTurn = turn;
    return notMine ? currentValidContestedMoves : currentValidMoves;
  }

  function createsLib(x: number, y: number, player: "X" | "O"): boolean {
    const size = board[0].length;

    if (x > 0 && board[x - 1][y] === player && validLibMoves[x - 1][y] > 2) {
      return false;
    }
    if (x < size - 1 && board[x + 1][y] === player && validLibMoves[x + 1][y] > 2) {
      return false;
    }
    if (y > 0 && board[x][y - 1] === player && validLibMoves[x][y - 1] > 2) {
      return false;
    }
    if (y < size - 1 && board[x][y + 1] === player && validLibMoves[x][y + 1] > 2) {
      return false;
    }

    if (x > 0 && board[x - 1][y] === player && validLibMoves[x - 1][y] === 2) {
      return true;
    }
    if (x < size - 1 && board[x + 1][y] === player && validLibMoves[x + 1][y] === 2) {
      return true;
    }
    if (y > 0 && board[x][y - 1] === player && validLibMoves[x][y - 1] === 2) {
      return true;
    }
    if (y < size - 1 && board[x][y + 1] === player && validLibMoves[x][y + 1] === 2) {
      return true;
    }

    return false;
  }

  function getOpeningMove(): GoStrategyMove {
    const size = board[0].length;
    switch (size) {
      case 13:
        if (getSurroundSpace(2, 2) === 4 && validMove[2][2]) {
          return { coords: [2, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(2, 10) === 4 && validMove[2][10]) {
          return { coords: [2, 10], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(10, 10) === 4 && validMove[10][10]) {
          return { coords: [10, 10], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(10, 2) === 4 && validMove[10][2]) {
          return { coords: [10, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 3) === 4 && validMove[3][3]) {
          return { coords: [3, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 9) === 4 && validMove[3][9]) {
          return { coords: [3, 9], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(9, 9) === 4 && validMove[9][9]) {
          return { coords: [9, 9], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(9, 3) === 4 && validMove[9][3]) {
          return { coords: [9, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 4) === 4 && validMove[4][4]) {
          return { coords: [4, 4], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 8) === 4 && validMove[4][8]) {
          return { coords: [4, 8], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(8, 8) === 4 && validMove[8][8]) {
          return { coords: [8, 8], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(8, 4) === 4 && validMove[8][4]) {
          return { coords: [8, 4], msg: `Opening Move: ${turn}` };
        }
        return getRandomStrat();
      case 9:
        if (getSurroundSpace(2, 2) === 4 && validMove[2][2]) {
          return { coords: [2, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(2, 6) === 4 && validMove[2][6]) {
          return { coords: [2, 6], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(6, 6) === 4 && validMove[6][6]) {
          return { coords: [6, 6], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(6, 2) === 4 && validMove[6][2]) {
          return { coords: [6, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 3) === 4 && validMove[3][3]) {
          return { coords: [3, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 5) === 4 && validMove[3][5]) {
          return { coords: [3, 5], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(5, 5) === 4 && validMove[5][5]) {
          return { coords: [5, 5], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(5, 3) === 4 && validMove[5][3]) {
          return { coords: [5, 3], msg: `Opening Move: ${turn}` };
        }
        return getRandomStrat();
      case 7:
        if (getSurroundSpace(2, 2) === 4 && validMove[2][2]) {
          return { coords: [2, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(2, 4) === 4 && validMove[2][4]) {
          return { coords: [2, 4], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 4) === 4 && validMove[4][4]) {
          return { coords: [4, 4], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 2) === 4 && validMove[4][2]) {
          return { coords: [4, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 3) === 4 && validMove[3][3]) {
          return { coords: [3, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(1, 1) === 4 && validMove[1][1]) {
          return { coords: [1, 1], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(5, 1) === 4 && validMove[5][1]) {
          return { coords: [5, 1], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(5, 5) === 4 && validMove[5][5]) {
          return { coords: [5, 5], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(1, 5) === 4 && validMove[1][5]) {
          return { coords: [1, 5], msg: `Opening Move: ${turn}` };
        }
        return getRandomStrat();
      case 5:
        if (getSurroundSpace(2, 2) === 4 && validMove[2][2]) {
          return { coords: [2, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 3) === 4 && validMove[3][3]) {
          return { coords: [3, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 1) === 4 && validMove[3][1]) {
          return { coords: [3, 1], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(1, 3) === 4 && validMove[1][3]) {
          return { coords: [1, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(1, 1) === 4 && validMove[1][1]) {
          return { coords: [1, 1], msg: `Opening Move: ${turn}` };
        }
        return getRandomStrat();
      case 19:
        if (getSurroundSpace(9, 9) === 4 && validMove[9][9]) {
          return { coords: [9, 9], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(2, 2) === 4 && validMove[2][2]) {
          return { coords: [2, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(16, 2) === 4 && validMove[16][2]) {
          return { coords: [16, 2], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(2, 16) === 4 && validMove[2][16]) {
          return { coords: [2, 16], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(16, 16) === 4 && validMove[16][16]) {
          return { coords: [16, 16], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 3) === 4 && validMove[3][3]) {
          return { coords: [3, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(3, 15) === 4 && validMove[3][15]) {
          return { coords: [3, 15], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(15, 15) === 4 && validMove[15][15]) {
          return { coords: [15, 15], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(15, 3) === 4 && validMove[15][3]) {
          return { coords: [15, 3], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 4) === 4 && validMove[4][4]) {
          return { coords: [4, 4], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(4, 14) === 4 && validMove[4][14]) {
          return { coords: [4, 14], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(14, 14) === 4 && validMove[14][14]) {
          return { coords: [14, 14], msg: `Opening Move: ${turn}` };
        }
        if (getSurroundSpace(14, 4) === 4 && validMove[14][4]) {
          return { coords: [14, 4], msg: `Opening Move: ${turn}` };
        }
        return getRandomStrat();
      default:
        return getRandomStrat();
    }
  }
}
