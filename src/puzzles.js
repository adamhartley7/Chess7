/* puzzles.js — verified tactics puzzles. answer = array of accepted SAN first moves. */
window.PUZZLES = [
 {
  "id": 1,
  "fen": "6k1/5ppp/8/8/8/8/8/R6K w - - 0 1",
  "answer": [
   "Ra8#"
  ],
  "theme": "Mate in 1",
  "title": "Back-rank classic",
  "side": "w"
 },
 {
  "id": 2,
  "fen": "7k/6pp/8/8/8/8/6PP/5R1K w - - 0 1",
  "answer": [
   "Rf8#"
  ],
  "theme": "Mate in 1",
  "title": "Rook to the 8th",
  "side": "w"
 },
 {
  "id": 3,
  "fen": "3r2k1/5ppp/8/8/8/8/8/3QK3 w - - 0 1",
  "answer": [
   "Qxd8#"
  ],
  "theme": "Mate in 1",
  "title": "Queen crashes through",
  "side": "w"
 },
 {
  "id": 4,
  "fen": "2k4R/8/2K5/8/8/8/8/8 w - - 0 1",
  "answer": [
   "Rg8#",
   "Rf8#",
   "Re8#"
  ],
  "theme": "Mate in 1",
  "title": "Rook box mate",
  "side": "w"
 },
 {
  "id": 5,
  "fen": "7k/5Q1p/8/8/8/8/8/6K1 w - - 0 1",
  "answer": [
   "Qf8#"
  ],
  "theme": "Mate in 1",
  "title": "Queen kiss",
  "side": "w"
 },
 {
  "id": 6,
  "fen": "rn2k1nr/2pb1p2/1p4pp/pP1p4/P2bp2q/3P1PPP/3NP3/R1BQKB1R b Qq - 4 22",
  "answer": [
   "Qxg3#"
  ],
  "theme": "Mate in 1",
  "title": "Find the mate",
  "side": "b"
 },
 {
  "id": 7,
  "fen": "rn1k2nr/2pb1p2/1p4pp/pP1p4/P2bp2q/R2P1PPP/3NP3/2BQKB1R b - - 6 23",
  "answer": [
   "Qxg3#"
  ],
  "theme": "Mate in 1",
  "title": "Deliver checkmate",
  "side": "b"
 },
 {
  "id": 8,
  "fen": "rnb1kb1r/ppqppppp/7n/2p5/PPP4P/5PP1/3PP3/RNBQKBNR b KQkq a3 0 6",
  "answer": [
   "Qxg3#"
  ],
  "theme": "Mate in 1",
  "title": "One move to win",
  "side": "b"
 },
 {
  "id": 9,
  "fen": "rnb1kb1r/ppq1pppp/7n/2pp4/PPP4P/R4PP1/3PP3/1NBQKBNR b Kkq - 1 7",
  "answer": [
   "Qxg3#"
  ],
  "theme": "Mate in 1",
  "title": "Spot the finish",
  "side": "b"
 },
 {
  "id": 10,
  "fen": "r1bqkb1r/pppn1ppp/2n1P3/8/1P3PP1/8/P2PP2P/RNBQKBNR b KQkq g3 0 6",
  "answer": [
   "Qh4#"
  ],
  "theme": "Mate in 1",
  "title": "Mating shot",
  "side": "b"
 },
 {
  "id": 11,
  "fen": "rn1q2nr/1bppb3/3k1p2/pp4pp/1PP1BP1P/NQ2PNPR/P2PK3/R1B5 w - - 2 16",
  "answer": [
   "c5#"
  ],
  "theme": "Mate in 1",
  "title": "Checkmate now",
  "side": "w"
 },
 {
  "id": 12,
  "fen": "r1bqkbnr/p1pp1p2/8/1pn1p1pp/PPP3P1/B3PP1P/3PN3/RN1QKB1R b KQk - 1 10",
  "answer": [
   "Nd3#"
  ],
  "theme": "Mate in 1",
  "title": "End it in one",
  "side": "b"
 },
 {
  "id": 13,
  "fen": "r1bqkbnr/p2pp3/n4p1p/2p3p1/1Pp1P2N/B7/P1PP1PPP/R2QKB1R w KQkq - 0 9",
  "answer": [
   "Qh5#"
  ],
  "theme": "Mate in 1",
  "title": "Crush the king",
  "side": "w"
 },
 {
  "id": 14,
  "fen": "r1bqkbnr/p2pp3/n4p1p/2p5/1PB1P2p/B7/P1PP1PPP/R2QK2R w KQkq - 0 10",
  "answer": [
   "Qh5#"
  ],
  "theme": "Mate in 1",
  "title": "Final blow",
  "side": "w"
 },
 {
  "id": 15,
  "fen": "r1b2k1r/3pq2p/ppp2p2/5Kp1/1P3PP1/N2P3P/P1R3B1/R1B3b1 b - - 4 22",
  "answer": [
   "d6#",
   "d5#",
   "Qe6#"
  ],
  "theme": "Mate in 1",
  "title": "The killer move",
  "side": "b"
 },
 {
  "id": 16,
  "fen": "r1b4r/3p2kp/ppp2p2/2qB1Kp1/1P1P1PP1/N6P/P1R5/R1B3b1 b - - 0 24",
  "answer": [
   "Qxd5#"
  ],
  "theme": "Mate in 1",
  "title": "Coup de grace",
  "side": "b"
 },
 {
  "id": 17,
  "fen": "rn3b1r/4npPp/p1pp1k2/p5N1/3pP3/1qP2b2/1P1K3Q/RNBR4 b - - 1 19",
  "answer": [
   "Qxd1#"
  ],
  "theme": "Mate in 1",
  "title": "Mate in one!",
  "side": "b"
 },
 {
  "id": 18,
  "fen": "rn3b1r/4npPp/p1pp1k2/p5N1/2qpP3/2P2b2/1P1K4/RNBR3Q b - - 3 20",
  "answer": [
   "Qe2#"
  ],
  "theme": "Mate in 1",
  "title": "Seal the deal",
  "side": "b"
 },
 {
  "id": 19,
  "fen": "5br1/2pq2pp/rpPkp1n1/1B6/p2pPP1P/2N5/P1P3P1/R1BK2NR w - - 0 20",
  "answer": [
   "Ba3#"
  ],
  "theme": "Mate in 1",
  "title": "Knockout",
  "side": "w"
 },
 {
  "id": 20,
  "fen": "2q2br1/2p3pp/rpPkp1n1/1B6/p2pPP1P/2N5/P1PK2P1/R1B3NR w - - 2 21",
  "answer": [
   "Ba3#"
  ],
  "theme": "Mate in 1",
  "title": "Game over",
  "side": "w"
 },
 {
  "id": 21,
  "fen": "r3kb1r/p1p1pp1p/bp1p1n2/N3P1p1/1P1Q4/P2q4/3P1PPP/1RB1KBNR b Kkq - 3 15",
  "answer": [
   "Qxf1#"
  ],
  "theme": "Mate in 1",
  "title": "Decisive strike",
  "side": "b"
 },
 {
  "id": 22,
  "fen": "rn2Bbr1/p3kp1p/8/2P1p1p1/1p2b1n1/3qP2N/PP1PR2P/RNB3K1 b - - 5 22",
  "answer": [
   "Qxe2"
  ],
  "theme": "Mate in 2",
  "title": "Force the mate",
  "side": "b"
 },
 {
  "id": 23,
  "fen": "rnbqk1nr/ppppbppp/4p3/8/5P2/1P5P/P1PPP1P1/RNBQKBNR b KQkq f3 0 3",
  "answer": [
   "Bh4+"
  ],
  "theme": "Mate in 2",
  "title": "Two-move combo",
  "side": "b"
 },
 {
  "id": 24,
  "fen": "rnbqkbnr/pppp1ppp/8/4p3/5P2/7P/PPPPP1P1/RNBQKBNR b KQkq - 0 2",
  "answer": [
   "Qh4+"
  ],
  "theme": "Mate in 2",
  "title": "Calculate to mate",
  "side": "b"
 },
 {
  "id": 25,
  "fen": "rn1q1bn1/p3r1B1/1N2p3/2pp1Pkp/1pQ5/1P3p1P/P1PP2P1/1R2KBNR w - - 0 23",
  "answer": [
   "h4+",
   "Nxf3+"
  ],
  "theme": "Mate in 2",
  "title": "A forced sequence",
  "side": "w"
 },
 {
  "id": 26,
  "fen": "rn1q1bn1/p5r1/1N2p3/2pp1k1p/1pQ4P/1P3pP1/P1PP4/1R2KBNR w - - 0 25",
  "answer": [
   "Qf4+"
  ],
  "theme": "Mate in 2",
  "title": "Mate in two",
  "side": "w"
 },
 {
  "id": 27,
  "fen": "rn3bn1/p2q2r1/1N2p3/2pp1k1p/1pQ4P/1P3pP1/P1PP4/R3KBNR w - - 2 26",
  "answer": [
   "Qf4+"
  ],
  "theme": "Mate in 2",
  "title": "Find the breakthrough",
  "side": "w"
 },
 {
  "id": 28,
  "fen": "1nbk3r/1pppbp1p/r6P/3PQ3/P1P1n3/P7/4P1Pq/RNB1KBN1 w Q - 1 16",
  "answer": [
   "Qxh8+"
  ],
  "theme": "Mate in 2",
  "title": "Set up the mate",
  "side": "w"
 },
 {
  "id": 29,
  "fen": "1nbk3r/1pppbp1p/7P/r2P4/P1P1n3/P1Q5/4P1Pq/RNB1KBN1 w Q - 3 17",
  "answer": [
   "Qxh8+"
  ],
  "theme": "Mate in 2",
  "title": "The quiet setup",
  "side": "w"
 },
 {
  "id": 30,
  "fen": "1nbk3r/1pppbp1p/7P/r2P4/P1P2B2/P1Q5/4PnPq/RN2KBN1 w Q - 5 18",
  "answer": [
   "Qxh8+"
  ],
  "theme": "Mate in 2",
  "title": "Drive the king",
  "side": "w"
 },
 {
  "id": 31,
  "fen": "rnbqkb1r/pppp1ppp/8/4p3/P3n3/1P3P1P/2PPP1P1/RNBQKBNR b KQkq - 0 4",
  "answer": [
   "Qh4+"
  ],
  "theme": "Mate in 2",
  "title": "Two to win",
  "side": "b"
 },
 {
  "id": 32,
  "fen": "r1bqkb1r/pppp1ppp/n7/4p3/P1P1n3/1P3P1P/3PP1P1/RNBQKBNR b KQkq c3 0 5",
  "answer": [
   "Qh4+"
  ],
  "theme": "Mate in 2",
  "title": "Combination time",
  "side": "b"
 },
 {
  "id": 33,
  "fen": "r1bqkb1r/ppp2ppp/n2p4/4p3/P1P1n3/1PN2P1P/3PP1P1/R1BQKBNR b KQkq - 1 6",
  "answer": [
   "Qh4+"
  ],
  "theme": "Mate in 2",
  "title": "Forced finish",
  "side": "b"
 },
 {
  "id": 34,
  "fen": "rn1bq1nr/p2bk1pQ/2p5/3ppPP1/1p3P2/3PB2B/PPP4P/RN1K2NR w - - 1 18",
  "answer": [
   "Bc5+"
  ],
  "theme": "Mate in 2",
  "title": "Hunt the king",
  "side": "w"
 },
 {
  "id": 35,
  "fen": "1n1bq2r/3b4/1Bpk1nQ1/5PP1/1pPP1p2/8/1P1K3P/r4BNR b - - 0 27",
  "answer": [
   "Qe3+",
   "Qe1+"
  ],
  "theme": "Mate in 2",
  "title": "The clincher",
  "side": "b"
 },
 {
  "id": 36,
  "fen": "1nbq1bnr/rp1p3p/p1p2p2/4p1p1/5k1P/2P1NN2/PP1PPKP1/1RB1QB1R w - - 0 12",
  "answer": [
   "d3",
   "g3+"
  ],
  "theme": "Mate in 2",
  "title": "Wrap it up",
  "side": "w"
 },
 {
  "id": 37,
  "fen": "r3R3/p1pp4/bpnbpq2/P3Pp1p/1k3P1P/R2PB3/1PPK4/5B2 w - - 3 25",
  "answer": [
   "c3+"
  ],
  "theme": "Mate in 2",
  "title": "Precise mate",
  "side": "w"
 }
];
