class PokerGame {
            constructor() {
                this.deck = [];
                this.players = [
                    { name: 'Вы', chips: 1000, cards: [], bet: 0, folded: false, isHuman: true },
                    { name: 'Бот 1', chips: 1000, cards: [], bet: 0, folded: false, isHuman: false },
                    { name: 'Бот 2', chips: 1000, cards: [], bet: 0, folded: false, isHuman: false }
                ];
                this.communityCards = [];
                this.pot = 0;
                this.currentBet = 0;
                this.currentPlayerIndex = 0;
                this.dealerIndex = 0;
                this.stage = 'preflop'; // preflop, flop, turn, river, showdown
                this.smallBlind = 5;
                this.bigBlind = 10;
                this.gameActive = false;
                
                this.suits = ['♠', '♥', '♦', '♣'];
                this.values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
                
                this.render();
            }

            createDeck() {
                this.deck = [];
                for (let suit of this.suits) {
                    for (let value of this.values) {
                        this.deck.push({ suit, value });
                    }
                }
                this.shuffle();
            }

            shuffle() {
                for (let i = this.deck.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
                }
            }

            dealCard() {
                return this.deck.pop();
            }

            newHand() {
                // Проверка на достаточность фишек
                const activePlayers = this.players.filter(p => p.chips >= this.bigBlind);
                if (activePlayers.length < 2) {
                    this.showMessage('Игра окончена! Недостаточно игроков с фишками.');
                    return;
                }

                this.createDeck();
                this.communityCards = [];
                this.pot = 0;
                this.currentBet = 0;
                this.stage = 'preflop';
                
                // Сброс игроков
                this.players.forEach(player => {
                    player.cards = [];
                    player.bet = 0;
                    player.folded = player.chips < this.bigBlind;
                    player.lastAction = '';
                    player.handRank = null;
                });

                // Раздача карт
                for (let i = 0; i < 2; i++) {
                    this.players.forEach(player => {
                        if (!player.folded) {
                            player.cards.push(this.dealCard());
                        }
                    });
                }

                // Блайнды
                this.dealerIndex = (this.dealerIndex + 1) % this.players.length;
                let sbIndex = (this.dealerIndex + 1) % this.players.length;
                let bbIndex = (this.dealerIndex + 2) % this.players.length;

                // Пропуск игроков без фишек
                while (this.players[sbIndex].folded) {
                    sbIndex = (sbIndex + 1) % this.players.length;
                }
                while (this.players[bbIndex].folded) {
                    bbIndex = (bbIndex + 1) % this.players.length;
                }

                this.placeBet(sbIndex, this.smallBlind);
                this.placeBet(bbIndex, this.bigBlind);
                this.currentBet = this.bigBlind;

                this.currentPlayerIndex = (bbIndex + 1) % this.players.length;
                while (this.players[this.currentPlayerIndex].folded) {
                    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
                }

                this.gameActive = true;
                this.showMessage('Префлоп. Ваш ход.');
                this.render();
                this.updateControls();
                
                if (!this.players[this.currentPlayerIndex].isHuman) {
                    setTimeout(() => this.botAction(), 1000);
                }
            }

            placeBet(playerIndex, amount) {
                const player = this.players[playerIndex];
                const actualBet = Math.min(amount, player.chips);
                player.chips -= actualBet;
                player.bet += actualBet;
                this.pot += actualBet;
                player.lastAction = `Ставка ${actualBet}`;
            }

            playerFold() {
                if (!this.gameActive) return;
                this.players[this.currentPlayerIndex].folded = true;
                this.players[this.currentPlayerIndex].lastAction = 'Фолд';
                this.nextPlayer();
            }

            playerCall() {
                if (!this.gameActive) return;
                const player = this.players[this.currentPlayerIndex];
                const callAmount = this.currentBet - player.bet;
                const actualCall = Math.min(callAmount, player.chips);
                
                if (actualCall > 0) {
                    this.placeBet(this.currentPlayerIndex, actualCall);
                    player.lastAction = actualCall === callAmount ? 'Колл' : 'Олл-ин';
                } else {
                    player.lastAction = 'Чек';
                }
                
                this.nextPlayer();
            }

