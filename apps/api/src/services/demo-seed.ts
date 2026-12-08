import type { GameOutcome, TimeClass } from "@zugzwang/contracts";
import { extractOpeningName, INITIAL_FEN, parseGamePgn } from "@zugzwang/domain";
import type { UpsertGameRecord, ZugzwangDatabase } from "../db/database";
import type { AnalysisService } from "./analysis-service";

interface DemoFixtureSpec {
  suffix: string;
  endTimeOffsetSec: number;
  timeClass: TimeClass;
  timeControl: string;
  ownerColor: "w" | "b";
  ownerRating: number;
  opponentUsername: string;
  opponentRating: number;
  outcome: GameOutcome;
  termination: string;
  openingName: string;
  eco: string;
  pgn: string;
}

const DEMO_FIXTURES: DemoFixtureSpec[] = [
  {
    suffix: "italian-01",
    endTimeOffsetSec: 600,
    timeClass: "blitz",
    timeControl: "180+0",
    ownerColor: "w",
    ownerRating: 1540,
    opponentUsername: "TacticalBot",
    opponentRating: 1565,
    outcome: "loss",
    termination: "timeout",
    openingName: "Italian Game: Two Knights Defense",
    eco: "C57",
    pgn: `[Event "Rated Blitz game"]
[Site "https://www.chess.com/game/live/100001"]
[Date "2026.12.07"]
[White "solo254mon"]
[Black "TacticalBot"]
[Result "0-1"]
[WhiteElo "1540"]
[BlackElo "1565"]
[TimeControl "180+0"]
[ECO "C57"]
[Opening "Italian Game: Two Knights Defense"]
[Termination "TacticalBot won on time"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... e5 { [%eval 0.22] [%clk 0:03:00] }
2. Nf3 { [%eval 0.28] [%clk 0:02:58] } 2... Nc6 { [%eval 0.24] [%clk 0:02:58] }
3. Bc4 { [%eval 0.21] [%clk 0:02:55] } 3... Nf6 { [%eval 0.18] [%clk 0:02:54] }
4. Ng5 { [%eval 0.15] [%clk 0:02:50] } 4... d5 { [%eval 0.12] [%clk 0:02:50] }
5. exd5 { [%eval 0.24] [%clk 0:02:47] } 5... Na5 { [%eval 0.20] [%clk 0:02:46] }
6. Bb5+ { [%eval 0.22] [%clk 0:02:41] } 6... c6 { [%eval 0.25] [%clk 0:02:43] }
7. dxc6 { [%eval 0.20] [%clk 0:02:38] } 7... bxc6 { [%eval 0.18] [%clk 0:02:41] }
8. Qf3 { [%eval -0.45] [%clk 0:02:36] } 8... cxb5 { [%eval -0.38] [%clk 0:02:30] }
9. Qxa8 { [%eval -0.35] [%clk 0:02:34] } 9... Qc7 { [%eval -0.25] [%clk 0:02:25] }
10. Qf3 { [%eval -0.30] [%clk 0:02:10] } 10... Bb7 { [%eval -0.32] [%clk 0:02:18] }
11. Qg3 { [%eval -0.95] [%clk 0:01:22] } 11... h6 { [%eval -0.90] [%clk 0:02:12] }
12. Nf3 { [%eval -1.10] [%clk 0:00:54] } 12... Bd6 { [%eval -1.05] [%clk 0:02:05] }
13. Qxg7 { [%eval -3.85] [%clk 0:00:15] } 13... Rg8 { [%eval -3.80] [%clk 0:01:58] }
14. Qxh6 { [%eval -5.40] [%clk 0:00:12] } 14... Bxf3 { [%eval -5.35] [%clk 0:01:52] }
15. gxf3 { [%eval -5.60] [%clk 0:00:09] } 15... Rg6 { [%eval -5.50] [%clk 0:01:47] } 0-1`,
  },
  {
    suffix: "italian-02",
    endTimeOffsetSec: 1800,
    timeClass: "blitz",
    timeControl: "180+0",
    ownerColor: "w",
    ownerRating: 1548,
    opponentUsername: "ViennaClub",
    opponentRating: 1520,
    outcome: "loss",
    termination: "checkmated",
    openingName: "Italian Game",
    eco: "C50",
    pgn: `[Event "Rated Blitz game"]
[Site "https://www.chess.com/game/live/100002"]
[Date "2026.12.06"]
[White "solo254mon"]
[Black "ViennaClub"]
[Result "0-1"]
[WhiteElo "1548"]
[BlackElo "1520"]
[TimeControl "180+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "ViennaClub won by checkmate"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... e5 { [%eval 0.20] [%clk 0:03:00] }
2. Nf3 { [%eval 0.24] [%clk 0:02:58] } 2... Nc6 { [%eval 0.22] [%clk 0:02:57] }
3. Bc4 { [%eval 0.22] [%clk 0:02:55] } 3... Bc5 { [%eval 0.20] [%clk 0:02:54] }
4. d3 { [%eval 0.18] [%clk 0:02:50] } 4... Nf6 { [%eval 0.16] [%clk 0:02:50] }
5. c3 { [%eval 0.15] [%clk 0:02:46] } 5... d6 { [%eval 0.14] [%clk 0:02:45] }
6. b4 { [%eval 0.08] [%clk 0:02:40] } 6... Bb6 { [%eval 0.10] [%clk 0:02:40] }
7. Qb3 { [%eval 0.05] [%clk 0:02:35] } 7... O-O { [%eval 0.10] [%clk 0:02:36] }
8. Bg5 { [%eval 0.00] [%clk 0:02:29] } 8... h6 { [%eval 0.05] [%clk 0:02:30] }
9. Bh4 { [%eval -0.05] [%clk 0:02:24] } 9... g5 { [%eval 0.00] [%clk 0:02:20] }
10. Bg3 { [%eval -0.10] [%clk 0:02:18] } 10... Nh5 { [%eval -0.05] [%clk 0:02:15] }
11. Nbd2 { [%eval -0.15] [%clk 0:01:40] } 11... Qf6 { [%eval -0.10] [%clk 0:02:05] }
12. h4 { [%eval -2.90] [%clk 0:00:15] } 12... Nxg3 { [%eval -2.85] [%clk 0:01:55] }
13. fxg3 { [%eval -3.10] [%clk 0:00:12] } 13... g4 { [%eval -3.05] [%clk 0:01:49] } 0-1`,
  },
  {
    suffix: "italian-03",
    endTimeOffsetSec: 3600,
    timeClass: "blitz",
    timeControl: "180+0",
    ownerColor: "w",
    ownerRating: 1555,
    opponentUsername: "KnightHop",
    opponentRating: 1510,
    outcome: "win",
    termination: "resigned",
    openingName: "Italian Game",
    eco: "C50",
    pgn: `[Event "Rated Blitz game"]
[Site "https://www.chess.com/game/live/100003"]
[Date "2026.12.06"]
[White "solo254mon"]
[Black "KnightHop"]
[Result "1-0"]
[WhiteElo "1555"]
[BlackElo "1510"]
[TimeControl "180+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "solo254mon won by resignation"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... e5 { [%eval 0.22] [%clk 0:03:00] }
2. Nf3 { [%eval 0.28] [%clk 0:02:58] } 2... Nc6 { [%eval 0.24] [%clk 0:02:57] }
3. Bc4 { [%eval 0.22] [%clk 0:02:55] } 3... Bc5 { [%eval 0.20] [%clk 0:02:53] }
4. c3 { [%eval 0.18] [%clk 0:02:50] } 4... Nf6 { [%eval 0.15] [%clk 0:02:49] }
5. d4 { [%eval 0.22] [%clk 0:02:44] } 5... exd4 { [%eval 0.24] [%clk 0:02:42] }
6. cxd4 { [%eval 0.30] [%clk 0:02:40] } 6... Bb4+ { [%eval 0.28] [%clk 0:02:38] }
7. Bd2 { [%eval 0.35] [%clk 0:02:36] } 7... Nxe4 { [%eval 0.45] [%clk 0:02:33] }
8. Bxb4 { [%eval 0.50] [%clk 0:02:32] } 8... Nxb4 { [%eval 0.55] [%clk 0:02:29] }
9. Bxf7+ { [%eval 0.70] [%clk 0:02:26] } 9... Kxf7 { [%eval 0.65] [%clk 0:02:25] }
10. Qb3+ { [%eval 1.40] [%clk 0:02:22] } 10... d5 { [%eval 1.35] [%clk 0:02:19] }
11. Qxb4 { [%eval 2.10] [%clk 0:02:18] } 11... Qd6 { [%eval 2.30] [%clk 0:02:10] }
12. Qxd6 { [%eval 2.40] [%clk 0:02:12] } 12... Nxd6 { [%eval 2.35] [%clk 0:02:04] } 1-0`,
  },
  {
    suffix: "italian-04",
    endTimeOffsetSec: 7200,
    timeClass: "rapid",
    timeControl: "600+0",
    ownerColor: "w",
    ownerRating: 1580,
    opponentUsername: "SolidCastle",
    opponentRating: 1590,
    outcome: "win",
    termination: "checkmated",
    openingName: "Italian Game",
    eco: "C50",
    pgn: `[Event "Rated Rapid game"]
[Site "https://www.chess.com/game/live/100004"]
[Date "2026.12.05"]
[White "solo254mon"]
[Black "SolidCastle"]
[Result "1-0"]
[WhiteElo "1580"]
[BlackElo "1590"]
[TimeControl "600+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "solo254mon won by checkmate"]

1. e4 { [%eval 0.25] [%clk 0:10:00] } 1... e5 { [%eval 0.22] [%clk 0:10:00] }
2. Nf3 { [%eval 0.28] [%clk 0:09:56] } 2... Nc6 { [%eval 0.24] [%clk 0:09:55] }
3. Bc4 { [%eval 0.22] [%clk 0:09:51] } 3... Bc5 { [%eval 0.20] [%clk 0:09:49] }
4. d3 { [%eval 0.18] [%clk 0:09:44] } 4... d6 { [%eval 0.16] [%clk 0:09:42] }
5. c3 { [%eval 0.15] [%clk 0:09:38] } 5... Nf6 { [%eval 0.15] [%clk 0:09:36] }
6. Bb3 { [%eval 0.14] [%clk 0:09:30] } 6... a6 { [%eval 0.20] [%clk 0:09:27] }
7. Nbd2 { [%eval 0.22] [%clk 0:09:20] } 7... O-O { [%eval 0.24] [%clk 0:09:18] }
8. h3 { [%eval 0.25] [%clk 0:09:10] } 8... Ba7 { [%eval 0.28] [%clk 0:09:05] }
9. Nf1 { [%eval 0.32] [%clk 0:08:55] } 9... Be6 { [%eval 0.35] [%clk 0:08:50] }
10. Bc2 { [%eval 0.38] [%clk 0:08:40] } 10... Qd7 { [%eval 0.42] [%clk 0:08:30] }
11. Ng3 { [%eval 0.45] [%clk 0:08:20] } 11... d5 { [%eval 0.50] [%clk 0:08:15] }
12. Qe2 { [%eval 0.55] [%clk 0:08:05] } 12... Rad8 { [%eval 0.60] [%clk 0:07:55] }
13. Nh4 { [%eval 0.85] [%clk 0:07:50] } 13... g6 { [%eval 1.20] [%clk 0:07:40] }
14. Qf3 { [%eval 1.45] [%clk 0:07:35] } 14... Kg7 { [%eval 2.10] [%clk 0:07:20] } 1-0`,
  },
  {
    suffix: "italian-05",
    endTimeOffsetSec: 10800,
    timeClass: "rapid",
    timeControl: "600+0",
    ownerColor: "w",
    ownerRating: 1572,
    opponentUsername: "CenterGrip",
    opponentRating: 1585,
    outcome: "loss",
    termination: "resigned",
    openingName: "Italian Game",
    eco: "C50",
    pgn: `[Event "Rated Rapid game"]
[Site "https://www.chess.com/game/live/100005"]
[Date "2026.12.04"]
[White "solo254mon"]
[Black "CenterGrip"]
[Result "0-1"]
[WhiteElo "1572"]
[BlackElo "1585"]
[TimeControl "600+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "CenterGrip won by resignation"]

1. e4 { [%eval 0.25] [%clk 0:10:00] } 1... e5 { [%eval 0.22] [%clk 0:10:00] }
2. Nf3 { [%eval 0.28] [%clk 0:09:56] } 2... Nc6 { [%eval 0.24] [%clk 0:09:55] }
3. Bc4 { [%eval 0.22] [%clk 0:09:51] } 3... Bc5 { [%eval 0.20] [%clk 0:09:50] }
4. d3 { [%eval 0.18] [%clk 0:09:44] } 4... Nf6 { [%eval 0.16] [%clk 0:09:40] }
5. Bg5 { [%eval 0.12] [%clk 0:09:38] } 5... h6 { [%eval 0.14] [%clk 0:09:34] }
6. Bh4 { [%eval 0.10] [%clk 0:09:30] } 6... d6 { [%eval 0.12] [%clk 0:09:28] }
7. Nc3 { [%eval 0.08] [%clk 0:09:22] } 7... g5 { [%eval 0.12] [%clk 0:09:20] }
8. Bg3 { [%eval 0.04] [%clk 0:09:15] } 8... Bg4 { [%eval -0.02] [%clk 0:09:12] }
9. Qd2 { [%eval -0.25] [%clk 0:09:05] } 9... Bxf3 { [%eval -0.22] [%clk 0:09:04] }
10. gxf3 { [%eval -0.28] [%clk 0:08:58] } 10... Nd4 { [%eval -0.35] [%clk 0:08:55] }
11. Qd1 { [%eval -0.45] [%clk 0:08:40] } 11... c6 { [%eval -0.40] [%clk 0:08:42] }
12. h4 { [%eval -1.80] [%clk 0:07:30] } 12... Nh5 { [%eval -1.75] [%clk 0:08:30] }
13. hxg5 { [%eval -3.60] [%clk 0:00:50] } 13... Qxg5 { [%eval -3.55] [%clk 0:08:20] } 0-1`,
  },
  {
    suffix: "italian-06",
    endTimeOffsetSec: 14400,
    timeClass: "blitz",
    timeControl: "180+0",
    ownerColor: "w",
    ownerRating: 1550,
    opponentUsername: "TempoShark",
    opponentRating: 1558,
    outcome: "draw",
    termination: "agreed",
    openingName: "Italian Game",
    eco: "C50",
    pgn: `[Event "Rated Blitz game"]
[Site "https://www.chess.com/game/live/100006"]
[Date "2026.12.03"]
[White "solo254mon"]
[Black "TempoShark"]
[Result "1/2-1/2"]
[WhiteElo "1550"]
[BlackElo "1558"]
[TimeControl "180+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "Game drawn by agreement"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... e5 { [%eval 0.22] [%clk 0:03:00] }
2. Nf3 { [%eval 0.28] [%clk 0:02:58] } 2... Nc6 { [%eval 0.24] [%clk 0:02:58] }
3. Bc4 { [%eval 0.22] [%clk 0:02:55] } 3... Bc5 { [%eval 0.20] [%clk 0:02:55] }
4. c3 { [%eval 0.18] [%clk 0:02:50] } 4... Nf6 { [%eval 0.18] [%clk 0:02:49] }
5. d3 { [%eval 0.16] [%clk 0:02:46] } 5... d6 { [%eval 0.14] [%clk 0:02:45] }
6. O-O { [%eval 0.15] [%clk 0:02:42] } 6... O-O { [%eval 0.12] [%clk 0:02:40] } 1/2-1/2`,
  },
  {
    suffix: "sicilian-01",
    endTimeOffsetSec: 18000,
    timeClass: "blitz",
    timeControl: "180+0",
    ownerColor: "b",
    ownerRating: 1525,
    opponentUsername: "FlankMaster",
    opponentRating: 1545,
    outcome: "loss",
    termination: "resigned",
    openingName: "Sicilian Defense",
    eco: "B20",
    pgn: `[Event "Rated Blitz game"]
[Site "https://www.chess.com/game/live/100007"]
[Date "2026.12.02"]
[White "FlankMaster"]
[Black "solo254mon"]
[Result "1-0"]
[WhiteElo "1545"]
[BlackElo "1525"]
[TimeControl "180+0"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[Termination "FlankMaster won by resignation"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... c5 { [%eval 0.24] [%clk 0:03:00] }
2. Nf3 { [%eval 0.26] [%clk 0:02:58] } 2... Nc6 { [%eval 0.25] [%clk 0:02:57] }
3. d4 { [%eval 0.28] [%clk 0:02:55] } 3... cxd4 { [%eval 0.25] [%clk 0:02:55] }
4. Nxd4 { [%eval 0.30] [%clk 0:02:53] } 4... Nf6 { [%eval 0.28] [%clk 0:02:50] }
5. Nc3 { [%eval 0.30] [%clk 0:02:50] } 5... e5 { [%eval 0.35] [%clk 0:02:45] }
6. Ndb5 { [%eval 0.45] [%clk 0:02:44] } 6... d6 { [%eval 0.40] [%clk 0:02:40] }
7. Bg5 { [%eval 0.45] [%clk 0:02:40] } 7... a6 { [%eval 0.42] [%clk 0:02:35] }
8. Na3 { [%eval 0.40] [%clk 0:02:36] } 8... b5 { [%eval 0.45] [%clk 0:02:30] }
9. Nd5 { [%eval 0.50] [%clk 0:02:30] } 9... Be7 { [%eval 0.55] [%clk 0:02:24] }
10. Bxf6 { [%eval 0.52] [%clk 0:02:25] } 10... Bxf6 { [%eval 0.50] [%clk 0:02:20] }
11. c3 { [%eval 0.52] [%clk 0:02:18] } 11... Qa5 { [%eval 1.95] [%clk 0:01:40] }
12. Nc2 { [%eval 1.90] [%clk 0:02:10] } 12... Qb6 { [%eval 3.90] [%clk 0:01:10] }
13. Nxb6 { [%eval 7.20] [%clk 0:02:06] } 13... Rb8 { [%eval 7.10] [%clk 0:01:02] } 1-0`,
  },
  {
    suffix: "sicilian-02",
    endTimeOffsetSec: 21600,
    timeClass: "bullet",
    timeControl: "60+0",
    ownerColor: "b",
    ownerRating: 1495,
    opponentUsername: "BlitzKrieg",
    opponentRating: 1515,
    outcome: "loss",
    termination: "resigned",
    openingName: "Sicilian Defense",
    eco: "B20",
    pgn: `[Event "Rated Bullet game"]
[Site "https://www.chess.com/game/live/100008"]
[Date "2026.12.01"]
[White "BlitzKrieg"]
[Black "solo254mon"]
[Result "1-0"]
[WhiteElo "1515"]
[BlackElo "1495"]
[TimeControl "60+0"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[Termination "BlitzKrieg won by resignation"]

1. e4 { [%eval 0.25] [%clk 0:01:00] } 1... c5 { [%eval 0.24] [%clk 0:01:00] }
2. Nf3 { [%eval 0.26] [%clk 0:00:59] } 2... d6 { [%eval 0.25] [%clk 0:00:58] }
3. d4 { [%eval 0.28] [%clk 0:00:58] } 3... cxd4 { [%eval 0.26] [%clk 0:00:56] }
4. Nxd4 { [%eval 0.30] [%clk 0:00:57] } 4... Nf6 { [%eval 0.28] [%clk 0:00:54] }
5. Nc3 { [%eval 0.30] [%clk 0:00:56] } 5... a6 { [%eval 0.28] [%clk 0:00:51] }
6. Be3 { [%eval 0.32] [%clk 0:00:55] } 6... e5 { [%eval 0.35] [%clk 0:00:48] }
7. Nb3 { [%eval 0.32] [%clk 0:00:54] } 7... Be6 { [%eval 0.30] [%clk 0:00:45] }
8. f3 { [%eval 0.34] [%clk 0:00:52] } 8... Be7 { [%eval 0.36] [%clk 0:00:42] }
9. Qd2 { [%eval 0.38] [%clk 0:00:50] } 9... O-O { [%eval 0.40] [%clk 0:00:38] }
10. O-O-O { [%eval 0.42] [%clk 0:00:48] } 10... Nbd7 { [%eval 0.45] [%clk 0:00:35] }
11. g4 { [%eval 0.48] [%clk 0:00:45] } 11... Qc7 { [%eval 0.65] [%clk 0:00:25] }
12. h4 { [%eval 0.70] [%clk 0:00:42] } 12... Qb6 { [%eval 4.20] [%clk 0:00:05] }
13. Bxb6 { [%eval 8.50] [%clk 0:00:40] } 13... Nxb6 { [%eval 8.40] [%clk 0:00:04] } 1-0`,
  },
  {
    suffix: "sicilian-03",
    endTimeOffsetSec: 25200,
    timeClass: "rapid",
    timeControl: "600+0",
    ownerColor: "b",
    ownerRating: 1582,
    opponentUsername: "PinWizard",
    opponentRating: 1560,
    outcome: "win",
    termination: "checkmated",
    openingName: "Sicilian Defense",
    eco: "B20",
    pgn: `[Event "Rated Rapid game"]
[Site "https://www.chess.com/game/live/100009"]
[Date "2026.11.30"]
[White "PinWizard"]
[Black "solo254mon"]
[Result "0-1"]
[WhiteElo "1560"]
[BlackElo "1582"]
[TimeControl "600+0"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[Termination "solo254mon won by checkmate"]

1. e4 { [%eval 0.25] [%clk 0:10:00] } 1... c5 { [%eval 0.24] [%clk 0:10:00] }
2. Nf3 { [%eval 0.26] [%clk 0:09:57] } 2... Nc6 { [%eval 0.24] [%clk 0:09:56] }
3. Bc4 { [%eval 0.15] [%clk 0:09:52] } 3... e6 { [%eval 0.10] [%clk 0:09:51] }
4. d4 { [%eval 0.12] [%clk 0:09:46] } 4... cxd4 { [%eval 0.10] [%clk 0:09:47] }
5. Nxd4 { [%eval 0.12] [%clk 0:09:40] } 5... Nf6 { [%eval 0.10] [%clk 0:09:42] }
6. Nc3 { [%eval 0.14] [%clk 0:09:35] } 6... Bb4 { [%eval 0.05] [%clk 0:09:36] }
7. O-O { [%eval 0.00] [%clk 0:09:28] } 7... Bxc3 { [%eval -0.15] [%clk 0:09:30] }
8. bxc3 { [%eval -0.20] [%clk 0:09:24] } 8... Nxe4 { [%eval -0.55] [%clk 0:09:25] }
9. Nxc6 { [%eval -0.60] [%clk 0:09:15] } 9... bxc6 { [%eval -0.65] [%clk 0:09:20] }
10. Qd4 { [%eval -0.65] [%clk 0:09:05] } 10... Nf6 { [%eval -0.70] [%clk 0:09:14] }
11. Qd6 { [%eval -0.45] [%clk 0:08:50] } 11... Qe7 { [%eval -0.75] [%clk 0:09:05] }
12. Ba3 { [%eval -0.80] [%clk 0:08:40] } 12... Qxd6 { [%eval -0.95] [%clk 0:08:58] } 0-1`,
  },
  {
    suffix: "sicilian-04",
    endTimeOffsetSec: 28800,
    timeClass: "daily",
    timeControl: "1/259200",
    ownerColor: "b",
    ownerRating: 1610,
    opponentUsername: "DailyGrinder",
    opponentRating: 1595,
    outcome: "win",
    termination: "resigned",
    openingName: "Sicilian Defense",
    eco: "B20",
    pgn: `[Event "Daily Chess Match"]
[Site "https://www.chess.com/game/daily/100010"]
[Date "2026.11.28"]
[White "DailyGrinder"]
[Black "solo254mon"]
[Result "0-1"]
[WhiteElo "1595"]
[BlackElo "1610"]
[TimeControl "1/259200"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[Termination "solo254mon won by resignation"]

1. e4 { [%eval 0.25] } 1... c5 { [%eval 0.24] }
2. c3 { [%eval 0.15] } 2... d5 { [%eval 0.10] }
3. exd5 { [%eval 0.12] } 3... Qxd5 { [%eval 0.08] }
4. d4 { [%eval 0.12] } 4... Nf6 { [%eval 0.08] }
5. Nf3 { [%eval 0.10] } 5... e6 { [%eval 0.08] }
6. Be2 { [%eval 0.08] } 6... cxd4 { [%eval 0.05] }
7. cxd4 { [%eval 0.02] } 7... Bb4+ { [%eval 0.00] }
8. Nc3 { [%eval 0.02] } 8... O-O { [%eval 0.00] } 0-1`,
  },
];

