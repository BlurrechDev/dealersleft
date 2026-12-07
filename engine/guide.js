// The words about each game that are the same wherever they are shown: its name and line on the game
// list, the cards on its tile, how many can play, the sentence a search engine shows for it, and how
// to play it, and the rules a host can set. The page reads them for the game list and for How to Play at
// the table; the server reads them to write each game's own page (/tripoley), and a page for each way of
// playing one that people look for by name (/british-hearts), which can be read without running a script.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.CT = root.CT || {}).guide = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // In the order of the game list. path: the game's own page, at /path.
  const GAMES = [
    {
      id: 'poker', path: 'poker', name: 'Poker', players: [2, 8],
      settings: "Texas Hold'em, Limit Hold'em, Pot-Limit Omaha or Short-Deck, or a mix of your own: two to five hole cards, no-limit, pot-limit or fixed-limit betting, the full deck or 36 cards, an ante, the starting chips, the blinds and how often they double.",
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
      id: 'hearts', path: 'hearts', name: 'Hearts', aka: ['Black Lady'], players: [3, 4],
      settings: 'American or British rules to start from, then change any of them: three or four players, the opening lead, when hearts may be led, the passing pattern and how many cards are passed, penalties for the K♠ and A♠, the J♦ taking 10 off, shooting the moon and how it scores, and the score to play to.',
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
      settings: 'Contract Bridge with duplicate (Chicago) or rubber scoring, or Singapore Bridge for three or four, with weak hands played as dealt or thrown in and dealt again; and how many deals or rubbers to play.',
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
      settings: 'Two to six players, the score to play to, whether the winner scores the others’ cards or everyone counts their own, aces low or high and low, a bonus for going rummy, going out only on a discard, and two wild Jokers.',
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
      id: 'shed', path: 'shed', name: 'Shed', aka: ['Shithead', 'Palace', 'Karma'], players: [2, 5],
      settings: 'House rules or the standard game, or your own: what 3s, 7s, 8s and Jacks do, whether a missed go can be challenged, who goes after a burn, swapping before play, who starts, and when you may pick up the pile.',
      blurb: 'Lose Your Cards First. House Rules or Your Own.',
      cards: ['TD', '2S', '3H'],
      about: 'Play Shed, also called Shithead or Palace, free online with friends or the computer: house rules or your own, tens that burn the pile. No download.',
      how: [
        'Shed is the game many know as Shithead, and others as Palace or Karma. Everyone has three face-down cards, three face-up cards on top of them, and a hand of three. Get rid of them all: the last player left holding cards is the Shed.',
        'On your turn play a card equal to or higher than the one on top of the pile, or several of the same rank together, then draw back up to three while the stock lasts. If you cannot play, you pick up the whole pile.',
        'A 2 goes on anything and anything follows it. A 10 goes on anything and burns the pile, and so does four of a kind. The Rules list says what 3s, 7s, 8s and Jacks do at this table.',
        'When the stock and your hand are gone you play your face-up cards, then your face-down cards, turned over unseen: one that will not go comes up into your hand with the pile.',
      ],
    },
    {
      id: 'blackjack', path: 'blackjack', name: 'Blackjack', aka: ['Twenty-One'], players: [1, 5],
      settings: 'One to five players, the number of hands and decks, the starting chips, whether the dealer hits a soft 17, blackjack paying 3 to 2 or 6 to 5, when you may double, surrender, insurance, and whether the dealer’s second card is checked for blackjack.',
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
      id: 'solitaire', path: 'solitaire', name: 'Solitaire', aka: ['Klondike', 'Patience'], players: [1, 4],
      settings: 'One card or three turned from the stock, and as many times through it as you like, three or once. Play alone, or race two to four on the same deal.',
      blurb: 'Klondike Alone, or a Race on the Same Deal',
      cards: ['KS', 'QH', 'JC', 'TD'], // built down in alternating colours
      about: 'Play Klondike Solitaire (Patience) free online: alone, on the Daily Solitaire with a new deal every day, or racing friends or the computer on the same deal.',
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
      id: 'tripoley', path: 'tripoley', name: 'Tripoley', aka: ['Tripoli', 'Michigan Rummy'], players: [3, 7],
      settings: 'Three to seven players, 4, 8 or 12 deals, the starting chips, fixed poker bets or any amount to a limit, whether the others may bid for the spare hand when the dealer keeps their own, Corner Aces, whether the hearts stakes are paid in the rummy or to whoever holds them, and whether you play the rummy cards yourself, jumping in or in turn, or they play themselves.',
      blurb: 'Hearts, Poker and Rummy in One Deal',
      cards: ['KH', 'QH'],
      about: 'Play Tripoley (Tripoli, or Michigan Rummy) free online: Hearts, Poker and Rummy in every deal, against the computer or with friends. No sign-up.',
      how: [
        'Every deal, each player puts one chip on each of the nine stakes. The whole deck is dealt, with one spare hand nobody plays. The dealer looks at their hand and keeps it, or swaps it for the spare, unseen. At some tables, if the dealer keeps their hand, the others may bid for the spare, unseen: anyone may bid at any moment, any number of chips above the high bid, and each bid starts fifteen seconds again. When the time runs out the highest bidder pays the dealer and swaps their hand for the spare. If nobody bids, nobody buys it.',
        'Hearts: the A♥, K♥, Q♥, J♥ and 10♥ each have a stake, the K♥ and Q♥ together have another, and so do the 8, 9 and 10 of one suit. A stake is taken in the rummy, by whoever plays its card (both cards, or all three, for the last two). A paying card left in a hand or in the spare wins nothing, and a stake nobody wins stays and grows. At some tables the stakes are paid as soon as the dealer has kept or swapped, to whoever holds the cards.',
        'Poker: one round of betting on the best five cards in each hand, with at most two raises. Bets are a fixed size, or at some tables any amount up to a limit. The best hand still in takes the Pot and the bets.',
        'Rummy, the part some call Michigan Rummy: the poker winner starts a suit with their lowest card of it, and whoever holds the next card up plays it, until the ace or a card in the spare hand stops the run. The last to play starts again in any suit but the one just played, or the lead passes to the left. First out of cards takes the Kitty, and a chip from each player for every card they still hold. If nobody can start another suit, nobody goes out: everyone puts a chip in the Kitty for each card they hold. You play your cards yourself, and nobody is told whose card comes next: the table says which card is wanted, and whoever holds it has ten seconds to jump in with it, and with any cards that follow on from it. Miss it and the card stays in your hand and the run stops there; a lead missed passes to the left. A card in the spare hand is asked for the same way, and nobody plays it, so the run stops when its time runs out. Some tables play in turn, waiting on each player by name, or let the cards play themselves.',
        'After the last deal anything left on the layout is shared out. Most chips wins.',
        'Corner Aces, where the table plays them: before the cards are dealt each player in turn, from the dealer’s left round to the dealer, may put one chip on any one of the four corners. Once the dealer has kept or swapped, a bettor holding that Ace takes everything on its corner. If nobody who bet on it holds it, the chips stay for a later deal.',
      ],
    },
    {
      id: 'kalooki', path: 'kalooki', name: 'Kalooki', aka: ['Kaluki', 'Kalookie'], players: [2, 5],
      settings: 'Two to five players, a limit of 100, 150 or 300, whether the game ends when someone passes it or plays on to the last player in, a first meld of 40 or 51, aces high or high and low, a Kalooki counting double, and buying the discard.',
      blurb: 'Two Packs, Two Jokers and a First Meld of 40',
      cards: ['QS', 'XX', 'AS'], // a Joker standing in for the King
      about: 'Play Kalooki (Kaluki) free online: two packs, two Jokers and a first meld of 40. Against the computer or with friends, in your browser, no account.',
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
      settings: 'One throw, three or five; a point a card or each card’s value; mystery cards; and computer players that are sleepy, lively or frantic.',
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

  // Ways of playing a game that people look for by name (British Hearts, Singapore Bridge), each with a
  // page of its own (/british-hearts) that the server writes like a game's. id: the game it is played
  // as; options: the rules that make it, as the game's own settings; pick: how to set them up, said on
  // the page. Only ways the game really plays belong here. title: the page's title, if not "Play X Online, Free".
  const VARIANTS = [
    {
      id: 'hearts', path: 'british-hearts', name: 'British Hearts', aka: 'Black Maria', players: [3, 4],
      options: { style: 'british' },
      pick: 'Start a new game of Hearts and choose British (Black Maria) under Rules.',
      blurb: 'Black Maria: Pass Right, Lead Anything, No Moon',
      about: 'Play British Hearts (Black Maria) free online: pass right, lead any card, no shooting the moon. Against the computer or with friends, no download.',
      how: [
        'British Hearts, often called Black Maria, is Hearts as it is usually played in Britain. All the cards are dealt, and before every hand each player passes three cards to the player on their right.',
        'The player on the dealer’s left leads any card they like. Everyone must follow suit if they can; if not, they may play anything, hearts and the Q♠ included, even on the first trick. The highest card of the suit led takes the trick and leads the next. There are no trumps.',
        'Hearts may be led at any time. Each heart taken counts a point against you, and the Q♠, Black Maria herself, counts 13.',
        'There is no shooting the moon: take every heart and the Q♠ and all 26 points are yours.',
        'When someone reaches the score the table plays to, 100 unless it is set otherwise, the lowest score wins. Many British tables also count the K♠ as 10 and the A♠ as 7: choose Q♠ 13, K♠ 10, A♠ 7 under Spade Penalties to play that way.',
      ],
    },
    {
      id: 'hearts', path: 'omnibus-hearts', name: 'Omnibus Hearts', aka: ['Hearts With the Jack of Diamonds'], players: [3, 4],
      options: { style: 'american', jack: true },
      pick: 'Start a new game of Hearts, keep American under Rules and set Jack of Diamonds to Takes 10 Off.',
      blurb: 'Hearts Where the J♦ Takes 10 Off',
      about: 'Play Omnibus Hearts free online: American Hearts where whoever wins the J♦ takes 10 points off. Against the computer or with friends, no download.',
      how: [
        'Omnibus Hearts is American Hearts with one card more to fight for: the J♦. Whoever wins it in a trick takes 10 points off their score for the hand.',
        'All the cards are dealt, and before each hand everyone passes three cards: to the left, to the right, across, then none, in turn. Whoever holds the 2♣ leads it.',
        'Everyone must follow suit if they can; if not, they may play anything, except that no heart or Q♠ may be played on the first trick. The highest card of the suit led takes the trick and leads the next. There are no trumps, and hearts cannot be led until one has been played on another suit.',
        'Each heart taken counts a point against you and the Q♠ counts 13, so a hand has 26 penalty points in it, and the J♦ takes 10 off. A hand can score below nothing.',
        'Take every heart and the Q♠ and you have shot the moon: everyone else takes the 26 points instead. The J♦ plays no part in it. When someone reaches 100 the game ends, and the lowest score wins.',
      ],
    },
    {
      id: 'bridge', path: 'singapore-bridge', name: 'Singapore Bridge', aka: 'Floating Bridge', players: [3, 4],
      options: { style: 'singapore' },
      pick: 'Start a new game of Bridge and choose Singapore (Floating Partner) under Rules; for three players, set Players to 3.',
      blurb: 'Floating Bridge: Call a Card, Find Your Partner',
      about: 'Play Singapore Bridge (floating bridge) free online, for three or four: bid, call a partner card and find out who is on your side. No download, no sign-up.',
      how: [
        'Singapore Bridge, also called floating bridge, has no fixed partners. Each player is dealt thirteen cards. With three players a fourth hand is dealt face down and left out of play.',
        'The bidding goes round the table. A bid is a number of tricks over six, from 1 to 7, and a trump suit or no trumps: clubs rank lowest, then diamonds, hearts, spades and no trumps. Each bid must be higher than the last, and once everyone else has passed the highest bid wins. If everyone passes without a bid, the cards are dealt again.',
        'The winning bidder names a card they do not hold, and whoever holds it is their partner. The partner says nothing: the partnership only comes out when that card is played. With three players the card may be in the face-down hand, and then the bidder is on their own.',
        'In a suit contract the player on the bidder’s left leads; in no trumps the bidder leads. Everyone follows suit if they can. Trumps cannot be led until one has been played on another suit, unless a player holds nothing else.',
        'The bidder and partner need six more tricks than the number bid: seven for a bid of 1, all thirteen for 7. Make it and they score a point each; fall short and everyone else does. After the deals the table plays, the most points wins.',
        'With three players, before the bidding each player in turn may swap their whole hand for the face-down one, unseen; only one swap is allowed. Where the table chooses it, a hand worth under four points (ace 4, king 3, queen 2, jack 1, and 1 for each card past four in a suit) is thrown in and dealt again.',
      ],
    },
    {
      id: 'solitaire', path: 'solitaire-race', name: 'Solitaire Race', players: [2, 4],
      title: 'Solitaire Race Online: Everyone on the Same Deal',
      options: { players: 2 },
      pick: 'Start a new game of Solitaire and set Players to 2, 3 or 4: play the computer, or host a table and send friends the link.',
      blurb: 'Klondike Against Friends, Everyone on the Same Deal',
      about: 'Race friends or the computer at Klondike Solitaire, everyone dealt the same cards. Free online, no download and no sign-up: send a link and go.',
      how: [
        'Two to four players are dealt exactly the same Klondike deal, and each plays their own copy of it at the same time. Nobody waits for a turn.',
        'The rules are Klondike’s: build the four foundations up by suit from Ace to King, and the seven columns down in alternating colours. Only a King, or a run starting with one, fills an empty column.',
        'The bars along the top show how many cards each player has home, so you can see who is ahead as you play.',
        'The first to get all 52 cards home wins. If nobody does, the most cards home wins once everyone else has stopped; level on cards, whoever got there first.',
        'Everyone has the same cards, so the race is decided by how well and how fast you play, not by the deal. The host chooses one card or three turned from the stock, and how many times through it.',
      ],
    },
    {
      id: 'solitaire', path: 'daily-solitaire', name: 'Daily Solitaire', players: [1, 1],
      title: 'Daily Solitaire: a New Klondike Deal Every Day, Free',
      pick: 'Choose Play Today’s Solitaire on the Solitaire page.',
      blurb: 'One Klondike Deal a Day, the Same for Everyone',
      about: 'Play the Daily Solitaire free online: one Klondike deal a day, the same for everyone and one that can be won, with a board of the day’s fastest times.',
      how: [
        'Every day there is one new Klondike deal, the same cards for everyone, picked so that it can be won. The new deal arrives at midnight where you are.',
        'Build the four foundations up by suit from Ace to King, and the seven columns down in alternating colours. The daily deal is always played the same way: one card turned from the stock at a time, as often as you like.',
        'Your time is how long you take to get every card home. Give a name and your best time of the day goes on the board of the day’s fastest, for everyone to see.',
        'Missed a day? Earlier deals can be played again from the list of previous days: timed, but off that day’s board.',
      ],
    },
    {
      id: 'poker', path: 'pot-limit-omaha', name: 'Pot-Limit Omaha', aka: 'PLO', players: [2, 8],
      options: { style: 'omaha' },
      pick: 'Start a new game of Poker and choose Pot-Limit Omaha under Rules.',
      blurb: 'Four Hole Cards, Use Exactly Two',
      about: 'Play Pot-Limit Omaha (PLO) free online with friends or against the computer: four hole cards, exactly two used. No download, no sign-up, no money.',
      how: [
        'Each player is dealt four cards of their own, face down, and five shared cards come face up in the middle as in Hold’em: three on the flop, then the turn, then the river.',
        'Your hand is exactly two of your own four cards and exactly three of the shared ones. Four hearts in your hand and one on the board is not a flush, and nor is one heart in your hand with four on the board.',
        'There are blinds and four rounds of betting as in Hold’em, but a bet or raise can be no bigger than the pot: call, then raise by at most what is in the middle.',
        'The best hand still in at the end takes the pot. A player who runs out of chips is out, and the last one with chips wins.',
      ],
    },
    {
      id: 'poker', path: 'short-deck-poker', name: 'Short-Deck Poker', aka: "Six-Plus Hold'em", players: [2, 8],
      options: { style: 'shortdeck' },
      pick: 'Start a new game of Poker and choose Short-Deck under Rules.',
      blurb: "Six-Plus Hold'em: 36 Cards, a Flush Beats a Full House",
      about: "Play Short-Deck (Six-Plus) Hold'em free online: 36 cards, sixes and up, and a flush beats a full house. With friends or the computer, no download.",
      how: [
        'Short-Deck is Texas Hold’em with the twos to fives taken out, leaving 36 cards. Everyone has two cards of their own and five are shared, and your hand is the best five of the seven.',
        'With the small cards gone, big hands come more often, so a flush beats a full house. The Ace plays high, and low in the straight A-6-7-8-9.',
        'Everyone puts in an ante of half a big blind each hand as well as the blinds, and the betting is no-limit.',
        'The best hand still in at the end takes the pot. A player who runs out of chips is out, and the last one with chips wins.',
      ],
    },
  ];

  // Said on every game's own page: how a table with friends works.
  const FRIENDS = 'Host a table and send your friends its link, or its six-letter code. They join in the browser on a phone, tablet or computer: nothing to download or install, no account and no email, just a name to sit down with. A table is private unless you make it public. The host sets the rules, can give any empty seat to the computer, and can have the computer play on for anyone who leaves.';

  const byId = (id) => GAMES.find((g) => g.id === id) || null;
  // The game or way of playing one whose page is at /path. (A way of playing has its game's id.)
  const byPath = (path) => GAMES.find((g) => g.path === path) || VARIANTS.find((v) => v.path === path) || null;
  // The pages for ways of playing one game.
  const variantsOf = (id) => VARIANTS.filter((v) => v.id === id);
  // "3 to 7 Players", "1 to 4 Players", "1 Player"
  const players = (g) => (g.players[0] === g.players[1] ? `${g.players[0]} Player${g.players[0] === 1 ? '' : 's'}` : `${g.players[0]} to ${g.players[1]} Players`);
  // A page's title, without the site's name: "Play Tripoley Online, Free".
  const title = (g) => g.title || `Play ${g.name} Online, Free`;

  // The other names a game goes by, as people search for them: "Also Known As Shithead, Palace and Karma".
  const names = (g) => [].concat(g.aka || []);
  const akaText = (g) => { const n = names(g); return n.length ? 'Also Known As ' + (n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' : '') + n[n.length - 1] : ''; };

  return { GAMES, VARIANTS, FRIENDS, byId, byPath, variantsOf, players, title, names, akaText };
});