            playerRaise() {
                if (!this.gameActive) return;
                const player = this.players[this.currentPlayerIndex];
                const slider = document.getElementById('betSlider');
                const raiseAmount = parseInt(slider.value);
                const totalBet = this.currentBet + raiseAmount;
                const callAmount = this.currentBet - player.bet;
                const totalAmount = callAmount + raiseAmount;
                
                if (totalAmount >= player.chips) {
                    this.placeBet(this.currentPlayerIndex, player.chips);
                    player.lastAction = 'Олл-ин';
                } else {
                    this.placeBet(this.currentPlayerIndex, totalAmount);
                    this.currentBet = totalBet;
                    player.lastAction = `Рейз до ${totalBet}`;
                }
                
                this.nextPlayer();
            }

            nextPlayer() {
                this.render();
                
                const activePlayers = this.players.filter(p => !p.folded);
                
                if (activePlayers.length === 1) {
                    this.endHand();
                    return;
                }

                let startIndex = this.currentPlayerIndex;
                do {
                    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
                    
                    if (this.currentPlayerIndex === startIndex) {
                        this.nextStage();
                        return;
                    }
                } while (this.players[this.currentPlayerIndex].folded);

                const currentPlayer = this.players[this.currentPlayerIndex];
                
                // Проверка, все ли сделали ставки
                const allBetsEqual = activePlayers.every(p => p.bet === this.currentBet || p.chips === 0);
                
                if (allBetsEqual) {
                    this.nextStage();
                    return;
                }

                this.updateControls();
                
                if (!currentPlayer.isHuman) {
                    setTimeout(() => this.botAction(), 1000);
                } else {
                    this.showMessage('Ваш ход');
                }
            }

            nextStage() {
                // Сброс ставок
                this.players.forEach(p => p.bet = 0);
                this.currentBet = 0;

                if (this.stage === 'preflop') {
                    this.stage = 'flop';
                    for (let i = 0; i < 3; i++) {
                        this.communityCards.push(this.dealCard());
                    }
                    this.showMessage('Флоп');
                } else if (this.stage === 'flop') {
                    this.stage = 'turn';
                    this.communityCards.push(this.dealCard());
                    this.showMessage('Терн');
                } else if (this.stage === 'turn') {
                    this.stage = 'river';
                    this.communityCards.push(this.dealCard());
                    this.showMessage('Ривер');
                } else if (this.stage === 'river') {
                    this.endHand();
                    return;
                }

                // Начинаем с первого активного игрока после дилера
                this.currentPlayerIndex = (this.dealerIndex + 1) % this.players.length;
                while (this.players[this.currentPlayerIndex].folded) {
                    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
                }

                this.render();
                this.updateControls();

                if (!this.players[this.currentPlayerIndex].isHuman) {
                    setTimeout(() => this.botAction(), 1000);
                }
            }

            botAction() {
                if (!this.gameActive) return;
                
                const bot = this.players[this.currentPlayerIndex];
                const callAmount = this.currentBet - bot.bet;
                
                // Простая логика бота
                const hand = this.evaluateHand(bot.cards, this.communityCards);
                const random = Math.random();
                
                if (hand.rank >= 7 || random < 0.7) { // Хорошая рука или повезло
                    if (callAmount === 0) {
                        // Чек или рейз
                        if (random < 0.3 && bot.chips >= 20) {
                            const raiseAmount = Math.min(20, bot.chips - callAmount);
                            this.placeBet(this.currentPlayerIndex, callAmount + raiseAmount);
                            this.currentBet += raiseAmount;
                            bot.lastAction = `Рейз до ${this.currentBet}`;
                        } else {
                            bot.lastAction = 'Чек';
                        }
                    } else {
                        // Колл или рейз
                        if (random < 0.2 && bot.chips >= callAmount + 20) {
                            this.placeBet(this.currentPlayerIndex, callAmount + 20);
                            this.currentBet += 20;
                            bot.lastAction = `Рейз до ${this.currentBet}`;
                        } else {
                            this.placeBet(this.currentPlayerIndex, Math.min(callAmount, bot.chips));
                            bot.lastAction = callAmount <= bot.chips ? 'Колл' : 'Олл-ин';
                        }
                    }
                } else {
                    if (callAmount === 0) {
                        bot.lastAction = 'Чек';
                    } else {
                        bot.folded = true;
                        bot.lastAction = 'Фолд';
                    }
                }
                
                this.nextPlayer();
            }

