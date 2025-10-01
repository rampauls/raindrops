class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: "MenuScene" });
    }

    create() {
        if (window.GameAudio) {
            window.GameAudio.registerScene(this);
            window.GameAudio.stopMusic();
        }
        this.drawBackdrop();
        this.drawWater();

        this.add.text(this.scale.width / 2, 150, "Math Raindrop Challenge", {
            fontFamily: "Arial",
            fontSize: "52px",
            fontStyle: "bold",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 260, "Set your options above and press Play", {
            fontFamily: "Arial",
            fontSize: "26px",
            color: "#0e4164"
        }).setOrigin(0.5);

        this.add.text(this.scale.width / 2, 320, "Answer equations via keypad or keyboard", {
            fontFamily: "Arial",
            fontSize: "22px",
            color: "#0e4164"
        }).setOrigin(0.5);

        if (window.GameUI) {
            window.GameUI.setScore(0);
            window.GameUI.showGameOver(false);
            window.GameUI.setAnswerText("");
                window.GameUI.setLives(3);
            window.GameUI.setPauseEnabled(false);
            window.GameUI.setPauseState(false);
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

    drawWater() {
        const waterHeight = 120;
        const waterGraphics = this.add.graphics();
        waterGraphics.fillStyle(0x2e88c7, 0.9);
        waterGraphics.fillRect(0, this.scale.height - waterHeight, this.scale.width, waterHeight);
        waterGraphics.fillStyle(0xffffff, 0.1);
        for (let i = 0; i < 5; i += 1) {
            const waveY = this.scale.height - waterHeight + i * 20;
            waterGraphics.fillRect(0, waveY, this.scale.width, 4);
        }
    }
}

(function registerMenuScene(global) {
    global.MenuScene = MenuScene;
})(window);
