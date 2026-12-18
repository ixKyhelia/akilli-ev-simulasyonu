package com.smartvilla.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ExitToApp
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartvilla.app.model.VillaState
import com.smartvilla.app.ui.components.DeviceToggleRow
import com.smartvilla.app.ui.components.TempStepperRow
import com.smartvilla.app.ui.components.VillaCard
import com.smartvilla.app.ui.theme.*
import com.smartvilla.app.viewmodel.SmartVillaViewModel

private data class RoomCardItem(
    val key: String,
    val title: String,
    val icon: ImageVector,
    val tempC: Double,
    val activeCount: Int,
    val statusText: String,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeRoomsScreen(
    state: VillaState,
    viewModel: SmartVillaViewModel,
) {
    var selectedRoomKey by remember { mutableStateOf<String?>(null) }

    val r = state.rooms
    val roomTemps = state.hvac.roomTemps

    val roomCards = listOf(
        RoomCardItem(
            key = "salon",
            title = "Salon",
            icon = Icons.Rounded.Weekend,
            tempC = roomTemps["salon"] ?: 22.4,
            activeCount = listOf(r.salon.light, r.salon.tv, r.salon.climate, r.salon.fireplace).count { it },
            statusText = buildList {
                if (r.salon.light) add("Işık")
                if (r.salon.tv) add("TV")
                if (r.salon.climate) add("Klima")
                if (r.salon.fireplace) add("Şömine")
            }.ifEmpty { listOf("Beklemede") }.joinToString(" • "),
        ),
        RoomCardItem(
            key = "kitchen",
            title = "Mutfak",
            icon = Icons.Rounded.Kitchen,
            tempC = roomTemps["kitchen"] ?: 22.1,
            activeCount = listOf(r.kitchen.light, r.kitchen.fridge, r.kitchen.oven, r.kitchen.dishwasher, r.kitchen.hood).count { it },
            statusText = buildList {
                if (r.kitchen.light) add("Işık")
                if (r.kitchen.oven) add("Fırın")
                if (r.kitchen.dishwasher) add("Bulaşık")
                if (r.kitchen.hood) add("Davlumbaz")
                if (r.kitchen.fridge) add("Dolap")
            }.ifEmpty { listOf("Kapalı") }.joinToString(" • "),
        ),
        RoomCardItem(
            key = "master",
            title = "Ebeveyn",
            icon = Icons.Rounded.Bed,
            tempC = roomTemps["master"] ?: 22.2,
            activeCount = listOf(r.master.light, r.master.bedsideLamp, r.master.bathLight, r.master.climate).count { it },
            statusText = buildList {
                if (r.master.light) add("Işık")
                if (r.master.bedsideLamp) add("Başucu")
                if (r.master.bathLight) add("Banyo")
                if (r.master.climate) add("Klima")
            }.ifEmpty { listOf("Beklemede") }.joinToString(" • "),
        ),
        RoomCardItem(
            key = "kids",
            title = "Çocuk",
            icon = Icons.Rounded.ChildCare,
            tempC = roomTemps["kids"] ?: 22.0,
            activeCount = listOf(r.kids.light, r.kids.heating).count { it },
            statusText = when {
                r.kids.light && r.kids.heating -> "Işık • Isıtma"
                r.kids.light -> "Işık Açık"
                r.kids.heating -> "Isıtma Açık"
                else -> "Beklemede"
            },
        ),
        RoomCardItem(
            key = "guest",
            title = "Misafir",
            icon = Icons.Rounded.Hotel,
            tempC = roomTemps["guest"] ?: 21.5,
            activeCount = listOf(r.guest.light, r.guest.heating).count { it },
            statusText = when {
                r.guest.light && r.guest.heating -> "Işık • Isıtma"
                r.guest.light -> "Işık Açık"
                r.guest.heating -> "Isıtma Açık"
                else -> "Beklemede"
            },
        ),
        RoomCardItem(
            key = "groundBath",
            title = "Banyo",
            icon = Icons.Rounded.Bathtub,
            tempC = roomTemps["groundBath"] ?: 22.0,
            activeCount = if (r.groundBath.light) 1 else 0,
            statusText = if (r.groundBath.light) "Aydınlatma Açık" else "Kapalı",
        ),
        RoomCardItem(
            key = "utility",
            title = "Teknik Oda",
            icon = Icons.Rounded.LocalLaundryService,
            tempC = roomTemps["utility"] ?: 21.8,
            activeCount = listOf(r.utility.boiler, r.utility.washer, r.utility.dryer).count { it },
            statusText = buildList {
                if (r.utility.boiler) add("Kombi")
                if (r.utility.washer) add("Çamaşır")
                if (r.utility.dryer) add("Kurutma")
            }.ifEmpty { listOf("Kapalı") }.joinToString(" • "),
        ),
        RoomCardItem(
            key = "garden",
            title = "Bahçe",
            icon = Icons.Rounded.Yard,
            tempC = state.hvac.outdoorTemp,
            activeCount = listOf(state.garden.lights, state.garden.sprinklers, state.pool.light).count { it },
            statusText = buildList {
                if (state.garden.lights) add("LED")
                if (state.garden.sprinklers) add("Sulama")
                if (state.pool.light) add("Havuz")
            }.ifEmpty { listOf("Nem %${state.garden.moisture.toInt()}") }.joinToString(" • "),
        ),
        RoomCardItem(
            key = "office",
            title = "Ofis",
            icon = Icons.Rounded.Computer,
            tempC = roomTemps["office"] ?: 22.5,
            activeCount = listOf(r.office.light, r.office.pc).count { it },
            statusText = when {
                r.office.light && r.office.pc -> "Işık • PC Açık"
                r.office.light -> "Işık Açık"
                r.office.pc -> "PC Açık"
                else -> "Kapalı"
            },
        ),
        RoomCardItem(
            key = "hall",
            title = "Hol & Teras",
            icon = Icons.Rounded.Stairs,
            tempC = roomTemps["hall"] ?: 21.6,
            activeCount = listOf(r.hall.light, r.terrace.light).count { it },
            statusText = when {
                r.hall.light && r.terrace.light -> "Hol • Teras Açık"
                r.hall.light -> "Hol Açık"
                r.terrace.light -> "Teras Açık"
                else -> "Kapalı"
            },
        ),
    )

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 20.dp),
    ) {
        item {
            VillaCard(active = false) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    HeroMetric(
                        label = "Dış Sıcaklık",
                        value = "${String.format("%.1f", state.hvac.outdoorTemp)}°C",
                        icon = Icons.Rounded.Thermostat,
                        tint = AccentSky,
                    )
                    HeroMetric(
                        label = "Mevsim",
                        value = state.time.season.label,
                        icon = Icons.Rounded.WbSunny,
                        tint = AccentAmber,
                    )
                    HeroMetric(
                        label = "Anlık Güç",
                        value = "${state.stats.currentWatts} W",
                        icon = Icons.Rounded.Bolt,
                        tint = AccentEmerald,
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                Button(
                    onClick = { viewModel.triggerAwayMode() },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AccentRose.copy(alpha = 0.18f),
                        contentColor = Color(0xFFFDA4AF),
                    ),
                    border = BorderStroke(1.dp, AccentRose.copy(alpha = 0.45f)),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ExitToApp,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Evden Çıkış Modu",
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp,
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Odalar & Alanlar",
                    color = TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "Kontrol için odaya dokunun",
                    color = TextSecondary,
                    fontSize = 11.sp,
                )
            }
        }

        val pairs = roomCards.chunked(2)
        items(pairs.size) { rowIdx ->
            val rowItems = pairs[rowIdx]
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                rowItems.forEach { card ->
                    RoomGridCard(
                        item = card,
                        modifier = Modifier.weight(1f),
                        onOpenDetails = { selectedRoomKey = card.key },
                    )
                }
                if (rowItems.size == 1) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }

    selectedRoomKey?.let { roomKey ->
        ModalBottomSheet(
            onDismissRequest = { selectedRoomKey = null },
            containerColor = BgCard,
            contentColor = TextPrimary,
        ) {
            RoomDetailSheetContent(
                roomKey = roomKey,
                state = state,
                viewModel = viewModel,
            )
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

@Composable
private fun HeroMetric(
    label: String,
    value: String,
    icon: ImageVector,
    tint: Color,
) {
    Column(horizontalAlignment = Alignment.Start) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = tint,
                modifier = Modifier.size(15.dp),
            )
            Spacer(modifier = Modifier.width(4.dp))
            Text(text = label, color = TextSecondary, fontSize = 11.sp)
        }
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = value,
            color = TextPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
        )
    }
}

