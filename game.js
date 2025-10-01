class EquationFactory {
    static generate(settings) {
        const operations = settings.operations.length ? settings.operations : ["+"];
        const digits = settings.digits.length ? settings.digits : [1];
        const operation = operations[Math.floor(Math.random() * operations.length)];
        const leftDigits = digits[Math.floor(Math.random() * digits.length)];
        const rightDigits = digits[Math.floor(Math.random() * digits.length)];

        const normalizeDigits = (value) => {
            if (operation === "×" || operation === "÷") {
                return Math.min(2, value);
            }
            return value;
        };

        const createOperand = (digitCount) => {
            if (digitCount <= 1) {
                return Phaser.Math.Between(0, 9);
            }
            const min = Math.pow(10, digitCount - 1);
            const max = Math.pow(10, digitCount) - 1;
            return Phaser.Math.Between(min, max);
        };

        let left = createOperand(normalizeDigits(leftDigits));
        let right = createOperand(normalizeDigits(rightDigits));
        let expression = `${left} ${operation} ${right}`;
        let answer = 0;

        switch (operation) {
            case "+":
                answer = left + right;
                break;
            case "-":
                if (left < right) {
                    [left, right] = [right, left];
                }
                answer = left - right;
                expression = `${left} - ${right}`;
                break;
            case "×": {
                answer = left * right;
                expression = `${left} × ${right}`;
                break;
            }
            case "÷": {
                right = Math.max(1, createOperand(normalizeDigits(rightDigits)));
                const quotient = Math.max(1, createOperand(normalizeDigits(leftDigits)));
                const dividend = right * quotient;
                expression = `${dividend} ÷ ${right}`;
                answer = quotient;
                break;
            }
            default:
                answer = left + right;
        }

        return { expression, answer };
    }
}

class Raindrop extends Phaser.GameObjects.Container {
    constructor(scene, x, y, payload) {
        super(scene, x, y);
        this.expression = payload.expression;
        this.answer = payload.answer;
        this.setSize(90, 110);

        const sprite = scene.add.image(0, 0, "raindrop");
        const calculatedFontSize = this.expression.length > 10 ? 18 : this.expression.length > 6 ? 20 : 24;
        this.label = scene.add.text(0, 0, this.expression, {
            fontFamily: "Arial",
            fontSize: `${calculatedFontSize}px`,
            color: "#ffffff",
            align: "center",
            fontStyle: "bold",
            lineSpacing: 4,
            wordWrap: { width: 72 }
        }).setOrigin(0.5);

        this.add(sprite);
        this.add(this.label);

        scene.add.existing(this);

        this.velocity = 100;
    }

    update(delta, waterLine) {
        this.y += (this.velocity * delta) / 1000;
        return this.y >= waterLine;
    }
}

