class GameOverScene extends Phaser.Scene {
    constructor() {
        super({ key: "GameOverScene" });
    }

    create(data) {
        if (window.GameAudio) {
            window.GameAudio.registerScene(this);
            window.GameAudio.stopMusic();
        }
        this.drawBackdrop();
        this.addWaterLayer();

        const score = data?.score ?? 0;

        this.add.text(this.scale.width / 2, 190, "Game Over", {
            fontFamily: "Arial",
            fontSize: "64px",
            fontStyle: "bold",
            color: "#d32f2f"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 270, `Score: ${score}`, {
            fontFamily: "Arial",
            fontSize: "28px",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 320, "Click Play or Next to try again", {
            fontFamily: "Arial",
            fontSize: "22px",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.buildRestartButton();

        if (window.GameUI) {
            window.GameUI.showGameOver(true);
            window.GameUI.setScore(score);
            window.GameUI.setAnswerText("");
            window.GameUI.setLives(0);
            window.GameUI.setPauseEnabled(false);
            window.GameUI.setPauseState(false);
        }
    }

    buildRestartButton() {
        const width = 220;
        const height = 70;
        const centerX = this.scale.width / 2;
        const centerY = 400;

        const button = this.add.rectangle(centerX, centerY, width, height, 0x2da15c, 1)
            .setStrokeStyle(4, 0x186c3a)
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        const label = this.add.text(centerX, centerY, "Restart", {
            fontFamily: "Arial",
            fontSize: "30px",
            fontStyle: "bold",
            color: "#ffffff"
        }).setOrigin(0.5);

        button.on("pointerover", () => button.setFillStyle(0x38bc73, 1));
        button.on("pointerout", () => button.setFillStyle(0x2da15c, 1));
        button.on("pointerdown", () => {
            button.disableInteractive();
            this.scene.start("GameScene");
        });
        button.on("pointerup", () => button.setFillStyle(0x2da15c, 1));

        this.events.once("shutdown", () => {
            button.removeAllListeners();
            label.destroy();
        });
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
        const waterGraphics = this.add.graphics();
        waterGraphics.fillStyle(0x2e88c7, 0.9);
        waterGraphics.fillRect(0, this.scale.height - waterHeight, this.scale.width, waterHeight);
    }
}

(function registerGameOverScene(global) {
    global.GameOverScene = GameOverScene;
})(window);
