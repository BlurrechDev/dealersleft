// The words about each game that are the same wherever they are shown: its name and line on the game
// list, the cards on its tile, how many can play and its page's title. The long words (how to play it,
// tips, questions, the sentence a search engine shows, the rules a host can set) are in
// engine/guidetext.js, by page, and addText puts them with these: on the server and in the tests at
// once, and in the page when that file has loaded, after the app has drawn the page. The page reads
// them for the game list and for How to Play at the table; the server reads them to write each game's
// own page (/tripoley), and a page for each way of playing one that people look for by name
// (/british-hearts), which can be read without running a script.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { const api = factory(); api.addText(require('./guidetext.js')); module.exports = api; }
  else (root.CT = root.CT || {}).guide = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // In the order of the game list. path: the game's own page, at /path. title: the page's title, where
  // it is better than "Play X Online, Free": the name people search for most, or another name beside it.
  const GAMES = [
    {
      id: 'poker', path: 'poker', name: 'Poker', players: [2, 8],
      title: "Play Texas Hold’em Poker Online, Free",
      blurb: "Hold’em, Omaha, Stud, Draw and More",
      cards: ['AS', 'KS'],
    },
    {
      id: 'hearts', path: 'hearts', name: 'Hearts', aka: ['Black Lady'], players: [3, 5],
      blurb: 'American, British or Your Own Rules',
      cards: ['QS', 'AH'],
    },
    {
      id: 'bridge', path: 'bridge', name: 'Bridge', players: [3, 4],
      blurb: 'Contract or Singapore',
      cards: ['AS', 'KH', 'QD', 'JC'], // a card of each suit
    },
    {
      id: 'rummy', path: 'rummy', name: 'Rummy', players: [2, 8],
      blurb: 'Sets and Runs, First Out of Cards Wins the Hand',
      cards: ['4H', '5H', '6H', '7H', '9S', '9D', '9C'], // a run of four and a set of three
    },
    {
      id: 'shed', path: 'shed', name: 'Shed', aka: ['Shithead', 'Palace', 'Karma'], players: [2, 8],
      title: 'Play Shed (Shithead) Online, Free',
      blurb: 'Lose Your Cards First, House Rules or Your Own',
      cards: ['TD', '2S', '3H'],
    },
    {
      id: 'blackjack', path: 'blackjack', name: 'Blackjack', aka: ['Twenty-One'], players: [1, 5],
      blurb: 'Beat the Dealer to 21: Hit, Stand, Double or Split',
      cards: ['AS', 'JC'], // an Ace and a black Jack
    },
    {
      id: 'solitaire', path: 'solitaire', name: 'Solitaire', aka: ['Klondike', 'Patience'], players: [1, 4],
      title: 'Play Klondike Solitaire Online, Free',
      blurb: 'Klondike Alone, or a Race on the Same Deal',
      cards: ['KS', 'QH', 'JC', 'TD'], // built down in alternating colours
    },
    {
      id: 'pyramid', path: 'pyramid-solitaire', name: 'Pyramid', aka: ['Pyramid Solitaire'], players: [1, 4],
      title: 'Play Pyramid Solitaire Online, Free',
      blurb: 'Pairs That Make 13, All the Way up the Pyramid',
      cards: ['8C', '5H', 'KD'], // a pair making 13, and a King on its own
    },
    {
      id: 'tripeaks', path: 'tripeaks', name: 'TriPeaks', aka: ['Tri Peaks', 'Three Peaks'], players: [1, 4],
      title: 'Play TriPeaks Solitaire Online, Free',
      blurb: 'One Higher or One Lower, Across Three Peaks',
      cards: ['8H', '9S', 'TD', '9C'], // a run up and back down
    },
    {
      id: 'freecell', path: 'freecell', name: 'FreeCell', players: [1, 4],
      title: 'Play FreeCell Solitaire Online, Free',
      blurb: 'Every Card Face Up, Four Free Cells, Deals 1 to 32,000',
      cards: ['KC', 'QD', 'JS', 'TH'], // built down in alternating colours
    },
    {
      id: 'spider', path: 'spider-solitaire', name: 'Spider', aka: ['Spider Solitaire'], players: [1, 4],
      title: 'Play Spider Solitaire Online, Free',
      blurb: 'Two Decks, Ten Columns, One, Two or Four Suits',
      cards: ['KS', 'QS', 'JS', 'TS'], // a run in one suit
    },
    {
      id: 'tripoley', path: 'tripoley', name: 'Tripoley', aka: ['Tripoli', 'Michigan Rummy'], players: [3, 7],
      title: 'Play Tripoley (Michigan Rummy) Online, Free',
      blurb: 'Hearts, Poker and Rummy in One Deal',
      cards: ['KH', 'QH'],
    },
    {
      id: 'kalooki', path: 'kalooki', name: 'Kalooki', aka: ['Kaluki', 'Kalookie'], players: [2, 5],
      title: 'Play Kalooki (Kaluki) Online, Free',
      blurb: 'Two Decks, Two Jokers and a First Meld of 40',
      cards: ['QS', 'XX', 'AS'], // a Joker standing in for the King
    },
    {
      id: 'contract', path: 'contract-rummy', name: 'Contract Rummy', aka: ['Liverpool Rummy', 'Shanghai Rummy'], players: [3, 8],
      title: 'Contract Rummy (Liverpool) Online, Free',
      blurb: 'Liverpool, Shanghai and Jamaican Kalooki',
      cards: ['4C', '5C', 'XX', '7C', '8S', '8H', '8D'], // a run of four with a Joker in it, and a set
    },
    {
      id: 'rummy500', path: 'rummy-500', name: 'Rummy 500', aka: ['500 Rum', 'Pinochle Rummy'], players: [2, 8],
      title: 'Play Rummy 500 (500 Rum) Online, Free',
      blurb: 'Melds Score, Take From Deep in the Pile',
      cards: ['9C', '4H', 'KS', '7D', '5H'], // the discard pile, spread so every card shows
    },
    {
      id: 'gin', path: 'gin-rummy', name: 'Gin Rummy', aka: ['Gin'], players: [2, 2],
      blurb: 'Ten Cards Each, Knock or Go Gin',
      cards: ['5S', '6S', '7S', 'QD', 'QC', 'QH'], // a run and a set, kept in the hand
    },
    {
      id: 'pickup', path: '52-pickup', name: '52 Pickup', players: [1, 6],
      blurb: 'The Deck Hits the Floor, Grab What You Can',
      cards: ['7D', 'KS', '3C', '9H', 'AC', '4D', 'JS'], // a deck on the floor
    },
  ];

  // Ways of playing a game that people look for by name (British Hearts, Singapore Bridge), each with a
  // page of its own (/british-hearts) that the server writes like a game's. id: the game it is played
  // as; options: the rules that make it, as the game's own settings (and in engine/guidetext.js, pick:
  // how to set them up, said on the page). Only ways the game really plays belong here. title: the page's title, if not "Play X Online, Free".
  const VARIANTS = [
    {
      id: 'hearts', path: 'british-hearts', name: 'British Hearts', aka: 'Black Maria', players: [3, 5],
      title: 'Play Black Maria (British Hearts) Online',
      options: { style: 'british' },
      blurb: 'Black Maria: Pass Right, Lead Anything, No Moon',
    },
    {
      id: 'hearts', path: 'omnibus-hearts', name: 'Omnibus Hearts', aka: ['Hearts With the Jack of Diamonds'], players: [3, 5],
      options: { style: 'american', jack: true },
      blurb: 'Hearts Where the J♦ Takes 10 Off',
    },
    {
      id: 'hearts', path: 'spot-hearts', name: 'Spot Hearts', aka: ['Hearts at Face Value'], players: [3, 5],
      options: { style: 'american', spot: true, target: 500 },
      blurb: 'Hearts Where Every Heart Counts Its Face Value',
    },
    {
      id: 'bridge', path: 'singapore-bridge', name: 'Singapore Bridge', aka: 'Floating Bridge', players: [3, 4],
      options: { style: 'singapore' },
      blurb: 'Floating Bridge: Call a Card, Find Your Partner',
    },
    {
      id: 'contract', path: 'liverpool-rummy', name: 'Liverpool Rummy', players: [3, 8],
      options: { contracts: 'liverpool' },
      blurb: 'Seven Deals, Seven Contracts',
    },
    {
      id: 'contract', path: 'shanghai-rummy', name: 'Shanghai Rummy', players: [3, 8],
      options: { contracts: 'shanghai' },
      blurb: 'Ten Deals, Eleven Cards Each',
    },
    {
      id: 'gin', path: 'oklahoma-gin', name: 'Oklahoma Gin', players: [2, 2],
      options: { oklahoma: true },
      blurb: 'Gin Rummy Where the Upcard Sets the Knock',
    },
    {
      id: 'solitaire', path: 'solitaire-race', name: 'Solitaire Race', players: [2, 4],
      title: 'Solitaire Race: Klondike Against Friends',
      options: { players: 2 },
      blurb: 'Klondike Against Friends, Everyone on the Same Deal',
    },
    // The daily games, each with a page of its own (/daily-freecell) for people who look for it by name.
    // daily: its board, as js/app.js and the server name it (52 Pickup has two, the Scatter and the
    // Flutter). The page has today's date and fastest times in it, and its Play button opens the day's game.
    // lead: what the day's game is, in a line or two, above its Play button and on its card on Daily Deals.
    {
      id: 'solitaire', path: 'daily-solitaire', name: 'Daily Solitaire', players: [1, 1], daily: 'solitaire',
      title: 'Daily Solitaire: A New Deal Every Day, Free',
      blurb: 'One Klondike Deal a Day, the Same for Everyone',
      lead: 'The same deal for everyone, new every day, and one that can always be solved. Get every card home as fast as you can.',
    },
    {
      id: 'pyramid', path: 'daily-pyramid', name: 'Daily Pyramid', aka: 'Daily Pyramid Solitaire', players: [1, 1], daily: 'pyramid',
      title: 'Daily Pyramid Solitaire: A New Deal Each Day',
      blurb: 'One Pyramid Deal a Day, the Same for Everyone',
      lead: 'The same deal for everyone, new every day, and one that can always be cleared. Clear the pyramid as fast as you can.',
    },
    {
      id: 'tripeaks', path: 'daily-tripeaks', name: 'Daily TriPeaks', aka: 'Daily TriPeaks Solitaire', players: [1, 1], daily: 'tripeaks',
      title: 'Daily TriPeaks: A New Deal Every Day, Free',
      blurb: 'One TriPeaks Deal a Day, the Same for Everyone',
      lead: 'The same deal for everyone, new every day, and one that can always be cleared. Clear all three peaks as fast as you can.',
    },
    {
      id: 'freecell', path: 'daily-freecell', name: 'Daily FreeCell', players: [1, 1], daily: 'freecell',
      title: 'Daily FreeCell: A New Deal Every Day, Free',
      blurb: 'One FreeCell Deal a Day, the Same for Everyone',
      lead: 'The same deal for everyone, new every day, and always one that can be won. Get every card home as fast as you can.',
    },
    {
      id: 'spider', path: 'daily-spider', name: 'Daily Spider', aka: 'Daily Spider Solitaire', players: [1, 1], daily: 'spider',
      title: 'Daily Spider Solitaire: A New Deal Each Day',
      blurb: 'One Spider Deal a Day in One Suit, the Same for Everyone',
      lead: 'One suit, the same deal for everyone, new every day, and always one that can be won. Get all eight runs off as fast as you can.',
    },
    {
      id: 'pickup', path: 'daily-scatter', name: 'Daily Scatter', aka: 'Daily 52 Pickup', players: [1, 1], daily: 'pickup',
      title: 'Daily Scatter: 52 Pickup Against the Clock',
      blurb: 'The Same 52 Cards in the Same Places for Everyone',
      lead: 'The same 52 cards in the same places for everyone, new every day. Pick them all up as fast as you can.',
    },
    {
      id: 'pickup', path: 'daily-flutter', name: 'Daily Flutter', players: [1, 1], daily: 'flutter',
      title: 'Daily Flutter: 52 Pickup, Ace to King',
      blurb: 'Every Suit in Order, Ace to King, All at Once',
      lead: 'The deck flutters down, Kings first, the same way for everyone, new every day. Pick up every suit in order from the Ace to the King, all four suits at once, as fast as you can.',
    },
    {
      id: 'blackjack', path: 'pontoon', name: 'Pontoon', players: [1, 5],
      options: { style: 'pontoon', decks: 1 },
      blurb: 'British Twenty-One: Twist, Stick or Buy',
      cards: ['2C', '3H', '4S', '5D', '6C'], // a five-card trick
    },
    {
      id: 'blackjack', path: 'spanish-21', name: 'Spanish 21', aka: 'Spanish Blackjack', players: [1, 5],
      options: { style: 'spanish', decks: 6 },
      blurb: 'Blackjack Without the 10s, With Bonuses on 21',
      cards: ['6S', '7S', '8S'], // a 6-7-8 in spades, paid 3 to 1
    },
    {
      id: 'poker', path: 'pot-limit-omaha', name: 'Pot-Limit Omaha', aka: 'PLO', players: [2, 8],
      options: { style: 'omaha' },
      blurb: 'Four Hole Cards, Use Exactly Two',
    },
    {
      id: 'poker', path: '5-card-omaha', name: '5-Card Omaha', aka: ['5-Card PLO', 'PLO5'], players: [2, 8],
      options: { style: 'omaha5' },
      blurb: 'Five Hole Cards, Use Exactly Two, Pot-Limit',
    },
    {
      id: 'poker', path: '6-card-omaha', name: '6-Card Omaha', aka: ['6-Card PLO', 'PLO6'], players: [2, 7],
      options: { style: 'omaha6' },
      blurb: 'Six Hole Cards, Use Exactly Two, Pot-Limit',
    },
    // Poker without a shared board (engine/stud.js).
    {
      id: 'poker', path: 'five-card-draw', name: 'Five-Card Draw', aka: ['5-Card Draw', 'Draw Poker'], players: [2, 8],
      options: { style: 'draw' },
      title: 'Play Five-Card Draw Poker Online, Free',
      blurb: 'Five Cards Each, One Draw to Improve',
    },
    {
      id: 'poker', path: 'seven-card-stud', name: 'Seven-Card Stud', aka: ['7-Card Stud'], players: [2, 8],
      options: { style: 'stud' },
      title: 'Play Seven-Card Stud Poker Online, Free',
      blurb: 'Two Down, Four Up, One Down',
    },
    {
      id: 'poker', path: 'razz', name: 'Razz', aka: ['Seven-Card Stud Low'], players: [2, 8],
      options: { style: 'razz' },
      title: 'Play Razz Poker Online, Free',
      blurb: 'Seven-Card Stud for the Lowest Hand',
    },
    {
      id: 'poker', path: 'short-deck-poker', name: 'Short-Deck Poker', aka: "Six-Plus Hold’em", players: [2, 8],
      options: { style: 'shortdeck' },
      blurb: "Six-Plus Hold’em: 36 Cards, a Flush Beats a Full House",
    },
    {
      id: 'poker', path: 'omaha-hi-lo', name: 'Omaha Hi-Lo', aka: ['Omaha Eight or Better', 'Omaha/8', 'PLO8'], players: [2, 8],
      options: { style: 'omahahilo' },
      blurb: 'Half the Pot to the Best Hand, Half to the Best Low',
    },
    {
      id: 'poker', path: 'pineapple-poker', name: 'Pineapple Poker', aka: 'Pineapple Hold’em', players: [2, 8],
      options: { style: 'pineapple' },
      blurb: 'Hold’em With Three Hole Cards, One Thrown Away',
    },
    {
      id: 'poker', path: 'crazy-pineapple', name: 'Crazy Pineapple', players: [2, 8],
      options: { style: 'crazypineapple' },
      blurb: 'Three Hole Cards, One Thrown Away After the Flop',
    },
    {
      id: 'tripoley', path: 'rummoli', name: 'Rummoli', players: [3, 7],
      options: { layout: 'rummoli' },
      blurb: 'Tripoley’s Canadian Cousin, With Paying Cards in Every Suit',
    },
  ];

  // Pages for what people search for when they know how many are playing but not which game: "card games
  // for two", "card games for four". Each says how every game that suits that number plays with it (with
  // three, Hearts takes out a 2 and deals seventeen each), so it is a page worth reading, not a list of
  // links. The server writes them as plain pages, without the app: there is nothing on them to play, and
  // each game's link opens its own page. count: how many play (5: five or more).
  // games: [path of a game or a way of playing one, what to say].
  const HUBS = [
    {
      path: 'card-games-for-one', count: 1, name: 'Card Games for One Player',
      title: 'Card Games for One Player, Free Online',
      lead: 'Solitaire, FreeCell, Spider, Daily Deals and More',
      about: 'Free card games to play on your own: Klondike, FreeCell, Spider, Pyramid and TriPeaks Solitaire, daily deals, 52 Pickup against the clock and more.',
      intro: 'Every game here can be played on your own: the computer takes the other seats, plays at once and never minds waiting. A few are made for one player, with nobody else at the table at all, and some have a new deal every day, the same for everyone, with a board of the day’s fastest.',
      games: [
        ['solitaire', 'Klondike, the game most people simply call Solitaire, or Patience. Draw one or draw three, as many times through the stock as you like, with Undo, and the table says when there are no more moves.'],
        ['daily-solitaire', 'One Klondike deal a day, the same for everyone and always one that can be won. Give a name and your best time goes on the board of the day’s fastest.'],
        ['pyramid-solitaire', 'Take away pairs that make 13, a King on its own, until the pyramid is gone. Three times through the stock, with Undo, a hint when you are stuck, and a new Daily Pyramid every day.'],
        ['tripeaks', 'Clear three peaks one card higher or lower than the last, in long runs. Quick to learn, with streak scoring if you like, Undo, a hint, and a new Daily TriPeaks every day.'],
        ['freecell', 'Every card face up from the start, four free cells to work with, and nearly every deal can be won: a game of thinking ahead rather than luck. Play Microsoft’s numbered deals, or the Daily FreeCell.'],
        ['spider-solitaire', 'Two decks in ten columns, built down into runs of one suit from King to Ace. One suit to learn, then two or four; the Daily Spider is one suit, the same deal for everyone.'],
        ['52-pickup', 'The deck hits the floor and you pick it up against the clock. The Daily Scatter throws it to the same places for everyone each day; the Daily Flutter has you pick up every suit in order, Ace to King, all four suits at once.'],
        ['blackjack', 'You against the dealer, as at a casino table, but with chips worth nothing. Hit, stand, double or split, and try to leave with more than you sat down with.'],
        ['hearts', 'Three computer players pass to you, lead to you and try to leave you with the Q♠. A good way to learn the game, or the British rules, before playing friends.'],
        ['bridge', 'The computer is your partner and both opponents, so Contract Bridge needs no foursome: bid, play the hand when it falls to you, and score by Chicago or by the rubber.'],
        ['poker', 'Sit down with up to seven computer players at Texas Hold’em, Pot-Limit Omaha or Short-Deck, from a quiet table of two to a full one. The last one with chips wins.'],
      ],
    },
    {
      path: 'card-games-for-two', count: 2, name: 'Card Games for Two Players',
      title: 'Card Games for Two Players, Free Online',
      lead: 'Each on Your Own Phone or Computer, Wherever You Are',
      about: 'Free card games for two to play online, together or apart: Rummy, Kalooki, Shed, heads-up Poker, a Solitaire race and more. Send a link, no sign-up.',
      intro: 'Host a table, send the other player its link, and play from wherever you both are, each on your own phone, tablet or computer. Games made for more players fill the empty seats with the computer, so the two of you can play those as well.',
      games: [
        ['gin-rummy', 'The classic card game for two. Ten cards each, melds kept in your hand, and a knock once your loose cards count 10 or less, or gin with none at all. Play to 100 against the computer or a friend.'],
        ['rummy', 'Basic Rummy for two: ten cards each, sets and runs laid down on the table as you make them, the melds there open to both of you, and the first out of cards wins the hand.'],
        ['rummy-500', 'A favourite for two: thirteen cards each, the whole discard pile spread out where either of you can dig into it, and the melds you lay down scoring for you, all the way to 500.'],
        ['kalooki', 'Rummy’s bigger cousin: two decks, two Jokers, thirteen cards each, and 40 points of melds before you can lay anything down. With two, every card you throw away is one your opponent may take.'],
        ['shed', 'Shithead for two: three face-down cards, three face-up and a hand of three each, and a race to be rid of them. With only two of you, every card you play is the one the other has to beat.'],
        ['poker', 'Heads-up Texas Hold’em, Pot-Limit Omaha or Short-Deck: one opponent, a blind from each of you every hand, and nowhere to hide. Play far more hands than you would at a full table.'],
        ['solitaire-race', 'Both dealt the same Klondike deal and playing it side by side, at the same time. The bars show who has more cards home, and nobody can blame the cards.'],
        ['freecell', 'A FreeCell race: both dealt the same numbered deal, every card face up, and the first to get all 52 home wins. Nothing is hidden, so it comes down to who sees the way through first.'],
        ['52-pickup', 'The deck is thrown across the table and you both grab at once. Whoever picks up more wins, and where cards score their value, a King is worth thirteen Aces.'],
        ['blackjack', 'Two seats against the dealer. You are not playing each other, but you will both see who leaves with more chips.'],
        ['hearts', 'Hearts is for three to five, but two of you can play with the computer in the empty seats, passing, ducking and hunting the Q♠ together.'],
        ['bridge', 'Sit opposite each other as partners, North and South, and let the computer take East and West. A gentle way to learn to bid together.'],
      ],
    },
    {
      path: 'card-games-for-three', count: 3, name: 'Card Games for Three Players',
      title: 'Card Games for Three Players, Free Online',
      lead: 'Three-Handed Hearts, Bridge for Three, Tripoley and More',
      about: 'Free card games for three to play online: three-player Hearts, Singapore Bridge with a spare hand, Tripoley, Rummy, Kalooki and more. Send a link and play.',
      intro: 'Three is an awkward number for many card games, with no partners to pair off and a deck that does not divide by three. These are the ones that play well with three, some with a rule or two changed to make it work.',
      games: [
        ['hearts', 'Three-handed Hearts takes out one 2 so the deck divides evenly, and everyone has seventeen cards. With nobody sitting across, cards are passed only to the left or the right.'],
        ['singapore-bridge', 'Bridge for three: a fourth hand is dealt face down, and before the bidding the players are offered it in turn, and the first to take it swaps their whole hand for it, unseen; nobody else may then. If the card the bidder calls is in it, the bidder plays alone.'],
        ['tripoley', 'Hearts stakes, a round of poker and a rummy run-out in every deal, for three to seven. With three, the deck is dealt to the players and one spare hand, so everyone holds thirteen cards.'],
        ['rummy', 'Seven cards each with three players. Melds go down on the table as you make them, and anyone can add to them on their own turn.'],
        ['rummy-500', 'Seven cards each with three. Every card thrown stays in sight in the discard pile, and any of it can be taken, as deep as you dare, so long as the deepest card goes straight into a meld.'],
        ['kalooki', 'Thirteen cards each from two decks and two Jokers. With three, watch what the others pick up from the discard pile: it tells you what they are collecting.'],
        ['contract-rummy', 'Liverpool, Shanghai or Jamaican Kalooki, with a contract of sets and runs to meet in every deal. With three, a discard passed over can be bought by only one player: the one who did not throw it.'],
        ['shed', 'Three hands of three, three cards face up and three face down each. The first out of cards wins, and the last one left holding cards is the Shed.'],
        ['poker', 'Three-handed Hold’em, Omaha or Short-Deck, where the blinds come round every third hand and waiting for perfect cards costs more than at a full table.'],
        ['solitaire-race', 'All three dealt the same Klondike deal, playing at the same time. The bars along the top show who is ahead as you play.'],
      ],
    },
    {
      path: 'card-games-for-four', count: 4, name: 'Card Games for Four Players',
      title: 'Card Games for Four Players, Free Online',
      lead: 'Bridge, Hearts, Black Maria, Tripoley and More',
      about: 'Free card games for four to play online: Contract Bridge in partnerships, Hearts and Black Maria, Tripoley, Rummy, Poker and more. Send a link and play.',
      intro: 'Four is the number most card games are made for: thirteen cards each, partners sitting opposite, and someone on every side of the table. Each of these can be played by four friends, or by fewer with the computer in the empty seats.',
      games: [
        ['bridge', 'The great partnership game: North and South against East and West, bidding for a contract and then playing it out, with one hand laid face up as the dummy. Chicago or rubber scoring.'],
        ['hearts', 'Hearts as it is usually played: thirteen cards each, three passed to the left, the right, across or not at all, a different way each hand, and the Q♠ worth 13 to whoever takes it.'],
        ['british-hearts', 'Black Maria, as played in Britain: always pass to the right, lead anything from the first trick, and no shooting the moon.'],
        ['singapore-bridge', 'Floating bridge for four: the highest bidder calls a card, and whoever holds it is their partner, though nobody knows who until that card is played.'],
        ['tripoley', 'Hearts stakes, a round of poker and a rummy run-out in every deal, with chips changing hands at each. Four players and a spare hand that the dealer may swap for.'],
        ['rummy', 'Seven cards each with four players, melds that anyone can add to, and the first out of cards wins the hand.'],
        ['rummy-500', 'Seven cards each from one deck, a discard pile anyone can take from deep in, and every card you meld or lay off scoring for you. The first to 500 wins.'],
        ['kalooki', 'Thirteen cards each from two decks and two Jokers, a first meld of 40, and the cards left in your hand when someone goes out count against you.'],
        ['contract-rummy', 'Liverpool as it is usually played, by four: two decks and four Jokers, seven deals each with its own contract, and plenty of buying whenever someone passes over a discard.'],
        ['poker', 'Four-handed Hold’em, Omaha or Short-Deck: enough players for a good pot, few enough that you play plenty of hands.'],
        ['solitaire-race', 'Four players on the same Klondike deal at once, the most that can race. First to get all 52 cards home wins.'],
      ],
    },
    {
      path: 'card-games-for-groups', count: 5, name: 'Card Games for Groups',
      title: 'Card Games for Five to Eight Players, Free',
      lead: 'Five, Six, Seven or Eight Players at One Table',
      about: 'Free card games online for groups of five to eight: Hold’em, Rummy and Shed for up to eight, Tripoley for seven, 52 Pickup for six. Send one link and play.',
      intro: 'Most card games stop at four. These go further, so a whole group can sit at one table: send everyone the same link, and the computer fills any seat left empty.',
      games: [
        ['poker', 'Up to eight at one table, at Texas Hold’em, Pot-Limit Omaha or Short-Deck. The blinds can double as the game goes on, so it ends in an evening.'],
        ['tripoley', 'Three to seven players, and the more there are, the bigger the stakes: everyone puts a chip on each of the nine every deal, and what nobody takes stays for the next.'],
        ['rummoli', 'Tripoley’s Canadian cousin, also for three to seven: a board that pays cards from every suit, a Poker Pot and a Rummoli Pot in the middle, and the whole deck dealt every time, a spare hand and all.'],
        ['rummy', 'Up to eight, with six cards each at five or more; seven or eight play with two decks shuffled together. Melds go down on the table, and anyone can add to them.'],
        ['rummy-500', 'Up to eight, seven cards each, with two decks shuffled together for five or more. The discard pile grows long, and taking from deep in it can win a hand.'],
        ['52-pickup', 'Up to six grabbing at the same deck at once. Loud, quick and over in seconds, then thrown again.'],
        ['shed', 'Up to eight, each with three cards in hand, three face up and three face down; six or more play with two decks shuffled together. The last one left holding cards is the Shed.'],
        ['hearts', 'Five-handed Hearts: the 2♦ and the 2♣ come out so the deck divides by five, everyone has ten cards, and the 3♣ leads. Cards are passed one or two places to the left or the right, and the Q♠ still counts 13.'],
        ['kalooki', 'Up to five, thirteen cards each from two decks and two Jokers: 106 cards in all, so there are enough to go round.'],
        ['contract-rummy', 'Up to eight at Liverpool, Shanghai or Jamaican Kalooki: three decks for five or six, four for seven or eight, so the stock lasts. Every discard passed over goes round the whole table to be bought.'],
        ['blackjack', 'Up to five seats against one dealer, each player with their own chips and their own hands.'],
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
  // The page of games for a number of players at /path (/card-games-for-two), or null.
  const hubByPath = (path) => HUBS.find((x) => x.path === path) || null;
  // The pages of games for a number of players that a game is on, itself or as a way of playing it.
  const hubsOf = (id) => HUBS.filter((x) => x.games.some(([at]) => byPath(at).id === id));
  // Those a game's page, or a way of playing's, links to: its game's, for no more players than can play
  // it. (A daily game is for one: only the page for one, not those for two to four its game is on.)
  const hubsFor = (g) => hubsOf(g.id).filter((x) => x.count <= g.players[1]);
  // "3 to 7 Players", "1 to 4 Players", "1 Player"
  const players = (g) => (g.players[0] === g.players[1] ? `${g.players[0]} Player${g.players[0] === 1 ? '' : 's'}` : `${g.players[0]} to ${g.players[1]} Players`);
  // A page's title, without the site's name: "Play Tripoley Online, Free".
  const title = (g) => g.title || `Play ${g.name} Online, Free`;

  // The other names a game goes by, as people search for them: "Also Known As Shithead, Palace and Karma".
  const names = (g) => [].concat(g.aka || []);
  const akaText = (g) => { const n = names(g); return n.length ? 'Also Known As ' + (n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' : '') + n[n.length - 1] : ''; };

  // The About and Privacy page: what the site is, and exactly what it does and does not keep. The app
  // draws it at /about in the page, and the server writes it there as a plain page for anyone arriving
  // from a link or a search. Each kept thing is [what it is, what is said about it].
  const ABOUT = {
    lead: 'Traditional card games in the browser: play the computer, or share a table with friends. It is free, there is nothing to install, there are no accounts and no adverts, and chips and points are play money with no value.',
    tip: 'I make Dealer’s Left in my spare time out of my own pocket. If it has given you a good evening at the card table, a coffee is a lovely way to show your appreciation.',
    not: ['No accounts, passwords or email addresses.', 'No cookies, adverts or tracking: nothing marks you or your device, so you cannot be followed from page to page or from one visit to the next.', 'Nothing is loaded from any other company: every file comes from this site.', 'No log of visits is kept: they are counted, as set out below, and that is all.'],
    server: [
      ['Your name at a table.', 'The name you type is shown to the other people at that table, to anyone opening its link, and to anyone looking at the list of open public tables. Use any name you like.'],
      ['Results of public games.', 'When a game at a public table with two or more people finishes, the names and scores are kept and shown to everyone on the Results page. The newest 2,000 games are kept.'],
      ['The daily boards.', 'When you finish one of the day’s games (the Daily Scatter or the Daily Flutter at 52 Pickup, or the Daily Solitaire, Daily Pyramid, Daily TriPeaks, Daily FreeCell or Daily Spider), the name you gave and your best time that day are shown to everyone on that game’s board. Boards are kept for three weeks.'],
      ['Tables in play.', 'A table is held while its game lasts, and saved briefly so that a game carries on if the site is updated. A table is forgotten when everyone leaves it.'],
      ['That somebody is playing the computer.', 'A game against the computer is played in your browser. While one is on your screen your browser tells the server which game it is every half minute, and once more as you switch away from it, so the list of games can show how many people are playing; after ten minutes without a touch or a key it stops, until you play on. Nothing about you goes with it, it is not written down, and the server forgets it within about a minute of you stopping, or a few minutes after you switch away.'],
      ['How much the site is used.', 'A count for each day of how many times the site is opened, which of its pages are looked at, and how many games of each kind are begun and finished. As the site opens, your browser also says which page you arrived at, the name of the site whose link brought you, if one did (its name only, such as a search engine’s, never the page you were on there), and whether your screen is a phone’s. Each is added to the day’s totals and nothing else is written down: no network address, no cookie, and nothing that tells you from anyone else, so the counts cannot say who visited, or how often. The totals are kept for a little over a year, and only I can see them.'],
      ['Your network address.', 'Used only for a few minutes, in memory, to stop one visitor flooding the site. It is not written down.'],
    ],
    serverNote: 'Other games at private tables and against the computer are never listed, and their results are not kept by the server.',
    browserLead: 'Kept on your own device, and sent nowhere except as needed to play:',
    browser: [
      ['Your choices.', 'The name you last used, the game you last picked, and the rules and settings you last chose for each game.'],
      ['Your preferences at the table.', 'Which way round your hand is sorted, whether the sound is on, and whether the shortcut keys are on.'],
      ['Your results.', 'Your games against the computer and at private tables. The Results page can clear them.'],
      ['Games in progress.', 'One unfinished game of each kind played alone or against the computer, from a deal of Solitaire to a rubber of Bridge, so that you can pick it up again (but not the daily deals), and the running total of Vegas scoring at Solitaire.'],
      ['Your best times.', 'Your fastest 52 Pickup, your best time on each day at each daily game, and which line of the day’s board is yours.'],
      ['Your seat.', 'A random key that lets you take your seat back if your connection drops; the code of the last table you sat at with other people, so that you can be shown the way back to it while it is open; and, while the tab is open, a random mark for that tab and the code of the table it is at.'],
    ],
    browserNote: 'Clearing this site’s data in your browser removes all of it.',
  };

  // Daily Deals (/daily), every daily game on one page: its title, the line at its top, how the daily
  // games work, and the order its cards are in, by board. The server writes the page and the app draws
  // it, both from here.
  const DAILY_DEALS = {
    title: 'Daily Card Games: A New Deal Every Day',
    lead: 'A new deal of each of these games every day, the same for everyone, against the clock. Your best time of the day goes on that game’s board.',
    how: 'Each daily game deals the same cards to everyone on the day, played alone against the clock after a countdown of 3, 2, 1. Your best time of the day goes on that game’s board, and earlier days can be played again.',
    order: ['solitaire', 'freecell', 'spider', 'pyramid', 'tripeaks', 'pickup', 'flutter'],
  };

  // The long words, from engine/guidetext.js, put with each game and way of playing by its page's
  // address. text says whether they are here yet; onText, if the page has set it, is told when they arrive.
  const api = { GAMES, VARIANTS, HUBS, FRIENDS, ABOUT, DAILY_DEALS, byId, byPath, variantsOf, hubByPath, hubsOf, hubsFor, players, title, names, akaText, text: false, onText: null };
  api.addText = (words) => {
    for (const g of GAMES.concat(VARIANTS)) if (words[g.path]) Object.assign(g, words[g.path]);
    api.text = true;
    if (typeof api.onText === 'function') api.onText();
  };
  return api;
});