@Composable
private fun RoomGridCard(
    item: RoomCardItem,
    modifier: Modifier = Modifier,
    onOpenDetails: () -> Unit,
) {
    val isActive = item.activeCount > 0
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onOpenDetails),
        shape = RoundedCornerShape(18.dp),
        color = if (isActive) BgCardActive else BgCard,
        border = BorderStroke(
            width = 1.dp,
            color = if (isActive) AccentSky.copy(alpha = 0.55f) else BorderSubtle.copy(alpha = 0.65f),
        ),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(
                            if (isActive) AccentAmber.copy(alpha = 0.2f)
                            else Color.White.copy(alpha = 0.06f)
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = item.icon,
                        contentDescription = item.title,
                        tint = if (isActive) AccentAmber else TextSecondary,
                        modifier = Modifier.size(20.dp),
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = if (isActive) AccentEmerald.copy(alpha = 0.16f) else Color.White.copy(alpha = 0.06f),
                    ) {
                        Text(
                            text = if (isActive) "${item.activeCount} Aktif" else "Kapalı",
                            color = if (isActive) AccentEmerald else TextSecondary,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                        )
                    }
                    Icon(
                        imageVector = Icons.Rounded.ChevronRight,
                        contentDescription = "Aç",
                        tint = TextSecondary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = item.title,
                color = TextPrimary,
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            Spacer(modifier = Modifier.height(4.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = AccentSky.copy(alpha = 0.14f),
                ) {
                    Text(
                        text = "${String.format("%.1f", item.tempC)}°C",
                        color = AccentSky,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = item.statusText,
                color = TextSecondary,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun RoomDetailSheetContent(
    roomKey: String,
    state: VillaState,
    viewModel: SmartVillaViewModel,
) {
    val r = state.rooms
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        val title = when (roomKey) {
            "salon" -> "Salon Kontrolleri"
            "kitchen" -> "Mutfak Kontrolleri"
            "master" -> "Ebeveyn Yatak Odası"
            "kids" -> "Çocuk Odası"
            "guest" -> "Misafir Odası"
            "groundBath" -> "Banyo / WC"
            "utility" -> "Teknik & Çamaşır Odası"
            "garden" -> "Bahçe & Havuz"
            "office" -> "Çalışma Odası (Ofis)"
            "hall" -> "Giriş Holü & Teras"
            else -> "Oda Kontrolleri"
        }
        Text(text = title, color = TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)

        when (roomKey) {
            "salon" -> {
                DeviceToggleRow("LED Aydınlatma", "40 W", Icons.Rounded.Lightbulb, r.salon.light, AccentAmber) {
                    viewModel.setRoomDevice("salon", "light", it)
                }
                DeviceToggleRow("Akıllı TV", "120 W", Icons.Rounded.Tv, r.salon.tv) {
                    viewModel.setRoomDevice("salon", "tv", it)
                }
                DeviceToggleRow("Salon Kliması", "1400 W max", Icons.Rounded.AcUnit, r.salon.climate) {
                    viewModel.setRoomDevice("salon", "climate", it)
                }
                TempStepperRow("Klima Hedefi", r.salon.temp, 16, 30) {
                    viewModel.setRoomTemp("salon", it)
                }
                DeviceToggleRow("Şömine", "1800 W", Icons.Rounded.LocalFireDepartment, r.salon.fireplace, AccentOrange) {
                    viewModel.setRoomDevice("salon", "fireplace", it)
                }
                DeviceToggleRow("Akıllı Perde", if (r.salon.curtains) "Açık" else "Kapalı", Icons.Rounded.Blinds, r.salon.curtains) {
                    viewModel.setRoomDevice("salon", "curtains", it)
                }
            }
            "kitchen" -> {
                DeviceToggleRow("Aydınlatma", "35 W", Icons.Rounded.Lightbulb, r.kitchen.light, AccentAmber) {
                    viewModel.setRoomDevice("kitchen", "light", it)
                }
                DeviceToggleRow("Buzdolabı", "120 W", Icons.Rounded.Kitchen, r.kitchen.fridge, AccentEmerald) {
                    viewModel.setRoomDevice("kitchen", "fridge", it)
                }
                DeviceToggleRow("Fırın", "2200 W", Icons.Rounded.Microwave, r.kitchen.oven, AccentOrange) {
                    viewModel.setRoomDevice("kitchen", "oven", it)
                }
                DeviceToggleRow("Bulaşık Makinesi", "1800 W", Icons.Rounded.WaterDrop, r.kitchen.dishwasher) {
                    viewModel.setRoomDevice("kitchen", "dishwasher", it)
                }
                DeviceToggleRow("Davlumbaz", "180 W", Icons.Rounded.Air, r.kitchen.hood) {
                    viewModel.setRoomDevice("kitchen", "hood", it)
                }
            }
            "master" -> {
                DeviceToggleRow("Oda Aydınlatması", "35 W", Icons.Rounded.Lightbulb, r.master.light, AccentAmber) {
                    viewModel.setRoomDevice("master", "light", it)
                }
                DeviceToggleRow("Başucu Lambası", "15 W", Icons.Rounded.Tungsten, r.master.bedsideLamp, AccentAmber) {
                    viewModel.setRoomDevice("master", "bedsideLamp", it)
                }
                DeviceToggleRow("Ebeveyn Banyosu", "20 W", Icons.Rounded.Bathtub, r.master.bathLight, AccentAmber) {
                    viewModel.setRoomDevice("master", "bathLight", it)
                }
                DeviceToggleRow("Ebeveyn Kliması", "1400 W max", Icons.Rounded.AcUnit, r.master.climate) {
                    viewModel.setRoomDevice("master", "climate", it)
                }
                TempStepperRow("Klima Hedefi", r.master.temp, 16, 30) {
                    viewModel.setRoomTemp("master", it)
                }
            }
            "kids" -> {
                DeviceToggleRow("Aydınlatma", "25 W", Icons.Rounded.Lightbulb, r.kids.light, AccentAmber) {
                    viewModel.setRoomDevice("kids", "light", it)
                }
                DeviceToggleRow("Elektrikli Isıtıcı", "1500 W", Icons.Rounded.Thermostat, r.kids.heating, AccentOrange) {
                    viewModel.setRoomDevice("kids", "heating", it)
                }
            }
            "guest" -> {
                DeviceToggleRow("Aydınlatma", "20 W", Icons.Rounded.Lightbulb, r.guest.light, AccentAmber) {
                    viewModel.setRoomDevice("guest", "light", it)
                }
                DeviceToggleRow("Elektrikli Isıtıcı", "1500 W", Icons.Rounded.Thermostat, r.guest.heating, AccentOrange) {
                    viewModel.setRoomDevice("guest", "heating", it)
                }
            }
            "groundBath" -> {
                DeviceToggleRow("Banyo Aydınlatması", "15 W", Icons.Rounded.Lightbulb, r.groundBath.light, AccentAmber) {
                    viewModel.setRoomDevice("groundBath", "light", it)
                }
            }
            "utility" -> {
                DeviceToggleRow("Merkezi Kombi", "1500 W max", Icons.Rounded.LocalFireDepartment, r.utility.boiler, AccentOrange) {
                    viewModel.setRoomDevice("utility", "boiler", it)
                }
                DeviceToggleRow("Çamaşır Makinesi", "2000 W", Icons.Rounded.LocalLaundryService, r.utility.washer) {
                    viewModel.setRoomDevice("utility", "washer", it)
                }
                DeviceToggleRow("Kurutma Makinesi", "2400 W", Icons.Rounded.Air, r.utility.dryer) {
                    viewModel.setRoomDevice("utility", "dryer", it)
                }
            }
            "garden" -> {
                DeviceToggleRow("Bahçe Aydınlatması", "120 W", Icons.Rounded.Lightbulb, state.garden.lights, AccentAmber) {
                    viewModel.setGardenLights(it)
                }
                DeviceToggleRow("Bahçe Sulama", "Nem %${state.garden.moisture.toInt()}", Icons.Rounded.WaterDrop, state.garden.sprinklers, AccentEmerald) {
                    viewModel.setGardenSprinklers(it)
                }
                DeviceToggleRow("Havuz LED", "50 W", Icons.Rounded.Pool, state.pool.light) {
                    viewModel.setPoolLight(it)
                }
            }
            "office" -> {
                DeviceToggleRow("Ofis Aydınlatması", "30 W", Icons.Rounded.Lightbulb, r.office.light, AccentAmber) {
                    viewModel.setRoomDevice("office", "light", it)
                }
                DeviceToggleRow("Bilgisayar / Ofis", "350 W", Icons.Rounded.Computer, r.office.pc) {
                    viewModel.setRoomDevice("office", "pc", it)
                }
            }
            "hall" -> {
                DeviceToggleRow("Hol & Merdiven Işığı", "25 W", Icons.Rounded.Lightbulb, r.hall.light, AccentAmber) {
                    viewModel.setRoomDevice("hall", "light", it)
                }
                DeviceToggleRow("Teras Aydınlatması", "30 W", Icons.Rounded.Balcony, r.terrace.light, AccentAmber) {
                    viewModel.setRoomDevice("terrace", "light", it)
                }
            }
        }
    }
}
