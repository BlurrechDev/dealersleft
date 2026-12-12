// App shell: the home screen, rule options, the lobby, and the connection to a table
// (a Room running in this page for play against the computer, or one on the server for shared tables).
(function () {
  'use strict';
  const CT = window.CT, UI = window.CTUI;
  const { h, rich, button, plural } = UI;
  const GAMES = CT.room.GAMES;
  // Games played alone or as a race on the same deal: Solitaire, Pyramid and TriPeaks.
  const alonePatience = (id) => ['solitaire', 'freecell', 'spider'].includes(id) || !!(GAMES[id] && GAMES[id].patience);
  const root = document.getElementById('app');
  // Safari on a phone only shows a pressed (:active) colour when something listens for touches.
  document.addEventListener('touchstart', () => {}, { passive: true });

  // The games, in the order of the game list, with what is said about each (engine/guide.js).
  const GUIDE = CT.guide, GAME_LIST = GUIDE.GAMES;

  // Every rule a host can set. A field with `preset` switches a whole set of the others at once.
  const SCHEMA = {
    poker: [
      { key: 'style', label: 'Rules', preset: true, choices: [['holdem', "Texas Hold’em"], ['limit', "Limit Hold’em"], ['omaha', 'Pot-Limit Omaha'], ['omaha5', '5-Card Omaha'], ['omaha6', '6-Card Omaha'], ['shortdeck', 'Short-Deck'], ['omahahilo', 'Omaha Hi-Lo'], ['pineapple', 'Pineapple'], ['crazypineapple', 'Crazy Pineapple'], ['draw', 'Five-Card Draw'], ['stud', 'Seven-Card Stud'], ['razz', 'Razz']], old: { custom: 'Custom' },
        about: {
          holdem: 'Two cards each and five shared on the board: your best five of the seven. No-limit betting.',
          limit: 'Hold\u2019em with fixed bets: a small bet before the flop and on it, a big bet on the turn and the river.',
          omaha: 'Four cards each, and your hand is exactly two of them with three from the board. Pot-limit betting.',
          omaha5: 'Omaha with five cards each, still using exactly two of them.',
          omaha6: 'Omaha with six cards each, still using exactly two of them.',
          shortdeck: 'Hold\u2019em with the 2s to 5s taken out: 36 cards, and bigger hands.',
          omahahilo: 'Omaha with each pot split between the best hand and the lowest, eight or better.',
          pineapple: 'Hold\u2019em dealt three cards each: everyone throws one away before any betting.',
          crazypineapple: 'Hold\u2019em dealt three cards each: everyone throws one away after the betting on the flop.',
          draw: 'Five cards each and no board: a round of betting, a draw to swap some of them, and another round.',
          stud: 'Seven cards each, three face down and four face up, dealt over five rounds of betting. No board.',
          razz: 'Seven-card stud played for the lowest hand: Aces are low, and straights and flushes do not count.',
        } },
      // Poker without a shared board (engine/stud.js): these fields, and of the rest only those in
      // POKER_SHARED (fieldsFor), are theirs.
      { key: 'bet', label: 'Betting', stud: true, when: (o) => o.style === 'draw', choices: [['fixed', 'Fixed-Limit'], ['pot', 'Pot-Limit'], ['no', 'No-Limit']],
        hint: 'Fixed-limit: every bet and raise is one small bet before the draw and one big bet after it, with a bet and three raises at most in a round, and no limit to the raises once only two players are left to bet.' },
      { key: 'forced', label: 'Forced Bets', stud: true, when: (o) => o.style === 'draw', choices: [['blinds', 'Blinds'], ['ante', 'Antes']],
        hint: 'Blinds, as in a card room: the two players on the dealer’s left put in the small and big blinds. Antes, as at home: everyone puts in half a small bet, and the player on the dealer’s left speaks first, and after the draw whoever opened the betting.' },
      { key: 'drawMax', label: 'Cards You May Draw', stud: true, when: (o) => o.style === 'draw', choices: [['ace', 'Up to 3, or 4 Keeping an Ace'], [3, 'Up to 3'], [5, 'Up to 5']] },
      { key: 'sb', label: 'Stakes', stud: true, pairs: true, when: (o) => /^(draw|stud|razz)$/.test(o.style), choices: [[5, '10 / 20'], [10, '20 / 40'], [25, '50 / 100'], [50, '100 / 200']],
        hint: 'The small bet and the big bet. In Draw the blinds are half a small bet and a small bet. In Stud and Razz everyone antes a tenth of a small bet, and the bring-in is a quarter of one.' },
      { key: 'blindsUp', label: 'Stakes Double', stud: true, when: (o) => /^(draw|stud|razz)$/.test(o.style), choices: [[0, 'Never'], [8, 'Every 8 Hands'], [15, 'Every 15 Hands']],
        hint: 'With Buy Back In, the stakes stop doubling once the small bet is a quarter of the starting chips.' },
      { key: 'openPair', label: 'Open Pair on Fourth Street', stud: true, when: (o) => o.style === 'stud', choices: [['either', 'Small or Big Bets'], ['first', 'The First Bet Sets the Size'], ['off', 'Small Bets Only']],
        // What the choice made does, alone, so that it reads whole without opening.
        about: {
          either: 'A pair showing on fourth street: each bet or raise may be small or big, until a big one is made. As in Robert’s Rules.',
          first: 'A pair showing on fourth street: whoever bets first chooses small or big, and the raises go by the same.',
          off: 'A pair showing on fourth street changes nothing: the bets stay small until fifth street.',
        } },
      { key: 'hole', label: 'Hole Cards', choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']] },
      { key: 'discard', label: 'Throw One Card Away', choices: [['none', 'No'], ['deal', 'Before Any Betting'], ['preflop', 'Before the Flop'], ['flop', 'Before the Turn']], pairs: true, when: (o) => o.hole >= 3,
        hint: 'Each player still in throws away one of their hole cards, unseen, all at once. Before any betting is Pineapple. Before the flop comes after the first round of betting, as some tables play Pineapple. Before the turn comes after the betting on the flop: Crazy Pineapple.' },
      { key: 'exactlyTwo', label: 'Cards Used From Hand', choices: [[false, 'Any'], [true, 'Exactly Two']] },
      { key: 'limit', label: 'Betting', choices: [['no', 'No-Limit'], ['pot', 'Pot-Limit'], ['fixed', 'Fixed-Limit']] },
      { key: 'deck', label: 'Deck', choices: [['full', '52 Cards'], ['short', '36 Cards, Six and Up']] },
      { key: 'split', label: 'Pot', choices: [['hi', 'Best Hand Takes It'], ['hilo', 'Split High and Low, Eight or Better']], when: (o) => o.deck !== 'short',
        hint: 'Split: half of each pot to the best hand and half to the lowest, five different ranks no higher than an 8, Aces low; straights and flushes do not spoil a low. With no such low, the best hand takes it all.' },
      { key: 'ante', label: 'Ante', choices: [[0, 'None'], [1, 'Half a Big Blind'], [2, 'One Big Blind'], ['bb', 'Big Blind Antes for Everyone']], pairs: true,
        hint: 'Antes go in the pot before the cards are dealt and do not count towards a call. Big blind antes for everyone: the player in the big blind puts in one big blind more, for the whole table.' },
      { key: 'straddle', label: 'Straddle', choices: [['off', 'Off'], ['utg', 'Under the Gun, Every Hand']],
        hint: 'Under the gun: the player after the big blind puts in two big blinds before seeing their cards, and acts last before the flop. Not with two players, nor by a player it would put all-in.' },
      { key: 'bomb', label: 'Bomb Pots', choices: [[0, 'Never'], [10, 'Every 10 Hands'], ['orbit', 'Once Round the Table']],
        hint: 'In a bomb pot everyone puts in two big blinds, there are no blinds, and the cards go straight to the flop. Once round the table means once every time the deal has gone round everyone still in.' },
      { key: 'runout', label: 'All-In Before the River', choices: [['once', 'Run the Board Once'], ['twice', 'Run It Twice']],
        hint: 'Run it twice: when the betting is over before the river because players are all-in, the rest of the board is dealt twice, and half of each pot goes to the best hand on each board.' },
      { key: 'chips', label: 'Starting Chips', choices: [[500, '500'], [1000, '1,000'], [2000, '2,000'], [5000, '5,000']] },
      { key: 'rebuy', label: 'Running Out of Chips', choices: [['out', 'Out of the Game'], ['buy', 'Buy Back In']],
        hint: 'Buy back in: a player with no chips left is given the starting chips again, and nobody is knocked out. The game ends after the hands chosen below, and whoever is furthest ahead of all the chips they were given wins.' },
      { key: 'hands', label: 'Length', choices: [[30, '30 Hands'], [60, '60 Hands'], [100, '100 Hands']], when: (o) => o.rebuy === 'buy' },
      { key: 'sb', label: 'Blinds', pairs: true, choices: [[5, '5 / 10'], [10, '10 / 20'], [25, '25 / 50'], [50, '50 / 100']] },
      { key: 'blindsUp', label: 'Blinds Double', choices: [[0, 'Never'], [8, 'Every 8 Hands'], [15, 'Every 15 Hands']],
        hint: 'With Buy Back In, the blinds stop doubling once the big blind is a quarter of the starting chips.' },
      { key: 'guide', label: 'Poker Hands Guide', choices: [[true, 'Shown'], [false, 'Hidden']],
        hint: 'Shown: a button in the top bar (a fan of cards, a question mark on the front one) lists the poker hands, best to worst, with an example of each. Hidden: players go by what they know.' },
      { key: 'tellHand', label: 'Your Own Hand', choices: [[true, 'Named for You'], [false, 'Not Named']],
        hint: 'Named for you: the table says which poker hand you hold as it is made. Not named: you work it out yourself, as at a real table.' },
    ],
    hearts: [
      { key: 'style', label: 'Rules', preset: true, choices: [['american', 'American'], ['british', 'British (Black Maria)']], old: { custom: 'Custom' },
        about: {
          american: 'As most play it in America: the 2\u2663 leads, passing goes left, right, across and hold, hearts wait until broken, and you can shoot the moon.',
          british: 'Black Maria, as played in Britain: the dealer\u2019s left leads any card, passing is always to the right, hearts may be led at any time, and there is no moon.',
        } },
      { key: 'players', label: 'Players', choices: [[3, '3'], [4, '4'], [5, '5']],
        hint: 'With 3 the 2♦ is taken out, or the 2♣ where the dealer\u2019s left leads, and everyone has 17 cards. With 5 the 2♦ and the 2♣ are taken out, everyone has 10 cards, and the 3♣ leads in place of the 2♣.' },
      { key: 'firstLead', label: 'Opening Lead', choices: [['twoClubs', '2♣ Must Lead'], ['dealerLeft', 'Dealer’s Left Leads Any Card']] },
      { key: 'heartsLead', label: 'Leading Hearts', choices: [['broken', 'Only Once Broken'], ['queen', 'Once a Heart or the Q♠ Has Been Played'], ['anytime', 'At Any Time']],
        hint: 'Hearts are broken when one is played on a trick of another suit; some tables count the Q♠ as breaking them too. A player holding nothing but hearts may always lead one.' },
      { key: 'safeFirstTrick', label: 'First Trick', choices: [[true, 'No Penalty Cards'], [false, 'Anything Goes']],
        hint: 'No penalty cards: nobody may play a card worth points on the first trick (a heart, the Q♠, and the K♠ and A♠ where they count) unless they hold nothing else.' },
      { key: 'passMode', label: 'Passing', when: (o) => o.players !== 3 && o.players !== 5,
        choices: [['rotate4', 'Left, Right, Across, Hold'], ['rotate3h', 'Left, Right, Hold'], ['rotate3', 'Left, Right, Across'], ['rotate2', 'Left, Right'], ['left', 'Always Left'], ['right', 'Always Right'], ['across', 'Always Across'], ['none', 'No Passing']],
        hint: 'The direction changes each hand, in the order shown. Hold means a hand with no passing.' },
      // With three players nobody sits across the table.
      { key: 'passMode', label: 'Passing', when: (o) => o.players === 3,
        choices: [['rotate4', 'Left, Right, Hold'], ['rotate2', 'Left, Right'], ['left', 'Always Left'], ['right', 'Always Right'], ['none', 'No Passing']],
        hint: 'The direction changes each hand, in the order shown. Hold means a hand with no passing.' },
      // With five players, passing across is to the player two places to the left, or two to the right.
      { key: 'passMode', label: 'Passing', when: (o) => o.players === 5,
        choices: [['rotate4', 'Left, Right, Two Left, Two Right, Hold'], ['rotate8', 'Left, Right, Two Left, Hold, Left, Right, Two Right, Hold'], ['rotate3h', 'Left, Right, Hold'], ['rotate2', 'Left, Right'], ['left', 'Always Left'], ['right', 'Always Right'], ['none', 'No Passing']],
        hint: 'The direction changes each hand, in the order shown. Two Left is to the player two places to your left, past your neighbour. Hold means a hand with no passing.' },
      { key: 'passCount', label: 'Cards Passed', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']] },
      { key: 'spot', label: 'Heart Values', bespoke: 'points', choices: [[false, '1 Each'], [true, 'Face Value (Spot Hearts)']],
        hint: 'Face value: each heart counts its number, the J♥ 11, Q♥ 12, K♥ 13 and A♥ 14, and the Q♠ counts 25, so a hand holds 129 penalty points. Play to 500 or so.' },
      { key: 'spades', label: 'Spade Penalties', bespoke: 'points', choices: [[false, 'Q♠ Only'], [true, 'Q♠, K♠ 10, A♠ 7']], when: (o) => o.spot === true },
      { key: 'spades', label: 'Spade Penalties', bespoke: 'points', choices: [[false, 'Q♠ 13 Only'], [true, 'Q♠ 13, K♠ 10, A♠ 7']], when: (o) => o.spot !== true },
      { key: 'jack', label: 'Jack of Diamonds', bespoke: 'points', choices: [[false, 'Ordinary'], [true, 'Takes 10 Off']],
        hint: 'Takes 10 off: whoever wins the J♦ in a trick takes 10 off their points for the hand. It is not a penalty card, so it plays no part in shooting the moon.' },
      { key: 'ten', label: 'Ten of Clubs', choices: [[false, 'Ordinary'], [true, 'Doubles the Taker\u2019s Points']],
        hint: 'Doubles: whoever wins the 10♣ in a trick scores double for the hand, whatever they scored. It is not a penalty card, so it plays no part in shooting the moon.' },
      { key: 'moon', label: 'Shooting the Moon', choices: [[true, 'On'], [false, 'Off']], when: (o) => (o.points === undefined || String(o.points).split(',').filter((x) => Number(x.replace(/^[2-9TJQKA][SHDC]/, '')) > 0).length >= 2) }, // (points of a table's own with fewer than two cards costing points: no moon, as Hearts plays it)
      { key: 'moonEnds', label: 'When the Moon Is Shot', choices: [[true, 'The Hand Ends at Once'], [false, 'The Hand Is Played Out']], when: (o) => o.moon && (o.points === undefined || String(o.points).split(',').filter((x) => Number(x.replace(/^[2-9TJQKA][SHDC]/, '')) > 0).length >= 2),
        hint: 'The hand ends at once: as soon as one player has taken every penalty card the hand stops and is scored. It is played on while the tricks left could still change the score: while the sun counts and that player has taken every trick so far, or while a card that changes the score (the J♦ that takes 10 off, the 10♣ that doubles) is still in someone\u2019s hand.' },
      { key: 'moonScore', label: 'Moon Scoring', choices: [['others', 'Everyone Else Takes the Points'], ['self', 'The Shooter Takes Them Off'], ['best', 'Whichever Is Better for the Shooter']], when: (o) => o.moon && o.points === undefined, // with points of the table's own, always everyone else
        hint: 'Either the others each take all the penalty points (26, 43 with the spade penalties, 129 at face value, or 146 at face value with the spade penalties), or the shooter takes that many off their own score. Whichever is better: the others take them, unless that would make one of them the winner, and then the shooter takes them off instead.' },
      { key: 'sun', label: 'Shooting the Sun (Every Trick)', choices: [[false, 'Off'], [true, 'Counts Double']], when: (o) => o.moon && (o.points === undefined || String(o.points).split(',').filter((x) => Number(x.replace(/^[2-9TJQKA][SHDC]/, '')) > 0).length >= 2),
        hint: 'Counts double: a player who takes every trick in a hand, not just every penalty card, has shot the sun, and it is scored as the moon twice over.' },
      { key: 'showTaken', label: 'Penalty Cards Taken', choices: [[false, 'Points Only'], [true, 'Cards Shown']],
        hint: 'Cards shown: the hearts and other penalty cards each player has taken this hand lie face up beside them, for everyone to see.' },
      { key: 'autoLast', label: 'Your Last Card', choices: [[true, 'Played for You'], [false, 'You Play It']],
        hint: 'Played for you: with one card left, it is played when your turn comes, as it would have to be. You play it: it waits for you, as any other card does.' },
      { key: 'target', label: 'Play To', choices: [[50, '50 Points'], [100, '100 Points'], [150, '150 Points'], [250, '250 Points'], [500, '500 Points']], odd: (v) => `${v} Points`,
        other: { min: 10, max: 1000, steps: [5, 50], start: 200 } },
      { key: 'exact', label: 'Reaching the Target Exactly', choices: [['none', 'No Effect'], ['half', 'Score Halved'], ['zero', 'Score Back to Zero']],
        when: (o) => o.points === undefined || String(o.points).split(',').filter((x) => Number(x.replace(/^[2-9TJQKA][SHDC]/, '')) > 0).length >= 2, // (with one card costing points, a game could never end)
        hint: 'A player whose score lands exactly on the target at the end of a hand goes back to half of it (50 when playing to 100), or to nothing, and play goes on unless someone else has reached it.' },
      { key: 'tie', label: 'A Tie for Lowest', choices: [['share', 'Shared Win'], ['play', 'Play Another Hand']],
        hint: 'When the game ends with two or more players on the lowest score, they share the win, or another hand is played, and more if need be, until one player is lowest on their own.' },
    ],
    bridge: [
      { key: 'style', label: 'Rules', choices: [['contract', 'Contract (Fixed Partners)'], ['mini', 'Minibridge (No Bidding)'], ['singapore', 'Singapore (Floating Partner)']],
        about: {
          contract: 'The partnership game: you and the player opposite bid against the other two for the contract, then try to make it, with the bidder\u2019s partner laid out as dummy.',
          singapore: 'Each player for themselves in the bidding: the winner names a trump suit and calls a card, and whoever holds it is their partner for the hand, unknown until it is played.',
          mini: 'Minibridge, the way bridge is taught: no auction. Everyone’s high-card points are announced (Ace 4, King 3, Queen 2, Jack 1), the side with more plays the hand, and its stronger player declares. Dummy goes face up straight away, and declarer chooses the trumps and a part score, game or slam having seen it. Each deal is scored on its own, nobody vulnerable; at 20 points each the cards are dealt again.',
        } },
      { key: 'players', label: 'Players', choices: [[3, '3'], [4, '4']], when: (o) => o.style === 'singapore',
        hint: 'With 3, a fourth hand is dealt face down and left out of play, so the card you call may be in it. Before the bidding each player in turn may swap their whole hand for it, unseen; only one swap is allowed.' },
      { key: 'self', label: 'Calling Your Own Card', choices: [[false, 'Not Allowed'], [true, 'Allowed: Play Alone']], when: (o) => o.style === 'singapore',
        hint: 'Allowed: the bidder may call a card from their own hand and play alone against everyone else. Nobody else knows until that card is played.' },
      { key: 'trumps', label: 'Leading Trumps', choices: [['broken', 'Once Broken'], ['any', 'At Any Time']], when: (o) => o.style === 'singapore',
        hint: 'Once broken: trumps cannot be led until one has been played on another suit, unless a player has nothing else. At any time: trumps may be led from the first trick.' },
      { key: 'finish', label: 'Stopping a Hand Early', choices: [['known', 'Not on a Secret Partner'], ['settled', 'As Soon as It Is Settled']], when: (o) => o.style === 'singapore',
        hint: 'Not on a secret partner: a hand stops early only when everyone can see how it must end. While nobody has seen who the partner is, that means the bidder has the tricks alone, or the contract fails whoever the partner turns out to be; otherwise it is played on until the called card appears. As soon as it is settled: the hand stops the moment the bidder and partner have their tricks or can no longer get them, even though that gives the partner away.' },
      { key: 'wash', label: 'Weak Hands', choices: [[false, 'Played as Dealt'], [true, 'Dealt Again']], when: (o) => o.style === 'singapore',
        hint: 'Dealt Again: if anyone holds a hand worth under four points (ace 4, king 3, queen 2, jack 1, and 1 for each card past four in a suit), the cards are thrown in and dealt again. With 3 players that is checked after the swapping.' },
      { key: 'scoring', label: 'Scoring', choices: [['chicago', 'Duplicate, in Fours'], ['duplicate', 'Duplicate, by Board'], ['four', 'Chicago'], ['rubber', 'Rubber']], when: (o) => o.style === 'contract', pairs: true,
        about: {
          chicago: 'Each deal is scored on its own, 300 for a game (500 vulnerable) and 50 for a part score, and vulnerability goes round in fours: nobody, the dealer\u2019s side twice, then both.',
          duplicate: 'Each deal is scored on its own, 300 for a game (500 vulnerable) and 50 for a part score, with dealer and vulnerability as on duplicate boards 1 to 16.',
          four: 'Vulnerability goes round in fours (nobody, the dealer\u2019s side twice, then both) and part scores carry towards game within each four. A game is worth 300 or 500 as it is made, a part score on the fourth deal 100, and a deal passed out is dealt again.',
          rubber: 'Games of 100 below the line. A side with a game is vulnerable, and the first side to two games wins 700, or 500 if the other side has one.',
        } },
      { key: 'honours', label: 'Honours', choices: [[true, 'Counted'], [false, 'Not Counted']], when: (o) => o.style === 'contract' && (o.scoring === 'rubber' || o.scoring === 'four'),
        hint: 'Counted: four of the top five trumps in one hand score 100 for that side, all five 150, and all four Aces in no-trumps 150, whichever side played the deal. Many tables leave them out.' },
      { key: 'deals', label: 'Length', choices: [[4, '4 Deals'], [8, '8 Deals'], [12, '12 Deals'], [16, '16 Deals'], [0, 'Endless']], when: (o) => o.style !== 'contract' || o.scoring !== 'rubber' },
      { key: 'rubbers', label: 'Length', choices: [[1, '1 Rubber'], [2, '2 Rubbers'], [3, '3 Rubbers'], [0, 'Endless']], when: (o) => o.style === 'contract' && o.scoring === 'rubber' },

      { key: 'autoLast', label: 'Your Last Card', choices: [[true, 'Played for You'], [false, 'You Play It']],
        hint: 'Played for you: with one card left in a hand, dummy’s too, it is played when its turn comes, as it would have to be. You play it: it waits for you, as any other card does.' },
    ],
    tripoley: [
      { key: 'players', label: 'Players', choices: [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']], hint: 'The computer takes any seat nobody fills.' },
      { key: 'deals', label: 'Length', choices: [[4, '4 Deals'], [8, '8 Deals'], [12, '12 Deals']] },
      { key: 'chips', label: 'Starting Chips', choices: [[100, '100'], [200, '200'], [500, '500']] },
      { key: 'rebuy', label: 'Running Out of Chips', choices: [['out', 'Out of the Game'], ['buy', 'Buy Back In']],
        hint: 'Nobody goes below nought: a player short of the ante or the cards left pays what they have, every bet is capped at what the shortest stack still in can match, and a player with no chips sits out the poker. Out of the game: a player with no chips left at the end of a deal is dealt no more, and the game ends once only one player has chips. Buy back in: a player with no chips is given the starting chips again at the next deal, and whoever is furthest ahead of all the chips they were given wins.' },
      { key: 'layout', label: 'Layout', choices: [['tripoley', 'Tripoley'], ['rummoli', 'Rummoli']],
        hint: 'Tripoley: the A♥, K♥, Q♥, J♥ and 10♥ each have a stake, the K♥ and Q♥ together another. Rummoli, the Canadian board: the 10♠, J♦, Q♣, K♥ and A♠, and the A♦ and K♦ together, with the Rummoli pot in the middle. Both have a sequence stake, the Kitty and the Pot.' },
      { key: 'run', label: 'Sequence Stake', choices: [[8, '8, 9 and 10'], [7, '7, 8 and 9'], [6, '6, 7 and 8']],
        hint: 'Three cards in a row of one suit that win a stake together. Rummoli boards usually have the 7, 8 and 9.' },
      { key: 'betting', label: 'Poker Betting', choices: [['nolimit', 'No-Limit'], ['fixed', 'Fixed Bets'], ['limit', 'Any Amount to a Limit']],
        hint: 'No-limit: each bet or raise can be any number of chips, up to what the shortest stack still in can match, raised as often as you like. Fixed: every bet and raise is the same size. To a limit: any number of chips up to the limit. Fixed or to a limit, there are at most two raises.' },
      { key: 'bet', label: 'Poker Bet', choices: [[1, '1 Chip'], [2, '2 Chips'], [5, '5 Chips']], when: (o) => o.betting === 'fixed' },
      { key: 'limit', label: 'Betting Limit', choices: [[5, '5 Chips'], [10, '10 Chips'], [20, '20 Chips']], when: (o) => o.betting === 'limit' },
      { key: 'spare', label: 'The Spare Hand', choices: [['swap', 'Dealer May Swap'], ['bid', 'Dealer May Swap, or Keep and the Others Bid'], ['none', 'Nobody Swaps']],
        // (A game saved when the dealer could sell the spare, the others bidding in turn, still plays that way.)
        old: { auction: 'Dealer May Swap or Sell' },
        hint: 'The dealer looks at their hand and keeps it or swaps it, unseen, for the spare hand. Others bid: if the dealer keeps their hand, the other players may bid for the spare, unseen, any of them at any moment, any number of chips above the high bid, up to all they have. Each bid starts fifteen seconds again, and when they run out the highest bidder pays the dealer and swaps their hand for the spare. If nobody bids, nobody buys it. Nobody swaps: the spare hand stays face down and the deal goes straight on.' },
      { key: 'corners', label: 'Corner Aces', choices: [[false, 'Off'], [true, 'On']],
        hint: 'A blind side bet. Before the cards are dealt everyone at once may put chips on one of four corners, one for each Ace. A bettor who plays that Ace in the rummy takes everything on its corner; otherwise the chips stay.' },
      { key: 'cornerBet', label: 'Corner Bets', choices: [['any', 'Any Amount'], ['one', 'One Chip']], when: (o) => o.corners === true,
        hint: 'Any amount: each player puts as many chips as they like, up to all they have, on their corner. One chip: one each.' },
      { key: 'hearts', label: 'Hearts Stakes', choices: [['rummy', 'Paid When Played in the Rummy'], ['held', 'Paid to Whoever Holds Them']], when: (o) => o.layout !== 'rummoli',
        hint: 'Played in the rummy: a paying card’s stake goes to whoever plays it in the rummy, the K♥ and Q♥ stake to whoever plays both, and the sequence stake to whoever plays all three of one suit. A paying card left in a hand or in the spare hand wins nothing, and its stake stays for a later deal. Held: the stakes are paid to whoever holds the cards as soon as the dealer has kept or swapped, or, if the others bid for the spare hand, once the bidding is over.' },
      // (Rummoli's board pays other cards than hearts.)
      { key: 'hearts', label: 'Card Stakes', choices: [['rummy', 'Paid When Played in the Rummy'], ['held', 'Paid to Whoever Holds Them']], when: (o) => o.layout === 'rummoli',
        hint: 'Played in the rummy: a paying card’s stake goes to whoever plays it in the rummy, the A♦ and K♦ stake to whoever plays both, and the sequence stake to whoever plays all three of one suit. A paying card left in a hand or in the spare hand wins nothing, and its stake stays for a later deal. Held: the stakes are paid to whoever holds the cards as soon as the dealer has kept or swapped, or, if the others bid for the spare hand, once the bidding is over.' },
      { key: 'play', label: 'Rummy Play', choices: [['manual', 'Play Each Card Yourself'], ['auto', 'Automatic']],
        hint: 'Yourself: when the next card in the sequence is yours, or it is your lead, you play it, within ten seconds, with any cards that follow on from it. Too slow and you miss your chance: the card stays in your hand and the run stops there, as if the card were in the spare hand, or your lead passes to the left. Automatic: the cards in sequence play themselves, and only a lead with a choice waits for you.' },
      { key: 'lead', label: 'Rummy Leads', choices: [['lowest', 'Your Lowest Card of the Suit'], ['any', 'Any Card']],
        hint: 'Starting a suit in the rummy. Lowest: the lowest card you hold in it, as the game is usually played. Any: any card of it, so you can hold low cards back; the cards below the one led wait until that suit is started again lower down.' },
      { key: 'newSuit', label: 'Rummy Next Suit', choices: [['any', 'Any Suit'], ['other', 'A Different Suit'], ['colour', 'The Other Colour']],
        hint: 'After a run stops, whoever played last starts the next. Any suit: whichever they like, the one just played included. A different suit: any suit but the one just played, as the game is often played. The other colour: a suit of the other colour, a heart or diamond after a black suit, a spade or club after a red one, as Rummoli is played. A player with no suit they may start passes the lead to the left.' },
      { key: 'order', label: 'Rummy Order', choices: [['open', 'Anyone Can Jump In'], ['turns', 'In Turn']], when: (o) => o.play !== 'auto',
        hint: 'Anyone can jump in: the table only says which card comes next, not who holds it, and whoever holds it has ten seconds to play it. A card in the spare hand is asked for the same way: once everyone has passed on it the run stops at once, or else when its time runs out. In turn: the table waits on that player by name. Either way, whoever leads is named.' },
      { key: 'end', label: 'At the End', choices: [['share', 'Layout Shared Out'], ['poker', 'Played for With a Last Poker Hand']],
        hint: 'What happens to the chips still on the layout after the last deal. Shared out: everyone still in the game gets an equal share. A last poker hand: everyone still in is dealt five cards from a fresh deck, face up with no betting, and the best hand takes it all, or tied hands share it.' },
      { key: 'guide', label: 'Poker Hands Guide', choices: [[true, 'Shown'], [false, 'Hidden']],
        hint: 'Shown: a button in the top bar (a fan of cards, a question mark on the front one) lists the poker hands, best to worst, with an example of each. Hidden: players go by what they know.' },
      { key: 'tellHand', label: 'Your Own Hand', choices: [[true, 'Named for You'], [false, 'Not Named']],
        hint: 'Named for you: the table says which poker hand you hold as it is made, and marks its five cards. Not named: you work it out yourself, as at a real table.' },
    ],
    rummy: [
      { key: 'players', label: 'Players', choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8']], hint: 'The computer takes any seat nobody fills. Two players are dealt 10 cards each, three or four are dealt 7, five or more are dealt 6.' },
      { key: 'decks', label: 'Decks', choices: [[1, 'One'], [2, 'Two']],
        hint: 'Seven or eight players need two decks shuffled together, and Decks turns to Two by itself; a smaller table can choose two for a longer stock. A set is still three or four cards of different suits, so two of the same card never go in one set.' },
      { key: 'target', label: 'Play To', choices: [[50, '50'], [100, '100'], [150, '150'], [250, '250']] },
      { key: 'scoring', label: 'Scoring', choices: [['winner', 'The Winner Scores the Others\u2019 Cards'], ['penalty', 'Everyone Counts Their Own Cards']],
        hint: 'Face cards count 10, aces 1 and the rest their number. Either the winner of a hand scores what everyone else is left holding and the first to the target wins, or what you are left holding counts against you, the game ends when someone reaches the target, and the lowest score wins.' },
      { key: 'ace', label: 'Aces', choices: [['low', 'Low: A 2 3'], ['both', 'High or Low: A 2 3 or Q K A'], ['round', 'Round the Corner: Q K A 2']],
        hint: 'High or low, a run never goes round the corner (K A 2). Round the corner, it may: Q K A 2 3 is a run. Where aces can be high, one left in the hand counts 15.' },
      { key: 'double', label: 'Going Rummy', choices: [[true, 'Scores Double'], [false, 'No Bonus']], hint: 'Going rummy is going out in a single turn, having put nothing down before it.' },
      { key: 'layoff', label: 'Laying Off', choices: [['any', 'Any Time'], ['melded', 'Only Once You Have Melded']],
        hint: 'Only once you have melded: you may add cards to the melds on the table only after laying down a meld of your own, earlier in the hand or in the same turn.' },
      { key: 'reshuffle', label: 'When the Stock Runs Out', choices: [['once', 'Reshuffled Once'], ['always', 'Reshuffled Every Time']],
        hint: 'The discard pile, all but its top card, is shuffled to make a new stock. Once: if that runs out too, the hand ends and the lowest hand wins it. Every time: it is remade as often as it runs out, up to ten times in a hand.' },
      { key: 'lastDiscard', label: 'Going Out', choices: [[false, 'On Any Card'], [true, 'Only on a Discard']], hint: 'Whether your last card may be melded or laid off, or has to be discarded.' },
      { key: 'jokers', label: 'Jokers', choices: [[false, 'None'], [true, 'Two, Wild']], hint: 'Two: a Joker stands for any card in a set or a run. Whoever holds the card it stands for in a run may swap it in and take the Joker, which must go into a meld that same turn. Left in the hand a Joker counts 15.' },
    ],
    kalooki: [
      { key: 'players', label: 'Players', choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5']], hint: 'The computer takes any seat nobody fills. Everyone is dealt 13 cards, from two decks and two Jokers.' },
      { key: 'limit', label: 'Limit', choices: [[100, '100'], [150, '150'], [300, '300']], hint: 'Cards left in your hand count against you: a Joker 15, an Ace 11, tens and picture cards 10, the rest their number.' },
      { key: 'ending', label: 'The Game Ends', choices: [['first', 'When a Player Passes the Limit'], ['last', 'When One Player Is Left']],
        hint: 'Either the lowest score wins as soon as someone goes past the limit, or a player who goes past it is out and the others play on.' },
      { key: 'buyBack', label: 'Going Past the Limit', choices: [[false, 'Out'], [true, 'Buy Back In Once']], when: (o) => o.ending === 'last',
        hint: 'Buy back in once: the first time a player goes past the limit they come straight back in, on the highest score of the players still within it. The second time they are out.' },
      { key: 'open', label: 'First Meld', choices: [[40, '40 Points'], [51, '51 Points']], hint: 'Your first melds, all laid in one turn, must come to this much. A Joker counts as the card it stands for.' },
      { key: 'ace', label: 'Aces', choices: [['high', 'High: Q K A'], ['both', 'High or Low: Q K A or A 2 3']] },
      { key: 'double', label: 'A Kalooki', choices: [[true, 'Counts Double'], [false, 'No Bonus']], hint: 'A Kalooki is going out in a single turn, having put nothing down before it.' },
      { key: 'buying', label: 'Buying the Discard', choices: [[false, 'Off'], [true, 'On']], hint: 'On: when a player draws from the stock instead of taking the discard, the others in turn may buy it, taking the top card of the stock with it as a penalty. Only a player the card could help is asked.' },
      { key: 'twoEnds', label: 'Adding to a Run', choices: [[false, 'Any Number of Cards'], [true, 'Two at Most on One End in a Turn']],
        hint: 'Two at most: in one turn you may add no more than two cards to the same end of a run, yours or anyone’s.' },
      { key: 'call', label: 'Three Cards or Fewer', choices: [[false, 'Nothing to Say'], [true, 'Must Be Called']],
        hint: 'Must be called: a player who ends their turn with three cards or fewer says so, which the Discard button does for you. A player who does not, as when the time runs out, cannot go out on their next turn.' },
      { key: 'reshuffle', label: 'When the Stock Runs Out', choices: [['once', 'Reshuffled Once'], ['always', 'Reshuffled Every Time']],
        hint: 'The discard pile, all but its top card, is shuffled to make a new stock. Once: if that runs out too, the hand is void and dealt again. Every time: it is remade as often as it runs out, up to ten times in a hand.' },
    ],
    contract: [
      { key: 'contracts', label: 'Contracts', choices: [['liverpool', 'Liverpool (7 Deals)'], ['shanghai', 'Shanghai (10 Deals)'], ['jamaica', 'Jamaican Kalooki (9 Deals)']],
        hint: 'Liverpool: two sets, then a set and a run, and so on to three runs in the seventh deal, which must take every card at once. Shanghai: eleven cards every deal, and the last three deals ask for a run of ten, then runs of five. Jamaican Kalooki: three sets in the first deal up to four runs in the ninth, nine cards rising to sixteen, and Jokers count 50.' },
      { key: 'players', label: 'Players', choices: [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8']],
        hint: 'The computer takes any seat nobody fills. Up to four play with two decks and four Jokers, five or six with three decks and six Jokers, seven or eight with four decks and eight.' },
    ],
    rummy500: [
      { key: 'players', label: 'Players', choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8']],
        hint: 'The computer takes any seat nobody fills. Two players are dealt 13 cards each, three or more 7. Up to four play with one deck, five or more with two shuffled together; a set is still of different suits.' },
      { key: 'target', label: 'Play To', choices: [[250, '250'], [500, '500']],
        hint: 'Each hand, everyone scores what they have put down, their melds and the cards they laid off, less what they still hold: aces 15 (1 low in A 2 3), tens and pictures 10, the rest their number. Once someone reaches the target the highest score wins; a tie for highest plays another hand.' },
      { key: 'topCard', label: 'The Top Discard', choices: [['use', 'Must Be Used at Once'], ['free', 'May Be Kept']],
        hint: 'Any card in the discard pile may be taken with every card above it, as long as the deepest card taken goes straight into a meld or onto one. Must be used at once: the top card taken alone is the same. May be kept: the top card alone may be kept for later, though not thrown straight back.' },
      { key: 'lastDiscard', label: 'Going Out', choices: [[false, 'On Any Card'], [true, 'Only on a Discard']],
        hint: 'On any card: melding or laying off your last card ends the hand. Only on a discard: one card must be kept back to throw.' },
      { key: 'jokers', label: 'Jokers', choices: [[false, 'None'], [true, 'Two, Wild']],
        hint: 'Two: a Joker stands for any card in a set or a run, and stays that card: it cannot be swapped out. Melded or held, it counts 15.' },
    ],
    gin: [
      { key: 'target', label: 'Play To', choices: [[100, '100'], [150, '150'], [250, '250']],
        hint: 'Always two players. Whoever gets there adds 100 for the game, and each player 25 for every hand they won; one whose opponent scored nothing has their total doubled. Then the higher total wins.' },
      { key: 'bigGin', label: 'Big Gin', choices: [[false, 'Off'], [true, 'On, Worth 31']],
        hint: 'On: with all eleven cards in melds after you draw, you may go out without discarding, for 31 and your opponent’s deadwood instead of the 25 for gin.' },
      { key: 'oklahoma', label: 'Oklahoma', choices: [[false, 'Off'], [true, 'On']],
        hint: 'On: the first upcard sets the most deadwood you may knock with, picture cards 10, and an Ace means gin only. A spade upcard doubles the hand.' },
      { key: 'undercut', label: 'Undercut Bonus', choices: [[25, '25'], [10, '10']],
        hint: 'What the defender scores on top of the difference when their deadwood is as low as the knocker’s, or lower.' },
    ],
    shed: [
      { key: 'style', label: 'Rules', preset: true, choices: [['house', 'House Rules'], ['standard', 'Standard']], old: { custom: 'Custom' },
        about: {
          house: '2s go on anything, 10s burn the pile, 3s copy the card beneath, 7s send the next player lower, 8s make them miss a go, and Jacks change direction.',
          standard: 'The game as most often written up: only 2s (on anything) and 10s (burn the pile) are special.',
        },
        hint: 'Four of a kind always burns the pile. Change what any card does under What the Cards Do.' },
      { key: 'players', label: 'Players', choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8']], hint: 'The computer takes any seat nobody fills.' },
      { key: 'decks', label: 'Decks', choices: [[1, 'One'], [2, 'Two']],
        hint: 'Six or more players need two decks shuffled together (five or more with 4 cards each), and Decks turns to Two by itself; a smaller table can choose two for a longer game. Four of a kind is still four, and any four of the same rank in a row burn the pile.' },
      { key: 'dealt', label: 'Cards Dealt', choices: [[3, '3 Each'], [4, '4 Each']], hint: 'The same number face down, face up and in the hand, which is topped up to it from the stock.' },
      { key: 'three', grid: true, label: 'Threes', bespoke: 'ranks', choices: [['power', 'Copy the Card Beneath and What It Does'], ['value', 'Copy the Card Beneath Only'], ['none', 'Ordinary']] },
      { key: 'seven', grid: true, label: 'Sevens', bespoke: 'ranks', choices: [[true, 'Next Player Goes 7 or Lower'], ['under', 'Next Player Goes Lower Than 7'], [false, 'Ordinary']] },
      { key: 'eight', grid: true, label: 'Eights', bespoke: 'ranks', choices: [[true, 'Next Player Misses a Go'], ['see', 'See-Through: Play on the Card Beneath'], [false, 'Ordinary']],
        hint: 'See-through: an 8 goes on anything, and the next player plays as if it were not there, on the card beneath it.' },
      { key: 'challenge', label: 'Challenging a Missed Go', choices: [[true, 'Ten Seconds to Answer With an 8'], [false, 'No Challenge']],
        relabel: ['ranks', null, { choices: [[true, 'Ten Seconds to Answer in Kind'], [false, 'No Challenge']],
          hint: 'A player made to miss a go has ten seconds to play a card of their own that makes the next player miss a go, or a card copying what one does. The miss then passes on to the next player, who may challenge it in turn.' }],
        // (With effects on other cards, `ranks`: whenever a card makes the next player miss a go.)
        when: (o) => (typeof o.ranks === 'string' ? (o.ranks.length === 13 ? o.ranks.includes('s') : o.ranks[4] !== '-') : o.eight === true),
        hint: 'A player made to miss a go has ten seconds to play an 8 of their own, or a 3 where 3s copy what a card does. The miss then passes on to the next player, who may challenge it in turn.' },
      { key: 'jack', grid: true, label: 'Change Direction', bespoke: 'ranks', choices: [[true, 'On Jacks'], ['9', 'On Nines'], [false, 'Off']] },
      { key: 'stack', label: 'Several Played Together', choices: [[true, 'Each One Counts'], [false, 'Count Once']], when: (o) => (typeof o.ranks === 'string' ? (o.ranks.length === 13 ? /[sd]/.test(o.ranks) : o.ranks[4] !== '-' || o.ranks[6] !== '-') : o.eight === true || !!o.jack) || o.jokers === 'reverse',
        relabel: ['ranks', null, { hint: 'Each one counts: two cards that make a player miss a go, played together, make two players miss it, and two cards that change direction change it back.' }],
        hint: 'Each one counts: two 8s played together make two players miss a go, and two cards that change direction change it back.' },
      { key: 'ten', label: 'Tens', relabel: ['ranks', 'The Burning Card', { hint: 'Not on a picture card: the burning card cannot go on a Jack, Queen or King, or on a card that copies one, unless that card goes on anything. It still goes on an Ace.' }], choices: [['any', 'Burn, on Anything'], ['notFace', 'Burn, Not on a Picture Card']],
        hint: 'Not on a picture card: a 10 cannot go on a Jack, Queen or King, or on a card that copies one. It still goes on an Ace.' },
      { key: 'jokers', label: 'Jokers', choices: [['none', 'None'], ['reverse', 'Two, Change Direction'], ['take', 'Two, Next Player Takes the Pile']],
        hint: 'A Joker goes on anything. Change direction: the next player plays on the card beneath it. Takes the pile: the Joker is out of the game, and the next player picks up the whole pile beneath it and misses their go. With two decks there are four Jokers, two from each.' },
      { key: 'jump', label: 'Jumping In', choices: [[false, 'Off'], ['same', 'With the Same Card']],
        hint: 'With the same card: when a card is played, anyone holding another of the same rank (a 6 on a 6) has four seconds to play it out of turn. Play carries on from them, and the players in between miss their go.' },
      { key: 'burnAgain', label: 'After a Burn', choices: [[true, 'Same Player Goes Again'], [false, 'Next Player']] },
      { key: 'threeBurn', label: 'Threes in Four of a Kind', relabel: ['ranks', 'Copying Cards in Four of a Kind', { hint: 'Break it up: the pile only burns for four of the same card played one straight after another, with no copying card before, after or between them counting.' }], choices: [[false, 'Break It Up'], [true, 'Count as the Card Copied']], when: (o) => (typeof o.ranks === 'string' ? (o.ranks.length === 13 ? o.ranks.includes('c') : o.ranks[2] !== '-') : o.three !== 'none'),
        hint: 'Break it up: the pile only burns for four of the same card played one straight after another, with no 3 before, after or between them counting.' },
      { key: 'swap', label: 'Swapping Before Play', choices: [[true, 'On'], [false, 'Off']] },
      { key: 'first', label: 'First to Play', choices: [['left', 'Dealer’s Left'], ['lowest', 'Lowest Card']] },
      { key: 'takeUp', label: 'Stuck on Face-Up Cards', choices: [[true, 'Take the Pile and the Cards Tried'], [false, 'Take the Pile Only']] },
      { key: 'mustPlay', label: 'Picking Up the Pile', choices: [[true, 'Only When You Cannot Play'], [false, 'Whenever You Like']] },
    ],
    pickup: [
      { key: 'scoring', label: 'Scoring', choices: [['one', '1 Point a Card'], ['rank', 'Card Value: Ace 1 up to King 13']] },
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], hint: 'With 1 player it is you against the clock. Otherwise the computer takes any seat nobody fills.' },
      { key: 'rounds', label: 'Length', choices: [[1, '1 Throw'], [3, '3 Throws'], [5, '5 Throws']], when: (o) => o.players > 1 }, // (alone, one throw against the clock)
      { key: 'pace', label: 'Computer Players', choices: [['slow', 'Sleepy'], ['normal', 'Lively'], ['fast', 'Frantic']], when: (o) => o.players > 1 },
      { key: 'mystery', label: 'Mystery Cards', choices: [[false, 'Off'], [true, 'On']], when: (o) => o.players > 1,
        hint: 'On: ten cards land face down. Most are worth extra, a few cost you points, and nobody knows which until they are picked up.' },
    ],
    blackjack: [
      { key: 'style', label: 'Rules', preset: true, choices: [['casino', 'Casino Blackjack'], ['pontoon', 'Pontoon'], ['freebet', 'Free Bet Blackjack'], ['spanish', 'Spanish 21']], old: { custom: 'Custom' },
        about: {
          casino: 'As most casinos deal it: the dealer stands on soft 17 and looks for blackjack, blackjack pays 3 to 2, and you may double on any two cards and split once.',
          pontoon: 'The British game: the banker wins ties and keeps both cards face down, you buy cards instead of doubling and stick only on 15 or more, and a pontoon or a five-card trick pays 2 to 1.',
          freebet: 'Doubling on 9 to 11 and most splits are free, but a dealer\u2019s 22 is a push.',
          spanish: 'The 10s are taken out of the decks, but your 21 always wins, you may double on any number of cards and rescue a double, and a 21 of five cards or more, a 6-7-8 or a 7-7-7 pays a bonus.',
        } },
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], hint: 'Everyone plays the dealer, not each other. The computer takes any seat nobody fills.' },
      { key: 'hands', label: 'Length', pairs: true, choices: [[5, '5 Hands'], [10, '10 Hands'], [20, '20 Hands'], [40, '40 Hands']] },
      { key: 'chips', label: 'Starting Chips', choices: [[500, '500'], [1000, '1,000'], [2000, '2,000']], hint: 'Bets are from 10 to 500. A player who runs out is staked again, and the new stake counts against them.' },
      { key: 'decks', label: 'Decks', choices: [[1, '1'], [2, '2'], [4, '4'], [6, '6'], [8, '8']] },
      { key: 'deck', label: 'Cards in a Deck', choices: [['standard', '52'], ['spanish', '48: Spanish, No 10s']],
        hint: 'A Spanish deck has no 10s; the Jacks, Queens and Kings stay. Fewer tens favour the dealer, which Spanish 21’s other rules make up for.' },
      { key: 'soft17', label: 'Dealer on Soft 17', choices: [['stand', 'Stands'], ['hit', 'Hits']], hint: 'A soft 17 is a 17 with an Ace counted as 11: an Ace and a 6, say.' },
      { key: 'pays', label: 'Blackjack Pays', choices: [['3:2', '3 to 2'], ['6:5', '6 to 5'], ['2:1', '2 to 1']] },
      { key: 'double', label: 'Doubling', choices: [['any', 'Any First Two Cards'], ['cards', 'Any Number of Cards'], ['9-11', 'Only on 9, 10 or 11'], ['buy', 'Buying Cards Instead']], pairs: true,
        hint: 'Any number of cards, as in Spanish 21: a hand may double after taking cards, for one card more. Buying cards, as in Pontoon: a hand may add its first bet again for each card it takes, until it first takes a card without paying, and plays on afterwards. A fifth card that cannot go over 21 may not be bought.' },
      { key: 'rescue', label: 'Double-Down Rescue', choices: [[false, 'Off'], [true, 'On']], when: (o) => o.double !== 'buy',
        hint: 'On, as in Spanish 21: after doubling and seeing the card, a hand may be given up for the doubled part back, losing only the first bet.' },
      { key: 'das', label: 'Doubling After a Split', choices: [[true, 'Allowed'], [false, 'Not Allowed']] },
      { key: 'splitTo', label: 'Splitting', choices: [[2, 'Once'], [4, 'Up to Four Hands']] },
      { key: 'splitAces', label: 'Split Aces', choices: [['one', 'One Card Each'], ['resplit', 'One Card Each, May Split Again'], ['normal', 'Played as Normal Hands']],
        hint: 'May split again: another Ace dealt to a split Ace can be split in turn, up to four hands where Splitting allows it.' },
      { key: 'splitTens', label: 'Splitting Tens', choices: [['any', 'Any Two Tens'], ['same', 'Same Rank Only']], hint: 'Same rank only: two Kings may be split, a King and a Queen may not.' },
      { key: 'charlie', label: 'Five-Card Charlie', choices: [[false, 'Off'], [true, 'On, Paid Evens'], ['2:1', 'On, Paid 2 to 1']],
        hint: 'On: five cards without going over 21 win at once, whatever the dealer makes, unless the dealer has blackjack. Pontoon calls it a five-card trick.' },
      { key: 'always21', label: 'Your 21', choices: [[false, 'Beats a Lower Total'], [true, 'Always Wins']],
        hint: 'Always wins, as in Spanish 21: any 21 of yours wins, even against the dealer’s 21, except against a dealer blackjack; and your blackjack beats the dealer’s blackjack.' },
      { key: 'bonuses', label: 'Bonuses on 21', choices: [[false, 'Off'], [true, 'On']],
        hint: 'On, as in Spanish 21: a 21 of five cards pays 3 to 2, six cards 2 to 1, seven or more 3 to 1; a 6-7-8 or 7-7-7 pays 3 to 2, 2 to 1 in one suit, 3 to 1 in spades. Not on a doubled or split hand.' },
      { key: 'surrender', label: 'Surrender', choices: [[false, 'Off'], [true, 'Late'], ['early', 'Early']],
        hint: 'A hand can be given up on its first two cards for half the bet back. Late: once the dealer has looked for blackjack. Early: before the dealer looks, so half is saved even against a blackjack. Where the dealer’s second card is dealt after everyone plays, surrender comes before that card, so a dealer blackjack made with it does not take a surrendered hand.' },
      { key: 'insurance', label: 'Insurance', choices: [[false, 'Off'], [true, 'On']], when: (o) => o.holeCard !== 'both', hint: 'On: when the dealer shows an Ace, anyone may stake half their bet that the dealer has blackjack, paid 2 to 1. A player with blackjack may take even money instead, except where a 21 always wins: a blackjack is then paid in full whatever the dealer has.' },
      { key: 'holeCard', label: "Dealer’s Second Card", choices: [['peek', 'Hole Card, Checked for Blackjack'], ['none', 'Dealt After Everyone Plays'], ['both', 'Both Cards Face Down, Checked']],
        hint: 'Checked: the dealer looks under a 10 or an Ace and a blackjack ends the hand at once. Dealt after, as in Europe: a dealer blackjack also takes any doubled or split bets. Both face down, as in Pontoon: neither card is seen until everyone has played.' },
      { key: 'ties', label: 'Ties With the Dealer', choices: [['push', 'Bet Returned'], ['dealer', 'Dealer Wins']], hint: 'Dealer wins: the same total loses, a blackjack against a dealer blackjack included.' },
      { key: 'standMin', label: 'Standing', choices: [[0, 'On Any Total'], [15, 'Only on 15 or More']] },
      { key: 'free', label: 'Free Bets', choices: [[false, 'Off'], [true, 'On']],
        hint: 'On: doubling on a hard 9, 10 or 11, and splitting any pair but tens, is free. The house puts up the extra bet: a win pays it as if it were yours, a loss costs only your own. In return a dealer’s 22 is a push for every hand still in.' },
      { key: 'side', label: 'Side Bets', choices: [['off', 'Off'], ['pairs', 'Perfect Pairs'], ['21+3', '21+3']],
        hint: 'A second bet of 10 to 50, placed with the main one. Perfect Pairs, on your first two cards: 25 to 1 for the same card twice, 12 to 1 a pair in one colour, 6 to 1 in red and black. 21+3, your two cards and the dealer’s card on show as a poker hand: 100 to 1 suited three of a kind, 40 a straight flush, 30 three of a kind, 10 a straight, 5 a flush.' },
    ],
    solitaire: [
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], shared: [[2, '2'], [3, '3'], [4, '4']],
        hint: 'One plays alone, and the game is kept on this device to come back to. Two or more race on the same deal, each with their own cards; the computer takes any seat nobody fills.',
        sharedHint: 'A race: everyone is dealt the same cards and plays their own. The computer takes any seat nobody fills.' },
      { key: 'draw', label: 'Draw', front: true, choices: [[1, 'Draw One'], [3, 'Draw Three']] },
      { key: 'passes', label: 'Times Through the Stock', choices: [[0, 'No Limit'], [3, 'Three'], [1, 'Once']] },
      { key: 'empty', label: 'Empty Columns', choices: [['king', 'Kings Only'], ['any', 'Any Card']],
        hint: 'Kings only: an empty column takes only a King, or a run headed by one, as in Klondike. Any card: any card or run may fill it, which makes more deals come out. The Daily Solitaire is always Kings only.' },
      { key: 'auto', label: 'Cards Go Home', choices: [[false, 'By Hand'], [true, 'By Themselves']],
        hint: 'By hand: every card is played by you. By themselves: a card no card still out could need (an Ace or a 2, or a card whose two cards of the other colour a rank below are home) goes home at once, as in FreeCell. The Daily Solitaire is always by hand.' },
      { key: 'scoring', label: 'Scoring', choices: [['time', 'Time'], ['standard', 'Standard Points'], ['vegas', 'Vegas'], ['running', 'Vegas, Running Total']], when: (o) => o.players === 1, pairs: true,
        about: {
          time: 'Scored by how long the game takes.',
          standard: 'As Windows scored it: 10 for a card home, 5 for a card from the waste to a column or a card turned over, 15 off for a card taken back from a foundation, 100 off each time through the stock in Draw One, 2 off for every 10 seconds, and a bonus for a game solved in 30 seconds or more.',
          vegas: 'The deal costs $52 and every card home wins $5 back. Vegas is usually played once through the stock in Draw One, three times in Draw Three.',
          running: 'Vegas, with the dollars adding up from game to game on this device.',
        } },

      { key: 'stuck', label: 'No More Moves', choices: [[true, 'Say So'], [false, 'Say Nothing']],
        hint: 'Say so: once you have turned through the whole stock with nothing moved, and nothing in it or on the columns can be played, you are told, and can take back your last move or give up. Always on for the Daily Solitaire.' },
    ],
    pyramid: [
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], shared: [[2, '2'], [3, '3'], [4, '4']],
        hint: 'One plays alone. Two or more race on the same deal, each with their own cards; the computer takes any seat nobody fills.',
        sharedHint: 'A race: everyone is dealt the same cards and plays their own. The computer takes any seat nobody fills.' },
      { key: 'passes', label: 'Times Through the Stock', choices: [[3, 'Three'], [2, 'Two'], [1, 'Once']],
        hint: 'Three is the usual rule (two redeals). Once is the strictest, and few deals come out. The Daily Pyramid is always three.' },
      { key: 'stuck', label: 'No More Moves', choices: [[true, 'Say So'], [false, 'Say Nothing']],
        hint: 'Say so: as soon as no King or pair making 13 is left, among the cards on show or any the stock can still bring up, you are told, and can take back your last move or give up. Always on for the Daily Pyramid.' },
    ],
    tripeaks: [
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], shared: [[2, '2'], [3, '3'], [4, '4']],
        hint: 'One plays alone. Two or more race on the same deal, each with their own cards; the computer takes any seat nobody fills.',
        sharedHint: 'A race: everyone is dealt the same cards and plays their own. The computer takes any seat nobody fills.' },
      { key: 'wrap', label: 'King and Ace', choices: [[true, 'Next to Each Other'], [false, 'Ace Low Only']],
        hint: 'Next to each other: a King or a 2 goes on an Ace, and an Ace or a Queen on a King, as most TriPeaks games play. Ace low only: only a 2 goes on an Ace, and only a Queen on a King. The Daily TriPeaks always has the King and Ace next to each other.' },
      { key: 'scoring', label: 'Scoring', choices: [['none', 'Time'], ['streaks', 'Streaks']], when: (o) => o.players === 1,
        hint: 'Streaks: each card in a run from the peaks scores one more than the last (1, 2, 3 and on), each card turned from the stock costs 5 and starts the run again, and clearing a peak scores 15, the last of the three 30.' },
      { key: 'undoTurn', label: 'Undo a Stock Turn', choices: [[false, 'Not Allowed'], [true, 'Allowed']],
        // What the choice made does, alone, as Stud's Open Pair has it.
        about: {
          false: 'A card turned from the stock stays turned, and the moves before it can no longer be taken back. The Daily TriPeaks plays this way.',
          true: 'Undo takes a stock turn back, with its points and streak. Never in the Daily TriPeaks.',
        } },
      { key: 'stuck', label: 'No More Moves', choices: [[true, 'Say So'], [false, 'Say Nothing']],
        hint: 'Say so: as soon as no card on show goes on the waste, or on any card left in the stock, you are told, and can take back your last move or give up. Always on for the Daily TriPeaks.' },
    ],
    freecell: [
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], shared: [[2, '2'], [3, '3'], [4, '4']],
        hint: 'One plays alone, with hints. Two or more race on the same deal, each with their own cards; the computer takes any seat nobody fills.',
        sharedHint: 'A race: everyone is dealt the same cards and plays their own. The computer takes any seat nobody fills.' },
      { key: 'cells', label: 'Free Cells', choices: [[4, '4'], [3, '3'], [2, '2']],
        hint: 'Fewer free cells make it harder: with three a few deals cannot be won, with two a good many. Microsoft\u2019s deal numbers are the same whatever you choose. The Daily FreeCell always has four.' },
      { key: 'auto', label: 'Safe Cards Go Home', choices: [[true, 'By Themselves'], [false, 'By Hand']],
        hint: 'By themselves: a card no card still out could need (an Ace or a 2, or a card whose two cards of the other colour a rank below are home) goes home at once, as in Windows FreeCell. By hand: every card is played by you.' },
      { key: 'stuck', label: 'No More Moves', choices: [[true, 'Say So'], [false, 'Say Nothing']],
        hint: 'Say so: once nothing you could do would ever get another card home, you are told, and can take back your last move or give up. Always on for the Daily FreeCell.' },
    ],
    spider: [
      { key: 'players', label: 'Players', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], shared: [[2, '2'], [3, '3'], [4, '4']],
        hint: 'One plays alone. Two or more race on the same deal, each with their own cards; the computer takes any seat nobody fills (it plays one suit well, two or four suits poorly).',
        sharedHint: 'A race: everyone is dealt the same cards and plays their own. The computer takes any seat nobody fills.' },
      { key: 'suits', label: 'Suits', front: true, choices: [[1, 'One'], [2, 'Two'], [4, 'Four']],
        hint: 'One: eight runs of spades, and most deals can be won. Two: spades and hearts. Four: the two decks as they are; hard, and many deals cannot be won. The Daily Spider is always one suit.' },
      { key: 'scoring', label: 'Scoring', choices: [['time', 'Time'], ['points', 'Points']], when: (o) => o.players === 1,
        hint: 'Time: how long it takes. Points, as Windows Spider scores them: 500 to start, a point off for every move and deal, and 100 for each suit completed. Taking a move back does not give its point back.' },
      { key: 'stuck', label: 'No More Moves', choices: [[true, 'Say So'], [false, 'Say Nothing']],
        hint: 'Say so: once the stock is used up and nothing on the columns could ever turn a card over or complete a run, you are told, and can take back your last move or give up. Always on for the Daily Spider.' },
    ],
  };

  const SPEED = { label: 'Computer Speed', choices: [[false, 'Normal'], ['fast', 'Fast'], [true, 'Instant']] };
  // What a shared table does about players who leave or go quiet. The host sets these in the lobby.
  const COVER = { key: 'cover', label: 'Computer Replacement', choices: [[true, 'On'], [false, 'Off']], hint: 'On: the computer plays for anyone who leaves, until they come back. Off: the game waits for them.' };
  const LIMIT = { key: 'turnLimit', label: 'Turn Time Limit', choices: [[0, 'Off'], [30, '30 Seconds'], [60, '1 Minute'], [120, '2 Minutes']] };
  const TIMEOUT = { key: 'onTimeout', label: 'When Time Runs Out', choices: [['play', 'Play for Them'], ['leave', 'Treat as Left']], hint: 'Play for Them: one move is made and they stay in (three in a row counts as leaving).' };
  // Which decisions get twice the time, said under the limit once one is chosen.
  const SLOW_HINT = { bridge: 'Bidding and choosing a partner get twice as long.', poker: 'A big bet to call gets twice as long.' };
  const tableFields = (v) => [COVER].concat(GAMES[v.gameId].realtime ? []
    : v.turnLimit ? [Object.assign({}, LIMIT, { hint: SLOW_HINT[v.gameId] }), TIMEOUT] : [LIMIT]);

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem('ct.' + key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('ct.' + key, JSON.stringify(value)); } catch (e) { /* private mode */ } },
    del(key) { try { localStorage.removeItem('ct.' + key); } catch (e) { /* private mode */ } },
  };

  const saved = store.get('opts', {});
  // Once, for rules saved before the Queen of Spades became the only spade penalty by default:
  // a Custom set of Hearts rules made from the old British preset drops the K♠ and A♠ penalties.
  if (store.get('optsV', 0) < 2) {
    if (saved.hearts && saved.hearts.spades === true) { saved.hearts.spades = false; store.set('opts', saved); }
    store.set('optsV', 2);
  }
  const app = {
    boards: {}, // the day's boards as the server last gave them, by daily game (pickup, flutter, solitaire)
    dayBoards: {}, // any day's board as the server gave it, by daily game and day ('flutter/2026-12-07')
    name: store.get('name', ''),
    gameId: GAMES[store.get('game')] ? store.get('game') : 'hearts',
    // A saved preset is taken afresh from the game, so a preset that changes reaches everyone using it.
    opts: Object.fromEntries(Object.keys(GAMES).map((id) => {
      const mine = Object.assign({}, saved[id]), preset = GAMES[id].PRESETS && GAMES[id].PRESETS[mine.style];
      if (id === 'tripoley' && mine.spare === 'auction') mine.spare = 'bid'; // the sale is no longer offered: the open bidding is
      // Blackjack rules saved before it had rule sets: the set they match, or Custom.
      if (id === 'blackjack' && saved[id] && !mine.style) { const all = Object.assign({}, GAMES[id].defaults, mine), P = GAMES[id].PRESETS; mine.style = Object.keys(P).find((k) => Object.keys(P[k]).every((x) => all[x] === P[k][x])) || 'custom'; }
      // Rules saved as Custom only for help at the table (Penalty Cards Taken, before it stopped
      // counting as a rule): the rule set they match.
      if (mine.style === 'custom' && GAMES[id].PRESETS && GAMES[id].normalise && !(GAMES[id].bespoke && GAMES[id].bespoke(mine))) {
        const n = GAMES[id].normalise(Object.assign({}, mine)), P = GAMES[id].PRESETS;
        const match = Object.keys(P).find((k) => Object.keys(P[k]).every((x) => n[x] === P[k][x]));
        if (match) mine.style = match;
      }
      // Decks as the player count needs them (rules saved before Decks was a setting have none).
      return [id, CT.room.deckChoice(id, Object.assign({}, GAMES[id].defaults, mine, preset || null), 'players')];
    })),
    bots: store.get('bots', 4),
    quick: store.get('quick', false),
    page: 'home', // 'home' (choose a game), 'game' (join a table or start one), 'new' (rules for a new game) or 'results'
    res: { tab: null, game: 'all', list: null, failed: false, open: {}, menu: false, shared: null, sharedId: null }, // the Results page (open: results whose score sheet is showing)
    booted: false, // whether we know yet if there is a server to share tables through
    ask: null,    // a pending "what is your name?" prompt: { title, cta, then }
    past: {}, // the lists of previous days on a daily game's page, each daily's own: how many days of it are shown (none: shut), and the day opened up
    conn: null, view: null, server: null, rooms: [], solo: {}, mine: null, joinCode: null, down: false, busy: false,
    ui: { sel: [], drawer: false },
    // The player's own settings, kept on this device: hands run low to high unless flipped, and sound is on.
    prefs: { highFirst: store.get('highFirst', false) === true, sound: store.get('sound', true) !== false, keys: store.get('keys', true) !== false },
  };

  // ---------- options ----------

  // Apply one changed field, keeping the preset name honest: a preset sets its rules, and a
  // hand-edited rule either lands on a preset again or becomes "Custom".
  function applyOption(gameId, opts, key, value) {
    // Decks follow the player count where a game has a choice of them (CT.room.deckChoice).
    let next = CT.room.deckChoice(gameId, Object.assign({}, opts, { [key]: value }), key);
    if (value === undefined) delete next[key]; // (a setting of Advanced Rules taken away)
    const presets = GAMES[gameId].PRESETS, G = GAMES[gameId], adv = G.ADVANCED || [];
    // A setting of Advanced Rules the everyday settings can say as well is put their way (G.canon),
    // so that the rules can match a rule set again.
    if (adv.includes(key) && G.canon) next = G.canon(next);
    // Three-player Hearts has no passing across: the pattern chosen becomes the same one without it.
    // A pattern only five can play becomes Left, Right, Across, Hold for fewer (CT.hearts.fitPass).
    const fit = (o) => { if (gameId === 'hearts') o.passMode = CT.hearts.fitPass(o.players, o.passMode); return o; };
    // Tripoley's layout brings its own sequence stake (Rummoli boards have the 7, 8 and 9), which can be changed after.
    // And Rummoli's next suit: one of the other colour from the suit just played.
    if (gameId === 'tripoley' && key === 'layout') { next.run = value === 'rummoli' ? 7 : 8; next.newSuit = value === 'rummoli' ? 'colour' : 'any'; }
    // Buying cards leaves no double to rescue: the hidden rescue setting is turned off, so the rules can match a preset.
    if (gameId === 'blackjack' && key === 'double' && value === 'buy') next.rescue = false;
    if (gameId === 'blackjack' && key === 'holeCard' && value === 'both') next.insurance = false;
    if (gameId === 'bridge' && key === 'style') delete next.mini; // (the style alone says Minibridge)
    if (!presets) return next;
    // (A preset may change what the decks need, as Shed's cards dealt: they are judged again after it.)
    // A rule set is a whole set of rules: choosing one takes away anything set in Advanced Rules.
    if (key === 'style' && presets[value]) for (const k of adv) delete next[k];
    if (key === 'style') return fit(presets[value] ? CT.room.deckChoice(gameId, Object.assign(next, presets[value]), 'players') : next);
    const keys = Object.keys(Object.values(presets)[0]);
    const was = next.passMode;
    fit(next);
    if (keys.includes(key) || next.passMode !== was || adv.includes(key)) {
      // (Matched on the rules as played, where a game tidies them: a setting hidden by another, such as
      // Pineapple's throw with two hole cards, does not stop a match.)
      const E = GAMES[gameId], norm = E && E.normalise ? E.normalise(Object.assign({}, next)) : next;
      // (Nor does one hidden by another setting: Hearts' moon rules with the moon off.)
      const shown = new Set(fieldsFor(gameId, norm).map((f) => f.key)), hidden = (k) => !shown.has(k) && SCHEMA[gameId].some((f) => f.key === k);
      const match = Object.keys(presets).find((name) => keys.every((k) => hidden(k) || presets[name][k] === norm[k]));
      if (match && !(G.bespoke && G.bespoke(next))) for (const k of keys) if (hidden(k)) next[k] = presets[match][k];
      // (Rules with anything set in Advanced Rules are no rule set's, whatever else they match.)
      next.style = (G.bespoke && G.bespoke(next)) || !match ? 'custom' : match;
    }
    return next;
  }

  // Some rules only apply to one style (the player count only matters in Singapore Bridge).
  // Five-Card Draw, Seven-Card Stud and Razz have no board, blinds of Hold'em's kind or straddle: of
  // Poker's settings they keep their own (stud) and these.
  const POKER_SHARED = ['style', 'chips', 'rebuy', 'hands', 'guide', 'tellHand'];
  // (A setting that Advanced Rules has taken over, `bespoke`, gives way to it: Shed's Threes to its card effects.)
  const fieldsFor = (gameId, opts) => SCHEMA[gameId].filter((f) => (!f.when || f.when(opts))
    && !(f.bespoke && opts[f.bespoke] !== undefined)
    && !(gameId === 'poker' && GAMES.poker.boardless(opts) && !f.stud && !POKER_SHARED.includes(f.key)))
    // (and one named for its usual card is named for what it does: Shed's Tens, with the burn on Aces)
    .map((f) => (f.relabel && opts[f.relabel[0]] !== undefined ? Object.assign({}, f, { label: f.relabel[1] || f.label }, f.relabel[2] || {}) : f));
  const choiceText = (field, value) => { const c = field.choices.find((x) => x[0] === value); return c ? c[1] : field.old && field.old[value] ? field.old[value] : field.odd ? field.odd(value) : String(value); };

  const placeText = (k) => k + (['th', 'st', 'nd', 'rd'][k % 100 > 10 && k % 100 < 14 ? 0 : k % 10] || 'th');

  function rulesSummary(gameId, opts) {
    return fieldsFor(gameId, opts).filter((f) => !f.grid).map((f) => [f.label, choiceText(f, opts[f.key])]).concat(advancedSummary(gameId, opts));
  }
  // The rules as a table shows them, led by what makes them differ from their rule set (or from
  // the usual rules), if anything does. (Not part of what a player is shown again when the host
  // changes something: the rows themselves say that.)
  function rulesShown(gameId, opts) {
    const d = changesFrom(gameId, opts);
    return (d.rows.length ? [[`Changed From ${d.name}`, d.rows.map((r) => r[0]).join(', ')]] : []).concat(rulesSummary(gameId, opts));
  }
  const tableSummary = (v) => (v.hosted ? tableFields(v).map((f) => [f.label, choiceText(f, v[f.key])]) : []);

  // Everything a player agrees to by sitting at a shared table, as rows of words: the game, its
  // rules, what happens to a player who goes, and who sees the result. Kept as it stood when the
  // player last saw it (app.rulesSeen), so that a host changing any of it can be shown up.
  const tableRules = (v) => [['Game', GAMES[v.gameId].name]].concat(rulesSummary(v.gameId, v.options), tableSummary(v),
    v.hosted ? [['Who Can Join', v.public ? 'Public: Listed for Everyone' : 'Private: Link or Code Only']] : []);
  function rulesChanged(seen, now) {
    const before = new Map(seen.map(([k, val]) => [k, String(val)]));
    return now.filter(([k, val]) => before.get(k) !== String(val)).map(([k, val]) => ({ label: k, now: val, was: before.has(k) ? before.get(k) : null }));
  }

  // The Blackjack rule sets whose tables tell their own How to Play, from their pages.
  const OWN_PAGE = { pontoon: 'pontoon', spanish: 'spanish-21' };
  // A Shed table with its card effects moved (Advanced Rules): How to Play's line naming the 2s and
  // 10s gives way to one that says where each effect is listed.
  function shedHow(v, how) {
    if (!how || v.gameId !== 'shed' || !v.options || !GAMES.shed.bespoke || !GAMES.shed.bespoke(v.options)) return how;
    return how.map((line) => (typeof line === 'string' && line.startsWith('A 2 goes on anything') ? 'Four of a kind burns the pile. What each card does at this table is under What the Cards Do in the Rules below.' : line));
  }
  function variantName(gameId, opts) {
    const f = SCHEMA[gameId][0];
    if (gameId === 'bridge') return opts.style === 'singapore' ? 'Singapore Bridge' : opts.style === 'mini' ? 'Minibridge' : 'Contract Bridge';
    if (gameId === 'tripoley' && (opts.layout === 'rummoli' || opts.style === 'rummoli')) return 'Rummoli';

    if (gameId === 'hearts') return opts.style === 'custom' ? 'Hearts (Custom Rules)' : `Hearts, ${choiceText(f, opts.style)}`;
    if (gameId === 'poker') return opts.style === 'custom' ? 'Poker (Custom Rules)' : choiceText(f, opts.style);
    if (gameId === 'contract') {
      const names = { liverpool: 'Liverpool Rummy', shanghai: 'Shanghai Rummy', jamaica: 'Jamaican Kalooki' }, key = opts.contracts || opts.style;
      return Object.prototype.hasOwnProperty.call(names, key) ? names[key] : 'Contract Rummy';
    }
    if (gameId === 'shed') return opts.style === 'custom' ? 'Shed (Custom Rules)' : `Shed, ${choiceText(f, opts.style)}`;
    if (gameId === 'blackjack') return ['pontoon', 'freebet', 'spanish'].includes(opts.style) ? choiceText(f, opts.style) : 'Blackjack';
    return GAMES[gameId].name;
  }

  // `off`: choices not on offer just now (One deck for more players than one deck deals to).
  // `changed`: the setting differs from the rule set (or the usual rules), and its label says so.
  function field(f, value, onChange, disabled, off, changed) {
    // Every choice is a row of our own buttons: no browser dropdowns. A value none of them is (a
    // target set under Other) is shown lit after them; a field with `other` offers any value by steps.
    const key = f.hintKey || f.label, isChoice = f.choices.some((c) => c[0] === value);
    const otherOpen = !!f.other && ((value != null && !isChoice) || (app.ui.others || []).includes(key));
    const choices = !f.other && f.odd && value != null && !isChoice && !(f.old && f.old[value]) ? f.choices.concat([[value, f.odd(value)]]) : f.choices;
    const tight = choices.every((c) => String(c[1]).length <= 2);
    const buttons = choices.map(([v, text]) =>
      h('button', { type: 'button', class: v === value ? 'on' : off && off.includes(v) ? 'off' : '', disabled: disabled || (!!off && off.includes(v)), 'aria-pressed': String(v === value), onclick: () => onChange(v) }, rich(text)));
    if (f.other) {
      buttons.push(h('button', { type: 'button', class: otherOpen && !isChoice ? 'on' : '', disabled, 'aria-pressed': String(otherOpen && !isChoice), 'aria-expanded': String(otherOpen),
        onclick: () => { app.ui.others = (app.ui.others || []).filter((k) => k !== key).concat(otherOpen && isChoice ? [] : [key]); render(); } }, 'Other'));
    }
    // A rule set's name for rules that match none (Custom) is a state, not a choice: shown lit, not pressed.
    if (f.old && value != null && !isChoice && f.old[value]) buttons.push(h('span', { class: 'segstate', 'aria-current': 'true' }, f.old[value]));
    // pairs: two to a row, for four long choices that would otherwise wrap three and one.
    const control = h('div', { class: 'seg' + (tight ? ' tight' : '') + (f.pairs ? ' pairs' : ''), role: 'group', 'aria-label': f.label }, buttons);
    const step = (d) => {
      const to = Math.max(f.other.min, Math.min(f.other.max, (Number(value) || f.other.start) + d));
      return h('button', { type: 'button', class: 'btn small', disabled: disabled || to === value, 'aria-label': `${d < 0 ? 'Less' : 'More'} by ${Math.abs(d)}`, onclick: () => onChange(to) }, `${d < 0 ? '−' : '+'}${Math.abs(d)}`);
    };
    const stepper = otherOpen ? h('div', { class: 'ptstep other' }, f.other.steps.slice().reverse().map((d) => step(-d)),
      h('b', { 'aria-live': 'polite' }, f.odd ? f.odd(value) : String(value)), f.other.steps.map((d) => step(d))) : null;
    // A rule set's own line (what Pontoon is), then what holds for every set.
    const about = f.about && f.about[value], hint = [about, f.hint].filter(Boolean).join(' ');
    return h('div', { class: 'field' },
      h('span', { class: 'flabel' }, f.label, changed ? h('span', { class: 'chg', title: 'Changed' }, h('span', { class: 'vh' }, ' (Changed)')) : null),
      control, stepper, hint ? hintEl(about ? `${key}:${value}` : key, hint) : null);
  }
  // A hint of more than a couple of lines shows its first sentence, and the rest at a tap (More),
  // so that a long list of rules on a phone is the rules, not paragraphs. Opened ones stay open.
  function hintEl(key, text) {
    const cut = text.length > 130 ? text.slice(40).search(/[.:] [A-Z]/) : -1, open = (app.ui.hints || []).includes(key);
    if (cut < 0 || cut + 41 > text.length - 30 || open) return h('p', { class: 'hint' }, text);
    const more = () => { app.ui.hints = (app.ui.hints || []).concat(key); render(); };
    return h('p', { class: 'hint' }, text.slice(0, cut + 41), ' ', h('button', { type: 'button', class: 'more', 'aria-label': `More About ${key.replace(/^\w+:/, '').replace(/:.*$/, '')}`, onclick: more }, 'More'));
  }

  // The longer lists of rules under headings, in this order. A setting not named here comes
  // first, under none.
  const GROUPS = {
    poker: [['The Cards', ['hole', 'discard', 'exactlyTwo', 'deck', 'split', 'drawMax']], ['Betting', ['bet', 'limit', 'forced', 'ante', 'straddle', 'sb', 'blindsUp', 'openPair', 'bomb', 'runout']],
      ['Chips', ['chips', 'rebuy', 'hands']], ['Help at the Table', ['guide', 'tellHand']]],
    hearts: [['Play', ['firstLead', 'heartsLead', 'safeFirstTrick']], ['Passing', ['passMode', 'passCount']], ['Points', ['@pointsNote', 'spot', 'spades', 'jack', 'ten']],
      ['The Moon', ['moon', 'moonEnds', 'moonScore', '@moonNote', 'sun']], ['The Game', ['target', 'exact', 'tie']], ['Help at the Table', ['showTaken', 'autoLast']]],
    shed: [['The Cards', ['decks', 'dealt', 'jokers']], ['What the Cards Do', ['@cards', 'challenge', 'stack', 'ten', 'threeBurn']],
      ['Play', ['first', 'swap', 'mustPlay', 'takeUp', 'burnAgain', 'jump']]],
    blackjack: [['The Table', ['hands', 'chips', 'decks', 'deck']], ['The Dealer', ['soft17', 'holeCard', 'ties', 'insurance']],
      ['Doubling and Splitting', ['double', 'rescue', 'das', 'splitTo', 'splitAces', 'splitTens', 'free']], ['Your Hand', ['surrender', 'standMin', 'always21']],
      ['Payouts', ['pays', 'charlie', 'bonuses', 'side']]],
    rummy: [['The Game', ['target', 'scoring', 'double']], ['Melds', ['ace', 'layoff', 'jokers']], ['The Stock', ['reshuffle', 'lastDiscard']]],
    tripoley: [['The Game', ['deals', 'chips', 'rebuy', 'end']], ['The Layout', ['layout', 'run', 'hearts', 'corners', 'cornerBet']], ['Poker', ['betting', 'bet', 'limit', 'spare']],
      ['The Rummy', ['play', 'lead', 'newSuit', 'order']], ['Help at the Table', ['guide', 'tellHand']]],
  };
  // (`extras`: things that are not settings, named in GROUPS with an @, as Shed's card grid.)
  function grouped(gameId, fields, one, extras) {
    const groups = GROUPS[gameId];
    if (!groups) return fields.map(one);
    const named = new Set([].concat(...groups.map((g) => g[1])));
    const extra = (k) => (extras && extras[k] ? extras[k]() : null);
    return [fields.filter((f) => !named.has(f.key)).map(one)].concat(groups.map(([title, keys]) => {
      const mine = keys.flatMap((k) => (k[0] === '@' ? [extra(k.slice(1))] : fields.filter((f) => f.key === k).map(one))).filter(Boolean);
      return mine.length ? [h('h3', { class: 'group' }, title), mine] : null;
    }));
  }

  // What makes these rules differ from a rule set: the one chosen, or for Custom rules the one they
  // are nearest, or for a game without rule sets its usual rules. The settings that are not rules
  // (the players, the decks, which game this is) are left out. { name, base, rows: [[label, value]],
  // keys: the settings that differ }.
  const NOT_RULES = ['players', 'decks', 'decksChosen', 'showTaken', 'guide', 'tellHand', 'autoLast']; // and help at the table, which changes no rule
  // Which game this is, where a setting says it (Singapore Bridge, Shanghai Rummy, Rummoli): never a change, kept by Back to.
  const VARIANT = { bridge: 'style', contract: 'contracts', tripoley: 'layout' };
  // (Decks follow the players only where a game has a choice of them; Blackjack's shoe is a rule like any other.)
  const notRules = (gameId) => NOT_RULES.filter((k) => (k !== 'decks' && k !== 'decksChosen') || GAMES[gameId].decksFor).concat(VARIANT[gameId] || []);
  const kept = (gameId, opts) => Object.fromEntries(notRules(gameId).filter((k) => opts[k] !== undefined).map((k) => [k, opts[k]]));
  // The usual rules for this game: its defaults, as the variant chosen has them.
  const usual = (gameId, keep) => { const v = VARIANT[gameId], o = Object.assign({}, GAMES[gameId].defaults, keep); return v && keep[v] !== undefined ? applyOption(gameId, o, v, keep[v]) : o; };
  function changesFrom(gameId, opts) {
    const G = GAMES[gameId], first = SCHEMA[gameId][0], P = first.preset ? G.PRESETS : null;
    const norm = (o) => (G.normalise ? G.normalise(Object.assign({}, o)) : Object.assign({}, G.defaults, o));
    const now = norm(opts), keep = kept(gameId, opts), skip = notRules(gameId);
    const baseFor = (name) => (name ? applyOption(gameId, Object.assign({}, G.defaults, keep), 'style', name) : usual(gameId, keep));
    const diff = (base) => {
      const was = norm(base), rows = [];
      for (const f of fieldsFor(gameId, opts)) {
        // (Shed's everyday card settings are told as the cards, below.)
        if (f.preset || f.grid || skip.includes(f.key) || rows.some((r) => r.key === f.key)) continue;
        if (JSON.stringify(now[f.key]) !== JSON.stringify(was[f.key])) rows.push({ key: f.key, row: [f.label, choiceText(f, now[f.key] !== undefined ? now[f.key] : opts[f.key])] }); // (as played)
      }
      return rows.concat(advancedDiff(gameId, now, was).map((row) => ({ key: null, row })));
    };
    // (A style of its own with no preset, as Five-Card Draw, is measured against its own usual rules.)
    const own = opts.style !== 'custom' && first.preset && first.choices.some((c) => c[0] === opts.style);
    const names = P ? (P[opts.style] || own ? [opts.style] : Object.keys(P)) : [null];
    let best = null;
    for (const name of names) { const rows = diff(baseFor(name)); if (!best || rows.length < best.list.length) best = { base: name, list: rows }; }
    best.rows = best.list.map((r) => r.row);
    best.keys = best.list.map((r) => r.key).filter(Boolean);
    delete best.list;
    best.name = best.base ? `${choiceText(first, best.base)}${/rules$/i.test(choiceText(first, best.base)) ? '' : ' Rules'}` : 'the Usual Rules';
    return best;
  }
  // The rules put back as their rule set (or the usual rules) has them, players and decks kept.
  function resetRules(gameId, opts, base) {
    const G = GAMES[gameId], keep = kept(gameId, opts);
    return base ? applyOption(gameId, Object.assign({}, G.defaults, keep, { style: base }), 'style', base) : usual(gameId, keep);
  }
  // Rules saved as Custom that a rule set covers once its hidden settings are left out (Hearts' moon
  // rules with the moon off, say): that set again, matched as a change made now would be.
  for (const id of Object.keys(app.opts)) {
    const o = app.opts[id], P = GAMES[id].PRESETS;
    if (!P || o.style !== 'custom') continue;
    const k = Object.keys(Object.values(P)[0]).find((x) => o[x] !== undefined);
    if (k) app.opts[id] = applyOption(id, o, k, o[k]);
  }
  const changeCount = (n) => `${n} Change${n === 1 ? '' : 's'}`;
  function changesBox(gameId, opts, onChange, disabled, d) {
    return h('div', { class: 'changes' },
      h('span', { class: 'flabel' }, `Changed From ${d.name}`),
      h('dl', { class: 'rules' }, d.rows.map(([k, val]) => [h('dt', null, k), h('dd', null, rich(val))])),
      button(`Back to ${d.name}`, () => onChange(resetRules(gameId, opts, d.base)), 'small', disabled));
  }

  // `shared` is a table other people can join, where a field may offer fewer choices (no game for one).
  // A game with rule sets shows the set and the players; a game without them, the players, the
  // decks and which game it is. Everything else is under Customise the Rules, led by what differs
  // from the set chosen (or the usual rules), and at its foot, shut away, Advanced Rules for the
  // games that have them. Shed's cards are a grid of their own, under What the Cards Do.
  function optionsPanel(gameId, opts, onChange, disabled, shared) {
    const fields = fieldsFor(gameId, opts).map((f) => (shared && f.shared ? Object.assign({}, f, { choices: f.shared, hint: f.sharedHint || f.hint }) : f));
    const set = (key) => (value) => onChange(applyOption(gameId, opts, key, value));
    const G = GAMES[gameId], norm = G.decksFor ? G.normalise(opts) : null, need = norm ? G.decksFor(norm.players, norm) : 1;
    const d = changesFrom(gameId, opts), changed = new Set(d.keys);
    const one = (f) => field(Object.assign({}, f, { hintKey: `${gameId}:${f.label}` }), opts[f.key], set(f.key), disabled, f.key === 'decks' && need > 1 ? [1] : null, changed.has(f.key));
    const extras = {
      cards: gameId === 'shed' ? () => h('div', { class: 'cardsdo' }, h('p', { class: 'hint first' }, SHED_CARDS_HINT), shedEffects(opts, onChange, disabled)) : null,
      // (Hearts' everyday points give way to Advanced Rules' points: said where they were.)
      pointsNote: gameId === 'hearts' && opts.points !== undefined ? () => h('p', { class: 'hint aside' }, 'Heart values, spade penalties and the J♦ are set card by card under Advanced Rules: Card Points, below.') : null,
      moonNote: gameId === 'hearts' && opts.points !== undefined && G.normalise(opts).moon ? () => h('p', { class: 'hint aside' }, 'With card points of the table’s own, a moon always goes to everyone else.') : null,
    };
    const opened = (app.ui.rulesOpen || {})[gameId], advOpened = (app.ui.advOpen || {})[gameId];
    const remember = (which) => (e) => { app.ui[which] = Object.assign({}, app.ui[which], { [gameId]: e.target.open }); };
    const custom = opts.style === 'custom', withSets = !!fields[0].preset;
    const front = withSets ? [fields[0]].concat(fields.filter((f) => f.key === 'players'))
      : fields.filter((f) => f.front || ['players', 'decks', VARIANT[gameId]].includes(f.key));
    const rest = fields.filter((f) => !front.includes(f) && !f.grid);
    const adv = ADVANCED[gameId];
    if (!rest.length && !adv) return h('div', { class: 'options' }, front.map(one));
    return h('div', { class: 'options' },
      front.map(one),
      h('details', { class: 'custom', open: custom || opened || (!withSets && d.rows.length > 0), ontoggle: remember('rulesOpen') },
        h('summary', null, custom ? 'Custom Rules' : 'Customise the Rules',
          d.rows.length ? h('span', { class: 'count' }, ` · ${changeCount(d.rows.length)}${custom ? ` From ${d.name}` : ''}`) : null),
        d.rows.length ? changesBox(gameId, opts, onChange, disabled, d) : null,
        grouped(gameId, rest, one, extras),
        adv ? h('details', { class: 'adv', open: advOpened || G.ADVANCED.some((k) => opts[k] !== undefined), ontoggle: remember('advOpen') },
          h('summary', null, adv.title),
          h('p', { class: 'hint first' }, adv.hint),
          adv.panel(opts, onChange, disabled)) : null));
  }

  // ---------- Advanced Rules ----------
  // Bespoke settings for the keen, shut away at the foot of Customise the Rules: Shed's card
  // effects on any ranks, Hearts' points for any card. The game checks them (normalise), so a table
  // set up by anyone plays only what can be played; here they are refused as they are chosen.
  const rankText = (r) => (r === 'T' ? '10' : r);
  const EFFECT_TEXT = {
    reset: ['Goes on Anything, Anything Follows', 'Goes on Anything', 'Go on Anything'],
    burn: ['Burns the Pile', 'Burns', 'Burn'],
    copy: ['Copies the Card Beneath', 'Copies', 'Copy'],
    lower: ['Next Player Goes the Same or Lower', 'Same or Lower', 'Make the Next Player Go the Same or Lower'],
    under: ['Next Player Goes Lower Only', 'Lower Only', 'Make the Next Player Go Lower'],
    skip: ['Next Player Misses a Go', 'Skips', 'Skip'],
    see: ['See-Through: Play on the Card Beneath', 'See-Through', 'Are See-Through'],
    reverse: ['Changes Direction', 'Reverses', 'Reverse'],
  };
  // Words joined as a sentence would: "2s", "2s and 3s", "2s, 3s and Kings".
  const andList = (list) => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0] || '');
  // A choice of two or three, as pills: for the few settings that go with a card's power.
  function pills(label, choices, value, onPick, disabled) {
    return h('div', { class: 'pillrow' }, h('span', { class: 'plabel' }, label),
      h('div', { class: 'pills', role: 'group', 'aria-label': label }, choices.map(([v, text]) =>
        h('button', { type: 'button', class: v === value ? 'on' : '', disabled, 'aria-pressed': String(v === value), onclick: () => (v === value ? null : onPick(v)) }, text))));
  }

  // Shed: every rank as a card, with what it does under it. Choosing one opens what it can do
  // instead: any power, on as many ranks as you like, or none.
  function shedEffects(opts, onChange, disabled) {
    const S = GAMES.shed, o = S.normalise(opts), f = S.effects(o), R = [...CT.cards.RANKS], codes = S.ranksOf(opts);
    const setCodes = (text) => { const why = S.checkRanks(text); if (why) return toast(why); onChange(applyOption('shed', opts, 'ranks', text)); };
    const give = (r, k) => { const i = R.indexOf(r); setCodes(codes.slice(0, i) + (k ? S.CODES[k] : '-') + codes.slice(i + 1)); };
    const say = (k, r) => (!k ? 'Plays as its value, and does nothing more.'
      : k === 'reset' ? 'Goes on any card, and any card can follow it.'
        : k === 'burn' ? 'Goes on any card and burns the pile, out of the game.'
          : k === 'copy' ? `Goes on any card and copies the card beneath it${f.copyAll ? ', and what that card does' : ', as a card of that value only'}.`
            : k === 'lower' || k === 'under' ? (r === '2' ? 'Nothing is lower than a 2.' : `The next player must play ${k === 'under' ? 'lower than' : 'the same as or lower than'} ${S.rankName(r)}.`)
              : k === 'skip' ? 'The next player misses a go.'
                : k === 'see' ? 'Goes on any card, and the next player plays on the card beneath it.'
                  : 'Play changes direction.');
    const wrap = h('div', { class: 'cardfx' });
    const tile = (r, pick) => {
      const k = f.by[r] || null;
      return h('button', { type: 'button', class: `fxtile${k ? ' has pw-' + k : ''}${r === pick ? ' sel' : ''}`, 'aria-pressed': String(r === pick), 'aria-label': `${S.ranksName(r)}: ${k ? EFFECT_TEXT[k][0] : 'Ordinary'}`,
        onclick: () => { app.ui.shedPick = r === pick ? null : r; draw(); } },
        h('span', { class: 'fxcard' }, rankText(r)),
        h('span', { class: 'fxtag' }, k ? EFFECT_TEXT[k][1] : 'Ordinary'));
    };
    // Move a power from the one rank that has it to this one, in one go (the only card that goes on anything, say).
    const move = (r, k) => { const from = R.indexOf(f[k][0]), at = R.indexOf(r), c = [...codes]; c[from] = '-'; c[at] = S.CODES[k]; setCodes(c.join('')); };
    const editor = (r) => {
      const mine = f.by[r] || null;
      // The only card that goes on anything, or the only one that burns, keeps it until another card has it.
      const last = mine && S.NEEDED.includes(mine) && f[mine].length === 1;
      return h('div', { class: 'fxedit' },
        h('h4', null, `What ${S.ranksName(r)} Do`),
        last ? h('p', { class: 'hint' }, `The only card that ${mine === 'reset' ? 'goes on anything' : 'burns the pile'}: give another card that, or move it there from its own list, and then this one can change.`) : null,
        h('div', { class: 'fxrows', role: 'group', 'aria-label': `What ${S.ranksName(r)} Do` }, [null].concat(S.POWERS).map((k) => {
          const on = k === mine, off = !on && (last || ((k === 'lower' || k === 'under') && r === '2'));
          // Which other cards have this power already, and for a power only one card has (that the game needs), moving it here.
          const others = k ? f[k].filter((x) => x !== r) : [], lone = !on && k && S.NEEDED.includes(k) && f[k].length === 1 && !last;
          const note = others.length ? `${on ? 'Also' : 'Now'} on ${andList(others.map(S.ranksName))}` : '';
          return h('div', { class: 'fxline' },
            h('button', { type: 'button', class: `fxrow${on ? ' on' : ''}${k ? ' pw-' + k : ''}`, disabled: disabled || off, 'aria-pressed': String(on), onclick: () => (on ? null : give(r, k)) },
              h('span', { class: 'fxdot', 'aria-hidden': 'true' }),
              h('span', { class: 'fxtext' }, h('b', null, k ? EFFECT_TEXT[k][0] : 'Ordinary'), h('small', null, say(k, r))),
              note ? h('span', { class: 'fxnote' }, note) : null,
              on ? h('span', { class: 'fxcheck', 'aria-hidden': 'true' }, '✓') : null),
            lone ? h('button', { type: 'button', class: 'fxmove', disabled, 'aria-label': `Move ${EFFECT_TEXT[k][0]} Here From ${S.ranksName(f[k][0])}`, onclick: () => move(r, k) }, 'Move Here') : null);
        })),
        mine === 'copy' ? pills('Every Copying Card Copies', [['power', 'The Card and What It Does'], ['value', 'The Card Only']], f.copyAll ? 'power' : 'value', (v) => onChange(applyOption('shed', opts, 'three', v)), disabled) : null);
    };
    // Back to the usual cards: each effect still in play on the card it is usually on (8s skip rather than see through).
    const usual = R.map((r) => { const k = S.POWERS.find((e) => S.USUAL[e] === r && f[e].length && !(e === 'see' && f.skip.length)); return k ? S.CODES[k] : '-'; }).join('');
    const draw = keepRoom(() => {
      const pick = R.includes(app.ui.shedPick) ? app.ui.shedPick : null;
      wrap.replaceChildren(...[
        h('div', { class: 'fxgrid' }, R.map((r) => tile(r, pick))),
        pick ? editor(pick) : h('p', { class: 'hint fxprompt' }, 'Choose a card to change what it does.'),
        opts.ranks !== undefined ? button('Back to the Usual Cards', () => onChange(applyOption('shed', opts, 'ranks', usual)), 'small', disabled) : null].filter(Boolean));
    });
    draw();
    return wrap;
  }

  // A panel that draws itself again (a card chosen, or put back) does not let the page get shorter
  // under the finger: near its foot, room is made there, so that nothing on the screen moves.
  const keepRoom = (draw) => () => {
    const y = window.scrollY;
    holdHeight();
    draw();
    roomFor(y);
    if (window.scrollY !== y) window.scrollTo(0, y);
  };
  // The page is held at its height while it is drawn again, so that it never gets shorter under
  // the finger (a browser would scroll it up to fit, at once or, on an iPhone, a moment later), and
  // then given room enough at its foot to stay where it is, scrolled to `y`, and no more.
  // Which section of the page a control is in (its place among them), and where that is on the screen.
  function sectionOf(el) {
    const sheet = el.closest('.sheet');
    return sheet ? { section: Array.from(root.querySelectorAll('.sheet')).indexOf(sheet), sectionTop: sheet.getBoundingClientRect().top } : { section: -1 };
  }
  function holdHeight() { root.style.minHeight = `${root.offsetHeight}px`; }
  function roomFor(y) {
    const top = root.getBoundingClientRect().top + window.scrollY, below = Math.max(0, document.documentElement.scrollHeight - top - root.offsetHeight);
    const need = Math.ceil(y + window.innerHeight - top - below);
    root.style.minHeight = need > 0 ? `${need}px` : '';
  }

  // Hearts: the whole deck, suit by suit, each card with its points under it. Choosing one opens
  // what it is worth, from a bonus of 50 to a penalty of 50, under the deck (not under its suit, so
  // that nothing moves under a finger). On a phone the deck is shown a suit at a time.
  function heartsPoints(opts, onChange, disabled) {
    const H = GAMES.hearts, o = H.normalise(opts), t = H.pointsOf(opts), R = [...CT.cards.RANKS], SYM = CT.cards.SYM;
    const signed = (x) => (x < 0 ? '−' + -x : x > 0 ? '+' + x : '0');
    const setTable = (table) => { const text = H.textOf(table), why = H.checkPoints(text, o); if (why) return toast(why); onChange(applyOption('hearts', opts, 'points', text)); };
    const setCard = (c, v) => setTable(Object.assign({}, t, { [c]: Math.max(H.PTS[0], Math.min(H.PTS[1], v)) }));
    const hearts = R.map((r) => t[r + 'H'] || 0), face = hearts.every((v, i) => v === i + 2), each = hearts.every((v) => v === hearts[0]) ? hearts[0] : null;
    const fill = (list) => { const table = Object.assign({}, t); R.forEach((r, i) => { table[r + 'H'] = list[i]; }); setTable(table); };
    // (A 2 taken out for three or five players is never dealt: its points count for nothing.)
    const dealt = new Set(H.dealtDeck(o.players, o)), vals = [...dealt].map((c) => t[c] || 0);
    const pen = vals.filter((v) => v > 0).reduce((a, b) => a + b, 0), bonus = -vals.filter((v) => v < 0).reduce((a, b) => a + b, 0);
    const suitPen = (su) => R.map((r) => r + su).filter((c) => dealt.has(c)).reduce((a, c) => a + (t[c] || 0), 0);
    const moonSet = o.moonPts !== undefined;
    const wrap = h('div', { class: 'cardpts' });
    const tile = (c, pick) => {
      const v = t[c] || 0, red = c[1] === 'H' || c[1] === 'D', out = !dealt.has(c);
      return h('button', { type: 'button', class: `pttile${v > 0 ? ' ptpen' : v < 0 ? ' ptbonus' : ''}${c === pick ? ' sel' : ''}${out ? ' out' : ''}`, disabled: out, 'aria-pressed': String(c === pick),
        'aria-label': `${CT.cards.label(c)}: ${out ? `Not Dealt With ${o.players} Players` : v ? signed(v) + ' Points' : 'Nothing'}`, onclick: () => { app.ui.heartsPick = c === pick ? null : c; draw(); } },
        h('span', { class: `ptcard${red ? ' red' : ''}` }, h('b', null, rankText(c[0])), h('i', null, SYM[c[1]])),
        h('span', { class: 'ptval' }, out ? 'Out' : v ? signed(v) : ' '));
    };
    const editor = (c) => {
      const v = t[c] || 0;
      const step = (d) => h('button', { type: 'button', class: 'btn small', disabled: disabled || v + d < H.PTS[0] || v + d > H.PTS[1], 'aria-label': d < 0 ? 'One Less' : 'One More', onclick: () => setCard(c, v + d) }, d < 0 ? '−' : '+');
      return h('div', { class: 'fxedit' },
        h('h4', null, `The ${CT.cards.label(c)} Is Worth`),
        h('div', { class: 'ptstep' }, step(-1), h('b', { 'aria-live': 'polite', class: v > 0 ? 'ptpen' : v < 0 ? 'ptbonus' : '' }, signed(v)), step(1)),
        h('div', { class: 'pills quick', role: 'group', 'aria-label': 'Quick Values' }, [-50, -10, -5, 0, 1, 2, 5, 7, 10, 13, 25, 50].map((x) =>
          h('button', { type: 'button', class: x === v ? 'on' : '', disabled, 'aria-pressed': String(x === v), onclick: () => (x === v ? null : setCard(c, x)) }, signed(x)))),
        // (The same words whatever the card is worth, so that nothing below moves as it changes.)
        h('p', { class: 'hint' }, 'More than nothing is a penalty for whoever takes it. Less than nothing is a bonus: it comes off their score, and plays no part in shooting the moon.'));
    };
    const moonStep = (d) => {
      const to = Math.max(H.MOON_PTS[0], Math.min(H.MOON_PTS[1], o.moonPts + d));
      return h('button', { type: 'button', class: 'btn small', disabled: disabled || to === o.moonPts, 'aria-label': `${d < 0 ? 'Less' : 'More'} for the Moon by ${Math.abs(d)}`, onclick: () => onChange(applyOption('hearts', opts, 'moonPts', to)) }, `${d < 0 ? '−' : '+'}${Math.abs(d)}`);
    };
    const draw = keepRoom(() => {
      const pick = app.ui.heartsPick && /^[2-9TJQKA][SHDC]$/.test(app.ui.heartsPick) && dealt.has(app.ui.heartsPick) ? app.ui.heartsPick : null;
      const suit = pick ? pick[1] : /^[SHDC]$/.test(app.ui.heartsSuit) ? app.ui.heartsSuit : 'H';
      wrap.replaceChildren(...[
        pills('All the Hearts', [['1', 'One Each'], ['face', 'Face Value'], ['0', 'Nothing']], each === 1 ? '1' : face ? 'face' : each === 0 ? '0' : null,
          (k) => fill(k === 'face' ? R.map((_, i) => i + 2) : Array(13).fill(k === '1' ? 1 : 0)), disabled),
        // (A suit at a time on a phone: these choose which. Each says what its cards come to.)
        h('div', { class: 'pills ptsuittabs', role: 'group', 'aria-label': 'Suit' }, ['H', 'S', 'D', 'C'].map((su) => {
          const n = suitPen(su);
          return h('button', { type: 'button', class: su === suit ? 'on' : '', 'aria-pressed': String(su === suit), onclick: () => { app.ui.heartsSuit = su; if (pick && pick[1] !== su) app.ui.heartsPick = null; draw(); } },
            h('span', { class: su === 'H' || su === 'D' ? 'red' : '' }, SYM[su]), n ? ` ${signed(n)}` : '');
        })),
        h('div', { class: 'ptsuits' }, ['H', 'S', 'D', 'C'].map((su) => h('div', { class: 'ptsuit' + (su === suit ? ' cur' : '') }, R.map((r) => tile(r + su, pick))))),
        pick ? editor(pick) : h('p', { class: 'hint fxprompt' }, 'Choose a card to set what it is worth.'),
        h('p', { class: 'hint' }, `A hand holds ${pen} penalty point${pen === 1 ? '' : 's'} and ${bonus} off in bonuses.`),
        o.moon ? pills('A Moon Is Worth', [[false, `Every Penalty Point (${pen})`], [true, 'A Set Amount']], moonSet, (v) => onChange(applyOption('hearts', opts, 'moonPts', v ? pen : undefined)), disabled) : null,
        o.moon && moonSet ? h('div', { class: 'ptstep moon' }, h('span', { class: 'plabel' }, 'Moon'), moonStep(-10), moonStep(-1), h('b', { 'aria-live': 'polite' }, `${o.moonPts} Points`), moonStep(1), moonStep(10)) : null,
        o.moon && moonSet ? h('div', { class: 'pills quick', role: 'group', 'aria-label': 'Quick Values for the Moon' }, [26, 50, 100, 200].map((x) =>
          h('button', { type: 'button', class: x === o.moonPts ? 'on' : '', disabled, 'aria-pressed': String(x === o.moonPts), onclick: () => (x === o.moonPts ? null : onChange(applyOption('hearts', opts, 'moonPts', x))) }, String(x)))) : null,
        opts.points !== undefined || moonSet ? button('Back to the Usual Points', () => onChange(applyOption('hearts', applyOption('hearts', opts, 'moonPts', undefined), 'points', undefined)), 'small', disabled) : null].filter(Boolean));
    });
    draw();
    return wrap;
  }
  // Shed's cards, said above their grid under What the Cards Do.
  const SHED_CARDS_HINT = 'Choose a card to give it any power, or none: a 5 that makes the next player miss a go, Aces that burn, 2s and 3s that both go on anything, 7s that take the same or lower and 6s lower only. Every game needs a card that goes on anything and a card that burns.';
  const ADVANCED = {
    hearts: { title: 'Advanced Rules: Card Points', panel: heartsPoints,
      hint: 'Give any card in the deck any points from −50 to 50: the hearts, the Q♠, a K♣ that costs 5, a J♦ that takes 10 off. Set what a moon is worth too. The computer players avoid whatever costs points.' },
  };
  // What differs from a rule set in Shed's cards and Hearts' points, as rows: only what changed
  // ("What 5s Do: Next Player Misses a Go", "Q♠: 25 Points, Was 13"). `now` and `was` are normalised.
  function advancedDiff(gameId, now, was) {
    const G = GAMES[gameId], rows = [];
    if (gameId === 'shed') {
      const a = G.effects(now), b = G.effects(was), by = new Map();
      for (const r of CT.cards.RANKS) if ((a.by[r] || null) !== (b.by[r] || null)) by.set(a.by[r] || null, (by.get(a.by[r] || null) || []).concat(r));
      for (const k of [null].concat(G.POWERS)) if (by.has(k)) rows.push([`What ${andList(by.get(k).map(G.ranksName))} Do`, k ? EFFECT_TEXT[k][0] : 'Ordinary']);
      if (a.copy.length && b.copy.length && a.copyAll !== b.copyAll) rows.push(['Copying Cards Copy', a.copyAll ? 'The Card and What It Does' : 'The Card Only']);
    }
    if (gameId === 'hearts') {
      const text = (x) => (x < 0 ? '−' + -x : String(x));
      if (now.points !== undefined || was.points !== undefined) {
        const a = G.pointsOf(now), b = G.pointsOf(was), R = [...CT.cards.RANKS], hearts = R.map((r) => a[r + 'H'] || 0);
        const heartsMoved = R.filter((r) => (a[r + 'H'] || 0) !== (b[r + 'H'] || 0));
        // (Every heart changed alike: one row for them all.)
        if (heartsMoved.length === 13 && (hearts.every((x) => x === hearts[0]) || hearts.every((x, i) => x === i + 2))) rows.push(['Hearts', hearts.every((x) => x === hearts[0]) ? `${text(hearts[0])} Each` : 'Face Value']);
        else for (const r of heartsMoved) rows.push([CT.cards.label(r + 'H'), `${text(a[r + 'H'] || 0)} Points, Was ${text(b[r + 'H'] || 0)}`]);
        for (const su of ['S', 'D', 'C']) for (const r of R) if ((a[r + su] || 0) !== (b[r + su] || 0)) rows.push([CT.cards.label(r + su), `${text(a[r + su] || 0)} Points, Was ${text(b[r + su] || 0)}`]);
      }
      if (now.moonPts !== was.moonPts && now.moonPts !== undefined) rows.push(['A Moon Is Worth', `${now.moonPts} Points`]);
    }
    return rows;
  }
  // Advanced Rules' settings, as rows for a table's summary of its rules.
  function advancedSummary(gameId, opts) {
    const G = GAMES[gameId];
    // (Shed's cards are always told this way, whether set as the everyday settings or card by card.)
    if (gameId === 'shed') {
      const f = G.effects(G.normalise(opts));
      const one = (k) => {
        const names = andList(f[k].map(G.ranksName));
        return `${names} ${EFFECT_TEXT[k][2]}${k === 'copy' && !f.copyAll ? ' the Card Only' : ''}`;
      };
      return [['What the Cards Do', G.POWERS.filter((k) => f[k].length).map(one).join(', ')]];
    }
    if (gameId === 'hearts') {
      const o = G.normalise(opts), rows = [];
      if (o.points !== undefined) {
        const t = G.pointsOf(o), R = [...CT.cards.RANKS], hearts = R.map((r) => t[r + 'H'] || 0);
        const text = (x) => (x < 0 ? '−' + -x : String(x));
        const parts = [hearts.every((x) => x === hearts[0]) ? (hearts[0] ? `Hearts ${text(hearts[0])} Each` : null) : hearts.every((x, i) => x === i + 2) ? 'Hearts at Face Value'
          : R.filter((r) => t[r + 'H']).map((r) => `${CT.cards.label(r + 'H')} ${text(t[r + 'H'])}`).join(', ')];
        for (const su of ['S', 'D', 'C']) for (const r of R) if (t[r + su]) parts.push(`${CT.cards.label(r + su)} ${text(t[r + su])}`);
        rows.push(['Card Points', parts.filter(Boolean).join(', ')]);
      }
      if (o.moonPts !== undefined) rows.push(['A Moon Is Worth', `${o.moonPts} Points`]);
      return rows;
    }
    return [];
  }

  // ---------- results ----------
  // Finished games at public tables are kept by the server and shown to everyone. Every other game
  // (against the computer, or at a private table) is kept here, in this browser only.
  // Stored as { v, list }, newest first. Anything already stored is read forgivingly and never
  // thrown away for being unfamiliar, so a new version of the site (or going back to an older
  // one) cannot wipe a player's history.
  const MY_RESULTS = 200;
  const validResult = (r) => !!r && typeof r === 'object' && typeof r.id === 'string' && !!GAMES[r.game] && typeof r.at === 'number'
    && Array.isArray(r.players) && r.players.length > 0 && r.players.every((p) => p && typeof p.name === 'string' && typeof p.score === 'number');
  // A result's score sheet, if it has a sound one: a line for each hand, a number for each player.
  const sheetOf = (r) => (Array.isArray(r.rounds) && r.rounds.length >= 2 && r.rounds.length <= 40
    && r.rounds.every((line) => Array.isArray(line) && line.length === r.players.length && line.every((x) => typeof x === 'number' && isFinite(x)))
    ? r.rounds.map((line) => line.slice()) : null);
  const storedResults = () => { const raw = store.get('results', null); return raw && Array.isArray(raw.list) ? raw.list : []; };
  const myResults = () => storedResults().filter(validResult);

  function keepResult(view) {
    const r = view.result;
    if (!r || r.listed || view.you < 0 || app.kept === r.id || !validResult(r)) return;
    app.kept = r.id;
    const raw = store.get('results', null);
    if (raw != null && !(raw && Array.isArray(raw.list))) store.set('results.old', raw); // not ours to delete
    const list = storedResults(); // read again each time: another tab may have added a game
    if (list.some((x) => x && x.id === r.id)) return;
    list.unshift({
      id: r.id, game: r.game, style: r.style || null, at: r.at, secs: r.secs == null ? null : r.secs, ms: r.ms == null ? null : r.ms,
      day: typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : null,
      unit: r.unit || 'Pts', low: !!r.low, players: r.players.map((p) => ({ name: p.name, score: p.score, won: !!p.won, bot: !!p.bot })),
      points: typeof r.points === 'number' && isFinite(r.points) ? r.points : null,
      played: typeof r.played === 'number' && r.played > 0 ? r.played : null,
      you: view.you, where: view.hosted ? (view.public ? 'public' : 'private') : 'solo',
      rounds: sheetOf(r),
    });
    store.set('results', { v: 1, list: list.slice(0, MY_RESULTS) });
  }

  async function loadResults() {
    if (!app.server) return;
    const game = app.res.game;
    try {
      const res = await fetch('api/results' + (game === 'all' ? '' : '?game=' + game));
      if (!res.ok) throw new Error('no results');
      const data = await res.json();
      if (game !== app.res.game) return; // the filter moved on while this was in the air
      app.res.list = Array.isArray(data.results) ? data.results.filter(validResult) : [];
      app.res.failed = false;
    } catch (e) { app.res.failed = true; }
    if (app.page === 'results' && !app.view) render();
  }

  // ---------- connections ----------

  function onView(view) {
    const was = app.view;
    view.at = performance.now(); // turn clocks arrive as "milliseconds left as of now"
    // Announcements (the computer taking a seat, someone coming back) are shown once, as they happen.
    const latest = (view.notices || []).reduce((n, x) => Math.max(n, x.seq), 0);
    if (app.noticeSeq != null) for (const x of view.notices || []) if (x.seq > app.noticeSeq) toast(x.text, 'notice', true);
    app.noticeSeq = latest;
    // The host's changes are the host's own; anyone else keeps what they first saw until they have read the difference.
    if (!was || was.code !== view.code || view.host || !app.rulesSeen) app.rulesSeen = view.hosted ? tableRules(view) : null;
    app.view = view; app.down = false;
    // A seat at a table with other people: the table is remembered, for the way back to it (keptTable).
    if (view.you >= 0 && app.conn && !app.conn.local && view.seats.length > 1 && keptTable() !== view.code) keptTable(view.code);
    app.mine = null;
    keepResult(view);
    // A Daily Scatter or Daily Solitaire run has just finished at the server: note which line of the board is ours, and fetch the board.
    const res = view.result;
    // (A previous day played again is not on its board, but is shown beside it.)
    const dk = res ? dailyKey(res) : null;
    if (res && DAILY[dk] && res.day && (res.daily || (view.game && view.game.past)) && app.dailyFor !== res.id) {
      app.dailyFor = res.id;
      if (res.daily && res.board && res.board.improved) store.set(DAILY[dk].mine, { day: res.day, id: res.id });
      loadDaily(dk, res.day);
    }
    if (was && was.started !== view.started) { app.ui = { sel: [], drawer: false }; app.seen = null; }
    render();
  }

  // A patience game for one (Solitaire, FreeCell, Spider, Pyramid, TriPeaks) is kept on this device
  // as it is played, one of each, so that it can be left and picked up again. The time away is not
  // counted: what is kept is how long it has been played. A daily deal is the server's, not kept here.
  //
  // Every other game against the computer (twelve deals of Tripoley, a Bridge rubber, Rummy to 500,
  // a race at Solitaire) is kept too, under the same name, as the whole table: what Room.snapshot()
  // gives, read back by Room.restore(), with the computer players, the hand being dealt and any
  // race's clock just as they were. A phone that throws a page away in the background loses
  // nothing. It is written a few seconds apart at most (and at once as the page goes out of sight),
  // and a new game takes the kept one's place only once the player has made a move in it. A daily
  // deal is not kept, here or anywhere it could be put away with its clock stopped.
  const saveKey = (id) => id + '.save';
  const KEEP_EVERY = 3000;  // milliseconds between writes of a kept table, at most
  const KEEP_MOST = 200000; // characters: a table bigger than this (none comes near) is not kept
  function savedGame(id) {
    const E = GAMES[id], x = E ? store.get(saveKey(id), null) : null;
    if (x && x.v === 2) return savedTable(id, x);
    const st = alonePatience(id) && x && x.v === 1 && x.state;
    if (!st || st.game !== id || st.phase !== 'play' || !Array.isArray(st.boards) || st.boards.length !== 1) return null;
    try {
      const v = E.view(st, 0);
      if (v.out || !E.pending(st).length) return null;
      return { kind: 'patience', gameId: id, options: x.options || {}, state: st, elapsed: Math.max(0, Number(x.elapsed) || 0), at: Number(x.at) || 0, view: v };
    } catch (e) { return null; } // not a game this version can read
  }
  function savedTable(id, x) {
    const E = GAMES[id], t = x.table, s = t && t.state;
    if (!t || t.v !== 1 || t.gameId !== id || t.hosted || !Array.isArray(t.seats) || !s || typeof s !== 'object' || s.phase === 'gameOver' || (s.opts && s.opts.daily)) return null;
    const seat = t.seats.findIndex((st) => st && st.kind === 'human');
    if (seat < 0) return null;
    try { E.view(s, seat); E.pending(s); } catch (e) { return null; } // not a game this version can read
    return { kind: 'table', gameId: id, options: t.options || {}, table: t, at: Number(x.at) || 0 };
  }
  function keepGame(room) {
    const s = room.state, key = saveKey(room.gameId);
    if (!alonePatience(room.gameId) || !s || s.n !== 1 || (s.opts && s.opts.daily)) return;
    if (!s.boards[0].moves) return; // a fresh deal is nothing to keep, and must not replace (or, given up, remove) a game that is
    if (s.phase !== 'play') return store.del(key);
    store.set(key, { v: 1, at: Date.now(), options: room.options, elapsed: s.t0 ? Date.now() - s.t0 : 0, state: s });
  }
  // How far a kept game has got (on the front page, with when it was left), and the same in a line
  // with the way it is played (on its game's page).
  const savedFar = (sv) => { const v = sv.view, id = sv.gameId; return id === 'spider' ? `${v.home} of 8 Runs Off` : id === 'solitaire' || id === 'freecell' ? `${v.home} of 52 Cards Home` : `${v.home} of 28 Cleared`; };
  function savedText(sv) {
    const v = sv.view, id = sv.gameId;
    if (sv.kind === 'table') return tableText(sv);
    const far = savedFar(sv);
    const way = id === 'solitaire' ? (v.draw === 3 ? 'Draw Three' : 'Draw One') : id === 'freecell' && v.number ? `Deal #${v.number}`
      : id === 'spider' ? ({ 1: 'One Suit', 2: 'Two Suits', 4: 'Four Suits' })[v.suits] || null : null;
    return [far, `${v.moves} ${v.moves === 1 ? 'Move' : 'Moves'}`, `${clockText(sv.elapsed)} Played`, way, sv.at ? `Left ${agoText(sv.at)}` : null].filter(Boolean).join(' · ');
  }
  // A kept table: "Tripoley · 4 Players · Deal 5 of 12 · Left 2 Hours Ago". The hand it has got to is
  // counted as the score sheet counts them (Contract Rummy by its contracts), out of the number to be
  // played where the rules set one.
  function tableText(sv) {
    const id = sv.gameId, E = GAMES[id], s = sv.table.state;
    const o = E.normalise ? E.normalise(Object.assign({}, sv.options)) : Object.assign({}, E.defaults, sv.options);
    const no = s.stage != null ? s.stage + 1 : s.handNo || s.dealNo || s.roundNo || null;
    const of = Number(id === 'bridge' || id === 'tripoley' ? o.deals : id === 'blackjack' ? o.hands : id === 'pickup' ? o.rounds : 0) || 0;
    const word = id === 'poker' ? 'Hand' : UI.roundWord(id), far = no && (of ? of > 1 && no <= of : true) ? `${word} ${no}${of ? ` of ${of}` : ''}` : null;
    return [variantName(id, o), plural(sv.table.seats.length, 'Player'), far, sv.at ? `Left ${agoText(sv.at)}` : null].filter(Boolean).join(' · ');
  }

  // saved: a kept table (from savedGame) to carry on, in place of a new game.
  function localConn(gameId, options, saved) {
    const pid = 'local-player';
    // ?speed=0.2 makes the computer players move five times faster (handy for testing).
    const speed = Number(new URLSearchParams(location.search).get('speed')) || 1;
    // Whether this table is the one kept for its game: from the player's first move in it (or from
    // the start, when it is one carried on), until it ends.
    let kept = !!saved, keptAt = 0, keepTimer = null, room = null;
    const keepTable = (r, now) => {
      const s = r.state;
      if (!kept || !s || r.closed || (alonePatience(r.gameId) && s.n === 1) || (s.opts && s.opts.daily)) return;
      if (s.phase === 'gameOver') { clearTimeout(keepTimer); keepTimer = null; kept = false; return store.del(saveKey(r.gameId)); }
      const wait = KEEP_EVERY - (Date.now() - keptAt);
      if (!now && wait > 0) { if (!keepTimer) keepTimer = setTimeout(() => { keepTimer = null; if (room.state) keepTable(room, true); }, wait); return; }
      clearTimeout(keepTimer); keepTimer = null; keptAt = Date.now();
      const text = JSON.stringify({ v: 2, at: keptAt, table: r.snapshot() });
      if (text.length <= KEEP_MOST) try { localStorage.setItem('ct.' + saveKey(r.gameId), text); } catch (e) { /* full, or private mode */ }
    };
    const flush = () => { if (keepTimer && room.state) keepTable(room, true); };
    // (Not shown while a kept table is being read back: the page is not at it until open().)
    const onUpdate = (r) => { keepGame(r); keepTable(r); if (room) onView(r.viewFor(pid)); };
    if (saved) {
      // At the player's own pace and speed, as now; and the clock of a race stood still while it was put away.
      const data = Object.assign({}, saved.table, { speed, quick: app.quick });
      room = CT.room.Room.restore(data, { onUpdate, away: saved.at ? Date.now() - saved.at : 0 });
      if (!room) throw new Error('That Game Could Not Be Read');
    } else room = new CT.room.Room({ gameId, options, speed, quick: app.quick, onUpdate });
    return {
      local: true,
      send(action) {
        if (action && (action.type === 'game' || action.type === 'next')) kept = true;
        try { room.handle(pid, action); return Promise.resolve(); } catch (e) { return Promise.reject(e); }
      },
      // Put a kept game in place of the one just dealt, its clock carrying on from where it stopped.
      resume(saved) { saved.state.t0 = saved.state.t0 ? Date.now() - saved.elapsed : null; return room.resume(saved.state); },
      // Is the game kept for the player to come back to? And write it now, as the page goes out of sight.
      kept: () => kept,
      flush,
      open() { onView(room.viewFor(pid)); }, // a table carried on, now that the page is at it
      close() { flush(); keepGame(room); clearTimeout(keepTimer); clearTimeout(room.timer); clearTimeout(room.windowTimer); for (const t of Object.values(room.hands || {})) clearTimeout(t); room.onUpdate = function () {}; room.state = null; },
    };
  }

  function playerId() {
    let pid = null;
    try { pid = sessionStorage.getItem('ct.pid'); } catch (e) { /* ignore */ }
    if (!pid) {
      const bytes = new Uint8Array(12);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      pid = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      try { sessionStorage.setItem('ct.pid', pid); } catch (e) { /* ignore */ }
    }
    return pid;
  }

  async function post(path, body) {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || 'The Server Did Not Answer'); e.status = res.status; throw e; }
    return data;
  }

  function netConn(code) {
    const pid = playerId();
    let es = null, closed = false, refused = 0; // refused: streams refused in a row since one last opened
    const conn = {
      local: false, code,
      send: (action) => post('api/action', { room: code, pid, action }),
      open() {
        es = new EventSource(`api/events?room=${encodeURIComponent(code)}&pid=${pid}`);
        es.onopen = () => { refused = 0; };
        es.onmessage = (e) => onView(JSON.parse(e.data));
        es.onerror = () => {
          if (closed) return;
          app.down = true; render();
          // EventSource retries dropped connections itself. A closed one means the server refused
          // us: either the table has gone, or the server is restarting (a new version going out),
          // or it has refused the stream itself (too many from this network) though joining is
          // still allowed. That last would go round and round, so each refusal in a row waits
          // twice as long as the one before, and after eight the page stops trying.
          if (es.readyState !== 2) return;
          if (++refused > 8) { toast('Could Not Reconnect to the Table'); leave(); } else rejoin(0);
        };
      },
      close() { closed = true; if (es) es.close(); },
    };
    // Tables are carried across a restart, so keep knocking for about a minute before giving up.
    // Only a clear "no" from the server itself (that table does not exist) ends it at once.
    function rejoin(tries) {
      setTimeout(() => {
        if (closed) return;
        conn.send({ type: 'join', name: app.name, key: seatKey() }).then(() => { if (!closed) conn.open(); }, (e) => {
          if (closed) return;
          const final = e.status === 400 || e.status === 403 || e.status === 404;
          if (final || tries >= 20) { toast('That Table Has Closed'); leave(); } else rejoin(tries + 1);
        });
      }, tries ? 3000 : Math.min(1500 * 2 ** Math.max(0, refused - 1), 30000));
    }
    return conn;
  }

  // Toasts stack in one corner so several at once (two notices, say) do not sit on top of each other.
  // A refusal is a short message in Title Case, and may go on after its first colon to say why, or
  // what to do instead, in a sentence: "Keep One Card Back: you go out by discarding your last
  // card." The message is shown in bold with the sentence under it as a hint, and a screen reader
  // is told both, as two sentences. A toast stays up for as long as it takes to read: a second and
  // 60 ms a letter, no less than 2.6 seconds (4.6 for a notice) and no more than nine. A table's
  // announcements are lines of its log, in Title Case throughout, and are shown whole.
  function refusal(text) {
    const s = String(text), at = s.indexOf(': '), hint = at < 0 ? '' : s.slice(at + 2).trim();
    return hint ? [s.slice(0, at), hint[0].toUpperCase() + hint.slice(1)] : [s, ''];
  }
  function toast(message, kind, whole) {
    let box = document.getElementById('toasts');
    if (!box) { box = h('div', { id: 'toasts' }); document.body.append(box); }
    const [said, hint] = whole ? [String(message), ''] : refusal(message);
    const el = h('div', { class: 'toast ' + (kind || ''), role: 'alert' },
      hint ? [h('strong', null, said), h('span', { class: 'vh' }, '. '), h('span', { class: 'why' }, hint)] : said);
    box.append(el);
    const stay = Math.min(9000, Math.max(kind === 'notice' ? 4600 : 2600, 1000 + 60 * (said.length + hint.length)));
    setTimeout(() => el.classList.add('gone'), stay);
    setTimeout(() => el.remove(), stay + 600);
  }

  // A secret kept by this browser. It, not the player's name, is what gets a seat back after the
  // page is closed or the connection drops.
  function seatKey() {
    let key = store.get('key', null);
    if (!key) {
      const bytes = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      store.set('key', key);
    }
    return key;
  }
  const fail = (e) => toast(e.message || String(e));

  function copyText(text, done) {
    const ok = () => toast(done);
    const old = () => {
      const box = h('textarea', { value: text, readOnly: true, style: { position: 'fixed', opacity: '0' } });
      document.body.append(box); box.select();
      try { document.execCommand('copy'); ok(); } catch (e) { toast('Copying Is Blocked Here'); }
      box.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, old); else old();
  }

  // Pass a result (or a table's link) on. A phone or tablet gets its own share sheet, the one every
  // other app uses; anywhere else, or if the sheet cannot be had, our own panel of ways to share.
  // Browsers only offer the sheet to a page served over HTTPS, so a table on a home network gets the panel.
  const hasSheet = () => !!navigator.share && window.isSecureContext;
  const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // A link is only worth sending with a result from a public site: a home-network address goes nowhere for other people.
  // A finished public game links to its own result page.
  const siteLink = () => {
    if (!location.protocol.startsWith('http') || onLan()) return '';
    const r = app.view && app.view.result;
    return r && r.listed && /^[a-z0-9]{6,40}$/.test(r.id || '') ? `${location.origin}${homePath()}?r=${r.id}` : gameLink(app.view ? app.view.gameId : app.gameId, location.origin + homePath().replace(/[^/]*$/, ''));
  };
  const toSheet = (item) => navigator.share({ title: "Dealer’s Left", text: item.text, url: item.url || undefined });
  function share(text, more) {
    const item = Object.assign({ text, url: siteLink(), heading: 'Share Your Result', what: 'Result' }, more);
    const panel = () => { app.ui.sharing = item; render(); };
    if (hasSheet() && onPhone()) phoneSheet(item, panel);
    else panel();
  }
  // The phone's own sheet, with our panel only when the sheet truly cannot be had. A phone allows
  // one sheet at a time and refuses a second request while it thinks the first is still up, which
  // it can go on thinking for a moment after the sheet has been closed. So: a second tap straight
  // after the first (a double tap) is not a second request; a refusal because a sheet is still up
  // is asked again once that sheet has answered, or after a short wait; and only if the phone still
  // refuses, or refuses for any other reason, does our panel come up. Closing the sheet is not a refusal.
  let sheetUp = null; // settles when the sheet now up has answered; .at is when it was asked for
  function phoneSheet(item, panel, again) {
    const earlier = sheetUp;
    if (earlier && !again && Date.now() - earlier.at < 2000) return;
    let asked;
    try { asked = toSheet(item); } catch (e) { asked = Promise.reject(e); }
    const answer = asked.then(() => null, (e) => e || {});
    if (!earlier) {
      sheetUp = answer; answer.at = Date.now();
      answer.then(() => { if (sheetUp === answer) sheetUp = null; });
    }
    answer.then((refused) => {
      if (!refused || refused.name === 'AbortError') return;
      if (refused.name === 'InvalidStateError' && earlier && !again) {
        return Promise.race([earlier, new Promise((r) => setTimeout(r, 700))]).then(() => phoneSheet(item, panel, true));
      }
      panel();
    });
  }
  const shareLink = (url, text) => share(text, { url, heading: 'Share the Table Link', what: 'Invitation', link: true });

  function shareModal() {
    const item = app.ui.sharing, { text, url } = item;
    const full = `${text} ${url}`.trim(), enc = encodeURIComponent;
    const close = () => { app.ui.sharing = null; render(); };
    const sheet = hasSheet();
    const out = (label, href) => h('a', { class: 'btn small', href, target: '_blank', rel: 'noopener noreferrer' }, label);
    return h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) close(); } },
      h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': item.heading },
        h('h2', null, item.heading),
        h('p', { class: 'quote' }, full),
        h('div', { class: 'cta' },
          sheet ? button('Share…', () => toSheet(item).catch(() => {}), 'primary big') : null,
          button(`Copy ${item.what}`, () => copyText(full, `${item.what} Copied`), sheet ? 'big' : 'primary big'),
          url ? button('Copy Link', () => copyText(url, 'Link Copied'), 'big') : null),
        h('div', { class: 'sharelinks' },
          out('WhatsApp', `https://wa.me/?text=${enc(full)}`),
          url ? out('Telegram', `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`) : null,
          item.link ? h('a', { class: 'btn small', href: `sms:?&body=${enc(full)}` }, 'Text Message') : out('X', `https://twitter.com/intent/tweet?text=${enc(full)}`),
          url && !item.link ? out('Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`) : null,
          h('a', { class: 'btn small', href: `mailto:?subject=${enc("Dealer’s Left")}&body=${enc(full)}` }, 'Email')),
        h('div', { class: 'cta' }, button('Close', close, 'big'))));
  }
  const send = (action) => app.conn.send(action).catch(fail);

  function saveSetup() {
    store.set('name', app.name); store.set('game', app.gameId); store.set('opts', app.opts); store.set('bots', app.bots); store.set('quick', app.quick);
  }

  function myName() { return (app.name || '').trim() || 'Player'; }

  // The name is only asked for when it matters: on hosting or joining a shared table.
  // line: what is being joined, in a line (see tableLine); note: a word of explanation.
  function askName(title, cta, then, note, line) { app.ask = { title, cta, then, note, line }; render(); }

  const CODE = /^[A-Za-z]{4,8}$/; // table codes are six letters; the server can be set to use 4 to 8
  const CODE_BOX = 'join-with-a-code'; // the box a code is typed into on the game list, as the server names it (never a code: it has hyphens)

  // A game's own page, /hearts: the server sends it written as the app draws it, with that game's
  // words. The About and Privacy page is at /about, written by the server as a plain page, set out as
  // aboutScreen is. homePath is the page's address without either: the game list's.
  const pathGame = () => { const m = /\/([a-z0-9-]+)$/.exec(location.pathname); return (m && GUIDE.byPath(m[1])) || null; };
  const pathAbout = () => /\/about$/.test(location.pathname);
  const pathDaily = () => /\/daily$/.test(location.pathname); // the Daily Deals page (both five letters long, below)
  const homePath = () => { const g = pathGame(); return g ? location.pathname.slice(0, -g.path.length) : pathAbout() || pathDaily() ? location.pathname.slice(0, -5) : location.pathname; };
  // A way of playing this game with a page of its own (/british-hearts), when that is the page we are on.
  const pathWay = (id) => { const g = pathGame(); return g && g.id === id && g !== GUIDE.byId(id) ? g : null; };
  // Whether pages have addresses of their own (/hearts, /about): with the server behind the page they do;
  // opened from disk, or from plain file hosting, they are '#/hearts' and '#/about'.
  const ownAddresses = () => !!(app.server || pathGame() || pathAbout() || pathDaily());

  // Pages: '' is the game list, '/hearts' or '#/hearts' a game's page, '/?t=ABCDEF' (or, from older links,
  // '#ABCDEF') an invitation to a table. '#/hearts/play' is a game against the computer: opened again
  // (the page reloaded), it is that game's page, which offers the game kept on this device (see keepGame).
  // '#/daily/freecell' is the day's game itself, the Play button the server writes into a daily game's
  // own page (/daily-freecell), its game's and Daily Deals: the page it was pressed on if it is one of
  // those, else its game's page, and the day's game begun as soon as it is known whether there is a
  // server to time it, the address then left without it. '#join-with-a-code' is the box for a table's
  // code on the game list, which the server's Join With a Code link leads to before the app has
  // started: not a page, and with its hyphens never taken for a table's code.
  function route() {
    const hash = location.hash.slice(1), q = new URLSearchParams(location.search);
    const game = /^\/(\w+)(\/new|\/play)?$/.exec(hash), at = !hash && pathGame(), day = /^\/daily\/(\w+)$/.exec(hash);
    const shared = q.get('r'), invite = q.get('t');
    app.joinCode = null;
    if (!hash && shared && /^[a-z0-9]{6,40}$/.test(shared)) { app.page = 'result'; loadShared(shared); }
    else if (!hash && invite && CODE.test(invite) && app.server) app.joinCode = invite.toUpperCase();
    else if (at) { app.page = 'game'; app.gameId = at.id; loadDailies(dailiesOf(at.id)); }
    else if (hash === '/daily' || (!hash && pathDaily())) { app.page = 'daily'; loadDailies(Object.keys(DAILY)); }
    else if (day && Object.prototype.hasOwnProperty.call(DAILY, day[1])) {
      const D = DAILY[day[1]], own = pathGame() && pathGame().id === D.game, hub = pathDaily();
      if (hub) { app.page = 'daily'; loadDailies(Object.keys(DAILY)); }
      else { app.page = 'game'; app.gameId = D.game; loadDailies(dailiesOf(D.game)); }
      if (app.booted) { history.replaceState(Object.assign({}, history.state, { table: false }), '', own || hub ? location.pathname + location.search : pageUrl()); playDaily(day[1]); }
    }
    else if (game && GAMES[game[1]]) {
      app.page = game[2] === '/new' ? 'new' : 'game'; app.gameId = game[1]; loadDailies(dailiesOf(game[1]));
      // (New Game reached on a way of playing's own page, /seven-card-stud: the server's Play link,
      // pressed before the app had started. The rules are that page's, as its Play button's are in the app.)
      const way = game[2] === '/new' ? pathWay(game[1]) : null;
      if (way && way.options) { app.opts[game[1]] = Object.entries(way.options).reduce((o, [k, val]) => applyOption(game[1], o, k, val), app.opts[game[1]]); saveSetup(); }
      if (game[2] === '/play') history.replaceState(Object.assign({}, history.state, { table: false }), '', pageUrl());
    } else if (hash === '/results') { app.page = 'results'; loadResults(); }
    else if (hash === '/about' || (!hash && pathAbout())) app.page = 'about';
    else if (CODE.test(hash) && app.server) app.joinCode = hash.toUpperCase();
    else app.page = 'home';
    if (app.joinCode) loadTable(app.joinCode);
  }
  // The address of the page we are on (the game list has none).
  // (A shared result is the page's address with ?r= and its id, an invitation the site's with ?t= and
  // the table's code; every other page drops those.)
  const plainSearch = () => { const q = new URLSearchParams(location.search); q.delete('r'); q.delete('t'); const t = q.toString(); return t ? '?' + t : ''; };
  // The folder the site is in: '/' on the server, wherever index.html is when opened from disk.
  const siteDir = () => homePath().replace(/[^/]*$/, '');
  const pageUrl = () => {
    const home = homePath(), g = app.page === 'game' && GUIDE.byId(app.gameId);
    if (app.page === 'result') return home + '?r=' + app.res.sharedId;
    if (g && ownAddresses()) return siteDir() + g.path + plainSearch();
    if (app.page === 'about' && ownAddresses()) return siteDir() + 'about' + plainSearch();
    if (app.page === 'daily' && ownAddresses()) return siteDir() + 'daily' + plainSearch();
    const hash = { game: '#/' + app.gameId, new: '#/' + app.gameId + '/new', results: '#/results', about: '#/about', daily: '#/daily' }[app.page];
    return home + plainSearch() + (hash || '');
  };
  // A page's own address, for a link to it: a real link, so it can be opened in a new tab and followed by
  // search engines. A game's (for its tile on the game list), the Results page's, About and Privacy's, the game list's.
  // (Until it is known whether there is a server, a link is written as the server would have written
  // it into this page, if there is likely to be one: the page first drawn is then the page already
  // there, link for link, and is not drawn again when the server answers. sure: an address to go to
  // now, not to write into a link, which waits to be told.)
  const linkAddresses = (sure) => ownAddresses() || (!sure && serverLikely());
  const gameUrl = (g, sure) => (linkAddresses(sure) ? siteDir() + g.path + plainSearch() : homePath() + plainSearch() + '#/' + g.id);
  const resultsUrl = () => homePath() + plainSearch() + '#/results';
  const aboutUrl = () => (linkAddresses() ? siteDir() + 'about' + plainSearch() : homePath() + plainSearch() + '#/about');
  const dailyUrl = () => (linkAddresses() ? siteDir() + 'daily' + plainSearch() : homePath() + plainSearch() + '#/daily');
  const homeUrl = () => homePath() + plainSearch() || './';

  // Moving between pages. Each entry the page adds to the browser's history notes how deep it is and the
  // address before it. Going to that same address (the All Games chevron on a game's page opened from the
  // game list) steps back through history rather than adding to it, so that the browser's own Back button
  // then leaves the site, as expected, instead of returning to the page just left. (The popstate listener
  // in boot draws the page stepped back to.)
  function go(url) {
    const st = history.state;
    if (st && st.d > 0 && st.prev === new URL(url, location.href).href) return history.back();
    history.pushState({ d: ((st && st.d) || 0) + 1, prev: location.href }, '', url);
  }
  function nav(page, gameId) {
    app.page = page; app.ask = null; app.ui.sharing = null; app.res.menu = false;
    if (gameId) { app.gameId = gameId; saveSetup(); }
    go(pageUrl());
    window.scrollTo(0, 0);
    if (page === 'results') loadResults();
    if (page === 'game') loadDailies(dailiesOf(app.gameId));
    if (page === 'daily') loadDailies(Object.keys(DAILY));
    app.newPage = true;
    render();
  }
  // A link that opens its page in place when clicked, and the browser's way (in a new tab, say) with a
  // key held or the middle button.
  const inPlace = (then) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); then(e); };
  const pageLink = (label, href, then, cls) => h('a', { href, class: cls || null, onclick: inPlace(then) }, label);
  const toResults = () => { app.res.game = 'all'; nav('results'); };

  // The daily games: two of 52 Pickup a day, the Scatter and the Flutter, and one deal of Solitaire,
  // each the same for everyone, alone against the clock. `game` is the game it is played at, and
  // `since` its first day; `best` and `mine` are where this device keeps its best time of the day
  // and which line of the board is its own; `time` is how a time reads in a sentence, `short` in a list.
  // `lead`, what it is in a line or two, is its page's in engine/guide.js, where the server reads it too.
  const secsShort = (ms) => `${(ms / 1000).toFixed(1)} Seconds`;
  const DAILY = {
    pickup: {
      game: 'pickup', since: GAMES.pickup.since,
      name: 'Daily Scatter', today: 'Today\u2019s Scatter', that: 'This Scatter', opts: { scoring: 'one', players: 1, rounds: 1, daily: true }, best: 'daily', mine: 'dailyMine',
      none: 'Nobody has cleared today\u2019s scatter yet. Be the first.',
      time: (ms) => `${(ms / 1000).toFixed(1)} seconds`, short: secsShort,
    },
    flutter: {
      game: 'pickup', since: GAMES.pickup.flutterSince,
      name: 'Daily Flutter', today: 'Today\u2019s Flutter', that: 'This Flutter', opts: { players: 1, rounds: 1, daily: true, flutter: true }, best: 'dailyFlutter', mine: 'dailyFlutterMine',
      none: 'Nobody has cleared today\u2019s Flutter yet. Be the first.',
      time: (ms) => `${(ms / 1000).toFixed(1)} seconds`, short: secsShort,
    },
    solitaire: {
      game: 'solitaire', since: GAMES.solitaire.since,
      name: 'Daily Solitaire', today: 'Today\u2019s Solitaire', that: 'This Deal', opts: { players: 1, daily: true }, best: 'dailySol', mine: 'dailySolMine',
      none: 'Nobody has solved today\u2019s deal yet. Be the first.',
      time: (ms) => UI.dayTime(ms), short: (ms) => UI.dayTime(ms),
    },
    pyramid: {
      game: 'pyramid', since: GAMES.pyramid.since,
      name: 'Daily Pyramid', today: 'Today\u2019s Pyramid', that: 'This Deal', opts: { players: 1, daily: true }, best: 'dailypyramid', mine: 'dailyPyramidMine',
      none: 'Nobody has cleared today\u2019s pyramid yet. Be the first.',
      time: (ms) => UI.dayTime(ms), short: (ms) => UI.dayTime(ms),
    },
    tripeaks: {
      game: 'tripeaks', since: GAMES.tripeaks.since,
      name: 'Daily TriPeaks', today: 'Today\u2019s TriPeaks', that: 'This Deal', opts: { players: 1, daily: true }, best: 'dailytripeaks', mine: 'dailyTripeaksMine',
      none: 'Nobody has cleared today\u2019s peaks yet. Be the first.',
      time: (ms) => UI.dayTime(ms), short: (ms) => UI.dayTime(ms),
    },
    freecell: {
      game: 'freecell', since: GAMES.freecell.since,
      name: 'Daily FreeCell', today: 'Today\u2019s FreeCell', that: 'This Deal', opts: { players: 1, daily: true }, best: 'dailyFreecell', mine: 'dailyFreecellMine',
      none: 'Nobody has solved today\u2019s deal yet. Be the first.',
      time: (ms) => UI.dayTime(ms), short: (ms) => UI.dayTime(ms),
    },
    spider: {
      game: 'spider', since: GAMES.spider.since,
      name: 'Daily Spider', today: 'Today\u2019s Spider', that: 'This Deal', opts: { players: 1, daily: true }, best: 'dailySpider', mine: 'dailySpiderMine',
      none: 'Nobody has solved today\u2019s deal yet. Be the first.',
      time: (ms) => UI.dayTime(ms), short: (ms) => UI.dayTime(ms),
    },
  };
  for (const v of GUIDE.VARIANTS) if (v.daily && DAILY[v.daily]) DAILY[v.daily].lead = v.lead;
  // The daily games played at a game (52 Pickup has two), and which one a result was.
  const dailiesOf = (gameId) => Object.keys(DAILY).filter((k) => DAILY[k].game === gameId);
  const dailyKey = (r) => (r.game === 'pickup' && r.flutter ? 'flutter' : r.game);
  // The day's boards the server wrote into this page (boardsBlock in server.js), read before the page
  // is first drawn: the first drawing then shows the boards the server's page showed, and they are not
  // asked for again (see loadDaily). The server's day is UTC; a board for another day than it is here
  // is kept as that day's, and today's is asked for.
  const BOARD_FRESH = 5000;
  (() => {
    const el = document.getElementById('boards');
    if (!el) return;
    try {
      const all = JSON.parse(el.textContent);
      for (const id of Object.keys(DAILY)) {
        const d = all[id];
        if (!d || !Array.isArray(d.top) || typeof d.day !== 'string') continue;
        d.got = Date.now();
        app.dayBoards[`${id}/${d.day}`] = d;
        if (d.day === UI.localDay()) app.boards[id] = d;
      }
    } catch (e) { /* none to read: they are asked for */ }
  })();

  // The day's game: with a server it is played at a table of one there, so the server times it and
  // the result can go on the day's board. Without one it is played here and only this device
  // knows the time.
  function playDaily(id, day) {
    // The day is the date where the player is, so the new one arrives at their own midnight. A
    // previous day picked from the list is played again: timed, but off that day's board.
    const past = !!day && day < UI.localDay();
    const D = DAILY[id], opts = Object.assign({}, D.opts, past ? { day, past: true } : { day: UI.localDay() });
    // Leaving it leads back to Daily Deals when it was begun there, else to its game's page, at the
    // top of either (see sitDown and leave).
    app.backTo = app.page === 'daily' ? 'daily' : null;
    // (Begun on its own page, /daily-tripeaks: that page, not the game's.)
    const here = pathGame();
    app.backPath = app.page !== 'daily' && here && here.daily === id ? here.path : null;
    dailyStart = true;
    app.gameId = D.game;
    if (!app.server) return startLocal(opts);
    askName(past ? `${D.name}, ${dayText(day)}` : D.today, 'Play', async () => {
      if (app.busy) return;
      app.busy = true;
      let code = null, why = null;
      try { code = (await post('api/create', { gameId: D.game, options: opts, public: false })).code; } catch (e) { why = e; /* played here instead */ }
      try {
        if (code) {
          await enterTable(code);
          if (app.conn) await app.conn.send({ type: 'start' });
        } else {
          // The server is full or cannot be reached, or has refused this network (a school or an
          // office behind one address with many tables open), which its answer says in its first
          // words. The day's game is the same cards wherever it is played, so nobody is turned
          // away: it is played here, off the board.
          const said = why && why.status === 429 && why.message.split(':')[0].trim();
          toast(`${said || 'The Server Is Busy'}: this game is played on your device and stays off the board.`, 'notice');
          await startLocal(opts);
        }
      } catch (e) { fail(e); }
      app.busy = false;
    }, past ? 'A previous day, played again: your time is kept on this device and does not go on that day\u2019s board.' : 'Your name and time go on today\u2019s board, where anyone can see them.');
  }

  // A day's board, as the server last gave it: { day, today, count, top: [{ name, ms, at, id }] }.
  // Today's, in hand and only moments old (written into the page by the server, or just asked for), is
  // not asked for again. The page is drawn again only if the board has changed, and with quiet not
  // even then (loadDailies draws once for several). Answers whether it has changed.
  const sameBoard = (a, b) => !!a && !!b && a.day === b.day && a.count === b.count && JSON.stringify(a.top) === JSON.stringify(b.top);
  const typing = () => !!document.activeElement && document.activeElement.tagName === 'INPUT';
  async function loadDaily(id, day, quiet) {
    if (!app.server || !DAILY[id]) return false;
    const have = app.boards[id];
    if (!day && have && have.day === UI.localDay() && Date.now() - (have.got || 0) < BOARD_FRESH) return false;
    try {
      const data = await (await fetch(`api/daily?day=${/^\d{4}-\d\d-\d\d$/.test(day || '') ? day : UI.localDay()}${id === 'pickup' ? '' : '&game=' + id}`)).json();
      if (!data || !Array.isArray(data.top)) return false;
      const key = `${id}/${data.day}`, todays = data.day === UI.localDay() || !day; // (another day's is kept beside today's, not in its place)
      const changed = !sameBoard(app.dayBoards[key], data) || (todays && !sameBoard(app.boards[id], data));
      data.got = Date.now();
      app.dayBoards[key] = data;
      if (todays) app.boards[id] = data;
      if (changed && !quiet && !typing()) render();
      return changed;
    } catch (e) { app.boardAsked = null; return false; /* server away: keep what we had */ }
  }
  // Several boards asked for together (Daily Deals has seven) are drawn together, once all have
  // answered, and only if one of them has changed: the page is drawn once, not once for each.
  function loadDailies(ids) {
    if (!app.server || !ids.length) return;
    Promise.all(ids.map((id) => loadDaily(id, null, true))).then((changed) => { if (changed.some(Boolean) && !typing()) render(); });
  }
  // Which line of a board is this browser's: the run that set its best time today.
  const dailyMine = (id) => { const m = store.get(DAILY[id].mine, null); return m && typeof m.id === 'string' ? m : null; };
  // A game against the computer, with the rules on its page; noted as the last one played, for Play
  // Again on the front page.
  const playLocal = () => { saveSetup(); store.set('last', app.gameId); return startLocal(app.opts[app.gameId]); };
  // The last game played against the computer: as noted, or else (for games played before it was
  // noted) the newest kept here that was not a daily one.
  function lastPlayed() {
    const id = store.get('last', null);
    if (GAMES[id]) return id;
    const r = myResults().find((x) => !x.day && x.where === 'solo');
    return r ? r.game : null;
  }

  // The game in progress kept on this device for the game whose page this is, or for another game
  // named (from the front page's row, todayStrip, or the game's page).
  function resumeGame(id) {
    if (typeof id === 'string' && GAMES[id] && id !== app.gameId) { app.gameId = id; saveSetup(); }
    const saved = savedGame(app.gameId);
    if (!saved) return render();
    return startLocal(saved.options, saved);
  }

  // Sitting down at a table adds an entry to the browser's history, at the table's own address, so
  // that the browser's Back button (a phone's above all) has somewhere to go that is still this page:
  // the popstate listener in boot puts the entry back and asks whether to leave (confirmLeave). A table
  // taking the place of another (a new game straight after one) takes its entry too.
  // (A daily game's: the page it was begun on is told not to scroll back to where it was when it is
  // stepped back to, since leaving the game leads to the top of it.)
  let dailyStart = false;
  function sitDown(url) {
    app.tableUrl = url;
    const st = history.state, daily = dailyStart;
    dailyStart = false;
    if (st && st.table) return history.replaceState(st, '', url);
    if (daily) { try { history.scrollRestoration = 'manual'; } catch (e) { /* an old browser: it scrolls back */ } }
    history.pushState({ d: ((st && st.d) || 0) + 1, prev: location.href, table: true }, '', url);
  }
  // A table's address: the site's with ?t= and its code, the link that is shared (see shareUrl), or for
  // a game against the computer '#/hearts/play'.
  const tableUrl = (code) => siteDir() + '?t=' + code;
  const localUrl = (gameId) => homePath() + plainSearch() + '#/' + gameId + '/play';

  // saved: a game kept on this device (savedGame) to carry on. A patience game for one is dealt
  // afresh and its cards put in place; any other is the whole table read back.
  async function startLocal(opts, saved) {
    if (saved && saved.kind === 'table') {
      let conn = null;
      try {
        conn = localConn(app.gameId, opts, saved);
        app.conn = conn;
        sitDown(localUrl(app.gameId));
        return conn.open();
      } catch (e) {
        if (conn) conn.close();
        store.del(saveKey(saved.gameId)); toast('That Game Could Not Be Opened: here is a new deal.'); saved = null;
      }
    }
    app.conn = localConn(app.gameId, opts);
    sitDown(localUrl(app.gameId));
    try {
      await app.conn.send({ type: 'join', name: (app.name || '').trim() || 'You' });
      if (app.gameId === 'poker') {
        const bots = Math.max(1, Math.min(GAMES.poker.seats(opts) - 1, app.bots));
        for (let i = 0; i < bots; i++) await app.conn.send({ type: 'addBot' });
      }
      await app.conn.send({ type: 'start' });
      if (saved && !app.conn.resume(saved)) { store.del(saveKey(saved.gameId)); toast('That Game Could Not Be Opened: here is a new deal.'); }
    } catch (e) { fail(e); leave(); }
  }

  function hostTable() {
    askName('Host a Table', 'Create Table', async () => {
      if (app.busy) return;
      app.busy = true;
      try {
        const { code } = await post('api/create', { gameId: app.gameId, options: app.opts[app.gameId], public: false, quick: app.quick });
        await enterTable(code);
      } catch (e) { fail(e); }
      app.busy = false;
    });
  }

  // What the server says of a table, for an invitation: { code, gameId, style, host, players, seats,
  // started, over }; null if there is no such table; undefined if it could not say (asked too often, or
  // out of reach), in which case joining finds out.
  async function tableFacts(code) {
    try {
      const res = await fetch('api/table?code=' + encodeURIComponent(code));
      if (res.status === 404) return null;
      const data = res.ok ? await res.json() : null;
      return data && GAMES[data.gameId] ? data : undefined;
    } catch (e) { return undefined; }
  }
  // An invitation's table, for the page it opens (joinScreen): app.invite is { code, facts, asked }.
  async function loadTable(code) {
    if (app.invite && app.invite.code === code) return;
    app.invite = { code, facts: undefined, asked: false };
    const facts = await tableFacts(code);
    if (!app.invite || app.invite.code !== code) return;
    app.invite.facts = facts; app.invite.asked = true;
    // This tab's own seat at a table still going (the page reloaded, or the link opened again in the
    // tab that sat down): straight back to it, before the computer takes it over, not to the invitation.
    if (app.joinCode === code && !app.view && facts && !facts.over && seatedHere() === code) return enterTable(code);
    if (app.joinCode === code && !app.view) render();
  }
  // The table this tab has a seat at, kept for the tab alone (sessionStorage), until it leaves.
  const seatedHere = (code) => { try { if (code === undefined) return sessionStorage.getItem('ct.seated'); if (code) sessionStorage.setItem('ct.seated', code); else sessionStorage.removeItem('ct.seated'); } catch (e) { /* storage refused: always the invitation */ } return null; };
  // The table this browser last had a seat at with other people: its code, kept (localStorage, so
  // that another tab has it too) for the way back to the table that the site's own pages show while
  // the table is open and the seat can be taken back. It is the secret key that takes the seat back
  // (seatKey), as ever: the code only says which table to ask about. A table left before its game
  // began, or once it is over, or by somebody watching, is forgotten as it is left (see leave), and
  // any table once the server says it has closed. (About and Privacy says what is kept: engine/guide.js.)
  const keptTable = (code) => {
    if (code === undefined) { const c = store.get('table', null); return typeof c === 'string' && CODE.test(c) ? c : null; }
    if (code) store.set('table', code); else store.del('table');
    return null;
  };
  // Asks the server about that table: app.mine is what it says of it (as tableFacts) while a seat
  // there is kept for this browser and its game is not over, else null. Asked as the list of open
  // tables is (refreshRooms), and once a table has been told we have left it. An answer that did not
  // come changes nothing.
  async function findMine() {
    const code = keptTable(), key = store.get('key', null);
    let mine = null;
    if (code && key && app.server && !app.view) {
      try {
        const res = await fetch('api/table', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, key }) });
        if (res.status === 404) { if (keptTable() === code) keptTable(null); }
        else if (!res.ok) return;
        else { const t = await res.json(); if (t && GAMES[t.gameId] && t.seat && !t.over && keptTable() === code) mine = t; }
      } catch (e) { return; }
    }
    if (app.view) mine = null;
    if (JSON.stringify(mine) === JSON.stringify(app.mine)) return;
    app.mine = mine;
    if (!app.view && document.activeElement.tagName !== 'INPUT') render();
  }
  // Back to it: the seat is taken back by joining, as it is when the table's link is opened again.
  const backToMine = () => { const t = app.mine; if (t) enterTable(t.code).then(() => { if (!app.view) findMine(); }); };
  // How a table reads in a line: "Hearts, American · Paul's Table · 2 of 4 Seated · In Play".
  const tableLine = (t) => [variantName(t.gameId, { style: t.style || 'custom' }), `${t.host || 'Someone'}’s Table`, `${t.players} of ${t.seats} Seated`,
    t.over ? 'Game Over' : t.started ? 'In Play' : null].filter(Boolean).join(' · ');
  // (plain: for the browser tab's title, with the apostrophe the server's title has.)
  const joinTitle = (t, code, plain) => (t ? `Join ${t.host ? t.host + '’s' : 'a'} ${GUIDE.byId(t.gameId).name} Table` : `Join Table ${code}`);

  // A code typed in, or a table picked from the list: a code that is no table is said at once, before
  // a name is asked for.
  async function joinTable(code) {
    // (A table's whole link pasted into the box, as a friend sent it: the code is lifted out of it.
    // The box used to cut it to eight characters, "https://", and say A Table Code Is Six Letters.)
    const link = /[?&]t=([A-Za-z]{4,8})(?![A-Za-z])/.exec(String(code || ''));
    code = (link ? link[1] : String(code || '').trim()).toUpperCase();
    if (!CODE.test(code)) return toast('A Table Code Is Six Letters');
    const t = await tableFacts(code);
    if (t === null) return toast('There Is No Table With That Code');
    askName(joinTitle(t, code), t && t.started ? 'Go to the Table' : 'Take a Seat', () => enterTable(code), null, t ? tableLine(t) : null);
  }

  async function enterTable(code) {
    saveSetup();
    const conn = netConn(code);
    try {
      await conn.send({ type: 'join', name: myName(), key: seatKey() });
      app.conn = conn; app.joinCode = null; app.invite = null;
      seatedHere(code);
      sitDown(tableUrl(code));
      conn.open();
    } catch (e) {
      fail(e);
      // A name somebody at the table already has: ask again, for the same table.
      if (/already called/i.test(e.message)) return askName(`Join Table ${code}`, 'Take a Seat', () => enterTable(code), 'Somebody at that table already has the name you gave. Choose another.');
      app.joinCode = null; history.replaceState(history.state, '', pageUrl()); render();
    }
  }

  // stay: another table is about to take this one's place (a new game straight after one), and its
  // entry in the browser's history with it.
  function leave(stay) {
    stay = stay === true; // (not an event, when leave is a button's own handler)
    seatedHere(null);
    // Tell the table we are going, so the seat is dealt with now instead of after a wait.
    const told = app.conn && !app.conn.local && app.view ? app.conn.send({ type: 'leave' }).catch(() => {}) : null;
    // A seat left in a game still going is kept at the table, and the way back to it is shown (once
    // the table has been told: findMine); any other table left is forgotten here.
    const lv = app.view;
    if (lv && app.conn && !app.conn.local && keptTable() === lv.code && !(lv.started && lv.you >= 0 && !lv.alone && !(lv.game && lv.game.phase === 'gameOver'))) keptTable(null);
    if (told) told.then(findMine);
    if (app.conn) app.conn.close();
    app.noticeSeq = null;
    // What was happening at the table is no longer news once we have left it.
    for (const el of document.querySelectorAll('#toasts .toast.notice')) el.remove();
    // Leaving a table leads to its game's own page, wherever the table was entered from: the rules
    // were for setting that game up, and the game list or an invitation is further back than expected.
    // But a daily game begun on Daily Deals leads back there; and either way a daily game leads to the
    // top of the page, not to wherever its Play button was.
    const daily = dailyRun(app.view);
    if (app.view && GAMES[app.view.gameId]) { app.gameId = app.view.gameId; app.page = daily && app.backTo === 'daily' ? 'daily' : 'game'; }
    const dayPage = !stay && daily && app.backPath && ownAddresses() ? siteDir() + app.backPath + plainSearch() : null;
    if (!stay) { app.backTo = null; app.backPath = null; app.leftTop = daily; }
    app.conn = null; app.view = null; app.down = false; app.seen = null; app.rulesSeen = null;
    app.ui = { sel: [], drawer: false };
    // The table's entry in the browser's history is stepped back out of, so that Back from the game's
    // page goes where it went before the table; the entry stepped back to becomes the game's page (see
    // the popstate listener in boot).
    const st = history.state;
    if (!stay && st && st.table && st.d > 0) { app.leftTo = dayPage || pageUrl(); history.back(); } else if (!stay) history.replaceState(st && st.table ? null : st, '', dayPage || pageUrl());
    soloBeat();
    refreshRooms();
    app.newPage = !stay;
    render();
    if (app.leftTop) window.scrollTo(0, 0);
    // (Stepping back, the entry stepped back to is put at its top too, and scrolls back as usual from
    // then on: see the popstate listener in boot.)
    if (!app.leftTo && app.leftTop) { app.leftTop = false; try { history.scrollRestoration = 'auto'; } catch (e) { /* as in sitDown */ } }
  }
  // A daily game, today's or an earlier day's played again: one player, against the clock.
  const dailyRun = (v) => !!v && !!((v.options && v.options.daily) || (v.game && v.game.opts && v.game.opts.daily));
  // What leaving a game in play is asked with: the question, what will happen, and the button to stay.
  // (A daily game is one player against the clock: nobody plays on in their place, and it is not kept.
  // Somebody watching has no seat to be played or kept. The last one at a shared table closes it by
  // leaving: there is nobody for the game to go on for, and no table to come back to.)
  function leaveAsks(v) {
    if (dailyRun(v)) return ['Leave This Game?', 'This game ends here and is not kept. You can start the same deal again from the beginning.', 'Keep Playing'];
    if (app.conn.local) return ['Leave This Game?', 'The game in progress will be lost.', 'Keep Playing'];
    if (v.you < 0) return ['Stop Watching?', 'The game goes on without you. Open the table again in this browser to watch again.', 'Keep Watching'];
    if (v.alone) return ['Leave This Game?', 'Nobody else is at this table, so it closes when you leave and the game is not kept.', 'Keep Playing'];
    return ['Leave This Game?', v.cover ? 'The computer plays your seat while you are away. Open the table again in this browser to take it back.'
      : 'The game waits for you. Open the table again in this browser to take your seat back.', 'Keep Playing'];
  }
  // Asked in the page itself: browser confirm() dialogs are suppressed in embedded views.
  function confirmLeave() {
    const g = app.view && app.view.game;
    if (!g || g.phase === 'gameOver') return leave();
    // A game against the computer is kept as it is played (see keepGame): nothing is lost by leaving,
    // so nothing is asked. (Until the player has made a move there is nothing to keep, nor to lose.)
    // A daily deal is not kept.
    const id = app.view.gameId, daily = (app.view.options && app.view.options.daily) || (g.opts && g.opts.daily);
    if (app.conn.local && !daily) { if (alonePatience(id) && g.n === 1 ? g.moves : app.conn.kept()) toast('Your Game Is Saved'); return leave(); }
    app.ui.leaving = true; render();
  }

  // Reached at a home-network address (or this machine itself) rather than a public site?
  const onLan = () => /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[|.*\.local$)/.test(location.hostname);

  // This site as other people can reach it.
  function siteBase() {
    let host = location.host;
    // A link to "localhost" is no use to anyone else, so swap in this machine's network address.
    if (/^(localhost|127\.|\[::1\])/.test(location.hostname) && app.server && app.server.addresses.length) {
      host = app.server.addresses[0] + (location.port ? ':' + location.port : '');
    }
    return `${location.protocol}//${host}/`;
  }
  // The link to a table: the server writes its preview (whose table, which game), and the page opens the invitation.
  const shareUrl = (code) => `${siteBase()}?t=${code}`;
  // A game's own page, for a link to the game: /hearts with the server behind the page, otherwise #/hearts.
  const gameLink = (id, base) => (app.server && GUIDE.byId(id) ? `${base}${GUIDE.byId(id).path}` : `${base}#/${id}`);

  // The Share button in the top bar. At a table other people can sit at it passes on the table's
  // link; anywhere else (a game against the computer, a game's own page) the link to that game.
  const canShareHere = () => location.protocol.startsWith('http');
  function shareHere() {
    const v = app.view, id = v ? v.gameId : app.gameId, name = GAMES[id].name;
    if (v && !app.conn.local && v.seats.length > 1) {
      return shareLink(shareUrl(v.code), `${v.you >= 0 ? 'Join my' : 'Come and watch this'} ${name} table at Dealer’s Left (code ${v.code}):`);
    }
    share(`Play ${name} at Dealer’s Left:`, { url: gameLink(id, siteBase()), heading: `Share ${name}`, what: 'Message' });
  }
  const shareButton = () => (canShareHere() ? h('button', { class: 'icon', type: 'button', 'aria-label': 'Share', title: 'Share', onclick: shareHere }, UI.shareIcon()) : null);

  // The list of open tables is only asked for while somebody can see it: not at a table, and not
  // from a tab left open in the background.
  const ROOMS_EVERY = 10000;
  let roomsAt = 0;
  async function refreshRooms() {
    if (!app.server || app.view || document.hidden) return;
    roomsAt = Date.now();
    findMine();
    try {
      const res = await fetch('api/rooms');
      const data = await res.json();
      const before = JSON.stringify([app.rooms, app.solo]);
      app.rooms = data.rooms || [];
      // How many people are playing each game with nobody but the computer.
      app.solo = data.solo && typeof data.solo === 'object' ? data.solo : {};
      if (data.soloEvery >= 5000) soloEvery = data.soloEvery;
      if (data.soloIdle >= 1000) soloIdle = data.soloIdle;
      if (!app.view && JSON.stringify([app.rooms, app.solo]) !== before && document.activeElement.tagName !== 'INPUT') render();
    } catch (e) { /* server away: keep the old list */ }
  }

  // A game against the computer is played here in the browser, so the server would not know of
  // it. While one is on screen (and the page is in view) the server is told which game, every half
  // minute, so the list of games can say how many people are playing. With it goes a random mark
  // made afresh each time the page loads and kept nowhere: it lets the server count this page
  // once, and says nothing about who is playing.
  //
  // A game in a tab that has gone to the background still counts for a few minutes (its player has
  // looked away, not stopped). A phone stops a tab the moment another is shown, timers and all, so
  // nothing can be said from there: the page says "away" once as it is hidden, the server counts it
  // for those few minutes, and the page speaks again when it is looked at.
  // And a game nobody has touched for ten minutes is a page left open, not somebody playing: the
  // page says it has stopped, and says it is playing again at the next touch or key.
  let soloEvery = 30000, soloIdle = 10 * 60000, soloAt = 0, soloGame = null, soloTouch = Date.now();
  const soloMark = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  function soloSay(game, away) {
    soloAt = Date.now(); soloGame = game;
    soloSend(JSON.stringify(away ? { id: soloMark, game, away: true } : { id: soloMark, game }), away);
  }
  function soloSend(body, beacon) {
    try {
      // (A beacon is the request a browser promises to finish for a page on its way out. One the
      // browser will not take, or that throws, is sent the ordinary way instead.)
      if (beacon && navigator.sendBeacon && navigator.sendBeacon('api/solo', new Blob([body], { type: 'application/json' }))) return;
    } catch (e) { /* sent below instead */ }
    try {
      fetch('api/solo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch (e) { /* not worth a word to the player */ }
  }
  function soloBeat() {
    if (!app.server || document.hidden) return;
    const game = app.view && app.view.started && app.conn && app.conn.local && Date.now() - soloTouch < soloIdle ? app.view.gameId : null;
    if (game ? (game === soloGame && Date.now() - soloAt < soloEvery) : !soloGame) return;
    soloSay(game, false);
  }
  function soloSeen() {
    if (!app.server) return;
    if (!document.hidden) { soloAt = 0; return soloBeat(); }
    if (soloGame) soloSay(soloGame, true);
  }

  // ---------- screens ----------

  function nameField() {
    return h('label', { class: 'field' }, h('span', { class: 'flabel' }, 'Your Name'),
      h('input', { type: 'text', name: 'player', maxLength: 16, value: app.name, placeholder: 'Player', autocomplete: 'nickname', oninput: (e) => { app.name = e.target.value; } }));
  }

  // The logo is the one piece of markup the page writes as text. The server's policy turns on Trusted
  // Types, so where the browser has them it goes through this named policy, which hands back the logo
  // and nothing else whatever it is given.
  let logoPolicy = null;
  function logoMarkup() {
    if (!window.trustedTypes || !window.trustedTypes.createPolicy) return CT.logo.svg;
    logoPolicy = logoPolicy || window.trustedTypes.createPolicy('logo', { createHTML: () => CT.logo.svg });
    return logoPolicy.createHTML('');
  }

  function brand() {
    // The logo is the heading. Its name is in it as words, unseen, for screen readers and for search
    // engines, which read a heading's words and may pass over a drawing's label; the drawing is left out.
    const head = h('h1', { innerHTML: logoMarkup(), tabindex: '-1' }, h('span', { class: 'vh' }, "Dealer’s Left"));
    head.firstChild.setAttribute('aria-hidden', 'true');
    return h('div', { class: 'brand' }, head,
      h('p', { class: 'tagline' }, 'Free Card Games Online, No Sign-Up'),
      h('p', { class: 'tagline' }, 'Play against the computer, or host a table and share its link with friends.'));
  }

  // The way home from a game's page: the chevron and the site's logo together, one link to the game
  // list, so that somebody arriving from a search sees whose site this is.
  function homeLink() {
    const logo = h('span', { class: 'barlogo', innerHTML: logoMarkup() });
    logo.firstChild.setAttribute('aria-hidden', 'true');
    return h('a', { class: 'icon back homelink', href: homeUrl(), 'aria-label': "All Games: Dealer’s Left", title: 'All Games', onclick: inPlace(() => nav('home')) },
      UI.backButton('').firstChild, logo);
  }

  // The foot of every page but a table's, as the server writes it (footer in server.js): About and
  // Privacy (but on that page itself: here), the Results page, and the tip link.
  function siteFoot(here) {
    return h('footer', { class: 'foot sitefoot' },
      h('p', null, here === 'about' ? null : [pageLink('About and Privacy', aboutUrl(), () => nav('about')), ' · '], pageLink('Results', resultsUrl(), toResults)),
      tipLine());
  }

  function roomList(rooms, emptyText) {
    if (!rooms.length) return h('p', { class: 'hint' }, emptyText);
    return h('ul', { class: 'rooms' }, rooms.map((r) =>
      h('li', null,
        h('div', null, h('b', null, variantName(r.gameId, { style: r.style || 'custom' })), h('small', null, `${r.host || 'Someone'}’s Table · ${r.players}/${r.seats} Seated${r.started ? ' · In Play' : ''}`)),
        button(r.started ? 'Watch' : 'Join', () => joinTable(r.code), 'small'))));
  }

  // "Buy Me a Coffee": written, but shown only once the server has been given the link (TIP_URL).
  // The lead-in sits on a line of its own above the link, so the link itself never has to wrap.
  // The footer's version: the question and the ask together in one button, on one line.
  // The cup is a picture, not words, and a screen reader is told the link opens a new tab.
  const coffee = (label) => [label, ' ', h('span', { 'aria-hidden': 'true' }, '\u2615'), h('span', { class: 'vh' }, ' (opens in a new tab)')];
  // (Until the server has answered, the link it wrote into the foot of this page, so that the foot
  // first drawn is the one already there.)
  const tipWritten = (() => { const a = document.querySelector('body > footer.foot a.tip'); return a ? a.getAttribute('href') : null; })();
  const tipUrl = () => { const url = app.server ? app.server.tip : app.booted ? null : tipWritten; return url && /^https:\/\//.test(url) ? url : null; };
  function tipLine() {
    const url = tipUrl();
    if (!url) return null;
    return h('a', { class: 'tip line', href: url, target: '_blank', rel: 'noopener noreferrer' }, coffee('Enjoying the Games? Buy Me a Coffee'));
  }

  function tipLink(lead, label) {
    const url = tipUrl();
    if (!url) return null;
    return h('span', { class: 'tipwrap' },
      lead ? h('span', { class: 'tiplead' }, lead) : null,
      h('a', { class: 'tip', href: url, target: '_blank', rel: 'noopener noreferrer' }, coffee(label || 'Show Your Appreciation: Buy Me a Coffee')));
  }

  // The box a table code is typed into. A code is not a word: no correcting, completing, suggesting
  // or spell-checking, and nothing for a password manager to offer.
  function codeBox() {
    const box = h('input', { name: 'code', type: 'text', maxLength: 200, placeholder: 'Table Code', 'aria-label': 'Table Code' }); // (room for a whole link: see joinTable)
    const off = { autocomplete: 'off', autocorrect: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', enterkeyhint: 'go', 'data-1p-ignore': '', 'data-lpignore': 'true', 'data-form-type': 'other' };
    for (const k in off) box.setAttribute(k, off[k]);
    return box;
  }

  // Is there a server behind this page? Until it has answered (see boot), served over the web there
  // almost always is: so the first drawing is the one with a server, and is not drawn again when it
  // answers. Static hosting, without one, loses what it cannot do a moment later.
  const serverLikely = () => !!app.server || (!app.booted && location.protocol.startsWith('http'));

  // Joining a private table by its code: offered on the game list and on every game's page.
  function codeJoin() {
    if (!serverLikely()) return null;
    return h('form', { class: 'codejoin', onsubmit: (e) => { e.preventDefault(); joinTable(e.target.elements.code.value); } },
      h('span', { class: 'flabel' }, 'Have a Table Code?'),
      h('div', { class: 'row' },
        codeBox(),
        h('button', { class: 'btn', type: 'submit' }, 'Join Table')));
  }

  // As many columns as fit, up to five, with the rows kept even where the count allows: four games
  // sit 2 by 2 rather than 3 and 1, ten sit 5 and 5. Where it does not divide, the short last row
  // is centred (see homeScreen).
  const HOME_WIDTH = 860; // .home.wide in the stylesheet
  function gridColumns(count) {
    const width = Math.min(window.innerWidth, HOME_WIDTH) - 28;
    const fit = Math.max(1, Math.min(5, Math.floor((width + 12) / 162)));
    return Math.ceil(count / Math.ceil(count / fit));
  }

  // Step one: nothing but the games. Adding a game is one more card here.
  // A touch screen has no hover, and lighting a tile while a finger is down lights it at the start of
  // every scroll. So it lights only on a click, which the browser sends for a tap and never for a
  // scroll, and a tile waits a tenth of a second before it opens, so the light is seen. (With a mouse
  // the hover lights it, and it opens at once.) go: what the tap does, if anything.
  const TOUCH = matchMedia('(hover: none)');
  function pressed(el, go) {
    if (!TOUCH.matches) { if (go) go(); return; }
    if (el.classList.contains('pressed') && go) return; // (a second tap while the first is opening)
    el.classList.add('pressed');
    setTimeout(() => { if (go) go(); el.classList.remove('pressed'); }, go ? 110 : 350);
  }
  // The tip link and the Results page's sort buttons light the same way; what they do happens at once.
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('.tip, .rsort'); if (el) pressed(el); });

  function homeScreen() {
    // Each tile takes two of the grid's tracks, so a short last row can start half a tile in and sit centred.
    const count = GAME_LIST.length, cols = gridColumns(count), over = count % cols;
    // Under the tagline, the ways in that are not a game, which on a phone are otherwise screens of
    // tiles away: joining a friend's table by its code (the box further down), the Results page, and
    // About and Privacy.
    const toCode = () => { const box = root.querySelector('.codejoin input'); if (box) { box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center', behavior: UI.stillOnly() ? 'auto' : 'smooth' }); } };
    return h('div', { class: 'screen home wide' },
      brand(),
      h('nav', { class: 'quick', 'aria-label': 'More' },
        serverLikely() ? h('button', { type: 'button', onclick: toCode }, 'Join With a Code') : null,
        pageLink('Daily Deals', dailyUrl(), () => nav('daily')),
        pageLink('Results', resultsUrl(), toResults),
        pageLink('About and Privacy', aboutUrl(), () => nav('about'))),
      todayStrip(),
      h('div', { class: 'gamegrid', style: { gridTemplateColumns: `repeat(${cols * 2}, 1fr)` } }, GAME_LIST.map((g, i) => {
        const open = app.rooms.filter((r) => r.gameId === g.id).length, alone = Math.max(0, Math.floor(Number(app.solo[g.id]) || 0));
        // A link (a click with a key held, or the middle button, opens it the browser's way).
        return h('a', { class: 'gamecard g-' + g.id, href: gameUrl(g), style: over && i === count - over ? { gridColumn: `${cols - over + 1} / span 2` } : null,
          onclick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); pressed(e.currentTarget, () => nav('game', g.id)); } },
          h('span', { class: 'logo', 'aria-hidden': 'true' }, g.cards.map((c, i) => UI.cardEl(c, 'l' + (i + 1)))),
          h('b', null, g.name), h('small', null, g.blurb),
          open || alone ? h('span', { class: 'gcounts' },
            open ? h('span', { class: 'opencount' }, `${open} Open Table${open === 1 ? '' : 's'}`) : null,
            alone ? h('span', { class: 'solocount' }, `${alone.toLocaleString()} Playing Solo`) : null) : null);
      })),
      // (Its id is where the server's Join With a Code link leads, before the app has started: see route.)
      serverLikely() ? h('div', { class: 'sheet', id: CODE_BOX }, codeJoin()) : null,
      // As the server writes the game list's page, for search engines (see guidePage in server.js).
      h('div', { class: 'sheet' },
        h('h2', null, 'More Ways to Play'),
        pageLinks(GUIDE.VARIANTS),
        hubLinks(GUIDE.HUBS),
        h('h2', null, 'Play With Friends'),
        h('p', { class: 'howto' }, GUIDE.FRIENDS)),
      siteFoot());
  }

  // Under the links, for someone who has played here before, what they would come back for, a tap
  // each: a game in progress, the last game played against the computer again with the same rules,
  // and every daily game with today's time (or that it is still to play) and its run of days. A first
  // visit, with none of it to show, has none of it. On a phone it is one row that scrolls sideways.
  function todayStrip() {
    const day = UI.localDay();
    // Games in progress, the latest first: every game against the computer kept on this device as it
    // is played (see savedGame), patience by how far it has got, a table by its deal or players.
    const going = GAME_LIST.map((g) => savedGame(g.id)).filter(Boolean).sort((a, b) => b.at - a.at)
      // (Named as the table's own title names it, Resume Seven-Card Stud, Resume Singapore Bridge: the family's name, Resume Poker, did not say what would open.)
      .map((sv) => ({ id: sv.gameId, title: `Resume ${sv.kind === 'table' ? tableText(sv).split(' \u00b7 ')[0] : GAMES[sv.gameId].name}`,
        lines: sv.kind === 'table' ? tableText(sv).split(' \u00b7 ').slice(1).slice(-2) : [savedFar(sv), sv.at ? `Left ${agoText(sv.at)}` : null],
        go: () => resumeGame(sv.gameId) }));
    // (A game already there to resume is not offered again as a new one.) Then, on a phone only, every
    // daily game with today's time or Not Played Yet and its streak: wider, they have their own page
    // (Daily Deals, linked above) and the row is only for carrying on (css: .tstrip li.tday).
    const last = lastPlayed(), again = last && !going.some((x) => x.id === last) ? last : null;
    const dailies = DAILY_ORDER.filter((id) => DAILY[id]).map((id) => {
      const D = DAILY[id], times = UI.dailyTimes(D.best);
      return { id, D, best: times[day] > 0 ? times[day] : 0, streak: UI.dailyStreak(D.best, day), ever: Object.keys(times).some((d) => times[d] > 0) };
    });
    // First of all, the table with other people that a seat is still kept at (see findMine).
    const mine = app.mine;
    const carry = !!mine || going.length > 0 || !!again, daysToo = dailies.some((x) => x.ever);
    if (!carry && !daysToo) return null;
    const tile = (cls, title, lines, go, li) => h('li', { class: li || null },
      h('button', { type: 'button', class: 'ttile' + (cls ? ' ' + cls : ''), onclick: go }, h('b', null, title), lines));
    return h('section', { class: 'today' + (carry ? '' : ' daysonly'), 'aria-label': 'Carry On and Today' },
      h('ul', { class: 'tstrip' },
        mine ? tile('go', 'Back to Your Table', [`${mine.host || 'Someone'}’s ${GAMES[mine.gameId].name} Table`, mine.started ? 'In Play' : 'Not Started Yet'].map((t) => h('small', null, t)), backToMine) : null,
        going.map((x) => tile('go', x.title, x.lines.filter(Boolean).map((t) => h('small', null, t)), x.go)),
        again ? tile('go', 'Play Again', rulesLine(again, app.opts[again]).split(' · ').map((t) => h('small', null, t)), () => { app.gameId = again; playLocal(); }) : null,
        daysToo ? dailies.map(({ id, D, best, streak }) => tile(best ? 'done' : '', D.name, [
          best ? h('small', { class: 'tdone' }, h('span', { class: 'tick', 'aria-hidden': 'true' }, '\u2713 '), h('span', { class: 'vh' }, 'Played Today: '), D.short(best)) : h('small', null, 'Not Played Yet'),
          streak > 1 ? h('small', { class: 'tstreak' }, `${streak}-Day Streak`) : null,
        ], () => playDaily(id), 'tday')) : null));
  }

  // Daily Deals (/daily): every daily game on one page, each with today's time or not yet, the run of
  // days it has been played, the day's fastest and how many have played, a button to play it and a
  // link to its own page (its rules, previous days and the whole board).
  // The server writes the same page (dailyHubPage in server.js) with the day's boards in it, so the
  // page first drawn is the one already there; under the cards, as there, how the daily games work
  // and each one's own sentence, for searching.
  const DAILY_ORDER = GUIDE.DAILY_DEALS.order;
  // (Each daily game's sentence is one of the long words, which arrive after the page is drawn: until
  // then, as the server wrote them into this page, if it is Daily Deals; else the line on its tile.)
  const dailyWritten = (() => {
    const out = {};
    for (const li of root.querySelectorAll('.dways li')) { const a = li.querySelector('a'), text = li.querySelector('span'); if (a && text) out[a.getAttribute('href')] = text.textContent; }
    return out;
  })();
  const dailyAbout = (v) => (GUIDE.text ? v.about : dailyWritten[v.path] || (wantWords(), v.blurb));
  function dailyScreen() {
    const day = UI.localDay(), ids = DAILY_ORDER.filter((id) => DAILY[id]).concat(Object.keys(DAILY).filter((id) => !DAILY_ORDER.includes(id)));
    const played = ids.filter((id) => UI.dailyTimes(DAILY[id].best)[day] > 0).length;
    const pageOf = (id) => GUIDE.VARIANTS.find((v) => v.daily === id);
    return h('div', { class: 'screen home lobby wide' },
      h('header', { class: 'bar' },
        homeLink(),
        h('h1', { class: 'title', tabindex: '-1' }, 'Daily Deals')),
      h('p', { class: 'hint dlead' }, GUIDE.DAILY_DEALS.lead,
        played ? ` You have played ${played} of ${ids.length} today.` : ''),
      h('ul', { class: 'dgrid' }, ids.map((id) => {
        const D = DAILY[id], times = UI.dailyTimes(D.best), best = times[day] > 0 ? times[day] : 0, streak = UI.dailyStreak(D.best, day);
        const page = pageOf(id), d = serverLikely() && app.boards[id] && app.boards[id].day === day ? app.boards[id] : null;
        const top = d && d.top && d.top[0];
        return h('li', { class: 'sheet dcard' + (best ? ' done' : '') },
          h('h2', { class: 'dhead' }, D.name),
          h('p', { class: 'dstat' },
            best ? [h('span', { class: 'tick', 'aria-hidden': 'true' }, '\u2713 '), `Played Today: ${D.short(best)}`] : 'Not Played Yet',
            streak > 1 ? [' \u00b7 ', h('span', { class: 'dstreak' }, `${streak}-Day Streak`)] : null),
          h('p', { class: 'hint' }, D.lead),
          serverLikely() ? h('p', { class: 'hint dboard' }, !d ? 'Loading the board\u2026' : top ? `Fastest Today: ${top.name}, ${D.short(top.ms)} \u00b7 ${plural(d.count, 'Player')}` : D.none) : null,
          // (Seven of each on the page: each is named with its game, after the words it shows, so
          // that a list of the page's buttons or links tells them apart and its spoken name starts as it reads.)
          h('div', { class: 'dbtns' },
            h('button', { type: 'button', class: 'btn primary', 'aria-label': `${best ? 'Play Again' : 'Play'}: ${D.today}`, onclick: () => playDaily(id) }, best ? 'Play Again' : 'Play'),
            // (Opened with the earlier days already shown, and brought into sight: the game's page used to
            // open with them folded away, and Show Previous Days had to be pressed as well.)
            page ? h('a', { class: 'btn', 'aria-label': `Previous Days: ${D.name}`, href: ownAddresses() ? siteDir() + page.path + plainSearch() : homePath() + plainSearch() + '#/' + D.game,
              onclick: inPlace(() => {
                app.past[id] = { shown: 14, day: null };
                openPage(page);
                const head = Array.from(document.querySelectorAll('.bhead')).find((el) => el.firstChild && el.firstChild.textContent === 'Previous Days');
                if (head) head.scrollIntoView({ block: 'start' });
              }) }, 'Previous Days') : null));
      })),
      h('div', { class: 'sheet' },
        h('h2', null, 'How the Daily Deals Work'),
        h('p', { class: 'howto' }, GUIDE.DAILY_DEALS.how),
        h('ul', { class: 'glist dways' }, ids.map(pageOf).filter(Boolean).map((v) => h('li', null, pageLink(v.name, gameUrl(v), () => openPage(v)), ' ', h('span', null, dailyAbout(v))))),
        h('h2', null, 'All Card Games'),
        pageLinks(GAME_LIST)),
      siteFoot());
  }

  // What the site is, and exactly what it does and does not keep, in the words of engine/guide.js (the
  // server writes the same page at /about, set out the same, for when it is opened by its address).
  function aboutScreen() {
    const A = GUIDE.ABOUT, sheet = (title, ...body) => h('div', { class: 'sheet prose' }, h('h2', null, title), body);
    const kept = (list) => h('ul', null, list.map(([what, text]) => h('li', null, h('b', null, what + ' '), text)));
    return h('div', { class: 'screen home lobby' },
      h('header', { class: 'bar' },
        homeLink(),
        h('h1', { class: 'title', tabindex: '-1' }, 'About and Privacy')),
      sheet('About Dealer’s Left',
        h('p', null, A.lead),
        tipUrl() ? [h('p', null, A.tip), tipLink(null, 'Buy Me a Coffee')] : null),
      sheet('What the Site Does Not Do', h('ul', null, A.not.map((x) => h('li', null, x)))),
      sheet('What the Server Keeps', kept(A.server), h('p', null, A.serverNote)),
      sheet('What Your Browser Keeps', h('p', null, A.browserLead), kept(A.browser), h('p', null, A.browserNote)),
      h('div', { class: 'sheet' }, h('h2', null, 'Card Games'), pageLinks(GAME_LIST)),
      siteFoot('about'));
  }

  // The words the server wrote into this game's own page, read before the app draws over them: how to
  // play, tips, questions and the rules a host can set. They stand in for engine/guidetext.js, which
  // arrives after the page is drawn (see said), so the page drawn first already says them, and is not
  // drawn again when the file arrives.
  // (They are in the sheets the server wrote as the app draws them, guidePage in server.js: read by
  // their headings. A suit there has the mark that keeps it a letter, which rich puts back.)
  const written = (() => {
    const g = pathGame();
    if (!g || !root.querySelector('.sheet')) return null;
    const out = { path: g.path, how: [], tips: [], faq: [], settings: null }, words = (el) => el.textContent.replace(/\uFE0E/g, '');
    let part = null;
    for (const el of root.querySelectorAll('.sheet > *')) {
      const tag = el.tagName, text = words(el);
      if (tag === 'H2') part = /^How to Play /.test(text) ? 'how' : /^Tips for Winning /.test(text) ? 'tips' : /^Questions About /.test(text) ? 'faq' : text === 'Set Your Own Rules' ? 'settings' : null;
      else if (part === 'how' && tag === 'P' && el.classList.contains('howto')) out.how.push(text);
      else if (part === 'tips' && tag === 'UL') out.tips = Array.from(el.children, words);
      else if (part === 'faq' && tag === 'H3') out.faq.push([text, '']);
      else if (part === 'faq' && tag === 'P' && out.faq.length) out.faq[out.faq.length - 1][1] = text;
      else if (part === 'settings' && tag === 'P') out.settings = text;
    }
    return out;
  })();
  // One of a page's long words (engine/guidetext.js): how, tips, faq or settings. A way of playing
  // without tips or questions of its own has its game's, and the rules a host can set are the game's.
  // Until the file has arrived, what the server wrote into this page, if it is this page; else nothing
  // for now, and the file is asked for.
  function said(shown, game, key) {
    if (GUIDE.text) return key === 'settings' ? game.settings : key === 'how' ? shown.how : shown[key] || game[key];
    if (written && written.path === shown.path) return written[key] && written[key].length ? written[key] : null;
    wantWords();
    return null;
  }

  // The long words come in a file of their own, engine/guidetext.js, a sixth the size of the rest of the
  // scripts sent together, and not needed to draw the page: the server has written a game's own words into its page,
  // and no other first screen says them. So the page does not load it with the rest. It is asked for
  // once the page is drawn and the browser has nothing else to do, or at once by a screen drawn without
  // words it needs (another game's page, the rules at a table), which is drawn again when they arrive.
  // Where the file is, with its fingerprint, the server writes into the page (data-words on the body).
  // A script's address goes through a policy of its own where the browser has Trusted Types, as the
  // logo's markup does (see logoMarkup), and that policy passes this address and no other: the file
  // by its name, alone or with the fingerprint the server gives it (?v= and hexadecimal digits). The
  // policy holds the pattern itself and looks at nothing on the page, so whatever the page's
  // data-words may be made to say, it can pass no other address.
  const WORDS_AT = /^engine\/guidetext\.js(?:\?v=[0-9a-f]{1,64})?$/;
  let wordsAsked = false, wordsWanted = false, wordsPolicy = null;
  function loadWords() {
    const at = document.body.dataset.words;
    if (GUIDE.text || wordsAsked || !at || !WORDS_AT.test(at)) return;
    wordsAsked = true;
    let src = at;
    if (window.trustedTypes && window.trustedTypes.createPolicy) {
      wordsPolicy = wordsPolicy || window.trustedTypes.createPolicy('words', { createScriptURL: (url) => (typeof url === 'string' && WORDS_AT.test(url) ? url : 'about:blank') });
      src = wordsPolicy.createScriptURL(at);
    }
    // (Should it not arrive, it is asked for again the next time it is needed.)
    document.head.append(h('script', { src, onerror: (e) => { wordsAsked = false; e.target.remove(); } }));
  }
  function wantWords() {
    if (GUIDE.text) return;
    wordsWanted = true;
    loadWords();
  }

  // What the Play button on a game's page says, and on the New Game page.
  const playText = (id, opts) => (alonePatience(id) && opts.players === 1 ? 'Deal the Cards' : alonePatience(id) ? 'Race the Computer'
    : id === 'blackjack' ? 'Play Against the Dealer' : id === 'pickup' && opts.players === 1 ? 'Play Against the Clock' : 'Play Against the Computer');
  // The rules a game would be dealt with from its page, in a line: "Hearts, American · 4 Players".
  function rulesLine(id, opts) {
    const many = id === 'poker' ? plural(Math.max(1, Math.min(GAMES.poker.seats(opts) - 1, app.bots)), 'Computer Player') : opts.players ? plural(opts.players, 'Player') : null;
    return [variantName(id, opts), many].filter(Boolean).join(' · ');
  }

  // Step two, for one game: play the computer at once with the rules last chosen, change them first, host
  // a table, or sit down at an open one.
  function gameScreen() {
    const game = GAME_LIST.find((g) => g.id === app.gameId), way = pathWay(game.id), shown = way || game;
    // Opened from disk there are no tables to join, so go straight to setting up a game.
    if (!app.server && (app.booted || !location.protocol.startsWith('http'))) return newGameScreen();
    const kept = resumeSheet(); // a game against the computer left unfinished on this device
    // On a way of playing's own page (/british-hearts), its rules; on the game's, the rules last chosen.
    const opts = way && way.options ? Object.entries(way.options).reduce((o, [k, v]) => applyOption(game.id, o, k, v), app.opts[game.id]) : app.opts[game.id];
    const take = () => { app.opts[game.id] = opts; saveSetup(); };
    const solo = alonePatience(game.id) && opts.players === 1, alone = shown.players[1] === 1;
    const how = said(shown, game, 'how');
    // On a daily game's own page (/daily-freecell), the day's game comes first, its Play button the one
    // to press; the game's other daily, if it has one, stays where every daily is.
    const day = way && DAILY[way.daily] ? way.daily : null;
    // Its heading and the line under it as the server writes them into this page (see guidePage in
    // server.js), in the same places, so that the page does not move when the app takes it over.
    return h('div', { class: 'screen home lobby' },
      h('header', { class: 'bar' },
        homeLink(),
        h('div', { class: 'info' }), shareButton()),
      h('div', { class: 'gtop' },
        h('h1', { tabindex: '-1' }, shown.daily ? `Play the ${shown.name} Online` : `Play ${shown.name} Online`), // (as server.js writes it)
        h('p', { class: 'lead' }, shown.blurb)),
      h('p', { class: 'facts' }, `${GUIDE.players(shown)} · ${alone ? 'Against the Clock' : 'Against the Computer or With Friends'} · Free, No Download, No Account`),
      recordLine(game.id),
      mineSheet(),
      kept,
      day ? dailySheet(day) : null,
      h('div', { class: 'sheet' },
        h('h2', null, 'New Game'),
        // On the game's own page the rules as on the New Game page: its rule sets and players, and
        // Customise the Rules shut beneath them, opening where it is; on a way of playing's page
        // (/british-hearts), which is that way of playing, the rules in a line.
        way && way.options ? h('p', { class: 'rulesnow' }, h('span', { class: 'leadlabel' }, rulesLine(game.id, opts)), ' ',
          pageLink('Change Rules', homePath() + plainSearch() + '#/' + game.id + '/new', () => { take(); app.ui.rulesOpen = Object.assign({}, app.ui.rulesOpen, { [game.id]: true }); app.ui.toCustom = game.id; nav('new'); }))
          : optionsPanel(game.id, opts, (next) => { app.opts[game.id] = next; saveSetup(); render(); }, false),
        h('div', { class: 'cta' },
          button(playText(game.id, opts), () => { take(); playLocal(); }, kept || day ? 'big' : 'primary big'),
          solo ? null : button('Host a Table for Friends', () => { take(); hostTable(); }, 'big'))),
      game.id === 'freecell' ? dealSheet() : null,
      dailiesOf(game.id).filter((k) => k !== day).map(dailySheet),
      h('div', { class: 'sheet' },
        h('h2', null, 'Join a Table'),
        roomList(app.rooms.filter((r) => r.gameId === app.gameId), `No open ${game.name} tables right now. ${solo ? 'Join' : 'Host one above, or join'} a private table with its code below.`),
        codeJoin()),
      // The same words the server writes into this game's own page (/hearts) for search engines.
      h('div', { class: 'sheet' },
        h('h2', null, `How to Play ${shown.daily ? 'the ' : ''}${shown.name}`),
        h('p', { class: 'leadlabel' }, `${GUIDE.players(shown)}. ${shown.blurb}`),
        shown.aka ? h('p', { class: 'leadlabel aka' }, GUIDE.akaText(shown)) : null,
        how ? how.map((line) => h('p', { class: 'howto' }, rich(line))) : h('p', { class: 'hint' }, 'Loading…')),
      guideSheets(game, shown),
      h('div', { class: 'more' }, pageLink(`${game.name} Results`, resultsUrl(), () => { app.res.game = game.id; nav('results'); }, 'btn')),
      siteFoot());
  }

  // The rest of what the server writes into a game's page (see guidePage in server.js): tips, questions,
  // playing with friends, the rules that can be chosen, and links to the site's other pages. The page
  // the app draws takes the place of the server's, and search engines read the page as drawn, so it
  // says all the same things and links to all the same pages. A way of playing (/british-hearts)
  // without tips or questions of its own has its game's.
  function guideSheets(game, shown) {
    const alone = shown.players[1] === 1, tips = said(shown, game, 'tips'), faq = said(shown, game, 'faq'), settings = said(shown, game, 'settings');
    const ways = [game].concat(GUIDE.variantsOf(game.id)).filter((x) => x !== shown);
    return [
      tips && tips.length ? h('div', { class: 'sheet' },
        h('h2', null, `Tips for Winning at ${shown.daily ? 'the ' : ''}${shown.name}`),
        h('ul', { class: 'howto tips' }, tips.map((t) => h('li', null, rich(t))))) : null,
      faq && faq.length ? h('div', { class: 'sheet faq' },
        h('h2', null, `Questions About ${shown.daily ? 'the ' : ''}${shown.name}`),
        faq.map(([q, a]) => [h('h3', null, q), h('p', { class: 'howto' }, rich(a))])) : null,
      alone ? null : h('div', { class: 'sheet' },
        h('h2', null, 'Play With Friends'),
        h('p', { class: 'howto' }, GUIDE.FRIENDS),
        settings ? [h('h2', null, 'Set Your Own Rules'), h('p', { class: 'howto' }, rich(settings))] : null),
      h('div', { class: 'sheet' },
        ways.length ? [h('h2', null, `More Ways to Play ${game.name}`), pageLinks(ways)] : null,
        h('h2', null, 'More Card Games'),
        pageLinks(GAME_LIST.filter((x) => x !== game)),
        hubLinks(GUIDE.hubsFor(shown))),
    ];
  }
  // Links to the pages of games for a number of players (/card-games-for-two). Those are pages without
  // the app (see hubPage in server.js), so the links are left to the browser. They are there only when
  // the server is behind the page: opened from disk, there are no such pages.
  function hubLinks(list) {
    if (!(serverLikely() || pathGame()) || !list.length) return null;
    return [h('h2', null, 'Card Games by Number of Players'), h('ul', { class: 'glist' }, list.map((x) => h('li', null,
      h('a', { href: siteDir() + x.path }, x.name), ' ', h('span', null, x.lead))))];
  }
  // Links to the site's pages for games and ways of playing: real links, so they can be opened in a
  // new tab and followed by search engines, that open in place when clicked.
  function pageLinks(list) {
    return h('ul', { class: 'glist' }, list.map((x) => h('li', null, pageLink(x.name, gameUrl(x), () => openPage(x)), ' ', h('span', null, x.blurb))));
  }
  // A game's page, or a way of playing one at its own address.
  function openPage(x) {
    app.ask = null; app.ui.sharing = null; app.res.menu = false;
    app.gameId = x.id; saveSetup();
    go(gameUrl(x, true));
    route(); window.scrollTo(0, 0); app.newPage = true; render();
  }

  // A game against the computer, left unfinished on this device.
  // How long ago a game was left, for the game in progress: "Left 2 Hours Ago", or the date after a week.
  function agoText(at) {
    const mins = Math.floor((Date.now() - at) / 60000);
    if (mins < 1) return 'Just Now';
    if (mins < 60) return `${mins} Min Ago`;
    if (mins < 60 * 24) return `${plural(Math.floor(mins / 60), 'Hour')} Ago`;
    if (mins < 60 * 24 * 7) return `${plural(Math.floor(mins / 1440), 'Day')} Ago`;
    return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  // A table at this game, with other people, that a seat is still kept at (see findMine): the way back to it.
  function mineSheet() {
    const t = app.mine;
    if (!t || t.gameId !== app.gameId) return null;
    return h('div', { class: 'sheet' },
      h('h2', null, 'Your Seat at a Table'),
      h('p', { class: 'leadlabel' }, tableLine(t)),
      h('div', { class: 'cta' }, button('Back to Your Table', backToMine, 'primary big')),
      h('p', { class: 'hint' }, 'Your seat is kept for you while the table is open.'));
  }
  function resumeSheet() {
    const sv = savedGame(app.gameId);
    if (!sv) return null;
    return h('div', { class: 'sheet' },
      h('h2', null, 'Your Game in Progress'),
      h('p', { class: 'leadlabel' }, savedText(sv)),
      h('div', { class: 'cta' }, button('Resume Your Game', resumeGame, 'primary big')),
      h('p', { class: 'hint' }, 'Kept on this device only. A new game takes its place once you make a move in it.'));
  }

  const dayText = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const weekdayText = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  function dailySheet(id) {
    const D = DAILY[id], times = UI.dailyTimes(D.best), day = UI.localDay();
    const best = times[day] > 0 ? times[day] : 0;
    // The days before today, back to the first one, newest first: any can be played again.
    const before = [], since = D.since, back = (n) => new Date(Date.parse(day + 'T12:00:00Z') - n * 86400000).toISOString().slice(0, 10);
    for (let n = 1; n <= 3660 && back(n) >= since; n++) before.push(back(n));
    // (Each daily's list its own: the Flutter's opened leaves the Scatter's as it was.)
    const P = app.past[id] || {}, open = P.shown > 0, shown = before.slice(0, open ? P.shown : 0);
    // The board in hand may be another day's (a previous day just played again, or midnight has
    // passed with the page open): today's is asked for, once.
    if (app.server && app.boards[id] && app.boards[id].day !== day && app.boardAsked !== id + day) { app.boardAsked = id + day; loadDaily(id); }
    const d = serverLikely() && app.boards[id] && app.boards[id].day === day ? app.boards[id] : null, mine = dailyMine(id);
    const streak = UI.dailyStreak(D.best, day); // (days running, to today or, until today's is played, yesterday)
    return h('div', { class: 'sheet' },
      h('h2', { class: 'dhead' }, D.name, streak > 1 ? [' ', h('small', { class: 'dstreak' }, `${streak}-Day Streak`)] : null),
      h('p', { class: 'hint lead' }, D.lead),
      best ? h('p', { class: 'hint' }, `Your best today is ${D.time(best)}.`) : null,
      h('div', { class: 'cta' }, button(`Play ${D.today}${best ? ' Again' : ''}`, () => playDaily(id), 'primary big')),
      !serverLikely() ? null : [
        // (With the day, as the server writes it into the page: dailySheet in server.js.)
        h('h3', { class: 'bhead' }, 'Today\u2019s Fastest', h('small', null, weekdayText(day), d && d.count ? ` \u00b7 ${plural(d.count, 'Player')}` : null)),
        d && d.count ? UI.boardEl(d, mine && mine.id, 10, id) : h('p', { class: 'hint' }, d ? D.none : 'Loading the board\u2026'),
      ],
      !before.length ? null : [
        h('h3', { class: 'bhead' }, 'Previous Days', h('small', null, plural(before.length, 'Day'))),
        open ? null : h('div', { class: 'more' }, button('Show Previous Days', () => { app.past[id] = { shown: 14, day: null }; render(); }, 'small')),
        open ? h('p', { class: 'hint' }, 'Any earlier day can be played again. Open one to see that day\u2019s fastest. Your best time on each is kept on this device; it does not go on that day\u2019s board.') : null,
        open ? h('ul', { class: 'pdays' }, shown.map((past) => {
          // A day opened up: that day's board, and a button to play it.
          const opened = P.day === past, pd = app.dayBoards[`${id}/${past}`];
          return h('li', { class: opened ? 'open' : '' },
            h('button', { type: 'button', class: 'pday', 'aria-expanded': String(opened), onclick: () => { P.day = opened ? null : past; if (!opened && !pd) loadDaily(id, past); render(); } },
              h('span', { class: 'pdate' }, weekdayText(past)),
              times[past] > 0 ? h('span', { class: 'ptime' }, D.short(times[past])) : h('span', { class: 'pnone' }, 'Not Played')),
            opened ? h('div', { class: 'pdetail' },
              !app.server ? null : pd && pd.count ? [h('h3', { class: 'bhead' }, 'That Day\u2019s Fastest', h('small', null, plural(pd.count, 'Player'))), UI.boardEl(pd, null, 10, id)]
                : h('p', { class: 'hint' }, pd ? 'Nobody went on the board that day.' : 'Loading the board\u2026'),
              h('div', { class: 'cta' }, button(`Play ${D.that}`, () => playDaily(id, past), 'primary'))) : null);
        })) : null,
        open && shown.length < before.length ? h('div', { class: 'more' }, button('Show Earlier Days', () => { P.shown += 28; render(); }, 'small')) : null,
      ],
      // Every daily game is on Daily Deals.
      h('p', { class: 'dall' }, pageLink('All Daily Deals', dailyUrl(), () => nav('daily'), 'btn small')));
  }

  // ---------- the Results page ----------

  // A player's record at a game, from the games kept in this browser, in a line under the facts on
  // its page: nothing until one has been finished here.
  function recordLine(id) {
    const rec = UI.gameRecord(myResults(), id);
    return rec.played ? h('p', { class: 'record' }, h('b', null, 'Your Record'), ' ', UI.recordText(id, rec)) : null;
  }
  // At the top of Your Games, the record at each game played here, the most played first (or, with
  // one game chosen, at that one). Only so many games are kept, the latest: past that, it says so.
  function recordSheet(all, game) {
    const rows = GAME_LIST.filter((g) => game === 'all' || g.id === game).map((g) => ({ g, rec: UI.gameRecord(all, g.id) }))
      .filter((x) => x.rec.played).sort((a, b) => b.rec.played - a.rec.played);
    if (!rows.length) return null;
    return h('div', { class: 'sheet' },
      h('h2', null, 'Your Record'),
      h('ul', { class: 'records' }, rows.map(({ g, rec }) => h('li', null, h('b', null, g.name), ' ', h('span', null, UI.recordText(g.id, rec))))),
      all.length >= MY_RESULTS ? h('p', { class: 'hint' }, `Counted from the latest ${MY_RESULTS} games kept in this browser.`) : null);
  }

  // When a game finished, for its card: how long ago within the hour, then the time of day (the
  // day is the heading the card sits under). withDay: a card with no heading over it (a result
  // shared by its link) says the day as well, "Yesterday, 21:31".
  function whenText(at, withDay) {
    const mins = Math.floor((Date.now() - at) / 60000);
    if (mins < 1) return 'Just Now';
    if (mins < 60) return `${mins} Min Ago`;
    const time = new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    return withDay ? `${dayHeading(at)}, ${time}` : time;
  }
  // The day a game finished, as a heading: Today, Yesterday, or the date.
  function dayHeading(at) {
    const d = new Date(at), now = new Date(), key = (x) => x.getFullYear() * 10000 + x.getMonth() * 100 + x.getDate();
    if (key(d) === key(now)) return 'Today';
    if (key(d) === key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Yesterday';
    return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  }

  const clockText = (ms) => { const t = Math.round(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  // How long a game took: "45 Sec", "12 Min", "2 Hr 47 Min".
  const tookText = (secs) => { if (secs < 90) return `${secs} Sec`; const mins = Math.round(secs / 60); return mins < 60 ? `${mins} Min` : `${Math.floor(mins / 60)} Hr${mins % 60 ? ` ${mins % 60} Min` : ''}`; };
  // What a score is counted in, said for that many: "1 Pt", "2 Pts", "1 Chip". (The server has the same, in server.js.)
  const unitWord = (unit, n) => { const u = unit || 'Pts'; return Math.abs(n) === 1 && /[^s]s$/.test(u) ? u.slice(0, -1) : u; };
  // One finished game, as a card: the game and when, the players in the order they finished with
  // their place and score, and, where the game ran to several hands, its score sheet behind a button.
  function resultRow(r, mine) {
    const alone = r.players.length === 1, R = app.res;
    // Winners first, then by score (the lowest first in games where low wins).
    const order = r.players.map((p, i) => Object.assign({ i }, p)).sort((a, b) => (b.won - a.won) || (r.low ? a.score - b.score : b.score - a.score));
    // A winner is first; anyone else is one place behind everybody who did better. Level scores share a place.
    const better = (a, b) => (r.low ? a.score < b.score : a.score > b.score);
    const place = (p) => (p.won ? 1 : 1 + order.filter((q) => q.won || better(q, p)).length);
    // (52 Pickup: the time the table itself gave, to the tenth of a second. It was the time from the deal to
    // the end, Get Ready and all: "Took 26 Sec" for a scramble the table had said was won in 21.0 Seconds.)
    const took = r.played ? (alone && r.ms ? null : `Took ${(r.played / 1000).toFixed(1)} Seconds`) : r.secs ? `Took ${tookText(r.secs)}` : null;
    // A daily run says which day's it was, wherever it was played (at the server it is a private table of one).
    const where = !mine ? null : r.day ? `${(DAILY[dailyKey(r)] || DAILY.pickup).name}, ${dayText(r.day)}` : r.where === 'private' ? 'Private Table' : r.where === 'public' ? 'Public Table'
      : alonePatience(r.game) && alone ? null : r.game === 'blackjack' ? 'Against the Dealer' : alone ? 'Against the Clock' : 'Against the Computer';
    const scoreText = (p) => (r.unit === 'Place' ? (p.score === r.players.length ? 'The Shed' : placeText(p.score) + ' Out')
      : r.game === 'blackjack' || r.unit === 'Net Chips' ? (p.score > 0 ? `${p.score.toLocaleString()} Ahead` : p.score < 0 ? `${(-p.score).toLocaleString()} Behind` : 'Level')
        : `${p.score.toLocaleString()} ${unitWord(r.unit, p.score)}`);
    const rounds = alone ? null : sheetOf(r), open = !!R.open[r.id];
    // A public game has a page of its own to link to; one played here or at a private table goes as words and the game's link.
    const linked = !mine || r.where === 'public';
    // (One on every card: named with the game and when it was played.)
    const shareBtn = app.page === 'result' ? null : h('button', { type: 'button', class: 'rsort', 'aria-label': `Share: ${variantName(r.game, { style: r.style || 'custom' })}, ${whenText(r.at)}`, onclick: () => shareResult(r, linked) }, 'Share');
    return h('li', { class: 'result' },
      h('div', { class: 'rhead' },
        h('b', null, variantName(r.game, { style: r.style || 'custom' })),
        h('small', null, whenText(r.at, app.page === 'result'))),
      where || took ? h('p', { class: 'rwhere' }, [where, took].filter(Boolean).join(' · ')) : null,
      r.game === 'solitaire' && alone ? h('p', { class: 'rsolo' }, h('b', null, r.players[0].name), (r.players[0].won ? ` Solved It${r.ms ? ' in ' + clockText(r.ms) : ''}` : ` Got ${r.players[0].score} of 52 Cards Home`)
        + (r.points == null ? '' : r.style === 'standard' ? ` · ${r.points.toLocaleString()} Points` : ` · ${r.points < 0 ? '\u2212$' + (-r.points).toLocaleString() : '$' + r.points.toLocaleString()}`))
        : (r.game === 'freecell' || r.game === 'spider') && alone ? h('p', { class: 'rsolo' }, h('b', null, r.players[0].name), (r.players[0].won ? ` Solved It${r.ms ? ' in ' + clockText(r.ms) : ''}` : r.game === 'spider' ? ` Got ${r.players[0].score} of 8 Runs Off` : ` Got ${r.players[0].score} of 52 Cards Home`)
          + (r.points == null ? '' : ` · ${r.points.toLocaleString()} Points`))
        : GAMES[r.game] && GAMES[r.game].patience && alone ? h('p', { class: 'rsolo' }, h('b', null, r.players[0].name), (r.players[0].won ? ` Cleared It${r.ms ? ' in ' + clockText(r.ms) : ''}` : ` Cleared ${r.players[0].score} of 28 Cards`)
          + (r.points == null ? '' : ` · ${r.points.toLocaleString()} Points`))
        : alone && r.ms ? h('p', { class: 'rsolo' }, h('b', null, r.players[0].name), ` Picked Up All 52 in ${(r.ms / 1000).toFixed(1)} Seconds`)
        : h('ol', { class: 'rplayers' }, order.map((p) =>
          h('li', { class: p.won ? 'won' : '' },
            h('span', { class: 'rplace', 'aria-label': p.won ? 'Won' : placeText(place(p)) }, place(p)),
            h('span', { class: 'rname' }, h('b', null, p.name), mine && p.i === r.you ? h('i', null, 'You') : null, p.bot ? h('small', null, 'Computer') : null),
            h('span', { class: 'rscore' }, scoreText(p))))),
      rounds ? UI.sheetToggle(r.game, open, () => { R.open[r.id] = !open; render(); },
        () => UI.sheetEl(r.game, rounds, order.map((p) => ({ i: p.i, name: p.name, win: p.won }))), shareBtn)
        : shareBtn ? h('div', { class: 'rsheetbox' }, h('div', { class: 'rbtns' }, shareBtn)) : null);
  }

  // One choice from a list, shown as a button that opens the list beneath it: our own, since the
  // browser's drop-down looks like nothing else on the page. Arrow keys move through the list,
  // Escape or a tap anywhere else shuts it.
  let dropBack = false;
  function dropdown(label, choices, value, open, setOpen, onChange) {
    const current = choices.find((c) => c[0] === value) || choices[0];
    // Once the list shuts, the keyboard goes back to the button that opened it: the button drawn
    // next, since the page is drawn afresh, and again each time it is redrawn while the button has
    // the keyboard (as when the results asked for arrive).
    const back = () => { dropBack = true; };
    const held = document.activeElement && document.activeElement.classList.contains('dropbtn');
    if (!open && (dropBack || held)) { dropBack = false; setTimeout(() => { const btn = document.querySelector('.dropbtn'); if (btn) btn.focus({ preventScroll: true }); }, 0); }
    const keys = (e) => {
      const items = [...e.currentTarget.querySelectorAll('button')], at = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); back(); setOpen(false); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items[e.key === 'Home' ? 0 : items.length - 1].focus(); }
    };
    if (open) setTimeout(() => { const on = document.querySelector('.droplist .on'); if (on && !document.querySelector('.droplist').contains(document.activeElement)) on.focus({ preventScroll: true }); }, 0);
    return h('div', { class: 'drop' + (open ? ' open' : '') },
      h('button', { type: 'button', class: 'dropbtn', 'aria-haspopup': 'listbox', 'aria-expanded': String(!!open), onclick: () => setOpen(!open) },
        h('span', { class: 'droplabel' }, label), h('b', null, current[1]), h('span', { class: 'chev', 'aria-hidden': 'true' }, '\u25be')),
      open ? [
        h('div', { class: 'dropshade', onclick: () => setOpen(false) }),
        h('ul', { class: 'droplist', role: 'listbox', 'aria-label': label, onkeydown: keys }, choices.map(([v, text]) =>
          h('li', { role: 'none' }, h('button', { type: 'button', role: 'option', class: v === value ? 'on' : '', 'aria-selected': String(v === value), onclick: () => { back(); onChange(v); } },
            text, v === value ? h('span', { 'aria-hidden': 'true' }, '\u2713') : null))))] : null);
  }

  // The browser tab's title, and the one search engines read, for the page on screen.
  function pageTitle() {
    const site = "Dealer’s Left", R = app.res;
    // (At a table with other people, a turn leads the title: seen in the tab strip from another tab.)
    if (app.view) return `${app.view.started && UI.yourTurn() ? UI.yourTurn() + ' · ' : ''}${variantName(app.view.gameId, app.view.options)} · ${site}`;
    if (app.joinCode) { const t = app.invite && app.invite.code === app.joinCode && app.invite.facts; return `${t ? joinTitle(t, app.joinCode, true) : 'Join a Table'} · ${site}`; }
    const game = GAMES[app.gameId] && GAME_LIST.find((g) => g.id === app.gameId);
    switch (app.page) {
      case 'game': case 'new': { const way = app.page === 'game' && pathWay(app.gameId); return way ? `${GUIDE.title(way)} · ${site}` : game ? `${GUIDE.title(game)} · ${site}` : site; }
      case 'results': return `Results · ${site}`;
      case 'result': {
        const r = R.shared && R.shared.id === R.sharedId ? R.shared : null, won = r ? r.players.filter((p) => p.won).map((p) => p.name) : [];
        return r && won.length ? `${won.join(' and ')} Won at ${GAMES[r.game] ? GAMES[r.game].name : r.game} · ${site}` : `Result · ${site}`;
      }
      case 'about': return `About and Privacy · ${site}`;
      case 'daily': return `${GUIDE.DAILY_DEALS.title} · ${site}`; // (as the server's page has it)
      default: return `${site}: Free Card Games Online, No Sign-Up`;
    }
  }

  // The page's own address and name in its head: the canonical link, og:url and og:title, which the
  // server writes for the page first opened and which are kept up from then on as the title is. A
  // browser's own Share button sends the canonical link, so it must be the page on screen: a game's
  // page, About, Daily Deals, a result's link, and at a table other people can sit at (or its
  // invitation) the table's own link, as the site's Share button sends it. A game against the computer
  // has its game's page. The names are the server's for each (retitle, tablePage and resultPage in
  // server.js). Nothing is done where the server wrote no address (opened from disk).
  const HEAD = (() => {
    const tag = (q) => document.querySelector(q), url = tag('meta[property="og:url"]');
    let origin = null;
    try { origin = new URL(url.getAttribute('content')).origin; } catch (e) { /* no address written */ }
    return { origin, url, link: tag('link[rel="canonical"]'), title: tag('meta[property="og:title"]') };
  })();
  function headTags() {
    if (!HEAD.origin) return;
    const v = app.view, site = ' · Dealer’s Left';
    const table = v ? (app.conn && !app.conn.local && v.seats.length > 1 ? v.code : null) : app.joinCode;
    const id = v ? v.gameId : app.gameId, g = GUIDE.byId(id), way = !v && app.page === 'game' ? pathWay(id) : null;
    const facts = !v && app.invite && app.invite.code === table ? app.invite.facts : null;
    const path = table ? '?t=' + table
      : v || app.page === 'game' || app.page === 'new' ? (way || g || { path: '' }).path
      : app.page === 'result' ? '?r=' + app.res.sharedId : app.page === 'about' ? 'about' : app.page === 'daily' ? 'daily' : '';
    const title = table ? (v ? joinTitle({ host: v.hostName, gameId: v.gameId }, table) : facts ? joinTitle(facts, table) : 'Join a Table at Dealer’s Left')
      : v ? (g ? GUIDE.title(g) + site : pageTitle())
      : app.page === 'result' ? pageTitle().replace(site, '') : pageTitle();
    const set = (el, name, value) => { if (el && el.getAttribute(name) !== value) el.setAttribute(name, value); };
    set(HEAD.link, 'href', `${HEAD.origin}/${path}`);
    set(HEAD.url, 'content', `${HEAD.origin}/${path}`);
    set(HEAD.title, 'content', title);
  }

  // One result, from a shared link to it.
  async function loadShared(id) {
    app.res.sharedId = id;
    if (app.res.shared && app.res.shared.id === id) return;
    app.res.shared = null; app.res.sharedFailed = false;
    if (!app.server) { app.res.sharedFailed = true; return; }
    try {
      const res = await fetch('api/result?id=' + encodeURIComponent(id));
      const data = res.ok ? await res.json() : null;
      if (!data || !validResult(data.result)) throw new Error('gone');
      app.res.shared = data.result;
    } catch (e) { app.res.sharedFailed = true; }
    if (app.page === 'result' && !app.view) render();
  }

  // A result in words, to go with its link: "Bertie Won at Tripoley With 268 Chips".
  function resultText(r) {
    const name = GAMES[r.game] ? GAMES[r.game].name : r.game;
    const won = r.players.filter((p) => p.won), alone = r.players.length === 1, first = won[0] || r.players[0];
    if (GAMES[r.game] && GAMES[r.game].patience && alone) return first.won ? `${first.name} cleared ${GAMES[r.game].name}${r.ms ? ' in ' + clockText(r.ms) : ''} at Dealer’s Left.` : `${first.name} cleared ${first.score} of 28 cards at ${GAMES[r.game].name} at Dealer’s Left.`;
    if (r.game === 'solitaire' && alone) return first.won ? `${first.name} solved Solitaire${r.ms ? ' in ' + clockText(r.ms) : ''} at Dealer’s Left.` : `${first.name} got ${first.score} of 52 cards home at Solitaire at Dealer’s Left.`;
    if (r.game === 'freecell' && alone) return first.won ? `${first.name} solved FreeCell${r.ms ? ' in ' + clockText(r.ms) : ''} at Dealer’s Left.` : `${first.name} got ${first.score} of 52 cards home at FreeCell at Dealer’s Left.`;
    if (r.game === 'spider' && alone) return first.won ? `${first.name} solved Spider Solitaire${r.ms ? ' in ' + clockText(r.ms) : ''} at Dealer’s Left.` : `${first.name} got ${first.score} of 8 runs off at Spider Solitaire at Dealer’s Left.`;
    if (alone && r.ms) return `${first.name} picked up all 52 cards in ${(r.ms / 1000).toFixed(1)} seconds at Dealer’s Left.`;
    const names = won.map((p) => p.name).join(' and ');
    const score = r.unit === 'Place' || r.game === 'blackjack' ? '' : r.unit === 'Net Chips' ? ` ${first.score.toLocaleString()} chips ahead` : ` with ${first.score.toLocaleString()} ${unitWord(r.unit, first.score).toLowerCase().replace(/^pts$/, 'points').replace(/^pt$/, 'point')}`;
    return won.length ? `${names} won a game of ${name}${won.length === 1 ? score : ''} at Dealer’s Left.` : `A game of ${name} at Dealer’s Left.`;
  }
  const resultLink = (r, linked) => (!location.protocol.startsWith('http') || onLan() ? '' : linked ? `${location.origin}${homePath()}?r=${r.id}` : gameLink(r.game, location.origin + homePath().replace(/[^/]*$/, '')));
  const shareResult = (r, linked) => share(resultText(r), { url: resultLink(r, linked !== false) });

  function sharedScreen() {
    const R = app.res, r = R.shared && R.shared.id === R.sharedId ? R.shared : null;
    const game = r && GAMES[r.game];
    return h('div', { class: 'screen home lobby' },
      h('header', { class: 'bar' },
        homeLink(),
        h('h1', { class: 'title', tabindex: '-1' }, 'Result')),
      !r ? h('div', { class: 'sheet' }, h('p', { class: 'hint first' }, R.sharedFailed ? 'That result is no longer kept. Only the most recent public games are.' : 'Loading…'))
        : h('ul', { class: 'results' }, resultRow(r, false)),
      h('div', { class: 'more' },
        r && game ? button(`Play ${game.name}`, () => nav('game', r.game), 'primary') : null,
        r ? button('Share', () => shareResult(r)) : null,
        button('All Results', () => { app.res.game = 'all'; nav('results'); })),
      h('p', { class: 'hint center' }, 'Dealer’s Left: traditional card games in the browser, free and with no account. Play the computer or share a table with friends.'));
  }

  function resultsScreen() {
    const R = app.res;
    const tab = app.server ? R.tab || 'public' : 'mine', mine = tab === 'mine';
    const all = mine ? myResults() : R.list;
    const shown = all && (R.game === 'all' ? all : all.filter((r) => r.game === R.game));
    const which = R.game === 'all' ? '' : GAMES[R.game].name + ' ';
    const pick = (label, cls, choices, value, onChange) => h('div', { class: 'seg ' + cls, role: 'group', 'aria-label': label }, choices.map(([v, text]) =>
      h('button', { type: 'button', class: v === value ? 'on' : '', 'aria-pressed': String(v === value), onclick: () => onChange(v) }, text)));
    const games = [['all', 'All Games']].concat(GAME_LIST.map((g) => [g.id, g.name]));
    // The newest come first: a heading for each day, and the day's games under it.
    const days = [];
    for (const r of shown || []) {
      const day = dayHeading(r.at), last = days[days.length - 1];
      if (last && last.day === day) last.list.push(r); else days.push({ day, list: [r] });
    }
    return h('div', { class: 'screen home lobby' },
      h('header', { class: 'bar' },
        homeLink(),
        h('h1', { class: 'title', tabindex: '-1' }, 'Results')),
      h('div', { class: 'rfilter' },
        app.server ? pick('Show', 'rtabs', [['public', 'Public Games'], ['mine', 'Your Games']], tab, (v) => { R.tab = v; render(); }) : null,
        dropdown('Game', games, R.game, R.menu, (open) => { R.menu = open; render(); }, (v) => { R.menu = false; R.game = v; R.list = null; loadResults(); render(); }),
        h('p', { class: 'hint' }, mine ? 'Your games against the computer and at private tables. Kept in this browser only: nobody else can see them.'
          : 'Finished games at public tables with two or more people. Games at private tables are never listed.')),
      mine && all.length ? recordSheet(all, R.game) : null,
      !shown ? h('div', { class: 'sheet' }, h('p', { class: 'hint first' }, R.failed ? 'The results could not be loaded. Try again in a moment.' : 'Loading…'))
        : !shown.length ? h('div', { class: 'sheet' }, h('p', { class: 'hint first' }, mine ? `No finished ${which}games in this browser yet.` : `No finished public ${which}games yet.`),
          h('div', { class: 'more' }, pageLink('Choose a Game to Play', homeUrl(), () => nav('home'), 'btn')))
          : days.map((d) => [
            h('h2', { class: 'rday' }, d.day, h('small', null, plural(d.list.length, 'Game'))),
            h('ul', { class: 'results' }, d.list.map((r) => resultRow(r, mine)))]),
      mine && all.length ? h('div', { class: 'more' }, button('Clear Your Results', () => { app.ui.clearing = true; render(); }, 'small')) : null);
  }

  // Step three, only for a new game: its rules, then play the computer or host a table.
  function newGameScreen() {
    const game = GAME_LIST.find((g) => g.id === app.gameId), opts = app.opts[app.gameId];
    const maxBots = GAMES.poker.seats(app.opts.poker) - 1;
    const setOpts = (next) => { app.opts[app.gameId] = next; saveSetup(); render(); };
    const solo = alonePatience(app.gameId) && opts.players === 1; // one player and nobody else: no table to host
    const kept = resumeSheet(); // (opened from disk this is the game's page)
    const playLabel = playText(app.gameId, opts);
    return h('div', { class: 'screen home lobby' },
      h('header', { class: 'bar' },
        UI.backButton(app.server ? `Back to ${game.name}` : 'All Games', () => nav(app.server ? 'game' : 'home')),
        h('h1', { class: 'title', tabindex: '-1' }, `New ${game.name} Game`)),
      app.server ? null : recordLine(app.gameId), // (opened from disk, this is the game's page)
      kept,
      h('div', { class: 'sheet' },
        optionsPanel(app.gameId, opts, setOpts, false),
        app.gameId === 'poker' ? field({ label: 'Computer Players', choices: Array.from({ length: maxBots }, (_, i) => [i + 1, String(i + 1)]) },
          Math.min(app.bots, maxBots), (v) => { app.bots = v; saveSetup(); render(); }) : null,
        GAMES[app.gameId].realtime || solo || (app.gameId === 'blackjack' && opts.players === 1) ? null : field(SPEED, app.quick, (v) => { app.quick = v; saveSetup(); render(); }),
        h('div', { class: 'cta' },
          button(playLabel, playLocal, kept ? 'big' : 'primary big'),
          solo ? null : button('Host a Table for Friends', hostTable, 'big', !app.server)),
        app.server || solo ? null : h('p', { class: 'hint' }, 'To play with friends, start the server with ', h('code', null, 'node server.js'), ' and open the address it prints.')),
      !app.server && app.gameId === 'freecell' ? dealSheet() : null,
      !app.server ? dailiesOf(app.gameId).map(dailySheet) : null);
  }

  // FreeCell's deals by number, as Microsoft numbered them: one typed in is played alone.
  function dealSheet() {
    const G = GAMES.freecell;
    const play = (e) => {
      e.preventDefault();
      const n = Number(String(e.target.elements.deal.value).trim());
      if (!Number.isInteger(n) || n < 1 || n > G.DEALS) return toast(`A Deal Number Is 1 to ${G.DEALS.toLocaleString('en-GB')}`);
      app.gameId = 'freecell'; saveSetup();
      startLocal(Object.assign({}, app.opts.freecell, { players: 1, number: n }));
    };
    const box = h('input', { name: 'deal', type: 'text', maxLength: 5, placeholder: 'Deal Number', 'aria-label': 'Deal Number' });
    const off = { autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', inputmode: 'numeric', pattern: '[0-9]*', enterkeyhint: 'go', 'data-1p-ignore': '', 'data-lpignore': 'true', 'data-form-type': 'other' };
    for (const k in off) box.setAttribute(k, off[k]);
    return h('form', { class: 'sheet codejoin', onsubmit: play },
      h('h2', null, 'Play a Deal by Number'),
      h('p', { class: 'hint lead' }, `Microsoft\u2019s FreeCell deals, 1 to ${G.DEALS.toLocaleString('en-GB')}, dealt exactly as Windows deals them. All can be won but ${G.UNSOLVABLE[0]}.`),
      h('div', { class: 'row' }, box, h('button', { class: 'btn', type: 'submit' }, 'Play This Deal')));
  }

  // Arriving by an invitation link: what the table is (its game, whose it is, how many are seated) as
  // soon as the server has said, and what the site is, for a friend who has never heard of it. A table
  // that has gone is said at once, before a name is asked for.
  function joinScreen() {
    const code = app.joinCode, inv = app.invite && app.invite.code === code ? app.invite : null, t = inv && inv.facts;
    const gone = !!inv && inv.asked && t === null;
    return h('div', { class: 'screen home' },
      brand(),
      gone ? h('div', { class: 'sheet' },
        h('h2', null, 'There Is No Table With That Code'),
        h('p', { class: 'hint first' }, `There is no table ${code} now: everyone may have left it, or the link may be mistyped. You can still play any game against the computer, or host a table of your own.`),
        h('div', { class: 'cta' }, pageLink('See All Games', homeUrl(), () => nav('home'), 'btn primary big')))
        : h('form', { class: 'sheet', onsubmit: (e) => { e.preventDefault(); enterTable(code); } },
          h('h2', null, joinTitle(t, code)),
          t ? h('p', { class: 'leadlabel' }, tableLine(t)) : h('p', { class: 'hint lead' }, inv && !inv.asked ? 'Finding the table…' : `Table code ${code}.`),
          t && t.over ? h('p', { class: 'hint lead' }, 'The game at this table has finished. You can still go in, and the host can deal another.') : null,
          nameField(),
          h('div', { class: 'cta' },
            h('button', { class: 'btn primary big', type: 'submit' }, t && t.started ? 'Go to the Table' : 'Take a Seat'),
            button('Not Now', () => nav('home'), 'big'))),
      h('p', { class: 'hint center' }, 'Dealer’s Left: traditional card games in the browser, free, with nothing to install and no account. Play the computer, or with friends at a table like this one.'));
  }

  function nameModal() {
    const done = (e) => {
      e.preventDefault();
      const then = app.ask.then;
      app.ask = null; saveSetup(); render();
      then();
    };
    return h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) { app.ask = null; render(); } } },
      h('form', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': app.ask.title, onsubmit: done },
        h('h2', null, app.ask.title),
        app.ask.line ? h('p', { class: 'leadlabel' }, app.ask.line) : null,
        nameField(),
        app.ask.note ? h('p', { class: 'hint' }, app.ask.note) : null,
        h('div', { class: 'cta' },
          h('button', { class: 'btn primary big', type: 'submit' }, app.ask.cta),
          button('Cancel', () => { app.ask = null; render(); }, 'big'))));
  }

  // A link as a QR code: black on white whatever the page's colours, with the four modules of white
  // round it that a camera needs, drawn as one path (js/qr.js).
  function qrCode(url) {
    let m;
    try { m = CT.qr.matrix(url, { ecc: 'M' }); } catch (e) { return null; }
    const NS = 'http://www.w3.org/2000/svg', side = m.size + 8;
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const svg = el('svg', { viewBox: `0 0 ${side} ${side}`, 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' });
    svg.append(el('rect', { class: 'qbg', width: side, height: side }), el('path', { d: CT.qr.path(m, 4) }));
    return h('div', { class: 'qr', role: 'img', 'aria-label': 'QR Code of the Link to This Table', title: url }, svg);
  }

  // Why a player's seat went when the host cut the number of seats: said in the lobby, and in the
  // box that tells them what the host changed.
  function bumpedWhy(v) {
    const b = v.bumped, seats = `${b.seats} ${b.seats === 1 ? 'seat' : 'seats'}`;
    return `${b.by || 'The host'} changed the table to ${seats} while ${b.people} people were sitting. `
      + `Computer players are taken out first, but there were still more people than seats, so the ${b.seats === 1 ? 'seat' : seats} stayed with the ${b.seats === 1 ? 'player' : 'players'} listed first.`;
  }

  function lobbyScreen(v) {
    const url = shareUrl(v.code);
    const copyIt = () => copyText(url, 'Link Copied');
    const shareIt = () => shareLink(url, `Join my ${GAMES[v.gameId].name} table at Dealer’s Left (code ${v.code}):`);
    // The rules as the host set them (not as the table tidies them), sent back with every change, a table setting's too.
    const hostRules = v.rules ? Object.assign({}, GAMES[v.gameId].defaults, v.rules) : v.options;
    const configure = (patch) => send(Object.assign({ type: 'configure', gameId: v.gameId, options: hostRules }, patch));
    const humans = v.seats.filter((s) => s.kind === 'human').length;
    const empty = v.seats.filter((s) => s.kind === 'empty').length;
    const fills = v.gameId !== 'poker';
    // A four-seat game that also works three-handed can start one short instead of adding the computer.
    const seated = v.seats.length - empty;
    const threeOk = v.gameId === 'hearts' || (v.gameId === 'bridge' && v.options.style === 'singapore');
    const startShort = v.host && threeOk && v.seats.length === 4 && seated === 3;
    // On a phone the invitation (the code, the square, the link) fills the screen and more, and Start
    // was a long way under it: there it stands in a bar of its own at the foot of the screen, which
    // stays put as the page scrolls, with who has sat down so far said over it.
    const phone = UI.sizes.narrow;
    const startButton = () => button(empty && fills ? 'Start (Computer Fills Empty Seats)' : 'Start the Game', () => send({ type: 'start' }), 'primary big');
    const waitLine = () => h('p', { class: 'wait' }, `Waiting for ${v.hostName || 'the Host'} to Start the Game`);
    const sat = v.seats.filter((s) => s.kind !== 'empty').map((s, i) => (s.kind === 'bot' ? `${s.name} (Computer)` : s.name));
    const inviteOpen = app.inviteOpen && app.inviteOpen.code === v.code ? app.inviteOpen.open : !!v.host && empty > 0;
    return h('div', { class: 'screen home lobby' + (phone ? ' footed' : '') },
      h('header', { class: 'bar' },
        UI.backButton('Leave Table', leave),
        h('div', { class: 'title' }, `Table ${v.code}`),
        h('div', { class: 'info' }, h('span', null, v.public ? 'Public' : 'Private'))),
      h('div', { class: 'sheet' },
        v.host ? null : h('h2', null, `${v.hostName || 'The Host'}’s Table`),
        // The invitation folds away under its heading (asked for by the owner, 12 December 2026: many who
        // join will not want to ask anyone else, and the table may be full). Open for the host while there
        // is a seat to fill; shut for everyone else, and once every seat is taken, until it is opened.
        h(v.host ? 'h2' : 'h3', { class: 'foldhead' }, h('button', { class: 'fold', type: 'button', 'aria-expanded': String(inviteOpen), onclick: () => { app.inviteOpen = { code: v.code, open: !inviteOpen }; render(); } },
          'Invite Players', h('span', { class: 'chev', 'aria-hidden': 'true' }, inviteOpen ? '\u25b4' : '\u25be'))),
        // For friends in the same room: the code large enough to read out, and the link as a QR code
        // for a phone's camera. (A screen reader is given the code a letter at a time: whole, it is
        // read as a word, or not one.)
        !inviteOpen ? null : [
        h('div', { class: 'invite' },
          h('p', { class: 'tcode' }, h('span', { class: 'flabel' }, 'Table Code'), h('b', { 'aria-hidden': 'true' }, v.code), h('span', { class: 'vh' }, String(v.code).split('').join(' '))),
          qrCode(url)),
        h('p', { class: 'hint' }, `Point a phone’s camera at the square, or type the code under Have a Table Code? on the game list. ${onLan() ? 'Anyone on the same network can open the link.' : 'Anyone with the link can join.'}`),
        // On a phone, Share Link is the main button: it brings up the phone's own share sheet.
        onPhone() ? [
          h('div', { class: 'cta sharebig' },
            button('Share Link', shareIt, 'primary big'),
            button('Copy Link', copyIt, 'big')),
          h('input', { class: 'sharelink', type: 'text', readOnly: true, value: url, 'aria-label': 'Link to This Table', onfocus: (e) => e.target.select() })]
          : h('div', { class: 'share' },
            h('input', { type: 'text', readOnly: true, value: url, 'aria-label': 'Link to This Table', onfocus: (e) => e.target.select() }),
            button('Copy Link', copyIt, 'small'),
            button('Share Link', shareIt, 'small'))],
        v.host ? field({ label: 'Who Can Join', choices: [[false, 'Private: Link or Code Only'], [true, 'Public: Listed for Everyone']] }, v.public, (pub) => configure({ public: pub })) : null,
        h('p', { class: 'hint' }, v.public ? 'Public: when a game with two or more people finishes, the names and scores are shown to everyone on the Results page.'
          : 'Private: results are kept only in the browsers of the people who played.')),
      h('div', { class: 'sheet' },
        h('h2', null, 'Seats'),
        h('ul', { class: 'seats' }, v.seats.map((s, i) =>
          h('li', { class: s.kind },
            h('span', { class: 'dot' }),
            s.kind === 'empty' ? h('span', { class: 'who' }, fills ? 'Open Seat (Computer Plays If Nobody Joins)' : 'Open Seat')
              : h('span', { class: 'who' }, h('b', null, s.name), s.kind === 'bot' ? ' · Computer' : '', s.host ? ' · Host' : '', i === v.you ? ' · You' : '', s.connected ? '' : ' · Away'),
            v.host && s.kind === 'bot' ? button('Remove', () => send({ type: 'removeBot', seat: i }), 'small') : null))),
        v.watchers ? h('p', { class: 'hint' }, `Watching: ${v.watchers}`) : null,
        // The host cut the number of seats and this player's went. They are told exactly why, and how to sit again.
        v.bumped ? h('div', { class: 'bumped', role: 'status' },
          h('h3', null, 'You Have Lost Your Seat'),
          h('p', { class: 'hint' }, bumpedWhy(v)),
          empty ? button('Take a Seat', () => send({ type: 'join', name: myName(), key: seatKey() }), 'primary')
            : h('p', { class: 'hint' }, 'You can watch from here, and take a seat if one comes free.')) : null,
        v.host ? h('div', { class: 'cta' },
          phone ? null : startButton(),
          startShort ? button('Start With 3 Players', () => app.conn.send({ type: 'configure', gameId: v.gameId, options: Object.assign({}, hostRules, { players: 3 }) })
            .then(() => app.conn.send({ type: 'start' })).catch(fail), 'big') : null,
          button('Add a Computer Player', () => send({ type: 'addBot' }), 'big', !empty))
          : phone ? null : waitLine(),
        v.host && humans < 2 ? h('p', { class: 'hint' }, 'Nobody else has joined yet. You can start anyway and play the computer.') : null),
      v.host ? hostGameSheet(v, configure) : [
        h('div', { class: 'sheet' },
          h('h2', null, variantName(v.gameId, v.options)),
          h('dl', { class: 'rules' }, rulesShown(v.gameId, v.options).map(([k, val]) => [h('dt', null, k), h('dd', null, rich(val))]))),
        h('div', { class: 'sheet' },
          h('h2', null, 'If a Player Leaves or Goes Quiet'),
          h('dl', { class: 'rules' }, tableSummary(v).map(([k, val]) => [h('dt', null, k), h('dd', null, val)])))],
      phone ? h('div', { class: 'lobbyfoot' },
        h('p', { class: 'lfseats' }, h('b', null, `${seated} of ${v.seats.length} Seats Taken`), sat.length ? ': ' + sat.join(', ') : ''),
        v.host ? startButton() : waitLine()) : null);
  }

  // The host's say over what is played. The table was set up a moment ago on the page before, so
  // changing it here is rare: the sheet is the game's name and three tabs, all shut until one is
  // wanted. Pressing an open tab shuts it again.
  const LOBBY_TABS = [['rules', 'Rules'], ['change', 'Change Rules'], ['game', 'Change Game']];
  function hostGameSheet(v, configure) {
    const open = LOBBY_TABS.some(([id]) => id === app.ui.lobbyTab) ? app.ui.lobbyTab : null;
    const others = v.seats.some((s, i) => s.kind === 'human' && i !== v.you); // somebody else has sat down
    const fixed = others && v.public; // they chose this game from the list of public tables: it stays
    // The rules as set, as in lobbyScreen; while the host is still changing them, as they have them
    // here (app.ui.hostDraft), sent to the table once they stop for a moment. So two quick taps on a
    // stepper are two steps, and the players are not shown every step on the way.
    const sent = v.rules ? Object.assign({}, GAMES[v.gameId].defaults, v.rules) : v.options;
    const draft = app.ui.hostDraft && app.ui.hostDraft.gameId === v.gameId ? app.ui.hostDraft.opts : null;
    const hostRules = draft || sent;
    const change = (next) => {
      app.opts[v.gameId] = next; saveSetup();
      app.ui.hostDraft = { gameId: v.gameId, opts: next };
      clearTimeout(app.ui.hostTimer);
      app.ui.hostTimer = setTimeout(() => {
        // (Not if the host has gone on to another game, or left, in the meantime.)
        if (!app.view || app.view.gameId !== v.gameId) { app.ui.hostDraft = null; return; }
        configure({ options: next });
        // (Kept a little longer, until the table's own copy has come back.)
        app.ui.hostTimer = setTimeout(() => { app.ui.hostDraft = null; render(); }, 1500);
      }, 400);
      render();
    };
    const panel = open === 'rules' ? h('dl', { class: 'rules' }, rulesShown(v.gameId, v.options).concat(tableSummary(v)).map(([k, val]) => [h('dt', null, k), h('dd', null, rich(val))]))
      : open === 'change' ? [
        others ? h('p', { class: 'hint first' }, 'Everyone at the table is shown what you change.') : null,
        optionsPanel(v.gameId, hostRules, change, false, true),
        GAMES[v.gameId].realtime ? null : field(SPEED, v.quick, (quick) => { app.quick = quick; saveSetup(); configure({ quick }); }),
        h('h3', null, 'If a Player Leaves or Goes Quiet'),
        tableFields(v).map((f) => field(f, v[f.key], (value) => configure({ [f.key]: value })))]
        : open === 'game' && fixed ? h('p', { class: 'hint first' }, `The game cannot be changed at a public table once other players have joined: they came to play ${GAMES[v.gameId].name}. To play something else, host a new table.`)
        : open === 'game' ? [others ? h('p', { class: 'hint first' }, 'Everyone at the table is shown what you change.') : null, h('div', { class: 'gametabs' }, GAME_LIST.map((g) =>
          h('button', { type: 'button', class: g.id === v.gameId ? 'on' : '', 'aria-pressed': String(g.id === v.gameId), onclick: () => configure({ gameId: g.id, options: app.opts[g.id] }) }, h('b', null, g.name), h('small', null, g.blurb))))]
          : null;
    return h('div', { class: 'sheet' },
      h('h2', null, variantName(v.gameId, v.options)),
      h('div', { class: 'seg ltabs' }, LOBBY_TABS.map(([id, label]) =>
        h('button', { type: 'button', class: id === open ? 'on' : '', 'aria-expanded': String(id === open), 'aria-controls': 'lobbypanel',
          onclick: () => {
            app.ui.lobbyTab = id === open ? null : id; render();
            // What the tab opened is under it, and on a phone under the foot of the screen: it is brought up.
            const now = document.getElementById('lobbypanel'), sheet = now && now.closest('.sheet');
            if (sheet && now.getBoundingClientRect().top > window.innerHeight * 0.6) sheet.scrollIntoView({ block: 'start', behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          } }, label))),
      panel ? h('div', { class: 'lpanel', id: 'lobbypanel' }, panel) : null);
  }

  // What a screen reader is told at a table. Every redraw replaces the whole screen, and a live region
  // in it with everything else, so what it said was heard or not as the screen reader pleased, and the
  // computer's plays not at all. The page has one region of its own instead, outside the app and never
  // redrawn (#say, in index.html), and after each drawing of a table it is given what has changed: the
  // cards the others have just played and who took the trick, the new lines of the game's log, a
  // notice that has just gone up (a hand swapped, a partner called), and what the line above the hand
  // now says. A moment after the table settles, a few at most, in one breath: a quick run of plays is
  // not a flood, and 52 Pickup's scramble is not a word at all. What neither the log nor the trick
  // tells of, the table says itself (T.say in js/ui.js, heard here as a notice is): a call in Bridge's
  // bidding, the flop, the card just drawn. A patience game's move is one short line, said in place
  // of the last if that has not been heard yet (ctx.say), as is a press that was refused.
  const sayEl = document.getElementById('say');
  const SAY_MOST = 6, SAY_QUIET = 500, SAY_LONGEST = 1500; // lines heard at once; a pause, and the longest wait, in ms
  const SUIT_WORD = { '♠': 'Spades', '♥': 'Hearts', '♦': 'Diamonds', '♣': 'Clubs' };
  // (sayMoved: the line above the hand has changed since it was last heard, even if it has
  // changed back, as Your Turn does when the others play round to you again.)
  // (sayAbout: the player the line last heard was about, who is not then said to be waited for.)
  let heard = null, sayQueue = [], sayTimer = 0, sayFirst = 0, sayLast = '', sayMoved = false, sayAbout = null;
  // Words as they should be heard: a card by its name ("Queen of Spades", not "Q, black spade suit"),
  // a contract or a bid by its level and suit ("4 Spades"), and a suit on its own by its name.
  function spoken(text) {
    let t = String(text).replace(/[︎️⁣]/g, '');
    if (/\b(Contract|Bids?)\b/.test(t)) t = t.replace(/\b([1-7])(?:([♠♥♦♣])|NT\b)/g, (all, n, su) => UI.bidName(n, su ? 'SHDC'['♠♥♦♣'.indexOf(su)] : 'N'));
    // (A result names its contract too, "Ada’s 2♠ Doubled: Down 1": a bid, and not the 2 of Spades.)
    t = t.replace(/(['’]s )([1-7])(?:([♠♥♦♣])|NT\b)(?=:| Doubled| Redoubled)/g, (all, pre, n, su) => pre + UI.bidName(n, su ? 'SHDC'['♠♥♦♣'.indexOf(su)] : 'N'));
    t = t.replace(/(^|[^\w])(10|[2-9AKQJT])([♠♥♦♣])/g, (all, before, r, su) => before + UI.cardName((r === '10' ? 'T' : r) + 'SHDC'['♠♥♦♣'.indexOf(su)]));
    t = t.replace(/(of (?:Spades|Hearts|Diamonds|Clubs)) (?=(?:Ace|King|Queen|Jack|10|[2-9]) of )/g, '$1, '); // (a run of cards, a meld say, a card at a time)
    return t.replace(/[♠♥♦♣]/g, (su) => SUIT_WORD[su]).replace(/\s+/g, ' ').trim();
  }
  // The line above the hand as it should be heard: without its clocks, which tick between drawings
  // (a phrase that leads up to one, "Next Hand in", goes with it), and without a count that changes
  // with every move (a patience game's Moves, Points and dollars), which would be heard move after move.
  function promptWords(el) {
    if (!el) return '';
    const copy = el.cloneNode(true);
    for (const clock of copy.querySelectorAll('.tclock, .stimer')) clock.replaceWith('⁣');
    return copy.textContent.split(' · ')
      .filter((part) => !/\bin\s*⁣\s*$/.test(part))
      .map((part) => part.replace(/⁣/g, '').trim())
      .filter((part) => part && !/^(Total )?[−-]?\$?[\d,]+( (Moves?|Points?))?$/.test(part))
      .join('. ');
  }
  // What is heard at once, from what has happened since last time (plays, as { who, card }, and
  // lines) and the line above the hand. A run of plays is one line, "West 7♥, North Q♥, East K♥", as
  // are lines one after another about the same player, "East Takes the Trick, Takes 3 Points": a
  // trick the computer plays quickly is heard whole, not cut down to its last few lines. A play the
  // log tells of ("North Played 8♣", in Shed) runs on with the others. Only past `most` lines are
  // the oldest left out. A line the next one says again with more to it ("You Draw", then "You Draw
  // the 7♥") is left out. The line above the hand comes last, if it has changed since it was last
  // heard (or changed and changed back), except a Waiting after a play: the next play says it. Nor
  // is it heard when a line has just said it and more ("East Takes the Trick", Bridge's "East Wins
  // the Trick", "Dev Wins 150" after "Dev Wins 150 With Three Aces"), nor a Waiting for the player
  // the last line heard was about (`said`): who took the trick is known to lead.
  // names: the players', the longest first. (On its own, with nothing from outside it: test/say.js.)
  function sayPlan(queue, names, prompt, last, moved, most, said) {
    const lines = [], who = (x) => names.find((n) => x.startsWith(n + ' ') && /^[A-Z]/.test(x.slice(n.length + 1)));
    let run = null, about = null;
    queue = queue.filter((x, i) => !(typeof x === 'string' && typeof queue[i + 1] === 'string' && queue[i + 1].startsWith(x + ' ')));
    for (const item of queue) {
      const told = typeof item === 'string' && /^(.+?) (?:Plays the|Plays|Played) ([^:,]+)$/.exec(item);
      const play = typeof item !== 'string' ? { who: item.who, card: item.card, line: `${item.who} ${item.who === 'You' ? 'Play' : 'Plays'} the ${item.card}` }
        : told && names.includes(told[1]) ? { who: told[1], card: told[2], line: item } : null;
      if (play) {
        if (run) { run.push(play); lines[lines.length - 1] = run.map((x) => `${x.who} ${x.card}`).join(', '); }
        else { run = [play]; lines.push(play.line); }
        about = null;
        continue;
      }
      run = null;
      const n = item.includes(':') ? null : who(item);
      if (n && n === about) lines[lines.length - 1] += ', ' + item.slice(n.length + 1);
      else lines.push(item);
      about = n;
    }
    const out = lines.slice(-(most - 1));
    const took = prompt.replace(/ Win(s?) the Trick$/, ' Take$1 the Trick');
    const told = out.some((x) => x === took || x.startsWith(took + ', ') || x.startsWith(took + ' '));
    const known = !out.length && !!said && (prompt === `Waiting for ${said}` || prompt.startsWith(`Waiting for ${said} `));
    if (prompt && (prompt !== last || moved) && !(out.length && /^Waiting\b/.test(prompt)) && !told && !known) out.push(prompt);
    return out;
  }
  // What the table shows now, to set against what it showed when last looked at.
  function tableNow() {
    const log = Array.from(root.querySelectorAll('.drawer .log li'), (li) => li.textContent).reverse(); // (the drawer lists the newest first)
    const trick = Array.from(root.querySelectorAll('.felt .tcard[aria-label]'), (el) => ({ label: el.getAttribute('aria-label'), won: el.classList.contains('winner') }));
    // (A notice is known by its words, or by a key of its own where the same words come twice, as
    // "Ada Passes" does; one marked so is heard on sitting down too, as the cards on the board are.)
    const notes = Array.from(root.querySelectorAll('.felt [data-say]'), (el) => ({ id: el.dataset.sayKey || el.dataset.say, text: el.dataset.say, sit: el.dataset.saySit != null }));
    return { log, trick, notes, prompt: promptWords(root.querySelector('.dock .prompt')) };
  }
  // The lines at the end of a log that were not there before. The log a table sends is its last forty
  // lines, so the old one may have lost lines from its start as well as the new one gained them at its end.
  function newLines(was, now) {
    for (let k = Math.min(was.length, now.length); k > 0; k--) {
      let same = true;
      for (let i = 0; i < k && same; i++) same = was[was.length - k + i] === now[i];
      if (same) return now.slice(k);
    }
    return now.slice(-SAY_MOST); // (a log begun, or begun again for a new game)
  }
  function announce() {
    if (!sayEl) return;
    const v = app.view, g = v && v.started && v.game;
    if (!g) {
      if (heard) { heard = null; sayQueue = []; clearTimeout(sayTimer); sayTimer = 0; sayEl.textContent = ''; sayLast = ''; sayMoved = false; sayAbout = null; }
      return;
    }
    const now = tableNow(), was = heard;
    now.phase = g.phase;
    heard = now;
    // Sitting down: the line above the hand is heard, but nothing that happened before, only the
    // cards that lie on the table for everyone (Hold'em's board, Stud's up-cards).
    if (!was) { sayQueue.push(...now.notes.filter((x) => x.sit).map((x) => x.text)); return sayLater(true); }
    if (now.prompt !== was.prompt) sayMoved = true;
    if (g.game === 'pickup' && g.phase === 'play') return sayLater(); // (the scramble: only what the line says)
    // A daily's count down over: Go is shown on the felt, and the line then holds only the moves and
    // the clock, which are not heard, so Go is said. (52 Pickup's line has words of its own at Go.)
    if (was.phase === 'count' && g.phase === 'play') sayQueue.push('Go!');
    // (One's own play is not told back. In Bridge the declarer plays dummy's cards: theirs, played
    // by them, are told to the player who is dummy, and not told back to the declarer.)
    const before = new Set(was.trick.map((t) => t.label)), seat = (i) => (i != null && v.seats[i] ? v.seats[i].name : null);
    const dummy = g.dummy === v.you ? seat(g.declarer) : null, mine = g.declarer === v.you ? seat(g.dummy) : null;
    for (const t of now.trick) {
      const m = !before.has(t.label) && /^(.*), Played by (.*)$/.exec(t.label);
      if (m && m[2] === 'You' && dummy) sayQueue.push(`${dummy} Plays the ${m[1]} From Dummy`);
      else if (m && m[2] !== 'You' && m[2] !== mine) sayQueue.push({ who: m[2], card: m[1] });
    }
    const won = now.trick.find((t) => t.won), wonBefore = was.trick.some((t) => t.won && t.label === (won && won.label));
    if (won && !wonBefore) { const who = won.label.replace(/^.*, Played by /, ''); sayQueue.push(`${who} ${who === 'You' ? 'Take' : 'Takes'} the Trick`); }
    // What this player did is told to them as "You Call 10", not by their name.
    const names = v.seats.map((x) => x && x.name).filter(Boolean).sort((a, b) => b.length - a.length), me = seat(v.you);
    const you = (line) => (me && me !== 'You' && names.find((n) => line.startsWith(n + ' ')) === me ? CT.cards.youLine('You' + line.slice(me.length)) : line);
    // (A line that begins with which round it was, 52 Pickup's "Round 1: Ada Picked Up the Most", is no different.)
    const yours = (line) => { const m = /^(Round \d+: )(.+)$/.exec(line); return m ? m[1] + you(m[2]) : you(line); };
    // (Nor is a play of one's own that the log tells of told back, Shed's "Ada Plays 7♥": only one
    // that something came of, "Ada Plays 10♠: The Pile Is Burned".)
    const own = (line) => { const m = me && /^(.+?) (?:Plays the|Plays|Play the|Play|Played) [^:,]+$/.exec(line); return !!m && m[1] === me; };
    // (Poker's log has the cards that came and the cards shown, for reading afterwards: the board is
    // heard as it is dealt, from the table itself, and the hands at a showdown by their names.)
    // (Nor Bridge's calls, each in the log for reading afterwards: each is heard as it is made, from the table.)
    const bid = (line) => g.game === 'bridge' && / (?:Bids \d(?:NT|[♠♥♦♣])|Passes|Doubles|Redoubles)$/.test(line);
    const read = (line) => /^(?:Flop|Turn|River): /.test(line) || / Shows (?:\S+[♠♥♦♣] ?)+$/.test(line) || bid(line);
    sayQueue.push(...newLines(was.log, now.log).filter((line) => !own(line) && !read(line)).map(yours));
    const shown = new Set(was.notes.map((x) => x.id));
    sayQueue.push(...now.notes.filter((x) => !shown.has(x.id)).map((x) => x.text));
    sayLater();
  }
  // A line from the table itself, heard in place of the last such line if that is still to be said:
  // a patience game's move ("6 of Hearts to Free Cell 1"), a press refused ("No Move").
  function sayOnly(text) {
    if (!sayEl || !heard || !text) return;
    sayQueue = sayQueue.filter((x) => !(x && x.only));
    sayQueue.push({ only: text });
    sayLater();
  }
  // Said a moment after the last change, or at the latest a little after the first.
  function sayLater(sitting) {
    if (sitting) sayLast = '';
    if (!sayQueue.length && (heard && heard.prompt) === sayLast && !sayMoved) return;
    const at = performance.now();
    if (!sayTimer) sayFirst = at;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(sayNow, Math.max(0, Math.min(SAY_QUIET, sayFirst + SAY_LONGEST - at)));
  }
  function sayNow() {
    sayTimer = 0;
    if (!heard) return;
    const v = app.view, names = ((v && v.seats) || []).map((x) => x && x.name).filter(Boolean).concat('You').sort((a, b) => b.length - a.length);
    const lines = sayPlan(sayQueue.map((x) => (x && x.only) || x), names, heard.prompt, sayLast, sayMoved, SAY_MOST, sayAbout);
    sayQueue = []; sayLast = heard.prompt; sayMoved = false;
    if (lines.length) sayAbout = names.find((n) => lines[lines.length - 1].startsWith(n + ' ')) || null;
    const words = lines.map(spoken).filter((x, i, all) => x && all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
    if (!words.length) return;
    // (The same words twice running are changed by an unseen space, so that they are heard again.)
    const text = words.map((x) => (/[.!?…:]$/.test(x) ? x : x + '.')).join(' ');
    sayEl.textContent = sayEl.textContent === text ? text + ' ' : text;
  }

  // Keyboard focus survives a redraw. Every redraw builds the page afresh, which would drop the
  // focus back to the top of the page each time a button was pressed with Enter or Space (or the
  // game list refreshed, or somebody moved at the table), leaving a keyboard or screen-reader user
  // to Tab all the way back. So the focused control is noted beforehand and its counterpart in the
  // new page focused afterwards: the one with the same label, or else the one in the same place.
  // A box that opens takes the focus, and gives it back to where it was when it closes.
  const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [data-press]';
  // (Which row it sits in counts too: a card picked up off the floor is also in the hand now, and
  // the focus belongs on the floor.)
  // (With the name of the group it is in, as "All the Hearts", so that rows of the same buttons, one
  // for each suit, are told apart.)
  const focusSig = (el) => { const g = el.parentElement && el.parentElement.closest('[role=group][aria-label], [role=radiogroup][aria-label]');
    return [el.tagName, ((el.closest('[data-keys]') || el.parentElement).classList[0]) || '', g ? g.getAttribute('aria-label') : '', el.getAttribute('aria-label') || '', el.name || '', el.textContent.trim().slice(0, 80)].join('|'); };
  let focusWhere = null, focusOpener = null, focusPhase = null;
  // Only for someone using the keyboard: with a mouse or a finger the focus is of no use after a
  // press, and putting it back would leave a ring on a button pressed rounds ago.
  let byKeyboard = false;
  window.addEventListener('keydown', (e) => { if (/^(Tab|Enter| |Arrow\w+|Home|End|Escape)$/.test(e.key)) byKeyboard = true; }, true);
  // The control last pressed with a finger or the mouse, kept in place by render.
  let tapped = null;
  window.addEventListener('pointerdown', (e) => { byKeyboard = false; tapped = e.target && e.target.closest ? e.target.closest(FOCUSABLE) : null; }, true);
  // (An open box is all there is to reach, and a closed drawer, hidden, is not there to reach.)
  const seen = (x) => (x.checkVisibility ? x.checkVisibility({ visibilityProperty: true }) : true);
  const focusables = () => { const boxes = root.querySelectorAll('.modal'); return Array.from((boxes.length ? boxes[boxes.length - 1] : root).querySelectorAll(FOCUSABLE)).filter(seen); };
  function focusNote(el) {
    el = el || document.activeElement;
    if (!el || el === document.body || !root.contains(el)) return null;
    const all = focusables(), sig = focusSig(el);
    return { sig, nth: all.filter((x) => focusSig(x) === sig).indexOf(el), at: all.indexOf(el), text: el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? [el.selectionStart, el.selectionEnd] : null, spot: tableSpot(el) };
  }
  // At a table, a control that has gone when the table is drawn again (the card played, the button
  // pressed) is not followed by whatever now stands where it was in the page, which is as likely the
  // Menu button as anything. Where it was is noted: a card by its row (a hand, a patience
  // board), which one of the row's it was, and in patience its column; a button under or on the
  // felt by its place among those beside it.
  const rowKey = (row) => row.classList[0] || '';
  const kidsOf = (el) => (el.parentElement ? Array.from(el.parentElement.children) : []);
  function tableSpot(el) {
    if (!el.closest('.screen.table') || el.closest('.drawer, .bar, .modal')) return null;
    if (el.hasAttribute('data-press')) {
      const row = rowOf(el), key = rowKey(row);
      return { card: true, key, row: key ? Array.from(root.querySelectorAll('.' + key)).indexOf(row) : -1, i: Array.from(row.querySelectorAll('[data-press]')).indexOf(el), from: el.dataset.from || null };
    }
    return { tag: el.tagName, k: kidsOf(el).indexOf(el), of: kidsOf(el).length, box: el.parentElement.className };
  }
  // The control to start from under the felt: the one the table marks (Poker's Call, not its Raise),
  // or the main one.
  const tableMain = () => root.querySelector('.dock .controls [data-start]:not([disabled])') || root.querySelector('.dock .controls .btn.primary:not([disabled])');
  // Where the focus goes from a control that has gone. A card: the card now at the foot of its
  // column (patience: the one it uncovered), or the card now in its place in the row (the next in
  // the hand). A button: the same place among the same number of buttons in the same row is that button with new
  // words (Give Up, then Really Give Up?); otherwise the main control now offered, or the hand if
  // there are cards in it to press, or any button there is. Nothing, if there is nothing to press.
  function tableTurn(spot, there) {
    if (spot.card) {
      const rows = spot.key ? root.querySelectorAll('.' + spot.key) : [], row = rows[spot.row] || rows[0];
      const all = row ? Array.from(row.querySelectorAll('[data-press]')).filter(seen) : [];
      const column = spot.from ? all.filter((x) => x.dataset.from === spot.from) : [];
      return column[column.length - 1] || all[Math.min(spot.i, all.length - 1)] || tableMain();
    }
    if (there && there.tagName === spot.tag && there.parentElement.className === spot.box && kidsOf(there).length === spot.of && kidsOf(there).indexOf(there) === spot.k) return there;
    return tableMain() || root.querySelector('.hand [data-press]:not([aria-disabled])') || root.querySelector('.dock .controls button:not([disabled])');
  }
  const noted = (note) => {
    const all = focusables();
    const same = all.filter((x) => focusSig(x) === note.sig);
    if (same[note.nth] || same[0]) return same[note.nth] || same[0];
    const there = note.at >= 0 && all.length ? all[Math.min(note.at, all.length - 1)] : null;
    return note.spot && root.querySelector('.screen.table') ? tableTurn(note.spot, there) : there;
  };
  function focusRestore(note) {
    if (!note) return;
    const el = noted(note);
    if (!el) return;
    el.focus({ preventScroll: true });
    if (note.text && el.setSelectionRange && note.text[0] != null) try { el.setSelectionRange(note.text[0], note.text[1]); } catch (e) { /* not a text box */ }
  }

  // At a table, a redraw that leaves the focused control where it was leaves the focus on it too:
  // the very one, not a copy of it. A copy, newly focused, is named again by a screen reader (the
  // Queen of Spades, again, at every move the others make), which cuts off what #say was saying.
  // So the control and the boxes it sits in are kept, and made over into the new ones: their
  // attributes, the rest of what is in them, and what they do when pressed. (What they do is the
  // new drawing's, so it acts on the table as it is now: the listeners each element is given while
  // the page is drawn are noted, to be taken off the old one and put on it.) A control that has
  // changed (its words, its row) or gone is focused afresh, as before, and a box opening or closing
  // takes the focus as before. Not a text box, which keeps its own way (focusRestore, its caret).
  // (A control whose own listeners hold on to it by name, and would act on the copy, is marked
  // data-renew, and is always drawn afresh: 52 Pickup's cards.)
  const heldOn = new WeakMap();
  let drawing = 0;
  const addListener = Element.prototype.addEventListener;
  Element.prototype.addEventListener = function (type, fn, opts) {
    if (drawing) { if (!heldOn.has(this)) heldOn.set(this, []); heldOn.get(this).push([type, fn, opts]); }
    return addListener.call(this, type, fn, opts);
  };
  // Null if the focus is not on something to keep, or the new page has nothing in its place: the
  // new page is then put in whole. Otherwise the page has been made over, and true if the focus is
  // still where it was (false if the new control cannot have it: disabled, say).
  function keepFocus(screen) {
    const el = document.activeElement;
    if (!el || !root.contains(el) || !el.matches(FOCUSABLE) || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return null;
    // (Its counterpart: the same label in the same row, the same number of them, and the same one of them.)
    const scope = (top) => { const boxes = top.querySelectorAll('.modal'); return boxes.length ? boxes[boxes.length - 1] : top; };
    const sig = focusSig(el), alike = (top) => Array.from(scope(top).querySelectorAll(FOCUSABLE)).filter((x) => focusSig(x) === sig);
    const was = alike(root), now = alike(screen), twin = was.length === now.length ? now[was.indexOf(el)] : null;
    if (!twin || twin.tagName !== el.tagName || twin.hasAttribute('data-renew')) return null;
    // (And the boxes round it, the same kinds as deep: else the whole page is new.)
    const olds = [], news = [];
    for (let x = el; x !== root; x = x.parentElement) olds.push(x);
    for (let x = twin; x; x = x.parentElement) news.push(x);
    if (olds.length !== news.length || olds.some((x, i) => x.tagName !== news[i].tagName)) return null;
    // (Their classes are taken off for a moment and put back, below, so that what moves when drawn
    // moves again, as it would on a new element: a card that cannot go there shakes at every press.)
    for (const o of olds) o.removeAttribute('class');
    void el.offsetWidth;
    // From the outside in. The focused control is never taken off the page, or it would lose the
    // focus: what is beside it is taken away, and what is beside its counterpart put round it.
    for (let i = olds.length - 1; i >= 0; i--) {
      const o = olds[i], n = news[i];
      for (const a of Array.from(o.attributes)) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
      // (Its style is set as a style, not as an attribute by that name, which the page's own rules
      // forbid: the old one would stay, and a hand that had grown keep the spacing of a smaller one.)
      for (const a of Array.from(n.attributes)) if (a.name !== 'style' && o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      if (o.style.cssText !== n.style.cssText) o.style.cssText = n.style.cssText;
      for (const [type, fn, opts] of heldOn.get(o) || []) o.removeEventListener(type, fn, opts);
      for (const [type, fn, opts] of heldOn.get(n) || []) addListener.call(o, type, fn, opts);
      heldOn.set(o, heldOn.get(n) || []);
      if (!i) { o.replaceChildren(...n.childNodes); break; }
      const kids = Array.from(n.childNodes), at = kids.indexOf(news[i - 1]), keep = olds[i - 1];
      for (const x of Array.from(o.childNodes)) if (x !== keep) x.remove();
      keep.before(...kids.slice(0, at));
      keep.after(...kids.slice(at + 1));
    }
    // (A control kept that can no longer be seen or pressed, as the drawer's Close once the drawer has
    // shut, is still the page's focused element for a moment, and then nothing is: it does not count.)
    return document.activeElement === el && seen(el) && !el.disabled && !el.closest('[inert]');
  }

  // While a box is up, the rest of the page is out of reach: Tab goes round the box and not on to the
  // page behind it, and a screen reader reads only the box. (Not the line saying the connection is lost.)
  function boxOnly() {
    const boxes = root.querySelectorAll('.modal'), top = boxes[boxes.length - 1] || null;
    for (const x of root.querySelectorAll(':scope > * > *')) x.inert = !!top && x !== top && !x.classList.contains('banner');
    const foot = document.querySelector('body > footer.foot');
    if (foot) foot.inert = !!top;
  }
  // Escape shuts the box on top, as a tap beside it does (a box that must be answered has neither);
  // with no box up, the Menu drawer. The focus goes back to what opened it (see drawPage).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const boxes = root.querySelectorAll('.modal'), top = boxes[boxes.length - 1];
    if (top) { e.preventDefault(); top.click(); }
    else if (app.view && app.view.started && app.ui.drawer) { e.preventDefault(); app.ui.drawer = false; render(); }
  });

  // Where the keys start from at a table: in your hand, the card the arrow keys start from; in
  // patience, with no hand, the stock, or the card at the foot of the first column (FreeCell, which
  // has no stock), or else the first card that can be pressed, or else the main button.
  function rowOf(el) { return el.closest('[data-keys]') || el.parentElement; }
  function focusStart() {
    const el = root.querySelector('.hand [data-press][tabindex="0"]') || root.querySelector('.felt .stock[data-press]') || root.querySelector('.felt .scol > [data-press]:last-child')
      || root.querySelector('.felt [data-press][tabindex="0"]:not([aria-disabled])')
      || tableMain() || root.querySelector('.dock .controls button:not([disabled])'); // (no card to press: Blackjack, whose bet and Deal are buttons)
    if (!el) return;
    for (const x of root.querySelectorAll('[data-press]')) if (rowOf(x) === rowOf(el)) x.tabIndex = x === el ? 0 : -1;
    el.focus({ preventScroll: true });
  }

  // A screen drawn again that would come out the same as the one shown (the markup, word for word, and
  // the foot of the page) need not replace it. Only asked for where that is likely and the screen was
  // only just drawn, so that nothing typed or chosen since is lost (see boot): quietDraw, for the
  // next drawing only.
  let quietDraw = false;
  function sameAsShown(screen) {
    const foot = screen.querySelector(':scope > footer.foot'), footBefore = document.querySelector('body > footer.foot');
    if (root.childNodes.length !== 1 || !root.firstElementChild || !foot !== !footBefore || (foot && foot.outerHTML !== footBefore.outerHTML)) return false;
    const next = foot && foot.nextSibling;
    if (foot) foot.remove();
    const same = root.firstElementChild.outerHTML === screen.outerHTML;
    if (foot) screen.insertBefore(foot, next);
    return same;
  }

  // The site's numbers (stats.js on the server): as the page drawn changes, the server is told its
  // kind and its game ("Hearts: Playing"), never an address or a table's code, and counts it. With
  // the first goes where on the site this visit began, the name of the site it came from (not the
  // page there) and whether this is a phone's screen. A game begun, and one finished, by a player in
  // a seat are said as they happen. No mark goes with any of it: nothing is kept on this device for
  // it, and nothing sent could tell one visitor from another.
  let seenPage = null, seenFirst = true, seenTable = null, seenOver = false, seenPlayed = false;
  function tell(body) {
    if (!app.server) return;
    try { fetch('api/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) { /* not worth a word to the player */ }
  }
  function count() {
    if (!app.booted || !app.server) return; // (not until it is known there is a server to tell)
    // (A game against the computer is at its table for a moment before it starts: not a wait at one.)
    const v = app.view, kind = v ? (v.started ? 'play' : app.conn && app.conn.local ? null : 'lobby') : app.joinCode ? null : app.page;
    const game = v ? v.gameId : kind === 'game' || kind === 'new' ? app.gameId : null;
    if (kind && kind + '/' + (game || '') !== seenPage) {
      seenPage = kind + '/' + (game || '');
      const body = { page: kind };
      if (game) body.game = game;
      if (seenFirst) {
        seenFirst = false;
        let from = '';
        try { from = document.referrer ? new URL(document.referrer).host : ''; } catch (e) { /* no site said */ }
        // (Reached from one of the site's plain pages, which say so themselves (js/seen.js), it is
        // a page looked at, not the site opened again.)
        if (from !== location.host) body.first = { land: location.pathname, ref: from || null, narrow: Math.min(window.innerWidth, window.innerHeight) < 600 };
      }
      tell(body);
    }
    // A game begun or finished, for a player with a seat at it. (A table reached once its game is
    // over is neither; Play Again at the same table is another game begun.)
    const table = v && v.started && v.you != null && v.you >= 0 && v.game ? (v.code || 'here') + '/' + v.gameId : null;
    if (!table) { seenTable = null; seenOver = false; return; }
    const over = v.game.phase === 'gameOver';
    if (!over && (seenTable !== table || seenOver)) { tell(Object.assign({ event: 'start', game: v.gameId }, seenPlayed ? null : { one: true })); seenPlayed = true; }
    else if (over && seenTable === table && !seenOver) tell({ event: 'finish', game: v.gameId });
    seenTable = table; seenOver = over;
  }
  function render() {
    drawing++;
    try { drawPage(); } finally { drawing--; }
    try { count(); } catch (e) { /* the page is drawn: counting it must never stop that */ }
  }
  function drawPage() {
    const quiet = quietDraw;
    quietDraw = false;
    let screen;
    if (app.view && app.view.started) {
      screen = UI.renderTable(app.view, {
        ui: app.ui, local: app.conn.local, get seen() { return app.seen; }, set seen(v) { app.seen = v; },
        act: (action) => send({ type: 'game', action }), send, rerender: render, leave: confirmLeave, share, say: sayOnly,
        newGame: () => { leave(true); playLocal(); }, shareHere: canShareHere() ? shareHere : null,
        tip: () => (app.server && /^https:\/\//.test(app.server.tip || '') ? app.server.tip : null),
        prefs: app.prefs, setPref: (key, value) => { app.prefs[key] = value; store.set(key, value); render(); },
        title: (v) => variantName(v.gameId, v.options),
        rules: (v) => rulesShown(v.gameId, v.options).concat(tableSummary(v)),
        howTo: (v) => shedHow(v, !GUIDE.text ? (wantWords(), null) : ((v.gameId === 'blackjack' && v.options && OWN_PAGE[v.options.style] ? GUIDE.byPath(OWN_PAGE[v.options.style]) // a Pontoon or Spanish 21 table tells its own rules
          : v.gameId === 'blackjack' && v.options && v.options.style === 'freebet' ? { how: GUIDE.byId('blackjack').freebet } // a Free Bet table too, from Blackjack's page (it has none of its own)
          : v.gameId === 'poker' && GAMES.poker.boardless(v.options) ? GUIDE.VARIANTS.find((x) => x.id === 'poker' && x.options && x.options.style === v.options.style) // and Draw, Stud and Razz theirs
            : GUIDE.byId(v.gameId)) || {}).how || null),
        daily: (id, day) => (day && app.dayBoards[`${id || 'pickup'}/${day}`]) || app.boards[id || 'pickup'] || null, dailyMine: (id) => { const m = dailyMine(id || 'pickup'); return m && m.id; },
      });
    } else if (app.view) screen = lobbyScreen(app.view);
    else if (app.joinCode) screen = joinScreen();
    else if (app.page === 'results') screen = resultsScreen();
    else if (app.page === 'result') screen = sharedScreen();
    else if (app.page === 'about') screen = aboutScreen();
    else if (app.page === 'daily') screen = dailyScreen();
    else if (app.page === 'new') screen = newGameScreen();
    else if (app.page === 'game') screen = gameScreen();
    else screen = homeScreen();
    document.title = pageTitle();
    headTags();
    if (app.ui.leaving && app.view) {
      screen.append(h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) { app.ui.leaving = false; render(); } } },
        h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': leaveAsks(app.view)[0] },
          h('h2', null, leaveAsks(app.view)[0]),
          h('p', null, leaveAsks(app.view)[1]),
          h('div', { class: 'cta' },
            button('Leave', leave, 'danger big'),
            button(leaveAsks(app.view)[2], () => { app.ui.leaving = false; render(); }, 'primary big')))));
    }
    if (app.view && app.view.missed && !app.ui.leaving) {
      // Back at the table: what the computer played in this player's name while they were away.
      const m = app.view.missed, seen = () => send({ type: 'seen' });
      const g = app.view.game, me = g && g.players && g.players[app.view.you];
      const chipsNow = app.view.gameId === 'poker' && me ? me.chips : null;
      screen.append(h('div', { class: 'modal' },
        h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'While You Were Away' },
          h('h2', null, 'While You Were Away'),
          h('p', null, m.count === 1 ? 'The computer made one move for you.'
            : `The computer made ${m.count} moves for you.${m.count > m.lines.filter((t) => !t.endsWith(':')).length ? ' The most recent are shown.' : ''}`),
          h('ul', { class: 'missed' }, m.lines.map((t) => h('li', { class: t.endsWith(':') ? 'mh' : null },
            t.replace(/:$/, '').split(/([♥♦])/).map((part) => (part === '♥' || part === '♦' ? h('span', { class: 'rs' }, part) : part))))),
          chipsNow == null ? null : h('p', null, `You have ${chipsNow.toLocaleString('en')} chips.`),
          h('div', { class: 'cta' }, button('Got It', seen, 'primary big')))));
    }
    const changed = app.view && !app.view.host && app.rulesSeen && !app.ui.leaving && !app.view.missed ? rulesChanged(app.rulesSeen, tableRules(app.view)) : [];
    if (changed.length) {
      // The host has changed what this table plays since this player last looked. It stays up until
      // read, follows the host's further changes as they are made, and goes if they are all undone.
      const v = app.view;
      screen.append(h('div', { class: 'modal' },
        h('div', { class: 'box', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'The Rules Have Changed' },
          h('h2', null, changed.some((c) => c.label === 'Game') ? 'The Game Has Changed' : 'The Rules Have Changed'),
          h('p', null, `${v.hostName || 'The host'} changed ${changed.length === 1 ? 'this' : 'these'}${v.started ? ' before the game started' : ''}:`),
          h('dl', { class: 'rules changed' }, changed.map((c) => [h('dt', null, c.label), h('dd', null, rich(c.now), c.was == null ? null : h('small', null, 'Was: ', rich(c.was)))])),
          v.bumped ? [h('h3', { class: 'bumph' }, 'You Have Lost Your Seat'), h('p', null, bumpedWhy(v))] : null,
          h('div', { class: 'cta' }, button('Got It', () => { app.rulesSeen = tableRules(app.view); render(); }, 'primary big')))));
    }
    if (app.ui.clearing && !app.view) {
      const close = () => { app.ui.clearing = false; render(); };
      screen.append(h('div', { class: 'modal', onclick: (e) => { if (e.target.classList.contains('modal')) close(); } },
        h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Clear Your Results?' },
          h('h2', null, 'Clear Your Results?'),
          h('p', null, 'This removes the results kept in this browser. It cannot be undone. Public results are not affected.'),
          h('div', { class: 'cta' },
            button('Clear', () => { store.set('results', { v: 1, list: [] }); close(); }, 'danger big'),
            button('Keep Them', close, 'primary big')))));
    }
    if (app.ui.sharing) screen.append(shareModal());
    const asking = app.ask && !app.view;
    if (asking) screen.append(nameModal());
    if (app.down && app.view) screen.append(h('div', { class: 'banner', role: 'status' }, 'Connection Lost. Reconnecting…'));
    if (quiet && !asking && sameAsShown(screen)) return;
    const scroll = root.firstChild && !app.view ? window.scrollY : null;
    const drawerScroll = root.querySelector('.drawer') ? root.querySelector('.drawer').scrollTop : 0;
    // (The panel at a hand's end, scrolled down to a button at its foot: it stays there when the
    // button is pressed. It was drawn afresh from its top, and what the button opened was out of sight.)
    // (Only the same panel, by its heading: another that takes its place starts from its top.)
    const panelHead = (el) => { const head = el && el.querySelector('h2'); return head ? head.textContent : ''; };
    const panelWas = root.querySelector('.felt > .panel'), panelScroll = panelWas ? panelWas.scrollTop : 0, panelName = panelHead(panelWas);
    const stripScroll = root.querySelector('.tstrip') ? root.querySelector('.tstrip').scrollLeft : 0; // (the front page's row, scrolled sideways on a phone)
    const where = app.view ? (app.view.started ? 'table' : 'lobby') : app.joinCode ? 'join' : app.page;
    const focused = byKeyboard ? focusNote() : null, boxBefore = !!root.querySelector('.modal');
    // (What a box was opened from, with a finger or the mouse: for Escape to give the focus back to.)
    const tappedNote = !byKeyboard && !boxBefore && tapped && root.contains(tapped) ? focusNote(tapped) : null;
    // (The drawer, shut from inside it, gives the focus back to the button that opens it.)
    const inDrawer = !!document.activeElement && root.contains(document.activeElement) && !!document.activeElement.closest('.drawer.open');
    const nowhereWas = !document.activeElement || document.activeElement === document.body;
    const drawerWas = !!root.querySelector('.drawer.open'), mainWas = !!tableMain();
    const phase = app.view && app.view.started && app.view.game ? app.view.game.phase : null, phaseWas = focusPhase;
    focusPhase = phase;
    const headHeld = !!document.activeElement && document.activeElement.tagName === 'H1' && root.contains(document.activeElement), focusWhereWas = focusWhere;
    // What was just pressed stays where it is on the screen. A choice can add or take away lines above
    // it (the list of what has changed from the rule set grows, or appears when the first rule changes),
    // which would move the page under the finger, as if it had scrolled. (Only a control still on the
    // screen, on a page drawn again, not a new one, and not at a table, which does not scroll.)
    const pressed = byKeyboard ? document.activeElement : tapped;
    const anchor = !(app.view && app.view.started) && pressed && root.contains(pressed) && (() => {
      const r = pressed.getBoundingClientRect();
      // (And its place in its group, as "What Aces Do", for a button whose words change when chosen.)
      const g = pressed.parentElement && pressed.parentElement.closest('[role=group][aria-label]');
      const at = g ? Array.from(g.children).findIndex((x) => x.contains(pressed)) : -1;
      return r.height && r.bottom > 0 && r.top < window.innerHeight
        ? { note: focusNote(pressed), top: r.top, group: g && g.getAttribute('aria-label'), at, lineTop: at >= 0 ? g.children[at].getBoundingClientRect().top : 0,
          // (How many buttons like it there were, and the section it is in, the Daily Scatter's
          // say: a button that goes when pressed is not mistaken for one like it in another.)
          alike: focusables().filter((x) => focusSig(x) === focusSig(pressed)).length, ...sectionOf(pressed) } : null;
    })(), freshPage = app.newPage, sameScreen = scroll != null && !freshPage;
    if (sameScreen) holdHeight(); else root.style.minHeight = '';
    // The foot of the page (About and Privacy, Results) sits after main, not in it: it is taken out of
    // the screen and put in place of the one there before, the server's at first. (One the same as
    // before is left where it is, and keeps the focus if it has it.)
    const foot = screen.querySelector(':scope > footer.foot'), footBefore = document.querySelector('body > footer.foot');
    if (!foot) { if (footBefore) footBefore.remove(); } else if (!footBefore) root.after(foot);
    else if (footBefore.outerHTML !== foot.outerHTML) footBefore.replaceWith(foot);
    else foot.remove();
    const held = byKeyboard && focused && where === 'table' && focusWhere === 'table' && !!screen.querySelector('.modal') === boxBefore ? keepFocus(screen) : null;
    if (held == null) root.replaceChildren(screen);
    boxOnly();
    if (app.view && app.view.started) UI.keepSeatsIn();
    announce();
    const box = root.querySelector('.modal');
    const drawerShut = (inDrawer || (drawerWas && nowhereWas)) && where === 'table' && focusWhere === 'table' && !root.querySelector('.drawer.open') ? root.querySelector('.bar > [aria-expanded]') : null;
    if (box && !boxBefore) {
      focusOpener = focused || tappedNote;
      const first = box.querySelector('.btn.primary') || box.querySelector(FOCUSABLE);
      if (first && byKeyboard) first.focus({ preventScroll: true });
    } else if (!box && boxBefore) {
      if (byKeyboard && where === focusWhere) focusRestore(focusOpener);
      focusOpener = null;
    } else if (!byKeyboard) {
      if (!box) focusOpener = null;
      // (The Menu shut with a finger or the mouse: the focus to its button all the same, not left on
      // nothing, for a screen reader on a touch screen to go on from. No ring is drawn for it.)
      if (drawerShut && !box) drawerShut.focus({ preventScroll: true });
    } else if (drawerShut && !box) drawerShut.focus({ preventScroll: true });
    // (And opened with the keys, takes it: its Close button, at its head, with all of it a Tab away,
    // not fifteen. It is the last thing on the page, and on a phone lies over the rest of it.)
    else if (!box && where === 'table' && !drawerWas && root.querySelector('.drawer.open .dhead button')) root.querySelector('.drawer.open .dhead button').focus({ preventScroll: true });
    else if (where === focusWhere && !held) focusRestore(focused);
    focusWhere = where;
    // A new page (gone to, or stepped back or forward to) takes the focus to its heading, as a page
    // loaded afresh would start there: a screen reader says where it now is, and Tab goes on from the
    // top of the page, not from wherever the focus had fallen.
    // (And a page drawn again, with new figures say, keeps it there.)
    if ((app.newPage && !app.view) || (headHeld && where === focusWhereWas)) {
      app.newPage = false;
      const head = !box && root.querySelector('h1');
      if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
    }
    // A row of cards (a hand, a column, the table) is one stop for Tab, and the arrow keys move
    // along it: the stop is the card that has the focus, or else the first that can be pressed.
    const rows = new Map();
    for (const el of root.querySelectorAll('[data-press]')) {
      const row = el.closest('[data-keys]') || el.parentElement;
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push(el);
    }
    for (const [row, all] of rows) {
      const keep = all.find((x) => x === document.activeElement) || all.find((x) => !x.hasAttribute('aria-disabled')) || all[0];
      for (const x of all) x.tabIndex = x === keep ? 0 : -1;
    }
    // Sitting down at a table (a game begun or joined) puts the focus in your hand, on the card the
    // arrow keys start from, or (in patience, with no hand) on the stock or the first card to press
    // (see focusStart): not lost with the page before.
    const inPage = root.contains(document.activeElement), reading = inPage && !!document.activeElement.closest('.drawer.open, input, textarea');
    if (where === 'table' && focusWhereWas !== 'table' && !box && !inPage) focusStart();
    // A deal that counts down (the daily ones, and 52 Pickup) has nothing to press until Go, so
    // sitting down found nothing to focus: at Go the focus goes to the board, wherever it had been
    // left in the meantime (but not out of the drawer, open and being read).
    else if (where === 'table' && phaseWas === 'count' && phase === 'play' && !box && !reading) focusStart();
    // A hand or the game just finished: the focus goes to the button that deals the next, not to
    // whatever now stands where the card or button last pressed was.
    else if (byKeyboard && where === 'table' && focusWhereWas === 'table' && !box && !reading && (phase === 'handOver' || phase === 'gameOver') && phaseWas && phaseWas !== phase) {
      const next = root.querySelector('.dock .controls .btn.primary:not([disabled])');
      if (next) next.focus({ preventScroll: true });
    }
    // Your turn, and buttons to answer with (Poker's Fold, Call and Raise, Blackjack's Hit and Stand,
    // a bid) where there were none: the focus goes to them, if it is on nothing that can be pressed,
    // a card of a hand that is only held or nowhere at all, and not if it is somewhere of use.
    else if (byKeyboard && where === 'table' && focusWhereWas === 'table' && !box && !reading && !mainWas && tableMain()) {
      const at = document.activeElement, idle = !at || !root.contains(at) || (at.hasAttribute('data-press') && at.hasAttribute('aria-disabled'));
      if (idle) tableMain().focus({ preventScroll: true });
    }
    if (scroll != null) window.scrollTo(0, scroll);
    // (A table's lobby, come to from a page scrolled down to its Host button: its top, the invitation and the code.)
    else if (where === 'lobby' && focusWhereWas !== 'lobby') window.scrollTo(0, 0);
    // From a game's page, Customise the Rules opens them on the New Game page and brings them up the
    // screen: the rule sets and players just chosen are above, a scroll away, not in the way.
    if (app.ui.toCustom) {
      const d = app.ui.toCustom === app.gameId && root.querySelector('details.custom[open] > summary');
      if (d) { window.scrollTo(0, Math.max(0, d.getBoundingClientRect().top + window.scrollY - 12)); app.ui.toCustom = null; }
      else if (where !== 'game') app.ui.toCustom = null;
    }
    if (anchor && anchor.note && where === focusWhereWas && !freshPage) {
      const same = focusables().filter((x) => focusSig(x) === anchor.note.sig), group = anchor.group && anchor.at >= 0
        ? Array.from(root.querySelectorAll('[role=group][aria-label]')).find((x) => x.getAttribute('aria-label') === anchor.group) : null;
      // (In a group, the same button in the same line of it, or the line's first: a button whose words
      // change, or that goes when pressed, as Move Here, is not mistaken for one like it elsewhere.)
      const line = group ? group.children[Math.min(anchor.at, group.children.length - 1)] : null;
      const inLine = line ? (line.matches(FOCUSABLE) ? [line] : Array.from(line.querySelectorAll(FOCUSABLE))) : [];
      const own = group ? inLine.find((x) => focusSig(x) === anchor.note.sig) : null;
      const again = group ? own || inLine[0] || line : anchor.group || same.length !== anchor.alike ? null : same[anchor.note.nth];
      // (Its line stays where it was, when the button itself is not there to keep still; with no
      // line, its section.)
      const section = !again && anchor.section >= 0 ? root.querySelectorAll('.sheet')[anchor.section] : null;
      const moved = group && !own && line ? line.getBoundingClientRect().top - anchor.lineTop : again ? again.getBoundingClientRect().top - anchor.top
        : section ? section.getBoundingClientRect().top - anchor.sectionTop : 0;
      // (A redraw that follows on its own, a moment later, keeps the same button still.)
      if (again && !byKeyboard) tapped = again;
      if (Math.abs(moved) >= 1) {
        // (A choice that takes away much of what came after it leaves the page too short to scroll
        // far enough: the room made at its foot, below, keeps the choice under the finger.)
        const to = Math.max(0, window.scrollY + moved);
        roomFor(to);
        window.scrollTo(0, to);
      }
    }
    if (sameScreen) roomFor(window.scrollY);
    const drawer = root.querySelector('.drawer');
    if (drawer) drawer.scrollTop = drawerScroll;
    const panel = root.querySelector('.felt > .panel');
    if (panel && panelScroll && panelHead(panel) === panelName) panel.scrollTop = panelScroll;
    const strip = root.querySelector('.tstrip');
    if (strip && stripScroll) strip.scrollLeft = stripScroll;
    if (asking) { const box = root.querySelector('.modal input'); box.focus(); box.select(); }
  }

  // ---------- start ----------

  async function boot() {
    UI.measure();
    let timer = null;
    window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { UI.measure(); render(); }, 80); });
    // While the host is waiting in the lobby, any sign of life keeps the table theirs (and listed).
    let lastStir = 0;
    const stir = () => {
      const v = app.view;
      if (!v || v.started || !v.host || !app.conn || app.conn.local || Date.now() - lastStir < 60000) return;
      lastStir = Date.now();
      app.conn.send({ type: 'here' }).catch(() => {});
    };
    window.addEventListener('pointerdown', stir);
    window.addEventListener('keydown', stir);
    // How to play each game, and the rest of the long words, arrive after the page is drawn (see
    // loadWords): the page is drawn again with them if it was drawn without some it needed, unless a
    // box is being typed in.
    GUIDE.onText = () => {
      if (!wordsWanted || (document.activeElement && document.activeElement.tagName === 'INPUT')) return;
      wordsWanted = false;
      render();
    };
    // Back and forward move between the game list, a game's page and an invitation. At a table they do
    // not leave it unasked: the table's entry is put back (see sitDown) and the player is asked, in the
    // page, whether to leave. Leaving steps back out of that entry (see leave), and the page stepped
    // back to becomes the game's page; or, if the entry before it is that page already, it steps back
    // once more, to it, so that the game's page is not in the history twice running.
    window.addEventListener('popstate', () => {
      if (app.conn) {
        const st = history.state;
        history.pushState({ d: ((st && st.d) || 0) + 1, prev: location.href, table: true }, '', app.tableUrl || location.href);
        return confirmLeave();
      }
      if (app.leftTo) {
        const to = new URL(app.leftTo, location.href).href, st = history.state;
        app.leftTo = null;
        if (st && st.d > 0 && st.prev === to && location.href !== to) return history.back();
        // (Stepped back onto the page of a way of playing this game, /pontoon, where the game was
        // begun: that page stays. It was rewritten as the game's own, /blackjack, and a Pontoon
        // player was left on Blackjack's page.)
        if (!pathWay(app.gameId)) history.replaceState(st, '', to);
      }
      // Forward, into a game against the computer that Back had stepped out of (a swipe the other
      // way on a phone, after a Back swipe made by mistake): the game kept on this device is opened
      // again, in the same entry. With none kept there is nothing there to go forward to, and the
      // step is taken back. (The entry's address used to be rewritten as the game's page, which was
      // then in the history twice running, and the next Back press seemed to do nothing.)
      const fwd = /^#\/(\w+)\/play$/.exec(location.hash);
      if (fwd && GAMES[fwd[1]] && history.state && history.state.table) {
        if (!savedGame(fwd[1])) return history.back();
        app.ask = null; app.ui.sharing = null; app.leftTop = false;
        return resumeGame(fwd[1]);
      }
      const top = app.leftTop;
      app.leftTop = false;
      app.ask = null; app.ui.sharing = null; app.newPage = true; route(); render();
      // (A daily game left: the top of the page, now and after the browser has had its say, and the
      // page scrolls back to where it was as usual from here on.)
      if (top) {
        const up = () => window.scrollTo(0, 0);
        up(); requestAnimationFrame(up);
        try { history.scrollRestoration = 'auto'; } catch (e) { /* as in sitDown */ }
      }
    });
    // What was typed into the server's box for a table's code before the app took the page over is
    // kept, and the focus with it.
    const typed = root.querySelector('.codejoin input[name=code]'), code = typed ? typed.value : '', inBox = !!typed && document.activeElement === typed;
    route();
    render();
    const box = (code || inBox) && !app.joinCode ? root.querySelector('.codejoin input[name=code]') : null;
    if (box) { box.value = code; if (inBox) box.focus({ preventScroll: true }); }
    // The server's Join With a Code link leads to the box by its id (#join-with-a-code): followed
    // before the app started, or opened afresh, the page as drawn is put there too.
    const toCodeBox = () => { const el = location.hash === '#' + CODE_BOX && app.page === 'home' && !app.joinCode && document.getElementById(CODE_BOX); if (el) el.scrollIntoView(); };
    toCodeBox();
    // Is there a server behind this page? "No such address" means static hosting (or a file opened
    // from disk): play against the computer only. Anything else (too busy to answer, a dropped
    // connection) is a server having a bad moment, and is asked again shortly.
    const findServer = async () => {
      if (!location.protocol.startsWith('http')) return true;
      try {
        const res = await fetch('api/info');
        if (res.ok) app.server = await res.json();
        return res.ok || res.status === 404 || res.status === 405;
      } catch (e) { return false; }
    };
    const startRooms = () => {
      if (!app.server) return;
      refreshRooms();
      setInterval(refreshRooms, ROOMS_EVERY);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - roomsAt > 1500) refreshRooms(); });
      // Playing the computer: say so now and then, say when the page is hidden, and say when it is left.
      setInterval(soloBeat, 5000);
      document.addEventListener('visibilitychange', soloSeen);
      for (const sign of ['pointerdown', 'keydown']) window.addEventListener(sign, () => { soloTouch = Date.now(); if (!soloGame) soloBeat(); }, { passive: true });
      window.addEventListener('pagehide', () => { if (soloGame) { soloGame = null; soloSend(JSON.stringify({ id: soloMark, game: null }), true); } });
    };
    // A game against the computer is kept at once as the page goes out of sight: a phone may throw
    // a page in the background away without another word.
    const keepNow = () => { if (app.conn && app.conn.flush) app.conn.flush(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });
    window.addEventListener('pagehide', keepNow);
    const sure = await findServer();
    app.booted = true;
    route(); // an invitation link only makes sense once we know there is a server
    // (Drawn again only if knowing there is a server, or not, changes what the screen shows: most
    // screens are the same either way, and the first drawing is moments old.)
    quietDraw = true;
    render();
    startRooms();
    // The long words, now the page is drawn and the browser has a moment (see loadWords).
    if (window.requestIdleCallback) window.requestIdleCallback(loadWords, { timeout: 4000 });
    else setTimeout(loadWords, 1000);
    for (const wait of sure ? [] : [2000, 5000, 10000]) {
      await new Promise((done) => setTimeout(done, wait));
      if (!(await findServer())) continue;
      if (app.server && !app.conn) { route(); render(); }
      startRooms();
      break;
    }
  }
  boot();
})();
