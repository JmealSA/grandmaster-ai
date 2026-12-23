import { Chess } from 'chess.js'
// Uppercase is White. Compact diagrams keep composed positions easy to audit.
export function diagram(s: string) {
  const board = new Chess()
  board.clear()
  for (const token of s.split(' '))
    board.put(
      { type: token[0].toLowerCase() as any, color: token[0] === token[0].toUpperCase() ? 'w' : 'b' },
      token.slice(1) as any,
    )
  return board.fen()
}
export function sequence(s: string) {
  const b = new Chess()
  if (s) b.loadPgn(s)
  return b
}
const content = `Piece movement|@|Nf3|A knight jumps two squares in one direction and one sideways. Bring the king’s knight toward the center.
Piece values|Kg1 kg8 Bc4 rd5 ph7|Bxd5+|A bishop is usually worth three pawns and a rook five. Take the more valuable piece with check.
Center control|@|e4|The four central squares give your pieces access to both wings. Occupy one with the king’s pawn and attack d5.
Development|@1. e4 e5 2. Nf3 Nc6|Bc4|Move a new piece toward the center. Put your bishop on the diagonal toward f7.
King safety|Kg1 Pf2 Pg2 Ph2 Ra1 kg8 ra8 pf7 pg7 ph7|h3|A king behind three pawns can be trapped. Give it an escape square on h2.
Castling|@1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5|O-O|When the king and rook have not moved and the king’s path is safe, move the king two squares toward the rook.
Threat identification|Kg1 Pf2 Pg2 Ph2 Rc1 kg8 re8 pf7 pg7 ph7|Kf1|Black threatens Re1 and a back-rank finish if the rook leaves c1. Bring the king closer to defend e1.
Checks, captures, threats|Kg1 kg8 Qh5 pf7 pg7 ph7 Re1|Re8#|Scan forcing moves first. Check on the eighth rank before considering pawn captures.
Forks|Kg1 ke8 ra8 Nb5|Nc7+|A knight can attack two pieces with one jump. Fork the rook and king.
Pins|Kg1 ke8 ne7 Re1 Bc4|Bb5+|The knight cannot move off the e-file without exposing the king. Add a check from the b-file.
Skewers|Kg1 ke5 qe7 Ra1|Re1+|Drive the king off the e-file so the queen behind it becomes a target.
Discovered attacks|Kg1 kh8 qa8 Ra1 Ba4|Bc6|Move the blocking bishop onto the long diagonal and uncover the rook against the queen.
Double attacks|Kg1 kg8 ra8 Qd3|Qd5+|Give a diagonal check from the fifth rank while attacking a8.
Discovered checks|Kg1 ke8 Re1 Be4 qa5|Bc6+|Clear the e-file with a bishop move that attacks a5 from the sixth rank.
Deflections|Kg1 kg8 rf8 qe7 Re1 Ba3 pf7 pg7 ph7|Bxe7|Deflect the rook guarding the back rank. Capture the queen with the bishop and calculate Re8 if the rook leaves.
Decoys|Kg1 kh8 rf8 pg7 ph7 Qe6 Nh6|Qg8+|Offer your queen on g8. The knight protects g8, so the rook must accept. The rook now blocks the king’s escape from Nf7 mate.
Overloaded defenders|Kg1 kg8 rf8 qa8 Ra1 Re1 pf7 pg7 ph7|Rxa8|The rook has back-rank duties. Capture the queen on the a-file and test what happens after the recapture.
Zwischenzug|Kg1 kg8 Qc2 Rd1 qd5 pf7 pg7 ph7|Qc8+|Before exchanging queens, insert a check on c8. Forcing moves can change the order of captures.
Removing the defender|Kg1 kh8 Nf5 Qg5 nf6 Re1|Re8+|Test the knight’s defensive duties. Check from e8 to pull it away from the queen’s path.
Clearance sacrifices|Kg1 kg8 Re1 Be6 pf7 pg7 ph7|Bxf7+|Offer the bishop with check to clear the e-file for the rook.
Back-rank mates|Kg1 kg8 Ra1 pf7 pg7 ph7|Ra8#|A wall of pawns prevents the king from escaping. Invade the last rank.
Smothered mates|Kg1 kh8 rg8 pg7 ph7 Nh6|Nf7#|The king’s own army blocks every flight square. Deliver a knight check.
Tactical combinations|Kg1 kh8 rf8 pg7 ph7 Qe6 Nh6|Qg8+|Force the rook onto g8 with a queen sacrifice. Then imagine a knight check on f7.
Pawn structures|@1. e4 e6 2. d4 d5 3. e5 c5|c3|A chain depends on its base. Protect d4 with a pawn and keep the center intact.
Weak squares|Kg1 kg8 Nc3 Pe4 pc4 pe5|Nd5|A hole is a square enemy pawns can no longer contest. Jump to d5 beyond the c-pawn’s reach.
Outposts|Kg1 kg8 Nc3 Pe4 pc5 pe5|Nd5|Occupy a protected square that neighboring enemy pawns cannot attack.
Open files|Kg1 kg8 Ra1 Pa2 pa7 pb7|Re1|Rooks thrive without pawns in the way. Take the open e-file.
Semi-open files|Kg1 kg8 Ra1 Pa2 pc7|Rc1|Aim the rook down a file with only an enemy pawn. Target c7.
Passed pawns|Kg1 kg8 Pc5 pf6|c6|No enemy pawn can stop this pawn from the front or diagonally. Advance it one step.
Doubled pawns|Kg1 kg8 Pc3 Pc4 pd5|cxd5|Two pawns on the same file cannot protect one another. Undouble with a capture.
Isolated pawns|Kg1 kg8 Pd4 Re1 pd6|Rd1|An isolated pawn has no pawn beside it. Put the rook behind d4 to support a future push.
Backward pawns|Kg1 kg8 Ra1 pd6 pc5 Pe4|Rd1|The d6 pawn cannot advance safely or receive pawn support. Attack it from behind the d-file.
Space advantage|@1. e4 e6 2. d4 d5|e5|Claim territory by advancing the e-pawn, restricting Black’s king knight.
Piece activity|Kg1 kg8 Na3 Pe4 pd6|Nc4|Bring the rim knight toward the center and attack d6.
Bishop pair|Kg1 kg8 Bc1 Bf1 Pd4 Pe4 pd5|exd5|Two bishops benefit from open lines. Use the e-pawn to open a diagonal.
Good and bad bishops|Kg1 kg8 Bc1 Pd2 Pe3 pc5|d4|Pawns fixed on a bishop’s color limit its scope. Free the c1 bishop with a two-square pawn push.
Prophylaxis|@1. e4 e5 2. Nf3 Nc6 3. Bc4 d6|h3|Anticipate the opponent’s idea. Stop a bishop pin on g4 with the h-pawn.
Piece coordination|Kg1 kg8 Ra1 Re3 pf7 pg7 ph7 re8|Rae1|Two rooks together can build pressure. Bring the a-rook behind its partner.
Exchange sacrifices|Kg1 kg8 Rc1 nc6 pb7 Pe4|Rxc6|Consider giving a rook for a knight to damage the pawns. After bxc6 count material and ask whether the compensation is sufficient.
Strategic planning|@1. e4 c5 2. Nf3 d6|d4|Plan a pawn break before arranging your pieces. Challenge c5 to open the d-file and develop with tempo.`
export const strategy = content.split('\n').map((s, i) => {
  const [name, pos, move, plan] = s.split('|')
  return {
    name,
    fen: pos.startsWith('@') ? sequence(pos.slice(1)).fen() : diagram(pos),
    move,
    plan,
    group: i < 8 ? 'Fundamentals' : i < 23 ? 'Tactics' : 'Positional chess',
  }
})
export const endings =
  `Queen vs king|Kf6 Qd4 kh8|Win|Use the queen to box in the king. Bring your own king close and leave a legal reply until mate.
Rook vs king|Ke5 Ra2 kh7|Win|Cut off a rank with the rook. Approach with the king and check when the kings face each other.
Two bishops vs king|Ke5 Be4 Bf4 kh8|Win|Place bishops side by side to form a barrier. Push the king to the edge with your king.
Bishop and knight vs king|Kf6 Bd5 Ne5 kh8|Win|Drive the king to a corner matching your bishop. Coordinate the knight with your king to shut escape squares.
King and pawn|Ke6 Pe4 ke8|Win|Occupy a key square two ranks ahead of your pawn. Keep the king in front.
Opposition|Kd6 Pe4 ke8|Win|Place the kings two squares apart and make the other king yield the path.
Pawn promotion|Kc6 Pb7 ke7|Win|Escort the pawn safely to the last rank. Consider underpromotion if a queen stalemates.
Lucena position|Kc8 Pc7 Rd1 ke7 ra2|Win|Build a bridge with the rook on the fourth rank. Use it to shelter your king from side checks.
Philidor position|Ke1 Rh3 ke4 pe5 ra2|Draw|Hold the third rank until the pawn advances, then give checks from behind.
Rook endgames|Kb6 Ra1 Pa6 kg7 rh2|Win|Support the passed pawn from behind. Use your king as a shield against checks.
Bishop endgames|Kc6 Bd5 Pa6 kg7|Win|Control the promotion route with the bishop and escort the outside passer.
Knight endgames|Kf6 Ne5 Pg6 kh8|Win|Calculate knight jumps that cover the queening square or force the king out.
Queen endgames|Kf6 Qd4 Pg6 kh8 qa7|Win|Look for forcing checks. A queen trade can simplify into a winning pawn race.
Zugzwang|Ke6 Pe5 ke8|Win|Use a spare pawn tempo so the defending king must leave a key square.
Drawing techniques|Ka1 kc3 pa3|Draw|Stay near the rook pawn’s promotion corner. Force a blockade or stalemate.`
    .split('\n')
    .map((s) => {
      const [name, pos, goal, plan] = s.split('|')
      return { name, fen: diagram(pos), goal, plan }
    })
export const masters = [
  {
    name: 'Morphy vs Duke Karl and Count Isouard · Paris 1858',
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
  },
  {
    name: 'Anderssen vs Kieseritzky · London 1851',
    pgn: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#',
  },
]
