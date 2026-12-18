package com.smartvilla.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartvilla.app.model.Season
import com.smartvilla.app.model.VillaState
import com.smartvilla.app.model.getAverageIndoorTemp
import com.smartvilla.app.ui.components.DeviceToggleRow
import com.smartvilla.app.ui.components.TempStepperRow
import com.smartvilla.app.ui.components.VillaCard
import com.smartvilla.app.ui.theme.*
import com.smartvilla.app.viewmodel.SmartVillaViewModel

@Composable
fun ClimateScreen(
    state: VillaState,
    viewModel: SmartVillaViewModel,
) {
    val avgIndoor = getAverageIndoorTemp(state.hvac.roomTemps)
    val r = state.rooms

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 20.dp),
    ) {
        item {
            VillaCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("İç Ortam Ortalaması", color = TextSecondary, fontSize = 12.sp)
                        Text(
                            text = "${String.format("%.1f", avgIndoor)}°C",
                            color = AccentEmerald,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("Dış Ortam", color = TextSecondary, fontSize = 12.sp)
                        Text(
                            text = "${String.format("%.1f", state.hvac.outdoorTemp)}°C",
                            color = AccentSky,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }

        // Read-only Season Monitoring (controlled from Web 3D simulation, monitored here)
        item {
            VillaCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Aktif Mevsim (Canlı Denetleme)",
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = AccentAmber.copy(alpha = 0.16f),
                    ) {
                        Text(
                            text = "Simülasyon",
                            color = AccentAmber,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                        )
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Season.entries.forEach { season ->
                        val active = state.time.season == season
                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp),
                            color = if (active) AccentSky.copy(alpha = 0.22f) else BgSurfaceElevated,
                            border = BorderStroke(
                                1.dp,
                                if (active) AccentSky else BorderSubtle.copy(alpha = 0.45f),
                            ),
                        ) {
                            Column(
                                modifier = Modifier.padding(vertical = 10.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Text(
                                    text = season.label,
                                    color = if (active) AccentSky else TextSecondary,
                                    fontSize = 12.sp,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                )
                                Text(
                                    text = "${season.baseTemp.toInt()}°C",
                                    color = if (active) TextPrimary else TextSecondary.copy(alpha = 0.7f),
                                    fontSize = 10.sp,
                                )
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Mevsim yalnızca 3D web simülasyonundan değiştirilir; buradan canlı olarak izlenir.",
                    color = TextSecondary,
                    fontSize = 11.sp,
                )
            }
        }

        item {
            VillaCard(active = r.utility.boiler) {
                val boilerStatus = when {
                    !r.utility.boiler -> "Kapalı • 0.00 m³/sa"
                    state.hvac.boilerModulation <= 0.3 ->
                        "Eko Mod • ${String.format("%.2f", state.hvac.gasFlowM3h)} m³/sa"
                    else -> "Tam Güç • ${String.format("%.2f", state.hvac.gasFlowM3h)} m³/sa"
                }
                Text(
                    text = "Merkezi Kombi & Doğalgaz",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))
                DeviceToggleRow(
                    title = "Kombi Isıtma",
                    subtitle = boilerStatus,
                    icon = Icons.Rounded.LocalFireDepartment,
                    checked = r.utility.boiler,
                    accentColor = AccentOrange,
                    onCheckedChange = { viewModel.setRoomDevice("utility", "boiler", it) },
                )
                Spacer(modifier = Modifier.height(10.dp))
                TempStepperRow(
                    label = "Hedef Ev Sıcaklığı",
                    value = state.hvac.heatingTargetTemp,
                    minTemp = 16,
                    maxTemp = 28,
                    accentColor = AccentAmber,
                    onChange = { viewModel.setHeatingTargetTemp(it) },
                )
            }
        }

        item {
            VillaCard(active = r.salon.climate) {
                val salonNow = state.hvac.roomTemps["salon"] ?: 22.4
                Text(
                    text = "Salon Kliması (Anlık ${String.format("%.1f", salonNow)}°C)",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))
                DeviceToggleRow(
                    title = "Salon İklimlendirme",
                    subtitle = if (r.salon.climate) "Modülasyon %${(state.hvac.acSalonModulation * 100).toInt()}" else "Kapalı",
                    icon = Icons.Rounded.AcUnit,
                    checked = r.salon.climate,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setRoomDevice("salon", "climate", it) },
                )
                Spacer(modifier = Modifier.height(10.dp))
                TempStepperRow(
                    label = "Salon Hedef",
                    value = r.salon.temp,
                    minTemp = 16,
                    maxTemp = 30,
                    accentColor = AccentSky,
                    onChange = { viewModel.setRoomTemp("salon", it) },
                )
            }
        }

        item {
            VillaCard(active = r.master.climate) {
                val masterNow = state.hvac.roomTemps["master"] ?: 22.2
                Text(
                    text = "Ebeveyn Odası Kliması (Anlık ${String.format("%.1f", masterNow)}°C)",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))
                DeviceToggleRow(
                    title = "Ebeveyn İklimlendirme",
                    subtitle = if (r.master.climate) "Modülasyon %${(state.hvac.acMasterModulation * 100).toInt()}" else "Kapalı",
                    icon = Icons.Rounded.AcUnit,
                    checked = r.master.climate,
                    accentColor = AccentSky,
                    onCheckedChange = { viewModel.setRoomDevice("master", "climate", it) },
                )
                Spacer(modifier = Modifier.height(10.dp))
                TempStepperRow(
                    label = "Ebeveyn Hedef",
                    value = r.master.temp,
                    minTemp = 16,
                    maxTemp = 30,
                    accentColor = AccentSky,
                    onChange = { viewModel.setRoomTemp("master", it) },
                )
            }
        }

        item {
            VillaCard {
                Text(
                    text = "Oda Bazlı Isıtıcılar & Şömine",
                    color = TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(modifier = Modifier.height(10.dp))
                DeviceToggleRow(
                    title = "Çocuk Odası Isıtıcı",
                    subtitle = "Oda: ${String.format("%.1f", state.hvac.roomTemps["kids"] ?: 22.0)}°C • 1500 W",
                    icon = Icons.Rounded.Thermostat,
                    checked = r.kids.heating,
                    accentColor = AccentOrange,
                    onCheckedChange = { viewModel.setRoomDevice("kids", "heating", it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Misafir Odası Isıtıcı",
                    subtitle = "Oda: ${String.format("%.1f", state.hvac.roomTemps["guest"] ?: 21.5)}°C • 1500 W",
                    icon = Icons.Rounded.Thermostat,
                    checked = r.guest.heating,
                    accentColor = AccentOrange,
                    onCheckedChange = { viewModel.setRoomDevice("guest", "heating", it) },
                )
                Spacer(modifier = Modifier.height(8.dp))
                DeviceToggleRow(
                    title = "Salon Şömine",
                    subtitle = "1800 W Dekoratif & Radyant Isı",
                    icon = Icons.Rounded.LocalFireDepartment,
                    checked = r.salon.fireplace,
                    accentColor = AccentOrange,
                    onCheckedChange = { viewModel.setRoomDevice("salon", "fireplace", it) },
                )
            }
        }
    }
}
