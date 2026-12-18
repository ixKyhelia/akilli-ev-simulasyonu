package com.smartvilla.app.data

import android.util.Log
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.DatabaseReference
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.smartvilla.app.AppConfig
import com.smartvilla.app.model.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class FirebaseVillaRepository {
    private val _villaState = MutableStateFlow(VillaState())
    val villaState: StateFlow<VillaState> = _villaState.asStateFlow()

    private val _connected = MutableStateFlow(false)
    val connected: StateFlow<Boolean> = _connected.asStateFlow()

    private val _cameraFeed = MutableStateFlow<CameraFeedState?>(null)
    val cameraFeed: StateFlow<CameraFeedState?> = _cameraFeed.asStateFlow()

    private var db: FirebaseDatabase? = null
    private var villaRef: DatabaseReference? = null
    private var connRef: DatabaseReference? = null
    private var camFeedRef: DatabaseReference? = null

    private var connListener: ValueEventListener? = null
    private var villaListener: ValueEventListener? = null
    private var camFeedListener: ValueEventListener? = null

    fun start() {
        if (villaRef != null) return
        try {
            val database = FirebaseDatabase.getInstance(AppConfig.FIREBASE_DATABASE_URL)
            db = database
            villaRef = database.getReference("villaState")
            connRef = database.getReference(".info/connected")
            camFeedRef = database.getReference("villaState/cameraFeed")

            connListener = object : ValueEventListener {
                override fun onDataChange(snapshot: DataSnapshot) {
                    _connected.value = (snapshot.value as? Boolean) ?: false
                }

                override fun onCancelled(error: DatabaseError) {
                    _connected.value = false
                }
            }
            connRef?.addValueEventListener(connListener!!)

            villaListener = object : ValueEventListener {
                override fun onDataChange(snapshot: DataSnapshot) {
                    if (!snapshot.exists()) return
                    try {
                        _villaState.value = parseVillaState(snapshot, _villaState.value)
                    } catch (e: Exception) {
                        Log.w("FirebaseVillaRepo", "Parse error: ${e.message}", e)
                    }
                }

                override fun onCancelled(error: DatabaseError) {
                    Log.w("FirebaseVillaRepo", "Sync cancelled: ${error.message}")
                }
            }
            villaRef?.addValueEventListener(villaListener!!)

            camFeedListener = object : ValueEventListener {
                override fun onDataChange(snapshot: DataSnapshot) {
                    if (!snapshot.exists()) return
                    val camId = snapString(snapshot.child("camId"), "")
                    val base64 = snapString(snapshot.child("imageBase64"), "")
                    val ts = snapLong(snapshot.child("timestamp"), 0L)
                    if (camId.isNotBlank() && base64.isNotBlank()) {
                        _cameraFeed.value = CameraFeedState(camId, base64, ts)
                    }
                }

                override fun onCancelled(error: DatabaseError) {}
            }
            camFeedRef?.addValueEventListener(camFeedListener!!)
        } catch (e: Exception) {
            Log.e("FirebaseVillaRepo", "Failed to start RTDB: ${e.message}", e)
            _connected.value = false
        }
    }

    fun stop() {
        connListener?.let { connRef?.removeEventListener(it) }
        villaListener?.let { villaRef?.removeEventListener(it) }
        camFeedListener?.let { camFeedRef?.removeEventListener(it) }
        connListener = null
        villaListener = null
        camFeedListener = null
        villaRef = null
    }

    private fun updateOptimistic(transform: (VillaState) -> VillaState) {
        val next = recalculateHvacAndStats(transform(_villaState.value))
        _villaState.value = next
    }

    private fun writePath(subPath: String, value: Any?) {
        try {
            villaRef?.child(subPath)?.setValue(value)
        } catch (e: Exception) {
            Log.w("FirebaseVillaRepo", "Write failed ($subPath): ${e.message}")
        }
    }

    private fun updatePatch(patch: Map<String, Any?>) {
        try {
            villaRef?.updateChildren(patch)
        } catch (e: Exception) {
            Log.w("FirebaseVillaRepo", "Patch failed: ${e.message}")
        }
    }

    fun setRoomDevice(roomKey: String, deviceKey: String, value: Boolean) {
        updateOptimistic { cur ->
            val r = cur.rooms
            val updatedRooms = when (roomKey) {
                "salon" -> r.copy(
                    salon = when (deviceKey) {
                        "light" -> r.salon.copy(light = value)
                        "tv" -> r.salon.copy(tv = value)
                        "climate" -> r.salon.copy(climate = value)
                        "fireplace" -> r.salon.copy(fireplace = value)
                        "curtains" -> r.salon.copy(curtains = value)
                        else -> r.salon
                    }
                )
                "kitchen" -> r.copy(
                    kitchen = when (deviceKey) {
                        "light" -> r.kitchen.copy(light = value)
                        "fridge" -> r.kitchen.copy(fridge = value)
                        "oven" -> r.kitchen.copy(oven = value)
                        "dishwasher" -> r.kitchen.copy(dishwasher = value)
                        "hood" -> r.kitchen.copy(hood = value)
                        else -> r.kitchen
                    }
                )
                "guest" -> r.copy(
                    guest = when (deviceKey) {
                        "light" -> r.guest.copy(light = value)
                        "heating" -> r.guest.copy(heating = value)
                        else -> r.guest
                    }
                )
                "utility" -> r.copy(
                    utility = when (deviceKey) {
                        "washer" -> r.utility.copy(washer = value)
                        "dryer" -> r.utility.copy(dryer = value)
                        "boiler" -> r.utility.copy(boiler = value)
                        else -> r.utility
                    }
                )
                "groundBath" -> r.copy(groundBath = r.groundBath.copy(light = value))
                "hall" -> r.copy(hall = r.hall.copy(light = value))
                "master" -> r.copy(
                    master = when (deviceKey) {
                        "light" -> r.master.copy(light = value)
                        "bedsideLamp" -> r.master.copy(bedsideLamp = value)
                        "bathLight" -> r.master.copy(bathLight = value)
                        "climate" -> r.master.copy(climate = value)
                        else -> r.master
                    }
                )
                "kids" -> r.copy(
                    kids = when (deviceKey) {
                        "light" -> r.kids.copy(light = value)
                        "heating" -> r.kids.copy(heating = value)
                        else -> r.kids
                    }
                )
                "office" -> r.copy(
                    office = when (deviceKey) {
                        "light" -> r.office.copy(light = value)
                        "pc" -> r.office.copy(pc = value)
                        else -> r.office
                    }
                )
                "terrace" -> r.copy(terrace = r.terrace.copy(light = value))
                else -> r
            }
            cur.copy(rooms = updatedRooms)
        }
        writePath("rooms/$roomKey/$deviceKey", value)
    }

    fun setRoomTemp(roomKey: String, temp: Int) {
        val clamped = temp.coerceIn(16, 30)
        updateOptimistic { cur ->
            val updatedRooms = when (roomKey) {
                "salon" -> cur.rooms.copy(salon = cur.rooms.salon.copy(temp = clamped))
                "master" -> cur.rooms.copy(master = cur.rooms.master.copy(temp = clamped))
                else -> cur.rooms
            }
            cur.copy(rooms = updatedRooms)
        }
        writePath("rooms/$roomKey/temp", clamped)
    }

    fun setHeatingTargetTemp(temp: Int) {
        val clamped = temp.coerceIn(16, 28)
        updateOptimistic { cur ->
            cur.copy(hvac = cur.hvac.copy(heatingTargetTemp = clamped))
        }
        writePath("hvac/heatingTargetTemp", clamped)
    }

    fun setGate(gateKey: String, open: Boolean) {
        updateOptimistic { cur ->
            val nextGates = when (gateKey) {
                "slidingGate" -> cur.gates.copy(slidingGate = open)
                "pedestrianGate" -> cur.gates.copy(pedestrianGate = open)
                else -> cur.gates
            }
            cur.copy(gates = nextGates)
        }
        writePath("gates/$gateKey", open)
    }

    fun setFrontDoor(open: Boolean) {
        updateOptimistic { cur ->
            cur.copy(doors = cur.doors.copy(frontDoor = open, frontDoorManual = open))
        }
        updatePatch(
            mapOf(
                "doors/frontDoor" to open,
                "doors/frontDoorManual" to open,
            )
        )
    }

    fun closeAllDoors() {
        val nextSeq = _villaState.value.doors.closeAllSeq + 1L
        updateOptimistic { cur ->
            cur.copy(
                gates = GatesState(slidingGate = false, pedestrianGate = false),
                doors = DoorsState(frontDoor = false, frontDoorManual = null, closeAllSeq = nextSeq),
            )
        }
        updatePatch(
            mapOf(
                "gates/slidingGate" to false,
                "gates/pedestrianGate" to false,
                "doors/frontDoor" to false,
                "doors/frontDoorManual" to null,
                "doors/closeAllSeq" to nextSeq,
            )
        )
    }

    fun setGardenLights(on: Boolean) {
        updateOptimistic { cur -> cur.copy(garden = cur.garden.copy(lights = on)) }
        writePath("garden/lights", on)
    }

    fun setGardenSprinklers(on: Boolean) {
        updateOptimistic { cur -> cur.copy(garden = cur.garden.copy(sprinklers = on)) }
        writePath("garden/sprinklers", on)
    }

    fun setPoolLight(on: Boolean) {
        updateOptimistic { cur -> cur.copy(pool = cur.pool.copy(light = on)) }
        writePath("pool/light", on)
    }

    fun setPoolCirculation(on: Boolean) {
        updateOptimistic { cur -> cur.copy(pool = cur.pool.copy(circulation = on)) }
        writePath("pool/circulation", on)
    }

    fun setPoolAction(action: String) {
        updateOptimistic { cur -> cur.copy(pool = cur.pool.copy(action = action)) }
        writePath("pool/action", action)
    }

    fun triggerAwayMode() {
        val cur = _villaState.value
        val nightGardenLights = cur.time.hour < 6.5 || cur.time.hour >= 19.0
        val nextSeq = cur.doors.closeAllSeq + 1L

        updateOptimistic { prev ->
            prev.copy(
                gates = GatesState(slidingGate = false, pedestrianGate = false),
                doors = DoorsState(frontDoor = false, frontDoorManual = null, closeAllSeq = nextSeq),
                pool = prev.pool.copy(light = false),
                garden = prev.garden.copy(lights = nightGardenLights, sprinklers = false),
                rooms = prev.rooms.copy(
                    salon = prev.rooms.salon.copy(
                        light = false,
                        tv = false,
                        climate = false,
                        fireplace = false,
                        curtains = false,
                    ),
                    kitchen = prev.rooms.kitchen.copy(
                        light = false,
                        oven = false,
                        hood = false,
                        dishwasher = false,
                    ),
                    guest = GuestState(light = false, heating = false),
                    utility = prev.rooms.utility.copy(washer = false, dryer = false),
                    groundBath = GroundBathState(light = false),
                    hall = HallState(light = false),
                    master = prev.rooms.master.copy(
                        light = false,
                        bedsideLamp = false,
                        bathLight = false,
                        climate = false,
                    ),
                    kids = KidsState(light = false, heating = false),
                    office = OfficeState(light = false, pc = false),
                    terrace = TerraceState(light = false),
                ),
            )
        }

        updatePatch(
            mapOf(
                "gates/slidingGate" to false,
                "gates/pedestrianGate" to false,
                "doors/frontDoor" to false,
                "doors/frontDoorManual" to null,
                "doors/closeAllSeq" to nextSeq,
                "pool/light" to false,
                "garden/lights" to nightGardenLights,
                "garden/sprinklers" to false,
                "rooms/salon/light" to false,
                "rooms/salon/tv" to false,
                "rooms/salon/climate" to false,
                "rooms/salon/fireplace" to false,
                "rooms/salon/curtains" to false,
                "rooms/kitchen/light" to false,
                "rooms/kitchen/oven" to false,
                "rooms/kitchen/hood" to false,
                "rooms/kitchen/dishwasher" to false,
                "rooms/guest/light" to false,
                "rooms/guest/heating" to false,
                "rooms/utility/washer" to false,
                "rooms/utility/dryer" to false,
                "rooms/groundBath/light" to false,
                "rooms/hall/light" to false,
                "rooms/master/light" to false,
                "rooms/master/bedsideLamp" to false,
                "rooms/master/bathLight" to false,
                "rooms/master/climate" to false,
                "rooms/kids/light" to false,
                "rooms/kids/heating" to false,
                "rooms/office/light" to false,
                "rooms/office/pc" to false,
                "rooms/terrace/light" to false,
            )
        )
    }

    fun setCameraRequest(camId: String) {
        writePath("cameraRequest/activeCam", camId)
    }

    private fun parseVillaState(root: DataSnapshot, cur: VillaState): VillaState {
        val gatesSnap = root.child("gates")
        val gates = GatesState(
            slidingGate = snapBool(gatesSnap.child("slidingGate"), cur.gates.slidingGate),
            pedestrianGate = snapBool(gatesSnap.child("pedestrianGate"), cur.gates.pedestrianGate),
        )

        val doorsSnap = root.child("doors")
        val frontDoorManualVal = doorsSnap.child("frontDoorManual").value as? Boolean
        val doors = DoorsState(
            frontDoor = snapBool(doorsSnap.child("frontDoor"), cur.doors.frontDoor),
            frontDoorManual = frontDoorManualVal,
            closeAllSeq = snapLong(doorsSnap.child("closeAllSeq"), cur.doors.closeAllSeq),
        )

        val poolSnap = root.child("pool")
        val pool = PoolState(
            light = snapBool(poolSnap.child("light"), cur.pool.light),
            circulation = snapBool(poolSnap.child("circulation"), cur.pool.circulation),
            waterLevel = snapDouble(poolSnap.child("waterLevel"), cur.pool.waterLevel),
            action = snapString(poolSnap.child("action"), cur.pool.action),
        )

        val gardenSnap = root.child("garden")
        val garden = GardenState(
            lights = snapBool(gardenSnap.child("lights"), cur.garden.lights),
            sprinklers = snapBool(gardenSnap.child("sprinklers"), cur.garden.sprinklers),
            moisture = snapDouble(gardenSnap.child("moisture"), cur.garden.moisture),
        )

        val roomsSnap = root.child("rooms")
        val salonSnap = roomsSnap.child("salon")
        val kitchenSnap = roomsSnap.child("kitchen")
        val guestSnap = roomsSnap.child("guest")
        val utilitySnap = roomsSnap.child("utility")
        val groundBathSnap = roomsSnap.child("groundBath")
        val hallSnap = roomsSnap.child("hall")
        val masterSnap = roomsSnap.child("master")
        val kidsSnap = roomsSnap.child("kids")
        val officeSnap = roomsSnap.child("office")
        val terraceSnap = roomsSnap.child("terrace")

        val rooms = RoomsState(
            salon = SalonState(
                light = snapBool(salonSnap.child("light"), cur.rooms.salon.light),
                tv = snapBool(salonSnap.child("tv"), cur.rooms.salon.tv),
                climate = snapBool(salonSnap.child("climate"), cur.rooms.salon.climate),
                temp = snapInt(salonSnap.child("temp"), cur.rooms.salon.temp),
                fireplace = snapBool(salonSnap.child("fireplace"), cur.rooms.salon.fireplace),
                curtains = snapBool(salonSnap.child("curtains"), cur.rooms.salon.curtains),
            ),
            kitchen = KitchenState(
                light = snapBool(kitchenSnap.child("light"), cur.rooms.kitchen.light),
                fridge = snapBool(kitchenSnap.child("fridge"), cur.rooms.kitchen.fridge),
                oven = snapBool(kitchenSnap.child("oven"), cur.rooms.kitchen.oven),
                dishwasher = snapBool(kitchenSnap.child("dishwasher"), cur.rooms.kitchen.dishwasher),
                hood = snapBool(kitchenSnap.child("hood"), cur.rooms.kitchen.hood),
            ),
            guest = GuestState(
                light = snapBool(guestSnap.child("light"), cur.rooms.guest.light),
                heating = snapBool(guestSnap.child("heating"), cur.rooms.guest.heating),
            ),
            utility = UtilityState(
                washer = snapBool(utilitySnap.child("washer"), cur.rooms.utility.washer),
                dryer = snapBool(utilitySnap.child("dryer"), cur.rooms.utility.dryer),
                boiler = snapBool(utilitySnap.child("boiler"), cur.rooms.utility.boiler),
            ),
            groundBath = GroundBathState(
                light = snapBool(groundBathSnap.child("light"), cur.rooms.groundBath.light),
            ),
            hall = HallState(
                light = snapBool(hallSnap.child("light"), cur.rooms.hall.light),
            ),
            master = MasterState(
                light = snapBool(masterSnap.child("light"), cur.rooms.master.light),
                bedsideLamp = snapBool(masterSnap.child("bedsideLamp"), cur.rooms.master.bedsideLamp),
                bathLight = snapBool(masterSnap.child("bathLight"), cur.rooms.master.bathLight),
                climate = snapBool(masterSnap.child("climate"), cur.rooms.master.climate),
                temp = snapInt(masterSnap.child("temp"), cur.rooms.master.temp),
            ),
            kids = KidsState(
                light = snapBool(kidsSnap.child("light"), cur.rooms.kids.light),
                heating = snapBool(kidsSnap.child("heating"), cur.rooms.kids.heating),
            ),
            office = OfficeState(
                light = snapBool(officeSnap.child("light"), cur.rooms.office.light),
                pc = snapBool(officeSnap.child("pc"), cur.rooms.office.pc),
            ),
            terrace = TerraceState(
                light = snapBool(terraceSnap.child("light"), cur.rooms.terrace.light),
            ),
        )

        val hvacSnap = root.child("hvac")
        val rtSnap = hvacSnap.child("roomTemps")
        val roomTemps = cur.hvac.roomTemps.toMutableMap()
        for (key in roomTemps.keys.toList()) {
            roomTemps[key] = snapDouble(rtSnap.child(key), roomTemps[key] ?: 22.0)
        }
        val hvac = HvacState(
            outdoorTemp = snapDouble(hvacSnap.child("outdoorTemp"), cur.hvac.outdoorTemp),
            heatingTargetTemp = snapInt(hvacSnap.child("heatingTargetTemp"), cur.hvac.heatingTargetTemp),
            boilerModulation = snapDouble(hvacSnap.child("boilerModulation"), cur.hvac.boilerModulation),
            acSalonModulation = snapDouble(hvacSnap.child("acSalonModulation"), cur.hvac.acSalonModulation),
            acMasterModulation = snapDouble(hvacSnap.child("acMasterModulation"), cur.hvac.acMasterModulation),
            gasFlowM3h = snapDouble(hvacSnap.child("gasFlowM3h"), cur.hvac.gasFlowM3h),
            roomTemps = roomTemps,
        )

        val timeSnap = root.child("time")
        val time = TimeState(
            hour = snapDouble(timeSnap.child("hour"), cur.time.hour),
            dayOfWeek = snapInt(timeSnap.child("dayOfWeek"), cur.time.dayOfWeek),
            season = Season.fromId(snapString(timeSnap.child("season"), cur.time.season.id)),
            autoMode = snapBool(timeSnap.child("autoMode"), cur.time.autoMode),
        )

        val statsSnap = root.child("stats")
        val base = VillaState(
            gates = gates,
            doors = doors,
            pool = pool,
            garden = garden,
            rooms = rooms,
            hvac = hvac,
            time = time,
        )
        return if (statsSnap.exists()) {
            base.copy(
                stats = StatsState(
                    activeDevicesCount = snapInt(statsSnap.child("activeDevicesCount"), cur.stats.activeDevicesCount),
                    currentWatts = snapInt(statsSnap.child("currentWatts"), cur.stats.currentWatts),
                    currentKw = snapDouble(statsSnap.child("currentKw"), cur.stats.currentKw),
                    solarWatts = snapInt(statsSnap.child("solarWatts"), cur.stats.solarWatts),
                    netWatts = snapInt(statsSnap.child("netWatts"), cur.stats.netWatts),
                    netKw = snapDouble(statsSnap.child("netKw"), cur.stats.netKw),
                    hourlyCostTl = snapDouble(statsSnap.child("hourlyCostTl"), cur.stats.hourlyCostTl),
                    netHourlyCostTl = snapDouble(statsSnap.child("netHourlyCostTl"), cur.stats.netHourlyCostTl),
                    gasFlowM3h = snapDouble(statsSnap.child("gasFlowM3h"), cur.stats.gasFlowM3h),
                    gasHourlyCostTl = snapDouble(statsSnap.child("gasHourlyCostTl"), cur.stats.gasHourlyCostTl),
                    dailyKwh = snapDouble(statsSnap.child("dailyKwh"), cur.stats.dailyKwh),
                    monthlyCostTl = snapInt(statsSnap.child("monthlyCostTl"), cur.stats.monthlyCostTl),
                    yearlyCostTl = snapInt(statsSnap.child("yearlyCostTl"), cur.stats.yearlyCostTl),
                )
            )
        } else {
            recalculateHvacAndStats(base)
        }
    }

    private fun snapBool(s: DataSnapshot, default: Boolean): Boolean =
        (s.value as? Boolean) ?: default

    private fun snapInt(s: DataSnapshot, default: Int): Int =
        (s.value as? Number)?.toInt() ?: default

    private fun snapLong(s: DataSnapshot, default: Long): Long =
        (s.value as? Number)?.toLong() ?: default

    private fun snapDouble(s: DataSnapshot, default: Double): Double =
        (s.value as? Number)?.toDouble() ?: default

    private fun snapString(s: DataSnapshot, default: String): String =
        (s.value as? String) ?: default
}
