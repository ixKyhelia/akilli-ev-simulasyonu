package com.smartvilla.app.model

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sign
import kotlin.math.sin

enum class Season(
    val id: String,
    val label: String,
    val baseTemp: Double,
    val swing: Double,
    val solarPeakWatts: Int,
    val defaultMonthIndex: Int,
) {
    SPRING("spring", "İlkbahar", 18.0, 4.0, 2600, 3),
    SUMMER("summer", "Yaz", 32.0, 4.5, 4000, 6),
    AUTUMN("autumn", "Sonbahar", 15.0, 3.5, 2400, 9),
    WINTER("winter", "Kış", 4.0, 3.0, 1200, 0);

    companion object {
        fun fromId(id: String?): Season = entries.firstOrNull { it.id == id } ?: SPRING
    }
}

data class SalonState(
    val light: Boolean = false,
    val tv: Boolean = false,
    val climate: Boolean = false,
    val temp: Int = 23,
    val fireplace: Boolean = false,
    val curtains: Boolean = true,
)

data class KitchenState(
    val light: Boolean = false,
    val fridge: Boolean = true,
    val oven: Boolean = false,
    val dishwasher: Boolean = false,
    val hood: Boolean = false,
)

data class GuestState(
    val light: Boolean = false,
    val heating: Boolean = false,
)

data class UtilityState(
    val washer: Boolean = false,
    val dryer: Boolean = false,
    val boiler: Boolean = true,
)

data class GroundBathState(
    val light: Boolean = false,
)

data class HallState(
    val light: Boolean = false,
)

data class MasterState(
    val light: Boolean = false,
    val bedsideLamp: Boolean = false,
    val bathLight: Boolean = false,
    val climate: Boolean = false,
    val temp: Int = 22,
)

data class KidsState(
    val light: Boolean = false,
    val heating: Boolean = false,
)

data class OfficeState(
    val light: Boolean = true,
    val pc: Boolean = true,
)

data class TerraceState(
    val light: Boolean = false,
)

data class RoomsState(
    val salon: SalonState = SalonState(),
    val kitchen: KitchenState = KitchenState(),
    val guest: GuestState = GuestState(),
    val utility: UtilityState = UtilityState(),
    val groundBath: GroundBathState = GroundBathState(),
    val hall: HallState = HallState(),
    val master: MasterState = MasterState(),
    val kids: KidsState = KidsState(),
    val office: OfficeState = OfficeState(),
    val terrace: TerraceState = TerraceState(),
)

data class GatesState(
    val slidingGate: Boolean = false,
    val pedestrianGate: Boolean = false,
)

data class DoorsState(
    val frontDoor: Boolean = false,
    val frontDoorManual: Boolean? = null,
    val closeAllSeq: Long = 0L,
)

data class PoolState(
    val light: Boolean = false,
    val circulation: Boolean = true,
    val waterLevel: Double = 85.0,
    val action: String = "idle",
)

data class GardenState(
    val lights: Boolean = false,
    val sprinklers: Boolean = false,
    val moisture: Double = 48.0,
)

data class HvacState(
    val outdoorTemp: Double = 19.5,
    val heatingTargetTemp: Int = 22,
    val boilerModulation: Double = 0.2,
    val acSalonModulation: Double = 0.0,
    val acMasterModulation: Double = 0.0,
    val gasFlowM3h: Double = 0.29,
    val roomTemps: Map<String, Double> = defaultRoomTemps(),
)

fun defaultRoomTemps(): Map<String, Double> = mapOf(
    "salon" to 22.4,
    "kitchen" to 22.1,
    "guest" to 21.5,
    "utility" to 21.8,
    "groundBath" to 22.0,
    "hall" to 21.6,
    "master" to 22.2,
    "kids" to 22.0,
    "office" to 22.5,
    "terrace" to 19.5,
)

data class TimeState(
    val hour: Double = 10.5,
    val dayOfWeek: Int = 0,
    val season: Season = Season.SPRING,
    val autoMode: Boolean = true,
)