class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: "MenuScene" });
    }

    create() {
        drawSceneBackdrop(this);

        this.add.text(this.scale.width / 2, 150, "Math Raindrop Challenge", {
            fontFamily: "Arial",
            fontSize: "52px",
            fontStyle: "bold",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 260, "Select your options above and press Play", {
            fontFamily: "Arial",
            fontSize: "26px",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 320, "Use the keypad or your keyboard to answer.", {
            fontFamily: "Arial",
            fontSize: "22px",
            color: "#0e4164"
        }).setOrigin(0.5);

        if (window.GameUI) {
            window.GameUI.setScore(0);
            window.GameUI.showGameOver(false);
            window.GameUI.setAnswerText("");
        }
    }
}

class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: "GameScene" });
        this.activeDrops = [];
        this.score = 0;
        this.misses = 0;
        this.answerInput = "";
        this.settings = null;
        this.speedConfig = null;
        this.spawnTimer = null;
        this.cleanupCallbacks = [];
        this.isGameOver = false;
        this.waterLine = 0;
    }

    create() {
        drawSceneBackdrop(this);
        this.addWaterLayer();
        generateRaindropTexture(this);

        this.activeDrops = [];
        this.score = 0;
        this.misses = 0;
        this.answerInput = "";
        this.isGameOver = false;

        this.settings = window.GameUI ? window.GameUI.getSettings() : { operations: ["+"], digits: [1], speed: "medium" };
        this.applySpeed(this.settings.speed);

        if (window.GameUI) {
            window.GameUI.setScore(this.score);
            window.GameUI.showGameOver(false);
            window.GameUI.setAnswerText(this.answerInput);
            const unsubscribe = window.GameUI.onSettingsChanged((nextSettings) => {
                this.settings = nextSettings;
                this.applySpeed(nextSettings.speed);
            });
            this.cleanupCallbacks.push(unsubscribe);
            window.GameUI.setNumpadHandlers({
                onInput: (value) => this.appendInput(value),
                onClear: () => this.clearInput(),
                onDelete: () => this.deleteInput(),
                onEnter: () => this.submitAnswer()
            });
        }

        this.input.keyboard.on("keydown", (event) => this.handleKeyDown(event));

        this.events.once("shutdown", () => this.cleanup());
        this.events.once("destroy", () => this.cleanup());

        this.spawnInitialDrops();
    }

    update(time, delta) {
        if (this.isGameOver) {
            return;
        }

        for (let i = this.activeDrops.length - 1; i >= 0; i -= 1) {
            const drop = this.activeDrops[i];
            const reachedWater = drop.update(delta, this.waterLine);
            if (reachedWater) {
                this.handleMiss(drop);
            }
        }
    }

    addWaterLayer() {
        const width = this.scale.width;
        const height = this.scale.height;
        const waterHeight = 120;
        this.waterLine = height - waterHeight + 20;

        const waterGraphics = this.add.graphics();
        waterGraphics.fillStyle(0x2e88c7, 0.9);
        waterGraphics.fillRect(0, height - waterHeight, width, waterHeight);
        waterGraphics.fillStyle(0xffffff, 0.1);
        for (let i = 0; i < 5; i += 1) {
            const waveY = height - waterHeight + i * 20;
            waterGraphics.fillRect(0, waveY, width, 4);
        }
    }

    spawnInitialDrops() {
        this.spawnRaindrop();
        this.spawnTimer = this.time.addEvent({
            delay: this.speedConfig.spawnDelay,
            loop: true,
            callback: () => this.spawnRaindrop()
        });
    }

    spawnRaindrop() {
        if (this.isGameOver) {
            return;
        }
        const payload = EquationFactory.generate(this.settings);
        const x = Phaser.Math.Between(80, this.scale.width - 80);
        const drop = new Raindrop(this, x, -40, payload);
        drop.velocity = this.speedConfig.velocity;
        this.activeDrops.push(drop);
    }

    applySpeed(speed) {
        const SPEED_TABLE = {
            slow: { velocity: 90, spawnDelay: 2200 },
            medium: { velocity: 140, spawnDelay: 1600 },
            fast: { velocity: 200, spawnDelay: 1100 }
        };
        this.speedConfig = SPEED_TABLE[speed] || SPEED_TABLE.medium;
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
            this.spawnTimer = this.time.addEvent({
                delay: this.speedConfig.spawnDelay,
                loop: true,
                callback: () => this.spawnRaindrop()
            });
        }
        this.activeDrops.forEach((drop) => {
            drop.velocity = this.speedConfig.velocity;
        });
    }

    appendInput(value) {
        if (this.isGameOver) {
            return;
        }
        if (value === "-" && this.answerInput.startsWith("-")) {
            return;
        }
        this.answerInput += value;
        this.syncAnswerDisplay();
    }

    clearInput() {
        this.answerInput = "";
        this.syncAnswerDisplay();
    }

    deleteInput() {
        this.answerInput = this.answerInput.slice(0, -1);
        this.syncAnswerDisplay();
    }

    submitAnswer() {
        if (!this.answerInput.trim()) {
            return;
        }
        const attemptedValue = Number(this.answerInput);
        if (!Number.isFinite(attemptedValue)) {
            this.flashAnswerDisplay();
            this.clearInput();
            return;
        }
        const matchIndex = this.activeDrops.findIndex((drop) => drop.answer === attemptedValue);
        if (matchIndex >= 0) {
            const drop = this.activeDrops[matchIndex];
            this.activeDrops.splice(matchIndex, 1);
            this.animateDropCatch(drop);
            this.incrementScore();
        } else {
            this.flashAnswerDisplay();
        }
        this.clearInput();
    }

    animateDropCatch(drop) {
        this.tweens.add({
            targets: drop,
            scale: 0,
            alpha: 0,
            duration: 240,
            onComplete: () => drop.destroy()
        });
    }

    incrementScore() {
        this.score += 10;
        if (window.GameUI) {
            window.GameUI.setScore(this.score);
        }
    }

    handleMiss(drop) {
        const index = this.activeDrops.indexOf(drop);
        if (index >= 0) {
            this.activeDrops.splice(index, 1);
        }
        drop.destroy();
        this.misses += 1;
        if (this.misses >= 3) {
            this.endGame();
        }
    }

    endGame() {
        if (this.isGameOver) {
            return;
        }
        this.isGameOver = true;
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
        }
        this.time.delayedCall(300, () => {
            this.scene.start("GameOverScene", { score: this.score });
        });
    }

    syncAnswerDisplay() {
        if (window.GameUI) {
            window.GameUI.setAnswerText(this.answerInput);
        }
    }

    flashAnswerDisplay() {
        if (!window.GameUI) {
            return;
        }
        const element = document.getElementById("answer-display");
        if (!element) {
            return;
        }
        element.classList.add("shake");
        setTimeout(() => element.classList.remove("shake"), 250);
    }

    handleKeyDown(event) {
        if (this.isGameOver) {
            return;
        }
        const key = event.key;
        if (key === "Enter") {
            event.preventDefault();
            this.submitAnswer();
        } else if (key === "Backspace") {
            event.preventDefault();
            this.deleteInput();
        } else if (key === "Delete") {
            event.preventDefault();
            this.clearInput();
        } else if (/^[0-9]$/.test(key)) {
            this.appendInput(key);
        } else if (key === "-") {
            if (!this.answerInput) {
                this.appendInput("-");
            }
        }
    }

    cleanup() {
        if (window.GameUI) {
            window.GameUI.setNumpadHandlers({});
        }
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
            this.spawnTimer = null;
        }
        this.cleanupCallbacks.forEach((cb) => {
            if (typeof cb === "function") {
                cb();
            }
        });
        this.cleanupCallbacks = [];
        this.input.keyboard.removeAllListeners("keydown");
        this.activeDrops.forEach((drop) => drop.destroy());
        this.activeDrops = [];
    }
}