export async function seedDemoArchiveForUser(
  db: ZugzwangDatabase,
  analysisService: AnalysisService,
  requestedUsername?: string | null
): Promise<{ seededGames: number; analyzedGames: number; username: string }> {
  const settings = db.getSettings();
  const username = (
    requestedUsername?.trim() ||
    settings.username ||
    "solo254mon"
  ).toLowerCase();

  db.updateSettings({
    username,
    profile: settings.profile ?? {
      username,
      name: "Solomon (Demo Archive)",
      avatar: null,
      url: `https://www.chess.com/member/${username}`,
      country: "KE",
      league: "Crystal",
      followers: 12,
      joined: 1640995200,
    },
  });

  const baseNow = Math.floor(Date.now() / 1000);
  const records: UpsertGameRecord[] = DEMO_FIXTURES.map((spec) => {
    const parsed = parseGamePgn(spec.pgn);
    return {
      id: `${username}_demo_${spec.suffix}`,
      username,
      chesscomUrl:
        parsed.headers.Site || `https://www.chess.com/game/live/${spec.suffix}`,
      pgn: spec.pgn,
      initialFen: parsed.initialFen || INITIAL_FEN,
      endTime: baseNow - spec.endTimeOffsetSec,
      timeClass: spec.timeClass,
      timeControl: spec.timeControl,
      rated: true,
      eco: spec.eco,
      openingName:
        spec.openingName || extractOpeningName(parsed.headers),
      ownerColor: spec.ownerColor,
      ownerRating: spec.ownerRating,
      opponentUsername: spec.opponentUsername,
      opponentRating: spec.opponentRating,
      outcome: spec.outcome,
      termination: spec.termination,
    };
  });

  const seededGames = db.upsertGames(records);
  const analyzedGames = await analysisService.analyzePendingSynchronously(
    username,
    { usePgnEvaluationsWhenPresent: true }
  );

  return { seededGames, analyzedGames, username };
}
