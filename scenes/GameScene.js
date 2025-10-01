const BUBBLE_DIAMETER = 80;
const measureCanvas = document.createElement("canvas");
const measureCtx = measureCanvas.getContext("2d");
const BASE_VELOCITY = 45;
const BASE_SPAWN_DELAY = 3200;
const MIN_SPEED_SCALE = 0.5;
const MAX_SPEED_SCALE = 3;
const MAX_LIVES = 3;

function getFontSizeForEquation(scene, equation) {
    const maxFont = 36;
    const minFont = 16;
    const paddingRatio = 0.72; // leave comfortable space around the text
    const availableWidth = BUBBLE_DIAMETER * paddingRatio;
    if (!measureCtx) {
        return minFont;
    }
    let size = maxFont;

    while (size >= minFont) {
        measureCtx.font = `bold ${size}px "Segoe UI", Arial, Helvetica, sans-serif`;
        const metrics = measureCtx.measureText(equation);
        const boxLeft = metrics.actualBoundingBoxLeft ?? 0;
        const boxRight = metrics.actualBoundingBoxRight ?? 0;
        const measuredWidth = boxLeft + boxRight ? boxLeft + boxRight : metrics.width;
        if (measuredWidth <= availableWidth) {
            break;
        }
        size -= 1;
    }

    return Math.max(size, minFont);
}

class Raindrop extends Phaser.GameObjects.Container {
    constructor(scene, x, y, payload, velocity) {
        super(scene, x, y);
        this.expression = payload.expression;
        this.answer = payload.answer;
        this.velocity = velocity;
        this.setSize(BUBBLE_DIAMETER, BUBBLE_DIAMETER);

        const sprite = scene.add.image(0, 0, "raindrop");
    sprite.setScale(1);

        const computedSize = getFontSizeForEquation(scene, this.expression);
        this.label = scene.add.text(0, 0, this.expression, {
            fontFamily: "Segoe UI, Arial, Helvetica, sans-serif",
            fontSize: `${computedSize}px`,
            color: "#000000",
            align: "center",
            fontStyle: "bold",
            resolution: 2
        }).setOrigin(0.5);
        this.label.setPadding(0, 2);

        this.add(sprite);
        this.add(this.label);
        scene.add.existing(this);
    }

    update(delta, waterLine) {
        this.y += (this.velocity * delta) / 1000;
        return this.y >= waterLine;
    }

    setVelocity(newVelocity) {
        this.velocity = newVelocity;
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
        this.speedScale = 1;
        this.speedConfig = {
            velocity: BASE_VELOCITY,
            spawnDelay: BASE_SPAWN_DELAY
        };
        this.spawnTimer = null;
        this.cleanupCallbacks = [];
        this.isGameOver = false;
        this.waterLine = 0;
    this.isPaused = false;
    }

    preload() {
        if (window.GameAudio) {
            window.GameAudio.preload(this);
        }
    }

    create() {
        if (window.GameAudio) {
            window.GameAudio.registerScene(this);
        }
        this.drawBackdrop();
        this.addWaterLayer();
        this.ensureRaindropTexture();

        this.resetState();
        this.bindSettings();
        this.bindUIHandlers();
        this.bindKeyboard();
        this.setupTimers();

        this.events.once("shutdown", () => this.cleanup());
        this.events.once("destroy", () => this.cleanup());

        if (window.GameAudio) {
            window.GameAudio.startMusic();
        }
    }

