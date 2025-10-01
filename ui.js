(function () {
    const topPanel = document.getElementById("top-panel");
    const numberPad = document.getElementById("number-pad");

    const MAX_LIVES = 3;

    const settings = {
        operations: new Set(["+"]),
        digits: new Set([1]),
           speedScale: 1
    };

    const settingsListeners = new Set();
    const playListeners = new Set();
    const pauseListeners = new Set();
    const soundToggleListeners = new Set();
    const numpadHandlers = {
        onInput: null,
        onClear: null,
        onDelete: null,
        onEnter: null
    };

    let scoreValue = 0;

    function notifySettingsChange() {
        const snapshot = getSettings();
        settingsListeners.forEach((listener) => listener(snapshot));
    }

    function enforceAtLeastOne(setRef, inputElement, value) {
        if (setRef.size === 0) {
            setRef.add(value);
            inputElement.checked = true;
        }
    }

    let soundButton = null;
    let pauseButton = null;
    let livesContainer = null;

    function createControlSection(titleText, controls) {
        const wrapper = document.createElement("div");
        wrapper.className = "control-group";

        const title = document.createElement("h3");
        title.textContent = titleText;
        wrapper.appendChild(title);

        controls.forEach((control) => wrapper.appendChild(control));
        return wrapper;
    }

    function buildOperationsControls() {
        const ops = ["+", "-", "×", "÷"];
        return ops.map((symbol) => {
            const label = document.createElement("label");
            label.className = "labelled-option";

            const box = document.createElement("input");
            box.type = "checkbox";
            box.value = symbol;
            if (symbol === "+") {
                box.checked = true;
            }

            box.addEventListener("change", () => {
                if (box.checked) {
                    settings.operations.add(symbol);
                } else {
                    settings.operations.delete(symbol);
                    enforceAtLeastOne(settings.operations, box, symbol);
                }
                notifySettingsChange();
            });

            label.appendChild(box);
            const span = document.createElement("span");
            span.textContent = symbol;
            label.appendChild(span);
            return label;
        });
    }

    function buildDigitControls() {
        const digits = [1, 2, 3];
        return digits.map((count) => {
            const label = document.createElement("label");
            label.className = "labelled-option";

            const box = document.createElement("input");
            box.type = "checkbox";
            box.value = String(count);
            if (count === 1) {
                box.checked = true;
            }

            box.addEventListener("change", () => {
                const numeric = Number(box.value);
                if (box.checked) {
                    settings.digits.add(numeric);
                } else {
                    settings.digits.delete(numeric);
                    enforceAtLeastOne(settings.digits, box, numeric);
                }
                notifySettingsChange();
            });

            label.appendChild(box);
            const span = document.createElement("span");
            span.textContent = `${count}-digit`;
            label.appendChild(span);
            return label;
        });
    }

    function buildSpeedControls() {
        const wrapper = document.createElement("div");
        wrapper.className = "speed-slider-wrapper";

        const label = document.createElement("span");
        label.className = "speed-label";
        label.textContent = formatSpeedLabel(settings.speedScale);

        const slider = document.createElement("input");
        slider.type = "range";
        slider.className = "speed-slider";
        slider.min = "0.5";
        slider.max = "3";
        slider.step = "0.1";
        slider.value = String(settings.speedScale);
        slider.addEventListener("input", () => {
            const value = Number(slider.value);
            settings.speedScale = clamp(value, 0.5, 3);
            label.textContent = formatSpeedLabel(settings.speedScale);
            notifySettingsChange();
        });

        wrapper.appendChild(label);
        wrapper.appendChild(slider);
        return [wrapper];
    }

    function buildScoreDisplay() {
        const score = document.createElement("div");
        score.id = "score-display";
        score.textContent = `Score: ${scoreValue}`;
        return score;
    }

    function buildLivesDisplay() {
        const wrapper = document.createElement("div");
        wrapper.className = "lives-display";
        wrapper.setAttribute("aria-label", "Lives remaining");
        const hearts = [];
        for (let i = 0; i < MAX_LIVES; i += 1) {
            const heart = document.createElement("span");
            heart.className = "life-heart";
            heart.textContent = "❤";
            heart.dataset.active = "true";
            hearts.push(heart);
            wrapper.appendChild(heart);
        }
        livesContainer = hearts;
        return wrapper;
    }

    function buildGameOverBanner() {
        const banner = document.createElement("div");
        banner.id = "game-over-banner";
        banner.textContent = "Game Over";
        return banner;
    }

    function buildAnswerDisplay() {
        const display = document.createElement("div");
        display.id = "answer-display";
        display.textContent = "";
        return display;
    }

    function buildPrimaryButtons() {
        const play = document.createElement("button");
        play.className = "control-button primary-button";
        play.textContent = "Play";
        play.addEventListener("click", () => {
            playListeners.forEach((handler) => handler());
        });

        pauseButton = document.createElement("button");
        pauseButton.className = "control-button secondary-button";
        pauseButton.type = "button";
        pauseButton.disabled = true;
        pauseButton.addEventListener("click", () => {
            pauseListeners.forEach((handler) => handler());
        });
        updatePauseButton(false);

        return [play, pauseButton];
    }

    function handleSoundToggle() {
        soundToggleListeners.forEach((handler) => handler());
    }

    function updatePauseButton(isPaused) {
        if (!pauseButton) {
            return;
        }
        const paused = Boolean(isPaused);
        pauseButton.dataset.paused = paused ? "true" : "false";
        pauseButton.textContent = paused ? "Resume" : "Pause";
        pauseButton.title = paused ? "Resume game" : "Pause game";
        pauseButton.setAttribute("aria-pressed", paused ? "true" : "false");
    }

    function setPauseEnabled(isEnabled) {
        if (!pauseButton) {
            return;
        }
        pauseButton.disabled = !isEnabled;
    }

    function updateSoundButton(muted) {
        if (!soundButton) {
            return;
        }
        const isMuted = Boolean(muted);
        soundButton.dataset.muted = isMuted ? "true" : "false";
        soundButton.textContent = isMuted ? "🔇" : "🔊";
        soundButton.title = isMuted ? "Unmute" : "Mute";
        soundButton.setAttribute("aria-label", isMuted ? "Unmute audio" : "Mute audio");
    }

    function buildNumberPad() {
        const buttons = [
            { label: "7", action: () => triggerInput("7") },
            { label: "8", action: () => triggerInput("8") },
            { label: "9", action: () => triggerInput("9") },
            { label: "4", action: () => triggerInput("4") },
            { label: "5", action: () => triggerInput("5") },
            { label: "6", action: () => triggerInput("6") },
            { label: "1", action: () => triggerInput("1") },
            { label: "2", action: () => triggerInput("2") },
            { label: "3", action: () => triggerInput("3") },
            { label: "Clear", action: () => triggerClear(), classes: ["wide"] },
            { label: "0", action: () => triggerInput("0") },
            { label: "Delete", action: () => triggerDelete() },
            { label: "Enter", action: () => triggerEnter(), gridSpan: 3 }
        ];

        buttons.forEach((cfg) => {
            const btn = document.createElement("button");
            btn.className = "pad-button";
            btn.textContent = cfg.label;
            btn.addEventListener("click", () => cfg.action());
            if (cfg.gridSpan) {
                btn.style.gridColumn = `span ${cfg.gridSpan}`;
            }
            numberPad.appendChild(btn);
        });
    }

    function triggerInput(value) {
        if (typeof numpadHandlers.onInput === "function") {
            numpadHandlers.onInput(value);
        }
    }

    function triggerClear() {
        if (typeof numpadHandlers.onClear === "function") {
            numpadHandlers.onClear();
        }
    }

    function triggerDelete() {
        if (typeof numpadHandlers.onDelete === "function") {
            numpadHandlers.onDelete();
        }
    }

    function triggerEnter() {
        if (typeof numpadHandlers.onEnter === "function") {
            numpadHandlers.onEnter();
        }
    }

    function getSettings() {
        return {
            operations: Array.from(settings.operations),
            digits: Array.from(settings.digits).sort(),
            speedScale: settings.speedScale
        };
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function formatSpeedLabel(scale) {
        const rounded = scale.toFixed(1);
        if (scale <= 0.7) {
            return `Speed: ${rounded}x (Slow)`;
        }
        if (scale >= 2.5) {
            return `Speed: ${rounded}x (Fast)`;
        }
        if (scale >= 1.6) {
            return `Speed: ${rounded}x (Quick)`;
        }
        if (scale >= 1.1) {
            return `Speed: ${rounded}x (Normal)`;
        }
        return `Speed: ${rounded}x (Relaxed)`;
    }

    function setScore(value) {
        scoreValue = value;
        const scoreNode = document.getElementById("score-display");
        if (scoreNode) {
            scoreNode.textContent = `Score: ${value}`;
        }
    }

    function setAnswerText(text) {
        const display = document.getElementById("answer-display");
        if (display) {
            display.textContent = text;
        }
    }

    function setLivesRemaining(count) {
        const clamped = clamp(count, 0, MAX_LIVES);
        if (!Array.isArray(livesContainer)) {
            return;
        }
        livesContainer.forEach((heart, index) => {
            const isActive = index < clamped;
            heart.dataset.active = isActive ? "true" : "false";
        });
    }

    function setGameOverVisible(isVisible) {
        const banner = document.getElementById("game-over-banner");
        if (banner) {
            banner.style.display = isVisible ? "block" : "none";
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const operationsSection = createControlSection("Operations", buildOperationsControls());
        const digitsSection = createControlSection("Digits", buildDigitControls());
        const speedSection = createControlSection("Speed", buildSpeedControls());
        const buttonSection = document.createElement("div");
        buttonSection.className = "control-group";
        buildPrimaryButtons().forEach((btn) => buttonSection.appendChild(btn));

    const livesDisplay = buildLivesDisplay();
    const scoreDisplay = buildScoreDisplay();
        const gameOverBanner = buildGameOverBanner();
        const answerDisplay = buildAnswerDisplay();

        soundButton = document.createElement("button");
        soundButton.className = "control-button sound-toggle";
        soundButton.type = "button";
        soundButton.addEventListener("click", () => handleSoundToggle());
        updateSoundButton(false);

        topPanel.appendChild(operationsSection);
        topPanel.appendChild(digitsSection);
        topPanel.appendChild(speedSection);
        topPanel.appendChild(buttonSection);
    topPanel.appendChild(answerDisplay);
    topPanel.appendChild(livesDisplay);
        topPanel.appendChild(scoreDisplay);
        topPanel.appendChild(soundButton);
        topPanel.appendChild(gameOverBanner);

        buildNumberPad();

        if (window.GameAudio && typeof window.GameAudio.isMuted === "function") {
            updateSoundButton(window.GameAudio.isMuted());
            window.GameAudio.onMuteChange((value) => updateSoundButton(value));
        }
    });

    window.GameUI = {
        getSettings,
        onSettingsChanged(handler) {
            if (typeof handler === "function") {
                settingsListeners.add(handler);
                return () => settingsListeners.delete(handler);
            }
            return () => {};
        },
        setPlayHandler(handler) {
            if (typeof handler === "function") {
                playListeners.add(handler);
                return () => playListeners.delete(handler);
            }
            return () => {};
        },
        setPauseHandler(handler) {
            if (typeof handler === "function") {
                pauseListeners.add(handler);
                return () => pauseListeners.delete(handler);
            }
            return () => {};
        },
        setSoundToggleHandler(handler) {
            if (typeof handler === "function") {
                soundToggleListeners.add(handler);
                return () => soundToggleListeners.delete(handler);
            }
            return () => {};
        },
        setNumpadHandlers(handlers) {
            numpadHandlers.onInput = handlers.onInput || null;
            numpadHandlers.onClear = handlers.onClear || null;
            numpadHandlers.onDelete = handlers.onDelete || null;
            numpadHandlers.onEnter = handlers.onEnter || null;
        },
        setScore,
        setAnswerText,
        showGameOver: setGameOverVisible,
        setSoundMuted: updateSoundButton,
        setPauseState: updatePauseButton,
        setPauseEnabled,
        setLives: setLivesRemaining
    };
})();
