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

  // In the order of the game list. path: the game's own page, at /path. title: the page's title, where
  // it is better than "Play X Online, Free": the name people search for most, or another name beside it.
  const GAMES = [
    {
      id: 'poker', path: 'poker', name: 'Poker', players: [2, 8],
      title: "Play Texas Hold'em Poker Online, Free",
      settings: "Texas Hold'em, Limit Hold'em, Pot-Limit Omaha with four, five or six hole cards, or Short-Deck, or a mix of your own: two to six hole cards, no-limit, pot-limit or fixed-limit betting, the full deck or 36 cards, an ante or a big blind ante, a straddle, bomb pots, running the board twice when players are all-in, buying back in, the starting chips, the blinds and how often they double.",
      blurb: "Hold'em, Omaha and Short-Deck",
      cards: ['AS', 'KS'],
      about: "Play Texas Hold'em, Limit Hold'em, Pot-Limit Omaha or Short-Deck poker free in your browser, against the computer or at a table with friends. No sign-up.",
      how: [
        'Everyone is dealt cards of their own, face down, and five shared cards come face up in the middle: three at once (the flop), then one (the turn), then one more (the river). Your hand is the best five cards you can make from your own and the shared ones.',
        'There is a round of betting before the flop and after each of the shared cards. On your turn you can fold, check when nobody has bet, call to match the bet, or raise. The two players to the dealer’s left put in the small and big blinds before the cards are dealt, so there is always something to play for.',
        'The best hand still in at the end takes the pot, and if everyone else folds the last player in takes it without showing. A player who runs out of chips is out, and the last one with chips wins.',
        "Texas Hold'em gives two cards each. Pot-Limit Omaha gives four, of which exactly two must be used, and a bet can be no bigger than the pot; 5-Card and 6-Card Omaha give five or six. Short-Deck takes out the twos to fives, and Limit Hold'em fixes the size of each bet. The Rules list says how this table plays.",
        'House rules a table may add: a straddle of two big blinds from the player under the gun, who then acts last before the flop; bomb pots, where everyone antes and the cards go straight to the flop; running the board twice when players are all-in, half of each pot to each board; and buying back in, so that nobody is knocked out and the game runs to a set number of hands.',
      ],
      faq: [
        ['What Beats What in Poker?', 'From the top: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, then the highest card. Short-Deck is the one exception here: with the small cards taken out, a flush beats a full house.'],
        ['What Is the Difference Between Texas Hold’em and Omaha?', 'In Hold’em you have two cards of your own and may use both, one or neither with the five shared cards. In Pot-Limit Omaha you have four and must use exactly two of them with exactly three shared cards, and no bet can be bigger than the pot.'],
        ['How Many Players Can Sit at a Poker Table?', 'Two to eight. Play against the computer, or host a table for friends and give any empty seat to the computer.'],
        ['Is It Played for Real Money?', 'No. The chips are worth nothing, there is nothing to buy and no account to make. A player who runs out of chips is out of that game, and the last one with chips wins.'],
      ],
      tips: [
        'Play fewer hands, and play the ones you keep firmly. Pairs, two high cards and suited aces are worth playing; most other hands are worth folding, above all when several players are still to act after you.',
        'Position counts. The later you act in a round, the more you have seen before you choose, so you can play more hands from the button than from just after the blinds.',
        'Before calling a bet on a draw, weigh the price. Four cards to a flush after the flop come good about one time in three by the river, so a call is worth it only when the pot pays you well for the risk.',
        'With a strong hand, bet or raise rather than just call: it builds the pot and makes weaker hands pay to stay in, or fold.',
        'Bluff seldom, and against one or two players rather than a crowd. The more players still in, the more likely one of them holds something.',
        'Where the blinds double, watch your stack against them. With only a few big blinds left, waiting for perfect cards costs more than going all-in with a good one.',
      ],
    },
    {
      id: 'hearts', path: 'hearts', name: 'Hearts', aka: ['Black Lady'], players: [3, 5],
      settings: 'American or British rules to start from, then change any of them: three, four or five players, the opening lead, when hearts may be led (the Q♠ breaking them too, if you like), the passing pattern and how many cards are passed, hearts at 1 each or at face value (Spot Hearts), penalties for the K♠ and A♠, the J♦ taking 10 off, the 10♣ doubling its taker’s points, shooting the moon and how it scores (the shooter’s choice among them), shooting the sun, the score to play to, landing on it exactly, and a tie for lowest.',
      blurb: 'American, British or Your Own Rules',
      cards: ['QS', 'AH'],
      about: 'Play Hearts free online: American rules, British Black Maria or your own mix, against the computer or with friends. No download, no account.',
      how: [
        'All the cards are dealt, and before each hand everyone passes three cards to another player: to the left, to the right, across, or none, changing each hand.',
        'Whoever holds the 2♣ leads it. Everyone must follow suit if they can; if not, they may play anything. The highest card of the suit led takes the trick, and whoever takes it leads the next. There are no trumps.',
        'Each heart taken counts a point against you and the Q♠ counts 13. Hearts cannot be led until one has been played on another suit, and no hearts or Q♠ may be played on the first trick.',
        'Take every heart and the Q♠ in one hand and you have shot the moon: everyone else takes the points instead. When someone reaches the score the table plays to, 100 unless it is set otherwise, the game ends and the lowest score wins.',
        'On your lead, once your cards must take every trick left whatever anyone holds, you may claim them: your hand goes face up, the tricks are yours, and the hand is scored at once.',
        'Black Maria, the British game, always passes to the right, lets the player on the dealer’s left lead any card, lets hearts be led at any time, and has no shooting the moon. Some tables add the K♠ at 10 and the A♠ at 7. The Rules list says how this table plays.',
        'House rules a host can choose: hearts scored at face value (Spot Hearts), the 10♣ doubling the points of whoever takes it, shooting the sun by taking every trick, a score landing exactly on the target cut to half or to nothing, and another hand when the lowest score is tied.',
      ],
      faq: [
        ['Can You Play Hearts With Three Players?', 'Yes. One 2 is taken out so the deck divides evenly, the 2♦, or the 2♣ at a table where the dealer’s left leads, and everyone has 17 cards. Nobody sits across, so cards are passed only left or right.'],
        ['Can Five People Play Hearts?', 'Yes. The 2♦ and the 2♣ are taken out, everyone has 10 cards, and the 3♣ leads in place of the 2♣. Cards are passed left, right, two places left and two places right, then held, unless the host picks another pattern.'],
        ['What Is Shooting the Moon in Hearts?', 'Taking every heart and the Q♠ in one hand. At American tables everyone else then takes the 26 points. A host can have the shooter take them off their own score instead, or do whichever is better for the shooter, or turn the moon off, as British tables do. Taking every trick as well is shooting the sun, which a host can have count double.'],
        ['Who Leads First in Hearts?', 'In American Hearts, whoever holds the 2♣ leads it to the first trick. In British Hearts the player on the dealer’s left leads any card they like.'],
        ['How Do You Win at Hearts?', 'Have the lowest score when the game ends. It ends with the hand in which someone reaches the score the table plays to: 100, unless the host sets 50, 150, 250 or 500. Players tied for lowest share the win, or where the host chooses, play on until one is lowest alone.'],
        ['Can I Play Hearts Online With Friends?', 'Yes. Host a table and send the link to three friends, two for a three-player game or four for five; the computer takes any seat left empty.'],
        ['Can You Claim the Rest of the Tricks in Hearts?', 'Yes, on your lead, when nothing anyone holds could stop your cards taking every trick left. The table works it out from your hand and the cards already played, and only then offers Claim; your hand is shown and the hand ends there.'],
      ],
      tips: [
        'If you hold the A♠ or K♠ with few other spades, think about passing them: they are the cards most likely to end up taking the Q♠.',
        'Use the pass to empty a short suit. With no clubs or no diamonds left, you can throw the Q♠ or a high heart whenever that suit is led.',
        'Keep your low hearts. A 2♥ or 3♥ lets you play under a heart lead and leave the trick to someone else.',
        'If you hold no spade higher than the J♠, leading spades costs you nothing and can force the Q♠ out onto someone else.',
        'Watch for a moon. If one player has taken every point so far, take a heart off them, even a costly one, before the hand is over.',
        'At American tables nobody may play a heart or the Q♠ on the first trick, so it is almost always a safe moment to get rid of your A♣ or K♣.',
      ],
    },
    {
      id: 'bridge', path: 'bridge', name: 'Bridge', players: [3, 4],
      settings: 'Contract Bridge scored as duplicate (vulnerability going round in fours, or by board), Chicago or rubber bridge, with or without honours, Minibridge with no bidding, or Singapore Bridge for three or four, with weak hands played as dealt or thrown in and dealt again, a bidder allowed to call their own card and play alone, and trumps led once broken or at any time; and how many deals or rubbers to play.',
      blurb: 'Contract or Singapore',
      cards: ['AS', 'KH', 'QD', 'JC'], // a card of each suit
      about: 'Play Contract Bridge or Singapore Bridge free online, with the computer as partner and opponents or with friends at a shared table. No sign-up.',
      how: [
        'Contract Bridge is played by two partnerships, North and South against East and West, with all 52 cards dealt. Each side bids in turn for the number of tricks over six it will take and the suit that will be trumps, or no trumps. The highest bid becomes the contract.',
        'The player who first named the contract’s suit plays the hand. The player on their left leads, and their partner lays their cards face up as the dummy, played by the declarer. Everyone follows suit if they can; the highest trump, or the highest card of the suit led, takes the trick.',
        'Making the contract scores for the declarer’s side, with bonuses for a game, a small slam or a grand slam; falling short scores for the defenders. A bid can be doubled by an opponent and redoubled.',
        'Contract Bridge can be scored four ways. Duplicate scores each deal on its own: 300 for a game, 500 vulnerable, and 50 for a part score. Chicago plays sets of four deals, nobody vulnerable on the first, the dealer’s side on the second and third, and both on the fourth; part scores add up towards a game of 100 within the set, and a part score on the fourth deal earns 100. Rubber bridge writes tricks bid and made below the line and everything else above it, and the first side to win two games takes the rubber and 700, or 500 if the other side has a game.',
        'On your lead, once the cards on lead must take every trick left whatever anyone holds, you may claim them: those cards go face up, the tricks are yours and the deal is scored. The declarer can claim with the dummy’s cards when the dummy is on lead.',
        'Singapore Bridge has no fixed partners. The highest bidder names a card, and whoever holds it is their secret partner until it is played. Trumps cannot be led until one has been played on another suit. With three players a fourth hand lies face down, and the card called may be in it.',
        'Minibridge, a way of learning, has no bidding. Everyone says how many points they hold (ace 4, king 3, queen 2, jack 1), and the side with more declares: its stronger player, who sees the dummy before choosing the contract. With 20 points each the cards are dealt again. It is scored as duplicate, nobody vulnerable.',
      ],
      faq: [
        ['Can You Play Bridge With Three Players?', 'Contract Bridge needs four, but the computer can take any seat nobody fills. Singapore Bridge can be played by three: a fourth hand is dealt face down and left out of play.'],
        ['Do I Need a Partner to Play Bridge Online?', 'No. The computer can be your partner and both opponents, or friends can take any of the seats. Partners sit opposite each other, North with South and East with West.'],
        ['What Is the Difference Between Duplicate, Chicago and Rubber Scoring?', 'Duplicate scores every deal on its own, with a game or part-score bonus each time; vulnerability goes round in fours, or follows the board number as at a duplicate club. Chicago plays sets of four deals with that same vulnerability, but part scores carry towards game within the set, a game is worth 300 or 500 as it is made, and a part score on the fourth deal earns 100. Rubber scoring adds up tricks bid and made towards games of 100; a side with a game is vulnerable, and the first side to two games wins the rubber and 700, or 500 if the other side has a game.'],
        ['What Are Honours in Bridge?', 'In rubber bridge and Chicago, a player dealt four of the five top trumps (Ace, King, Queen, Jack and 10) scores 100 for their side, all five 150, and all four Aces in a no-trumps contract 150, whichever side plays the deal. Duplicate never counts them, and a table can choose to leave them out.'],
        ['What Happens If Everyone Passes in Bridge?', 'In Contract Bridge the deal is passed out and nobody scores. In Singapore Bridge the cards are dealt again.'],
        ['Can You Claim the Remaining Tricks in Bridge?', 'Yes, on your lead, when the cards on lead must win every trick left, with the trumps against you drawn first. Claim is offered only then, worked out from what you can see, so a claim can never be wrong; the cards go face up and the deal is scored straight away.'],
      ],
      tips: [
        'Count your high-card points: ace 4, king 3, queen 2, jack 1. About 12 or more is the usual guide for opening the bidding.',
        'Look for a fit. Eight or more cards of one suit between you and your partner make a good trump suit.',
        'About 25 points between the two hands is usually enough for game in no trumps, hearts or spades (3NT, 4♥ or 4♠). Game in clubs or diamonds needs eleven tricks, so no trumps is often the better bet.',
        'As declarer, count your sure winners, or in a suit contract your losers, before you play to the first trick, and make a plan.',
        'Draw the opponents’ trumps early, unless you need your own to trump losers in the dummy.',
        'Against no trumps, lead from your longest suit: the fourth-highest card of it is the traditional choice.',
      ],
    },
    {
      id: 'rummy', path: 'rummy', name: 'Rummy', players: [2, 8],
      settings: 'Two to eight players, one deck or two (seven or eight need two), the score to play to, whether the winner scores the others’ cards or everyone counts their own, aces low, high and low, or round the corner, a bonus for going rummy, laying off only once you have melded, the stock reshuffled once or every time, going out only on a discard, and two wild Jokers.',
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
        'Seven or eight players play with two decks shuffled together, and a smaller table may choose two as well. Every card is then there twice, but a set still needs a different suit for each card.',
      ],
      faq: [
        ['How Many Cards Do You Get in Rummy?', 'Ten each with two players, seven with three or four, and six with five or more. The rest make the stock, with one card turned up to start the discard pile.'],
        ['Can More Than Six Play Rummy?', 'Yes: up to eight here. Seven or eight players need two decks shuffled together, and the Decks setting turns to Two by itself. Two of the same card can both be in runs, but never in the same set.'],
        ['Is This Gin Rummy?', 'No. This is basic Rummy, where melds go down on the table as you make them and anyone can add to them. In Gin Rummy, which is on this site as a game of its own for two, melds stay in your hand until someone knocks.'],
        ['What Does Going Rummy Mean?', 'Going out in a single turn, having put nothing down before it. By default it scores double; a host can choose No Bonus.'],
        ['Is the Ace High or Low in Rummy?', 'Low by default: A 2 3 is a run, Q K A is not. A host can let aces be high or low, and then an ace left in your hand counts 15, or let runs go round the corner, so that Q K A 2 is a run too.'],
        ['Can I Play Rummy Against the Computer?', 'Yes. Start a game on your own and the computer plays every other seat, or host a table and let it fill whichever seats your friends leave empty.'],
      ],
      tips: [
        'Get rid of high cards that are not working for you. Picture cards and tens count 10 each when someone else goes out, so a lone King is a costly card to be caught with.',
        'Watch the discard pile. A card someone takes tells you what they are collecting, so hold on to cards that would help them.',
        'Lay off on the melds already on the table, other players’ as well as your own: it is often the quickest way to empty your hand.',
        'Waiting to go rummy, all your cards down in one turn, can double the hand, but every turn you wait is a turn in which someone else may go out with your cards still counting.',
        'Taking from the discard pile shows the table what you are collecting. Take it when it makes or adds to a meld, not on a hunch.',
      ],
    },
    {
      id: 'shed', path: 'shed', name: 'Shed', aka: ['Shithead', 'Palace', 'Karma'], players: [2, 8],
      title: 'Play Shed (Shithead) Online, Free',
      settings: 'House rules or the standard game, or your own: two to eight players, one deck or two (six or more need two), three cards each or four, what 3s, 7s and 8s do (an 8 can make the next player miss a go or be see-through), whether Jacks or 9s change direction, whether a 10 may go on a picture card, two Jokers, jumping in out of turn with the same card, whether a missed go can be challenged, who goes after a burn, swapping before play, who starts, and when you may pick up the pile.',
      blurb: 'Lose Your Cards First. House Rules or Your Own.',
      cards: ['TD', '2S', '3H'],
      about: 'Play Shed, also called Shithead or Palace, free online with friends or the computer: house rules or your own, tens that burn the pile. No download.',
      how: [
        'Shed is the game many know as Shithead, and others as Palace or Karma. Everyone has three face-down cards, three face-up cards on top of them, and a hand of three. Get rid of them all: the last player left holding cards is the Shed.',
        'On your turn play a card equal to or higher than the one on top of the pile, or several of the same rank together, then draw back up to three while the stock lasts. If you cannot play, you pick up the whole pile.',
        'A 2 goes on anything and anything follows it. A 10 goes on anything and burns the pile, and so does four of a kind. The Rules list says what 3s, 7s, 8s, Jacks and any Jokers do at this table.',
        'When the stock and your hand are gone you play your face-up cards, then your face-down cards, turned over unseen: one that will not go comes up into your hand with the pile.',
        'Six to eight players play with two decks shuffled together, and a smaller table may choose two for a longer game. Then there are eight of every rank, and two of the same card can be played together; any four of a rank in a row still burn the pile.',
      ],
      faq: [
        ['Is Shed the Same as Shithead?', 'Yes. Shed, Shithead, Palace and Karma are the same game under different names, and every group of friends plays it with house rules of its own. Here you can choose House Rules, the Standard game, or set each rule yourself.'],
        ['What Does a 10 Do in Shed?', 'A 10 can be played on anything and burns the pile, taking it out of the game; four of a kind burns it too. With both House Rules and Standard the same player then goes again, though a host can make it the next player’s turn instead.'],
        ['What Happens If You Can’t Play in Shed?', 'You pick up the whole pile into your hand. If a face-down card you turn over will not go, it comes into your hand with the pile.'],
        ['What Do 7s and 8s Do in Shed?', 'With House Rules a 7 makes the next player go 7 or lower, and an 8 makes them miss a go, which they have ten seconds to challenge with an 8 of their own. In the Standard game both are ordinary cards.'],
        ['Can You Play Shed With Jokers, or Jump In?', 'Yes, as settings. Two Jokers to a deck either change the direction of play or make the next player take the pile. With jumping in on, anyone holding the same rank as the card just played has four seconds to play it out of turn, and play carries on from them.'],
        ['Who Loses at Shithead?', 'The last player left holding cards, who is called the Shed here. The first player out of cards wins.'],
        ['How Many Can Play Shed?', 'Two to eight here. One deck deals nine cards each to five players at most, so six or more play with two decks shuffled together, and the Decks setting turns to Two by itself.'],
      ],
      tips: [
        'When swapping is on, put your strongest cards face up: 10s, 2s and Aces. You play those late, when you can no longer draw, and that is when you need them.',
        'Play your low cards early, while the stock still tops your hand up, and save 2s and 10s for when you would otherwise pick up the pile.',
        'Play cards of the same rank together. It empties your hand faster, and four of a kind burns the pile.',
        'After a burn you play again, unless the host has set Next Player, so follow a 10 with your lowest card.',
        'Everyone’s face-up cards are on show. With House Rules, a 7 does most damage when the next player has only high cards left.',
      ],
    },
    {
      id: 'blackjack', path: 'blackjack', name: 'Blackjack', aka: ['Twenty-One'], players: [1, 5],
      settings: 'The rules, Casino Blackjack, Pontoon or Free Bet Blackjack, or each rule on its own: one to five players, the number of hands and decks, the starting chips, whether the dealer hits a soft 17, what a blackjack pays, when you may double, doubling after a split, splitting up to four hands, split Aces, splitting tens, a five-card charlie, early or late surrender, insurance, side bets (Perfect Pairs or 21+3), ties, and the dealer’s second card.',
      blurb: 'Beat the Dealer to 21. Hit, Stand, Double or Split.',
      cards: ['AS', 'JC'], // an Ace and a black Jack
      about: 'Play Blackjack free online: hit, stand, double or split to beat the dealer to 21. Alone or at a table with friends, no money and no account.',
      how: [
        'Everyone plays their own hand against the dealer. Get nearer to 21 than the dealer without going over. Picture cards count 10, an Ace 1 or 11, whichever suits the hand.',
        'Place a bet, then: Hit takes another card, Stand keeps what you have. Double doubles the bet for exactly one more card. A pair can be Split, once, into two hands with a bet on each; split Aces get one card each. A host can allow splitting again, up to four hands.',
        'Over 21 is bust and the bet is lost at once. When everyone has played, the dealer turns over the hidden card and draws to 17. A hand nearer 21 than the dealer wins the amount of its bet; the same total gets the bet back.',
        "An Ace with a 10 or a picture card as the first two cards is a blackjack: it beats everything but another blackjack and pays extra. If the dealer has one, the hand ends before anyone plays; at a table where the dealer's second card comes after everyone has played, a dealer blackjack takes doubled and split bets too.",
        'With insurance on, when the dealer shows an Ace anyone may stake half their bet that the dealer has blackjack. It pays 2 to 1 if so, and is lost if not. A player holding a blackjack may take even money instead: their bet paid 1 to 1 at once.',
        'After the last hand, whoever is furthest ahead of what they were staked wins.',
      ],
      faq: [
        ['Does the Dealer Hit on Soft 17?', 'Not unless the host says so. By default the dealer stands on every 17, a soft 17 (an Ace and a 6) included; a host can set the dealer to hit it.'],
        ['What Does Blackjack Pay?', 'Three to two by default, so a bet of 10 wins 15. A host can choose six to five instead, which pays 12 on the same bet.'],
        ['Can You Split Tens in Blackjack?', 'Yes. Any two first cards of the same value can be split, once, a King and a 10 included. It is seldom wise, though: 20 is a hand worth keeping.'],
        ['Is 21 After a Split a Blackjack?', 'No. A blackjack is an Ace and a 10 or picture card as the first two cards of a hand that has not been split. After a split, the same two cards count as an ordinary 21.'],
        ['Is Blackjack Here Played for Money?', 'No. The chips are worth nothing and there is nothing to buy. A player who runs out is staked again, and the new stake counts against them at the end.'],
        ['What Is Free Bet Blackjack?', 'A casino game where doubling on a hard 9, 10 or 11 and splitting any pair but tens are free: the house puts up the extra bet, a win pays it as if it were yours, and a loss costs only your own. In return a dealer’s 22 is a push for every hand still in. Choose Free Bet Blackjack under Rules.'],
        ['What Do Perfect Pairs and 21+3 Pay?', 'Perfect Pairs pays 25 to 1 for two of the same card, 12 to 1 for a pair in one colour and 6 to 1 for a pair in red and black. 21+3 takes your two cards and the dealer’s card on show as a poker hand: 100 to 1 for suited three of a kind, 40 a straight flush, 30 three of a kind, 10 a straight and 5 a flush.'],
      ],
      tips: [
        'Stand on a hard 17 or more. With 12 to 16, stand when the dealer shows a 2 to 6 and hit when they show a 7 or higher, but hit 12 against a 2 or 3.',
        'Always split Aces and 8s. Never split 5s, which make a 10 worth doubling on, or 10s, which make a 20 worth standing on.',
        'Double on 11 against anything but an Ace, and on 10 against a 2 to 9.',
        'Never stand on a soft 17 (an Ace and a 6). Hit it, or double against a 3 to 6 where the table lets you.',
        'Turn down insurance and even money. Over many hands they cost more than they pay back.',
        'When you host, choose blackjack paying 3 to 2. Six to five pays less on every blackjack, and the dealer’s edge grows noticeably.',
      ],
    },
    {
      id: 'solitaire', path: 'solitaire', name: 'Solitaire', aka: ['Klondike', 'Patience'], players: [1, 4],
      title: 'Play Klondike Solitaire Online, Free',
      settings: 'Draw one or draw three from the stock, as many times through it as you like, three or once, whether only a King or any card may fill an empty column, whether the table says when there are no more moves, and scoring by time, by points as in Windows, or Vegas style, game by game or as a running total. Play alone, or race two to four on the same deal.',
      blurb: 'Klondike Alone, or a Race on the Same Deal',
      cards: ['KS', 'QH', 'JC', 'TD'], // built down in alternating colours
      about: 'Play Klondike Solitaire (Patience) free online: alone, on the Daily Solitaire with a new deal every day, or racing friends or the computer on the same deal.',
      how: [
        'Move all 52 cards to the four foundations at the top right, each suit built up in order from its Ace to its King.',
        'On the seven columns, cards are built downwards in alternating colours: a red 6 on a black 7. A face-up run can be moved together. Only a King, or a run starting with one, can fill an empty column, unless the table lets any card fill it.',
        'Tap a card to send it where it can go. If it has more than one place to go, the places light up: tap the one you want. Or drag a card, with whatever lies on it, to where you want it: the places it can go light up as you lift it. Tap the stock (the face-down deck) to draw from it, one card at a time or three, as the table plays; when it runs out, tap it again to go through the waste once more.',
        'Undo takes back one move at a time. When every card is face up and the stock is used up, Finish plays out the rest.',
        'Once you have been through the stock and nothing in it or on the columns can be played, the table says there are no more moves: undo back to try another way, or give up. A host can turn this off; the Daily Solitaire always says.',
        'A game for one is timed, or scored where the table chooses. Standard points, as in Windows: 5 for a card from the waste to a column, 10 for a card home, 5 for turning a card over, 15 off for bringing one back down off a foundation, 100 off for each time through the stock after the first in draw one, 2 off for every ten seconds, and a bonus for a quick finish. Vegas: the deal costs $52 and each card home pays $5, game by game or as a running total kept on this device.',
        'A game for one is kept on this device as you play: leave it and it is there to resume from the Solitaire page.',
        'With two to four players it is a race. Everyone is dealt the same cards and plays their own; the bars along the top show how many cards each player has home. The first to get all 52 home wins. If nobody does, the most cards home wins, as soon as everyone else has stopped; level on cards, whoever got there first.',
      ],
      faq: [
        ['What Does Draw Three Mean in Solitaire?', 'Each tap on the stock turns three cards onto the waste at once, and only the top one can be played. Draw One turns a single card at a time, which makes the game easier to win.'],
        ['Is Klondike the Same as Solitaire?', 'Yes, for most people. Klondike is the game Windows made famous under the name Solitaire, and in Britain it is often called Patience.'],
        ['Can Every Game of Solitaire Be Won?', 'No. Some Klondike deals cannot be won however well they are played. The Daily Solitaire is always picked from deals that can be.'],
        ['How Do I Know When There Are No More Moves?', 'The table tells you. Once you have been through the stock without a card to play, and no card on the columns can move anywhere useful, it says No More Moves and offers Undo Last Move or Give Up.'],
        ['Can You Move a Card Back Off the Foundations?', 'Yes. The top card of a foundation can be moved back down onto a column where it fits, and Undo takes back any move.'],
        ['Can You Play Solitaire Against Someone?', 'Yes. Set Players to 2, 3 or 4 and everyone is dealt the same cards to race on, against the computer or friends you send the link to.'],
      ],
      tips: [
        'Turn face-down cards over first. A move that uncovers a card in a column is usually worth more than one from the waste, and the columns with the most face-down cards matter most.',
        'Do not empty a column unless you have a King ready to fill it: an empty column takes nothing else, unless the table lets any card fill it.',
        'Do not rush every card to the foundations. Aces and 2s, yes, but a middle card may still be needed on a column to hold a card of the other colour.',
        'When you have a choice of King for an empty column, pick the one whose Queen of the other colour you can reach next.',
        'With Draw Three, playing a card from the waste changes which cards come up on the next pass through the stock, so it can bring up cards you could not reach before.',
      ],
    },
    {
      id: 'tripoley', path: 'tripoley', name: 'Tripoley', aka: ['Tripoli', 'Michigan Rummy'], players: [3, 7],
      title: 'Play Tripoley (Michigan Rummy) Online, Free',
      settings: 'Three to seven players, 4, 8 or 12 deals, the starting chips, poker bets of any amount (no-limit), a fixed size or any amount to a limit, whether the others may bid for the spare hand when the dealer keeps their own, Corner Aces and how much a corner takes, whether a suit in the rummy is started with its lowest card or any card, whether the next run may be in the suit just played, whether the hearts stakes are paid in the rummy or to whoever holds them, whether you play the rummy cards yourself, jumping in or in turn, or they play themselves, whether nobody swaps the spare hand at all, which three cards make the sequence stake, Tripoley’s board or Rummoli’s, and whether what is left after the last deal is shared out or played for with a last poker hand.',
      blurb: 'Hearts, Poker and Rummy in One Deal',
      cards: ['KH', 'QH'],
      about: 'Play Tripoley (Tripoli, or Michigan Rummy) free online: Hearts, Poker and Rummy in every deal, against the computer or with friends. No sign-up.',
      how: [
        'Every deal, each player puts one chip on each of the nine stakes. The whole deck is dealt, with one spare hand nobody plays. The dealer looks at their hand and keeps it, or swaps it for the spare, unseen. At some tables, if the dealer keeps their hand, the others may bid for the spare, unseen: anyone may bid at any moment, any number of chips above the high bid, and each bid starts fifteen seconds again. When the time runs out the highest bidder pays the dealer and swaps their hand for the spare. If nobody bids, nobody buys it. Fold if you do not want it: once everyone else has folded, the bidding ends at once.',
        'Hearts: the A♥, K♥, Q♥, J♥ and 10♥ each have a stake, the K♥ and Q♥ together have another, and so do the 8, 9 and 10 of one suit (the 7, 8 and 9, or the 6, 7 and 8, at some tables). A stake is taken in the rummy, by whoever plays its card (both cards, or all three, for the last two). A paying card left in a hand or in the spare wins nothing, and a stake nobody wins stays and grows. At some tables the stakes are paid as soon as the dealer has kept or swapped, to whoever holds the cards.',
        'Poker: one round of betting on the best five cards in each hand. A bet or raise can be any number of chips, up to what the shortest stack still in can match. Some tables play fixed bets, or any amount up to a limit, with at most two raises. The best hand still in takes the Pot and the bets.',
        'Rummy, the part some call Michigan Rummy: the poker winner starts a suit with their lowest card of it (some tables allow any card), and whoever holds the next card up plays it, until the ace, a card in the spare hand or a card already played stops the run, and the table says which. The last to play starts again in any suit they like, the one just played included (some tables insist on a different suit, and then a player without one passes the lead to the left). First out of cards takes the Kitty, and a chip from each player for every card they still hold. If nobody can start another suit, nobody goes out: everyone puts a chip in the Kitty for each card they hold. You play your cards yourself, and nobody is told whose card comes next: the table says which card is wanted, and whoever holds it has ten seconds to jump in with it, and with any cards that follow on from it. Miss it and the card stays in your hand and the run stops there; a lead missed passes to the left. If you do not hold it, Pass says so (whoever played the card before it is passed for at once), and once every player has passed the run stops without waiting for the clock. A card in the spare hand is asked for the same way, and nobody plays it, so the run stops when its time runs out. Some tables play in turn, waiting on each player by name, or let the cards play themselves.',
        'After the last deal anything left on the layout is shared out, or, at some tables, played for with one last poker hand: five cards each from a fresh deck, and the best hand takes it all. Most chips wins.',
        'Rummoli, the Canadian game, plays the same with its own board: the 10♠, J♦, Q♣, K♥ and A♠, the A♦ and K♦ together, and the 7, 8 and 9 of one suit, with the Rummoli Pot in the middle for the first out.',
        'Corner Aces, where the table plays them: before the cards are dealt everyone at once may put chips on any one of the four corners: as many as they like, or one each at tables that bet a single chip. A bettor who plays that Ace in the rummy takes everything on its corner. If nobody who bet on it plays it, the chips stay for a later deal.',
      ],
      faq: [
        ['How Many Players Can Play Tripoley?', 'Three to seven here. The whole deck is dealt to the players and one spare hand, so the more players, the fewer cards each, and the computer takes any seat nobody fills.'],
        ['What Happens to the Spare Hand in Tripoley?', 'Nobody plays it. The dealer may swap their own hand for it, unseen, and at tables where the others bid, they may buy it when the dealer keeps their hand. At some tables nobody may swap at all. Its cards stop runs in the rummy, and a paying heart in it wins nothing.'],
        ['What Happens to Unclaimed Chips in Tripoley?', 'They stay on the layout and grow for the next deal. After the last deal, whatever is still on the layout is shared out among everyone, or, where the table chooses, played for with one last poker hand.'],
        ['Do You Need a Tripoley Board?', 'Not here: the table lays out the nine stakes and keeps everyone’s chips. At home the board is only a place for each stake, so a sheet of paper and some counters will do.'],
        ['Is Tripoley the Same as Michigan Rummy?', 'Michigan Rummy is another name for Tripoley, and some use it for the rummy part alone. Every deal here has all three parts: the hearts stakes, the poker and the rummy.'],
      ],
      tips: [
        'As dealer, keep a hand with paying hearts or a strong poker hand, and swap a dull one. The spare is unseen, but on average it beats a poor hand.',
        'Unless the host has the hearts stakes paid to whoever holds the cards, a paying heart earns nothing until you play it in the rummy. When you lead, a heart run that climbs into your own paying hearts collects them on the way.',
        'Winning the poker also wins you the first lead in the rummy.',
        'An ace always stops a run, and whoever stops a run leads the next. Aces, and cards whose next card has already been played, are your ways back to the lead.',
        'Lead the suit where you hold the longest run up from your lowest card, so more cards leave your hand at once. Every card still in your hand when someone goes out costs you a chip.',
        'Bid for the spare hand only when your own is poor, and not much. You cannot see it, and every chip you bid goes to the dealer.',
      ],
    },
    {
      id: 'kalooki', path: 'kalooki', name: 'Kalooki', aka: ['Kaluki', 'Kalookie'], players: [2, 5],
      title: 'Play Kalooki (Kaluki) Online, Free',
      settings: 'Two to five players, a limit of 100, 150 or 300, whether the game ends when someone passes it or plays on to the last player in, buying back in once, a first meld of 40 or 51, aces high or high and low, a Kalooki counting double, buying the discard, two cards at most on one end of a run in a turn, calling your last three cards, and the stock reshuffled once or every time.',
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
      faq: [
        ['How Many Cards Do You Get in Kalooki?', 'Thirteen each, dealt from two packs shuffled together with two Jokers, 106 cards in all. Two to five can play.'],
        ['How Many Points Do You Need to Go Down in Kalooki?', 'Your first melds, all laid in one turn, must come to 40 points, or 51 at a table that sets it. An ace counts 11, tens and picture cards 10, the rest their number, and a Joker the card it stands for.'],
        ['Can You Have Two of the Same Card in a Set?', 'No. A set is three or four cards of one rank, each of a different suit, so with two packs in play the second 7♠ cannot join a set that already has one.'],
        ['What Is a Kalooki?', 'Going out in a single turn with nothing put down before it. By default it doubles the points everyone else is left holding; a host can choose No Bonus.'],
        ['How Is Kalooki Different From Rummy?', 'Kalooki uses two packs and two Jokers, deals thirteen cards, asks 40 points of your first melds, and you can only go out by discarding your last card. The cards others are left holding count against them, and the lowest score wins.'],
      ],
      tips: [
        'Count towards your 40 from the start. A Joker counts as the card it stands for, so one in a run of high cards gets you there faster.',
        'Throw away high cards that are going nowhere. An ace left in your hand costs 11, and a ten or picture card 10, when someone goes out.',
        'A Joker is the most useful card in the game and the costliest to be caught with, at 15. Get yours into a meld rather than saving it too long.',
        'Look for Jokers on the table you can win back: holding the card a Joker stands for in a run lets you swap it out, as long as the Joker goes straight into another meld.',
        'Holding back for a Kalooki doubles everyone else’s points, but the longer you wait with a full hand, the more it costs you if someone else goes out first.',
        'Watch what the others take from the discard pile and what they meld, and avoid throwing them the cards they need.',
      ],
    },
    {
      id: 'contract', path: 'contract-rummy', name: 'Contract Rummy', aka: ['Liverpool Rummy', 'Shanghai Rummy'], players: [3, 8],
      title: 'Play Contract Rummy (Liverpool) Online, Free',
      settings: 'Liverpool (seven deals), Shanghai (ten) or Jamaican Kalooki (nine), for three to eight players.',
      blurb: 'Liverpool, Shanghai and Jamaican Kalooki',
      cards: ['4C', '5C', 'XX', '7C', '8S', '8H', '8D'], // a run of four with a Joker in it, and a set
      about: 'Play Contract Rummy free online: Liverpool, Shanghai or Jamaican Kalooki, a new contract of sets and runs each deal. Against the computer or friends.',
      how: [
        'Contract Rummy is played over a fixed number of deals, each with its own contract: the melds your first lay-down must be. In Liverpool the first deal asks for two sets, the second for a set and a run, the third for two runs, and so on up to three runs in the seventh.',
        'A set is three or more cards of one rank, of any suits; a run is four or more cards in order in one suit, the ace high or low but never in the middle. Two packs and four Jokers are shuffled together, more for five or more players, and a Joker stands for any card.',
        'On your turn draw from the stock or take the top discard, then discard one card. When you can, lay down exactly your contract, all in one turn: the melds it asks for and no others, though each may be longer than it needs to be. The sets of one contract must be of different ranks.',
        'Once your contract is down you may lay off cards on any meld on the table, yours or anyone’s, that turn and every turn after. Holding the card a Joker stands for in a run, you may swap it in and take the Joker, which must go straight into a meld.',
        'When a player draws from the stock instead of taking the discard, the others in turn may buy that discard, taking the top card of the stock with it as a penalty. Each player may buy three times a deal, and not once their contract is down.',
        'The deal ends when someone has no cards left, by melding, laying off or discarding. Everyone else counts what they hold against them, and after the last deal the lowest total wins.',
        'Shanghai deals eleven cards every time and adds three harder deals: a set and a run of ten, three sets and a run of five, and three runs of five. Jamaican Kalooki has nine deals, from three sets up to four runs, with nine cards dealt at first, rising to sixteen. The Rules list says how this table plays.',
      ],
      faq: [
        ['What Are the Contracts in Liverpool Rummy?', 'Deal by deal: two sets; a set and a run; two runs; three sets; two sets and a run; a set and two runs; and three runs. A set is three of a kind or more, a run four in a suit or more. In the last deal you go down with every card at once, with no discard.'],
        ['How Many Cards Are Dealt in Contract Rummy?', 'In Liverpool, ten in each of the first three deals and twelve in the last four. Shanghai deals eleven every time, and Jamaican Kalooki nine in the first deal, rising to sixteen in the ninth.'],
        ['Can I Lay Down More Than the Contract?', 'Not in your first lay-down: it must be exactly the melds the deal asks for, though each meld may be longer than it needs to be. Once it is down you lay off on any meld. Jamaican Kalooki also lets you lay down new melds after your contract.'],
        ['How Does Buying a Discard Work?', 'When the player whose turn it is draws from the stock, the discard they passed over is offered to the others in turn, from their left. Whoever buys it takes the top card of the stock as well. Each player may buy three times a deal, and not once their contract is down.'],
        ['What Do the Cards Count at the End?', 'In Liverpool, aces and Jokers 15, tens and picture cards 10, the rest their number. Shanghai counts 2 to 9 as 5, aces 15 and Jokers 50; Jamaican Kalooki counts Jokers 50, black aces 15 and red aces 1. The lowest total after the last deal wins.'],
        ['Is Contract Rummy the Same as Liverpool Rummy?', 'Liverpool is the best known contract rummy, and the one played here unless the host chooses Shanghai or Jamaican Kalooki. All three ask for a given set of melds each deal, the contracts growing harder as the game goes on.'],
      ],
      tips: [
        'Before you go down, keep cards that can work two ways, such as a pair that could become a set and the cards beside it in one suit.',
        'Buy when a card brings your contract close, but remember that every buy brings a penalty card with it, and more to get rid of once you are down.',
        'Go down as soon as you can. Once your contract is on the table you may lay off on everyone’s melds, and your hand empties fast.',
        'Throw away high cards that are going nowhere while you build your contract: a King or an ace still in your hand when someone goes out costs 10 or 15.',
        'Watch what the others buy and take from the discard pile, and hold back the cards that would finish their contracts.',
        'In Liverpool’s last deal you must go out all at once: collect long runs, and keep a Joker for the gap.',
      ],
    },
    {
      id: 'rummy500', path: 'rummy-500', name: 'Rummy 500', aka: ['500 Rum', 'Pinochle Rummy'], players: [2, 8],
      title: 'Play Rummy 500 (500 Rum) Online, Free',
      settings: 'Two to eight players (two decks for five or more), play to 250 or 500, whether the top discard taken on its own must be melded at once or may be kept, going out on any card or only on a discard, and two wild Jokers.',
      blurb: 'Melds Score. Take From Deep in the Pile.',
      cards: ['9C', '4H', 'KS', '7D', '5H'], // the discard pile, spread so every card shows
      about: 'Play Rummy 500 (500 Rum) free online: your melds score for you, and any card can be taken from deep in the discard pile. Against the computer or friends.',
      how: [
        'Two players are dealt 13 cards each, three or more 7. One deck serves up to four players; five or more play with two shuffled together. The rest make the stock, and one card turned up starts the discard pile, which is spread out so that every card in it can be seen.',
        'On your turn draw the top card of the stock, or take from the discard pile: any card in it, with every card above it. The deepest card you take must go straight into a meld, or onto one on the table; the rest are yours to keep. Then lay down any melds and lay off any cards you like, and end the turn by discarding one card.',
        'A meld is a set (three or four cards of one rank, each of a different suit) or a run (three or more cards in order in one suit). The ace is high or low, A 2 3 or Q K A, but a run never goes round the corner.',
        'Unlike most rummy games, the cards you put down score for you: your own melds, and every card you lay off on anyone’s meld. Aces count 15, or 1 in a low run (A 2 3); tens and picture cards 10; the rest their number. The totals beside each player’s name show what they have put down this hand.',
        'The hand ends when someone has no cards left, by melding, laying off or discarding the last one, or when the stock is gone and the player to draw would rather not take from the discard pile. Everyone then scores what they have put down, less what they still hold, and a total can go below nought.',
        'Hands go on until someone reaches 500, and the highest score wins; tied for highest, another hand is played. The Rules list says how this table plays.',
      ],
      faq: [
        ['How Many Cards Are Dealt in Rummy 500?', 'Thirteen each with two players, seven each with three or more. Up to four play with one deck of 52; five to eight with two decks shuffled together, 104 cards, so that the stock lasts.'],
        ['Can You Pick Up More Than One Card From the Discard Pile?', 'Yes, and that is the heart of the game. You may take any card in the pile, as long as you take every card above it too and put the deepest card you took straight into a meld, or onto one already on the table. The others you keep, to meld now or later.'],
        ['How Do You Score Rummy 500?', 'Each hand, add up the cards you have melded and laid off, and take away the cards still in your hand: aces 15 (1 when melded low, in A 2 3), tens and picture cards 10, the rest their number. The result goes on your total, which may fall below nought.'],
        ['Do You Have to Discard to Go Out in Rummy 500?', 'Not by default: you may go out by melding or laying off your last card as well as by discarding it, as Pagat gives the game. A host can choose Only on a Discard, so that one card must always be kept back to throw.'],
        ['What Happens When the Stock Runs Out?', 'It is not shuffled again. The player whose turn it is may still take from the discard pile, as long as the deepest card taken can be melded at once; if they do not, the hand ends and everyone scores as things stand.'],
        ['Who Scores a Card Laid Off on Someone Else’s Meld?', 'Whoever lays it off. At a real table it is put down in front of them; here it joins the meld, your own cards in it are underlined in gold, and the totals by each name show who has put down what.'],
        ['Is Rummy 500 the Same as 500 Rum?', 'Yes. 500 Rum, Rummy 500 and Pinochle Rummy are names for the same game, in which the melds you lay down score for you and any card in the discard pile can be taken.'],
      ],
      tips: [
        'Watch the whole discard pile, not just its top card: a pair in your hand and a card buried six deep can be a meld worth taking the pile for.',
        'Taking from deep in the pile is often worth it early on, when the cards that come with it give you more melds and more to lay off. Late in a hand, every card you cannot get down counts against you.',
        'Meld as you go rather than holding back. Points on the table are yours to keep; points in your hand are lost if someone goes out.',
        'Lay off on everyone’s melds: a card laid off scores for you, whoever made the meld.',
        'Before you discard, think what the next player could do with it, and with everything above it in the pile.',
        'An ace is worth 15 in a set or a high run, but only 1 in a low run (A 2 3), and 15 against you if you are caught holding it.',
      ],
    },
    {
      id: 'gin', path: 'gin-rummy', name: 'Gin Rummy', aka: ['Gin'], players: [2, 2],
      settings: 'The score to play to (100, 150 or 250), Big Gin worth 31, Oklahoma, where the first upcard sets the knock and a spade doubles the hand, and an undercut bonus of 25 or 10.',
      blurb: 'Ten Cards Each. Knock or Go Gin.',
      cards: ['5S', '6S', '7S', 'QD', 'QC', 'QH'], // a run and a set, kept in the hand
      about: 'Play Gin Rummy free online, against the computer or a friend: meld your ten cards, knock with 10 or less or go gin. Oklahoma and Big Gin too. No account.',
      how: [
        'Gin Rummy is for two. Each player is dealt ten cards, and one more is turned up to start the discard pile. The non-dealer may take that upcard; if they pass, the dealer may; if both pass, the non-dealer draws from the stock.',
        'On your turn take one card, the top of the stock or the top discard, then discard one. A card just taken from the discard pile cannot be thrown straight back.',
        'Melds stay in your hand. A set is three or four cards of one rank; a run is three or more in order in one suit, with the ace low only: A 2 3, never Q K A. Cards in no meld are deadwood: picture cards count 10, aces 1, the rest their number.',
        'When your deadwood comes to 10 or less after your discard you may knock: both hands go face up, arranged to leave the least deadwood. Your opponent lays off what they can on your melds, and you score the difference between your deadwood and theirs.',
        'If their deadwood is as low as yours, or lower, they have undercut you: they score the difference and a bonus of 25. Knocking with no deadwood at all is gin: 25 and all your opponent’s deadwood, with no laying off, and it can never be undercut.',
        'If only two cards are left in the stock and nobody has knocked, the hand is drawn and dealt again. The winner of each hand deals the next.',
        'The first to 100 wins the game and 100 more. Each player then adds 25 for every hand they won, and if the loser scored nothing at all the winner’s total is doubled.',
      ],
      faq: [
        ['How Many Cards Do You Get in Gin Rummy?', 'Ten each, with one more turned up to start the discard pile. You draw to eleven on your turn and discard back to ten, so you always end a turn with ten cards.'],
        ['When Can You Knock in Gin Rummy?', 'On your turn, once the cards left out of your melds come to 10 points or less after you discard. Picture cards count 10, aces 1 and the rest their number. Under Oklahoma rules the first upcard sets the limit instead.'],
        ['What Is an Undercut in Gin Rummy?', 'When a player knocks and the other player’s deadwood, after laying off, is the same or lower. The defender then scores the difference plus a bonus: 25 here, or 10 at a table that sets it.'],
        ['Is the Ace High or Low in Gin Rummy?', 'Low only. A 2 3 of a suit is a run, Q K A is not, and an ace left over counts just 1.'],
        ['What Is Big Gin?', 'Melding all eleven of your cards after you draw, so you go out without discarding. At a table that plays it, it scores 31 instead of the 25 for gin.'],
        ['Can I Play Gin Rummy With a Friend Online?', 'Yes. Host a table and send your friend the link; you each play from your own phone or computer. Or play the computer on your own.'],
      ],
      tips: [
        'Throw high deadwood early. A King or Queen that is not in a meld costs 10 if your opponent knocks, so let it go unless it is close to a meld.',
        'Knock early when you can. In the first few turns your opponent’s hand is rarely tidy, and a quick knock catches them with plenty of deadwood.',
        'Later in the hand, knock only with low deadwood, or hold on for gin. The longer a hand goes, the more likely your opponent can undercut you.',
        'Watch what your opponent takes from the discard pile and do not throw them the cards next to it: if they took the 8♥, the 7♥, 9♥ and the other eights are what they want.',
        'Take the top discard when it completes a meld. Taking it for anything less shows your opponent what you are collecting.',
        'Keep cards that can go two ways, such as the 7♦ beside a 6♦ and a 7♣: there are more cards in the stock that help you.',
      ],
    },
    {
      id: 'pickup', path: '52-pickup', name: '52 Pickup', players: [1, 6],
      settings: 'One throw, three or five; a point a card or each card’s value; mystery cards; and computer players that are sleepy, lively or frantic. Alone, the Daily Scatter and the Daily Flutter.',
      blurb: 'The Deck Hits the Floor. Grab What You Can.',
      cards: ['7D', 'KS', '3C', '9H', 'AC', '4D', 'JS'], // a deck on the floor
      about: 'Play 52 Pickup free online: the deck hits the floor and everyone grabs what they can. Race the clock on the Daily Scatter or the Daily Flutter, or race friends.',
      how: [
        'The whole deck is thrown across the table. Once the cards have landed the table counts down, 3, 2, 1, Go, and the clock starts on Go. Then tap or click any card to grab it: there are no turns, and whoever gets to a card first has it.',
        'When every card has been picked up, whoever has the most wins the round. At some tables cards score their value instead, an Ace 1 up to a King 13, and mystery cards land face down worth a hidden amount, some of it bad.',
        'Played alone it is a race against the clock. The Daily Scatter throws the same cards to the same places for everyone that day, and the fastest times go on the day’s board.',
        'The Daily Flutter lets the deck flutter down Kings first, so the Aces land on top. Pick up every suit in order, Ace to King, all four suits at once: the next card of any suit may be taken, so the 2♥ once the A♥ is in, whatever the other suits have reached. A card out of order shakes and stays where it is. It has a board of its own.',
      ],
      faq: [
        ['What Is 52 Pickup?', 'Traditionally a prank: someone offers you a game, throws the whole deck on the floor and tells you to pick them up. Here everyone grabs at once, and whoever picks up the most wins.'],
        ['How Do You Win 52 Pickup?', 'Pick up the most cards, or at a table where cards score their value, the most points. Played alone, it is a race to pick up all 52 as fast as you can.'],
        ['What Are Mystery Cards?', 'At a table with them on, ten cards land face down. Most are worth extra, some nothing and a few cost you points, and nobody knows which until one is picked up.'],
        ['What Is the Daily Scatter?', 'The same deck thrown to the same places for everyone each day, played alone against the clock. Your best time of the day goes on the board of the day’s fastest.'],
        ['What Is the Daily Flutter?', 'A daily 52 Pickup in order: the deck flutters down Kings first, and you pick up every suit in order from the Ace to the King, all four suits at once. It is the same for everyone each day, with its own board of the fastest.'],
        ['Can I Play a Previous Day Again?', 'Yes. Under each daily board, Previous Days opens any earlier day: see that day’s fastest and play it again. Your best on it is kept on this device but does not go on that day’s board.'],
      ],
      tips: [
        'Nothing can be picked up before Go, so use the countdown to find your first card and keep your finger or pointer ready over it.',
        'In the Daily Flutter all four suits are open at once: take whichever card that may come next lies nearest, the Ace of one suit then the 2 of another, rather than chasing one suit across the table.',
        'Work across the table in one sweep rather than jumping from side to side: the nearest card is usually the quickest one.',
        'When cards score their value, a King is worth thirteen Aces. Go for the picture cards first, as the lively and frantic computer players do.',
        'Mystery cards are worth the gamble: on average they score a little more than an ordinary card.',
        'The Daily Scatter lands the same way every time you play it that day, and only your best time counts, so a second go can follow a better route.',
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
      title: 'Play Black Maria (British Hearts) Online',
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
      faq: [
        ['What Is Black Maria?', 'The usual British form of Hearts, named after the Q♠. Cards are always passed to the right, the first lead can be anything, hearts can be led whenever you like, and nobody can shoot the moon.'],
        ['Can You Shoot the Moon in Black Maria?', 'No. A player who takes every penalty card simply scores them all: 26 points, or 43 where the K♠ and A♠ count.'],
        ['Do the K♠ and A♠ Count in Black Maria?', 'Only at tables that play them. Many British players count the K♠ as 10 and the A♠ as 7 besides the Q♠ at 13; here that is the Spade Penalties setting, and a new British game starts with the Q♠ alone.'],
      ],
      tips: [
        'With no moon to shoot, every point you take is a point lost. Throw hearts away whenever you cannot follow suit.',
        'You always pass to your right, so you know three cards held by the player who plays just before you. Remember where your Q♠ or high spades went.',
        'The first trick is not safe. Penalty cards may be played on it, so a player who cannot follow the opening lead can drop the Q♠ there.',
        'Hearts can be led from the first trick, so a low heart is a safe lead whenever you want to give the lead away.',
        'Where the K♠ and A♠ count, they are penalty cards in their own right: pass them unless you hold plenty of low spades.',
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
      faq: [
        ['What Is Omnibus Hearts?', 'American Hearts with a prize as well as penalties: the J♦ takes 10 points off the score of whoever wins it in a trick. Everything else plays as American Hearts.'],
        ['Does the Jack of Diamonds Count Towards Shooting the Moon?', 'No. The moon is still every heart and the Q♠. The J♦ is not a penalty card, and its 10 off still goes to whoever took it, even in a hand where the moon is shot.'],
        ['Can a Score Go Below Zero in Omnibus Hearts?', 'Yes. Take the J♦ and fewer than ten points of hearts and your hand scores below nothing, and your total can go below nothing too.'],
      ],
    },
    {
      id: 'hearts', path: 'spot-hearts', name: 'Spot Hearts', aka: ['Hearts at Face Value'], players: [3, 5],
      options: { style: 'american', spot: true, target: 500 },
      pick: 'Start a new game of Hearts, keep American under Rules, set Heart Values to Face Value (Spot Hearts) and Play To 500 Points.',
      blurb: 'Hearts Where Every Heart Counts Its Face Value',
      about: 'Play Spot Hearts free online: every heart counts its face value and the Q♠ counts 25, played to 500. Against the computer or with friends, no download.',
      how: [
        'Spot Hearts is American Hearts with bigger penalties. Every heart counts its face value against you: the 2♥ counts 2, the 10♥ 10, the J♥ 11, the Q♥ 12, the K♥ 13 and the A♥ 14. The Q♠ counts 25.',
        'All the cards are dealt, and before each hand everyone passes three cards: to the left, to the right, across, then none, in turn. Whoever holds the 2♣ leads it.',
        'Everyone must follow suit if they can; if not, they may play anything, except that no heart or Q♠ may be played on the first trick. The highest card of the suit led takes the trick and leads the next. There are no trumps, and hearts cannot be led until one has been played on another suit.',
        'A hand holds 129 penalty points. Take all of them, every heart and the Q♠, and you have shot the moon: everyone else takes the 129 instead.',
        'With so many points in every hand the game is played to 500, and when someone reaches it the lowest score wins.',
      ],
      faq: [
        ['What Is Spot Hearts?', 'Hearts in which each heart counts its face value instead of 1, the J♥ to A♥ 11 to 14, and the Q♠ counts 25. Everything else plays as American Hearts, to a higher score, usually 500.'],
        ['How Many Points Are in a Hand of Spot Hearts?', '129: 104 in the hearts from the 2♥ to the A♥, and 25 for the Q♠. With the K♠ at 10 and the A♠ at 7 as well, 146.'],
        ['Is the Q♠ Still the Worst Card in Spot Hearts?', 'Yes, at 25, but the A♥ at 14 counts for more than the Q♠ does in ordinary Hearts, and the K♥ at 13 as much, so the high hearts matter far more.'],
      ],
      tips: [
        'A low heart costs little, so keep the 2♥ and 3♥ to play under a heart lead, and get rid of the A♥, K♥ and Q♥ whenever you cannot follow suit.',
        'Pass high hearts as readily as high spades: the A♥ and K♥ together cost more than the Q♠.',
        'Taking a trick with one low heart in it is cheap; taking one with the A♥ in it is not. Look at what is in a trick before you win it.',
        'A moon is worth 129 to you, so a player collecting high hearts needs watching early: one heart taken off them is enough to stop it.',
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
        'In a suit contract the player on the bidder’s left leads; in no trumps the bidder leads. Everyone follows suit if they can. Trumps cannot be led until one has been played on another suit, unless a player holds nothing else; some tables let trumps be led at any time.',
        'Some tables let the bidder call a card in their own hand: they then play alone against everyone, and nobody knows until that card is played.',
        'The bidder and partner need six more tricks than the number bid: seven for a bid of 1, all thirteen for 7. Make it and they score a point each; fall short and everyone else does. After the deals the table plays, the most points wins.',
        'With three players, before the bidding each player in turn may swap their whole hand for the face-down one, unseen; only one swap is allowed. Where the table chooses it, a hand worth under four points (ace 4, king 3, queen 2, jack 1, and 1 for each card past four in a suit) is thrown in and dealt again.',
      ],
      faq: [
        ['How Do You Find Your Partner in Singapore Bridge?', 'The winning bidder names a card they do not hold, and whoever holds it is their partner. Nobody is told: it only shows when that card is played, so until then watch how everyone plays.'],
        ['Can You Play Singapore Bridge With Three Players?', 'Yes. A fourth hand is dealt face down and left out, and before the bidding each player in turn may swap their hand for it, unseen, with only one swap allowed. If the card the bidder calls is in it, they play alone.'],
        ['What Is a Wash in Singapore Bridge?', 'Throwing in a weak hand to be dealt again. Where the host chooses it, any hand worth under four points (ace 4, king 3, queen 2, jack 1, and a point for each card past four in a suit) means a new deal.'],
      ],
      tips: [
        'Call the highest trump you do not hold, often the ace or king of your suit, so that your partner brings a sure winner in trumps.',
        'With three players, about one call in three lands in the face-down hand and leaves you alone, so bid a little lower than you would with four.',
        'A failed contract gives every other player a point, so bid what you can make with a partner’s help, not what you hope for.',
        'If you hold the called card, help the bidder quietly: win tricks for your side, and remember that your card gives you away as soon as it is played.',
        'Unless the table lets trumps be led at any time, they cannot be led until one has been played on another suit, so running out of a side suit is how trumps get going.',
      ],
    },
    {
      id: 'contract', path: 'liverpool-rummy', name: 'Liverpool Rummy', players: [3, 8],
      options: { contracts: 'liverpool' },
      pick: 'Start a new game of Contract Rummy: Liverpool (7 Deals) is the first choice under Contracts.',
      blurb: 'Seven Deals, Seven Contracts',
      about: 'Play Liverpool Rummy free online: seven deals, each with its own contract of sets and runs, buying discards, and Jokers. Against the computer or friends.',
      how: [
        'Liverpool Rummy is played in seven deals. Ten cards are dealt in each of the first three and twelve in the last four, from two packs and four Jokers (more packs for five or more players).',
        'Each deal has a contract your first lay-down must be: two sets; a set and a run; two runs; three sets; two sets and a run; a set and two runs; three runs. A set is three or more of a rank, any suits; a run four or more in order in one suit.',
        'On your turn take the top of the stock or the top discard, and end by discarding. Lay down exactly your contract, all in one turn, when you can; after that, lay off on any meld on the table. A Joker in a run can be won back by a player who is down and holds the card it stands for.',
        'If you draw from the stock, the discard you passed over is offered round the table: whoever buys it takes a penalty card from the stock too. Three buys each a deal, and none once you are down.',
        'In the seventh deal there is no discard to go out on: your three runs must take every card you hold, all at once. When someone goes out the others count their cards, aces and Jokers 15 and picture cards 10, and the lowest total after seven deals wins.',
      ],
      faq: [
        ['Why Is It Called Liverpool Rummy?', 'Nobody is quite sure. It is the American name for the classic contract rummy, played in seven deals with two packs and Jokers, and it has nothing particular to do with the city.'],
        ['What Is the Hardest Deal in Liverpool?', 'The last: three runs of four or more, using every card in your hand at once, with no discard. Twelve cards are dealt, so with the card you draw your runs must hold thirteen, unless you have bought.'],
        ['How Many Times Can You Buy in Liverpool?', 'Three times a deal here, each time taking a penalty card from the stock with the discard. Once your contract is down you can no longer buy.'],
      ],
      tips: [
        'In the early deals, go down quickly: a lone King in your hand when someone goes out costs 10, and an ace or a Joker 15.',
        'From the fifth deal on, runs matter most. Keep cards next to each other in a suit, and do not give away the cards your neighbours are collecting.',
        'For the last deal, think in long runs from the first card: there is no discard to rescue you.',
      ],
    },
    {
      id: 'contract', path: 'shanghai-rummy', name: 'Shanghai Rummy', players: [3, 8],
      options: { contracts: 'shanghai' },
      pick: 'Start a new game of Contract Rummy and choose Shanghai (10 Deals) under Contracts.',
      blurb: 'Ten Deals, Eleven Cards Each',
      about: 'Play Shanghai Rummy free online: ten deals of eleven cards, contracts up to a run of ten, buying, and Jokers. Against the computer or with friends, no account.',
      how: [
        'Shanghai Rummy is played in ten deals, eleven cards each every time, from two packs and four Jokers (more packs for five or more players). The ace is high only: Q K A is a run, A 2 3 4 is not.',
        'The first seven contracts are Liverpool’s: two sets; a set and a run; two runs; three sets; two sets and a run; a set and two runs; three runs. Then come a set and a run of ten, three sets and a run of five, and three runs of five.',
        'A set is three or more of a rank, a run four or more in order in one suit, and no meld may hold more than one Joker. Lay down exactly your contract in one turn, then lay off on any meld.',
        'The last three contracts need more cards than you are dealt, so buying matters: when a player draws from the stock, the others in turn may buy the discard they passed over, with a penalty card from the stock. Three buys each a deal, none once you are down.',
        'You may go out on your last card melded, laid off or discarded. The others count 5 for each card from 2 to 9, 10 for tens and picture cards, 15 for an ace and 50 for a Joker, and the lowest total after ten deals wins.',
      ],
      faq: [
        ['What Are the Ten Contracts in Shanghai Rummy?', 'Two sets; a set and a run; two runs; three sets; two sets and a run; a set and two runs; three runs; a set and a run of ten; three sets and a run of five; and three runs of five.'],
        ['How Many Cards Do You Get in Shanghai Rummy?', 'Eleven in every deal. The eighth to tenth contracts need more cards than that, so you will need to buy a discard or two to make them.'],
        ['Why Only One Joker in a Meld?', 'That is Shanghai’s rule as Pagat gives it: each set or run may hold one Joker at most, which makes the four Jokers in the pack go further round the table.'],
      ],
      tips: [
        'Save your buys for the last three deals, where the contracts are longer than your hand.',
        'With one Joker to a meld, a Joker is best kept for the run that is hardest to finish.',
        'Low cards count only 5 each, picture cards 10 and Jokers 50: throw Jokers into melds, never keep them to the end.',
      ],
    },
    {
      id: 'gin', path: 'oklahoma-gin', name: 'Oklahoma Gin', players: [2, 2],
      options: { oklahoma: true },
      pick: 'Start a new game of Gin Rummy and set Oklahoma to On.',
      blurb: 'Gin Rummy Where the Upcard Sets the Knock',
      about: 'Play Oklahoma Gin free online: the first upcard sets how low you must get to knock, and a spade doubles the hand. Against the computer or a friend, no account.',
      how: [
        'Oklahoma Gin is Gin Rummy with the knock set by the cards. Each player is dealt ten, and the card turned up to start the discard pile decides, for that hand, the most deadwood a player may knock with.',
        'A 7 turned up means you may knock with 7 or less; a picture card means 10, as in the ordinary game. An ace means nobody may knock at all: the hand is won by going gin.',
        'If the upcard is a spade, everything the hand scores is doubled, gin and undercut bonuses included.',
        'Everything else is Gin Rummy: draw from the stock or take the top discard, then discard; melds stay in your hand until someone knocks; the defender lays off on the knocker’s melds; gin scores 25 and the opponent’s deadwood, an undercut the difference and a bonus.',
        'The first to 100 wins, with 100 for the game and 25 for each hand won; a winner whose opponent scored nothing has their total doubled.',
      ],
      faq: [
        ['What Is Oklahoma Gin?', 'Gin Rummy in which the first upcard of each hand sets the knock: its value, with picture cards counting 10, is the most deadwood you may knock with. An ace upcard means gin only, and a spade doubles the hand.'],
        ['What Happens if the Upcard Is an Ace in Oklahoma Gin?', 'Nobody may knock that hand. The only way to end it is to go gin, with every card in a meld, or to reach the last two cards of the stock, which draws the hand.'],
        ['Does a Spade Upcard Double Everything?', 'Everything that hand scores: the difference in deadwood and any gin or undercut bonus. The game and box bonuses at the end are not doubled by it.'],
      ],
      tips: [
        'Look at the upcard before anything else. With a 2 or 3 turned up, plan to go gin; with a picture card, knock as early as the ordinary game.',
        'A spade upcard doubles the stakes both ways: a low knock is worth more, and so is being undercut.',
        'With a low knock limit, low cards are worth keeping as deadwood and high cards worth shedding even sooner.',
        'Under an ace nobody can knock, so the hand runs long: hold cards that make melds two ways, and watch the discards closely.',
      ],
    },
    {
      id: 'solitaire', path: 'solitaire-race', name: 'Solitaire Race', players: [2, 4],
      title: 'Solitaire Race: Klondike Against Friends',
      options: { players: 2 },
      pick: 'Start a new game of Solitaire and set Players to 2, 3 or 4: play the computer, or host a table and send friends the link.',
      blurb: 'Klondike Against Friends, Everyone on the Same Deal',
      about: 'Race friends or the computer at Klondike Solitaire, everyone dealt the same cards. Free online, no download and no sign-up: send a link and go.',
      how: [
        'Two to four players are dealt exactly the same Klondike deal, and each plays their own copy of it at the same time. Nobody waits for a turn.',
        'The rules are Klondike’s: build the four foundations up by suit from Ace to King, and the seven columns down in alternating colours. Only a King, or a run starting with one, fills an empty column.',
        'The bars along the top show how many cards each player has home, so you can see who is ahead as you play.',
        'The first to get all 52 cards home wins. If nobody does, the most cards home wins once everyone else has stopped; level on cards, whoever got there first.',
        'Everyone has the same cards, so the race is decided by how well and how fast you play, not by the deal. The host chooses draw one or draw three from the stock, and how many times through it.',
      ],
      faq: [
        ['Does Everyone Get the Same Cards in Solitaire Race?', 'Yes. Every player is dealt exactly the same Klondike deal and plays their own copy of it, so nobody can blame the cards.'],
        ['What Happens If Nobody Gets All 52 Cards Home?', 'The player with the most cards home wins, once everyone else has stopped. Level on cards, whoever got that many home first wins.'],
        ['Can I Race the Computer?', 'Yes. Start a race on your own and the computer takes the other seats, or host a table and let it fill only the seats your friends leave empty.'],
      ],
      tips: [
        'Get cards home as soon as they can go. The bars count only cards on the foundations, and on a tie whoever got there first wins.',
        'Once every card is face up and the stock is used up, tap Finish: the rest go home at once.',
        'Do not give up on a deal that has stalled. If nobody gets all 52 home, the most cards home wins, and the others may be stuck too.',
        'Bring a card back down off the foundations only if it opens up the game: it lowers your count on the bars and can cost you a tie.',
        'A hasty move that buries a card costs more than a second spent looking. Everyone has the same deal, so the cleaner game usually wins.',
      ],
    },
    {
      id: 'solitaire', path: 'daily-solitaire', name: 'Daily Solitaire', players: [1, 1],
      // Solitaire's tips, but for the one about Draw Three: the daily deal is always draw one.
      tips: GAMES.find((g) => g.id === 'solitaire').tips.filter((t) => !/Draw Three/.test(t)),
      title: 'Daily Solitaire: a New Deal Every Day, Free',
      pick: 'Choose Play Today’s Solitaire on the Solitaire page.',
      blurb: 'One Klondike Deal a Day, the Same for Everyone',
      about: 'Play the Daily Solitaire free online: one Klondike deal a day, the same for everyone and one that can be won, with a board of the day’s fastest times.',
      how: [
        'Every day there is one new Klondike deal, the same cards for everyone, picked so that it can be won. The new deal arrives at midnight where you are.',
        'Build the four foundations up by suit from Ace to King, and the seven columns down in alternating colours. The daily deal is always played the same way: draw one, a card at a time from the stock, going through it as often as you like.',
        'Your time is how long you take to get every card home. Give a name and your best time of the day goes on the board of the day’s fastest, for everyone to see.',
        'Missed a day? Earlier deals can be played again from the list of previous days: timed, but off that day’s board.',
      ],
      faq: [
        ['Can Every Daily Solitaire Be Won?', 'Yes. Each day’s deal is picked from deals that can be won, so there is always a way to get all 52 cards home.'],
        ['When Does the Daily Solitaire Change?', 'At midnight where you are. Everyone gets the same deal on the same date.'],
        ['Can I Play an Earlier Day’s Solitaire?', 'Yes, from the list of previous days on the Solitaire page. You are timed as usual, but your time does not go on that day’s board.'],
      ],
    },
    {
      id: 'blackjack', path: 'pontoon', name: 'Pontoon', players: [1, 5],
      options: { style: 'pontoon', decks: 1 },
      pick: 'Start a new game of Blackjack and choose Pontoon under Rules; a new Pontoon game is dealt from one deck, as at home.',
      blurb: 'British Twenty-One: Twist, Stick or Buy',
      cards: ['2C', '3H', '4S', '5D', '6C'], // a five card trick
      about: 'Play Pontoon free online, the British game of twenty-one: twist, stick or buy against a banker who wins ties. Alone or with friends, no sign-up.',
      how: [
        'Pontoon is the British form of twenty-one. Everyone plays their own hand against the banker, here always the computer. Get nearer to 21 than the banker without going over: picture cards count 10, an Ace 1 or 11.',
        'Place a bet, and two cards are dealt to each player and to the banker, whose cards both stay face down until everyone has played. An Ace with a 10 or a picture card is a pontoon, the best hand there is. If the banker has one, it is shown at once and takes every bet.',
        'On your turn, Twist takes a card. Buy takes a card and adds your first bet to the stake again, and can be done until you first twist; a fifth card that cannot take you over 21 can only be twisted. Stick keeps what you have, but only on 15 or more. Over 21 is bust, and the bet is lost at once.',
        'Two cards of the same rank can be split into two hands, with a bet on each, and split again up to four hands. A King and a Queen are not a pair.',
        'Five cards without going over 21 make a five card trick, which beats everything but a pontoon. A pontoon or a five card trick is paid 2 to 1, any other winning hand at evens.',
        'When everyone has played, the banker turns both cards over and draws to 17. The banker wins ties: to win, a hand must beat the banker’s total. After the last hand, whoever is furthest ahead of what they were staked wins.',
      ],
      faq: [
        ['What Is the Difference Between Pontoon and Blackjack?', 'In Pontoon both the banker’s cards are face down, the banker wins ties, you may stick only on 15 or more, and you buy cards rather than double. A pontoon and a five card trick pay 2 to 1. In Blackjack one of the dealer’s cards is on show, a tie gets your bet back, and a blackjack pays 3 to 2.'],
        ['What Do Twist, Stick and Buy Mean?', 'Twist is to take another card, as hit is in Blackjack, and stick is to stand. To buy is to take a card and raise your stake for it, by your first bet each time here.'],
        ['What Beats a Five Card Trick?', 'Only a pontoon. A five card trick beats a 21 made with three or four cards, and wins whatever the banker makes unless the banker has a pontoon.'],
        ['Can You Stick on 14 in Pontoon?', 'No. Below 15 you must twist or buy until your hand reaches 15 or more, or goes bust.'],
        ['Does the Bank Change Hands?', 'At home the bank often passes to a player who makes a pontoon. Here the computer is always the banker, so everyone plays against the same house all game.'],
      ],
      tips: [
        'Stick on 15 or more, and twist a soft hand (one with an Ace counted as 11) until it makes 19 or more.',
        'Buy on 9, 10 or 11, and on an Ace with a 5 or less. Many cards make a good hand of it, and unlike a double in Blackjack you can still take more cards after.',
        'Split Aces, 9s and 8s. Keep 10s, 5s and 4s together.',
        'With four cards, twist on 17 or less: a five card trick pays 2 to 1, which is worth the risk of going bust.',
        'The banker wins ties, so a hand that only matches the banker loses. A 17 or 18 is less safe than it looks.',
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
      faq: [
        ['How Many Cards Do You Use in Omaha?', 'Exactly two of your own four, and exactly three of the five on the board. If the board shows four spades, you need two spades of your own for a flush, not one.'],
        ['What Does Pot-Limit Mean?', 'A bet or raise can be no bigger than the pot. To raise the most you can, count your call into the pot first, then raise by the whole of it.'],
        ['Why Are Omaha Hands So Strong?', 'Four cards of your own make six different pairs to combine with the board, so someone usually holds a strong hand. Two pair or one high pair wins far less often than in Hold’em.'],
      ],
      tips: [
        'Start with four cards that work together: pairs, cards close in rank, and two of each of two suits. A hand with one card that fits nothing is weaker than it looks.',
        'Aim for the best possible hand. With so many combinations about, the second-best flush or straight often loses.',
        'Be wary when the board pairs: a full house is then possible, and in Omaha someone often has it.',
        'Straight draws that use all four of your cards can have far more ways to come good than a straight draw in Hold’em, and are worth playing strongly.',
        'Bets grow with the pot. Keep the pot small with a middling hand, and build it early with a strong one.',
      ],
    },
    {
      id: 'poker', path: '5-card-omaha', name: '5-Card Omaha', aka: ['5-Card PLO', 'PLO5'], players: [2, 8],
      options: { style: 'omaha5' },
      pick: 'Start a new game of Poker and choose 5-Card Omaha under Rules.',
      blurb: 'Five Hole Cards, Use Exactly Two, Pot-Limit',
      about: 'Play 5-Card Omaha (5-Card PLO) free online with friends or against the computer: five hole cards, exactly two used, pot-limit. No download, no sign-up.',
      how: [
        'Each player is dealt five cards of their own, face down, and five shared cards come face up in the middle: three on the flop, then the turn, then the river.',
        'Your hand is exactly two of your own five cards and exactly three of the shared ones, as in Pot-Limit Omaha. Five spades in your hand and one on the board is no flush; two of them with three on the board is.',
        'There are blinds and four rounds of betting, and a bet or raise can be no bigger than the pot: call, then raise by at most what is in the middle.',
        'The best hand still in at the end takes the pot. A player who runs out of chips is out, and the last one with chips wins, unless the table plays Buy Back In.',
      ],
      faq: [
        ['How Is 5-Card Omaha Different From Pot-Limit Omaha?', 'Only in the fifth card. You still use exactly two of your own cards and three from the board, but five cards make ten pairs to choose from instead of six, so hands run stronger.'],
        ['How Many Players Can Play 5-Card Omaha?', 'Two to eight. Five cards each for eight players and the board still leave enough of the deck to deal from.'],
        ['What Wins Most Often in 5-Card Omaha?', 'Straights, flushes and full houses. With ten pairs to choose from, a hand needs to be near the best possible on the board to be safe.'],
      ],
      tips: [
        'Look for five cards that all work together: double-suited hands with connected ranks are the strongest. One card that fits nothing costs more than in four-card Omaha, because everyone else has more ways to beat you.',
        'Value draws to the best possible hand above the rest. With so many cards out, the second-best flush or the low end of a straight loses often.',
        'Two pair and sets are weaker than they look on a board with a flush or straight possible.',
        'Bets grow with the pot. Keep it small with a middling hand, and build it with the best possible hand or a big draw to it.',
      ],
    },
    {
      id: 'poker', path: '6-card-omaha', name: '6-Card Omaha', aka: ['6-Card PLO', 'PLO6'], players: [2, 7],
      options: { style: 'omaha6' },
      pick: 'Start a new game of Poker and choose 6-Card Omaha under Rules.',
      blurb: 'Six Hole Cards, Use Exactly Two, Pot-Limit',
      about: 'Play 6-Card Omaha (6-Card PLO) free online with friends or against the computer: six hole cards, exactly two used, pot-limit. No download, no sign-up.',
      how: [
        'Each player is dealt six cards of their own, face down, and five shared cards come face up in the middle: three on the flop, then the turn, then the river.',
        'Your hand is exactly two of your own six cards and exactly three of the shared ones, as in every Omaha game. Holding four of a suit does not help you more than holding two.',
        'There are blinds and four rounds of betting, and a bet or raise can be no bigger than the pot: call, then raise by at most what is in the middle.',
        'With six cards each the deck goes round seven players at most. The best hand still in at the end takes the pot.',
      ],
      faq: [
        ['How Many Players Can Play 6-Card Omaha?', 'Two to seven. Six cards each for seven players, with the board, uses all but a few of the 52.'],
        ['How Many Cards Do You Use in 6-Card Omaha?', 'Exactly two of your own six and exactly three of the five on the board, the same as in four-card Omaha. The extra cards give you fifteen pairs to choose from.'],
        ['Is 6-Card Omaha a Game of Draws?', 'Very much so. Most hands that see the flop have a draw to something, and the best possible hand wins far more often than in any other kind of poker here.'],
      ],
      tips: [
        'Play for the best possible hand. With fifteen pairs in every player’s hand, a straight or flush that is not the best one is often beaten.',
        'Hands with many cards close in rank make big straight draws, with twenty or more cards to hit. These are worth playing strongly.',
        'A pair of aces alone is worth little. It wins only when the rest of the hand works with it.',
        'Everyone holds more, so fold more readily to a big bet on a board that has paired or shows three of a suit.',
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
      faq: [
        ['Does a Flush Beat a Full House in Short-Deck?', 'Yes. With only nine cards of each suit, a flush is harder to make than a full house, so here it ranks above one.'],
        ['Does Three of a Kind Beat a Straight in Short-Deck?', 'Not here: a straight still beats three of a kind, as in Hold’em. Some card rooms play them the other way round.'],
        ['What Is the Lowest Straight in Short-Deck?', 'A-6-7-8-9. With the twos to fives gone, the Ace plays low below the 6, as well as high above the King.'],
      ],
      tips: [
        'Flush draws are weaker than in Hold’em. With nine cards to a suit, four to a flush after the flop leaves only five cards to hit.',
        'Straight draws are stronger. An open-ended draw still has eight cards to hit, in a much smaller deck.',
        'Everyone pays an ante every hand, so there is money in the pot from the start: play more hands than in Hold’em, and do not fold too readily to a small raise.',
        'Starting hands are closer in strength than in Hold’em, so a big pair before the flop is less of a favourite against two connected cards.',
        'Remember that a straight beats three of a kind here, and a flush beats a full house.',
      ],
    },
    {
      id: 'tripoley', path: 'rummoli', name: 'Rummoli', players: [3, 7],
      options: { layout: 'rummoli' },
      pick: 'Start a new game of Tripoley and choose Rummoli under Layout.',
      blurb: 'Tripoley’s Canadian Cousin, With Paying Cards in Every Suit',
      about: 'Play Rummoli free online, the Canadian game of Tripoley: chips on the board, a round of poker and a rummy run-out each deal. With friends or the computer.',
      how: [
        'Rummoli is the Canadian way of playing Tripoley, with its own board. Every deal, each player puts a chip on each of its nine places, and the whole deck is dealt, with one spare hand nobody plays that the dealer may swap for, unseen.',
        'The board’s cards: the 10♠, the J♦, the Q♣, the K♥, the A♠, the A♦ and K♦ together, and the 7, 8 and 9 of one suit. Boards differ from family to family; these are the ones most often printed. Whoever plays a paying card in the rummy takes its place (both cards, or all three, for the last two), and a place nobody takes stays and grows.',
        'Then one round of poker on the best five cards in each hand, for the Poker Pot and the bets.',
        'Then the rummy: the poker winner starts a suit with their lowest card of it, and whoever holds the next card up plays it, until the run stops. The last to play starts again. First out of cards takes the Rummoli Pot in the middle of the board, and a chip from each player for every card they still hold.',
        'After the last deal, anything left on the board is shared out, or, where the table chooses, played for with one last poker hand, five cards each from a fresh deck. Most chips wins.',
      ],
      faq: [
        ['What Cards Pay on a Rummoli Board?', 'Here, as on most boards: the 10♠, J♦, Q♣, K♥ and A♠, the A♦ and K♦ together, and the 7, 8 and 9 of one suit, with the Poker Pot and the Rummoli Pot in the middle. A host can move the sequence to the 8, 9 and 10, or the 6, 7 and 8.'],
        ['Is Rummoli the Same as Tripoley?', 'Nearly. Both have a board of paying cards, a round of poker and a rummy run-out each deal. Tripoley’s board pays the top hearts; Rummoli’s pays cards from every suit.'],
        ['What Is the Rummoli Pot?', 'The place in the middle of the board. It goes to the first player out of cards in the rummy, and if nobody can go out, it stays and grows for the next deal.'],
      ],
      tips: [
        'As dealer, keep a hand that holds paying cards or a strong poker hand, and swap a dull one.',
        'A paying card earns nothing until it is played in the rummy, so when you lead, start the suit whose run climbs into your own paying cards.',
        'The A♦ and K♦ pay only together: holding both is worth leading diamonds for.',
        'Winning the poker wins you the first lead in the rummy, and an ace always stops a run, so aces are your way back to the lead.',
      ],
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
      lead: 'Solitaire, Daily Deals and Every Game Against the Computer',
      about: 'Free card games to play on your own: Klondike Solitaire, a new deal every day, 52 Pickup against the clock, Blackjack, and any game against the computer.',
      intro: 'Every game here can be played on your own: the computer takes the other seats, plays at once and never minds waiting. A few are made for one player, with nobody else at the table at all, and two have a new deal every day, the same for everyone, with a board of the day’s fastest.',
      games: [
        ['solitaire', 'Klondike, the game most people simply call Solitaire, or Patience. Draw one or draw three, as many times through the stock as you like, with Undo, and the table says when there are no more moves.'],
        ['daily-solitaire', 'One Klondike deal a day, the same for everyone and always one that can be won. Give a name and your best time goes on the board of the day’s fastest.'],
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
        ['kalooki', 'Rummy’s bigger cousin: two packs, two Jokers, thirteen cards each, and 40 points of melds before you can lay anything down. With two, every card you throw away is one your opponent may take.'],
        ['shed', 'Shithead for two: three face-down cards, three face-up and a hand of three each, and a race to be rid of them. With only two of you, every card you play is the one the other has to beat.'],
        ['poker', 'Heads-up Texas Hold’em, Pot-Limit Omaha or Short-Deck: one opponent, a blind from each of you every hand, and nowhere to hide. Play far more hands than you would at a full table.'],
        ['solitaire-race', 'Both dealt the same Klondike deal and playing it side by side, at the same time. The bars show who has more cards home, and nobody can blame the cards.'],
        ['52-pickup', 'The deck is thrown across the table and you both grab at once. Whoever picks up more wins, and where cards score their value, a King is worth thirteen Aces.'],
        ['blackjack', 'Two seats against the dealer. You are not playing each other, but you will both see who leaves with more chips.'],
        ['hearts', 'Hearts is for three or four, but two of you can play with the computer in the empty seats, passing, ducking and hunting the Q♠ together.'],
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
        ['kalooki', 'Thirteen cards each from two packs and two Jokers. With three, watch what the others pick up from the discards: it tells you what they are collecting.'],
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
        ['kalooki', 'Thirteen cards each from two packs and two Jokers, a first meld of 40, and the cards left in your hand when someone goes out count against you.'],
        ['contract-rummy', 'Liverpool as it is usually played, by four: two packs and four Jokers, seven deals each with its own contract, and plenty of buying whenever someone passes over a discard.'],
        ['poker', 'Four-handed Hold’em, Omaha or Short-Deck: enough players for a good pot, few enough that you play plenty of hands.'],
        ['solitaire-race', 'Four players on the same Klondike deal at once, the most that can race. First to get all 52 cards home wins.'],
      ],
    },
    {
      path: 'card-games-for-groups', count: 5, name: 'Card Games for Groups',
      title: 'Card Games for Groups of Five to Eight, Free',
      lead: 'Five, Six, Seven or Eight Players at One Table',
      about: 'Free card games for groups of five to eight online: Texas Hold’em for up to eight, Tripoley for seven, Rummy and 52 Pickup for six. Send one link and play.',
      intro: 'Most card games stop at four. These go further, so a whole group can sit at one table: send everyone the same link, and the computer fills any seat left empty.',
      games: [
        ['poker', 'Up to eight at one table, at Texas Hold’em, Pot-Limit Omaha or Short-Deck. The blinds can double as the game goes on, so it ends in an evening.'],
        ['tripoley', 'Three to seven players, and the more there are, the bigger the stakes: everyone puts a chip on each of the nine every deal, and what nobody takes stays for the next.'],
        ['rummy', 'Up to eight, with six cards each at five or more; seven or eight play with two decks shuffled together. Melds go down on the table, and anyone can add to them.'],
        ['rummy-500', 'Up to eight, seven cards each, with two decks shuffled together for five or more. The discard pile grows long, and taking from deep in it can win a hand.'],
        ['52-pickup', 'Up to six grabbing at the same deck at once. Loud, quick and over in seconds, then thrown again.'],
        ['shed', 'Up to eight, each with three cards in hand, three face up and three face down; six or more play with two decks shuffled together. The last one left holding cards is the Shed.'],
        ['hearts', 'Five-handed Hearts: the 2♦ and the 2♣ come out so the deck divides by five, everyone has ten cards, and the 3♣ leads. Cards are passed one or two places to the left or the right, and the Q♠ still counts 13.'],
        ['kalooki', 'Up to five, thirteen cards each from two packs and two Jokers: 106 cards in all, so there are enough to go round.'],
        ['contract-rummy', 'Up to eight at Liverpool, Shanghai or Jamaican Kalooki: three packs for five or six, four for seven or eight, so the stock lasts. Every discard passed over goes round the whole table to be bought.'],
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
  // "3 to 7 Players", "1 to 4 Players", "1 Player"
  const players = (g) => (g.players[0] === g.players[1] ? `${g.players[0]} Player${g.players[0] === 1 ? '' : 's'}` : `${g.players[0]} to ${g.players[1]} Players`);
  // A page's title, without the site's name: "Play Tripoley Online, Free".
  const title = (g) => g.title || `Play ${g.name} Online, Free`;

  // The other names a game goes by, as people search for them: "Also Known As Shithead, Palace and Karma".
  const names = (g) => [].concat(g.aka || []);
  const akaText = (g) => { const n = names(g); return n.length ? 'Also Known As ' + (n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' : '') + n[n.length - 1] : ''; };

  return { GAMES, VARIANTS, HUBS, FRIENDS, byId, byPath, variantsOf, hubByPath, hubsOf, players, title, names, akaText };
});
