// The words about each game that are the same wherever they are shown: its name and line on the game
// list, the cards on its tile, how many can play, the sentence a search engine shows for it, and how
// to play it. The page reads them for the game list and for How to Play at the table; the server reads
// them to write each game's own page (/tripoley), which can be read without running a script.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.CT = root.CT || {}).guide = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // In the order of the game list. path: the game's own page, at /path.
  const GAMES = [
    {
      id: 'poker', path: 'poker', name: 'Poker', players: [2, 8],
      blurb: "Hold'em, Omaha and Short-Deck",
      cards: ['AS', 'KS'],
      about: "Play Texas Hold'em, Limit Hold'em, Pot-Limit Omaha or Short-Deck poker free in your browser, against the computer or at a table with friends. No sign-up.",
      how: [
        'Everyone is dealt cards of their own, face down, and five shared cards come face up in the middle: three at once (the flop), then one (the turn), then one more (the river). Your hand is the best five cards you can make from your own and the shared ones.',
        'There is a round of betting before the flop and after each of the shared cards. On your turn you can fold, check when nobody has bet, call to match the bet, or raise. The two players to the dealer’s left put in the small and big blinds before the cards are dealt, so there is always something to play for.',
        'The best hand still in at the end takes the pot, and if everyone else folds the last player in takes it without showing. A player who runs out of chips is out, and the last one with chips wins.',
        "Texas Hold'em gives two cards each. Pot-Limit Omaha gives four, of which exactly two must be used, and a bet can be no bigger than the pot. Short-Deck takes out the twos to fives, and Limit Hold'em fixes the size of each bet. The Rules list says how this table plays.",
      ],
    },
    {
      id: 'hearts', path: 'hearts', name: 'Hearts', players: [3, 4],
      blurb: 'American, British or Your Own Rules',
      cards: ['QS', 'AH'],
      about: 'Play Hearts free online: American rules, British Black Maria or your own mix, against the computer or with friends. No download, no account.',
      how: [
        'All the cards are dealt, and before each hand everyone passes three cards to another player: to the left, to the right, across, or none, changing each hand.',
        'Whoever holds the 2♣ leads it. Everyone must follow suit if they can; if not, they may play anything. The highest card of the suit led takes the trick, and whoever takes it leads the next. There are no trumps.',
        'Each heart taken counts a point against you and the Q♠ counts 13. Hearts cannot be led until one has been played on another suit, and no hearts or Q♠ may be played on the first trick.',
        'Take every heart and the Q♠ in one hand and you have shot the moon: everyone else takes the points instead. When someone reaches the score the table plays to, 100 unless it is set otherwise, the game ends and the lowest score wins.',
        'Black Maria, the British game, always passes to the right, lets the player on the dealer’s left lead any card, lets hearts be led at any time, and has no shooting the moon. Some tables add the K♠ at 10 and the A♠ at 7. The Rules list says how this table plays.',
      ],
    },
    {
      id: 'bridge', path: 'bridge', name: 'Bridge', players: [3, 4],
      blurb: 'Contract or Singapore',
      cards: ['AS', 'KH', 'QD', 'JC'], // a card of each suit
      about: 'Play Contract Bridge or Singapore Bridge free online, with the computer as partner and opponents or with friends at a shared table. No sign-up.',
      how: [
        'Contract Bridge is played by two partnerships, North and South against East and West, with all 52 cards dealt. Each side bids in turn for the number of tricks over six it will take and the suit that will be trumps, or no trumps. The highest bid becomes the contract.',
        'The player who first named the contract’s suit plays the hand. The player on their left leads, and their partner lays their cards face up as the dummy, played by the declarer. Everyone follows suit if they can; the highest trump, or the highest card of the suit led, takes the trick.',
        'Making the contract scores for the declarer’s side, with bonuses for a game, a small slam or a grand slam; falling short scores for the defenders. A bid can be doubled by an opponent and redoubled.',
        'Singapore Bridge has no fixed partners. The highest bidder names a card, and whoever holds it is their secret partner until it is played. Trumps cannot be led until one has been played on another suit. With three players a fourth hand lies face down, and the card called may be in it.',
      ],
    },
    {
      id: 'rummy', path: 'rummy', name: 'Rummy', players: [2, 6],
      blurb: 'Sets and Runs. First Out of Cards Wins the Hand.',
      cards: ['4H', '5H', '6H', '7H', '9S', '9D', '9C'], // a run of four and a set of three
      about: 'Play Rummy free online: draw, meld sets and runs, and be first out of cards. Against the computer or with friends, in your browser, no account.',
      how: [
        'On your turn take one card: the top of the face-down stock, or the card on top of the discard pile. Then lay down any melds you can, and end the turn by discarding one card.',
        'A meld is a set (three or four cards of one rank) or a run (three or more cards in order in one suit). Tap cards in your hand to choose them and a Meld button appears.',
        'Once melds are on the table anyone can add to them on their own turn: the fourth card of a set, or the next card at either end of a run. Choose the card, then tap the meld.',
        'A card taken from the discard pile cannot be discarded in the same turn. Cards you have laid can be taken back until you discard.',
        'The first player out of cards wins the hand. If the stock runs out, the discard pile is shuffled to make a new one, once. If that runs out too the hand ends, and the lowest hand wins it.',
        'At a table playing with Jokers, two join the pack. A Joker stands for any card in a meld, and one left in your hand counts 15 against you.',
      ],
    },
    {
      id: 'shed', path: 'shed', name: 'Shed', players: [2, 5],
      blurb: 'Lose Your Cards First. House Rules or Your Own.',
      cards: ['TD', '2S', '3H'],
      about: 'Play Shed free online, with house rules or your own: twos, tens that burn the pile, face-up and face-down cards. Against the computer or with friends.',
      how: [
        'Everyone has three face-down cards, three face-up cards on top of them, and a hand of three. Get rid of them all: the last player left holding cards is the Shed.',
        'On your turn play a card equal to or higher than the one on top of the pile, or several of the same rank together, then draw back up to three while the stock lasts. If you cannot play, you pick up the whole pile.',
        'A 2 goes on anything and anything follows it. A 10 goes on anything and burns the pile, and so does four of a kind. The Rules list says what 3s, 7s, 8s and Jacks do at this table.',
        'When the stock and your hand are gone you play your face-up cards, then your face-down cards, turned over unseen: one that will not go comes up into your hand with the pile.',
      ],
    },
    {
      id: 'blackjack', path: 'blackjack', name: 'Blackjack', players: [1, 5],
      blurb: 'Beat the Dealer to 21. Hit, Stand, Double or Split.',
      cards: ['AS', 'JC'], // an Ace and a black Jack
      about: 'Play Blackjack free online: hit, stand, double or split to beat the dealer to 21. Alone or at a table with friends, no money and no account.',
      how: [
        'Everyone plays their own hand against the dealer. Get nearer to 21 than the dealer without going over. Picture cards count 10, an Ace 1 or 11, whichever suits the hand.',
        'Place a bet, then: Hit takes another card, Stand keeps what you have. Double doubles the bet for exactly one more card. A pair can be Split, once, into two hands with a bet on each; split Aces get one card each.',
        'Over 21 is bust and the bet is lost at once. When everyone has played, the dealer turns over the hidden card and draws to 17. A hand nearer 21 than the dealer wins the amount of its bet; the same total gets the bet back.',
        "An Ace with a 10 or a picture card as the first two cards is a blackjack: it beats everything but another blackjack and pays extra. If the dealer has one, the hand ends before anyone plays; at a table where the dealer's second card comes after everyone has played, a dealer blackjack takes doubled and split bets too.",
        'With insurance on, when the dealer shows an Ace anyone may stake half their bet that the dealer has blackjack. It pays 2 to 1 if so, and is lost if not. A player holding a blackjack may take even money instead: their bet paid 1 to 1 at once.',
        'After the last hand, whoever is furthest ahead of what they were staked wins.',
      ],
    },
    {
      id: 'solitaire', path: 'solitaire', name: 'Solitaire', players: [1, 4],
      blurb: 'Klondike Alone, or a Race on the Same Deal',
      cards: ['KS', 'QH', 'JC', 'TD'], // built down in alternating colours
      about: 'Play Klondike Solitaire free online, with a new deal every day on the Daily Solitaire, or race friends or the computer on the same deal.',
      how: [
        'Move all 52 cards to the four foundations at the top right, each suit built up in order from its Ace to its King.',
        'On the seven columns, cards are built downwards in alternating colours: a red 6 on a black 7. A face-up run can be moved together. Only a King, or a run starting with one, can fill an empty column.',
        'Tap a card to send it where it can go. If it has more than one place to go, the places light up: tap the one you want. Or drag a card, with whatever lies on it, to where you want it: the places it can go light up as you lift it. Tap the stock to turn cards from it; when it runs out, tap it again to go through the waste once more.',
        'Undo takes back one move at a time. When every card is face up and the stock is used up, Finish plays out the rest.',
        'A game for one is kept on this device as you play: leave it and it is there to resume from the Solitaire page.',
        'With two to four players it is a race. Everyone is dealt the same cards and plays their own; the bars along the top show how many cards each player has home. The first to get all 52 home wins. If nobody does, the most cards home wins, as soon as everyone else has stopped; level on cards, whoever got there first.',
      ],
    },
    {
      id: 'tripoley', path: 'tripoley', name: 'Tripoley', players: [3, 7],
      blurb: 'Hearts, Poker and Rummy in One Deal',
      cards: ['KH', 'QH'],
      about: 'Play Tripoley free online: Hearts, Poker and Rummy in every deal, chips on the board, against the computer or with friends. No sign-up.',
      how: [
        'Every deal, each player puts one chip on each of the nine stakes. The whole deck is dealt, with one spare hand nobody plays. The dealer may swap their hand for the spare, unseen, or, where the table allows it, sell the spare to the highest bidder, who pays the dealer and swaps for it.',
        'Hearts: the A♥, K♥, Q♥, J♥ and 10♥ each have a stake, the K♥ and Q♥ together have another, and so do the 8, 9 and 10 of one suit. A stake is taken in the rummy, by whoever plays its card (both cards, or all three, for the last two). A paying card left in a hand or in the spare wins nothing, and a stake nobody wins stays and grows. At some tables the stakes are paid as soon as the dealer has kept or swapped, to whoever holds the cards.',
        'Poker: one round of betting on the best five cards in each hand, with at most two raises. Bets are a fixed size, or at some tables any amount up to a limit. The best hand still in takes the Pot and the bets.',
        'Rummy: the poker winner starts a suit with their lowest card of it, and whoever holds the next card up plays it, until the ace or a card in the spare hand stops the run. The last to play starts again in any suit but the one just played, or the lead passes to the left. First out of cards takes the Kitty, and a chip from each player for every card they still hold. If nobody can start another suit, nobody goes out: everyone puts a chip in the Kitty for each card they hold. You play your cards yourself, and nobody is told whose card comes next: the table says which card is wanted, and whoever holds it has ten seconds to jump in with it, and with any cards that follow on from it. Miss it and the card stays in your hand and the run stops there; a lead missed passes to the left. A card in the spare hand is asked for the same way, and nobody plays it, so the run stops when its time runs out. Some tables play in turn, waiting on each player by name, or let the cards play themselves.',
        'After the last deal anything left on the layout is shared out. Most chips wins.',
        'Corner Aces, where the table plays them: before the cards are dealt each player in turn, from the dealer’s left round to the dealer, may put one chip on any one of the four corners. Once the dealer has kept or swapped, a bettor holding that Ace takes everything on its corner. If nobody who bet on it holds it, the chips stay for a later deal.',
      ],
    },
    {
      id: 'kalooki', path: 'kalooki', name: 'Kalooki', players: [2, 5],
      blurb: 'Two Packs, Two Jokers and a First Meld of 40',
      cards: ['QS', 'XX', 'AS'], // a Joker standing in for the King
      about: 'Play Kalooki free online: two packs, two Jokers and a first meld of 40. Against the computer or with friends, in your browser, no account.',
      how: [
        'Two packs and two Jokers. On your turn take the top of the stock or the top discard, lay down any melds, and end by discarding one card.',
        'A meld is a set (three or four of one rank, all of different suits) or a run (three or more in order in one suit). A Joker stands for any card.',
        'Your first melds must come to 40 points in one turn: an ace 11, tens and face cards 10, the rest their number, a Joker as the card it stands for. Until then you cannot add to other melds, and may take the top discard only to meld it at once.',
        'If you hold the card a Joker in a run stands for, choose it and tap the run to swap them. Holding both missing suits of a three-card set frees its Joker the same way. A Joker taken like this must go straight into another meld.',
        'You go out by discarding your last card. Everyone else counts what they still hold against them: a Joker 15, an ace 11, tens and face cards 10. Going out in a single turn with nothing down before it is a Kalooki.',
        'If the stock runs out it is remade from the discards, once. If it runs out again the hand is void and is dealt again.',
        'At a table with buying on, when a player takes from the stock instead of the top discard, the others who could meld it are offered that discard in turn. Whoever buys it takes the top card of the stock with it as a penalty.',
      ],
    },
    {
      id: 'pickup', path: '52-pickup', name: '52 Pickup', players: [1, 6],
      blurb: 'The Deck Hits the Floor. Grab What You Can.',
      cards: ['7D', 'KS', '3C', '9H', 'AC', '4D', 'JS'], // a deck on the floor
      about: 'Play 52 Pickup free online: the deck hits the floor and everyone grabs what they can. Race the clock on the Daily Scatter, or race friends.',
      how: [
        'The whole deck is thrown across the table. Once the cards have landed, tap or click any card to grab it: there are no turns, and whoever gets to a card first has it.',
        'When every card has been picked up, whoever has the most wins the round. At some tables cards score their value instead, an Ace 1 up to a King 13, and mystery cards land face down worth a hidden amount, some of it bad.',
        'Played alone it is a race against the clock. The Daily Scatter throws the same cards to the same places for everyone that day, and the fastest times go on the day’s board.',
      ],
    },
  ];

  const byId = (id) => GAMES.find((g) => g.id === id) || null;
  const byPath = (path) => GAMES.find((g) => g.path === path) || null;
  // "3 to 7 Players", "1 to 4 Players"
  const players = (g) => `${g.players[0]} to ${g.players[1]} Players`;

  return { GAMES, byId, byPath, players };
});
