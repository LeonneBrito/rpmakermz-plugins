//=============================================================================
// Takki_BattleSkipToggle.js
//=============================================================================

/*:
 * @target MZ
 * @plugindesc v1.0.0 Adds a toggle button to speed up/skip battle animations, action movement and log waits.
 * @author Takki
 * @url https://github.com/LeonneBrito/rpmakermz-plugins
 *
 * @help Takki_BattleSkipToggle.js
 *
 * Adds a hotkey (and optional plugin commands) that toggles a "fast
 * battle" mode: while active, action animations, battler movement and
 * the battle log's message waits all run at a configurable multiplied
 * speed, so battles are much faster to get through.
 *
 * -----------------------------------------------------------------------
 * How it differs from holding OK/Shift
 * -----------------------------------------------------------------------
 * RPG Maker MZ already fast-forwards message waits by 3x while you hold
 * OK or Shift, but it does NOT speed up animation effects or battler
 * movement, and it requires holding the key the whole time. This plugin
 * adds a real toggle (press once, stays on) and actually speeds up the
 * animation effects and movement too, using the Speed Multiplier below.
 *
 * -----------------------------------------------------------------------
 * Notes
 * -----------------------------------------------------------------------
 * - Damage popups are intentionally left at normal speed so numbers
 *   stay readable even with skip mode on.
 * - If "Persist Per Save" is on, the toggle state is stored with the
 *   save file and restored automatically. Otherwise it resets to the
 *   default state at the start of every battle.
 *
 * @param toggleKey
 * @text Toggle Key
 * @desc Keyboard key that toggles fast battle mode on/off.
 * @type select
 * @option TAB
 * @option Q
 * @option E
 * @option R
 * @option C
 * @option X
 * @option Z
 * @default TAB
 *
 * @param speedMultiplier
 * @text Speed Multiplier
 * @desc How many times faster animations, movement and log waits run while fast battle mode is on.
 * @type number
 * @min 2
 * @max 20
 * @default 4
 *
 * @param defaultOn
 * @text Default On
 * @desc Whether fast battle mode starts enabled by default.
 * @type boolean
 * @default false
 *
 * @param persistPerSave
 * @text Persist Per Save
 * @desc If true, the toggle state is saved with the game and remembered. If false, it resets every battle.
 * @type boolean
 * @default true
 *
 * @param showIndicator
 * @text Show Indicator
 * @desc Show a small on-screen indicator while fast battle mode is active.
 * @type boolean
 * @default true
 *
 * @param indicatorText
 * @text Indicator Text
 * @parent showIndicator
 * @desc Text shown by the indicator while fast battle mode is active.
 * @default >> FAST BATTLE
 *
 * @command setBattleSkip
 * @text Set Fast Battle Mode
 * @desc Forces fast battle mode on or off from an event.
 *
 * @arg enabled
 * @text Enabled
 * @type boolean
 * @default true
 */

