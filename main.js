(function bootstrap(global) {
    let gameInstance = null;

    function getRegisteredScenes() {
        return {
            MenuScene: global.MenuScene,
            GameScene: global.GameScene,
            GameOverScene: global.GameOverScene
        };
    }

    function createGameIfReady(retryCount = 0) {
        if (gameInstance) {
            return gameInstance;
        }

        const { MenuScene, GameScene, GameOverScene } = getRegisteredScenes();
        if (!MenuScene || !GameScene || !GameOverScene) {
            if (retryCount < 20) {
                setTimeout(() => createGameIfReady(retryCount + 1), 50);
            } else {
                console.error("Unable to bootstrap Phaser scenes. Check script loading order.");
            }
            return null;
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
        setupUIBindings();
        return gameInstance;
    }

    function setupUIBindings() {
        if (!global.GameUI) {
            return;
        }

        const ensureGame = () => {
            if (!gameInstance) {
                createGameIfReady();
            }
            return gameInstance;
        };

        const startGame = () => {
            const instance = ensureGame();
            if (!instance) {
                return;
            }
            const scenes = instance.scene;
            scenes.start("GameScene");
        };

        global.GameUI.setPlayHandler(startGame);
        if (global.GameAudio) {
            global.GameUI.setSoundToggleHandler(() => global.GameAudio.toggleMute());
            global.GameAudio.onMuteChange((muted) => {
                if (global.GameUI && typeof global.GameUI.setSoundMuted === "function") {
                    global.GameUI.setSoundMuted(muted);
                }
            });
            if (typeof global.GameAudio.isMuted === "function" && typeof global.GameUI.setSoundMuted === "function") {
                global.GameUI.setSoundMuted(global.GameAudio.isMuted());
            }
        }
    }

    global.addEventListener("DOMContentLoaded", () => createGameIfReady());
    global.addEventListener("load", () => createGameIfReady());
})(window);
