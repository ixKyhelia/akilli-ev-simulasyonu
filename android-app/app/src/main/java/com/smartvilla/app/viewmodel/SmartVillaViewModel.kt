package com.smartvilla.app.viewmodel

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import com.smartvilla.app.data.FirebaseVillaRepository
import com.smartvilla.app.model.CameraFeedState
import com.smartvilla.app.model.VillaState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class SmartVillaViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = application.getSharedPreferences("smart_villa_prefs", Context.MODE_PRIVATE)
    private val repository = FirebaseVillaRepository()

    val villaState: StateFlow<VillaState> = repository.villaState
    val connected: StateFlow<Boolean> = repository.connected
    val cameraFeed: StateFlow<CameraFeedState?> = repository.cameraFeed

    private val _isAuthenticated = MutableStateFlow(prefs.getBoolean(KEY_REMEMBER_ME, false))
    val isAuthenticated: StateFlow<Boolean> = _isAuthenticated.asStateFlow()

    init {
        if (_isAuthenticated.value) {
            repository.start()
        }
    }

    override fun onCleared() {
        super.onCleared()
        repository.setCameraRequest("none")
        repository.stop()
    }

    fun login(email: String, password: String, rememberMe: Boolean): Boolean {
        val valid = email.trim().lowercase() == "md7370028@gmail.com" && password == "M.D.4512"
        if (!valid) return false
        prefs.edit().putBoolean(KEY_REMEMBER_ME, rememberMe).apply()
        _isAuthenticated.value = true
        repository.start()
        return true
    }

    fun logout() {
        prefs.edit().putBoolean(KEY_REMEMBER_ME, false).apply()
        repository.setCameraRequest("none")
        repository.stop()
        _isAuthenticated.value = false
    }

    fun setRoomDevice(roomKey: String, deviceKey: String, value: Boolean) =
        repository.setRoomDevice(roomKey, deviceKey, value)

    fun setRoomTemp(roomKey: String, temp: Int) =
        repository.setRoomTemp(roomKey, temp)

    fun setHeatingTargetTemp(temp: Int) =
        repository.setHeatingTargetTemp(temp)

    fun setGate(gateKey: String, open: Boolean) =
        repository.setGate(gateKey, open)

    fun setFrontDoor(open: Boolean) =
        repository.setFrontDoor(open)

    fun closeAllDoors() =
        repository.closeAllDoors()

    fun setGardenLights(on: Boolean) =
        repository.setGardenLights(on)

    fun setGardenSprinklers(on: Boolean) =
        repository.setGardenSprinklers(on)

    fun setPoolLight(on: Boolean) =
        repository.setPoolLight(on)

    fun setPoolCirculation(on: Boolean) =
        repository.setPoolCirculation(on)

    fun setPoolAction(action: String) =
        repository.setPoolAction(action)

    fun triggerAwayMode() =
        repository.triggerAwayMode()

    fun requestCamera(camId: String) =
        repository.setCameraRequest(camId)

    companion object {
        private const val KEY_REMEMBER_ME = "remember_me"
    }
}
