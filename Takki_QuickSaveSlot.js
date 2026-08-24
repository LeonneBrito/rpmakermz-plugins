//=============================================================================
// Takki_QuickSaveSlot.js
//=============================================================================

/*:
 * @target MZ
 * @plugindesc v1.0.0 Quick save/load to a dedicated slot via hotkey, without opening the save menu.
 * @author Takki
 * @url https://github.com/LeonneBrito/rpmakermz-plugins
 *
 * @help Takki_QuickSaveSlot.js
 *
 * Adds a hotkey to instantly save/load the game to a single, dedicated
 * save slot, without opening the Save/Load menu.
 *
 * -----------------------------------------------------------------------
 * Notes
 * -----------------------------------------------------------------------
 * - The quick save slot is separate from the player's normal save files
 *   and from the autosave slot, so it will never overwrite them.
 * - Quick Save/Load only work on the map screen (not in menus, battle,
 *   or during events/messages), to avoid corrupting game state.
 * - Saving respects the normal save-disabled condition (e.g. plugins or
 *   events that call $gameSystem.disableSave()).
 *
 * -----------------------------------------------------------------------
 * Plugin Commands
 * -----------------------------------------------------------------------
 * "Quick Save" and "Quick Load" plugin commands are also available, in
 * case you want to trigger them from an event (e.g. a menu button).
 *
 * @param slotId
 * @text Save Slot ID
 * @desc Internal slot ID used for the quick save. Keep this higher
 * than your max save file count so it never collides with them.
 * @type number
 * @min 1
 * @max 999
 * @default 99
 *
 * @param saveKey
 * @text Quick Save Key
 * @desc Keyboard key that triggers a quick save.
 * @type select
 * @option F5
 * @option F6
 * @option F7
 * @option F8
 * @option F9
 * @option F10
 * @default F5
 *
 * @param loadKey
 * @text Quick Load Key
 * @desc Keyboard key that triggers a quick load.
 * @type select
 * @option F5
 * @option F6
 * @option F7
 * @option F8
 * @option F9
 * @option F10
 * @default F9
 *
 * @param enableSwitch
 * @text Enable Switch
 * @desc If set, Quick Save/Load only work while this switch is ON. Leave at 0 to always allow them.
 * @type switch
 * @default 0
 *
 * @param playSound
 * @text Play Sound
 * @desc Play the standard save/load sound effect when quick saving/loading.
 * @type boolean
 * @default true
 *
 * @param showToast
 * @text Show Toast Message
 * @desc Show a small on-screen message confirming the quick save/load.
 * @type boolean
 * @default true
 *
 * @param toastSaveText
 * @text Save Toast Text
 * @parent showToast
 * @desc Message shown after a successful quick save.
 * @default Quick Save complete
 *
 * @param toastLoadText
 * @text Load Toast Text
 * @parent showToast
 * @desc Message shown after a successful quick load.
 * @default Quick Load complete
 *
 * @param toastFailText
 * @text Failure Toast Text
 * @parent showToast
 * @desc Message shown when quick save/load cannot be performed.
 * @default Quick Save/Load unavailable
 *
 * @param toastDuration
 * @text Toast Duration
 * @parent showToast
 * @desc How long the toast message stays on screen, in frames (60 = 1 second).
 * @type number
 * @min 30
 * @default 90
 *
 * @command quickSave
 * @text Quick Save
 * @desc Saves the game to the dedicated quick save slot.
 *
 * @command quickLoad
 * @text Quick Load
 * @desc Loads the game from the dedicated quick save slot.
 */