data class StatsState(
    val activeDevicesCount: Int = 4,
    val currentWatts: Int = 860,
    val currentKw: Double = 0.86,
    val solarWatts: Int = 1850,
    val netWatts: Int = -990,
    val netKw: Double = -0.99,
    val hourlyCostTl: Double = 2.37,
    val netHourlyCostTl: Double = -2.72,
    val gasFlowM3h: Double = 0.29,
    val gasHourlyCostTl: Double = 3.05,
    val dailyKwh: Double = 0.0,
    val monthlyCostTl: Int = 2196,
    val yearlyCostTl: Int = 26352,
)

data class CameraFeedState(
    val camId: String = "",
    val imageBase64: String = "",
    val timestamp: Long = 0L,
)

data class VillaState(
    val gates: GatesState = GatesState(),
    val doors: DoorsState = DoorsState(),
    val pool: PoolState = PoolState(),
    val garden: GardenState = GardenState(),
    val rooms: RoomsState = RoomsState(),
    val hvac: HvacState = HvacState(),
    val time: TimeState = TimeState(),
    val stats: StatsState = StatsState(),
)

data class SecurityCameraInfo(
    val id: String,
    val shortName: String,
    val title: String,
    val description: String,
)

val SECURITY_CAMERAS = listOf(
    SecurityCameraInfo(
        id = "cam1",
        shortName = "CAM 1",
        title = "CAM 01 • Ana Giriş & Garaj Önü",
        description = "Sürgülü araç kapısı, yaya kapısı, garaj ve okul servisi alanı",
    ),
    SecurityCameraInfo(
        id = "cam2",
        shortName = "CAM 2",
        title = "CAM 02 • Havuz & Ön Bahçe",
        description = "Yüzme havuzu, güneşlenme terası ve ön çim alan",
    ),
    SecurityCameraInfo(
        id = "cam3",
        shortName = "CAM 03",
        title = "CAM 03 • Yan Cephe & Çit Hattı",
        description = "Doğu cephe, servi ağaçları ve yan bahçe duvarı",
    ),
    SecurityCameraInfo(
        id = "cam4",
        shortName = "CAM 04",
        title = "CAM 04 • Arka Bahçe",
        description = "Kuzey bahçe çim alanı ve villa arka cephe",
    ),
)

data class TariffInfo(
    val code: String,
    val name: String,
    val windowLabel: String,
    val rateTlPerKwh: Double,
)

fun getActiveTariff(hour: Double): TariffInfo {
    val h = ((hour % 24.0) + 24.0) % 24.0
    return when {
        h >= 6.0 && h < 17.0 -> TariffInfo("T1", "Gündüz Tarifesi", "06:00 - 17:00", 2.75)
        h >= 17.0 && h < 22.0 -> TariffInfo("T2", "Puant (Yoğun) Tarife", "17:00 - 22:00", 4.10)
        else -> TariffInfo("T3", "Gece (Ekonomik) Tarife", "22:00 - 06:00", 1.65)
    }
}

data class WeeklyConsumptionEntry(
    val dayIndex: Int,
    val day: String,
    val short: String,
    val kwh: Double,
    val costTl: Int,
    val note: String,
)

val WEEKLY_CONSUMPTION_PROFILE = listOf(
    WeeklyConsumptionEntry(0, "Pazartesi", "Pzt", 16.8, 48, "Standart hafta içi rutini"),
    WeeklyConsumptionEntry(1, "Salı", "Sal", 17.2, 49, "Akşam salonda TV & şömine"),
    WeeklyConsumptionEntry(2, "Çarşamba", "Çar", 23.6, 67, "Çamaşır + kurutma & ofis PC"),
    WeeklyConsumptionEntry(3, "Perşembe", "Per", 17.0, 48, "Standart hafta içi rutini"),
    WeeklyConsumptionEntry(4, "Cuma", "Cum", 19.4, 55, "Akşam ofis PC & salon"),
    WeeklyConsumptionEntry(5, "Cumartesi", "Cmt", 21.8, 62, "Misafir, havuz & duş rutini"),
    WeeklyConsumptionEntry(6, "Pazar", "Paz", 26.4, 75, "Evde gün boyu + çamaşır/kurutma + misafir"),
)

