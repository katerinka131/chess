// Self-Replicating Chess Engine for Beagle
// Полная версия с правильными правилами шахмат

class SelfReplicatingChess {
    constructor() {
        console.log('Chess constructor started');
        this.board = null;
        this.currentGame = null;
        this.moves = [];
        this.version = 0;
        this.selectedSquare = null;
        this.validMoves = [];
        this.currentPlayer = 'white';
        this.castlingRights = {
            white: { kingSide: true, queenSide: true },
            black: { kingSide: true, queenSide: true }
        };
        this.enPassantTarget = null; // Клетка для взятия на проходе
        this.halfMoveClock = 0; // Для правила 50 ходов
        this.fullMoveNumber = 1;
        
        // Используем HTML-сущности для шахматных фигур
        this.pieceSymbols = {
            'r': '&#9820;', // ♜
            'n': '&#9822;', // ♞
            'b': '&#9821;', // ♝
            'q': '&#9819;', // ♛
            'k': '&#9818;', // ♚
            'p': '&#9823;', // ♟
            'R': '&#9814;', // ♖
            'N': '&#9816;', // ♘
            'B': '&#9815;', // ♗
            'Q': '&#9813;', // ♕
            'K': '&#9812;', // ♔
            'P': '&#9817;'  // ♙
        };
        
        this.init();
    }

    async init() {
        console.log('Init started');
        const params = new URLSearchParams(window.location.search);
        this.currentGame = params.get('game') || 'template';
        
        await this.loadGame();
        this.render();
        this.setupEventListeners();
    }

    async loadGame() {
        try {
            // Пробуем загрузить существующую игру
            const response = await fetch(`/games/${this.currentGame}/moves/`);
            if (response.ok) {
                const text = await response.text();
                const moves = text.match(/\d{4}\.json/g) || [];
                this.moves = moves.sort();
                this.version = moves.length;
                
                if (this.version > 0) {
                    const lastMove = await fetch(`/games/${this.currentGame}/moves/${moves[moves.length-1]}`)
                        .then(r => r.json());
                    this.board = lastMove.board;
                    this.currentPlayer = lastMove.nextPlayer || (this.version % 2 === 0 ? 'white' : 'black');
                    this.castlingRights = lastMove.castlingRights || {
                        white: { kingSide: true, queenSide: true },
                        black: { kingSide: true, queenSide: true }
                    };
                    this.enPassantTarget = lastMove.enPassantTarget || null;
                } else {
                    this.board = this.getInitialBoard();
                }
            } else {
                this.board = this.getInitialBoard();
            }
        } catch (e) {
            console.log('Using initial board:', e);
            this.board = this.getInitialBoard();
        }
        
        // Обновляем UI
        document.getElementById('gameId').textContent = this.currentGame;
        document.getElementById('gameVersion').textContent = this.version;
        document.getElementById('gameStatus').textContent = this.currentPlayer;
    }

    getInitialBoard() {
        return [
            ['r','n','b','q','k','b','n','r'],
            ['p','p','p','p','p','p','p','p'],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['P','P','P','P','P','P','P','P'],
            ['R','N','B','Q','K','B','N','R']
        ];
    }

    getPieceSymbol(piece) {
        return this.pieceSymbols[piece] || piece;
    }