            endHand() {
                this.gameActive = false;
                const activePlayers = this.players.filter(p => !p.folded);
                
                if (activePlayers.length === 1) {
                    const winner = activePlayers[0];
                    winner.chips += this.pot;
                    this.showMessage(`${winner.name} выиграл ${this.pot} фишек!`);
                    winner.isWinner = true;
                } else {
                    // Определение победителя
                    activePlayers.forEach(player => {
                        player.handRank = this.evaluateHand(player.cards, this.communityCards);
                    });
                    
                    activePlayers.sort((a, b) => this.compareHands(b.handRank, a.handRank));
                    
                    const winners = [activePlayers[0]];
                    for (let i = 1; i < activePlayers.length; i++) {
                        if (this.compareHands(activePlayers[i].handRank, winners[0].handRank) === 0) {
                            winners.push(activePlayers[i]);
                        }
                    }
                    
                    const winAmount = Math.floor(this.pot / winners.length);
                    winners.forEach(winner => {
                        winner.chips += winAmount;
                        winner.isWinner = true;
                    });
                    
                    if (winners.length === 1) {
                        this.showMessage(`${winners[0].name} выиграл ${this.pot} фишек с ${winners[0].handRank.name}!`);
                    } else {
                        this.showMessage(`Ничья! ${winners.map(w => w.name).join(', ')} делят банк.`);
                    }
                }
                
                this.render();
                document.getElementById('foldBtn').disabled = true;
                document.getElementById('callBtn').disabled = true;
                document.getElementById('raiseBtn').disabled = true;
                document.getElementById('betSlider').disabled = true;
            }

            evaluateHand(playerCards, communityCards) {
                const allCards = [...playerCards, ...communityCards];
                const combinations = this.getCombinations(allCards, 5);
                
                let bestHand = { rank: 0, name: 'Старшая карта', cards: [] };
                
                for (let combo of combinations) {
                    const hand = this.rankHand(combo);
                    if (hand.rank > bestHand.rank || 
                        (hand.rank === bestHand.rank && this.compareCards(hand.cards, bestHand.cards) > 0)) {
                        bestHand = hand;
                    }
                }
                
                return bestHand;
            }

            getCombinations(arr, k) {
                if (k === 1) return arr.map(el => [el]);
                const combos = [];
                for (let i = 0; i <= arr.length - k; i++) {
                    const head = arr[i];
                    const tailCombos = this.getCombinations(arr.slice(i + 1), k - 1);
                    tailCombos.forEach(combo => combos.push([head, ...combo]));
                }
                return combos;
            }

            rankHand(cards) {
                const values = cards.map(c => this.values.indexOf(c.value));
                const suits = cards.map(c => c.suit);
                const valueCounts = {};
                
                values.forEach(v => valueCounts[v] = (valueCounts[v] || 0) + 1);
                const counts = Object.values(valueCounts).sort((a, b) => b - a);
                const uniqueValues = Object.keys(valueCounts).map(Number).sort((a, b) => b - a);
                
                const isFlush = suits.every(s => s === suits[0]);
                const sortedValues = [...values].sort((a, b) => a - b);
                const isStraight = sortedValues.every((v, i) => i === 0 || v === sortedValues[i-1] + 1) ||
                                   (sortedValues[0] === 0 && sortedValues[1] === 9 && sortedValues[2] === 10 && 
                                    sortedValues[3] === 11 && sortedValues[4] === 12); // A-10-J-Q-K
                
                if (isFlush && isStraight && uniqueValues[0] === 12) {
                    return { rank: 10, name: 'Роял-флеш', cards: uniqueValues };
                }
                if (isFlush && isStraight) {
                    return { rank: 9, name: 'Стрит-флеш', cards: uniqueValues };
                }
                if (counts[0] === 4) {
                    return { rank: 8, name: 'Каре', cards: uniqueValues };
                }
                if (counts[0] === 3 && counts[1] === 2) {
                    return { rank: 7, name: 'Фулл-хаус', cards: uniqueValues };
                }
                if (isFlush) {
                    return { rank: 6, name: 'Флеш', cards: uniqueValues };
                }
                if (isStraight) {
                    return { rank: 5, name: 'Стрит', cards: uniqueValues };
                }
                if (counts[0] === 3) {
                    return { rank: 4, name: 'Тройка', cards: uniqueValues };
                }
                if (counts[0] === 2 && counts[1] === 2) {
                    return { rank: 3, name: 'Две пары', cards: uniqueValues };
                }
                if (counts[0] === 2) {
                    return { rank: 2, name: 'Пара', cards: uniqueValues };
                }
                return { rank: 1, name: 'Старшая карта', cards: uniqueValues };
            }