(() => {
    "use strict";

    const pluginName = "Takki_QuickSaveSlot";
    const params = PluginManager.parameters(pluginName);

    const slotId = Number(params.slotId || 99);
    const enableSwitch = Number(params.enableSwitch || 0);
    const playSound = params.playSound === "true";
    const showToast = params.showToast === "true";
    const toastSaveText = String(params.toastSaveText || "Quick Save complete");
    const toastLoadText = String(params.toastLoadText || "Quick Load complete");
    const toastFailText = String(params.toastFailText || "Quick Save/Load unavailable");
    const toastDuration = Number(params.toastDuration || 90);

    const KEY_CODES = {
        F5: 116,
        F6: 117,
        F7: 118,
        F8: 119,
        F9: 120,
        F10: 121
    };

    const saveSymbol = "takkiQuickSave";
    const loadSymbol = "takkiQuickLoad";
    Input.keyMapper[KEY_CODES[String(params.saveKey || "F5")]] = saveSymbol;
    Input.keyMapper[KEY_CODES[String(params.loadKey || "F9")]] = loadSymbol;

    //-------------------------------------------------------------------------
    // Window_TakkiToast
    //
    // A small self-fading window used to confirm quick save/load actions.

    function Window_TakkiToast() {
        this.initialize(...arguments);
    }

    Window_TakkiToast.prototype = Object.create(Window_Base.prototype);
    Window_TakkiToast.prototype.constructor = Window_TakkiToast;

    Window_TakkiToast.prototype.initialize = function(text) {
        const width = 320;
        const height = 72;
        const rect = new Rectangle(Graphics.boxWidth - width - 16, 16, width, height);
        Window_Base.prototype.initialize.call(this, rect);
        this.opacity = 0;
        this.contentsOpacity = 0;
        this.backOpacity = 192;
        this._duration = toastDuration;
        this.refreshText(text);
    };

    Window_TakkiToast.prototype.refreshText = function(text) {
        this.contents.clear();
        this.drawText(text, 0, 0, this.contentsWidth(), "center");
    };

    Window_TakkiToast.prototype.update = function() {
        Window_Base.prototype.update.call(this);
        if (this._duration > 0) {
            this._duration--;
            const fadingOut = this._duration <= 15;
            const delta = fadingOut ? -32 : 32;
            this.contentsOpacity = this.contentsOpacity.clamp(0, 255) + delta;
            this.contentsOpacity = this.contentsOpacity.clamp(0, 255);
            this.opacity = this.contentsOpacity;
        }
    };

    Window_TakkiToast.prototype.isFinished = function() {
        return this._duration <= 0 && this.contentsOpacity <= 0;
    };

    //-------------------------------------------------------------------------
    // Takki.QuickSaveSlot logic

    const isFeatureEnabled = () => enableSwitch <= 0 || $gameSwitches.value(enableSwitch);

    const showTakkiToast = text => {
        const scene = SceneManager._scene;
        if (showToast && scene && scene._takkiShowToast) {
            scene._takkiShowToast(text);
        }
    };

    const canQuickSave = () => {
        return (
            isFeatureEnabled() &&
            $gameSystem.isSaveEnabled() &&
            !$gameMessage.isBusy() &&
            !$gameMap.isEventRunning()
        );
    };

    const canQuickLoad = () => {
        return isFeatureEnabled() && DataManager.savefileExists(slotId);
    };

    const executeQuickSave = () => {
        if (!canQuickSave()) {
            showTakkiToast(toastFailText);
            return;
        }
        const previousSavefileId = $gameSystem.savefileId();
        $gameSystem.setSavefileId(slotId);
        $gameSystem.onBeforeSave();
        DataManager.saveGame(slotId)
            .then(() => {
                $gameSystem.setSavefileId(previousSavefileId);
                if (playSound) SoundManager.playSave();
                showTakkiToast(toastSaveText);
            })
            .catch(() => {
                $gameSystem.setSavefileId(previousSavefileId);
                SoundManager.playBuzzer();
                showTakkiToast(toastFailText);
            });
    };

    const executeQuickLoad = () => {
        if (!canQuickLoad()) {
            SoundManager.playBuzzer();
            showTakkiToast(toastFailText);
            return;
        }
        DataManager.loadGame(slotId)
            .then(() => {
                if (playSound) SoundManager.playLoad();
                if ($gameSystem.versionId() !== $dataSystem.versionId) {
                    const mapId = $gameMap.mapId();
                    const x = $gamePlayer.x;
                    const y = $gamePlayer.y;
                    $gamePlayer.reserveTransfer(mapId, x, y);
                    $gamePlayer.requestMapReload();
                }
                SceneManager.goto(Scene_Map);
                $gameSystem.onAfterLoad();
            })
            .catch(() => {
                SoundManager.playBuzzer();
                showTakkiToast(toastFailText);
            });
    };

    PluginManager.registerCommand(pluginName, "quickSave", executeQuickSave);
    PluginManager.registerCommand(pluginName, "quickLoad", executeQuickLoad);

    //-------------------------------------------------------------------------
    // Scene_Map

    const _Scene_Map_initialize = Scene_Map.prototype.initialize;
    Scene_Map.prototype.initialize = function() {
        _Scene_Map_initialize.call(this);
        this._takkiToastWindow = null;
    };

    const _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _Scene_Map_update.call(this);
        this.updateTakkiQuickSaveSlot();
        this.updateTakkiToast();
    };

    Scene_Map.prototype.updateTakkiQuickSaveSlot = function() {
        if (this.isBusy() || SceneManager.isSceneChanging()) return;
        if (Input.isTriggered(saveSymbol)) {
            executeQuickSave();
        } else if (Input.isTriggered(loadSymbol)) {
            executeQuickLoad();
        }
    };

    Scene_Map.prototype._takkiShowToast = function(text) {
        if (this._takkiToastWindow) {
            this.removeChild(this._takkiToastWindow);
        }
        this._takkiToastWindow = new Window_TakkiToast(text);
        this.addWindow(this._takkiToastWindow);
    };

    Scene_Map.prototype.updateTakkiToast = function() {
        const toast = this._takkiToastWindow;
        if (toast && toast.isFinished()) {
            this.removeChild(toast);
            this._takkiToastWindow = null;
        }
    };
})();