(() => {
    "use strict";

    const pluginName = "Takki_BattleSkipToggle";
    const params = PluginManager.parameters(pluginName);

    const speedMultiplier = Math.max(2, Number(params.speedMultiplier || 4));
    const defaultOn = params.defaultOn === "true";
    const persistPerSave = params.persistPerSave === "true";
    const showIndicator = params.showIndicator === "true";
    const indicatorText = String(params.indicatorText || ">> FAST BATTLE");

    const KEY_CODES = {
        TAB: 9,
        Q: 81,
        E: 69,
        R: 82,
        C: 67,
        X: 88,
        Z: 90
    };

    const toggleSymbol = "takkiBattleSkipToggle";
    Input.keyMapper[KEY_CODES[String(params.toggleKey || "TAB")]] = toggleSymbol;

    const isSkipActive = () => $gameSystem && $gameSystem.isTakkiBattleSkipOn();

    //-------------------------------------------------------------------------
    // Game_System
    //
    // Stores the toggle state so it can persist with the save file.

    const _Game_System_initialize = Game_System.prototype.initialize;
    Game_System.prototype.initialize = function() {
        _Game_System_initialize.call(this);
        this._takkiBattleSkip = defaultOn;
    };

    Game_System.prototype.isTakkiBattleSkipOn = function() {
        return !!this._takkiBattleSkip;
    };

    Game_System.prototype.setTakkiBattleSkipOn = function(value) {
        this._takkiBattleSkip = !!value;
    };

    //-------------------------------------------------------------------------
    // Plugin Commands

    PluginManager.registerCommand(pluginName, "setBattleSkip", args => {
        $gameSystem.setTakkiBattleSkipOn(args.enabled === "true");
    });

    //-------------------------------------------------------------------------
    // Window_BattleLog
    //
    // Speeds up the message wait counter beyond the default 3x fast-forward.

    Window_BattleLog.prototype.updateWaitCount = function() {
        if (this._waitCount > 0) {
            const rate = isSkipActive()
                ? speedMultiplier
                : this.isFastForward()
                ? 3
                : 1;
            this._waitCount -= rate;
            if (this._waitCount < 0) {
                this._waitCount = 0;
            }
            return true;
        }
        return false;
    };

    //-------------------------------------------------------------------------
    // Sprite_Animation
    //
    // Speeds up the actual effect playback and its sound/flash timings.

    const _Sprite_Animation_updateEffectGeometry =
        Sprite_Animation.prototype.updateEffectGeometry;
    Sprite_Animation.prototype.updateEffectGeometry = function() {
        _Sprite_Animation_updateEffectGeometry.call(this);
        if (this._handle && isSkipActive()) {
            this._handle.setSpeed((this._animation.speed / 100) * speedMultiplier);
        }
    };

    Sprite_Animation.prototype.updateMain = function() {
        const rate = isSkipActive() ? speedMultiplier : 1;
        const previousFrame = this._frameIndex;
        this._frameIndex += rate;
        this.processSoundTimings(previousFrame);
        this.processFlashTimings(previousFrame);
        this.checkEnd();
    };

    Sprite_Animation.prototype.processSoundTimings = function(previousFrame) {
        const from = previousFrame === undefined ? this._frameIndex - 1 : previousFrame;
        for (const timing of this._animation.soundTimings) {
            if (timing.frame > from && timing.frame <= this._frameIndex) {
                AudioManager.playSe(timing.se);
            }
        }
    };

    Sprite_Animation.prototype.processFlashTimings = function(previousFrame) {
        const from = previousFrame === undefined ? this._frameIndex - 1 : previousFrame;
        for (const timing of this._animation.flashTimings) {
            if (timing.frame > from && timing.frame <= this._frameIndex) {
                this._flashColor = timing.color.clone();
                this._flashDuration = timing.duration;
            }
        }
    };

    //-------------------------------------------------------------------------
    // Sprite_Battler
    //
    // Speeds up battler movement (step forward/back for attacks, etc).

    const _Sprite_Battler_updateMove = Sprite_Battler.prototype.updateMove;
    Sprite_Battler.prototype.updateMove = function() {
        if (this._movementDuration > 0 && isSkipActive()) {
            const steps = Math.min(speedMultiplier, this._movementDuration);
            for (let i = 0; i < steps; i++) {
                _Sprite_Battler_updateMove.call(this);
            }
        } else {
            _Sprite_Battler_updateMove.call(this);
        }
    };

    //-------------------------------------------------------------------------
    // Window_TakkiBattleSkipIndicator

    function Window_TakkiBattleSkipIndicator() {
        this.initialize(...arguments);
    }

    Window_TakkiBattleSkipIndicator.prototype = Object.create(Window_Base.prototype);
    Window_TakkiBattleSkipIndicator.prototype.constructor = Window_TakkiBattleSkipIndicator;

    Window_TakkiBattleSkipIndicator.prototype.initialize = function() {
        const width = 140;
        const height = 44;
        const rect = new Rectangle(Graphics.boxWidth - width - 16, 16, width, height);
        Window_Base.prototype.initialize.call(this, rect);
        this.padding = 8;
        this.createContents();
        this.backOpacity = 160;
        this.refresh();
        this.refreshVisibility();
    };

    Window_TakkiBattleSkipIndicator.prototype.lineHeight = function() {
        return 24;
    };

    Window_TakkiBattleSkipIndicator.prototype.refresh = function() {
        this.contents.clear();
        this.resetFontSettings();
        this.contents.fontSize = 16;
        this.drawText(indicatorText, 0, 0, this.contentsWidth(), "center");
    };

    Window_TakkiBattleSkipIndicator.prototype.refreshVisibility = function() {
        this.visible = isSkipActive();
    };

    //-------------------------------------------------------------------------
    // Scene_Battle

    const _Scene_Battle_create = Scene_Battle.prototype.create;
    Scene_Battle.prototype.create = function() {
        _Scene_Battle_create.call(this);
        if (!persistPerSave) {
            $gameSystem.setTakkiBattleSkipOn(defaultOn);
        }
        if (showIndicator) {
            this._takkiSkipIndicator = new Window_TakkiBattleSkipIndicator();
            this.addWindow(this._takkiSkipIndicator);
        }
    };

    const _Scene_Battle_update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function() {
        _Scene_Battle_update.call(this);
        if (Input.isTriggered(toggleSymbol)) {
            $gameSystem.setTakkiBattleSkipOn(!isSkipActive());
            SoundManager.playCursor();
        }
        if (this._takkiSkipIndicator) {
            this._takkiSkipIndicator.refreshVisibility();
        }
    };
})();