    update(time, delta) {
        if (this.isGameOver || this.isPaused) {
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

    resetState() {
        this.activeDrops = [];
        this.score = 0;
        this.misses = 0;
        this.answerInput = "";
        this.isGameOver = false;
        this.isPaused = false;
        if (window.GameUI) {
            window.GameUI.setScore(this.score);
            window.GameUI.showGameOver(false);
            window.GameUI.setAnswerText(this.answerInput);
            window.GameUI.setPauseState(false);
            window.GameUI.setPauseEnabled(true);
            window.GameUI.setLives(MAX_LIVES);
        }
    }

    bindSettings() {
        this.settings = window.GameUI
            ? window.GameUI.getSettings()
            : { operations: ["+"], digits: [1], speedScale: 1 };
        this.applySpeedScale(this.settings.speedScale ?? 1);
        if (window.GameUI) {
            const unsubscribe = window.GameUI.onSettingsChanged((next) => {
                this.settings = next;
                this.applySpeedScale(next.speedScale ?? 1);
            });
            this.cleanupCallbacks.push(unsubscribe);
        }
    }

    bindUIHandlers() {
        if (!window.GameUI) {
            return;
        }
        window.GameUI.setNumpadHandlers({
            onInput: (value) => this.appendInput(value),
            onClear: () => this.clearInput({ skipEvaluate: true }),
            onDelete: () => this.deleteInput(),
            onEnter: () => this.evaluateInput()
        });
        const disposePause = window.GameUI.setPauseHandler(() => this.togglePause());
        this.cleanupCallbacks.push(disposePause);
        window.GameUI.setPauseEnabled(true);
        window.GameUI.setPauseState(this.isPaused);
    }

    bindKeyboard() {
        this.input.keyboard.on("keydown", (event) => {
            if (event.key === "p" || event.key === "P") {
                event.preventDefault();
                if (!this.isGameOver) {
                    this.togglePause();
                }
                return;
            }

            if (this.isGameOver || this.isPaused) {
                return;
            }
            if (/^[0-9]$/.test(event.key)) {
                this.appendInput(event.key);
                return;
            }

            switch (event.key) {
                case "Enter":
                    event.preventDefault();
                    this.evaluateInput();
                    break;
                case "Backspace":
                case "Delete":
                    event.preventDefault();
                    this.deleteInput();
                    break;
                case "Escape":
                    event.preventDefault();
                    this.clearInput({ skipEvaluate: true });
                    break;
                case "-":
                    if (this.answerInput.length === 0) {
                        this.appendInput("-");
                    }
                    break;
            }
        });
    }

    setupTimers() {
        this.spawnRaindrop();
        this.spawnTimer = this.time.addEvent({
            delay: this.speedConfig.spawnDelay,
            loop: true,
            callback: () => this.spawnRaindrop()
        });
        this.spawnTimer.paused = this.isPaused;
    }

    spawnRaindrop() {
        if (this.isGameOver || this.isPaused) {
            return;
        }
        const generator = window.EquationGenerator && window.EquationGenerator.generateEquation;
        const payload = generator ? generator(this.settings) : { expression: "0 + 0", answer: 0 };
        const spawnPadding = BUBBLE_DIAMETER * 0.75;
        const x = Phaser.Math.Between(spawnPadding, this.scale.width - spawnPadding);
        const drop = new Raindrop(this, x, -BUBBLE_DIAMETER * 0.6, payload, this.speedConfig.velocity);
        this.activeDrops.push(drop);
    }

    applySpeedScale(scale) {
        const clampFn = Phaser?.Math?.Clamp ?? ((value, min, max) => Math.min(Math.max(value, min), max));
        this.speedScale = clampFn(scale, MIN_SPEED_SCALE, MAX_SPEED_SCALE);
        const velocity = BASE_VELOCITY * this.speedScale;
        const spawnDelay = Math.max(700, BASE_SPAWN_DELAY / this.speedScale);
        this.speedConfig = { velocity, spawnDelay };
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
            this.spawnTimer = this.time.addEvent({
                delay: this.speedConfig.spawnDelay,
                loop: true,
                callback: () => this.spawnRaindrop()
            });
            this.spawnTimer.paused = this.isPaused;
        }
        this.activeDrops.forEach((drop) => drop.setVelocity(this.speedConfig.velocity));
    }

    appendInput(value) {
        if (this.isGameOver || this.isPaused) {
            return;
        }
        if (value === "-" && this.answerInput.length > 0) {
            return;
        }
        this.answerInput += value;
        this.syncAnswerDisplay();
        this.evaluateInput();
    }

    clearInput(options = {}) {
        const { skipEvaluate = false } = options;
        if (this.isGameOver || this.isPaused) {
            return;
        }
        this.answerInput = "";
        this.syncAnswerDisplay();
        if (!skipEvaluate) {
            this.evaluateInput();
        }
    }

    deleteInput() {
        if (!this.answerInput || this.isGameOver || this.isPaused) {
            return;
        }
        this.answerInput = this.answerInput.slice(0, -1);
        this.syncAnswerDisplay();
        this.evaluateInput();
    }

    getLowestRaindrop() {
        if (!this.activeDrops.length) {
            return null;
        }
        return this.activeDrops.reduce((lowest, drop) => (drop.y > lowest.y ? drop : lowest), this.activeDrops[0]);
    }

    evaluateInput() {
        if (this.isGameOver || this.isPaused) {
            return;
        }
        if (!this.answerInput || !/^-?\d+$/.test(this.answerInput)) {
            return;
        }
        const targetDrop = this.getLowestRaindrop();
        if (!targetDrop) {
            return;
        }
        const attempted = Number(this.answerInput);
        if (attempted === targetDrop.answer) {
            this.burstRaindrop(targetDrop);
            this.incrementScore();
            this.clearInput({ skipEvaluate: true });
        }
    }

    removeFromActive(drop) {
        const index = this.activeDrops.indexOf(drop);
        if (index >= 0) {
            this.activeDrops.splice(index, 1);
        }
    }

    burstRaindrop(drop) {
        this.removeFromActive(drop);
        if (window.GameAudio) {
            window.GameAudio.playPop();
        }
        this.tweens.add({
            targets: drop,
            scale: { from: 1, to: 1.22 },
            alpha: { from: 1, to: 0 },
            duration: 220,
            ease: "Cubic.easeIn",
            onComplete: () => drop.destroy()
        });
    }

    sinkRaindrop(drop) {
        this.removeFromActive(drop);
        if (window.GameAudio) {
            window.GameAudio.playSplash();
        }
        this.tweens.add({
            targets: drop,
            y: this.waterLine + 20,
            alpha: { from: 1, to: 0 },
            scale: { from: 1, to: 0.8 },
            duration: 220,
            ease: "Quad.easeIn",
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
        this.sinkRaindrop(drop);
        this.misses += 1;
        this.syncLivesDisplay();
        if (this.misses >= MAX_LIVES) {
            this.endGame();
        }
    }

    endGame() {
        if (this.isGameOver) {
            return;
        }
        this.isGameOver = true;
        this.applyPauseState(false);
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
            this.spawnTimer = null;
        }
        if (window.GameAudio) {
            window.GameAudio.stopMusic();
            window.GameAudio.playGameOver();
        }
        if (window.GameUI) {
            window.GameUI.setPauseEnabled(false);
            window.GameUI.setPauseState(false);
            window.GameUI.setLives(0);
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

    cleanup() {
        this.applyPauseState(false);
        if (window.GameUI) {
            window.GameUI.setNumpadHandlers({});
            window.GameUI.setPauseEnabled(false);
            window.GameUI.setPauseState(false);
            window.GameUI.setLives(MAX_LIVES);
        }
        if (window.GameAudio) {
            window.GameAudio.stopMusic();
        }
        if (this.spawnTimer) {
            this.spawnTimer.remove(false);
            this.spawnTimer = null;
        }
        this.cleanupCallbacks.forEach((dispose) => {
            if (typeof dispose === "function") {
                dispose();
            }
        });
        this.cleanupCallbacks = [];
        this.input.keyboard.removeAllListeners("keydown");
        this.activeDrops.forEach((drop) => drop.destroy());
        this.activeDrops = [];
    }

    togglePause() {
        if (this.isGameOver) {
            return;
        }
        this.applyPauseState(!this.isPaused);
    }

    applyPauseState(nextState) {
        const paused = Boolean(nextState);
        if (paused === this.isPaused) {
            if (window.GameUI) {
                window.GameUI.setPauseState(this.isPaused);
            }
            return;
        }
        this.isPaused = paused;
        if (paused) {
            if (this.time) {
                this.time.timeScale = 0;
            }
            if (this.spawnTimer) {
                this.spawnTimer.paused = true;
            }
            if (this.tweens && typeof this.tweens.pauseAll === "function") {
                this.tweens.pauseAll();
            }
            if (window.GameAudio) {
                window.GameAudio.pauseMusic();
            }
        } else {
            if (this.time) {
                this.time.timeScale = 1;
            }
            if (this.spawnTimer) {
                this.spawnTimer.paused = false;
            }
            if (this.tweens && typeof this.tweens.resumeAll === "function") {
                this.tweens.resumeAll();
            }
            if (window.GameAudio && !this.isGameOver) {
                window.GameAudio.resumeMusic();
            }
        }
        if (window.GameUI) {
            window.GameUI.setPauseState(this.isPaused);
        }
    }

    syncLivesDisplay() {
        if (window.GameUI) {
            const remaining = Math.max(0, MAX_LIVES - this.misses);
            window.GameUI.setLives(remaining);
        }
    }

    drawBackdrop() {
        this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, 0xaee3ff);
        const overlay = this.add.graphics();
        overlay.fillStyle(0x6fc3ff, 0.4);
        overlay.fillRect(0, 0, this.scale.width, this.scale.height / 2);
        overlay.fillStyle(0xffffff, 0.2);
        overlay.fillRect(0, this.scale.height / 5, this.scale.width, this.scale.height / 4);
    }

    addWaterLayer() {
        const waterHeight = 120;
        this.waterLine = this.scale.height - waterHeight + 20;
        const waterGraphics = this.add.graphics();
        waterGraphics.fillStyle(0x2e88c7, 0.9);
        waterGraphics.fillRect(0, this.scale.height - waterHeight, this.scale.width, waterHeight);
        waterGraphics.fillStyle(0xffffff, 0.1);
        for (let i = 0; i < 5; i += 1) {
            const waveY = this.scale.height - waterHeight + i * 20;
            waterGraphics.fillRect(0, waveY, this.scale.width, 4);
        }
    }

    ensureRaindropTexture() {
        if (this.textures.exists("raindrop")) {
            return;
        }
        const graphics = this.make.graphics({ x: 0, y: 0, add: false });
        const center = BUBBLE_DIAMETER / 2;
        const radius = (BUBBLE_DIAMETER / 2) - 4;

        graphics.fillStyle(0x6ab6ec, 0.35);
        graphics.fillCircle(center, center + 6, radius);

        graphics.fillStyle(0xaee1f9, 0.9);
        graphics.fillCircle(center, center, radius);

        graphics.lineStyle(3, 0xffffff, 0.95);
        graphics.strokeCircle(center, center, radius);

        graphics.generateTexture("raindrop", BUBBLE_DIAMETER, BUBBLE_DIAMETER);
        graphics.destroy();
    }
}
(function registerGameScene(global) {
    global.GameScene = GameScene;
})(window);
