local resourceName = GetCurrentResourceName()

-- --------------------------------------------------------
-- Action Keys
-- --------------------------------------------------------
local activeNotifications = {}
local keyLoopRunning = false

local function StartKeyLoop()
    if keyLoopRunning then return end
    keyLoopRunning = true

    CreateThread(function()
        while true do
            if next(activeNotifications) == nil then
                keyLoopRunning = false
                break
            end

            Wait(0)

            for notificationId, data in pairs(activeNotifications) do
                if data.active then
                    for keyHash, keyData in pairs(data.keyActions) do
                        if IsControlJustPressed(0, keyHash) then
                            SendNUIMessage({
                                type = 'BLN_NOTIFY_KEY_PRESSED',
                                notificationId = notificationId,
                                key = keyData.keyName,
                                placement = data.placement
                            })
                            TriggerEvent('bln_notify:keyPressed', keyData.action)
                        end
                    end
                end
            end
        end
    end)
end

local function RegisterNotificationKeys(notificationId, keyActions, placement)
    if not keyActions then return end

    if activeNotifications[notificationId] then
        return
    end

    local validKeyActions = {}
    for keyName, action in pairs(keyActions) do
        local keyHash = Keys[string.upper(keyName)]
        if keyHash then
            validKeyActions[keyHash] = {
                action = action,
                keyName = string.upper(keyName)
            }
        else
            print(string.format("Warning: Invalid key name '%s' for notification", keyName))
        end
    end

    activeNotifications[notificationId] = {
        keyActions = validKeyActions,
        active = true,
        placement = placement
    }

    StartKeyLoop()

    return true
end

local function RemoveNotificationKeys(notificationId)
    if activeNotifications[notificationId] then
        activeNotifications[notificationId].active = false
        activeNotifications[notificationId] = nil
    end
end

-- --------------------------------------------------------
-- Notification System
-- --------------------------------------------------------

local function SendNotification(options, template)
    if type(options) ~= "table" and type(template) ~= "table" then
        return print("Error: options or template must be a table")
    end

    local finalOptions = {}

    if template and type(template) == "string" and Config.Templates[template] then
        for k, v in pairs(Config.Templates[template]) do
            finalOptions[k] = v
        end
    end

    for k, v in pairs(options) do
        finalOptions[k] = v
    end

    local notificationId = finalOptions.uniqueId or (GetGameTimer() .. math.random(1000000) .. GetPlayerServerId(PlayerId()))

    finalOptions.uniqueId = notificationId

    local isNewKeyRegistration
    if finalOptions.keyActions then
        isNewKeyRegistration = RegisterNotificationKeys(notificationId, finalOptions.keyActions, finalOptions.placement)
    end

    SendNUIMessage({
        type = "BLN_NOTIFY",
        options = finalOptions
    })

    if finalOptions.duration and isNewKeyRegistration then
        SetTimeout(finalOptions.duration, function()
            RemoveNotificationKeys(notificationId)
        end)
    end
end

RegisterNuiCallback("playSound", function(data, cb)
    if data.sound and data.soundSet then
        PlaySoundFrontend(data.sound, data.soundSet, true, 0)
    else
        local sound = "INFO_HIDE"
        local soundSet = "Ledger_Sounds"
        PlaySoundFrontend(sound, soundSet, true, 0)
    end
    cb("ok")
end)

RegisterNetEvent(resourceName .. ":send")
AddEventHandler(resourceName .. ":send", function(options, template)
    SendNotification(options, template)
end)

exports("send", function(options, template)
    SendNotification(options, template)
end)

exports("tip", function(message, duration, placement, sound, soundSet)
    SendNotification({
        title = message,
        duration = duration or 5000,
        placement = placement or 'middle-right',
        useBackground = false,
        customSound = {
            sound = sound or "INFO_SHOW",
            soundSet = soundSet or "Ledger_Sounds"
        }
    })
end)