data class MonthlyConsumptionEntry(
    val month: String,
    val short: String,
    val kwh: Int,
    val costTl: Int,
    val season: Season,
    val note: String,
)

val MONTHLY_CONSUMPTION_PROFILE = listOf(
    MonthlyConsumptionEntry("Ocak", "Oca", 745, 2086, Season.WINTER, "Kış ısıtma & kombi yoğunluğu"),
    MonthlyConsumptionEntry("Şubat", "Şub", 690, 1932, Season.WINTER, "Soğuk kış geceleri & ısıtma"),
    MonthlyConsumptionEntry("Mart", "Mar", 520, 1456, Season.SPRING, "Bahar geçişi & dengeli tüketim"),
    MonthlyConsumptionEntry("Nisan", "Nis", 410, 1148, Season.SPRING, "Ilıman hava & yüksek GES desteği"),
    MonthlyConsumptionEntry("Mayıs", "May", 385, 1078, Season.SPRING, "Yılın en verimli tüketim ayı"),
    MonthlyConsumptionEntry("Haziran", "Haz", 560, 1568, Season.SUMMER, "Yaz başlangıcı & havuz devir daim"),
    MonthlyConsumptionEntry("Temmuz", "Tem", 720, 2016, Season.SUMMER, "Yüksek klima & bahçe sulama"),
    MonthlyConsumptionEntry("Ağustos", "Ağu", 760, 2128, Season.SUMMER, "Maksimum yaz soğutma yükü"),
    MonthlyConsumptionEntry("Eylül", "Eyl", 495, 1386, Season.AUTUMN, "Sonbahar geçişi & normal yük"),
    MonthlyConsumptionEntry("Ekim", "Eki", 430, 1204, Season.AUTUMN, "Ilıman sonbahar dengesi"),
    MonthlyConsumptionEntry("Kasım", "Kas", 585, 1638, Season.AUTUMN, "Isıtma sezonu başlangıcı"),
    MonthlyConsumptionEntry("Aralık", "Ara", 710, 1988, Season.WINTER, "Kış aydınlatma & kombi yükü"),
)

fun computeOutdoorTemp(season: Season, hour: Double): Double {
    val raw = season.baseTemp + season.swing * sin(((hour - 9.0) / 24.0) * PI * 2.0)
    return (raw * 10.0).roundToInt() / 10.0
}

fun computeSolarWatts(season: Season, hour: Double): Int {
    val h = ((hour % 24.0) + 24.0) % 24.0
    if (h <= 7.0 || h >= 19.0) return 0
    val norm = sin(((h - 7.0) / 12.0) * PI)
    return (season.solarPeakWatts * max(0.0, norm).pow(1.35)).roundToInt()
}

private val INDOOR_ROOM_KEYS = listOf(
    "salon", "kitchen", "guest", "utility", "groundBath", "hall", "master", "kids", "office"
)

fun getAverageIndoorTemp(roomTemps: Map<String, Double>): Double {
    val sum = INDOOR_ROOM_KEYS.sumOf { roomTemps[it] ?: 22.0 }
    return ((sum / INDOOR_ROOM_KEYS.size) * 10.0).roundToInt() / 10.0
}

private fun clampModulation(diff: Double): Double {
    if (diff <= -0.3) return 0.2
    if (diff >= 1.5) return 1.0
    val v = 0.2 + ((diff + 0.3) / 1.8) * 0.8
    return (v * 100.0).roundToInt() / 100.0
}

