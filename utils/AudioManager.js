(function initializeAudioManager(global) {
    const SOUND_KEYS = {
        pop: "sfx-pop",
        splash: "sfx-splash",
        gameOver: "sfx-gameover",
        music: "bgm-track"
    };

    const state = {
        hasPreloaded: false,
        scene: null,
        music: null,
        isMuted: false,
        shouldPlayMusic: false,
        effectsVolume: 0.4,
        musicVolume: 0.25,
        muteListeners: new Set(),
        resumeOnUnpause: null
    };

    function notifyMuteChange() {
        state.muteListeners.forEach((listener) => {
            try {
                listener(state.isMuted);
            } catch (error) {
                console.warn("GameAudio mute listener error", error);
            }
        });
    }

    function cacheExists(scene, key) {
        if (!scene || !scene.cache || !scene.cache.audio) {
            return false;
        }
        return scene.cache.audio.exists(key);
    }

    function preload(scene) {
        if (!scene || state.hasPreloaded) {
            return;
        }
        scene.load.audio(SOUND_KEYS.pop, [
            "assets/sounds/pop.mp3",
            "assets/sounds/pop.wav"
        ]);
        scene.load.audio(SOUND_KEYS.splash, [
            "assets/sounds/splash.mp3",
            "assets/sounds/splash.wav"
        ]);
        scene.load.audio(SOUND_KEYS.music, "assets/sounds/bgmusic.mp3");
        state.hasPreloaded = true;
    }

    function registerScene(scene) {
        state.scene = scene;
        if (!scene || !scene.sound) {
            return;
        }
        scene.sound.mute = state.isMuted;
        ensureMusicInstance();
    }

    function ensureMusicInstance() {
        const scene = state.scene;
        if (!scene || !scene.sound || !cacheExists(scene, SOUND_KEYS.music)) {
            return;
        }
        const existing = scene.sound.get(SOUND_KEYS.music);
        if (existing) {
            state.music = existing;
        } else if (!state.music) {
            state.music = scene.sound.add(SOUND_KEYS.music, {
                loop: true,
                volume: state.musicVolume
            });
        }
        if (state.music) {
            state.music.setMute(state.isMuted || !state.shouldPlayMusic);
        }
    }

    function playEffect(key) {
        const scene = state.scene;
        if (!scene || !scene.sound || !cacheExists(scene, key)) {
            return;
        }
        scene.sound.play(key, {
            volume: state.effectsVolume,
            mute: state.isMuted
        });
    }

    function playPop() {
        playEffect(SOUND_KEYS.pop);
    }

    function playSplash() {
        playEffect(SOUND_KEYS.splash);
    }

    function playGameOver() {
        // Intentionally silent; placeholder retained for future use.
    }

    function startMusic() {
        const scene = state.scene;
        state.shouldPlayMusic = true;
        if (!scene || !scene.sound || !cacheExists(scene, SOUND_KEYS.music)) {
            return;
        }
        ensureMusicInstance();
        if (state.music && !state.music.isPlaying) {
            state.music.setMute(state.isMuted);
            state.music.setVolume(state.musicVolume);
            state.music.play({ loop: true });
        }
        state.resumeOnUnpause = null;
    }

    function stopMusic() {
        state.shouldPlayMusic = false;
        if (state.music && state.music.isPlaying) {
            state.music.stop();
        }
        if (state.music) {
            state.music.setMute(true);
        }
        state.resumeOnUnpause = null;
    }

    function pauseMusic() {
        if (!state.music) {
            return;
        }
        if (!state.shouldPlayMusic) {
            state.resumeOnUnpause = null;
            return;
        }
        const sound = state.music;
        let resumeData = null;
        if (sound.isPlaying || sound.isPaused) {
            const rawSeek = typeof sound.seek === "number" ? sound.seek : Number(sound.seek);
            let seekPosition = Number.isFinite(rawSeek) ? rawSeek : 0;
            const duration = typeof sound.duration === "number" && sound.duration > 0 ? sound.duration : null;
            if (duration) {
                seekPosition %= duration;
            }
            if (seekPosition < 0) {
                seekPosition = 0;
            }
            resumeData = { seek: seekPosition };
        }
    sound.stop();
        state.resumeOnUnpause = resumeData;
    }

    function resumeMusic() {
        if (!state.music) {
            return;
        }
        if (!state.shouldPlayMusic) {
            state.resumeOnUnpause = null;
            return;
        }
        const sound = state.music;
        const resumeData = state.resumeOnUnpause;
        state.resumeOnUnpause = null;
        sound.stop();
        if (!resumeData) {
            return;
        }
        const config = {
            loop: true,
            volume: state.musicVolume
        };
        if (typeof resumeData.seek === "number" && resumeData.seek >= 0) {
            config.seek = resumeData.seek;
        }
        sound.setMute(state.isMuted);
        sound.play(config);
        sound.setVolume(state.musicVolume);
        sound.setMute(state.isMuted);
    }

    function setMute(nextValue) {
        state.isMuted = Boolean(nextValue);
        if (state.scene && state.scene.sound) {
            state.scene.sound.mute = state.isMuted;
        }
        if (state.music) {
            state.music.setMute(state.isMuted || !state.shouldPlayMusic);
        }
        notifyMuteChange();
    }

    function toggleMute() {
        setMute(!state.isMuted);
        return state.isMuted;
    }

    function onMuteChange(handler) {
        if (typeof handler === "function") {
            state.muteListeners.add(handler);
            return () => state.muteListeners.delete(handler);
        }
        return () => {};
    }

    global.GameAudio = {
        preload,
        registerScene,
        playPop,
        playSplash,
        playGameOver,
        startMusic,
        stopMusic,
        pauseMusic,
        resumeMusic,
        toggleMute,
        setMute,
        isMuted() {
            return state.isMuted;
        },
        onMuteChange
    };
})(window);
