function onEvent(name, value1, value2)
    if name == 'FlashHUD' then
        cameraFlash('camHUD', value1, value2, true)
    end
end