            compareHands(hand1, hand2) {
                if (hand1.rank !== hand2.rank) return hand1.rank - hand2.rank;
                return this.compareCards(hand1.cards, hand2.cards);
            }

            compareCards(cards1, cards2) {
                for (let i = 0; i < Math.min(cards1.length, cards2.length); i++) {
                    if (cards1[i] !== cards2[i]) return cards1[i] - cards2[i];
                }
                return 0;
            }

            showMessage(msg) {
                document.getElementById('gameMessage').textContent = msg;
            }

            updateControls() {
                const isHumanTurn = this.gameActive && this.players[this.currentPlayerIndex].isHuman;
                const player = this.players[0];
                const callAmount = this.currentBet - player.bet;
                
                document.getElementById('foldBtn').disabled = !isHumanTurn;
                document.getElementById('callBtn').disabled = !isHumanTurn;
                document.getElementById('callBtn').textContent = callAmount > 0 ? `Колл (${callAmount})` : 'Чек';
                
                const maxRaise = Math.min(100, player.chips - callAmount);
                document.getElementById('raiseBtn').disabled = !isHumanTurn || maxRaise <= 0;
                document.getElementById('betSlider').disabled = !isHumanTurn || maxRaise <= 0;
                document.getElementById('betSlider').max = maxRaise;
                document.getElementById('betSlider').value = Math.min(20, maxRaise);
                document.getElementById('betAmount').textContent = document.getElementById('betSlider').value;
            }

            render() {
                // Рендер банка
                document.getElementById('potAmount').textContent = this.pot;
                
                // Рендер общих карт
                const communityDiv = document.getElementById('communityCards');
                communityDiv.innerHTML = this.communityCards.map(card => this.renderCard(card)).join('');
                
                // Рендер игроков
                const playersDiv = document.getElementById('players');
                playersDiv.innerHTML = this.players.map((player, index) => {
                    const isActive = this.gameActive && index === this.currentPlayerIndex;
                    const classes = ['player'];
                    if (isActive) classes.push('active');
                    if (player.folded) classes.push('folded');
                    if (player.isWinner) classes.push('winner');
                    
                    return `
                        <div class="${classes.join(' ')}">
                            <div class="player-info">
                                <div class="player-name">${player.name}${index === this.dealerIndex ? ' (D)' : ''}</div>
                                <div class="player-chips">${player.chips} фишек</div>
                            </div>
                            <div class="player-cards">
                                ${player.cards.map(card => 
                                    player.isHuman || !this.gameActive ? this.renderCard(card) : this.renderCardBack()
                                ).join('')}
                            </div>
                            <div class="player-action">${player.lastAction || ''}</div>
                            ${player.handRank ? `<div class="hand-result">${player.handRank.name}</div>` : ''}
                        </div>
                    `;
                }).join('');
                
                // Очистка флага победителя
                this.players.forEach(p => p.isWinner = false);
            }

            renderCard(card) {
                const color = (card.suit === '♥' || card.suit === '♦') ? 'red' : 'black';
                return `
                    <div class="card ${color}">
                        <div class="card-value">${card.value}</div>
                        <div class="card-suit">${card.suit}</div>
                    </div>
                `;
            }

            renderCardBack() {
                return '<div class="card back"></div>';
            }
        }

        const game = new PokerGame();
        
        document.getElementById('betSlider').addEventListener('input', (e) => {
            document.getElementById('betAmount').textContent = e.target.value;
        });