    render() {
        const boardElement = document.getElementById('chessboard');
        if (!boardElement) return;
        
        boardElement.innerHTML = '';
        boardElement.style.display = 'grid';
        boardElement.style.gridTemplateColumns = 'repeat(8, 70px)';
        boardElement.style.gridTemplateRows = 'repeat(8, 70px)';
        boardElement.style.border = '3px solid #34495e';
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                
                // Базовые стили
                square.style.width = '70px';
                square.style.height = '70px';
                square.style.display = 'flex';
                square.style.alignItems = 'center';
                square.style.justifyContent = 'center';
                square.style.fontSize = '48px';
                square.style.cursor = 'pointer';
                square.style.fontFamily = 'Arial, "Segoe UI", sans-serif';
                
                // Цвет клетки
                square.style.backgroundColor = (row + col) % 2 === 0 ? '#f0d9b5' : '#b58863';
                
                // Дата-атрибуты
                square.dataset.row = row;
                square.dataset.col = col;
                
                // Подсветка выбранной клетки
                if (this.selectedSquare && 
                    this.selectedSquare.row === row && 
                    this.selectedSquare.col === col) {
                    square.style.boxShadow = 'inset 0 0 0 4px #e74c3c';
                }
                
                // Подсветка возможных ходов
                if (this.validMoves.some(m => m.row === row && m.col === col)) {
                    square.style.boxShadow = 'inset 0 0 0 4px #2ecc71';
                }
                
                // Фигура
                const piece = this.board[row][col];
                if (piece) {
                    square.innerHTML = this.getPieceSymbol(piece);
                }
                
                boardElement.appendChild(square);
            }
        }
        
        // Обновляем статус
        document.getElementById('gameStatus').textContent = this.currentPlayer;
    }

    setupEventListeners() {
        const boardElement = document.getElementById('chessboard');
        if (!boardElement) return;
        
        boardElement.addEventListener('click', (e) => {
            const square = e.target.closest('div[data-row]');
            if (!square) return;
            
            const row = parseInt(square.dataset.row);
            const col = parseInt(square.dataset.col);
            this.handleSquareClick(row, col);
        });
    }

    handleSquareClick(row, col) {
        const piece = this.board[row][col];
        
        // Если нет выбранной клетки
        if (!this.selectedSquare) {
            // Можно выбрать только фигуру текущего игрока
            if (piece && this.isPieceCurrentPlayer(piece)) {
                this.selectedSquare = { row, col };
                this.validMoves = this.getValidMoves(row, col);
                this.render();
            }
            return;
        }
        
        // Если выбрана та же клетка - снять выделение
        if (this.selectedSquare.row === row && this.selectedSquare.col === col) {
            this.selectedSquare = null;
            this.validMoves = [];
            this.render();
            return;
        }
        
        // Проверить, можно ли сходить на выбранную клетку
        if (this.validMoves.some(m => m.row === row && m.col === col)) {
            this.makeMove(this.selectedSquare.row, this.selectedSquare.col, row, col);
        }
        
        // Снять выделение
        this.selectedSquare = null;
        this.validMoves = [];
        this.render();
    }

    isPieceCurrentPlayer(piece) {
        if (this.currentPlayer === 'white') {
            return piece === piece.toUpperCase();
        } else {
            return piece === piece.toLowerCase() && piece !== '';
        }
    }

    getValidMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        
        const isWhite = piece === piece.toUpperCase();
        const pieceType = piece.toLowerCase();
        const moves = [];
        
        switch(pieceType) {
            case 'p': // Пешка
                this.getPawnMoves(row, col, isWhite, moves);
                break;
            case 'n': // Конь
                this.getKnightMoves(row, col, isWhite, moves);
                break;
            case 'b': // Слон
                this.getBishopMoves(row, col, isWhite, moves);
                break;
            case 'r': // Ладья
                this.getRookMoves(row, col, isWhite, moves);
                break;
            case 'q': // Ферзь
                this.getQueenMoves(row, col, isWhite, moves);
                break;
            case 'k': // Король
                this.getKingMoves(row, col, isWhite, moves);
                break;
        }
        
        // Фильтруем ходы, которые оставляют своего короля под шахом
        return moves.filter(move => {
            const newBoard = this.simulateMove(row, col, move.row, move.col);
            return !this.isInCheck(newBoard, isWhite);
        });
    }

    getPawnMoves(row, col, isWhite, moves) {
        const direction = isWhite ? -1 : 1;
        const startRow = isWhite ? 6 : 1;
        
        // Ход вперед на 1
        if (row + direction >= 0 && row + direction < 8 && !this.board[row + direction][col]) {
            moves.push({ row: row + direction, col });
            
            // Ход вперед на 2 с начальной позиции
            if (row === startRow && !this.board[row + 2 * direction][col]) {
                moves.push({ row: row + 2 * direction, col });
            }
        }
        
        // Взятие вправо
        if (col + 1 < 8 && row + direction >= 0 && row + direction < 8) {
            const targetPiece = this.board[row + direction][col + 1];
            if (targetPiece && !this.isPieceCurrentPlayer(targetPiece)) {
                moves.push({ row: row + direction, col: col + 1 });
            }
            // Взятие на проходе
            if (this.enPassantTarget && 
                this.enPassantTarget.row === row + direction && 
                this.enPassantTarget.col === col + 1) {
                moves.push({ row: row + direction, col: col + 1, enPassant: true });
            }
        }
        
        // Взятие влево
        if (col - 1 >= 0 && row + direction >= 0 && row + direction < 8) {
            const targetPiece = this.board[row + direction][col - 1];
            if (targetPiece && !this.isPieceCurrentPlayer(targetPiece)) {
                moves.push({ row: row + direction, col: col - 1 });
            }
            // Взятие на проходе
            if (this.enPassantTarget && 
                this.enPassantTarget.row === row + direction && 
                this.enPassantTarget.col === col - 1) {
                moves.push({ row: row + direction, col: col - 1, enPassant: true });
            }
        }
    }

    getKnightMoves(row, col, isWhite, moves) {
        const knightMoves = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        
        for (const [dr, dc] of knightMoves) {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const targetPiece = this.board[newRow][newCol];
                if (!targetPiece || !this.isPieceCurrentPlayer(targetPiece)) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
    }

    getBishopMoves(row, col, isWhite, moves) {
        const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        this.getSlidingMoves(row, col, isWhite, directions, moves);
    }

    getRookMoves(row, col, isWhite, moves) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        this.getSlidingMoves(row, col, isWhite, directions, moves);
    }

    getQueenMoves(row, col, isWhite, moves) {
        const directions = [
            [-1, -1], [-1, 1], [1, -1], [1, 1],
            [-1, 0], [1, 0], [0, -1], [0, 1]
        ];
        this.getSlidingMoves(row, col, isWhite, directions, moves);
    }

    getKingMoves(row, col, isWhite, moves) {
        const kingMoves = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];
        
        for (const [dr, dc] of kingMoves) {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const targetPiece = this.board[newRow][newCol];
                if (!targetPiece || !this.isPieceCurrentPlayer(targetPiece)) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
        
        // Рокировка
        this.getCastlingMoves(row, col, isWhite, moves);
    }

    getSlidingMoves(row, col, isWhite, directions, moves) {
        for (const [dr, dc] of directions) {
            for (let i = 1; i < 8; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                
                if (newRow < 0 || newRow >= 8 || newCol < 0 || newCol >= 8) break;
                
                const targetPiece = this.board[newRow][newCol];
                if (!targetPiece) {
                    moves.push({ row: newRow, col: newCol });
                } else {
                    if (!this.isPieceCurrentPlayer(targetPiece)) {
                        moves.push({ row: newRow, col: newCol });
                    }
                    break;
                }
            }
        }
    }

    getCastlingMoves(row, col, isWhite, moves) {
        if (!isWhite && row !== 0) return;
        if (isWhite && row !== 7) return;
        
        const rights = isWhite ? this.castlingRights.white : this.castlingRights.black;
        
        // Короткая рокировка (королевский фланг)
        if (rights.kingSide) {
            // Проверяем, что клетки между королем и ладьей пусты
            if (!this.board[row][5] && !this.board[row][6]) {
                // Проверяем, что король не проходит через битое поле
                if (!this.isSquareAttacked(row, 5, isWhite) && 
                    !this.isSquareAttacked(row, 6, isWhite)) {
                    moves.push({ row, col: 6, castling: 'king' });
                }
            }
        }
        
        // Длинная рокировка (ферзевый фланг)
        if (rights.queenSide) {
            // Проверяем, что клетки между королем и ладьей пусты
            if (!this.board[row][3] && !this.board[row][2] && !this.board[row][1]) {
                // Проверяем, что король не проходит через битое поле
                if (!this.isSquareAttacked(row, 3, isWhite) && 
                    !this.isSquareAttacked(row, 2, isWhite)) {
                    moves.push({ row, col: 2, castling: 'queen' });
                }
            }
        }
    }

    isSquareAttacked(row, col, isWhiteKing) {
        // Проверяем, атакована ли клетка фигурами противника
        const opponentColor = isWhiteKing ? 'black' : 'white';
        
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (!piece) continue;
                
                const isOpponent = opponentColor === 'white' ? 
                    piece === piece.toUpperCase() : 
                    piece === piece.toLowerCase();
                
                if (isOpponent) {
                    const moves = [];
                    const pieceType = piece.toLowerCase();
                    
                    // Временная проверка атак
                    if (pieceType === 'p') {
                        const direction = isOpponent ? -1 : 1;
                        if (Math.abs(c - col) === 1 && r + direction === row) {
                            return true;
                        }
                    } else if (pieceType === 'n') {
                        if (Math.abs(r - row) === 2 && Math.abs(c - col) === 1 ||
                            Math.abs(r - row) === 1 && Math.abs(c - col) === 2) {
                            return true;
                        }
                    } else if (pieceType === 'k') {
                        if (Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1) {
                            return true;
                        }
                    } else {
                        // Слон, ладья, ферзь
                        if (r === row || c === col || Math.abs(r - row) === Math.abs(c - col)) {
                            // Проверяем, нет ли фигур на пути
                            let dr = r === row ? 0 : (r < row ? 1 : -1);
                            let dc = c === col ? 0 : (c < col ? 1 : -1);
                            let blocked = false;
                            
                            for (let i = 1; i < Math.max(Math.abs(r - row), Math.abs(c - col)); i++) {
                                const tr = r + dr * i;
                                const tc = c + dc * i;
                                if (tr === row && tc === col) break;
                                if (this.board[tr][tc]) {
                                    blocked = true;
                                    break;
                                }
                            }
                            
                            if (!blocked) {
                                if ((pieceType === 'r' && (r === row || c === col)) ||
                                    (pieceType === 'b' && Math.abs(r - row) === Math.abs(c - col)) ||
                                    pieceType === 'q') {
                                    return true;
                                }
                            }
                        }
                    }
                }
            }
        }
        return false;
    }

    isInCheck(board, isWhite) {
        // Находим короля
        let kingRow, kingCol;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece && (isWhite ? piece === 'K' : piece === 'k')) {
                    kingRow = r;
                    kingCol = c;
                    break;
                }
            }
        }
        
        // Проверяем, атакован ли король
        return this.isSquareAttackedByBoard(board, kingRow, kingCol, !isWhite);
    }

    isSquareAttackedByBoard(board, row, col, byWhite) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (!piece) continue;
                
                const isAttacker = byWhite ? 
                    piece === piece.toUpperCase() : 
                    piece === piece.toLowerCase();
                
                if (isAttacker) {
                    const pieceType = piece.toLowerCase();
                    
                    // Пешка
                    if (pieceType === 'p') {
                        const direction = byWhite ? -1 : 1;
                        if (r + direction === row && Math.abs(c - col) === 1) {
                            return true;
                        }
                    }
                    
                    // Конь
                    if (pieceType === 'n') {
                        if (Math.abs(r - row) === 2 && Math.abs(c - col) === 1 ||
                            Math.abs(r - row) === 1 && Math.abs(c - col) === 2) {
                            return true;
                        }
                    }
                    
                    // Король
                    if (pieceType === 'k') {
                        if (Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1) {
                            return true;
                        }
                    }
                    
                    // Слон, ладья, ферзь
                    if (pieceType === 'b' || pieceType === 'r' || pieceType === 'q') {
                        if ((pieceType === 'r' || pieceType === 'q') && (r === row || c === col)) {
                            // Проверяем линию
                            let dr = r === row ? 0 : (r < row ? 1 : -1);
                            let dc = c === col ? 0 : (c < col ? 1 : -1);
                            let blocked = false;
                            
                            for (let i = 1; i < Math.max(Math.abs(r - row), Math.abs(c - col)); i++) {
                                const tr = r + dr * i;
                                const tc = c + dc * i;
                                if (tr === row && tc === col) break;
                                if (board[tr][tc]) {
                                    blocked = true;
                                    break;
                                }
                            }
                            
                            if (!blocked) return true;
                        }
                        
                        if ((pieceType === 'b' || pieceType === 'q') && Math.abs(r - row) === Math.abs(c - col)) {
                            // Проверяем диагональ
                            let dr = r < row ? 1 : -1;
                            let dc = c < col ? 1 : -1;
                            let blocked = false;
                            
                            for (let i = 1; i < Math.abs(r - row); i++) {
                                const tr = r + dr * i;
                                const tc = c + dc * i;
                                if (tr === row && tc === col) break;
                                if (board[tr][tc]) {
                                    blocked = true;
                                    break;
                                }
                            }
                            
                            if (!blocked) return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    simulateMove(fromRow, fromCol, toRow, toCol) {
        const newBoard = this.board.map(row => [...row]);
        newBoard[toRow][toCol] = newBoard[fromRow][fromCol];
        newBoard[fromRow][fromCol] = '';
        return newBoard;
    }

    async makeMove(fromRow, fromCol, toRow, toCol, special = {}) {
        const newBoard = this.board.map(row => [...row]);
        const piece = newBoard[fromRow][fromCol];
        const isWhite = piece === piece.toUpperCase();
        
        // Обработка специальных ходов
        if (special.enPassant) {
            // Взятие на проходе - удаляем пешку противника
            newBoard[fromRow][toCol] = '';
        } else if (special.castling) {
            // Рокировка - перемещаем ладью
            if (special.castling === 'king') {
                newBoard[fromRow][5] = newBoard[fromRow][7];
                newBoard[fromRow][7] = '';
            } else if (special.castling === 'queen') {
                newBoard[fromRow][3] = newBoard[fromRow][0];
                newBoard[fromRow][0] = '';
            }
        }
        
        // Перемещаем фигуру
        newBoard[toRow][toCol] = piece;
        newBoard[fromRow][fromCol] = '';
        
        // Превращение пешки
        if (piece.toLowerCase() === 'p' && (toRow === 0 || toRow === 7)) {
            newBoard[toRow][toCol] = isWhite ? 'Q' : 'q'; // Автоматически в ферзя
        }
        
        this.board = newBoard;
        this.version++;
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
        
        // Обновляем права на рокировку
        if (piece.toLowerCase() === 'k') {
            if (isWhite) {
                this.castlingRights.white = { kingSide: false, queenSide: false };
            } else {
                this.castlingRights.black = { kingSide: false, queenSide: false };
            }
        }
        if (piece.toLowerCase() === 'r') {
            if (isWhite) {
                if (fromCol === 0) this.castlingRights.white.queenSide = false;
                if (fromCol === 7) this.castlingRights.white.kingSide = false;
            } else {
                if (fromCol === 0) this.castlingRights.black.queenSide = false;
                if (fromCol === 7) this.castlingRights.black.kingSide = false;
            }
        }
        
        // Обновляем en passant target
        this.enPassantTarget = null;
        if (piece.toLowerCase() === 'p' && Math.abs(fromRow - toRow) === 2) {
            this.enPassantTarget = {
                row: (fromRow + toRow) / 2,
                col: fromCol
            };
        }
        
        // Проверка на мат/пат
        const inCheck = this.isInCheck(this.board, this.currentPlayer === 'white');
        const hasMoves = this.hasAnyMove(this.currentPlayer === 'white');
        
        if (inCheck && !hasMoves) {
            alert(`Checkmate! ${this.currentPlayer === 'white' ? 'Black' : 'White'} wins!`);
        } else if (!inCheck && !hasMoves) {
            alert('Stalemate!');
        } else if (inCheck) {
            alert(`Check! ${this.currentPlayer}'s king is in check`);
        }
        
        // Пробуем сохранить
        try {
            const moveData = {
                board: this.board,
                from: `${fromRow},${fromCol}`,
                to: `${toRow},${toCol}`,
                piece: piece,
                special: special,
                nextPlayer: this.currentPlayer,
                castlingRights: this.castlingRights,
                enPassantTarget: this.enPassantTarget,
                version: this.version
            };
            const moveNumber = String(this.version).padStart(4, '0');
            await fetch(`/games/${this.currentGame}/moves/${moveNumber}.json`, {
                method: 'PUT',
                body: JSON.stringify(moveData)
            });
        } catch (e) {
            console.log('Move not saved to server');
        }
        
        this.render();
    }

    hasAnyMove(isWhite) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && (isWhite ? piece === piece.toUpperCase() : piece === piece.toLowerCase())) {
                    const moves = this.getValidMoves(r, c);
                    if (moves.length > 0) return true;
                }
            }
        }
        return false;
    }

    newGame() {
        window.location.href = '/?game=template';
    }

    async replicate() {
        const newGameId = 'game_' + Date.now();
        
        try {
            // Копируем текущую игру
            const moveData = [];
            for (let i = 1; i <= this.version; i++) {
                const moveNum = String(i).padStart(4, '0');
                try {
                    const move = await fetch(`/games/${this.currentGame}/moves/${moveNum}.json`)
                        .then(r => r.json());
                    moveData.push(move);
                } catch (e) {}
            }
            
            // Создаем новую игру
            for (let i = 0; i < moveData.length; i++) {
                const moveNum = String(i + 1).padStart(4, '0');
                await fetch(`/games/${newGameId}/moves/${moveNum}.json`, {
                    method: 'PUT',
                    body: JSON.stringify(moveData[i])
                });
            }
            
            window.location.href = `/?game=${newGameId}`;
        } catch (e) {
            console.log('Replication failed, just navigating');
            window.location.href = `/?game=${newGameId}`;
        }
    }

    async exportSnapshot() {
        alert('Export snapshot - будет реализовано позже');
    }

    async syncWithPeer() {
        alert('Sync - будет реализовано с Beagle');
    }
}

// Запуск
window.chess = new SelfReplicatingChess();