class GameOverScene extends Phaser.Scene {
    constructor() {
        super({ key: "GameOverScene" });
    }

    create(data) {
        drawSceneBackdrop(this);
        this.addWaterLayer();

        this.add.text(this.scale.width / 2, 200, "Game Over", {
            fontFamily: "Arial",
            fontSize: "64px",
            fontStyle: "bold",
            color: "#d32f2f"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 280, `Score: ${data.score || 0}`, {
            fontFamily: "Arial",
            fontSize: "28px",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 340, "Press Play to try again", {
            fontFamily: "Arial",
            fontSize: "24px",
            color: "#0e4164"
        }).setOrigin(0.5);

        if (window.GameUI) {
            window.GameUI.showGameOver(true);
            window.GameUI.setAnswerText("");
            window.GameUI.setScore(data.score || 0);
        }
    }

    addWaterLayer() {
        const width = this.scale.width;
        const height = this.scale.height;
        const waterHeight = 120;
        const waterGraphics = this.add.graphics();
        waterGraphics.fillStyle(0x2e88c7, 0.9);
        waterGraphics.fillRect(0, height - waterHeight, width, waterHeight);
    }
}

function drawSceneBackdrop(scene) {
    scene.add.rectangle(scene.scale.width / 2, scene.scale.height / 2, scene.scale.width, scene.scale.height, 0xaee3ff);
    const overlay = scene.add.graphics();
    overlay.fillStyle(0x6fc3ff, 0.4);
    overlay.fillRect(0, 0, scene.scale.width, scene.scale.height / 2);
    overlay.fillStyle(0xffffff, 0.2);
    overlay.fillRect(0, scene.scale.height / 5, scene.scale.width, scene.scale.height / 4);
}

let gameInstance = null;

function bootPhaser() {
    if (gameInstance) {
        return;
    }
    const config = {
        type: Phaser.AUTO,
        width: 800,
        height: 600,
        parent: "game-container",
        backgroundColor: "#89cff0",
        scene: [MenuScene, GameScene, GameOverScene]
    };

    gameInstance = new Phaser.Game(config);

    if (window.GameUI) {
        const startGame = () => {
            if (!gameInstance) {
                return;
            }
            const sceneManager = gameInstance.scene;
            sceneManager.stop("MenuScene");
            sceneManager.stop("GameOverScene");
            sceneManager.stop("GameScene");
            sceneManager.start("GameScene");
            sceneManager.bringToTop("GameScene");
            if (window.GameUI) {
                window.GameUI.showGameOver(false);
                window.GameUI.setPauseState(false);
            }
        };

        window.GameUI.setPlayHandler(startGame);
    }
}

function generateRaindropTexture(scene) {
    if (!scene || scene.textures.exists("raindrop")) {
        return;
    }
    const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(0x2d8fdc, 1);
    graphics.beginPath();
    graphics.moveTo(45, 10);
    graphics.quadraticCurveTo(15, 45, 45, 90);
    graphics.quadraticCurveTo(75, 45, 45, 10);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(3, 0x76c1ff, 0.8);
    graphics.strokePath();
    graphics.generateTexture("raindrop", 90, 110);
    graphics.destroy();
}

window.addEventListener("load", bootPhaser);