fun recalculateHvacAndStats(state: VillaState): VillaState {
    val rooms = state.rooms
    val hvac = state.hvac
    val avgIndoor = getAverageIndoorTemp(hvac.roomTemps)
    val boilerMod = if (rooms.utility.boiler) clampModulation(hvac.heatingTargetTemp - avgIndoor) else 0.0
    val acSalonMod = if (rooms.salon.climate) {
        clampModulation(abs((hvac.roomTemps["salon"] ?: 22.0) - rooms.salon.temp))
    } else 0.0
    val acMasterMod = if (rooms.master.climate) {
        clampModulation(abs((hvac.roomTemps["master"] ?: 22.0) - rooms.master.temp))
    } else 0.0
    val gasFlow = if (rooms.utility.boiler) ((1.45 * boilerMod) * 100.0).roundToInt() / 100.0 else 0.0

    val updatedHvac = hvac.copy(
        boilerModulation = boilerMod,
        acSalonModulation = acSalonMod,
        acMasterModulation = acMasterMod,
        gasFlowM3h = gasFlow,
    )

    var count = 1
    var watts = 80

    fun add(on: Boolean, w: Int) {
        if (on && w > 0) {
            count += 1
            watts += w
        }
    }

    add(rooms.salon.light, 40)
    add(rooms.salon.tv, 120)
    add(rooms.salon.climate, (1400 * acSalonMod).roundToInt())
    add(rooms.salon.fireplace, 1800)

    add(rooms.kitchen.light, 35)
    add(rooms.kitchen.fridge, 120)
    add(rooms.kitchen.oven, 2200)
    add(rooms.kitchen.dishwasher, 1800)
    add(rooms.kitchen.hood, 180)

    add(rooms.guest.light, 20)
    add(rooms.guest.heating, 1500)

    add(rooms.utility.washer, 2000)
    add(rooms.utility.dryer, 2400)
    add(rooms.utility.boiler, (1500 * boilerMod).roundToInt())

    add(rooms.groundBath.light, 15)
    add(rooms.hall.light, 25)

    add(rooms.master.light, 35)
    add(rooms.master.bedsideLamp, 15)
    add(rooms.master.bathLight, 20)
    add(rooms.master.climate, (1400 * acMasterMod).roundToInt())

    add(rooms.kids.light, 25)
    add(rooms.kids.heating, 1500)

    add(rooms.office.light, 30)
    add(rooms.office.pc, 350)

    add(rooms.terrace.light, 30)

    add(state.pool.light, 50)
    add(state.pool.circulation, 750)

    add(state.garden.lights, 120)
    add(state.garden.sprinklers, 400)

    val currentKw = ((watts / 1000.0) * 100.0).roundToInt() / 100.0
    val solarWatts = computeSolarWatts(state.time.season, state.time.hour)
    val netWatts = watts - solarWatts
    val netKw = ((netWatts / 1000.0) * 100.0).roundToInt() / 100.0
    val tariff = getActiveTariff(state.time.hour)
    val hourlyCost = ((currentKw * tariff.rateTlPerKwh) * 100.0).roundToInt() / 100.0
    val netHourlyCost = ((netKw * tariff.rateTlPerKwh) * 100.0).roundToInt() / 100.0
    val gasHourlyCost = ((gasFlow * 10.5) * 100.0).roundToInt() / 100.0
    val dailyKwh = ((max(0.0, netKw) * 24.0) * 10.0).roundToInt() / 10.0
    val monthlyCost = max(0, ((max(0.0, netHourlyCost) + gasHourlyCost) * 24.0 * 30.0).roundToInt())
    val yearlyCost = monthlyCost * 12

    return state.copy(
        hvac = updatedHvac,
        stats = StatsState(
            activeDevicesCount = count,
            currentWatts = watts,
            currentKw = currentKw,
            solarWatts = solarWatts,
            netWatts = netWatts,
            netKw = netKw,
            hourlyCostTl = hourlyCost,
            netHourlyCostTl = netHourlyCost,
            gasFlowM3h = gasFlow,
            gasHourlyCostTl = gasHourlyCost,
            dailyKwh = dailyKwh,
            monthlyCostTl = monthlyCost,
            yearlyCostTl = yearlyCost,
        )
    )
}
